begin;
alter table public.conversations add column parent_id uuid references public.conversations(id) on delete cascade;
grant select(parent_id) on public.conversations to authenticated,anon;
create function public.submit_reply(display_name text,content text,parent uuid) returns void language plpgsql security definer set search_path='' as $$
declare msg public.conversations;
begin
 select * into msg from public.conversations where id=parent and approved and parent_id is null for share;
 if not found then raise exception 'Conversación no disponible';end if;
 perform public.submit_message(display_name,content,msg.post_id);
 update public.conversations set parent_id=parent,category=msg.category where member=auth.uid() and created_at=now() and not approved;
end$$;
revoke all on function public.submit_reply from public,anon;
grant execute on function public.submit_reply to authenticated;
create function gc_private.thread_notice() returns trigger language plpgsql security definer set search_path='' as $$
declare person uuid;
begin
 if new.approved and not old.approved and new.parent_id is not null then
 select member into person from public.conversations where id=new.parent_id and approved;
 if person is not null and person<>new.member and coalesce((select notices from public.member_settings where member=person),true) then
 insert into public.member_notices(member,body) values(person,'Hay una respuesta nueva en tu conversación de '||coalesce(new.category,'Comunidad')||'.');
 end if;
 end if;
 if old.approved and not new.approved and new.parent_id is null then update public.conversations set approved=false where parent_id=new.id and approved;end if;
 return new;
end$$;
create trigger notify_thread after update of approved on public.conversations for each row execute function gc_private.thread_notice();
commit;
