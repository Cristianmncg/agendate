begin;
create table if not exists gc_private.intake_cache (
 k text primary key, v jsonb not null, until_at timestamptz not null
);
create index if not exists intake_expiry on gc_private.intake_cache(until_at);
revoke all on gc_private.intake_cache from public,anon,authenticated;
create or replace function public.intake_store(op text, tag text, val jsonb default '{}'::jsonb, ttl int default 600, ceiling int default 1)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r jsonb; t timestamptz:=clock_timestamp(); expires timestamptz:=t+make_interval(secs=>ttl);
begin
 perform pg_advisory_xact_lock(hashtextextended(tag,42));
 delete from gc_private.intake_cache where k=tag and until_at<=t;
 select v into r from gc_private.intake_cache where k=tag for update;
 if op='read' then return r;
 elsif op='drop' or op='take' then delete from gc_private.intake_cache where k=tag;return r;
 elsif op='limit' then
  select coalesce(jsonb_agg(a),'[]'::jsonb) into r from jsonb_array_elements_text(coalesce(r,'[]'::jsonb)) a where a::timestamptz>t-make_interval(secs=>ttl);
  if jsonb_array_length(r)>=ceiling then return 'false';end if;
  val:=r||to_jsonb(t);
 elsif op='verify' then
  if r is null or r->>'digest' is distinct from val->>'digest' then return 'false';end if;
  delete from gc_private.intake_cache where k=tag;return 'true';
 elsif op='funnel' then
  if r is not null then val:=r||jsonb_build_object('steps',greatest((r->>'steps')::int,(val->>'steps')::int),'seconds',greatest((r->>'seconds')::int,(val->>'seconds')::int),'last',t,'pdf',coalesce((r->>'pdf')::bool,false) or coalesce((val->>'pdf')::bool,false));end if;
 elsif op='once' then if r is not null then return 'false';end if;
 elsif op='write' then
  if tag like 'draft:%' and r is null then
   perform pg_advisory_xact_lock(4488122);
   if (select count(*) from gc_private.intake_cache where k like 'draft:%')>=1000 then return 'false';end if;
  end if;
 else raise exception 'op';end if;
 insert into gc_private.intake_cache values(tag,val,expires) on conflict(k) do update set v=excluded.v,until_at=excluded.until_at;
 return 'true';
end $$;
revoke all on function public.intake_store from public,anon,authenticated;
grant execute on function public.intake_store to service_role;
create or replace function public.intake_board(ref text default null, mark text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if public.workspace_role() is distinct from 'owner' then raise exception 'Solo administración general';end if;
 if mark in ('responded','met') then
 update gc_private.intake_cache set v=v||jsonb_build_object(mark,now()) where k='case:'||ref and not v?mark and until_at>now();
 end if;
 select jsonb_build_object(
 'cases',coalesce(jsonb_agg((v-'proof'-'hash')||jsonb_build_object('ref',substr(k,6),'reserved',exists(select 1 from public.appointments a where a.diagnostic_ref=substr(k,6))) order by v->>'created' desc) filter(where k like 'case:%'),'[]'),
 'views',coalesce(jsonb_agg(v) filter(where k like 'view:%' and (v->>'created')::timestamptz>now()-interval '30 days'),'[]')
 ) into result from gc_private.intake_cache where until_at>now() and (k like 'case:%' or k like 'view:%');
 return result;
end $$;
revoke all on function public.intake_board from public,anon;
grant execute on function public.intake_board to authenticated;
create index if not exists gc_appointments_diagnostic on public.appointments(diagnostic_ref) where diagnostic_ref is not null;
select cron.schedule('gc-intake-clean','12 * * * *',$clean$delete from gc_private.intake_cache where until_at<=now();$clean$);
commit;