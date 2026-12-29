begin;
create table gc_private.weekly_opinion(
 week date not null,choice smallint not null check(choice between 0 and 3),
 votes bigint not null default 0,primary key(week,choice));
revoke all on gc_private.weekly_opinion from public,anon,authenticated;
create function public.weekly_opinion(answer integer default null,period date default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare monday date:=date_trunc('week',now() at time zone 'America/Bogota')::date;
begin
 if answer is not null then
  if period is distinct from monday or answer not between 0 and 3 then raise exception 'expired'; end if;
  insert into gc_private.weekly_opinion as t values(monday,answer,1)
  on conflict(week,choice) do update set votes=t.votes+1;
  delete from gc_private.weekly_opinion where week<monday-84;
 end if;
 return jsonb_build_object('week',monday,'counts',(select jsonb_object_agg(choice,votes) from gc_private.weekly_opinion where week=monday));
end $$;
revoke all on function public.weekly_opinion(integer,date) from public;
grant execute on function public.weekly_opinion(integer,date) to anon,authenticated;
notify pgrst,'reload schema';
commit;
