create or replace function public.petal_sync(access_code text,since_rev bigint,changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 row_data jsonb;
 result jsonb;
 d text;
 locked jsonb;
 snapshot jsonb;
 prior jsonb;
 blocked text[] := '{}';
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
 select closed_days into locked from petal_private.family;
 if changes->0 ? 'dayAction' then
   d:=changes->0->>'date';
   if d is null or d !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or jsonb_array_length(changes)<>1 then raise exception 'Invalid date';end if;
   if changes->0->>'dayAction'='close' then
     select coalesce(jsonb_object_agg(id::text,case when sale @> '{"voided":true}' then 'void' else coalesce(sale->>'version','sold') end),'{}')
       into snapshot from petal_private.sales where sale->>'date'=d and not sale @> '{"deleted":true}';
     if snapshot is distinct from (changes->0->'snapshot') then raise sqlstate 'PT409' using message='Review updated sales';end if;
     locked:=locked||jsonb_build_object(d,clock_timestamp());
   elsif changes->0->>'dayAction'='reopen' then
     if (locked->>d) is distinct from (changes->0->>'closedAt') then raise sqlstate 'PT409' using message='Review updated day'; end if;
     locked:=locked-d;
   else raise exception 'Invalid action';end if;
   update petal_private.family set closed_days=locked,day_rev=day_rev+1
     where singleton is true;
   if not found then raise exception 'Family unavailable';end if;
   changes:='[]';
 end if;
 for row_data in select value from jsonb_array_elements(changes) loop
   if jsonb_typeof(row_data->'items') is distinct from 'array'
      or (jsonb_array_length(row_data->'items')<1 and not row_data @> '{"deleted":true}')
      or octet_length(row_data::text)>262144
      or jsonb_typeof(row_data->'time') is distinct from 'string'
      or jsonb_typeof(row_data->'payment') is distinct from 'string'
      or jsonb_typeof(row_data->'date') is distinct from 'string'
      or (row_data ? 'voided' and jsonb_typeof(row_data->'voided')<>'boolean')
      or exists(select 1 from jsonb_array_elements(row_data->'items') it
          where jsonb_typeof(it->'cents') is distinct from 'number'
          or jsonb_typeof(it->'category') is distinct from 'string'
          or jsonb_typeof(it->'extras') is distinct from 'array'
          or (it->>'cents')::numeric<0
          or ((it->>'cents')::numeric=0 and it->>'parentId' is null and not it @> '{"legacy":true}')
          or (it->>'parentId' is not null and not exists (
            select 1 from jsonb_array_elements(row_data->'items') parent_line
              where parent_line->>'lineId'=it->>'parentId'
              and parent_line->>'parentId' is null
              and not parent_line @> '{"addOn":true}'
          )))
      or exists(select 1 from jsonb_array_elements(row_data->'items') entry
          where entry->>'lineId' is not null group by entry->>'lineId' having count(*)>1)
      or (not row_data @> '{"deleted":true}' and not exists (
          select 1 from jsonb_array_elements(row_data->'items') line where (line->>'cents')::numeric>0
      ))
   then raise exception 'Invalid sale'; end if;
   if row_data ? 'version' and (row_data->>'version') !~ '^[0-9]{13}-[0-9a-f-]{36}$' then raise exception 'Invalid version';end if;
   select sale into prior from petal_private.sales where id=(row_data->>'id')::uuid;
   if prior is not null and (prior->>'date'<>row_data->>'date' or prior->>'time'<>row_data->>'time') then raise exception 'Immutable date';end if;
   if locked ? (row_data->>'date') then
     blocked:=array_append(blocked,row_data->>'date');continue;
   end if;
   if row_data @> '{"deleted":true}' then
      row_data:=jsonb_build_object('id',row_data->>'id','time',row_data->>'time','date',row_data->>'date','deleted',true,'voided',true,'items','[]'::jsonb,'payment','');
   end if;
   insert into petal_private.sales as s(id,sale) values((row_data->>'id')::uuid,row_data)
   on conflict(id) do update set sale=excluded.sale,rev=nextval('petal_private.revisions')
   where not s.sale @> '{"deleted":true}' and
    (excluded.sale @> '{"deleted":true}' or
     (not s.sale @> '{"voided":true}' and
       (excluded.sale @> '{"voided":true}' or
        (coalesce(excluded.sale->>'version','') collate "C")>coalesce(s.sale->>'version',''))));
 end loop;
 select jsonb_build_object('records',coalesce(jsonb_agg(sale order by rev),'[]'::jsonb),'cursor',coalesce(max(rev),since_rev),'more',count(*)=100)
 into result from (select sale,rev from petal_private.sales where rev>since_rev order by rev limit 100) page;
 return result||jsonb_build_object('days',(select closed_days from petal_private.family),'dayRev',(select day_rev from petal_private.family),'blocked',blocked);
end $$;
revoke execute on function public.petal_sync(text,bigint,jsonb) from public,authenticated;
grant execute on function public.petal_sync(text,bigint,jsonb) to anon;
notify pgrst,'reload schema';
