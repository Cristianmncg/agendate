begin;
create function public.planner_entries() returns table(kind text,ref uuid,title text,starts timestamptz,ends timestamptz,conflict boolean)
language sql stable security definer set search_path='' as $$
 with access as(select public.workspace_role() r), entries as (
 select 'agenda' kind,id ref,name title,meeting_start starts,meeting_end ends from public.topics where status='closed' and archived_at is null and meeting_start is not null
 union all select 'slots',s.id,s.label,s.starts,s.starts+make_interval(mins=>s.minutes+s.buffer) from public.office_hours s where not s.available
 union all select 'manage-events',id,title,((event_date+make_interval(hours=>start_hour)) at time zone 'UTC')-public.schedule_offset(base_country)*interval '1 hour',
 ((event_date+(start_hour+duration_hours)*interval '1 hour') at time zone 'UTC')-public.schedule_offset(base_country)*interval '1 hour' from public.events where status in ('open','closed')
 )
 select e.*,exists(select from entries x where x.ref<>e.ref and x.starts<e.ends and e.starts<x.ends)
 from entries e,access where r in ('owner','viewer') or case when e.kind='manage-events' then r in ('events','events_viewer') else r in ('agenda','agenda_viewer') end order by starts
$$;
revoke all on function public.planner_entries from public,anon;
grant execute on function public.planner_entries to authenticated;
create table public.work_log(
 ref uuid primary key,kind text not null check(kind in ('agenda','slots','manage-events')),notes text check(length(notes)<=4000),
 responsible text check(length(responsible)<=100),due date,done boolean default false,updated_by uuid default auth.uid()
);
alter table public.work_log enable row level security;
revoke all on public.work_log from public,anon,authenticated;
grant select,insert,update on public.work_log to authenticated;
create policy team_log on public.work_log for all to authenticated using(public.workspace_role()='owner' or public.workspace_role()=case when kind='manage-events' then 'events' else 'agenda' end)
 with check(exists(select from public.planner_entries() p where p.ref=work_log.ref and p.kind=work_log.kind) and (public.workspace_role()='owner' or public.workspace_role()=case when kind='manage-events' then 'events' else 'agenda' end));
alter table public.portfolio add column trashed_at timestamptz,add constraint trash_hidden check(trashed_at is null or published_at is null);
grant select(trashed_at) on public.portfolio to anon,authenticated;
grant update(trashed_at) on public.portfolio to authenticated;
alter table public.conversations add column featured boolean default false, add column solved boolean default false,add column category text default 'General' check(length(category)<=50);
grant select(featured,solved,category) on public.conversations to anon,authenticated;
grant update(featured,solved,category) on public.conversations to authenticated;
create table public.feedback_marks(
 member uuid default auth.uid() references auth.users on delete cascade,
 target uuid not null,kind text check(kind in ('report','helpful','like')),created_at timestamptz default now(),primary key(member,target,kind)
);
alter table public.feedback_marks enable row level security;
revoke all on public.feedback_marks from public,anon,authenticated;
grant select,insert,delete on public.feedback_marks to authenticated;
create policy own_marks on public.feedback_marks for all to authenticated using(member=auth.uid()) with check(member=auth.uid() and case when kind='helpful' then exists(select from public.portfolio p where p.id=target and p.published_at<=now()) else exists(select from public.conversations c where c.id=target and c.approved) end);
create policy view_feedback on public.feedback_marks for select to authenticated using(public.workspace_role()='owner');
create table public.community_blocks(member uuid primary key references auth.users on delete cascade);
alter table public.community_blocks enable row level security;
revoke all on public.community_blocks from public,anon,authenticated;
create function public.block_author(target uuid,blocked boolean) returns void language plpgsql security definer set search_path='' as $$
declare person uuid;
begin
 if public.workspace_role() is distinct from 'owner' then raise exception 'Sin permiso';end if;
 select member into person from public.conversations where id=target;
 if person is null or person=auth.uid() then raise exception 'Autor no disponible';end if;
 if blocked then insert into public.community_blocks values(person) on conflict do nothing;
 else delete from public.community_blocks where member=person;end if;
end$$;
revoke all on function public.block_author from public,anon;
grant execute on function public.block_author to authenticated;
create function gc_private.check_block() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select from public.community_blocks where member=new.member) then raise exception 'Publicación restringida';end if;
 return new;
end$$;
create trigger community_access before insert on public.conversations for each row execute function gc_private.check_block();
alter table public.contact_followup add column stage text check(length(stage)<=60),add column organization text check(length(organization)<=100);
alter table public.appointments add column diagnostic_ref text check(diagnostic_ref ~ '^[0-9a-f]{8}$');
create function public.link_diagnostic(target_slot uuid,code text) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.appointments set diagnostic_ref=code where slot=target_slot and member=auth.uid();
 if not found then raise exception 'Reserva no encontrada';end if;
end$$;
revoke all on function public.link_diagnostic from public,anon;
grant execute on function public.link_diagnostic to authenticated;
commit;
