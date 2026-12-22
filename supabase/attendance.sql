begin;
alter table public.events add column reminder_hours smallint not null default 3 check(reminder_hours between 0 and 24);
alter table public.topics add column reminder_hours smallint not null default 3 check(reminder_hours between 0 and 24);

create table public.attendance_requests(
 id uuid primary key default gen_random_uuid(),
 event_id uuid references public.events on delete cascade,
 topic_id uuid references public.topics on delete cascade,
 starts_at timestamptz not null,
 recipient text not null,
 sent_at timestamptz, answer boolean, replied_at timestamptz,
 attempts int not null default 0, retry_at timestamptz not null default now(),
 check(num_nonnulls(event_id,topic_id)=1),
 unique(event_id,starts_at,recipient), unique(topic_id,starts_at,recipient)
);
alter table public.attendance_requests enable row level security;
revoke all on public.attendance_requests from public,anon,authenticated;
grant all on public.attendance_requests to service_role;

create function public.schedule_offset(code text) returns numeric language sql immutable set search_path='' as $$
 select coalesce(('{"CO":-5,"MX":-6,"MX_NO":-8,"MX_SE":-5,"GT":-6,"BZ":-6,"SV":-6,"HN":-6,"NI":-6,"CR":-6,"PA":-5,"CU":-5,"JM":-5,"HT":-5,"DO":-4,"PR":-4,"BS":-5,"TT":-4,"VE":-4,"GY":-4,"SR":-3,"EC":-5,"PE":-5,"BO":-4,"PY":-4,"CL":-4,"AR":-3,"UY":-3,"BR":-3,"CA_E":-5,"CA_P":-8,"US_E":-5,"US_C":-6,"US_M":-7,"US_P":-8,"US_AK":-9,"US_HI":-10,"GB":0,"PT":0,"IE":0,"ES":1,"FR":1,"DE":1,"IT":1,"NL":1,"BE":1,"CH":1,"AT":1,"SE":1,"NO":1,"DK":1,"PL":1,"CZ":1,"GR":2,"RO":2,"FI":2,"UA":2,"RU":3,"TR":3,"MA":1,"EG":2,"ZA":2,"NG":1,"KE":3,"IL":2,"SA":3,"AE":4,"IN":6,"CN":8,"JP":9,"KR":9,"PH":8,"ID":7,"VN":7,"TH":7,"MY":8,"SG":8,"AU_E":10,"AU_W":8,"NZ":12}'::jsonb->>code)::numeric,-5)
$$;
create view public.current_invitations as
 select e.id event_id,null::uuid topic_id, lower(trim(r.email)) recipient, e.title,
 ((e.event_date + make_interval(hours=>e.start_hour)) at time zone 'UTC') - public.schedule_offset(e.base_country)*interval '1 hour' starts_at,
 e.reminder_hours,e.base_country,e.location
 from public.events e join public.event_registrations r on r.event_id=e.id
 where e.status in ('open','closed') and r.checked_in_at is null and e.event_date>=current_date-1
 union
 select null::uuid,t.id,lower(trim(r.email)),t.name,t.meeting_start,t.reminder_hours,t.base_country,null::text
 from public.topics t join (select topic_id,email from public.responses union select topic_id,email from public.invitees) r on r.topic_id=t.id
 where t.status='closed' and t.archived_at is null and t.meeting_start is not null;
revoke all on public.current_invitations from public,anon,authenticated;

create function public.claim_attendance_mail() returns table(request_id uuid,email text,title text,starts_at timestamptz,utc_offset numeric,country text,place text)
language plpgsql security definer set search_path='' as $$
begin
 insert into public.attendance_requests(event_id,topic_id,recipient,starts_at)
 select i.event_id,i.topic_id,i.recipient,i.starts_at from public.current_invitations i
 where i.starts_at>now() and i.starts_at<=now()+i.reminder_hours*interval '1 hour'
 and i.recipient like '%@%' on conflict do nothing;
 return query
 with picked as (
 select a.id,i.title,i.base_country,i.location from public.attendance_requests a join public.current_invitations i
 on (i.event_id=a.event_id or i.topic_id=a.topic_id) and i.starts_at=a.starts_at and i.recipient=a.recipient
 where a.starts_at>now() and a.starts_at<=now()+i.reminder_hours*interval '1 hour' and a.sent_at is null and a.retry_at<=now() and a.attempts<5
 order by a.starts_at,a.attempts limit 50 for update of a skip locked
 )
 update public.attendance_requests a set attempts=a.attempts+1,retry_at=now()+interval '5 minutes'
 from picked p where p.id=a.id
 returning a.id,a.recipient,p.title,a.starts_at,public.schedule_offset(p.base_country),p.base_country,p.location;
end $$;
revoke all on function public.claim_attendance_mail() from public,anon,authenticated;
grant execute on function public.claim_attendance_mail() to service_role;

create function public.reply_attendance(ticket uuid,choice boolean default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare item record;
begin
 select a.id,a.answer,a.starts_at,i.title into item from public.attendance_requests a join public.current_invitations i
 on (i.event_id=a.event_id or i.topic_id=a.topic_id) and a.starts_at=i.starts_at and a.recipient=i.recipient
 where a.id=ticket and a.starts_at>now() and a.sent_at is not null;
 if not found then raise exception 'Enlace caducado o actividad modificada.'; end if;
 if choice is not null then
  update public.attendance_requests set answer=choice,replied_at=now() where id=item.id;
 end if;
 return jsonb_build_object('title',item.title,'start',item.starts_at,'answer',coalesce(choice,item.answer));
end $$;
grant execute on function public.reply_attendance(uuid,boolean) to anon,authenticated;

create function public.attendance_summary(kind text,source_id uuid) returns table(email text,answer boolean,sent_at timestamptz,attempts int)
language sql stable security definer set search_path='' as $$
 select a.recipient,a.answer,a.sent_at,a.attempts from public.attendance_requests a
 left join public.events e on e.id=a.event_id
 left join public.topics t on t.id=a.topic_id
 where (kind='events' and e.id=source_id and public.workspace_role() in ('owner','viewer','events','events_viewer')
 and a.starts_at=((e.event_date+make_interval(hours=>e.start_hour)) at time zone 'UTC')-public.schedule_offset(e.base_country)*interval '1 hour'
 and exists(select 1 from public.event_registrations r where r.event_id=e.id and lower(trim(r.email))=a.recipient))
 or (kind='topics' and t.id=source_id and t.meeting_start=a.starts_at and public.workspace_role() in ('owner','viewer','agenda','agenda_viewer'))
 order by a.recipient
$$;
revoke all on function public.attendance_summary(text,uuid) from public,anon;
grant execute on function public.attendance_summary(text,uuid) to authenticated;
commit;
