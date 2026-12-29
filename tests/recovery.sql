begin;
create temp table restored_posts (like public.portfolio including constraints including indexes);
create temp table restored_events (like public.events including constraints including indexes);
create temp table sample_events (like public.events including defaults);
insert into sample_events(id,title,event_date,start_hour,duration_hours,status)
 values(gen_random_uuid(),'Simulación local',current_date,10,1,'open');
create temp table restored_brand (like public.brand_options including constraints including indexes);
do $$
declare s jsonb;
begin
 select snapshot into strict s from gc_private.content_snapshots order by day desc limit 1;
 if not (s ?& array['content','brand','events']) then raise exception 'Copia incompleta'; end if;
 insert into restored_posts select * from jsonb_populate_recordset(null::public.portfolio,nullif(s->'content','null'));
 insert into restored_events select * from jsonb_populate_recordset(null::public.events,nullif(s->'events','null'));
 insert into restored_brand select * from jsonb_populate_record(null::public.brand_options,s->'brand');
 if (select count(*) from restored_posts)<>coalesce(jsonb_array_length(nullif(s->'content','null')),0)
 or (select count(*) from restored_events)<>coalesce(jsonb_array_length(nullif(s->'events','null')),0)
 or (select to_jsonb(b) from restored_brand b) is distinct from s->'brand' then raise exception 'Datos inconsistentes';end if;
 insert into restored_events select * from jsonb_populate_recordset(null::public.events,(select jsonb_agg(e) from sample_events e));
 if not exists(select from restored_events r join sample_events t using(id) where to_jsonb(r)=to_jsonb(t)) then raise exception 'Evento simulado incorrecto';end if;
 delete from restored_events where id in (select id from sample_events);
end $$;
select (select max(day) from gc_private.content_snapshots) as backup_day,
 (select count(*) from restored_posts) as posts,(select count(*) from restored_events) as events,
 (select count(*) from restored_brand) as brand,
 (select active from cron.job where jobname='gestiona-prioridad') as queue_active,
 (select status from cron.job_run_details join cron.job using(jobid) where jobname='gestiona-prioridad' order by start_time desc limit 1) as queue_status;
rollback;
