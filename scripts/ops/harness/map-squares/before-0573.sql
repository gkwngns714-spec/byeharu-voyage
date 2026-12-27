-- 0573 PROD CHECK (read only): each hunk's pre-image is in its live body exactly once, the new names are free, the harbours the probe uses exist.
begin transaction read only;
set local statement_timeout = '15s';
select t.o, t.fn,
       (length(replace(pg_get_functiondef(t.fn::regprocedure), E'\r', '')) - length(replace(replace(pg_get_functiondef(t.fn::regprocedure), E'\r', ''), t.old, ''))) / length(t.old) as found,
       (select count(*) from unnest(array['public.harbour_square(uuid)', 'public.port_square_refusal(uuid,uuid)', 'public.leg_squares(uuid,uuid)']) u(q) where to_regprocedure(u.q) is not null) as new_taken,
       (select count(*) from public.ports p where p.kind = 'HARBOUR' and p.code in ('LIS', 'TEN', 'CAD', 'PUS')) as harbours,
       (select c.value from public.world_config c where c.key = 'map_squares_on') as switch
  from (values
  (1, 'cmd.do_buy(uuid,jsonb)', $o$  select culture into v_culture from public.ports where id = f.port_id;$o$),
  (2, 'cmd.do_sell(uuid,jsonb)', $o$  select culture into v_culture from public.ports where id = f.port_id;$o$),
  (3, 'public.storage_sale_for(uuid,uuid,uuid,numeric)', $o$    raise exception 'E_NO_SUCH_PORT: there is no such city' using errcode = 'P0001';
  end if;$o$),
  (4, 'public.hq_open_refusal(uuid,uuid)', $o$  v_slot := (select coalesce(max(h.slot), 0) + 1 from public.company_hqs h where h.player_id = p_player);$o$),
  (5, 'public.company_bring_home(uuid)', $o$  if v_home is null or v_rung > coalesce(public.sea_open_rung(), v_rung) then$o$),
  (6, 'public.sea_routes(uuid,integer,numeric,jsonb)', $o$  -- Dark, the plain rule once per distinct set of seas, as before (the tag is then a reading).$o$),
  (7, 'public.sea_routes(uuid,integer,numeric,jsonb)', $o$           case when public.seas_judged()
                then (select s.refusal from seen s where s.zone = any (r.asked) and s.refusal is not null order by s.lot, s.ord limit 1)
                else v.refusal end as refusal$o$)
  ) t(o, fn, old)
 order by t.o;
commit;
