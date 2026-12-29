begin;
alter table public.member_settings add column if not exists weekly_digest boolean not null default false;
create or replace function gc_private.community_digest() returns void language plpgsql security definer set search_path='' as $$
declare rec record; cutoff timestamptz:=date_trunc('week',now() at time zone 'America/Bogota') at time zone 'America/Bogota';
begin
 perform pg_advisory_xact_lock(738416);
 for rec in
 select s.member,count(*) as total from public.member_settings s
 join public.personal_choices p on p.member=s.member and p.section='topics'
 join public.conversations c on p.items ? c.category
 where s.notices and s.weekly_digest and c.approved and c.post_id is null and c.parent_id is null
 and c.created_at>=cutoff-interval '7 days' and c.created_at<cutoff
 and not exists(select 1 from public.member_notices n where n.member=s.member and n.created_at>=cutoff and n.body like 'Tu semana en Comunidad ·%')
 group by s.member loop
 perform public.alert_member(rec.member,'Tu semana en Comunidad · Conversaciones nuevas en tus temas: '||rec.total||'. Entra a Comunidad y elige Mis temas. Puedes desactivar este resumen en Perfil.');
 end loop;
end $$;
revoke all on function gc_private.community_digest() from public,anon,authenticated;
select cron.schedule('gc-community-week','0 14 * * 1','select gc_private.community_digest()');
notify pgrst,'reload schema';
commit;
