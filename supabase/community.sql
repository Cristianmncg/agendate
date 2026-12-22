begin;
alter table public.events add column if not exists in_history boolean not null default false;
alter table public.admin_roles drop constraint if exists admin_roles_role_check;
alter table public.admin_roles add constraint admin_roles_role_check check(role in ('owner','viewer','agenda','agenda_viewer','events','events_viewer','blog','blog_viewer'));

create table public.portfolio (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('post','project','quote','resource','profile')),
 title text not null check(length(trim(title)) between 1 and 180),
 summary text not null default '', body text not null default '',
 category text not null default '', tags text not null default '',
 cover text not null default '', link text not null default '',
 file_path text, file_name text, featured boolean not null default false,
 published_at timestamptz, created_at timestamptz default now(), updated_at timestamptz default now()
);
create unique index one_profile on public.portfolio(kind) where kind='profile';
create index published_portfolio on public.portfolio(kind,published_at desc);
alter table public.portfolio enable row level security;
revoke all on public.portfolio from anon, authenticated;
grant select on public.portfolio to anon,authenticated;
grant insert,update,delete on public.portfolio to authenticated;
create policy portfolio_live on public.portfolio for select using(published_at<=now());
create policy portfolio_staff on public.portfolio for select to authenticated using(public.workspace_role() in ('owner','viewer') or (kind='post' and public.workspace_role() in ('blog','blog_viewer')));
create policy portfolio_edit on public.portfolio for all to authenticated using(public.workspace_role()='owner' or (kind='post' and public.workspace_role()='blog')) with check(public.workspace_role()='owner' or (kind='post' and public.workspace_role()='blog'));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('community-files','community-files',false,20971520,array['application/pdf','image/png','image/jpeg','image/webp','text/plain','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.presentationml.presentation']);
create policy files_owner on storage.objects for all to authenticated using(bucket_id='community-files' and public.workspace_role()='owner') with check(bucket_id='community-files' and public.workspace_role()='owner');
create policy files_live on storage.objects for select using(bucket_id='community-files' and exists(select 1 from public.portfolio p where p.kind='resource' and p.published_at<=now() and p.file_path=storage.objects.name));

create table public.conversations (
 id uuid primary key default gen_random_uuid(), post_id uuid references public.portfolio on delete cascade,
 member uuid references auth.users on delete set null, author text not null check(length(trim(author)) between 1 and 70),
 message text not null check(length(trim(message)) between 2 and 1500),
 reply text not null default '', approved boolean not null default false,
 created_at timestamptz default now()
);
alter table public.conversations enable row level security;
revoke all on public.conversations from anon, authenticated;
grant select(id,post_id,author,message,reply,approved,created_at) on public.conversations to anon, authenticated;
grant update(approved,reply),delete on public.conversations to authenticated;
grant all on public.conversations to service_role;
create policy visible_conversation on public.conversations for select using(approved and (post_id is null or exists(select 1 from public.portfolio p where p.id=post_id and p.published_at<=now())));
create policy moderate_conversation on public.conversations for all to authenticated using(public.workspace_role()='owner' or (post_id is not null and public.workspace_role()='blog')) with check(public.workspace_role()='owner' or (post_id is not null and public.workspace_role()='blog'));

create table public.event_signal(id int primary key, touched timestamptz default now());
insert into public.event_signal(id) values(1);
alter table public.event_signal enable row level security;
revoke all on public.event_signal from anon,authenticated;
grant select on public.event_signal to authenticated;
create policy metrics_team on public.event_signal for select to authenticated using(public.workspace_role() in ('owner','viewer','events','events_viewer'));
create function public.signal_metrics() returns trigger language plpgsql security definer set search_path='' as $$
begin update public.event_signal set touched=clock_timestamp() where id=1; return null; end $$;
create trigger event_change after insert or update or delete on public.events for each statement execute function public.signal_metrics();
create trigger attendance_change after insert or update or delete on public.event_registrations for each statement execute function public.signal_metrics();
alter publication supabase_realtime add table public.event_signal;
create view public.live_event_metrics with (security_invoker=true) as
select e.id,e.title,e.event_date,e.capacity,e.view_count,e.status,count(r.id) registered,count(r.checked_in_at) attended,
count(r.id) filter(where r.created_at>=now()-interval '24 hours') recent
from public.events e left join public.event_registrations r on e.id=r.event_id
where public.workspace_role() in ('owner','viewer','events','events_viewer') group by e.id;
revoke all on public.live_event_metrics from anon,authenticated;
grant select on public.live_event_metrics to authenticated;

create index conversations_member on public.conversations(member,created_at);
create function public.submit_message(display_name text,content text,article uuid default null) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise exception 'Confirma tu correo antes de escribir.'; end if;
 perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
 if exists(select 1 from public.conversations where member=auth.uid() and created_at>now()-interval '45 seconds') then raise exception 'Espera 45 segundos entre mensajes.'; end if;
 if article is not null and not exists(select 1 from public.portfolio where id=article and kind='post' and published_at<=now()) then raise exception 'Artículo no disponible.'; end if;
 insert into public.conversations(member,author,message,post_id) values(auth.uid(),trim(display_name),trim(content),article);
end $$;
revoke execute on function public.submit_message(text,text,uuid) from public,anon;
grant execute on function public.submit_message(text,text,uuid) to authenticated;
commit;
