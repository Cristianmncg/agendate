begin;
create table gc_private.carousel (
 singleton boolean primary key default true check(singleton),
 revision integer not null default 0,
 config jsonb not null default '{"mode":"mixed","seconds":8,"cards":[]}'
);
insert into gc_private.carousel default values;
create table gc_private.carousel_counts (
 card text primary key, views bigint not null default 0, clicks bigint not null default 0
);
revoke all on gc_private.carousel,gc_private.carousel_counts from public,anon,authenticated;
create function public.carousel_editor(payload jsonb default null, expected integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.workspace_role() is distinct from 'owner' then raise insufficient_privilege; end if;
 if payload is not null then
  if (payload->>'mode' in ('auto','manual','mixed') and (payload->>'seconds')::integer between 4 and 60
    and jsonb_typeof(payload->'cards')='array' and length(payload::text)<=100000) is not true then raise exception 'invalid config'; end if;
  update gc_private.carousel set config=payload,revision=revision+1 where revision=expected;
  if not found then raise exception 'stale'; end if;
 end if;
 return (select jsonb_build_object('config',config,'revision',revision,'counts',
 (select jsonb_object_agg(card,jsonb_build_array(views,clicks)) from gc_private.carousel_counts)) from gc_private.carousel);
end $$;
create function public.carousel_live() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_set(config,'{cards}',coalesce((select jsonb_agg(case when (card->>'hidden')::boolean
 or (card->>'from')::timestamptz>now() or (card->>'until')::timestamptz<=now()
 or (config->>'mode'='auto' and card->>'key' like 'custom:%')
 then jsonb_build_object('key',card->>'key','hidden',true) else card end order by pos)
 from jsonb_array_elements(config->'cards') with ordinality as x(card,pos)),'[]')) from gc_private.carousel
$$;
create function public.carousel_hit(k text, clicked boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if k is null or length(k)>90 or clicked is null then return; end if;
 if k in ('lab','community') or exists(select 1 from public.events where 'event:'||id::text=k and status in ('open','closed'))
 or exists(select 1 from public.portfolio where kind||':'||id::text=k and published_at<=now() and trashed_at is null)
 or (k like 'custom:%' and exists(select 1 from jsonb_array_elements(public.carousel_live()->'cards') c where c->>'key'=k and c ? 'href')) then
 insert into gc_private.carousel_counts as stats(card,views,clicks) values(k,(not clicked)::int,clicked::int)
 on conflict(card) do update set views=stats.views+excluded.views, clicks=stats.clicks+excluded.clicks;
 end if;
end $$;
revoke all on function public.carousel_editor(jsonb,integer),public.carousel_live(),public.carousel_hit(text,boolean) from public,anon,authenticated;
grant execute on function public.carousel_editor(jsonb,integer) to authenticated;
grant execute on function public.carousel_live(),public.carousel_hit(text,boolean) to anon,authenticated;
notify pgrst,'reload schema';
commit;
