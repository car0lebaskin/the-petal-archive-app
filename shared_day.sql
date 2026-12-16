alter table petal_private.family
 add column active_day text,
 add column day_events jsonb not null default '[]';
update petal_private.family f set active_day=(
 select max(d) from (
  select sale->>'date' d from petal_private.sales where not sale @> '{"voided":true}' and not sale @> '{"deleted":true}'
  union all select jsonb_object_keys(f.closed_days)
 ) dates where d ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
) where f.singleton is true;
CREATE OR REPLACE FUNCTION public.petal_sync(access_code text, since_rev bigint, changes jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 row_data jsonb;
 result jsonb;
 d text;
 locked jsonb;
 active text;
 action text;
 revision bigint;
 event jsonb;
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
 select closed_days,active_day,day_rev into locked,active,revision from petal_private.family where singleton;
 if changes->0 ? 'dayAction' then
   d:=changes->0->>'date';
   if d is null or d !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or jsonb_array_length(changes)<>1 then raise exception 'Invalid date';end if;
   if to_char(d::date,'YYYY-MM-DD')<>d then raise exception 'Invalid date';end if;
   action:=changes->0->>'dayAction';
   if changes->0 ? 'expectedRev' and (changes->0->>'expectedRev')::bigint is distinct from revision then
     raise sqlstate 'PT409' using message='Review updated day';
   end if;
   if action='start' then
     if active is null or (changes->0->>'previous') is distinct from active
       or not locked ? active or locked ? d or d<=active
       or (locked->>active) is distinct from (changes->0->>'closedAt')
     then raise sqlstate 'PT409' using message='Review updated day';end if;
     active:=d;
   elsif action='close' then
     if locked ? d then raise sqlstate 'PT409' using message='Already closed';end if;
     active:=coalesce(active,d);
     select coalesce(jsonb_object_agg(id::text,case when sale @> '{"voided":true}' then 'void' else coalesce(sale->>'version','sold') end),'{}')
       into snapshot from petal_private.sales where sale->>'date'=d and not sale @> '{"deleted":true}';
     if snapshot is distinct from (changes->0->'snapshot') then raise sqlstate 'PT409' using message='Review updated sales';end if;
     locked:=locked||jsonb_build_object(d,clock_timestamp());
   elsif changes->0->>'dayAction'='reopen' then
     if not locked ? d or (locked->>d) is distinct from (changes->0->>'closedAt') then raise sqlstate 'PT409' using message='Review updated day'; end if;
     locked:=locked-d;
   else raise exception 'Invalid action';end if;
   event:=jsonb_build_object('action',action,'date',d,'rev',revision+1);
   update petal_private.family set closed_days=locked,day_rev=day_rev+1,active_day=active,
     day_events=(case when jsonb_array_length(day_events)>=16 then day_events-0 else day_events end)||jsonb_build_array(event)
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
 return result||(select jsonb_build_object('days',closed_days,'dayRev',day_rev,
  'activeDay',active_day,'dayEvents',day_events,'blocked',blocked) from petal_private.family where singleton);
end $function$
;
revoke execute on function public.petal_sync(text,bigint,jsonb) from public,authenticated;
grant execute on function public.petal_sync(text,bigint,jsonb) to anon;
notify pgrst,'reload schema';
