begin;
create table public.retention_rules(
 category text primary key, label text not null, basis text not null, days integer check(days between 1 and 36500),
 warning integer not null default 15 check(warning between 0 and 3650),
 changed timestamptz not null default now(),check(days is null or warning<=days)
);
insert into public.retention_rules(category,label,basis) values
 ('appointment','Reservas y notas','Fin de la cita'),
 ('cancelled','Reservas canceladas','Fecha de cancelación'),
 ('registration','Inscripciones y asistencia','Fin del evento'),
 ('event_invite','Invitaciones a eventos','Fin del evento'),
 ('waiting','Lista de espera','Fin del evento'),
 ('response','Disponibilidad de reuniones','Cierre o fin de la reunión, el último'),
 ('invite','Invitaciones a reuniones','Cierre o fin de la reunión, el último'),
 ('notice','Avisos internos','Creación del aviso'),
 ('request','Solicitudes de privacidad','Cierre de la solicitud'),
 ('community','Comunidad y comentarios','Publicación o envío inicial'),
 ('downloads','Descargas compartidas','Registro de la descarga'),
 ('audit','Actividad del equipo','Fecha del movimiento'),
 ('newsletter','Boletín','Confirmación o alta anterior'),
 ('crm','Seguimiento de contactos','Última edición registrada');
alter table public.retention_rules enable row level security;
revoke all on public.retention_rules from public,anon,authenticated;
grant select,update(days,warning) on public.retention_rules to authenticated;
create policy retention_owner on public.retention_rules for all to authenticated using(public.workspace_role()='owner') with check(public.workspace_role()='owner');

create table public.retention_settings(id boolean primary key default true check(id),mail boolean not null default false,mandatory boolean not null default false,last_sent date,failed_at timestamptz);
insert into public.retention_settings(id) values(true);
alter table public.retention_settings enable row level security;
revoke all on public.retention_settings from public,anon,authenticated;
grant select,update(mail) on public.retention_settings to authenticated;
create policy retention_settings_owner on public.retention_settings for all to authenticated using(public.workspace_role()='owner') with check(public.workspace_role()='owner');

create table gc_private.retention_log(id bigint generated always as identity primary key,category text not null,ref text,at_time timestamptz default now(),actor uuid default auth.uid(),reason text not null,until_day date);
revoke all on gc_private.retention_log from public,anon,authenticated;
create index retention_log_ref on gc_private.retention_log(category,ref,id desc);
create function gc_private.retention_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 new.changed:=now();
 insert into gc_private.retention_log(category,reason) values(new.category,coalesce(new.days::text||' días · aviso '||new.warning::text||' días antes','Plazo suspendido'));
 return new;
end$$;
create trigger retention_log before update on public.retention_rules for each row execute function gc_private.retention_change();

alter table public.data_requests add column completed_at timestamptz;
update public.data_requests set completed_at=now() where status='Atendida';
alter table public.contact_followup add column review_id uuid unique not null default gen_random_uuid(),add column touched_at timestamptz not null default now();
create function gc_private.retention_stamp() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_table_name='data_requests' then
  if new.status='Atendida' then new.completed_at:=coalesce(old.completed_at,now());else new.completed_at:=null;end if;
 else new.touched_at:=now();end if;
 return new;
end$$;
create trigger completion_time before update on public.data_requests for each row execute function gc_private.retention_stamp();
create trigger crm_time before insert or update on public.contact_followup for each row execute function gc_private.retention_stamp();

create view gc_private.retention_inventory as
 select 'appointment' category,a.id::text ref,s.label||' · '||a.email detail,s.starts+make_interval(mins=>s.minutes) stamp from public.appointments a join public.office_hours s on a.slot=s.id
 union all select 'cancelled',id::text,label,cancelled_at from public.cancelled_bookings
 union all select r.category,r.ref,e.title||' · '||r.person,((e.event_date+make_interval(hours=>e.start_hour)) at time zone 'UTC')+(e.duration_hours-public.schedule_offset(e.base_country))*interval '1 hour' from (
 select 'registration' category,id::text ref,event_id,email person from public.event_registrations
 union all select 'event_invite',id::text,event_id,email from public.event_invitees
 union all select 'waiting',id::text,event_id,'Lista de espera' from public.event_wait) r join public.events e on e.id=r.event_id
 union all select r.category,r.ref,t.name||' · '||r.email,greatest(t.closed_at,t.meeting_end,t.archived_at) from (
 select 'response' category,id::text ref,email,topic_id from public.responses
 union all select 'invite',id::text,email,topic_id from public.invitees) r join public.topics t on t.id=r.topic_id where t.status='closed' or t.archived_at is not null
 union all select 'notice',id::text,'Aviso interno',created_at from public.member_notices
 union all select 'request',id::text,kind||' · '||email,completed_at from public.data_requests where status='Atendida'
 union all select 'community',id::text,author,created_at from public.conversations
 union all select 'downloads',member::text||'/'||item::text,'Descarga compartida',created_at from public.shared_downloads
 union all select 'audit',id::text,entity,created_at from public.staff_log
 union all select 'newsletter',id::text,email,coalesce(confirmed_at,created_at) from public.newsletter_subscribers
 union all select 'crm',review_id::text,email,touched_at from public.contact_followup;
revoke all on gc_private.retention_inventory from public,anon,authenticated;
create view gc_private.retention_due as
 select i.category,i.ref,i.detail,i.stamp,r.label,r.warning,
 greatest((i.stamp at time zone 'America/Bogota')::date+r.days,l.until_day) due,l.reason,
 (now() at time zone 'America/Bogota')::date today
 from gc_private.retention_inventory i join public.retention_rules r using(category)
 left join lateral (select until_day,reason from gc_private.retention_log x where x.category=i.category and x.ref=i.ref order by id desc limit 1) l on true
 where i.stamp<=now() and r.days is not null;
revoke all on gc_private.retention_due from public,anon,authenticated;
create function public.retention_report(details boolean default false,filter_by text default null,page_num integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if public.workspace_role() is distinct from 'owner' then raise exception 'Acceso restringido';end if;
 select jsonb_build_object('expired',count(*) filter(where due<=today),'soon',count(*) filter(where due>today and due<=today+warning),'next',min(due) filter(where due>today),'total',count(*))
 into result from gc_private.retention_due where filter_by is null or category=filter_by;
 if details then
 result:=result||jsonb_build_object('rows',(select jsonb_agg(t) from (select * from gc_private.retention_due where filter_by is null or category=filter_by order by due,category,ref limit 20 offset greatest(0,page_num)*20)t),
 'log',(select jsonb_agg(t) from (select category,reason,at_time,until_day from gc_private.retention_log order by id desc limit 15)t),
 'staff',(select count(*) from public.admin_roles),
 'verified',(select count(*) from public.admin_roles a where exists(select 1 from auth.mfa_factors f where f.status='verified' and f.user_id=a.user_id)));
 end if;
 return result;
end$$;
create function public.retention_defer(kind text,record_id text,review_day date,why text) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.workspace_role() is distinct from 'owner' then raise exception 'Acceso restringido';end if;
 if length(trim(coalesce(why,''))) not between 5 and 300 or not exists(select 1 from gc_private.retention_due where category=kind and ref=record_id and review_day>greatest(today,due) and review_day<=greatest(today,due)+3650) then raise exception 'Indica motivo y una fecha posterior a hoy y al vencimiento.';end if;
 insert into gc_private.retention_log(category,ref,reason,until_day) values(kind,record_id,why,review_day);
end$$;

create or replace function public.workspace_role() returns text language sql stable security definer set search_path='' as $$
 select case when coalesce(auth.jwt()->>'aal','aal1')<>'aal2' and exists(select 1 from auth.mfa_factors where user_id=auth.uid() and status='verified') then 'challenge'
 when exists(select 1 from public.admin_roles where user_id=auth.uid()) and (select mandatory from public.retention_settings) and coalesce(auth.jwt()->>'aal','aal1')<>'aal2' then 'enroll'
 else coalesce((select role from public.admin_roles where user_id=auth.uid()),'none') end
$$;
create function public.team_second_factor(required boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.workspace_role() is distinct from 'owner' or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'Primero configura y verifica tu propio autenticador.';end if;
 update public.retention_settings set mandatory=required;
 insert into gc_private.retention_log(category,reason) values('security',case when required then 'Doble factor exigido' else 'Doble factor opcional' end);
end$$;
revoke all on function public.retention_report,public.retention_defer,public.team_second_factor from public,anon;
grant execute on function public.retention_report,public.retention_defer,public.team_second_factor to authenticated;
create function public.retention_digest() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('recipient',p.email,'day',(now() at time zone 'America/Bogota')::date,'expired',d.expired,'soon',d.soon)
 from public.retention_settings s cross join public.privacy_contact p cross join lateral (
 select count(*) filter(where due<=today) expired,count(*) filter(where due>today and due<=today+warning) soon from gc_private.retention_due
 ) d where s.mail and s.last_sent is distinct from (now() at time zone 'America/Bogota')::date and d.expired+d.soon>0
$$;
revoke all on function public.retention_digest from public,anon,authenticated;
grant execute on function public.retention_digest to service_role;
grant select,update(last_sent,failed_at) on public.retention_settings to service_role;
select cron.schedule('gestiona-retention','0 13,15 * * *',$task$
 select net.http_post(url:='https://blsqjsyldryzzgicbllx.supabase.co/functions/v1/retention-alert',
 headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='agendate_cron')),
 body:='{}'::jsonb,timeout_milliseconds:=30000)
 where exists(select 1 from public.retention_settings where mail and last_sent is distinct from (now() at time zone 'America/Bogota')::date)
$task$);
update public.retention_rules set days=90 where category in ('notice','invite','event_invite');
update public.retention_rules set days=365 where category in ('appointment','cancelled','response','registration','waiting');
update public.retention_rules set days=730 where category='request';
update public.retention_settings set mail=true;
create function public.public_retention_terms() returns table(label text,basis text,days integer) language sql stable security definer set search_path='' as $$
 select label,basis,days from public.retention_rules where days is not null order by days,label
$$;
grant execute on function public.public_retention_terms() to anon,authenticated;
commit;