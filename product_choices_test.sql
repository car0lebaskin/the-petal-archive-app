-- Rollback-only fixture. Never call the live ledger or change family choices.
begin;
create schema choices_test;
create table choices_test.product_choices(like petal_private.product_choices including all);
create function choices_test.petal_sync(access_code text, since_rev bigint, changes jsonb)
returns jsonb language plpgsql as $$
begin
 if access_code is distinct from 'test' then raise sqlstate 'PT403'; end if;
 if changes <> '[]'::jsonb then raise exception 'Unexpected sale write'; end if;
 return jsonb_build_object('cursor',since_rev,'records','[]'::jsonb);
end $$;
do $test$
declare
 def text:=pg_get_functiondef('public.petal_pull(text,bigint,bigint,jsonb)'::regprocedure);
 r jsonb;
 rev bigint;
 hidden jsonb:='{"field":"chain","name":"Snake","hidden":true,"version":"1700000000000-00000000-0000-0000-0000-000000000000"}';
 restored jsonb:='{"field":"chain","name":"  SNAKE ","hidden":false,"version":"1700000000010-00000000-0000-0000-0000-000000000000"}';
begin
 def:=replace(replace(replace(def,'public.petal_pull','choices_test.petal_pull'),'public.petal_sync','choices_test.petal_sync'),'petal_private','choices_test');
 if def not like '%FUNCTION choices_test.petal_pull(%' or def like '%petal_private%' or def like '%public.petal_sync%' then raise exception 'Unsafe fixture';end if;
 execute def;
 begin
  perform choices_test.petal_pull('incorrect',0,0,jsonb_build_array(hidden));
  raise exception 'Expected rejection';
 exception when sqlstate 'PT403' then null; end;
 begin
  perform choices_test.petal_pull('test',0,0,jsonb_build_array(hidden||'{"field":"other"}'));
  raise exception 'Expected invalid choice';
 exception when others then if sqlerrm<>'Invalid choice' then raise;end if;end;
 r:=choices_test.petal_pull('test',8,0,jsonb_build_array(hidden));
 rev:=(r->>'choiceRev')::bigint;
 if rev<1 or r->'choices'->0 is distinct from hidden or r->>'cursor'<>'8' then raise exception 'Hide failed';end if;
 if choices_test.petal_pull('test',8,rev,'[]') ? 'choices' then raise exception 'Repeated snapshot';end if;
 if choices_test.petal_pull('test',0,0,'[]')->'choices'->0 is distinct from hidden then raise exception 'New phone';end if;
 r:=choices_test.petal_pull('test',8,rev,jsonb_build_array(restored));
 if (r->>'choiceRev')::bigint<=rev then raise exception 'Restore revision';end if;
 r:=choices_test.petal_pull('test',8,rev,jsonb_build_array(hidden,hidden||'{"field":"shape"}'));
 if jsonb_array_length(r->'choices')<>2 or r->'choices'->0->>'hidden' is distinct from 'false'
 or r->'choices'->1->>'hidden' is distinct from 'true' then raise exception 'Conflict or scope';end if;
 r:=choices_test.petal_pull('test',8,0,jsonb_build_array(restored||
    '{"field":"order:chain","name":"order","order":["Snake","Cable"]}'));
 if r->'choices'->2->'order' is distinct from '["Snake","Cable"]'::jsonb
    or r->'choices'->0->>'hidden' is distinct from 'false' then raise exception 'Order or visibility';end if;
 begin
  perform choices_test.petal_pull('test',8,0,jsonb_build_array(restored||
    '{"field":"order:chain","name":"order","order":["Snake",42]}'));
  raise exception 'Expected bad order';
 exception when others then if sqlerrm<>'Invalid order' then raise;end if;end;
end $test$;
select 'passed' as choice_tests;
rollback;
