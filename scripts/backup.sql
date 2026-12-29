begin isolation level repeatable read;
set local row_security=off;
create function pg_temp.bundle() returns jsonb language plpgsql as $$
declare t record; data jsonb; result jsonb:='{}';
 schemas text[]:=array['public','gc_private','storage','auth'];
begin
 for t in select schemaname,tablename from pg_tables where schemaname=any(schemas) loop
 execute format('select coalesce(jsonb_agg(to_jsonb(x)),''[]'') from %I.%I x',t.schemaname,t.tablename) into data;
 result:=result||jsonb_build_object(t.schemaname||'.'||t.tablename,data);
 end loop;
 return jsonb_build_object('captured',now(),'tables',result,
 'columns',(select jsonb_agg(c) from information_schema.columns c where table_schema=any(schemas)),
 'policies',(select jsonb_agg(p) from pg_policies p where schemaname=any(schemas)),
 'grants',(select jsonb_agg(g) from information_schema.table_privileges g where table_schema=any(schemas)),
 'indexes',(select jsonb_agg(i) from pg_indexes i where schemaname=any(schemas)),
 'views',(select jsonb_agg(v) from pg_views v where schemaname=any(schemas)),
 'sequences',(select jsonb_agg(s) from pg_sequences s where schemaname=any(schemas)),
 'constraints',(select jsonb_agg(jsonb_build_array(conrelid::regclass::text,conname,pg_get_constraintdef(oid))) from pg_constraint where connamespace in(select oid from pg_namespace where nspname=any(schemas))),
 'triggers',(select jsonb_agg(pg_get_triggerdef(oid)) from pg_trigger where not tgisinternal and tgrelid in(select oid from pg_class where relnamespace in(select oid from pg_namespace where nspname=any(schemas)))),
 'functions',(select jsonb_agg(pg_get_functiondef(oid)) from pg_proc where prokind='f' and pronamespace in(select oid from pg_namespace where nspname=any(schemas))),
 'jobs',(select jsonb_agg(j) from cron.job j));
end $$;
select encode(convert_to(pg_temp.bundle()::text,'UTF8'),'base64') as payload;
rollback;
