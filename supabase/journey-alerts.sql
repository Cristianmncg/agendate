begin;
create or replace function public.journey_alerts() returns jsonb language plpgsql security definer set search_path='' as $$
declare cfg jsonb; d date:=(now() at time zone 'America/Bogota')::date; r jsonb:='[]'; stats jsonb; queue jsonb;
begin
 select v into cfg from gc_private.intake_cache where k='consult-settings';
 if cfg is null then return r;end if;
 select jsonb_build_object('follow',count(*) filter(where a.v#>>'{work,status}'<>'Cerrado' and nullif(a.v#>>'{work,due}','')<=d::text),
 'reply',count(*) filter(where b.k is not null and not b.v?'responded'),
 'contact',count(*) filter(where a.v#>>'{reply,ask}'='true'),
 'meet',count(*) filter(where exists(select 1 from public.appointments t join public.office_hours h on t.slot=h.id where t.diagnostic_ref=substr(a.k,6) and lower(t.email)=lower(a.v#>>'{client,email}') and h.starts between now() and now()+interval '24 hours')),
 'expiry',count(*) filter(where a.until_at<=now()+interval '15 days'),
 'opened',count(*) filter(where a.v->>'created'>=(date_trunc('month',d::timestamp)-interval '1 month')::date::text and a.v->>'created'<date_trunc('month',d::timestamp)::date::text))
 into stats from gc_private.intake_cache a left join gc_private.intake_cache b on b.k='case:'||substr(a.k,6)
 where a.k like 'file:%' and a.until_at>now();
 if cfg->>'daily'='true' and exists(select 1 from jsonb_each_text(stats) where key<>'opened' and value::int>0) then
 r:=r||jsonb_build_object('kind','daily','key','daily-'||d,'stats',stats);end if;
 if cfg->>'month'='true' and extract(day from d)=1 then r:=r||jsonb_build_object('kind','month','key','month-'||d,'stats',stats);end if;
 with tasks as (
 select a.k,a.v#>>'{client,email}' as email,case
 when a.v#>>'{work,status}'='Cerrado' and cfg->>'review'='true' and a.v#>>'{reply,rating}' in ('4','5') and coalesce(a.v#>>'{reply,testimonial}','')='' then 'review'
 when a.v#>>'{work,status}'='Cerrado' and cfg->>'survey'='true' and coalesce(a.v#>>'{reply,rating}','')='' then 'survey'
 when a.v#>>'{work,status}'<>'Cerrado' and cfg->>'follow'='true' and a.v#>>'{work,due}'=d::text then 'follow' end kind
 from gc_private.intake_cache a join auth.users u on u.id::text=a.v->>'member' and lower(u.email)=lower(a.v#>>'{client,email}') and u.email_confirmed_at is not null and u.deleted_at is null
 where a.k like 'file:%' and a.until_at>now() and a.v#>>'{reply,notify}'='true'
 ),jobs as(select *,kind||'-'||substr(k,6)||case when kind='follow' then '-'||d else '' end as tag from tasks where kind is not null)
 select coalesce(jsonb_agg(jsonb_build_object('email',email,'kind',kind,'key',tag)),'[]') into queue from jobs;
 return (select coalesce(jsonb_agg(j),'[]') from jsonb_array_elements(r||queue) j where not exists(select 1 from gc_private.intake_cache a where a.k='notified:'||(j->>'key') and a.until_at>now()));
end $$;
revoke all on function public.journey_alerts() from public,anon,authenticated;
grant execute on function public.journey_alerts() to service_role;
select cron.schedule('gestiona-journey','0 13,15 * * *',$task$
 select net.http_post(url:='https://blsqjsyldryzzgicbllx.supabase.co/functions/v1/journey-alert',
 headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='agendate_cron')),
 body:='{}'::jsonb,timeout_milliseconds:=45000)
 where exists(select 1 from gc_private.intake_cache where k='consult-settings' and v::text like '%true%')
$task$);
commit;
