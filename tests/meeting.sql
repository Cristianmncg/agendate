begin;
do $$
declare t uuid; s uuid; b uuid; m timestamptz:=date_trunc('day',now())+interval '85 days 19 hours 35 minutes'; url text:='https://example.org/room';
begin
assert not has_table_privilege('anon','public.meeting_plans','select');
assert not has_function_privilege('authenticated','public.finalize_meeting(uuid,uuid,timestamptz,timestamptz,text,text[],text,integer)','execute');
insert into public.topics(name) values('QA rollback') returning id into t;
insert into public.responses(topic_id,name,email) values(t,'QA','qa@example.org'),(t,'QA2','qa2@example.org');
perform public.finalize_meeting(t,null,null,m,url,array['qa@example.org'],'L',8);
assert (select count(*)=1 from public.current_invitations where topic_id=t and location=url and starts_at=m);
assert (select count(*)=1 from public.current_invitations where topic_id=t);
assert (select meeting_end=m+interval '1 hour' from public.topics where id=t);
perform public.finalize_meeting(t,null,m,m+interval '1 day',null,'{}','M',8);
assert not exists(select from public.current_invitations where topic_id=t);
insert into public.office_hours(label,starts,minutes,available) values('QA rollback',m,30,false) returning id into s;
insert into public.appointments(slot,email) values(s,'qa@example.org') returning id into b;
perform public.finalize_meeting(null,b,m,m+interval '15 minutes',url,'{}',null,null);
assert exists(select from public.current_invitations where appointment_id=b and location=url and starts_at=m+interval '15 minutes');
end$$;
rollback;