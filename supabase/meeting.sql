begin;
create table public.meeting_plans(
 topic uuid unique references public.topics on delete cascade,
 booking uuid unique references public.appointments on delete cascade,
 starts timestamptz not null, room text, recipients text[] not null,
 check(num_nonnulls(topic,booking)=1)
);
alter table public.meeting_plans enable row level security;
revoke all on public.meeting_plans from anon,authenticated;
grant select(topic,booking,starts,room) on public.meeting_plans to authenticated;
grant all on public.meeting_plans to service_role;
create policy meeting_access on public.meeting_plans for select to authenticated using (
 public.workspace_role() in ('owner','agenda') or exists(select 1 from public.appointments a where a.id=booking and a.member=auth.uid())
);
create function public.finalize_meeting(t uuid,b uuid,expected timestamptz,at_time timestamptz,link text,emails text[],weekday text,hour_index integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; s public.office_hours; a public.appointments; row_t public.topics;
begin
 if at_time<=now() or at_time is null or num_nonnulls(t,b)<>1 then raise exception 'Fecha inválida';end if;
 if t is not null then
 update public.topics set status='closed',closed_at=now(),winner_day=weekday,winner_hour_idx=hour_index,meeting_start=at_time,
 meeting_end=at_time+coalesce(duration_hours,1)*interval '1 hour', reminder_sent=case when meeting_start=at_time then reminder_sent else false end
 where id=t and archived_at is null and meeting_start is not distinct from expected returning * into row_t;
 if not found then raise exception 'El asunto cambió. Actualiza la página.';end if;
 insert into public.meeting_plans(topic,starts,room,recipients) values(t,at_time,link,emails)
 on conflict(topic) do update set starts=excluded.starts,room=excluded.room,recipients=excluded.recipients;
 result:=to_jsonb(row_t);
 else
 select * into a from public.appointments where id=b for update;
 select * into s from public.office_hours where id=a.slot and starts=expected and starts>now() for update;
 if not found then raise exception 'La reserva cambió o venció.';end if;
 if at_time<>s.starts then update public.office_hours set starts=at_time where id=s.id;end if;
 insert into public.meeting_plans(booking,starts,room,recipients) values(b,at_time,link,array[a.email])
 on conflict(booking) do update set starts=excluded.starts,room=excluded.room,recipients=excluded.recipients;
 result:=jsonb_build_object('email',a.email,'title',s.label,'minutes',s.minutes,'slot',s.id);
 end if;
 return result;
end$$;
revoke all on function public.finalize_meeting from public,anon,authenticated;
grant execute on function public.finalize_meeting to service_role;
create or replace view public.current_invitations as
 select e.id event_id,null::uuid topic_id, lower(trim(r.email)) recipient, e.title,
 ((e.event_date + make_interval(hours=>e.start_hour)) at time zone 'UTC') - public.schedule_offset(e.base_country)*interval '1 hour' starts_at,
 e.reminder_hours,e.base_country,e.location,null::uuid appointment_id
 from public.events e join public.event_registrations r on r.event_id=e.id
 where e.status in ('open','closed') and r.checked_in_at is null and e.event_date>=current_date-1
 union
 select null::uuid,t.id,lower(trim(r.email)),t.name,t.meeting_start,t.reminder_hours,t.base_country,p.room,null::uuid
 from public.topics t join (select topic_id,email from public.responses union select topic_id,email from public.invitees) r on r.topic_id=t.id left join public.meeting_plans p on p.topic=t.id and p.starts=t.meeting_start
 where (p.topic is null or lower(trim(r.email))=any(p.recipients)) and t.status='closed' and t.archived_at is null and t.meeting_start is not null
 union
 select null::uuid,null::uuid,lower(trim(a.email)),s.label,s.starts,3::smallint,'CO',p.room,a.id
 from public.appointments a join public.office_hours s on s.id=a.slot left join public.meeting_plans p on p.booking=a.id and p.starts=s.starts where s.starts>now();
commit;
