begin;
alter table public.portfolio drop constraint portfolio_kind_check;
alter table public.portfolio add constraint portfolio_kind_check check(kind in ('profile','project','post','quote','resource','course','milestone'));
commit;
