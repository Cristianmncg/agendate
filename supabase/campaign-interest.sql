begin;
alter table public.member_settings add column if not exists newsletter_topic text not null default '' check(newsletter_topic in ('','events','resources','articles'));
alter table public.mail_drafts add column if not exists audience text not null default 'all' check(audience in ('all','events','resources','articles'));
create or replace function public.campaign_people(draft uuid,until_at timestamptz)
returns table(id uuid,email text,optout uuid,greeting text)
language sql stable security definer set search_path='' as $$
 select distinct on (n.id) n.id,n.email::text,n.optout,case when d.audience='all' then '' else left(trim(s.display_name),60) end
 from public.mail_drafts d join public.newsletter_subscribers n on n.confirmed_at<=until_at
 left join auth.users u on lower(u.email)=lower(n.email) and u.email_confirmed_at is not null and u.deleted_at is null
 left join public.member_settings s on s.member=u.id
 where d.id=draft and d.sent_at is null and ((d.audience='all' and coalesce(s.newsletter_topic,'') in ('','events')) or d.audience=s.newsletter_topic)
 and (d.last_recipient is null or n.id>d.last_recipient)
 order by n.id limit 101
$$;
revoke all on function public.campaign_people(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.campaign_people(uuid,timestamptz) to service_role;
create or replace function gc_private.reset_topic() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update public.member_settings s set newsletter_topic='' from auth.users u where u.id=s.member and lower(u.email)=lower(old.email) and s.newsletter_topic<>'';
 return old;
end $$;
drop trigger if exists clear_newsletter_topic on public.newsletter_subscribers;
create trigger clear_newsletter_topic after delete on public.newsletter_subscribers for each row execute function gc_private.reset_topic();
notify pgrst,'reload schema';
commit;
