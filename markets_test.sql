-- Run inside a rollback-only transaction against an isolated copy of the RPC.
begin;
create schema market_check;
create table market_check.family(singleton boolean default true,setup boolean default false,code_hash bytea);
insert into market_check.family(code_hash) values(sha256(convert_to('test','UTF8')));
create table market_check.markets(like petal_private.markets including all);
do $test$
declare
 definition text:=pg_get_functiondef('public.petal_markets(text,jsonb)'::regprocedure);
 r jsonb;
begin
 definition:=replace(replace(definition,'public.petal_markets','market_check.petal_markets'),'petal_private','market_check');
 if definition like '%petal_private%' or definition not like '%FUNCTION market_check.petal_markets(%' then raise exception 'Wrong schema'; end if;
 execute definition;
 begin
   perform market_check.petal_markets('wrong','[]');
   raise exception 'Unauthorised access';
 exception when sqlstate 'PT403' then null; end;
 begin
   perform market_check.petal_markets('test','[{"location":"Store"}]');
   raise exception 'Incomplete payload';
 exception when others then if sqlerrm <> 'Invalid market' then raise; end if; end;
 perform market_check.petal_markets('test','[{"location":"  KL   Mall ","eventName":"Fair","organiser":"Team","date":"2025-01-01"}]');
 perform market_check.petal_markets('test','[{"location":"kl mall","eventName":"FAIR","organiser":"Team"}]');
 r:=market_check.petal_markets('test','[]');
 if r->'markets' is distinct from '[{"location":"KL Mall","eventName":"Fair","organiser":"Team"}]'::jsonb then raise exception 'Deduplication or filtering failed';end if;
 r:=market_check.petal_markets('test','[{"location":"KL Mall","eventName":"Fair","organiser":"Team Two"}]');
 if jsonb_array_length(r->'markets')<>2 then raise exception 'Distinct markets merged';end if;
end $test$;
select 'passed' as market_check;
rollback;
