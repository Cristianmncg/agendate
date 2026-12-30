begin;
create table if not exists gc_private.ig_settings (
 id boolean primary key default true check(id), enabled boolean not null default true,
 automatic boolean not null default false, amount int not null default 6 check(amount between 1 and 12),
 synced timestamptz, refreshed timestamptz, issue text, nonce uuid, expires timestamptz, owner_id uuid
);
insert into gc_private.ig_settings default values on conflict do nothing;
create table if not exists gc_private.ig_posts(
 link text primary key check(link ~ '^https://www[.]instagram[.]com/(reel|p)/[a-zA-Z0-9_-]{3,64}/$'),
 caption text not null default '', poster text not null default '', kind text not null default 'IMAGE',
 added timestamptz default now(), imported boolean default false,
 title text default '', cover text default '', related text default '', selected boolean default false,
 hidden boolean default false, featured boolean default false, position integer default 100,
 clicks bigint default 0, followups bigint default 0
);
revoke all on gc_private.ig_settings,gc_private.ig_posts from public,anon,authenticated;
create or replace view gc_private.ig_visible as
 select p.link,coalesce(nullif(p.title,''),left(p.caption,185)) as title,
 coalesce(nullif(p.cover,''),p.poster) as cover,p.kind,p.related,p.featured,p.position,p.added
 from gc_private.ig_posts p cross join gc_private.ig_settings s
 where s.enabled and not p.hidden and (p.selected or (s.automatic and p.imported and s.refreshed is not null))
 order by p.featured desc,p.position,p.added desc,p.link limit (select amount from gc_private.ig_settings);
revoke all on gc_private.ig_visible from public,anon,authenticated;
create or replace function public.ig_feed() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('enabled',enabled,'posts',coalesce((select jsonb_agg(v order by featured desc,position,added desc,link) from gc_private.ig_visible v),'[]')) from gc_private.ig_settings
$$;
create or replace function public.ig_click(target text,internal boolean) returns void language sql security definer set search_path='' as $$
 update gc_private.ig_posts set clicks=clicks+(not internal)::int,followups=followups+internal::int
 where link=target and internal is not null and exists(select 1 from gc_private.ig_visible where link=target and (not internal or related<>''))
$$;
create or replace function public.ig_manage(op text default 'read',data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare state_id uuid;
begin
 if auth.uid() is null or public.workspace_role() is distinct from 'owner' or auth.jwt()->>'aal' is distinct from 'aal2' then raise insufficient_privilege;end if;
 if op='settings' then
 update gc_private.ig_settings set enabled=(data->>'enabled')::boolean,automatic=(data->>'automatic')::boolean,amount=(data->>'amount')::int where id is true;
 elsif op='save' then
 if coalesce(data->>'cover','')<>'' and data->>'cover' !~* '^https://i[.]imgur[.]com/[a-z0-9_-]+[.](png|jpg|jpeg|webp)$' then raise exception 'cover';end if;
 if length(data->>'related')>200 or (data->>'related'<>'' and data->>'related' !~ '^/[a-z0-9/-]+([?](item|event)=[a-zA-Z0-9_-]+)?$') then raise exception 'related';end if;
 insert into gc_private.ig_posts(link,title,cover,related,selected,hidden,featured,position,kind)
 values(data->>'link',left(data->>'title',185),data->>'cover',data->>'related',(data->>'selected')::boolean,(data->>'hidden')::boolean,(data->>'featured')::boolean,(data->>'position')::int,case when data->>'link' like '%/reel/%' then 'VIDEO' else 'IMAGE' end)
 on conflict(link) do update set title=excluded.title,cover=excluded.cover,related=excluded.related,selected=excluded.selected,hidden=excluded.hidden,featured=excluded.featured,position=excluded.position;
 elsif op='connect' then
 state_id:=gen_random_uuid();
 update gc_private.ig_settings set nonce=state_id,expires=now()+interval '10 minutes',owner_id=auth.uid() where id is true;
 return jsonb_build_object('state',state_id);
 elsif op='disconnect' then
 delete from vault.secrets where name='gc_ig_token';
 update gc_private.ig_settings set nonce=null,refreshed=null,automatic=false,issue=null,synced=null where id is true;
 update gc_private.ig_posts set caption='',poster='',selected=false,imported=false where imported;
 elsif op='sync' then
 if not exists(select from gc_private.ig_settings where refreshed is not null) then raise exception 'disconnected';end if;
 perform gc_private.ig_request();
 elsif op<>'read' then raise exception 'unknown';end if;
 return (select jsonb_build_object('enabled',enabled,'automatic',automatic,'amount',amount,'connected',refreshed is not null,'synced',synced,'issue',issue,'posts',coalesce((select jsonb_agg(p order by featured desc,position,added desc) from gc_private.ig_posts p),'[]')) from gc_private.ig_settings);
end $$;
create or replace function gc_private.ig_request() returns void language sql security definer set search_path='' as $$
 select net.http_post(url:='https://blsqjsyldryzzgicbllx.supabase.co/functions/v1/instagram',
 headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='agendate_cron')),
 body:='{}'::jsonb,timeout_milliseconds:=45000) from gc_private.ig_settings where refreshed is not null
$$;
revoke all on function gc_private.ig_request(),public.ig_manage(text,jsonb),public.ig_feed(),public.ig_click(text,boolean) from public,anon,authenticated;
grant execute on function public.ig_feed(),public.ig_click(text,boolean) to anon,authenticated;
grant execute on function public.ig_manage(text,jsonb) to authenticated;
select cron.schedule('gc-instagram','17 */6 * * *','select gc_private.ig_request()');
notify pgrst,'reload schema';
commit;
