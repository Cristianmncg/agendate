begin;
alter table public.portfolio drop constraint portfolio_kind_check;
alter table public.portfolio add constraint portfolio_kind_check check(kind in ('profile','project','post','quote','resource','course'));
create table public.brand_options(
 id int primary key default 1 check(id=1),
 whatsapp text not null default '' check(whatsapp ~ '^([0-9]{8,15})?$'),
 contact text not null default '', instagram text not null default 'gestionaconcristian',
 accent text not null default '#ff8121' check(accent ~ '^#[0-9a-fA-F]{6}$'),
 privacy text not null default ''
);
insert into public.brand_options(whatsapp) values('573216146269');
create table public.member_settings(
 member uuid primary key default auth.uid() references auth.users on delete cascade,
 display_name text not null default '' check(length(display_name)<=80),
 notices boolean not null default true
);
create table public.saved_content(
 member uuid default auth.uid() references auth.users on delete cascade,
 item uuid references public.portfolio on delete cascade,
 lesson int default -1,created_at timestamptz default now(), primary key(member,item,lesson)
);
create table public.office_hours(
 id uuid primary key default gen_random_uuid(),label text not null check(length(trim(label)) between 1 and 100),
 starts timestamptz not null unique,minutes integer not null check(minutes between 10 and 240),
 available boolean not null default true
);
create table public.appointments(
 id uuid primary key default gen_random_uuid(), slot uuid not null unique references public.office_hours on delete restrict,
 member uuid default auth.uid() references auth.users on delete cascade,
 email text not null,created_at timestamptz default now()
);
create table public.member_notices(
 id uuid primary key default gen_random_uuid(),member uuid references auth.users on delete cascade,
 body text not null,seen boolean not null default false,created_at timestamptz default now()
);
create table public.event_wait(
 id uuid primary key default gen_random_uuid(),event_id uuid references public.events on delete cascade,
 member uuid default auth.uid() references auth.users on delete cascade,created_at timestamptz default now(),
 notified_at timestamptz,unique(member,event_id)
);
create table public.awards(
 id uuid primary key default gen_random_uuid(),registration uuid unique not null references public.event_registrations on delete cascade,
 issued timestamptz default now(),revoked boolean not null default false
);
create table public.event_feedback(
 registration uuid primary key references public.event_registrations on delete cascade,
 rating int not null check(rating between 1 and 5),note text check(length(note)<=1200),created_at timestamptz default now()
);
create table public.staff_log(
 id uuid primary key default gen_random_uuid(), actor uuid default auth.uid(), entity text, action text, created_at timestamptz default now()
);
create table public.mail_drafts(id uuid primary key default gen_random_uuid(),subject text not null,body text not null,
 created_at timestamptz default now(),sent_at timestamptz);
do $$ declare t text;begin
 foreach t in array array['brand_options','member_settings','saved_content','office_hours','appointments','member_notices','event_wait','awards','event_feedback','staff_log','mail_drafts'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;
grant select on public.brand_options, public.office_hours to anon,authenticated;
grant update on public.brand_options to authenticated;
create policy read_brand on public.brand_options for select using(true);
create policy edit_brand on public.brand_options for update to authenticated using(public.workspace_role()='owner');
grant select,insert,update,delete on public.member_settings,public.saved_content,public.mail_drafts to authenticated;
create policy own_profile on public.member_settings for all to authenticated using(member=auth.uid()) with check(member=auth.uid());
create policy own_saved on public.saved_content for all to authenticated using(member=auth.uid()) with check(member=auth.uid());
create policy manage_campaigns on public.mail_drafts for all to authenticated using(public.workspace_role()='owner') with check(public.workspace_role()='owner');
grant insert,update,delete on public.office_hours to authenticated;
create policy see_slots on public.office_hours for select using(true);
create policy edit_slots on public.office_hours for all to authenticated using(public.workspace_role() in ('agenda','owner'));
grant select on public.appointments,public.event_wait,public.staff_log,public.member_notices to authenticated;
grant update(seen) on public.member_notices to authenticated;
create policy own_notices on public.member_notices for all to authenticated using(member=auth.uid()) with check(member=auth.uid());
create policy bookings on public.appointments for select to authenticated using(member=auth.uid() or public.workspace_role() in ('agenda','agenda_viewer','viewer','owner'));
create policy waiting on public.event_wait for select to authenticated using(member=auth.uid() or public.workspace_role() in ('events','events_viewer','viewer','owner'));
grant delete on public.event_wait to authenticated;
create policy leave_queue on public.event_wait for delete to authenticated using(member=auth.uid());
create policy audit_owner on public.staff_log for select to authenticated using(public.workspace_role()='owner');

create function public.member_email() returns text language sql stable security definer set search_path='' as $$
 select lower(email) from auth.users where id=auth.uid() and email_confirmed_at is not null
$$;
create function public.alert_member(person uuid,msg text) returns void language sql security definer set search_path='' as $$
 insert into public.member_notices(member,body) select person,msg where person is not null and coalesce((select notices from public.member_settings where member=person),true)
$$;
revoke execute on function public.alert_member(uuid,text) from public,anon,authenticated;
create function public.handle_booking(target uuid,cancel_booking boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare s public.office_hours; person uuid; address text:=public.member_email();begin
 if address is null then raise exception 'Confirma tu correo primero.';end if;
 select * into s from public.office_hours where id=target for update;
 if not found or s.starts<=now() then raise exception 'Horario no disponible.';end if;
 if cancel_booking then
 delete from public.appointments where slot=target and (member=auth.uid() or public.workspace_role() in ('owner','agenda')) returning member into person;
 if not found then raise exception 'Reserva no encontrada.';end if;
 else
 if not s.available then raise exception 'Horario ocupado.';end if;
 person:=auth.uid();
 insert into public.appointments(slot,member,email) values(target,person,address);
 end if;
 update public.office_hours set available=cancel_booking where id=target;
 perform public.alert_member(person,case when cancel_booking then 'Reserva cancelada' else 'Asesoría reservada' end||' · '||to_char(s.starts at time zone 'America/Bogota','DD/MM/YYYY HH24:MI')||' Colombia');
end $$;
create function public.guard_slot() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(813754);
 if exists(select 1 from public.office_hours o where o.id<>new.id and tstzrange(o.starts,o.starts+o.minutes*interval '1 minute') && tstzrange(new.starts,new.starts+new.minutes*interval '1 minute')) then raise exception 'Este horario se cruza con otro.';end if;
 return new;
end $$;
create trigger avoid_overlap before insert or update of starts,minutes on public.office_hours for each row execute function public.guard_slot();

create function public.join_event_queue(target uuid) returns void language plpgsql security definer set search_path='' as $$
declare address text:=public.member_email();begin
 if address is null then raise exception 'Inicia sesión con un correo confirmado.';end if;
 if not exists(select 1 from public.events e where e.id=target and e.status='open' and e.capacity<=(select count(*) from public.event_registrations where event_id=target) and not exists(select 1 from public.event_registrations where event_id=target and lower(email)=address)) then raise exception 'Ya tienes una inscripción o la lista no está abierta.';end if;
 insert into public.event_wait(event_id,member) values(target,auth.uid()) on conflict do nothing;
end $$;
create function public.queue_alerts() returns trigger language plpgsql security definer set search_path='' as $$
declare ev public.events; w record;begin
 if tg_table_name='events' then ev:=new;
 else select * into ev from public.events where id=old.event_id; end if;
 if ev.status='open' and (ev.capacity is null or ev.capacity>(select count(*) from public.event_registrations where event_id=ev.id)) then
 for w in update public.event_wait set notified_at=now() where event_id=ev.id and notified_at is null returning member loop
 perform public.alert_member(w.member,'Hay cupo en '||ev.title||'. Completa la inscripción en Eventos mientras haya disponibilidad.');
 end loop;
 end if;return null;
end $$;
create trigger vacancy after delete on public.event_registrations for each row execute function public.queue_alerts();
create trigger capacity_change after update of capacity,status on public.events for each row execute function public.queue_alerts();
create function public.finish_waiting() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from public.event_wait w using auth.users u where w.member=u.id and w.event_id=new.event_id and lower(u.email)=lower(new.email);
 update public.event_wait set notified_at=null where event_id=new.event_id and (select count(*) from public.event_registrations where event_id=new.event_id)>=(select capacity from public.events where id=new.event_id);
 return null;
end $$;
create trigger registration_queue after insert on public.event_registrations for each row execute function public.finish_waiting();
create function public.issue_award(target uuid,withdraw boolean default false) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;person uuid; begin
 if public.workspace_role() not in ('owner','events') then raise exception 'Sin permiso.';end if;
 if withdraw then update public.awards set revoked=true where registration=target returning id into result;
 else
 if not exists(select 1 from public.event_registrations where id=target and checked_in_at is not null) then raise exception 'Falta validar el ingreso.';end if;
 insert into public.awards(registration) values(target) on conflict(registration) do update set revoked=false returning id into result;
 select u.id into person from auth.users u join public.event_registrations r on lower(r.email)=lower(u.email) where r.id=target;
 perform public.alert_member(person,'Tienes un nuevo certificado en Mi espacio.');
 end if;
 return result;
end $$;
create function public.validate_award(code uuid) returns table(participant text,activity text,held date,issued_at timestamptz)
language sql stable security definer set search_path='' as $$
 select r.name,e.title,e.event_date,a.issued from public.awards a join public.event_registrations r on r.id=a.registration join public.events e on e.id=r.event_id where a.id=$1 and not a.revoked and r.checked_in_at is not null
$$;
create function public.my_participation(team boolean default false) returns table(reg uuid,participant text,activity text,held date,attended boolean,certificate uuid,rating int,note text)
language sql stable security definer set search_path='' as $$
 select r.id,r.name,e.title,e.event_date,r.checked_in_at is not null,a.id,f.rating,f.note from public.event_registrations r join public.events e on e.id=r.event_id
 left join public.awards a on a.registration=r.id and not a.revoked left join public.event_feedback f on f.registration=r.id
 where case when team then public.workspace_role() in ('events','events_viewer','owner','viewer') else lower(r.email)=public.member_email() end order by e.event_date desc
$$;
create function public.rate_event(target uuid,score int,feedback text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.event_registrations r join public.events e on r.event_id=e.id where r.id=target and lower(r.email)=public.member_email() and r.checked_in_at is not null and ((e.event_date+make_interval(hours=>e.start_hour)) at time zone 'UTC')+(e.duration_hours-public.schedule_offset(e.base_country))*interval '1 hour'<=now()) then raise exception 'La encuesta se habilita al finalizar el evento para asistentes con ingreso validado.';end if;
 insert into public.event_feedback(registration,rating,note) values(target,score,feedback) on conflict(registration) do update set rating=score,note=feedback;
end $$;
create function public.my_messages() returns table(message text,reply text,approved boolean,created_at timestamptz) language sql stable security definer set search_path='' as $$
 select c.message,case when c.approved then c.reply else '' end,c.approved,c.created_at from public.conversations c where c.member=auth.uid() order by c.created_at desc
$$;
create function public.reply_notice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.approved and new.reply<>'' and (new.reply<>old.reply or not old.approved) then perform public.alert_member(new.member,'Respondimos a tu mensaje. Consulta Mis conversaciones.');end if;
 return new;
end $$;
create trigger reply_notification after update on public.conversations for each row execute function public.reply_notice();
create function public.public_impact() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('Eventos realizados',(select count(*) from public.events where in_history and status<>'draft' and event_date<current_date),'Proyectos',(select count(*) from public.portfolio where kind='project' and published_at<=now()),'Recursos',(select count(*) from public.portfolio where kind='resource' and published_at<=now()),'Artículos',(select count(*) from public.portfolio where kind='post' and published_at<=now()))
$$;
create function public.staff_activity() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and public.workspace_role()<>'none' then
 insert into public.staff_log(entity,action) values(tg_table_name,tg_op);
 end if;return null;
end $$;
do $$ declare t text;begin
 foreach t in array array['topics','events','portfolio','conversations','admin_roles','office_hours','awards','brand_options','mail_drafts','admin_settings'] loop
 execute format('create trigger audit_activity after insert or update or delete on public.%I for each statement execute function public.staff_activity()',t);
 end loop;
end $$;

create schema if not exists gc_private;
revoke all on schema gc_private from public,authenticated,anon;
create table gc_private.content_snapshots(day date primary key default current_date, snapshot jsonb);
create function gc_private.snapshot_content() returns void language plpgsql security definer set search_path='' as $$
begin
 insert into gc_private.content_snapshots(snapshot) values(jsonb_build_object('content',(select jsonb_agg(p) from public.portfolio p),'brand',(select to_jsonb(b) from public.brand_options b),'events',(select jsonb_agg(e) from public.events e))) on conflict do nothing;
 delete from gc_private.content_snapshots where day<current_date-13;
end $$;
create function public.content_backup(snapshot_date date default null) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if public.workspace_role()<>'owner' then raise exception 'Sin permiso.';end if;
 if snapshot_date is null then return (select jsonb_agg(day order by day desc) from gc_private.content_snapshots);end if;
 return (select snapshot from gc_private.content_snapshots where day=snapshot_date);
end $$;
select gc_private.snapshot_content();
select cron.schedule('gestiona-content-backup','15 7 * * *','select gc_private.snapshot_content()');

alter table public.newsletter_subscribers add column optout uuid not null default gen_random_uuid() unique;
create function public.stop_newsletter(code uuid) returns void language sql security definer set search_path='' as $$
 delete from public.newsletter_subscribers where optout=code
$$;
grant execute on function public.public_impact(),public.validate_award(uuid),public.stop_newsletter(uuid) to authenticated,anon;
do $$ declare f text;begin
 foreach f in array array['member_email()','handle_booking(uuid,boolean)','join_event_queue(uuid)','issue_award(uuid,boolean)','rate_event(uuid,int,text)','my_participation(boolean)','my_messages()','content_backup(date)'] loop
 execute format('revoke all on function public.%s from public,anon',f);
 execute format('grant execute on function public.%s to authenticated',f);
 end loop;
end $$;
create or replace function public.workspace_role() returns text language sql stable security definer set search_path='' as $role$
 select case when coalesce(auth.jwt()->>'aal','aal1')<>'aal2' and exists(select 1 from auth.mfa_factors where user_id=auth.uid() and status='verified') then 'challenge' else coalesce((select role from public.admin_roles where user_id=auth.uid()),'none') end
$role$;
commit;

