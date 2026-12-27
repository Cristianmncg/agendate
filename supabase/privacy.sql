begin;
create table public.privacy_contact(id boolean primary key default true check(id),name text not null,address text not null,phone text not null,email text not null);
alter table public.privacy_contact enable row level security;
revoke all on public.privacy_contact from public,anon,authenticated;
grant select on public.privacy_contact to anon,authenticated;
create policy contact_read on public.privacy_contact for select using(true);

create table public.data_requests(id uuid primary key default gen_random_uuid(),member uuid default auth.uid() references auth.users on delete set null,
 email text not null default public.member_email(),kind text not null check(kind in ('Consulta','Corrección','Supresión','Revocación','Prueba de autorización','Reclamo')),
 message text not null check(length(trim(message)) between 5 and 1500),created_at timestamptz default now() not null,
 status text not null default 'Recibida' check(status in ('Recibida','En trámite','Requiere información','Atendida')),reply text check(length(reply)<=2000));
alter table public.data_requests enable row level security;
revoke all on public.data_requests from public,anon,authenticated;
grant select,insert(kind,message),update(status,reply) on public.data_requests to authenticated;
create policy own_requests on public.data_requests for select to authenticated using(member=auth.uid() or public.workspace_role()='owner');
create policy admin_requests on public.data_requests for update to authenticated using(public.workspace_role()='owner');
create policy new_request on public.data_requests for insert to authenticated with check(member=auth.uid() and email=public.member_email());
create function gc_private.request_limit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtext(new.member::text));
 if (select count(*) from public.data_requests where member=new.member and created_at>now()-interval '1 hour')>=5 then raise exception 'Espera una hora o usa el correo de privacidad.';end if;
 return new;
end$$;
create trigger request_limit before insert on public.data_requests for each row execute function gc_private.request_limit();

alter table public.newsletter_subscribers add column confirmed_at timestamptz,add column policy_version text;
revoke all on public.newsletter_subscribers from anon,authenticated,public;
grant select(id,email,created_at,confirmed_at,policy_version) on public.newsletter_subscribers to authenticated;
create policy owner_list on public.newsletter_subscribers as restrictive for select to authenticated using(public.workspace_role()='owner');
create table gc_private.news_pending(email text primary key,token uuid unique default gen_random_uuid(),created_at timestamptz default now());
create table gc_private.delivery(email text primary key,token uuid unique default gen_random_uuid(),enabled boolean default true not null,changed timestamptz default now());
create table gc_private.preferences_log(email text,action text,created_at timestamptz default now(),version text default '2026-12-27');
revoke all on gc_private.news_pending,gc_private.delivery,gc_private.preferences_log from public,anon,authenticated;
create function public.begin_news(address text) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 delete from gc_private.news_pending where created_at<now()-interval '24 hours';
 if exists(select 1 from public.newsletter_subscribers where email=address and confirmed_at is not null) then return null;end if;
 insert into gc_private.news_pending(email) values(address) on conflict(email) do update set token=gen_random_uuid(),created_at=now() where gc_private.news_pending.created_at<now()-interval '15 minutes' returning token into result;
 return result;
end$$;
create function public.confirm_news(code uuid) returns void language plpgsql security definer set search_path='' as $$
declare addr text;
begin
 delete from gc_private.news_pending where token=code and created_at>now()-interval '24 hours' returning email into addr;
 if addr is null then raise exception 'Enlace vencido o ya utilizado.';end if;
 insert into public.newsletter_subscribers(email,confirmed_at,policy_version) values(addr,now(),'2026-12-27') on conflict(email) do update set confirmed_at=now(),optout=gen_random_uuid(),policy_version='2026-12-27';
 insert into gc_private.preferences_log(email,action) values(addr,'Boletín confirmado');
end$$;
create function public.delivery_token(address text) returns uuid language plpgsql security definer set search_path='' as $$
declare addr text:=lower(trim(address));begin
 insert into gc_private.delivery(email) values(addr) on conflict do nothing;
 return (select token from gc_private.delivery where email=addr and enabled);
end$$;
create function public.stop_reminders(code uuid) returns void language plpgsql security definer set search_path='' as $$
declare addr text;begin
 update gc_private.delivery set enabled=false,changed=now() where token=code and enabled returning email into addr;
 if addr is not null then insert into gc_private.preferences_log(email,action) values(addr,'Baja de recordatorios');end if;
end$$;
create or replace function public.stop_newsletter(code uuid) returns void language plpgsql security definer set search_path='' as $$
declare addr text;begin
 delete from public.newsletter_subscribers where optout=code returning email into addr;
 if addr is not null then
 delete from gc_private.news_pending where email=addr;
 insert into gc_private.preferences_log(email,action) values(addr,'Baja de boletín');end if;
end$$;
create function public.communication_settings(op text default 'read',target text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare addr text:=public.member_email();person uuid:=auth.uid();
begin
 if addr is null then raise exception 'Confirma tu correo.';end if;
 if target is not null then
  if public.workspace_role() is distinct from 'owner' or op not in ('read','mute','unsubscribe','stop_internal') then raise exception 'Sin permiso';end if;
  addr:=lower(trim(target));select id into person from auth.users where lower(email)=addr and email_confirmed_at is not null;
 end if;
 if op='mute' or (op='resume' and target is null) then
  insert into gc_private.delivery(email,enabled) values(addr,op='resume') on conflict(email) do update set enabled=excluded.enabled,changed=now(),token=gen_random_uuid();
 elsif op='unsubscribe' then
  delete from public.newsletter_subscribers where email=addr;
  delete from gc_private.news_pending where email=addr;
 elsif op='stop_internal' and person is not null then
  insert into public.member_settings(member,notices) values(person,false) on conflict(member) do update set notices=false;
 elsif op is distinct from 'read' then raise exception 'Operación no disponible';end if;
 if op<>'read' then insert into gc_private.preferences_log(email,action) values(addr,op||case when target is null then ' · titular' else ' · gestión' end);end if;
 return jsonb_build_object('newsletter',exists(select 1 from public.newsletter_subscribers where email=addr and confirmed_at is not null),'reminders',coalesce((select enabled from gc_private.delivery where email=addr),true),'internal',case when person is not null then coalesce((select notices from public.member_settings where member=person),true) end);
end$$;
revoke all on function public.begin_news(text),public.delivery_token(text),public.confirm_news(uuid),public.stop_reminders(uuid),public.communication_settings(text,text) from public,anon,authenticated;
grant execute on function public.begin_news(text),public.delivery_token(text) to service_role;
grant execute on function public.confirm_news(uuid),public.stop_reminders(uuid) to anon,authenticated;
grant execute on function public.communication_settings(text,text) to authenticated;
create table gc_private.event_authorizations(registration uuid primary key references public.event_registrations(id) on delete cascade,accepted_at timestamptz not null default now(),policy_version text not null);
revoke all on gc_private.event_authorizations from public,anon,authenticated;
create function public.register_authorized_event(p_event_id uuid,p_name text,p_email text,p_phone text,p_age integer,p_document_id text,p_notes text,accepted boolean)
returns public.event_registrations language plpgsql security definer set search_path='' as $$
declare item public.event_registrations;
begin
 if accepted is not true then raise exception 'Revisa la política de privacidad.';end if;
 select * into item from public.register_event(p_event_id,p_name,p_email,p_phone,p_age,p_document_id,p_notes);
 insert into gc_private.event_authorizations(registration,policy_version) values(item.id,'2026-12-27') on conflict(registration) do update set accepted_at=now(),policy_version=excluded.policy_version;
 return item;
end$$;
revoke all on function public.register_authorized_event from public,anon,authenticated;
grant execute on function public.register_authorized_event to service_role;
commit;