-- Retired tables are empty. The mobile app uses only the scoped sync RPC.
alter table public.sessions enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_items enable row level security;
revoke all on public.sessions,public.transactions,public.transaction_items from anon,authenticated,public;
create schema petal_private;
revoke all on schema petal_private from public,anon,authenticated;
create table petal_private.family (
  singleton boolean primary key default true check(singleton),
  code_hash bytea not null, setup boolean not null default true
);
create sequence petal_private.revisions;
create table petal_private.sales (
  id uuid primary key,
  rev bigint unique not null default nextval('petal_private.revisions'),
  sale jsonb not null
);
alter table petal_private.family enable row level security;
alter table petal_private.sales enable row level security;
revoke all on all tables in schema petal_private from public,anon,authenticated;

-- First phone replaces the one-time setup code with a device-generated family secret.
create function public.petal_claim(setup_code text, family_hash text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if family_hash is null or family_hash !~ '^[0-9a-f]{64}$' then return false; end if;
 update petal_private.family set code_hash=decode(family_hash,'hex'),setup=false
 where singleton and setup and code_hash=sha256(convert_to(setup_code,'UTF8'));
 return found;
end $$;
revoke execute on function public.petal_claim(text,text) from public,authenticated;
grant execute on function public.petal_claim(text,text) to anon;

create function public.petal_sync(access_code text,since_rev bigint,changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 row_data jsonb;
 result jsonb;
begin
 if not exists(select 1 from petal_private.family where not setup and code_hash=sha256(convert_to(access_code,'UTF8'))) then
   raise sqlstate 'PT403' using message='Invalid family code';
 end if;
 if jsonb_typeof(changes) is distinct from 'array' or jsonb_array_length(changes)>25 or since_rev is null or since_rev<0 then
   raise exception 'Invalid sync request';
 end if;
 -- Serialize writes so a reader never skips an uncommitted lower revision.
 if jsonb_array_length(changes)>0 then
   perform pg_advisory_xact_lock(70991472);
 end if;
 for row_data in select value from jsonb_array_elements(changes) loop
   if jsonb_typeof(row_data->'items') is distinct from 'array'
      or jsonb_array_length(row_data->'items')<1
      or octet_length(row_data::text)>262144
      or jsonb_typeof(row_data->'time') is distinct from 'string'
      or jsonb_typeof(row_data->'payment') is distinct from 'string'
      or jsonb_typeof(row_data->'date') is distinct from 'string'
      or (row_data ? 'voided' and jsonb_typeof(row_data->'voided')<>'boolean')
      or exists(select 1 from jsonb_array_elements(row_data->'items') it
          where jsonb_typeof(it->'cents') is distinct from 'number'
          or jsonb_typeof(it->'category') is distinct from 'string'
          or jsonb_typeof(it->'extras') is distinct from 'array'
          or (it->>'cents')::numeric<=0)
   then raise exception 'Invalid sale'; end if;
   insert into petal_private.sales as s(id,sale) values((row_data->>'id')::uuid,row_data)
   on conflict(id) do update set sale=jsonb_set(s.sale,'{voided}','true'), rev=nextval('petal_private.revisions')
   where excluded.sale @> '{"voided":true}' and not s.sale @> '{"voided":true}';
 end loop;
 select jsonb_build_object('records',coalesce(jsonb_agg(sale order by rev),'[]'::jsonb),'cursor',coalesce(max(rev),since_rev),'more',count(*)=100)
 into result from (select sale,rev from petal_private.sales where rev>since_rev order by rev limit 100) page;
 return result;
end $$;
revoke execute on function public.petal_sync(text,bigint,jsonb) from public,authenticated;
grant execute on function public.petal_sync(text,bigint,jsonb) to anon;
notify pgrst,'reload schema';
