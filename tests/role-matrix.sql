begin;
do $$
declare who uuid; r text; a uuid:=gen_random_uuid(); n int;
begin
 if has_function_privilege('anon','public.campaign_people(uuid,timestamptz)','execute') or has_function_privilege('authenticated','public.campaign_people(uuid,timestamptz)','execute') then raise exception 'Audience grants';end if;
 insert into auth.users(id,email,email_confirmed_at) values(a,a||'@example.invalid',now());
 insert into public.personal_choices(member,section,items) values(a,'topics','[]');
 foreach r in array array['none','owner','viewer','agenda','agenda_viewer','events','events_viewer','blog','blog_viewer'] loop
 who:=gen_random_uuid();
 insert into auth.users(id,email,email_confirmed_at) values(who,who||'@example.invalid',now());
 if r<>'none' then insert into public.admin_roles(user_id,role) values(who,r);end if;
 perform set_config('request.jwt.claim.sub',who::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',who,'aal','aal2','role','authenticated')::text,true);
 set local role authenticated;
 if public.workspace_role()<>r then raise exception 'Role mismatch %',r; end if;
 if exists(select from public.personal_choices where member=a) then raise exception 'Cross-account %',r;end if;
 if r<>'owner' and exists(select from public.mail_drafts) then raise exception 'Draft access %',r;end if;
 begin
 insert into public.mail_drafts(subject,body) values('Fixture','Test');
 if r<>'owner' then raise exception 'Campaign write %',r;end if;
 exception when insufficient_privilege then if r='owner' then raise;end if; end;
 begin
 insert into public.portfolio(kind,title) values('post','Fixture');
 if r not in ('owner','blog') then raise exception 'Blog write %',r;end if;
 exception when insufficient_privilege then if r in ('owner','blog') then raise;end if; end;
 begin
 insert into public.agenda_breaks(first_day,last_day) values(current_date+990,current_date+990);
 if r not in ('owner','agenda') then raise exception 'Agenda write %',r;end if;
 exception when insufficient_privilege then if r in ('owner','agenda') then raise;end if; end;
 if r not in ('events','events_viewer','viewer','owner') and exists(select from public.event_registrations) then raise exception 'Registration read %',r;end if;
 reset role;
 end loop;
end $$;
rollback;
