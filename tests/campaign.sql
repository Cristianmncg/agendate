begin;
do $$
declare person uuid:=gen_random_uuid(); address text:=person||'@example.invalid'; draft_id uuid;
begin
 insert into auth.users(id,email,email_confirmed_at) values(person,address,now());
 insert into public.member_settings(member,display_name,newsletter_topic) values(person,'Ensayo','resources');
 insert into public.newsletter_subscribers(email) values(address);
 insert into public.mail_drafts(subject,body,audience) values('Ensayo','Sin envío','resources') returning id into draft_id;
 if exists(select from public.campaign_people(draft_id,now()) where email=address) then raise exception 'Unconfirmed';end if;
 update public.newsletter_subscribers set confirmed_at=now() where email=address;
 if not exists(select from public.campaign_people(draft_id,now()) where email=address and greeting='Ensayo') then raise exception 'Missing';end if;
 update public.mail_drafts set audience='all' where id=draft_id;
 if exists(select from public.campaign_people(draft_id,now()) where email=address) then raise exception 'Wrong segment';end if;
 delete from public.newsletter_subscribers where email=address;
 if exists(select from public.member_settings where member=person and newsletter_topic<>'') then raise exception 'Stale preference';end if;
 if exists(select from public.campaign_people(draft_id,now()) where email=address) then raise exception 'Opt-out';end if;
end $$;
rollback;
