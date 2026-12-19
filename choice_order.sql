CREATE OR REPLACE FUNCTION public.petal_pull(access_code text, since_rev bigint, choice_rev bigint, choice_changes jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  result jsonb;
  item jsonb;
  current_rev bigint;
  code text;
  label text;
  all_choices jsonb;
begin
  -- petal_sync authenticates the family code before any reads or writes.
  result:=public.petal_sync(access_code,since_rev,'[]'::jsonb);
  if choice_rev is null or choice_rev<0 or jsonb_typeof(choice_changes) is distinct from 'array'
     or jsonb_array_length(choice_changes)>50 then raise exception 'Invalid choices'; end if;
  if jsonb_array_length(choice_changes)>0 then
    perform pg_advisory_xact_lock(70991473);
    for item in select value from jsonb_array_elements(choice_changes) loop
      code:=item->>'field';
      label:=trim(regexp_replace(item->>'name','[[:space:]]+',' ','g'));
      if jsonb_typeof(item->'field') is distinct from 'string'
         or regexp_replace(code,'^order:','') not in ('chain','shape','series','metal','base','colour','letter',
                         'style-Ring','style-Earring','style-Bracelet','style-Bangle','style-Charm')
         or jsonb_typeof(item->'name') is distinct from 'string' or length(label) not between 1 and 160
         or jsonb_typeof(item->'hidden') is distinct from 'boolean'
         or jsonb_typeof(item->'version') is distinct from 'string'
         or (item->>'version') !~ '^[0-9]{13}-[0-9a-f-]{36}$'
         or (item->>'version') > (floor(extract(epoch from clock_timestamp())*1000)+86400000)::bigint::text||'~'
         then raise exception 'Invalid choice'; end if;
      -- A whole list is one versioned preference, independent of visibility.
      if left(code,6)='order:' then
        if label <> 'order' or item->>'hidden' <> 'false'
           or jsonb_typeof(item->'order') is distinct from 'array'
           or jsonb_array_length(item->'order') not between 1 and 512
           or exists (select from jsonb_array_elements(item->'order') as t(v)
                      where jsonb_typeof(v)<>'string' or length(trim(v#>>'{}')) not between 1 and 160)
           then raise exception 'Invalid order'; end if;
      end if;
      insert into petal_private.product_choices as old (field_name,normalized_name,entry)
        values(code,lower(label),jsonb_build_object('field',code,'name',label,
          'hidden',item->'hidden','version',item->>'version') ||
          case when left(code,6)='order:' then jsonb_build_object('order',item->'order')
               else '{}'::jsonb end)
        on conflict(field_name,normalized_name) do update set entry=excluded.entry,revision=default
          where (excluded.entry->>'version' collate "C") > (old.entry->>'version' collate "C");
    end loop;
  end if;
  select coalesce(max(revision),0) into current_rev from petal_private.product_choices;
  if choice_rev=current_rev and jsonb_array_length(choice_changes)=0 then
    return result||jsonb_build_object('choiceRev',current_rev);
  end if;
  -- Read the revision and its snapshot together, including the winning value
  -- on retries or a conflict with a more recent edit.
  select coalesce(max(revision),0),coalesce(jsonb_agg(entry order by revision),'[]'::jsonb)
    into current_rev,all_choices from petal_private.product_choices;
  return result||jsonb_build_object('choiceRev',current_rev,'choices',all_choices);
end $function$
;
