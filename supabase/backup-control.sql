begin;
create table if not exists public.backup_control(
 id int primary key check(id=1),enabled boolean default true not null,
 daily int default 7 not null check(daily between 1 and 31),
 weekly int default 4 not null check(weekly between 1 and 12),
 monthly int default 6 not null check(monthly between 1 and 12),
 cadence text default 'daily' not null check(cadence in ('daily','weekly','monthly'))
);
insert into public.backup_control(id) values(1) on conflict do nothing;
create table if not exists public.backup_log(
 run bigint primary key,checked timestamptz default now(),status text check(status in ('success','failure')),
 folder text,kind text
);
alter table public.backup_control enable row level security;
alter table public.backup_log enable row level security;
revoke all on public.backup_log,public.backup_control from public,anon,authenticated;
grant select on public.backup_log,public.backup_control to authenticated;
grant update(enabled,daily,weekly,monthly,cadence) on public.backup_control to authenticated;
create policy backup_read on public.backup_log for select to authenticated using(public.workspace_role()='owner');
create policy backup_config on public.backup_control for select to authenticated using(public.workspace_role()='owner');
create policy backup_change on public.backup_control for update to authenticated using(public.workspace_role()='owner' and auth.jwt()->>'aal'='aal2') with check(public.workspace_role()='owner' and auth.jwt()->>'aal'='aal2');
notify pgrst,'reload schema';
commit;
