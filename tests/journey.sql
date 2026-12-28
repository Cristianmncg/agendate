-- Run after the two migrations, wrapped with them in the same rollback transaction.
begin;
do $test$
declare owner_id uuid; member_id uuid:=gen_random_uuid(); addr text:=member_id::text||'@example.invalid'; refid text; p jsonb; vals jsonb; output jsonb;
begin
 select user_id into owner_id from public.admin_roles where role='owner' limit 1;
 if owner_id is null then raise exception 'Missing owner';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'aal','aal2','role','authenticated')::text,true);
 insert into auth.users(id,email,email_confirmed_at,is_anonymous) values(member_id,addr,now(),false);
 refid:=public.consultations('create',null,jsonb_build_object('name','Ficticio','permission',true,'email',addr,'goal','Meta'))#>>'{}';
 p:='{"title":"Hoja","steps":[{"action":"Probar"}]}'::jsonb;
 vals:=jsonb_build_object('plan',p,'status','Entrevista','notes','NO-COMPARTIR');
 perform public.consultations('save',refid,vals,0);
 perform public.consultations('save',refid,jsonb_set(vals,'{plan,title}','"Otra"'),1);
 if jsonb_array_length(public.consultations('read',refid)->'versions')<>1 then raise exception 'History'; end if;
 perform public.intake_store('write','roadmail:'||refid,jsonb_build_object('plan',p),60);
 perform public.journey('share',refid,2,jsonb_build_object('plan',p));
 perform public.journey('office');
 perform public.journey('settings',null,null,'{"save":true,"daily":true,"survey":true}');
 perform public.journey_alerts();
 perform public.tool_click(1);perform public.tool_click(1);
 perform public.tool_totals();perform public.journey_health();
 if not (select mandatory from public.retention_settings where id) then raise exception 'MFA';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'aal','aal1','role','authenticated')::text,true);
 if public.workspace_role()='owner' then raise exception 'MFA required';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'aal','aal2','role','authenticated')::text,true);
 if exists(select from jsonb_array_elements(public.journey('mine')) x where x->>'id'=refid) then raise exception 'Wrong member';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',member_id,'aal','aal1','role','authenticated')::text,true);
 output:=public.journey('mine');
 if jsonb_array_length(output)<>1 or output::text like '%NO-COMPARTIR%' or output::text like '%Otra%' then raise exception 'Portal isolation';end if;
 perform public.journey('reply',refid,2,'{"done":[true],"rating":"4"}');
 if has_function_privilege('anon','public.journey(text,text,integer,jsonb)','EXECUTE') or has_function_privilege('authenticated','public.journey_alerts()','EXECUTE') then raise exception 'Permissions';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'aal','aal2','role','authenticated')::text,true);
 perform public.journey('withdraw',refid,2);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',member_id,'aal','aal1','role','authenticated')::text,true);
 if public.journey('mine')<>'[]' then raise exception 'Withdrawal';end if;
end $test$;
select 'ok' as isolation_and_history;
rollback;
