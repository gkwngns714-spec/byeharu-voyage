-- before-0609.sql: READ ONLY, one select inside a read-only transaction (supabase db query --linked -f). Run BEFORE the push of 0609.
-- Expect: head 20260818000608 (0608 stands below this file); applied false; every anchor 1 (each of the 16 hunks is written against the
-- body production serves: an anchor at 0 or 2 means 0608 or a later file moved that line, and 0609 would refuse itself, nothing
-- changed); needs true (the bodies the new doors call are there); stores_in_hold true (production keeps stores in the hold, the fault
-- this file mends); jobs: how many standing jobs stand now and how many of them wait (a figure for the after-check, no more).
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  to_regprocedure('cmd.move_stored(uuid,text,integer)') is not null or exists (select 1 from public.world_config c where c.key = 'make_ready_days') as applied,
  (select (length(d.def) - length(replace(d.def, $a$  v_name   text;
begin$a$, ''))) / length($a$  v_name   text;
begin$a$)
     from (select replace(pg_get_functiondef('cmd.make_ready(uuid,text[],boolean)'::regprocedure), E'\r', '') as def) d) as ready_1,
  (select (length(d.def) - length(replace(d.def, $a$          v_verb := 'PROVISION';
          v_args := jsonb_build_object('mode', 'FULL');$a$, ''))) / length($a$          v_verb := 'PROVISION';
          v_args := jsonb_build_object('mode', 'FULL');$a$)
     from (select replace(pg_get_functiondef('cmd.make_ready(uuid,text[],boolean)'::regprocedure), E'\r', '') as def) d) as ready_2,
  (select (length(d.def) - length(replace(d.def, $a$          v_lines := v_lines || jsonb_build_array(v_res || jsonb_build_object('fleet_id', r.id, 'fleet', r.name, 'fix', v_fix, 'ok', true));$a$, ''))) / length($a$          v_lines := v_lines || jsonb_build_array(v_res || jsonb_build_object('fleet_id', r.id, 'fleet', r.name, 'fix', v_fix, 'ok', true));$a$)
     from (select replace(pg_get_functiondef('cmd.make_ready(uuid,text[],boolean)'::regprocedure), E'\r', '') as def) d) as ready_3,
  (select (length(d.def) - length(replace(d.def, $a$  return v_res || jsonb_build_object('ok', true, 'queue', cmd.queue(p_fleet),$a$, ''))) / length($a$  return v_res || jsonb_build_object('ok', true, 'queue', cmd.queue(p_fleet),$a$)
     from (select replace(pg_get_functiondef('cmd.replace_lines(uuid,jsonb,integer,jsonb)'::regprocedure), E'\r', '') as def) d) as replace_1,
  (select (length(d.def) - length(replace(d.def, $a$            v_res := public.capital_pays(v_cap, v_pl.nation_id, v_me, 'VOYAGE_REWARD', v_duc, null, false, null);$a$, ''))) / length($a$            v_res := public.capital_pays(v_cap, v_pl.nation_id, v_me, 'VOYAGE_REWARD', v_duc, null, false, null);$a$)
     from (select replace(pg_get_functiondef('world.first_voyages()'::regprocedure), E'\r', '') as def) d) as voyages_1,
  (select (length(d.def) - length(replace(d.def, $a$            perform public.city_pays(v_cap, v_me, 'VOYAGE_REWARD', v_duc, null);$a$, ''))) / length($a$            perform public.city_pays(v_cap, v_me, 'VOYAGE_REWARD', v_duc, null);$a$)
     from (select replace(pg_get_functiondef('world.first_voyages()'::regprocedure), E'\r', '') as def) d) as voyages_2,
  (select (length(d.def) - length(replace(d.def, $a$  v_tax     bigint := 0;   -- 0122: the profit tax this sale pays$a$, ''))) / length($a$  v_tax     bigint := 0;   -- 0122: the profit tax this sale pays$a$)
     from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as def) d) as sell_1,
  (select (length(d.def) - length(replace(d.def, $a$  perform public.city_pays(f.port_id, f.player_id, 'SELL', q.total,
    public.emit_event(f.player_id, 'SOLD', jsonb_build_object($a$, ''))) / length($a$  perform public.city_pays(f.port_id, f.player_id, 'SELL', q.total,
    public.emit_event(f.player_id, 'SOLD', jsonb_build_object($a$)
     from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as def) d) as sell_2,
  (select (length(d.def) - length(replace(d.def, $a$      || coalesce(nullif(current_setting('byeharu.job_said', true), '')::jsonb, '{}'::jsonb)));$a$, ''))) / length($a$      || coalesce(nullif(current_setting('byeharu.job_said', true), '')::jsonb, '{}'::jsonb)));$a$)
     from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as def) d) as sell_3,
  (select (length(d.def) - length(replace(d.def, $a$    perform public.pay_city(f.player_id, f.port_id, 'TAX', v_tax, null);$a$, ''))) / length($a$    perform public.pay_city(f.player_id, f.port_id, 'TAX', v_tax, null);$a$)
     from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as def) d) as sell_4,
  (select (length(d.def) - length(replace(d.def, $a$  v_wages := public.pay_wages(p_fleet, f.port_id, v_profit - v_tax, null);$a$, ''))) / length($a$  v_wages := public.pay_wages(p_fleet, f.port_id, v_profit - v_tax, null);$a$)
     from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as def) d) as sell_5,
  (select (length(d.def) - length(replace(d.def, $a$  v_tax    bigint := 0;
  v_debt   bigint := 0;$a$, ''))) / length($a$  v_tax    bigint := 0;
  v_debt   bigint := 0;$a$)
     from (select replace(pg_get_functiondef('public.storage_sale_for(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') as def) d) as stored_1,
  (select (length(d.def) - length(replace(d.def, $a$  perform public.city_pays(p_port, p_player, 'SELL', q.total,
    public.emit_event(p_player, 'SOLD', jsonb_build_object($a$, ''))) / length($a$  perform public.city_pays(p_port, p_player, 'SELL', q.total,
    public.emit_event(p_player, 'SOLD', jsonb_build_object($a$)
     from (select replace(pg_get_functiondef('public.storage_sale_for(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') as def) d) as stored_2,
  (select (length(d.def) - length(replace(d.def, $a$      || public.nation_race_sale(p_player, p_port, q.total)));$a$, ''))) / length($a$      || public.nation_race_sale(p_player, p_port, q.total)));$a$)
     from (select replace(pg_get_functiondef('public.storage_sale_for(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') as def) d) as stored_3,
  (select (length(d.def) - length(replace(d.def, $a$    perform public.pay_city(p_player, p_port, 'TAX', v_tax, null);$a$, ''))) / length($a$    perform public.pay_city(p_player, p_port, 'TAX', v_tax, null);$a$)
     from (select replace(pg_get_functiondef('public.storage_sale_for(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') as def) d) as stored_4,
  (select (length(d.def) - length(replace(d.def, $a$      ('world',       'course_risk',           'text[]'),$a$, ''))) / length($a$      ('world',       'course_risk',           'text[]'),$a$)
     from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') as def) d) as entry_1,
  to_regprocedure('cmd.do_store(uuid,jsonb)') is not null and to_regprocedure('cmd.do_take(uuid,jsonb)') is not null
    and to_regprocedure('cmd.parse(uuid,uuid,text)') is not null and to_regprocedure('public.keep_level_met(uuid,numeric)') is not null
    and to_regprocedure('public.wreck_order_refusal(uuid,text)') is not null
    and to_regprocedure('public.capital_pays(uuid,uuid,uuid,text,bigint,uuid,boolean,jsonb)') is not null as needs,
  (select c.value = 'false'::jsonb from public.world_config c where c.key = 'ship_stores_separate') as stores_in_hold,
  (select jsonb_build_object('standing', count(*), 'waiting', count(*) filter (where j.paused_reason is null and j.next_at > now()),
                             'stopped', count(*) filter (where j.paused_reason is not null)) from public.fleet_jobs j) as jobs;
commit;
