begin;
alter table public.admin_roles drop constraint if exists admin_roles_role_check;
alter table public.admin_roles add constraint admin_roles_role_check check(role in ('owner','viewer','agenda','events','agenda_viewer','events_viewer','blog','blog_viewer'));
create or replace function public.workspace_role() returns text language sql stable security definer set search_path='' as $$
 select coalesce((select role from public.admin_roles where user_id=auth.uid()),'none')
$$;
create or replace function public.is_admin_owner() returns boolean language sql stable security definer set search_path='' as $$
 select public.workspace_role() in ('owner','agenda','events')
$$;
revoke insert,update,delete on public.admin_roles from authenticated,anon;
drop policy if exists scoped_roles on public.admin_roles;
create policy scoped_roles on public.admin_roles as restrictive for select to authenticated using(user_id=auth.uid() or public.workspace_role()='owner');
do $$
declare t text; team text; visibility text; can_write text;
begin
 foreach t in array array['topics','responses','invitees','topic_templates','events','event_registrations','event_invitees','event_categories','newsletter_subscribers','admin_settings'] loop
  team:=case when t like 'event%' or t='newsletter_subscribers' then 'events' when t='admin_settings' then 'settings' else 'agenda' end;
  visibility:=format('public.workspace_role() in (''owner'',''viewer'',%L,%L)',team,team||'_viewer');
  if t='topics' then visibility:=visibility||' or (status=''open'' and archived_at is null)';
  elsif t='events' then visibility:=visibility||' or status in (''open'',''closed'')';
  elsif t='event_categories' then visibility:='true'; end if;
  can_write:=format('public.workspace_role() in (''owner'',%L)',team);
  execute format('drop policy if exists team_read on public.%I',t);
  execute format('create policy team_read on public.%I as restrictive for select to authenticated using (%s)',t,visibility);
  execute format('drop policy if exists team_create on public.%I',t);
  execute format('create policy team_create on public.%I as restrictive for insert to authenticated with check (%s)',t,can_write);
  execute format('drop policy if exists team_update on public.%I',t);
  execute format('create policy team_update on public.%I as restrictive for update to authenticated using (%s) with check (%s)',t,can_write,can_write);
  execute format('drop policy if exists team_delete on public.%I',t);
  execute format('create policy team_delete on public.%I as restrictive for delete to authenticated using (%s)',t,can_write);
 end loop;
end $$;
grant select on public.public_site_settings, public.public_event_occupancy, public.public_slot_occupancy, public.public_topic_results to authenticated;
create or replace function public.team_notification() returns text language sql stable security definer set search_path='' as $$
 select notify_email from public.admin_settings where id=1 and public.workspace_role() in ('agenda','agenda_viewer','viewer','owner')
$$;
create or replace function public.save_notification(address text) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.workspace_role() not in ('owner','agenda') then raise exception 'Acceso denegado'; end if;
 update public.admin_settings set notify_email=address where id=1;
end $$;
create or replace function public.save_institution(title text, description text, image_url text) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.workspace_role() not in ('owner','events') then raise exception 'Acceso denegado'; end if;
 update public.admin_settings set institutional_title=title,institutional_description=description,institutional_image_url=image_url where id=1;
end $$;
revoke execute on function public.register_event(uuid,text,text,text,int,text,text) from public,anon,authenticated;
revoke execute on function public.register_response(uuid,text,text,text,text,text,int,text[],text) from public,anon,authenticated;
commit;
