-- Only the Edge function can access destinations or signing keys.
create table petal_private.push_config(singleton boolean primary key default true check(singleton),keys jsonb not null);
create table petal_private.push_devices(device text primary key,subscription jsonb,endpoint text unique);
create table petal_private.push_sent(rev bigint primary key);
alter table petal_private.push_config enable row level security;
alter table petal_private.push_devices enable row level security;
alter table petal_private.push_sent enable row level security;
revoke all on petal_private.push_config,petal_private.push_devices,petal_private.push_sent from public,anon,authenticated;
create function public.petal_alerts(access_code text,mode text,device_id text,details jsonb,initial_keys jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 keys_data jsonb;
 ev jsonb;
begin
 if not exists(select 1 from petal_private.family where singleton and not setup and code_hash=sha256(convert_to(access_code,'UTF8'))) then
   raise sqlstate 'PT403' using message='Invalid family code';
 end if;
 if mode='key' then
   insert into petal_private.push_config(keys) values(initial_keys) on conflict do nothing;
 end if;
 select keys into keys_data from petal_private.push_config where singleton;
 if mode='key' then return jsonb_build_object('key',keys_data->>'publicKey');end if;
 if mode='send' then
   select e into ev from petal_private.family f cross join lateral jsonb_array_elements(f.day_events) e where (e->>'rev')=details->>'rev';
   if ev is null or keys_data is null then return '{}'::jsonb;end if;
   insert into petal_private.push_sent(rev) values((ev->>'rev')::bigint) on conflict do nothing;
   if not found then return '{}'::jsonb;end if;
   return jsonb_build_object('keys',keys_data,'event',ev,'targets',(select coalesce(jsonb_agg(subscription),'[]') from petal_private.push_devices where device<>device_id and subscription is not null));
 end if;
 if device_id is null or device_id !~ '^[a-f0-9-]{36}$' then raise exception 'Invalid device';end if;
 if mode='subscribe' then
   if keys_data is null or octet_length(details::text)>4096 then raise exception 'Invalid subscription'; end if;
   update petal_private.push_devices set subscription=null,endpoint=null where endpoint=details->>'endpoint' and device<>device_id;
   insert into petal_private.push_devices(device,subscription,endpoint) values(device_id,details,details->>'endpoint')
   on conflict(device) do update set subscription=excluded.subscription,endpoint=excluded.endpoint;
 elsif mode='unsubscribe' then
   update petal_private.push_devices set subscription=null,endpoint=null where device=device_id;
 else raise exception 'Invalid mode';end if;
 return '{"ok":true}';
end $$;
revoke execute on function public.petal_alerts(text,text,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.petal_alerts(text,text,text,jsonb,jsonb) to service_role;
notify pgrst,'reload schema';
