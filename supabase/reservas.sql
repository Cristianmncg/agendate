begin;
-- Public configuration only. Responses stay on appointments under its existing RLS.
alter table public.office_hours add column intake_form jsonb not null default '{}' check(jsonb_typeof(intake_form)='object' and length(intake_form::text)<3500);
alter table public.appointments add column intake jsonb, add column consent_at timestamptz, add column confirmed_at timestamptz;
update public.appointments a set confirmed_at=now() where exists(select 1 from public.meeting_plans p where p.booking=a.id);
create function gc_private.booking_final() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.booking is not null then update public.appointments set confirmed_at=clock_timestamp() where id=new.booking;end if;
 return new;
end $$;
create trigger booking_final after insert or update on public.meeting_plans for each row execute function gc_private.booking_final();

create table public.booking_notes(
 booking uuid primary key references public.appointments on delete cascade,
 notes text not null default '' check(length(notes)<=3000),
 commitments text not null default '' check(length(commitments)<=2000)
);
alter table public.booking_notes enable row level security;
revoke all on public.booking_notes from public,anon,authenticated;
grant select,insert,update on public.booking_notes to authenticated;
create policy agenda_notes on public.booking_notes for all to authenticated using(public.workspace_role() in ('owner','agenda')) with check(public.workspace_role() in ('owner','agenda'));
create policy agenda_read on public.booking_notes for select to authenticated using(public.workspace_role() in ('viewer','agenda_viewer'));

create function public.reserve_with_details(target uuid, answers jsonb, consent boolean, form_version jsonb, diagnostic text default null)
returns void language plpgsql security definer set search_path='' as $$
declare f jsonb; k text; v text; mode text; clean jsonb:='{}'; question text;
begin
 select intake_form into f from public.office_hours where id=target and available and starts>now() for update;
 if not found then raise exception 'Ese horario ya no está disponible.';end if;
 if f is distinct from form_version then raise exception 'Las preguntas cambiaron. Actualiza la página.';end if;
 if consent is not true or jsonb_typeof(answers) is distinct from 'object' then raise exception 'Revisa los datos y la autorización.';end if;
 foreach k in array array['name','phone','country','city','company','position','reason','goal','extra1','extra2','extra3'] loop
  question:=trim(f->>(k||'Label'));
  if k like 'extra%' and coalesce(question,'')='' then continue;end if;
  mode:=case when k='name' then 'required' else coalesce(f->>k,case when k in ('phone','reason') then 'required' else 'optional' end) end;
  if mode='hidden' then continue;end if;
  v:=regexp_replace(coalesce(answers->>k,''),'^[[:space:]]+|[[:space:]]+$','','g');
  if mode='required' and v='' then raise exception 'Completa las preguntas obligatorias.';end if;
  if v='' then continue;end if;
  if jsonb_typeof(answers->k)<>'string' or length(v)>(case when k in ('name','country','city','company','position') then 120 else 800 end) then raise exception 'Revisa la extensión de tus respuestas.';end if;
  if k='phone' and v!~'^[+][1-9][0-9]{7,14}$' then raise exception 'Incluye el indicativo internacional del teléfono.';end if;
  clean:=clean||jsonb_build_object(k,v);
  if k like 'extra%' then clean:=clean||jsonb_build_object(k||'Label',question);end if;
 end loop;
 perform public.handle_booking(target,false);
 update public.appointments set intake=clean||jsonb_build_object('type',coalesce(f->>'type','Reunión')),consent_at=now(),diagnostic_ref=diagnostic where slot=target and member=auth.uid();
end $$;
revoke all on function public.reserve_with_details from public,anon;
grant execute on function public.reserve_with_details to authenticated;
revoke execute on function public.handle_booking(uuid,boolean) from public,anon,authenticated;

create or replace function public.move_booking(old_slot uuid,new_slot uuid) returns void language plpgsql security definer set search_path='' as $$
declare a public.appointments; s public.office_hours; dest public.office_hours;
begin
 if old_slot=new_slot or auth.uid() is null then raise exception 'Reserva no válida';end if;
 select * into a from public.appointments where slot=old_slot and member=auth.uid() for update;
 if not found then raise exception 'La reserva cambió';end if;
 perform 1 from public.office_hours where id in(old_slot,new_slot) order by id for update;
 select * into s from public.office_hours where id=old_slot;
 select * into dest from public.office_hours where id=new_slot;
 if not found or not dest.available or dest.starts<=now() or s.starts<=now() or dest.label<>s.label or dest.minutes<>s.minutes or dest.intake_form<>s.intake_form then raise exception 'Elige otro horario disponible del mismo tipo.';end if;
 insert into public.cancelled_bookings(id,member,label,starts,reason) values(gen_random_uuid(),a.member,s.label,s.starts,'Reprogramada');
 delete from public.meeting_plans where booking=a.id;
 delete from public.attendance_requests where appointment_id=a.id;
 update public.appointments set slot=new_slot,confirmed_at=null where id=a.id;
 update public.office_hours set available=(id=old_slot) where id in(old_slot,new_slot);
 perform public.alert_member(a.member,'Nuevo horario · '||to_char(dest.starts at time zone 'America/Bogota','DD/MM/YYYY HH24:MI')||' Colombia');
end $$;
create table public.booking_templates (
 kind text primary key check(kind in ('Reunión','Asesoría','Entrevista','Colaboración','Reunión institucional')),
 settings jsonb not null check(jsonb_typeof(settings)='object' and length(settings::text)<3500)
);
alter table public.booking_templates enable row level security;
revoke all on public.booking_templates from public,anon,authenticated;
grant select,insert,update on public.booking_templates to authenticated;
create policy template_edit on public.booking_templates for all to authenticated using(public.workspace_role() in ('owner','agenda')) with check(public.workspace_role() in ('owner','agenda'));
commit;