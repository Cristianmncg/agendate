begin;
create table public.resource_revisions(id uuid primary key default gen_random_uuid(),resource uuid references public.portfolio on delete cascade,file_name text,file_path text,created_at timestamptz default now());
alter table public.resource_revisions enable row level security;
revoke all on public.resource_revisions from public,anon,authenticated;
grant select on public.resource_revisions to authenticated;
create policy read_revisions on public.resource_revisions for select to authenticated using(public.workspace_role()='owner');
create function gc_private.save_revision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.kind='resource' and old.file_path is not null and new.file_path is distinct from old.file_path then
 insert into public.resource_revisions(resource,file_name,file_path) values(old.id,old.file_name,old.file_path);
 end if;
 return new;
end$$;
create trigger resource_revision after update of file_path on public.portfolio for each row execute function gc_private.save_revision();
commit;
