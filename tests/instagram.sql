begin;
insert into gc_private.ig_posts(link,selected,featured,position) values ('https://www.instagram.com/p/test_example_001/',true,true,-100);
set local role anon;
do $$
begin
 if has_function_privilege('anon','public.ig_manage(text,jsonb)','EXECUTE') or has_schema_privilege('anon','gc_private','USAGE') then raise exception 'incorrect permissions';end if;
 if public.ig_feed()->'posts'->0->>'link' is distinct from 'https://www.instagram.com/p/test_example_001/' then raise exception 'missing item';end if;
 perform public.ig_click('https://www.instagram.com/p/test_example_001/',false);
end $$;
reset role;
update gc_private.ig_posts set hidden=true where link='https://www.instagram.com/p/test_example_001/';
do $$
begin
 if public.ig_feed()::text like '%test_example_001%' then raise exception 'still visible';end if;
 if not exists(select from gc_private.ig_posts where link='https://www.instagram.com/p/test_example_001/' and clicks=1) then raise exception 'count';end if;
end $$;
rollback;
