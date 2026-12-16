-- Only changed guide rows are stored. Receipts retain their final prices.
create table petal_private.guide (
  id text primary key,
  entry jsonb not null
);
alter table petal_private.guide enable row level security;
revoke all on petal_private.guide from public, anon, authenticated;

create function public.petal_prices(access_code text, price_changes jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  item jsonb;
begin
  if not exists(select 1 from petal_private.family where singleton and not setup
      and code_hash=sha256(convert_to(access_code,'UTF8'))) then
    raise sqlstate 'PT403' using message='Invalid family code';
  end if;
  if jsonb_typeof(price_changes) is distinct from 'array' or jsonb_array_length(price_changes)>100
    then raise exception 'Invalid guide request'; end if;
  for item in select value from jsonb_array_elements(price_changes) order by value->>'id' loop
    if octet_length(item::text)>2048 or
      jsonb_typeof(item->'id') is distinct from 'string' or
      (item->>'id') !~ '^[a-z0-9-]{1,60}$' or
      jsonb_typeof(item->'version') is distinct from 'string' or
      (item->>'version') !~ '^[0-9]{13}-[0-9a-f-]{36}$' or
      jsonb_typeof(item->'name') is distinct from 'string' or
      length(trim(item->>'name')) not between 1 and 120 or
      coalesce(item->>'kind','') not in ('section','price') then
      raise exception 'Invalid guide entry';
    end if;
    if item->>'kind'='price' and (
      jsonb_typeof(item->'section') is distinct from 'string' or
      (item->>'section') !~ '^[a-z0-9-]{1,60}$' or
      jsonb_typeof(item->'category') is distinct from 'string' or
      coalesce(item->>'usage','') not in ('both','main','addon') or
      jsonb_typeof(item->'cents') is distinct from 'number' or
      (item->>'cents') !~ '^[1-9][0-9]{0,7}$'
    ) then raise exception 'Invalid price'; end if;
    insert into petal_private.guide as g(id,entry) values(item->>'id',item)
    on conflict(id) do update set entry=excluded.entry
      where (excluded.entry->>'version' collate "C")>(g.entry->>'version' collate "C");
  end loop;
  return jsonb_build_object('prices',(select coalesce(jsonb_agg(entry order by id),'[]') from petal_private.guide));
end $$;
revoke execute on function public.petal_prices(text,jsonb) from public,authenticated;
grant execute on function public.petal_prices(text,jsonb) to anon;
notify pgrst,'reload schema';
