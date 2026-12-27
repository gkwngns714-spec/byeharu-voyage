-- 0598, BEFORE the deploy. Read-only, one statement, no volatile function. What the file is written against, on production:
--   knobs       the hold-job knobs as they stand (expect premium 0.2 / 0.3, no source_max_s / left_min_s / value_min / fall_share),
--               the switches the file reads (hold_requests_enabled, contracts_enabled, map_squares_on, price_fall_*), game_day_seconds.
--   anchors     a line of each hunk occurs ONCE in its live body (the file refuses to apply otherwise): every figure is 1. The three
--               `sell_*` anchors are cmd.do_sell's; they hold with 0597 (the storm) applied before, or without it.
--   hold_jobs   the open hold jobs: how many, how many at harbours of squares shut to the world (0598 stops the wind there; they drain in
--               one game day), how many whose seller lies in a shut square, the farthest seller in minutes of a Barca's sailing.
--   courier     the courier contracts by status. `taken` must be 0 for the switch to go off (a carried one holds a company's collateral;
--               the file then leaves the switch lit and says so); `open` are lapsed by the file (at most about 45: a row and a money row each).
--   wave        the starting hull's wave resistance (the sea rule asks it), and the harbours of open squares whose sea refuses a new company.
begin transaction read only;
set local statement_timeout = '15s';
select
  (select jsonb_object_agg(c.key, c.value) from public.world_config c
    where c.key like 'hold_request%' or c.key like 'price_fall_%'
       or c.key in ('contracts_enabled', 'map_squares_on', 'game_day_seconds', 'time_compression', 'city_treasury_enabled')) as knobs,
  jsonb_build_object(
    'post_declare', (select (length(d) - length(replace(d, '  v_src   uuid;      -- 0473: the nearest harbour within it that sells the good', ''))) / length('  v_src   uuid;      -- 0473: the nearest harbour within it that sells the good')
                       from (select replace(pg_get_functiondef('public.hold_request_post(uuid,timestamp with time zone)'::regprocedure), E'\r', '') as d) x),
    'post_reach',   (select (length(d) - length(replace(d, '  v_reach := greatest(0, v_left) * public.wc_num(''hold_request_trip_share'') / 2', ''))) / length('  v_reach := greatest(0, v_left) * public.wc_num(''hold_request_trip_share'') / 2')
                       from (select replace(pg_get_functiondef('public.hold_request_post(uuid,timestamp with time zone)'::regprocedure), E'\r', '') as d) x),
    'post_cand',    (select (length(d) - length(replace(d, '     cross join lateral (select greatest(0, v_base * pg.stock_target) as cap) cp', ''))) / length('     cross join lateral (select greatest(0, v_base * pg.stock_target) as cap) cp')
                       from (select replace(pg_get_functiondef('public.hold_request_post(uuid,timestamp with time zone)'::regprocedure), E'\r', '') as d) x),
    'read_total',   (select (length(d) - length(replace(d, 'round(floor(c.premium_ducats / c.premium_per_unit) * (q.bid + c.premium_per_unit))::bigint end,', ''))) / length('round(floor(c.premium_ducats / c.premium_per_unit) * (q.bid + c.premium_per_unit))::bigint end,')
                       from (select replace(pg_get_functiondef('world.contracts(uuid)'::regprocedure), E'\r', '') as d) x),
    'wind_where',   (select (length(d) - length(replace(d, 'o.n < public.wc_int(''hold_request_open_max'') and p.id <> all (v_asked)', ''))) / length('o.n < public.wc_int(''hold_request_open_max'') and p.id <> all (v_asked)')
                       from (select replace(pg_get_functiondef('public.tick_contract_wind(boolean,uuid)'::regprocedure), E'\r', '') as d) x),
    'wind_order', (select (length(d) - length(replace(d, '       order by o.n, md5(p.id::text || floor(extract(epoch from v_now0) / 60)::text)', ''))) / length('       order by o.n, md5(p.id::text || floor(extract(epoch from v_now0) / 60)::text)')
                       from (select replace(pg_get_functiondef('public.tick_contract_wind(boolean,uuid)'::regprocedure), E'\r', '') as d) x),
    'fulfil_sale', (select (length(d) - length(replace(d, '  v_rcpt := cmd.run_manifest(p_fleet, jsonb_build_array(', ''))) / length('  v_rcpt := cmd.run_manifest(p_fleet, jsonb_build_array(')
                       from (select replace(pg_get_functiondef('cmd.run_fulfil(uuid,uuid)'::regprocedure), E'\r', '') as d) x),
    'sell_tax_declare', (select (length(d) - length(replace(d, '  v_tax     bigint := 0;   -- 0122: the profit tax this sale pays', ''))) / length('  v_tax     bigint := 0;   -- 0122: the profit tax this sale pays')
                       from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as d) x),
    'sell_call_fee', (select (length(d) - length(replace(d, '    update public.fleets set call_fee = null where id = p_fleet;', ''))) / length('    update public.fleets set call_fee = null where id = p_fleet;')
                       from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as d) x),
    'sell_event_end', (select (length(d) - length(replace(d, '      || public.nation_race_sale(f.player_id, f.port_id, q.total)));', ''))) / length('      || public.nation_race_sale(f.player_id, f.port_id, q.total)));')
                       from (select replace(pg_get_functiondef('cmd.do_sell(uuid,jsonb)'::regprocedure), E'\r', '') as d) x)) as anchors,
  (select jsonb_build_object(
            'open', count(*),
            'at_shut_squares', count(*) filter (where public.square_shut(public.harbour_square(t.port_id))),
            'seller_in_shut_square', count(*) filter (where t.source_port_id is not null and public.square_shut(public.harbour_square(t.source_port_id))),
            'farthest_seller_min', round(max((select (r.reaches ->> sp.code)::numeric from public.sea_reaches r, public.ports sp where r.port_id = t.port_id and sp.id = t.source_port_id)
                                             / public.wc_num('hold_request_speed_kn') * 60 / public.wc_num('time_compression')), 1),
            'bonus_avg', round(avg(t.premium_ducats)), 'bonus_min', min(t.premium_ducats), 'bonus_max', max(t.premium_ducats))
     from public.trade_contracts t where t.size = 'hold' and t.status = 'open') as hold_jobs,
  (select coalesce(jsonb_object_agg(s.status, s.n), '{}'::jsonb) from (select cc.status, count(*) as n from public.courier_contracts cc group by cc.status) s) as courier,
  (select sc.wave from public.ship_classes sc where sc.code = 'barca') as barca_wave,
  (select coalesce(string_agg(p.code, ',' order by p.code), '') from public.ports p
    where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id))
      and public.sea_refusal(1, (select sc.wave from public.ship_classes sc where sc.code = 'barca'), array[public.harbour_zone(p.id)]) is not null) as open_harbours_in_a_gated_sea;
rollback;
