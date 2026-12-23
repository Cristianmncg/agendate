begin;
alter table public.invitees add column received_at timestamptz,add column proposed_time timestamptz;
alter table public.event_invitees add column received_at timestamptz;
create function public.invitation_response(target uuid,kind text,proposed timestamptz default null,ack boolean default false)
returns boolean language plpgsql security definer set search_path='' as $$
declare addr text:=public.member_email();
begin
 if addr is null then return false;end if;
 if kind='event' then
 if not ack then return exists(select 1 from public.event_invitees where event_id=target and lower(trim(email))=addr);end if;
 update public.event_invitees set received_at=coalesce(received_at,now()) where event_id=target and lower(trim(email))=addr;
 return found;
 elsif kind='topic' then
 if not ack then return exists(select 1 from public.invitees where topic_id=target and lower(trim(email))=addr);end if;
 if proposed<=now() then raise exception 'Selecciona una hora futura';end if;
 update public.invitees set received_at=coalesce(received_at,now()),proposed_time=coalesce(proposed,proposed_time) where topic_id=target and lower(trim(email))=addr;
 return found;
 end if;
 return false;
end$$;
revoke all on function public.invitation_response from public,anon;
grant execute on function public.invitation_response to authenticated;
commit;