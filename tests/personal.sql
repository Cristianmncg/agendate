begin;
do $$
declare a uuid; b uuid:=gen_random_uuid();
begin
 select id into strict a from auth.users where not exists
 (select from public.personal_choices where member=id and section='cash') limit 1;
 perform set_config('request.jwt.claim.sub',a::text,true);
 set local role authenticated;
 insert into public.personal_choices(section,items) values('cash','[[1]]');
 if not exists(select from public.personal_choices where member=a) then raise exception 'self read'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if exists(select from public.personal_choices where member=a) then raise exception 'cross read'; end if;
 update public.personal_choices set items='[]' where member=a and section='cash';
 if found then raise exception 'cross update'; end if;
 delete from public.personal_choices where member=a and section='cash';
 if found then raise exception 'cross delete'; end if;
 reset role;
 if has_table_privilege('anon','public.personal_choices','SELECT') then raise exception 'anon'; end if;
end $$;
rollback;
