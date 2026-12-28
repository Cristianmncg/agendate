begin;
update public.privacy_contact set name='Cristian Manuel Cortes Gutierrez' where id and name in ('Cristian Manuel Cortés Gutierrez','Cristian Manuel Cortés Gutiérrez');
update public.portfolio set category='Cristian Cortes' where kind='profile' and category='Cristian Cortés';

-- Same TTL and hourly cleanup as the source intake. Keep client data out of the dashboard feed.
create or replace function gc_private.consult_init() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.k like 'case:%' and new.v ? 'brief' then
  insert into gc_private.intake_cache(k,v,until_at)
  values ('file:'||substr(new.k,6),jsonb_build_object('client',new.v->'brief','source','Punto de partida',
    'created',now(),'updated',now(),'rev',0,'band',new.v->>'band'),new.until_at)
  on conflict do nothing;
  new.v:=new.v-'brief';
 end if;
 return new;
end $$;
revoke all on function gc_private.consult_init from public,anon,authenticated;
drop trigger if exists consult_init on gc_private.intake_cache;
create trigger consult_init before insert on gc_private.intake_cache
 for each row when (new.k like 'case:%') execute function gc_private.consult_init();

create or replace function public.consultations(op text default 'list', ref text default null, payload jsonb default '{}'::jsonb, revision int default -1)
returns jsonb language plpgsql security definer set search_path='' as $$
declare rec gc_private.intake_cache%rowtype; output jsonb; ident text; nextrev integer; mail text;
begin
 if public.workspace_role() is distinct from 'owner' then raise exception 'Solo administración general'; end if;
 if op='list' then
  select coalesce(jsonb_agg(jsonb_build_object('id',substr(k,6),'name',v#>>'{client,name}','goal',v#>>'{client,goal}',
   'status',coalesce(v#>>'{work,status}','Recibido'),'due',v#>>'{work,due}','band',v->>'band','updated',v->>'updated','expires',until_at,'source',v->>'source')
   order by (v->>'updated')::timestamptz desc),'[]') into output
   from gc_private.intake_cache where k like 'file:%' and until_at>now();
  return output;
 end if;
 if op='create' then
  if (payload->>'permission') is distinct from 'true' or length(trim(coalesce(payload->>'name',''))) not between 1 and 80
   or length(trim(coalesce(payload->>'goal',''))) not between 1 and 400 or length(coalesce(payload->>'story',''))>1000 then raise exception 'Comprueba el nombre, la meta y la autorización.'; end if;
  mail:=lower(trim(coalesce(payload->>'email','')));
  if length(mail)>254 or mail !~ '^[^[:space:]<>,;@]+@[^[:space:]<>,;@]+[.][^[:space:]<>,;@]+$' then raise exception 'Revisa el correo.';end if;
  ident:='m-'||substr(gen_random_uuid()::text,1,8);
  insert into gc_private.intake_cache(k,v,until_at) values('file:'||ident,
  jsonb_build_object('client',jsonb_build_object('name',trim(payload->>'name'),'email',mail,'goal',payload->>'goal','story',payload->>'story'),
    'permissionAt',now(),'created',now(),'updated',now(),'source','Manual','rev',0),now()+interval '90 days');
  return to_jsonb(ident);
 end if;
 if ref is null or ref !~ '^(m-)?[0-9a-f]{8}$' then raise exception 'Referencia inválida';end if;
 select * into rec from gc_private.intake_cache where k='file:'||ref and until_at>now() for update;
 if not found then raise exception 'El expediente venció o no existe.'; end if;
 if op='read' then
  return rec.v||jsonb_build_object('id',ref,'expires',rec.until_at,
   'appointments',(select coalesce(jsonb_agg(jsonb_build_object('starts',h.starts,'label',h.label) order by h.starts desc),'[]')
     from public.appointments a join public.office_hours h on h.id=a.slot where a.diagnostic_ref=ref and lower(a.email)=lower(rec.v#>>'{client,email}')),
   'sent',(select v from gc_private.intake_cache where k='roadmail:'||ref and until_at>now()));
 end if;
 if (rec.v->>'rev')::int is distinct from revision then raise exception 'El expediente cambió en otra ventana. Recarga antes de guardar.';end if;
 if op='delete' then
  delete from gc_private.intake_cache where k in ('file:'||ref,'roadmail:'||ref);
  return 'true';
 end if;
 if op<>'save' or jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>24576
  or coalesce(payload->>'status','') not in ('Recibido','En estudio','Entrevista','Diagnóstico','Hoja de ruta','Seguimiento','Cerrado')
  or jsonb_typeof(payload->'plan'->'steps') is distinct from 'array' or jsonb_array_length(payload->'plan'->'steps')>10
  then raise exception 'Revisa el estado, el número de acciones o el tamaño del expediente (24 KB).';end if;
 nextrev:=revision+1;
 update gc_private.intake_cache set v=v||jsonb_build_object('work',payload,'rev',nextrev,'updated',now()) where k=rec.k;
 return to_jsonb(nextrev);
end $$;
revoke all on function public.consultations from public,anon;
grant execute on function public.consultations to authenticated;
commit;
