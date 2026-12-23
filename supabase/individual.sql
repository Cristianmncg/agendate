begin;
alter table public.attendance_requests add column appointment_id uuid references public.appointments on delete cascade;
alter table public.attendance_requests drop constraint attendance_requests_check;
alter table public.attendance_requests add constraint attendance_requests_check check(num_nonnulls(event_id,topic_id,appointment_id)=1),add unique(appointment_id,starts_at,recipient);
create table public.cancelled_bookings(id uuid primary key,member uuid references auth.users on delete cascade,label text,starts timestamptz,cancelled_at timestamptz default now());
alter table public.cancelled_bookings enable row level security;
revoke all on public.cancelled_bookings from public,anon,authenticated;
grant select on public.cancelled_bookings to authenticated;
create policy cancelled_read on public.cancelled_bookings for select to authenticated using(member=auth.uid() or public.workspace_role() in ('owner','viewer','agenda','agenda_viewer'));
create function gc_private.remember_cancellation() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from auth.users where id=old.member) then
 insert into public.cancelled_bookings(id,member,label,starts) select old.id,old.member,s.label,s.starts from public.office_hours s where s.id=old.slot;
 end if;
 update public.office_hours set available=true where id=old.slot;
 return old;
end $$;
create trigger cancelled after delete on public.appointments for each row execute function gc_private.remember_cancellation();
create function public.booking_history() returns table(label text,starts timestamptz,cancelled boolean,answer boolean) language sql stable security definer set search_path='' as $$
 select s.label,s.starts,false,r.answer from public.appointments a join public.office_hours s on s.id=a.slot left join public.attendance_requests r on r.appointment_id=a.id
 where a.member=auth.uid() and s.starts<=now()
 union all
 select c.label,c.starts,true,null::boolean from public.cancelled_bookings c where c.member=auth.uid() order by starts desc limit 100
$$;
revoke execute on function public.booking_history() from public,anon;
grant execute on function public.booking_history() to authenticated;
create or replace view public.current_invitations as
 select e.id event_id,null::uuid topic_id, lower(trim(r.email)) recipient, e.title,
 ((e.event_date + make_interval(hours=>e.start_hour)) at time zone 'UTC') - public.schedule_offset(e.base_country)*interval '1 hour' starts_at,
 e.reminder_hours,e.base_country,e.location,null::uuid appointment_id
 from public.events e join public.event_registrations r on r.event_id=e.id
 where e.status in ('open','closed') and r.checked_in_at is null and e.event_date>=current_date-1
 union
 select null::uuid,t.id,lower(trim(r.email)),t.name,t.meeting_start,t.reminder_hours,t.base_country,null::text,null::uuid
 from public.topics t join (select topic_id,email from public.responses union select topic_id,email from public.invitees) r on r.topic_id=t.id
 where t.status='closed' and t.archived_at is null and t.meeting_start is not null
 union
 select null::uuid,null::uuid,lower(trim(a.email)),s.label,s.starts,3::smallint,'CO',null::text,a.id
 from public.appointments a join public.office_hours s on s.id=a.slot where s.starts>now();
revoke all on public.current_invitations from public,anon,authenticated;

create or replace function public.claim_attendance_mail() returns table(request_id uuid,email text,title text,starts_at timestamptz,utc_offset numeric,country text,place text)
language plpgsql security definer set search_path='' as $$
begin
 insert into public.attendance_requests(event_id,topic_id,recipient,starts_at,appointment_id)
 select i.event_id,i.topic_id,i.recipient,i.starts_at,i.appointment_id from public.current_invitations i
 where i.starts_at>now() and i.starts_at<=now()+i.reminder_hours*interval '1 hour'
 and i.recipient like '%@%' on conflict do nothing;
 return query
 with picked as (
 select a.id,i.title,i.base_country,i.location from public.attendance_requests a join public.current_invitations i
 on (i.event_id=a.event_id or i.topic_id=a.topic_id or i.appointment_id=a.appointment_id) and i.starts_at=a.starts_at and i.recipient=a.recipient
 where a.starts_at>now() and a.starts_at<=now()+i.reminder_hours*interval '1 hour' and a.sent_at is null and a.retry_at<=now() and a.attempts<5
 order by a.starts_at,a.attempts limit 50 for update of a skip locked
 )
 update public.attendance_requests a set attempts=a.attempts+1,retry_at=now()+interval '5 minutes'
 from picked p where p.id=a.id
 returning a.id,a.recipient,p.title,a.starts_at,public.schedule_offset(p.base_country),p.base_country,p.location;
end $$;
revoke all on function public.claim_attendance_mail() from public,anon,authenticated;
grant execute on function public.claim_attendance_mail() to service_role;

create or replace function public.reply_attendance(ticket uuid,choice boolean default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare item record;
begin
 select a.id,a.answer,a.starts_at,i.title into item from public.attendance_requests a join public.current_invitations i
 on (i.event_id=a.event_id or i.topic_id=a.topic_id or i.appointment_id=a.appointment_id) and a.starts_at=i.starts_at and a.recipient=i.recipient
 where a.id=ticket and a.starts_at>now() and a.sent_at is not null;
 if not found then raise exception 'Enlace caducado o actividad modificada.'; end if;
 if choice is not null then
  update public.attendance_requests set answer=choice,replied_at=now() where id=item.id;
 end if;
 return jsonb_build_object('title',item.title,'start',item.starts_at,'answer',coalesce(choice,item.answer));
end $$;
grant execute on function public.reply_attendance(uuid,boolean) to anon,authenticated;


create function public.move_booking(old_slot uuid,new_slot uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if old_slot=new_slot or not exists(select 1 from public.appointments where slot=old_slot and member=auth.uid()) then raise exception 'Reserva no válida';end if;
 perform 1 from public.office_hours where id in (old_slot,new_slot) order by id for update;
 if not exists(select 1 from public.appointments where slot=old_slot and member=auth.uid()) then raise exception 'La reserva cambió';end if;
 perform public.handle_booking(old_slot,true);
 perform public.handle_booking(new_slot,false);
end $$;
revoke all on function public.move_booking(uuid,uuid) from public,anon;
grant execute on function public.move_booking(uuid,uuid) to authenticated;

alter table public.mail_drafts add column last_recipient uuid,add column started_at timestamptz,add column accepted integer default 0;
create table public.contact_followup(email text primary key,notes text check(length(notes)<=2000),tags text check(length(tags)<=200),followup date);
alter table public.contact_followup enable row level security;
revoke all on public.contact_followup from public,anon;
grant select,insert,update,delete on public.contact_followup to authenticated;
create policy crm_owner on public.contact_followup for all to authenticated using(public.workspace_role()='owner') with check(public.workspace_role()='owner');
create function public.contact_list() returns table(email text,registrations bigint,attended bigint,meetings bigint,certificates bigint) language sql stable security definer set search_path='' as $$
 select address,sum(r)::bigint,sum(c)::bigint,sum(m)::bigint,sum(z)::bigint from (
 select lower(trim(e.email)) address,1 r,(e.checked_in_at is not null)::int c,0 m,(a.registration is not null)::int z from public.event_registrations e left join public.awards a on a.registration=e.id and not a.revoked
 union all select lower(trim(b.email)),0,0,1,0 from public.appointments b
 ) t where public.workspace_role()='owner' group by address order by address
$$;
revoke all on function public.contact_list() from public,anon;
grant execute on function public.contact_list() to authenticated;
create function gc_private.reorder_lessons() returns trigger language plpgsql security definer set search_path='' as $$
declare previous text[]:=string_to_array(replace(old.body,chr(13),''),chr(10)||'---'||chr(10));
 current_lessons text[]:=string_to_array(replace(new.body,chr(13),''),chr(10)||'---'||chr(10));
begin
 with removed as (delete from public.saved_content where item=new.id and lesson>=0 returning member,item,lesson,created_at)
 insert into public.saved_content(member,item,lesson,created_at)
 select member,item,array_position(current_lessons,previous[lesson+1])-1,created_at from removed
 where array_position(current_lessons,previous[lesson+1]) is not null on conflict do nothing;
 return new;
end $$;
create trigger reorder_lessons after update of body on public.portfolio for each row when(new.kind='course' and new.body is distinct from old.body) execute function gc_private.reorder_lessons();
commit;
