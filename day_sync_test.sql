-- Regression test for the deployed sync function. No production reads or writes to family tables.
begin;
create schema petal_check;
create table petal_check.family(singleton boolean default true,setup boolean default false,code_hash bytea,closed_days jsonb default '{}',day_rev bigint default 0,active_day text,day_events jsonb default '[]');
insert into petal_check.family(code_hash) values(sha256(convert_to('testing','UTF8')));
create sequence petal_check.revisions;
create table petal_check.sales(id uuid primary key,rev bigint default nextval('petal_check.revisions'),sale jsonb);

do $clone$
declare definition text:=pg_get_functiondef('public.petal_sync(text,bigint,jsonb)'::regprocedure);
begin
 definition:=replace(replace(replace(definition,'public.petal_sync','petal_check.petal_sync'),'petal_private','petal_check'),'70991472','10991472');
 if definition like '%petal_private%' or definition not like '%FUNCTION petal_check.petal_sync(%' then raise exception 'Unexpected sync definition'; end if;
 execute definition;
end $clone$;
do $$
declare a jsonb:='[{"id":"11111111-2222-4333-8444-555555555555","date":"2026-12-14","time":"2026-12-14T10:01:00Z","payment":"Cash","items":[{"lineId":"m","category":"Necklace","cents":9500,"extras":[]}]}]'; r jsonb;
begin
 r:=petal_check.petal_sync('testing',0,a);
 if r->'records'<>a then raise exception 'insert';end if;
 begin
  perform petal_check.petal_sync('testing',0,'[{"dayAction":"close","date":"2026-12-14","snapshot":{}}]');
  raise exception 'mismatch should fail';
 exception when sqlstate 'PT409' then null; end;

 r:=petal_check.petal_sync('testing',0,'[{"dayAction":"close","date":"2026-12-14","snapshot":{"11111111-2222-4333-8444-555555555555":"sold"}}]');
 if not r->'days' ? '2026-12-14' then raise exception 'not closed'; end if;
 r:=petal_check.petal_sync('testing',0,jsonb_build_array(jsonb_build_object('dayAction','reopen','date','2026-12-14','closedAt',r->'days'->>'2026-12-14')));
 if r->'days' ? '2026-12-14' then raise exception 'not open'; end if;
 r:=petal_check.petal_sync('testing',0,jsonb_set(a,'{0,deleted}','true'));
 r:=petal_check.petal_sync('testing',0,'[{"dayAction":"close","date":"2026-12-14","snapshot":{}}]');
 if not r->'days' ? '2026-12-14' or r->>'dayRev' <> '3' then raise exception 'failed empty day'; end if;
 r:=petal_check.petal_sync('testing',0,jsonb_build_array(jsonb_build_object('dayAction','start','date','2026-12-17','previous','2026-12-14','expectedRev',3,'closedAt',r->'days'->>'2026-12-14')));
 r:=petal_check.petal_sync('testing',1,'[]');
 if r->>'activeDay' is distinct from '2026-12-17' or jsonb_array_length(r->'dayEvents')<>4 or r->'dayEvents'->3->>'action'<>'start' then raise exception 'new day not shared';end if;
 begin
   perform petal_check.petal_sync('testing',0,'[{"dayAction":"close","date":"2026-12-17","expectedRev":3,"snapshot":{}}]');
   raise exception 'stale close should fail';
 exception when sqlstate 'PT409' then null;end;
 if not exists (select 1 from petal_check.sales where sale @> '{"deleted":true}') then raise exception 'lost delete'; end if;
 if (select prosrc from pg_proc where oid='petal_check.petal_sync(text,bigint,jsonb)'::regprocedure) !~* 'update petal_check.family set [^;]+where singleton is true' then raise exception 'unscoped day update'; end if;
end $$;
rollback;

