-- measure2.sql (LOCAL ONLY, run with --apply): HOW SURE IS A RUMOUR when only the market's own drift and restock move the hidden price?
-- A list is turned on a Monday; every harbour in an open square is drifted to Saturday 12:00 (public.tick_market_drift compounds the
-- slots missed in one step, by the law of the one-slot steps) and read as the rumour reads it; then drifted to the next Monday 00:00
-- and read as the turn lists it. No ship trades in between: the chain's world has 845 merchant houses but no clock, so this is the
-- LEAST the hidden market moves in those 36 hours (production's houses move stock on top).
do $$ begin if inet_server_addr() is not null then raise exception 'local PGlite world only: this scene writes'; end if; end $$;
update public.world_config set value = 'true'::jsonb where key in ('map_squares_on', 'week_prices_enabled', 'week_rumour_enabled', 'economy_closed');
do $s$
declare
  v_mon timestamptz := public.week_start(now()) + interval '7 days';
  r record;
  v_r jsonb;
begin
  perform public.week_turn(v_mon + interval '1 minute');
  create temp table m2 on commit drop as
    select pr.port_id, pr.good_id, pg.list_mid as was, null::numeric as sat, null::numeric as mon
      from public.price_record_pairs() pr join public.port_goods pg on pg.port_id = pr.port_id and pg.good_id = pr.good_id
     where pr.offered and pg.list_mid > 0 and pg.stock > 0 and not public.square_shut(public.harbour_square(pr.port_id));
  for r in select distinct port_id from m2 loop
    perform public.tick_market_drift(v_mon + interval '5 days 12 hours', r.port_id);
  end loop;
  update m2 set sat = world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else (select public.premium_lift()) end,
                         pg.affinity, pg.demand, pg.haul, pg.glut, pg.stock_target, pg.stock, pg.drift, pg.season_mod, p.dev_commerce,
                         public.wc_num('price_elasticity'), public.wc_num('mid_dev_discount'), public.wc_num('price_band_lo'), public.wc_num('price_band_hi'))
    from public.port_goods pg, public.goods g, public.ports p
   where pg.port_id = m2.port_id and pg.good_id = m2.good_id and g.id = pg.good_id and p.id = pg.port_id;
  v_r := public.week_rumour(v_mon + interval '5 days 12 hours 1 minute');
  raise notice 'the rumour told: % / %', v_r, (select jsonb_agg(jsonb_build_object('gap', round(((e ->> 'saw')::numeric / (e ->> 'was')::numeric - 1) * 100, 1))) from public.price_weeks pw, jsonb_array_elements(pw.rumours -> 'told') e where pw.ended_at is null);
  for r in select distinct port_id from m2 loop
    perform public.tick_market_drift(v_mon + interval '7 days', r.port_id);
  end loop;
  update m2 set mon = world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else (select public.premium_lift()) end,
                         pg.affinity, pg.demand, pg.haul, pg.glut, pg.stock_target, pg.stock, pg.drift, pg.season_mod, p.dev_commerce,
                         public.wc_num('price_elasticity'), public.wc_num('mid_dev_discount'), public.wc_num('price_band_lo'), public.wc_num('price_band_hi'))
    from public.port_goods pg, public.goods g, public.ports p
   where pg.port_id = m2.port_id and pg.good_id = m2.good_id and g.id = pg.good_id and p.id = pg.port_id;
  raise notice 'pairs %; Saturday gap: p10 % p50 % p90 % p99 %; |Saturday to Monday move| p50 % p90 %', (select count(*) from m2),
    (select round((percentile_cont(0.1) within group (order by (sat / was - 1)::float8) * 100)::numeric, 1) from m2),
    (select round((percentile_cont(0.5) within group (order by (sat / was - 1)::float8) * 100)::numeric, 1) from m2),
    (select round((percentile_cont(0.9) within group (order by (sat / was - 1)::float8) * 100)::numeric, 1) from m2),
    (select round((percentile_cont(0.99) within group (order by (sat / was - 1)::float8) * 100)::numeric, 1) from m2),
    (select round((percentile_cont(0.5) within group (order by abs(mon / sat - 1)::float8) * 100)::numeric, 1) from m2),
    (select round((percentile_cont(0.9) within group (order by abs(mon / sat - 1)::float8) * 100)::numeric, 1) from m2);
  raise notice 'base: % of all pairs stand 10 %% or more above the list on Monday', (select round(avg((mon / was - 1 >= 0.10)::int) * 100, 1) from m2);
  raise notice 'STRONG (Saturday 25 to 60 %% above): n %, held %', (select count(*) from m2 where sat / was - 1 between 0.25 and 0.60),
    (select round(avg((mon / was - 1 >= 0.10)::int) * 100, 1) from m2 where sat / was - 1 between 0.25 and 0.60);
  raise notice 'WEAK (Saturday 10 to 25 %% above): n %, held %', (select count(*) from m2 where sat / was - 1 >= 0.10 and sat / was - 1 < 0.25),
    (select round(avg((mon / was - 1 >= 0.10)::int) * 100, 1) from m2 where sat / was - 1 >= 0.10 and sat / was - 1 < 0.25);
  raise notice 'knobs: %', (select jsonb_object_agg(key, value) from public.world_config where key in ('drift_sigma', 'drift_theta', 'drift_clamp', 'drift_slot_seconds', 'game_day_seconds', 'stock_regen_fraction'));
end $s$;
select 1 as done;
