begin;
create or replace function public.request_private_backup() returns void language plpgsql security definer set search_path='' as $$
begin
 if public.workspace_role() is distinct from 'owner' or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'Segundo factor requerido'; end if;
 perform pg_advisory_xact_lock(732860);
 if exists(select 1 from public.backup_log where checked>now()-interval '10 minutes' and kind='manual') then raise exception 'Espera diez minutos';end if;
 perform net.http_post(url:='https://blsqjsyldryzzgicbllx.supabase.co/functions/v1/private-backup',
 headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='agendate_cron')),
 body:='{"mode":"manual"}'::jsonb,timeout_milliseconds:=90000);
end $$;
revoke all on function public.request_private_backup() from public,anon;
grant execute on function public.request_private_backup() to authenticated;
select cron.schedule('gc-private-backup','0 8 * * *',$task$
 select net.http_post(url:='https://blsqjsyldryzzgicbllx.supabase.co/functions/v1/private-backup',
 headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='agendate_cron')),
 body:='{"mode":"schedule"}'::jsonb,timeout_milliseconds:=90000);
$task$);
notify pgrst,'reload schema';
commit;
