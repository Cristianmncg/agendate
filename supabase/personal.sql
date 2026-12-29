begin;
create table if not exists public.personal_choices(
 member uuid not null default auth.uid() references auth.users(id) on delete cascade,
 section text not null check(section in ('office','topics','research','cash','challenge')),
 items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items)<=32 and octet_length(items::text)<=4096),
 primary key(member,section)
);
alter table public.personal_choices enable row level security;
revoke all on public.personal_choices from public,anon,authenticated;
grant select,insert,update,delete on public.personal_choices to authenticated;
drop policy if exists personal_only on public.personal_choices;
create policy personal_only on public.personal_choices for all to authenticated
 using(member=auth.uid()) with check(member=auth.uid());
commit;
