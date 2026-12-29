begin;
create table gc_private.channel_daily(day date default current_date,channel text,arrivals bigint default 0,starts bigint default 0,done bigint default 0,primary key(day,channel));
revoke all on gc_private.channel_daily from public,anon,authenticated;
create function public.channel_count(source text,stage text) returns void language plpgsql security definer set search_path='' as $$
begin
 if source in ('instagram','facebook','linkedin','whatsapp','boletin','impreso') and stage in ('arrive','start','done') then
 insert into gc_private.channel_daily as t(channel,arrivals,starts,done) values(source,(stage='arrive')::int,(stage='start')::int,(stage='done')::int)
 on conflict(day,channel) do update set arrivals=t.arrivals+excluded.arrivals,starts=t.starts+excluded.starts,done=t.done+excluded.done;
 delete from gc_private.channel_daily where day<current_date-29;
 end if;
end $$;
create function public.channel_report() returns table(channel text,arrivals bigint,starts bigint,done bigint) language sql security definer stable set search_path='' as $$
 select t.channel,sum(t.arrivals)::bigint,sum(t.starts)::bigint,sum(t.done)::bigint from gc_private.channel_daily t where public.workspace_role()='owner' and t.day>=current_date-29 group by t.channel order by 2 desc
$$;
revoke all on function public.channel_count(text,text),public.channel_report() from public,anon,authenticated;
grant execute on function public.channel_count(text,text) to anon,authenticated;
grant execute on function public.channel_report() to authenticated;
notify pgrst,'reload schema';
commit;
