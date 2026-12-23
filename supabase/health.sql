begin;
create table public.health_checks (
 checked_at timestamptz primary key default now(),
 site boolean not null, tls boolean not null, mail text not null,
 expiry timestamptz, registry_at timestamptz, backup date
);
alter table public.health_checks enable row level security;
revoke all on public.health_checks from public,anon,authenticated;
grant select on public.health_checks to authenticated;
grant select,insert,delete on public.health_checks to service_role;
create policy health_owner on public.health_checks for select to authenticated using(public.workspace_role()='owner');
create function public.health_probe() returns jsonb language plpgsql security definer set search_path='' as $$
declare previous public.health_checks; begin
 select * into previous from public.health_checks order by checked_at desc limit 1;
 return jsonb_build_object('previous',to_jsonb(previous),'backup',(select max(day) from gc_private.content_snapshots),
 'brand',exists(select 1 from public.brand_options where id=1));
end $$;
revoke all on function public.health_probe() from public,anon,authenticated;
grant execute on function public.health_probe() to service_role;
commit;
