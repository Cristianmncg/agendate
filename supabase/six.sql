begin;
alter table public.event_registrations add column checked_out_at timestamptz;
create unique index event_slug on public.events(lower(fields_config->>'slug')) where coalesce(fields_config->>'slug','')<>'';
alter table public.event_wait add column offer_until timestamptz;
create function gc_private.offer_seats(target uuid) returns void language plpgsql security definer set search_path='' as $$
declare ev public.events; free int; w record;
begin
 perform pg_advisory_xact_lock(hashtextextended(target::text,0));
 select * into ev from public.events where id=target;
 if not found or ev.status<>'open' or ev.event_date<current_date-1 then return;end if;
 delete from public.event_wait where event_id=target and offer_until<=now();
 select coalesce(ev.capacity,2147483647)-(select count(*) from public.event_registrations where event_id=target)-(select count(*) from public.event_wait where event_id=target and offer_until>now()) into free;
 if free<=0 then return;end if;
 for w in update public.event_wait set notified_at=now(),offer_until=now()+interval '2 hours'
 where id in (select id from public.event_wait where event_id=target and offer_until is null order by created_at,id limit free)
 returning member loop
 perform public.alert_member(w.member,'Tienes prioridad durante dos horas para inscribirte en '||ev.title||'. Usa el correo de tu cuenta antes de que cierre el evento.');
 end loop;
end $$;
create or replace function public.queue_alerts() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='events' then perform gc_private.offer_seats(new.id);
 else perform gc_private.offer_seats(old.event_id);end if;
 return null;
end $$;
create function gc_private.review_wait() returns void language plpgsql security definer set search_path='' as $$
declare item uuid;
begin
 for item in select distinct event_id from public.event_wait where offer_until is null or offer_until<=now() loop
 perform gc_private.offer_seats(item);
 end loop;
end $$;
select cron.schedule('gestiona-prioridad','*/5 * * * *','select gc_private.review_wait()');
create function gc_private.respect_wait() returns trigger language plpgsql security definer set search_path='' as $$
declare cap int;
begin
 perform pg_advisory_xact_lock(hashtextextended(new.event_id::text,0));
 if exists(select 1 from public.event_registrations where event_id=new.event_id and email=new.email) then return new;end if;
 select capacity into cap from public.events where id=new.event_id;
 if cap is not null and cap<=(select count(*) from public.event_registrations where event_id=new.event_id)+(select count(*) from public.event_wait w join auth.users u on u.id=w.member where w.event_id=new.event_id and w.offer_until>now() and lower(u.email)<>lower(new.email)) then raise exception 'PRIORITY_WAIT';end if;
 return new;
end $$;
create trigger priority_seat before insert on public.event_registrations for each row execute function gc_private.respect_wait();
create table public.agenda_breaks(id uuid primary key default gen_random_uuid(),first_day date not null,last_day date not null,check(first_day<=last_day));
alter table public.agenda_breaks enable row level security;
revoke all on public.agenda_breaks from public,anon,authenticated;
grant select,insert,delete on public.agenda_breaks to authenticated;
create policy break_read on public.agenda_breaks for select to authenticated using(public.workspace_role() in ('agenda','agenda_viewer','viewer','owner'));
create policy break_write on public.agenda_breaks for all to authenticated using(public.workspace_role() in ('agenda','owner'));
alter table public.office_hours add column buffer int not null default 0 check(buffer between 0 and 120);
create function gc_private.block_days() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(813754);
 if exists(select 1 from public.office_hours s where (s.starts at time zone 'America/Bogota')::date between new.first_day and new.last_day and s.starts>now()) then raise exception 'Retira o reprograma los horarios del período antes de bloquearlo.';end if;
 return new;
end $$;
create trigger block_days before insert on public.agenda_breaks for each row execute function gc_private.block_days();
create or replace function public.guard_slot() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(813754);
 if exists(select 1 from public.agenda_breaks b where (new.starts at time zone 'America/Bogota')::date between b.first_day and b.last_day) then raise exception 'Día bloqueado en Agenda.';end if;
 if exists(select 1 from public.office_hours o where o.id<>new.id and tstzrange(o.starts,o.starts+(o.minutes+o.buffer)*interval '1 minute') && tstzrange(new.starts,new.starts+(new.minutes+new.buffer)*interval '1 minute')) then raise exception 'El horario se cruza con una cita o descanso.';end if;
 return new;
end $$;
alter table public.cancelled_bookings add column reason text default '';
create function public.cancel_booking_with_reason(target uuid,reason text) returns void language plpgsql security definer set search_path='' as $$
declare original uuid;
begin
 perform 1 from public.office_hours where id=target for update;
 select id into original from public.appointments where slot=target;
 perform public.handle_booking(target,true);
 update public.cancelled_bookings set reason=left($2,240) where id=original;
end $$;
revoke all on function public.cancel_booking_with_reason(uuid,text) from public,anon;
grant execute on function public.cancel_booking_with_reason(uuid,text) to authenticated;
create table public.post_versions(id uuid primary key default gen_random_uuid(),post uuid references public.portfolio on delete cascade,created_at timestamptz default now(),title text,summary text,body text);
alter table public.post_versions enable row level security;
revoke all on public.post_versions from public,anon,authenticated;
grant select on public.post_versions to authenticated;
create policy editor_history on public.post_versions for select to authenticated using(public.workspace_role() in ('owner','blog'));
create function gc_private.keep_version() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.post_versions(post,title,summary,body) values(old.id,old.title,old.summary,old.body);
 delete from public.post_versions where id in(select id from public.post_versions where post=old.id order by created_at desc offset 10);
 return new;
end $$;
create trigger post_changes after update of title,summary,body on public.portfolio for each row when(old.kind='post' and (old.title,old.body,old.summary) is distinct from (new.title,new.body,new.summary)) execute function gc_private.keep_version();
create table public.content_daily(item uuid references public.portfolio on delete cascade,day date default current_date,reads bigint default 0,downloads bigint default 0,primary key(item,day));
alter table public.content_daily enable row level security;
revoke all on public.content_daily from public,anon,authenticated;
grant select on public.content_daily to authenticated;
create policy read_stats on public.content_daily for select to authenticated using(public.workspace_role() in ('owner','viewer') or (public.workspace_role() in ('blog','blog_viewer') and exists(select 1 from public.portfolio p where p.id=item and p.kind='post')));
create function public.record_content(target uuid,download boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.portfolio where id=target and published_at<=now() and (not download or kind='resource')) then
 insert into public.content_daily(item,reads,downloads) values(target,(not download)::int,download::int)
 on conflict(item,day) do update set reads=public.content_daily.reads+excluded.reads, downloads=public.content_daily.downloads+excluded.downloads;
 end if;
end $$;
grant execute on function public.record_content(uuid,boolean) to anon,authenticated;
create table public.course_tests(course uuid primary key references public.portfolio on delete cascade,question text not null check(length(trim(question)) between 4 and 500),options text[] not null check(cardinality(options)=3),correct int not null check(correct between 1 and 3));
create table public.course_passes(id uuid primary key default gen_random_uuid(),course uuid references public.portfolio on delete cascade,member uuid references auth.users on delete cascade,participant text not null,issued timestamptz default now(),unique(course,member));
alter table public.course_tests enable row level security;
alter table public.course_passes enable row level security;
revoke all on public.course_tests,public.course_passes from public,anon,authenticated;
grant select,insert,update,delete on public.course_tests to authenticated;
grant select,delete on public.course_passes to authenticated;
create policy test_owner on public.course_tests for all to authenticated using(public.workspace_role()='owner') with check(public.workspace_role()='owner');
create policy pass_owner on public.course_passes for all to authenticated using(public.workspace_role()='owner');
create policy pass_reader on public.course_passes for select to authenticated using(member=auth.uid());
create function public.course_question(target uuid) returns table(question text,options text[]) language sql stable security definer set search_path='' as $$
 select t.question,t.options from public.course_tests t join public.portfolio p on p.id=t.course where p.kind='course' and p.published_at<=now() and p.id=target
$$;
create function public.complete_course(target uuid,answer int,participant text) returns uuid language plpgsql security definer set search_path='' as $$
declare n int;result uuid;
begin
 if public.member_email() is null or length(trim(coalesce(participant,''))) not between 2 and 80 then raise exception 'Confirma tu cuenta e indica tu nombre.';end if;
 select cardinality(string_to_array(replace(p.body,chr(13),''),chr(10)||'---'||chr(10))) into n from public.portfolio p where p.kind='course' and p.id=target and p.published_at<=now();
 if n is null or n=0 or (select count(*) from public.saved_content where item=target and member=auth.uid() and lesson between 0 and n-1)<>n then raise exception 'Completa las lecciones antes de continuar.';end if;
 if not exists(select 1 from public.course_tests where course=target and correct=answer) then raise exception 'Revisa las lecciones y vuelve a intentarlo.';end if;
 insert into public.course_passes(course,member,participant) values(target,auth.uid(),trim(participant)) on conflict do nothing;
 select id into result from public.course_passes where course=target and member=auth.uid();
 return result;
end $$;
revoke all on function public.complete_course(uuid,int,text),public.course_question(uuid) from public,anon;
grant execute on function public.complete_course(uuid,int,text),public.course_question(uuid) to authenticated;
create or replace function public.validate_award(code uuid) returns table(participant text,activity text,held date,issued_at timestamptz)
language sql stable security definer set search_path='' as $$
 select r.name,e.title,e.event_date,a.issued from public.awards a join public.event_registrations r on r.id=a.registration join public.events e on e.id=r.event_id where a.id=$1 and not a.revoked and r.checked_in_at is not null
 union all select c.participant,'Curso · '||p.title,c.issued::date,c.issued from public.course_passes c join public.portfolio p on p.id=c.course where c.id=$1
$$;
create function public.learning_roster(target uuid) returns table(student text,completed bigint,diploma uuid) language sql stable security definer set search_path='' as $$
 select u.email::text,count(*) filter(where s.lesson>=0),max(c.id::text)::uuid from public.saved_content s join auth.users u on u.id=s.member left join public.course_passes c on c.member=s.member and c.course=target where s.item=target and public.workspace_role()='owner' group by u.email
$$;
revoke all on function public.learning_roster(uuid) from public,anon;
grant execute on function public.learning_roster(uuid) to authenticated;
create function public.admin_trends() returns table(month date,signups bigint,appointments bigint,registrations bigint,arrivals bigint,departures bigint,reads numeric,downloads numeric,rating numeric) language sql stable security definer set search_path='' as $$
 with periods as (select generate_series(date_trunc('month',now())-interval '5 months',date_trunc('month',now()),interval '1 month') m)
 select m::date,
 (select count(*) from auth.users where created_at>=m and created_at<m+interval '1 month' and email_confirmed_at is not null),
 (select count(*) from public.appointments a join public.office_hours h on h.id=a.slot where h.starts>=m and h.starts<m+interval '1 month'),
 (select count(*) from public.event_registrations where created_at>=m and created_at<m+interval '1 month'),
 (select count(*) from public.event_registrations where checked_in_at>=m and checked_in_at<m+interval '1 month'),
 (select count(*) from public.event_registrations where checked_out_at>=m and checked_out_at<m+interval '1 month'),
 (select coalesce(sum(reads),0) from public.content_daily where day>=m::date and day<(m+interval '1 month')::date),
 (select coalesce(sum(downloads),0) from public.content_daily where day>=m::date and day<(m+interval '1 month')::date),
 (select round(avg(rating),1) from public.event_feedback where created_at>=m and created_at<m+interval '1 month')
 from periods where public.workspace_role()='owner' order by m desc
$$;
revoke all on function public.admin_trends() from public,anon;
grant execute on function public.admin_trends() to authenticated;
create function public.contact_timeline(address text) returns table(activity text,day date,details text) language sql stable security definer set search_path='' as $$
 select * from (
 select e.title,e.event_date,concat_ws(' · ','Inscripción',case when r.checked_in_at is not null then 'Asistió' end,case when a.id is not null then 'Certificado' end)
 from public.events e join public.event_registrations r on r.event_id=e.id left join public.awards a on a.registration=r.id and not a.revoked where lower(trim(r.email))=address
 union all select s.label,(s.starts at time zone 'America/Bogota')::date,'Reserva' from public.appointments b join public.office_hours s on s.id=b.slot where lower(trim(b.email))=address
 ) h where public.workspace_role()='owner' order by 2 desc
$$;
revoke all on function public.contact_timeline(text) from public,anon;
grant execute on function public.contact_timeline(text) to authenticated;
create function public.active_bookings() returns table(booking uuid,status text) language sql stable security definer set search_path='' as $$
 select a.id,case when r.answer then 'Asistirá' when r.answer=false then 'No asistirá' when r.sent_at is not null then 'Recordatorio enviado' else 'Pendiente' end from public.appointments a left join public.attendance_requests r on r.appointment_id=a.id
 where public.workspace_role() in ('owner','agenda','agenda_viewer','viewer') or a.member=auth.uid()
$$;
revoke all on function public.active_bookings() from public,anon;
grant execute on function public.active_bookings() to authenticated;
commit;
