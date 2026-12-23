begin;
alter table public.brand_options add column issuer text not null default 'Gestiona con Cristian' check(length(trim(issuer)) between 2 and 70);
alter table public.portfolio add column case_study boolean not null default false,add column project_ref uuid references public.portfolio on delete set null;
create function public.contact_details() returns table(address text,diagnostics bigint,shared bigint,forms text,latest timestamptz)
language sql stable security definer set search_path='' as $$
select email_norm,count(distinct code),count(distinct resource),string_agg(distinct code,', '),max(at_time)
from (
 select lower(trim(email)) email_norm,diagnostic_ref code,null::uuid resource,created_at at_time from public.appointments
 union all select lower(trim(email)),null,null,created_at from public.event_registrations
 union all select lower(trim(u.email)),null,d.item,d.created_at from public.shared_downloads d join auth.users u on u.id=d.member
) rows where public.workspace_role()='owner' group by email_norm
$$;
revoke all on function public.contact_details from public,anon;
grant execute on function public.contact_details to authenticated;
create function public.mark_totals() returns table(item uuid,total bigint)
language sql stable security definer set search_path='' as $$
 select target,count(*) from public.feedback_marks m join public.portfolio p on p.id=m.target where m.kind='helpful' and (public.workspace_role()='owner' or (p.kind='post' and public.workspace_role() in ('blog','blog_viewer'))) group by target
$$;
revoke all on function public.mark_totals from public,anon;
grant execute on function public.mark_totals to authenticated;
create function gc_private.dismiss_proposals() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.meeting_start is distinct from old.meeting_start then update public.invitees set proposed_time=null where topic_id=new.id and proposed_time is not null;end if;
 return new;
end$$;
create trigger clear_proposals after update of meeting_start on public.topics for each row execute function gc_private.dismiss_proposals();
commit;