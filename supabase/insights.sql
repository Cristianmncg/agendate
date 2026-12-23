begin;
create table public.shared_downloads(member uuid default auth.uid() references auth.users on delete cascade,item uuid references public.portfolio on delete cascade,created_at timestamptz default now(),primary key(member,item));
alter table public.shared_downloads enable row level security;
revoke all on public.shared_downloads from public,anon,authenticated;
grant select,insert,delete on public.shared_downloads to authenticated;
create policy shared_owner on public.shared_downloads for select to authenticated using(member=auth.uid() or public.workspace_role()='owner');
create policy own_share on public.shared_downloads for insert to authenticated with check(member=auth.uid() and exists(select 1 from public.portfolio p where p.id=item and p.kind='resource' and p.published_at<=now()));
create policy revoke_share on public.shared_downloads for delete to authenticated using(member=auth.uid());
create function public.contact_resources(address text) returns table(label text,day date) language sql stable security definer set search_path='' as $$
 select p.title,d.created_at::date from public.shared_downloads d join public.portfolio p on p.id=d.item join auth.users u on u.id=d.member where lower(u.email)=address and public.workspace_role()='owner'
$$;
create function public.pending_surveys() returns table(title text) language sql stable security definer set search_path='' as $$
 select e.title from public.events e join public.event_registrations r on r.event_id=e.id where lower(r.email)=public.member_email() and r.checked_in_at is not null and not exists(select 1 from public.event_feedback f where f.registration=r.id) and ((e.event_date+make_interval(hours=>e.start_hour)) at time zone 'UTC')+(e.duration_hours-public.schedule_offset(e.base_country))*interval '1 hour' between now()-interval '30 days' and now()
$$;
revoke all on function public.contact_resources(text),public.pending_surveys() from public,anon;
grant execute on function public.contact_resources(text),public.pending_surveys() to authenticated;
create table public.audience_month(month date primary key default date_trunc('month',now())::date,total bigint default 1);
alter table public.audience_month enable row level security;
revoke all on public.audience_month from public,anon,authenticated;
grant select on public.audience_month to authenticated;
create policy audience_read on public.audience_month for select to authenticated using(public.workspace_role()='owner');
create function public.count_browser() returns void language sql security definer set search_path='' as $$
 insert into public.audience_month default values on conflict(month) do update set total=public.audience_month.total+1
$$;
grant execute on function public.count_browser() to anon,authenticated;
commit;
