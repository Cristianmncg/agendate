begin;
create or replace function public.channel_count(source text,stage text) returns void language plpgsql security definer set search_path='' as $$
begin
 if source ~ '^(instagram|facebook|linkedin|whatsapp|boletin|impreso)(-[ab])?$' and stage in ('arrive','start','done') then
 insert into gc_private.channel_daily as t(channel,arrivals,starts,done) values(source,(stage='arrive')::int,(stage='start')::int,(stage='done')::int)
 on conflict(day,channel) do update set arrivals=t.arrivals+excluded.arrivals,starts=t.starts+excluded.starts,done=t.done+excluded.done;
 delete from gc_private.channel_daily where day<current_date-29;
 end if;
end $$;
commit;
