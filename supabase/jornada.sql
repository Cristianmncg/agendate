begin;
create table public.office_rules(day integer primary key check(day between 1 and 7),opens time not null,closes time not null,enabled boolean default true,check(closes>opens));
alter table public.office_rules enable row level security;
revoke all on public.office_rules from public,anon,authenticated;
grant select,insert,update,delete on public.office_rules to authenticated;
create policy edit_schedule on public.office_rules for all to authenticated using(public.workspace_role() in ('owner','agenda'));
create policy read_schedule on public.office_rules for select to authenticated using(public.workspace_role() in ('viewer','agenda_viewer'));
create function gc_private.office_check() returns trigger language plpgsql security definer set search_path='' as $$
declare local_start timestamp:=new.starts at time zone 'America/Bogota'; rule public.office_rules;
begin
 select * into rule from public.office_rules where day=extract(isodow from local_start);
 if found and (not rule.enabled or local_start::time<rule.opens or local_start+make_interval(mins=>new.minutes)>local_start::date+rule.closes) then
 raise exception 'Este horario no cabe en la jornada de reservas configurada para ese día.';end if;
 return new;
end$$;
create trigger office_limits before insert or update of starts,minutes on public.office_hours for each row execute function gc_private.office_check();
create or replace function public.move_booking(old_slot uuid,new_slot uuid) returns void language plpgsql security definer set search_path='' as $$
declare diagnostic text;
begin
 if old_slot=new_slot or not exists(select 1 from public.appointments where slot=old_slot and member=auth.uid()) then raise exception 'Reserva no válida';end if;
 perform 1 from public.office_hours where id in (old_slot,new_slot) order by id for update;
 select diagnostic_ref into diagnostic from public.appointments where slot=old_slot and member=auth.uid();
 if not found then raise exception 'La reserva cambió';end if;
 perform public.handle_booking(old_slot,true);
 perform public.handle_booking(new_slot,false);
 update public.appointments set diagnostic_ref=diagnostic where slot=new_slot and member=auth.uid();
end $$;
commit;