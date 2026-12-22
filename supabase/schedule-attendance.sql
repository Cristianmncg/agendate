begin;
select cron.alter_job(job_id:=jobid,active:=false) from cron.job where jobname in ('agendate-recordatorio-24h','agendate-recordatorio-eventos-24h');
select cron.schedule('gestiona-confirmaciones','* * * * *',$cron$
select net.http_post(
 url:='https://<PROJECT_REF>.supabase.co/functions/v1/attendance-mail',
 headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='agendate_cron')),
 body:='{}'::jsonb,timeout_milliseconds:=60000
) where exists(
 select 1 from public.current_invitations i left join public.attendance_requests a
 on (i.event_id=a.event_id or i.topic_id=a.topic_id) and i.starts_at=a.starts_at and i.recipient=a.recipient
 where i.starts_at>now() and i.starts_at<=now()+i.reminder_hours*interval '1 hour'
 and i.recipient like '%@%' and a.sent_at is null and coalesce(a.attempts,0)<5 and coalesce(a.retry_at,now())<=now()
);
$cron$);
commit;
