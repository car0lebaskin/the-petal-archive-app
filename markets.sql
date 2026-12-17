-- This app has a single family ledger. Keep its saved combinations separate
-- from receipts so a new market is available before the first sale.
create table petal_private.markets (
  identity_key text primary key,
  details jsonb not null,
  saved_at timestamptz not null default now()
);
alter table petal_private.markets enable row level security;
revoke all on petal_private.markets from public, anon, authenticated;

create function public.petal_markets(access_code text, market_changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  entry jsonb;
  item jsonb;
  id_key text;
begin
  if not exists(select 1 from petal_private.family where singleton and not setup
    and code_hash=sha256(convert_to(access_code,'UTF8'))) then
    raise sqlstate 'PT403' using message='Invalid family code';
  end if;
  if jsonb_typeof(market_changes) is distinct from 'array' or jsonb_array_length(market_changes)>25 then
    raise exception 'Invalid market request';
  end if;
  for entry in select value from jsonb_array_elements(market_changes) order by value loop
    if jsonb_typeof(entry) is distinct from 'object' or octet_length(entry::text)>4096
      or exists (select 1 from unnest(array['eventName','location','organiser']) k
        where jsonb_typeof(entry->k) is distinct from 'string' or length(entry->>k)>160)
    then raise exception 'Invalid market'; end if;
    select jsonb_object_agg(k,trim(regexp_replace(entry->>k,'[[:space:]]+',' ','g')))
      into item from unnest(array['eventName','location','organiser']) k;
    if item->>'eventName'='' and item->>'location'='' and item->>'organiser'=''
      then raise exception 'Empty market'; end if;
    id_key:=lower(item::text);
    insert into petal_private.markets(identity_key,details) values(id_key,item)
      on conflict(identity_key) do nothing;
  end loop;
  return jsonb_build_object('markets',(select coalesce(jsonb_agg(details order by saved_at desc,identity_key),'[]') from petal_private.markets));
end $$;
revoke execute on function public.petal_markets(text,jsonb) from public,authenticated;
grant execute on function public.petal_markets(text,jsonb) to anon;
notify pgrst,'reload schema';
