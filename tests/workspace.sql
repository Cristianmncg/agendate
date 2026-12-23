begin;
do $$
declare t uuid; a uuid; b uuid; ref uuid; fail boolean:=false; future timestamp:=date_trunc('day',now())+interval '190 days';
begin
 assert not has_function_privilege('anon','public.planner_entries()','execute');
 assert not has_table_privilege('anon','public.work_log','SELECT');
 assert not has_table_privilege('anon','public.resource_revisions','SELECT');
 assert not has_table_privilege('authenticated','public.community_blocks','SELECT');
 insert into public.portfolio(kind,title,file_name,file_path) values('resource','Test','a.pdf','qa/a') returning id into t;
 update public.portfolio set file_path='qa/b',file_name='b.pdf' where id=t;
 assert exists(select from public.resource_revisions where resource=t and file_path='qa/a');
 update public.portfolio set trashed_at=now(),published_at=null where id=t;
 begin update public.portfolio set published_at=now() where id=t;exception when check_violation then fail:=true;end;
 assert fail;
 insert into public.conversations(author,message,approved) values('QA','Test parent',true) returning id into a;
 insert into public.conversations(author,message,parent_id,approved) values('QA','Test reply',a,true) returning id into b;
 update public.conversations set approved=false where id=a;
 assert not (select approved from public.conversations where id=b);
 insert into public.office_rules(day,opens,closes) values(extract(isodow from future),'08:00','18:00') on conflict(day) do update set opens='08:00',closes='18:00',enabled=true;
 fail:=false;
 begin insert into public.office_hours(label,starts,minutes) values('QA',(future+interval '7 hours') at time zone 'America/Bogota',30);
 exception when raise_exception then fail:=sqlerrm like '%jornada%';end;
 assert fail;
end$$;
rollback;