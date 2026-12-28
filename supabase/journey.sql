begin;
do $m$
declare src text:=pg_get_functiondef('public.consultations(text,text,jsonb,integer)'::regprocedure);
begin
 if strpos(src,'''starts'',h.starts,''label'',h.label')>0 then
 execute replace(src,'''starts'',h.starts,''label'',h.label','''starts'',h.starts,''label'',h.label,''slot'',a.slot');
 end if;
end $m$;
update public.retention_settings set mandatory=true where id;
-- The private file owns its history and portal snapshot. Both expire with it.
create or replace function gc_private.journey_history() returns trigger
language plpgsql set search_path='' as $$
declare versions jsonb; events jsonb;
begin
 if old.v->'rev' is not distinct from new.v->'rev' then return new; end if;
 events:=jsonb_build_array(jsonb_build_object('at',now(),'by',auth.uid(),'rev',new.v->'rev','stage',new.v#>>'{work,status}'))||coalesce(old.v->'events','[]');
 new.v:=new.v||jsonb_build_object('events',events-15);
 if old.v#>'{work,plan}' is not null and old.v#>'{work,plan}' is distinct from new.v#>'{work,plan}' then
 versions:=jsonb_build_array(jsonb_build_object('rev',old.v->'rev','at',old.v->'updated','plan',old.v#>'{work,plan}'))||coalesce(old.v->'versions','[]');
 new.v:=new.v||jsonb_build_object('versions',versions-3);
 end if;
 return new;
end $$;
revoke all on function gc_private.journey_history() from public,anon,authenticated;
drop trigger if exists journey_history on gc_private.intake_cache;
create trigger journey_history before update on gc_private.intake_cache for each row when (new.k like 'file:%') execute function gc_private.journey_history();

create or replace function public.journey(op text, ref text default null, rev int default null, body jsonb default '{}')
returns jsonb language plpgsql security definer set search_path='' as $$
declare f jsonb; plan jsonb; u uuid; addr text; result jsonb; feedback jsonb; n int;
begin
 if auth.uid() is null then raise exception 'Inicia sesión';end if;
 select lower(email) into addr from auth.users where id=auth.uid() and email_confirmed_at is not null and not is_anonymous;
 if op='settings' and public.workspace_role()='owner' and auth.jwt()->>'aal'='aal2' then
 if body->>'save'='true' then
 insert into gc_private.intake_cache(k,v,until_at) values('consult-settings',jsonb_build_object('daily',body->>'daily'='true','month',body->>'month'='true','follow',body->>'follow'='true','survey',body->>'survey'='true','review',body->>'review'='true'),'infinity') on conflict(k) do update set v=excluded.v;
 end if;
 return coalesce((select v from gc_private.intake_cache where k='consult-settings'),'{}');
 end if;
 if op='office' and public.workspace_role()='owner' then
 select coalesce(jsonb_agg(jsonb_build_object('id',substr(a.k,6),'created',a.v->'created','rev',a.v->'rev','status',coalesce(a.v#>>'{work,status}','Recibido'),
 'due',a.v#>>'{work,due}','expires',a.until_at,'ask',a.v#>'{reply,ask}','rating',a.v#>'{reply,rating}','result',a.v#>'{work,resultType}',
 'loss',a.v#>'{client,loss}','answered',b.v->'responded','band',a.v->'band','source',a.v->'source',
 'meeting',(select min(h.starts) from public.appointments t join public.office_hours h on t.slot=h.id where t.diagnostic_ref=substr(a.k,6) and lower(t.email)=lower(a.v#>>'{client,email}') and h.starts>now()),
 'sent',exists(select 1 from gc_private.intake_cache m where m.k='roadmail:'||substr(a.k,6) and m.until_at>now()),
 'size',octet_length(a.v::text))),'[]') into result
 from gc_private.intake_cache a left join gc_private.intake_cache b on b.k='case:'||substr(a.k,6)
 where a.k like 'file:%' and a.until_at>now();
 return result;
 end if;
 if op='mine' then
 select coalesce(jsonb_agg(jsonb_build_object('id',substr(k,6),'status',coalesce(v#>>'{work,status}','Recibido'),'plan',v->'published','rev',v->'publicRev','reply',v->'reply','expires',until_at,'goal',v#>>'{client,goal}') order by until_at desc),'[]') into result
 from gc_private.intake_cache where k like 'file:%' and until_at>now() and v->>'member'=auth.uid()::text and lower(v#>>'{client,email}')=addr;
 return result;
 end if;
 if ref is null or ref !~ '^(m-)?[0-9a-f]{8}$' then raise exception 'Referencia inválida';end if;
 select v into f from gc_private.intake_cache where k='file:'||ref and until_at>now() for update;
 if f is null then raise exception 'Sin acceso';end if;
 if op='reply' then
 if addr is null or f->>'member' is distinct from auth.uid()::text or lower(f#>>'{client,email}') is distinct from addr or rev is null or (f->>'publicRev')::int is distinct from rev then raise exception 'Actualiza la página';end if;
 n:=coalesce(jsonb_array_length(f#>'{published,steps}'),0);
 if octet_length(body::text)>5400 or jsonb_typeof(body->'done') is distinct from 'array' or jsonb_array_length(body->'done')>n
 or exists(select 1 from jsonb_array_elements(body->'done') x where x::text not in ('true','false'))
 or coalesce(body->>'rating','') not in ('','1','2','3','4','5') then raise exception 'Revisa las respuestas';end if;
 feedback:=jsonb_build_object('done',body->'done','comment',left(body->>'comment',400),'ask',coalesce(body->>'ask'='true',false),'rating',body->>'rating','at',now(),'lab',left(body->>'lab',500),'testimonial',left(body->>'testimonial',350),'notify',coalesce(body->>'notify'='true',false));
 update gc_private.intake_cache set v=v||jsonb_build_object('reply',feedback) where k='file:'||ref;
 return feedback;
 end if;
 if public.workspace_role() is distinct from 'owner' or auth.jwt()->>'aal' is distinct from 'aal2' or (f->>'rev')::int is distinct from rev or rev is null then raise exception 'Verifica tu segundo factor y actualiza la ficha';end if;
 if op='withdraw' then
 update gc_private.intake_cache set v=(v-'member'-'published'-'publicRev')||jsonb_build_object('withdrawnAt',now()) where k='file:'||ref;
 return 'true';
 end if;
 if op='share' then
 select id into u from auth.users where lower(email)=lower(f#>>'{client,email}') and email_confirmed_at is not null and not is_anonymous and deleted_at is null;
 if u is null then raise exception 'El cliente necesita una cuenta con su correo confirmado.'; end if;
 select v->'plan' into plan from gc_private.intake_cache where k='roadmail:'||ref and until_at>now();
 if plan is null or plan is distinct from body->'plan' then raise exception 'Primero envía esta versión de la hoja por correo y vuelve a abrir el caso.';end if;
 if f->'published' is distinct from plan or f->>'member' is distinct from u::text then
 f:=(f-'reply')||jsonb_build_object('publicRev',rev);
 end if;
 update gc_private.intake_cache set v=f||jsonb_build_object('member',u,'published',plan,'sharedAt',now()) where k='file:'||ref;
 return 'true';
 end if;
 raise exception 'Operación no disponible';
end $$;
revoke all on function public.journey(text,text,int,jsonb) from public,anon;
grant execute on function public.journey(text,text,int,jsonb) to authenticated;
create or replace function public.tool_click(idx int) returns void language plpgsql security definer set search_path='' as $$
begin
 if idx between 0 and 15 then
 insert into gc_private.intake_cache(k,v,until_at) values('tool:'||(now() at time zone 'America/Bogota')::date||':'||idx,'1',now()+interval '30 days')
 on conflict(k) do update set v=to_jsonb(least((gc_private.intake_cache.v::int)+1,10000000));
 end if;
end $$;
revoke all on function public.tool_click(int) from public;
grant execute on function public.tool_click(int) to anon,authenticated;
create or replace function public.tool_totals() returns jsonb language sql security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(idx,total),'{}') from (select split_part(k,':',3) idx,sum(v::int) total from gc_private.intake_cache where k like 'tool:%' and until_at>now() and public.workspace_role()='owner' group by 1) s
$$;
revoke all on function public.tool_totals() from public,anon;
grant execute on function public.tool_totals() to authenticated;
create or replace function public.journey_health() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if public.workspace_role() is distinct from 'owner' or auth.jwt()->>'aal' is distinct from 'aal2' then raise exception 'Solo administración verificada'; end if;
 return jsonb_build_object(
 'db',pg_database_size(current_database()),
 'cache',pg_total_relation_size('gc_private.intake_cache'),
 'required',(select mandatory from public.retention_settings where id),
 'pending',(select count(*) from public.admin_roles a where not exists(select from auth.mfa_factors f where f.user_id=a.user_id and status='verified')),
 'changes',(select count(*) from auth.audit_log_entries where created_at>now()-interval '24 hours' and payload->>'action' in ('user_recovery_requested','user_password_updated','factor_unenrolled','mfa_factor_unenrolled')),
 'audit',(select max(created_at) from auth.audit_log_entries),
 'failures',(select count(*) from cron.job_run_details where start_time>now()-interval '24 hours' and status='failed'),
 'delivery',(select v from gc_private.intake_cache where k='journey-alert-result' and until_at>now()));
end $$;
revoke all on function public.journey_health() from public,anon;
grant execute on function public.journey_health() to authenticated;
commit;
