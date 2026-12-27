-- ═══════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 294 - PLANNED IS WHAT EARNED WILL BE  (migration 0600; docs/dev-log/2026-12-27-planned-is-earned.md)
--
--   The migration's own probe sails one sale. This proof holds the plan's net against the sale's own trip_net, to the coin, on the
--   shapes a plan takes: two goods sold in one call (the dock fee once, the wages out of the first profit), two stops (the wages of
--   each leg), a losing sale (no tax, no wage, the fee still), a sale where she lies (the fee of the call she made), and through the
--   Send tray's own read, asked with the plan's figures and without them. Every scene sails through voyage.depart, voyage.settle and
--   cmd.do_sell with the purses and the fees lit and no hazard (hazard_p_max 0). Rolled back by proof.mjs.
--
-- @pass PN_ONE_CALL    two goods sold in one call: each sale's planned net is its SOLD trip_net; the dock fee is in the first alone
-- @pass PN_TWO_STOPS   a good sold at each of two stops: each planned net is its trip_net, with each leg's wages and each call's fee
-- @pass PN_LOSS        a losing sale: the planned net is the sale's trip_net (a loss: no tax, no wage, the dock fee still)
-- @pass PN_HERE        a sale where she lies takes the fee of the call she made, in the plan as in the sale
-- @pass PN_DOOR        world.sale_totals asked with the plan's figures answers the same net; asked without them, net null and the total as before
-- @pass PN_CAP         a fleet that owes more wages than the cap when she sails: the arrival forgives what stands above it, and the plan's net is the sale's
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0600-4000-8000-0000000002a1';
  v_day   timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_p1    uuid;
  v_c1    text;
  v_p2    uuid;
  v_c2    text;
  v_g1    text;
  v_i1    uuid;
  v_g2    text;
  v_i2    uuid;
  v_a     uuid;
  v_fa    uuid;
  v_vy    uuid;
  v_eta   timestamptz;
  v_d1    numeric;
  v_d2    numeric;
  v_t1    numeric;
  v_t2    numeric;
  v_plan  jsonb;
  v_r1    jsonb;
  v_r2    jsonb;
  v_read  jsonb;
  v_bare  jsonb;
begin
  update public.world_config set value = 'true'::jsonb where key in ('economy_closed', 'city_treasury_enabled', 'price_fall_enabled');
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000;
  -- two harbours in a row from Lisbon, each with a stored course from the one before
  select r.port_id, r.code into v_p1, v_c1 from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where r.nm >= 150 and public.sea_course(v_lis, r.port_id) is not null order by r.nm, r.code limit 1;
  select r.port_id, r.code into v_p2, v_c2 from voyage.reach_from(v_p1) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where r.nm >= 150 and r.port_id <> v_lis and public.sea_course(v_p1, r.port_id) is not null order by r.nm, r.code limit 1;
  select g.code, g.id into v_g1, v_i1 from public.goods g where g.bulk > 0 order by g.bulk, g.code limit 1;
  select g.code, g.id into v_g2, v_i2 from public.goods g where g.bulk > 0 and g.code <> v_g1 order by g.bulk, g.code limit 1;
  if v_p1 is null or v_p2 is null or v_g2 is null then
    raise exception 'PN: the world has no two harbours in a row from Lisbon, or no two goods';
  end if;
  v_a := public.new_house(c_a, 'Casa do Plano 294', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  update public.players p set ducats = 300000 where p.id = v_a;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  update public.ships set water_t = 500, food_t = 500, cargo = jsonb_build_object(v_g1, 100, v_g2, 100), cargo_basis = jsonb_build_object(v_g1, 500, v_g2, 300) where fleet_id = v_fa;
  perform cmd.assume_identity(c_a);
  -- each leg's sea-days, read off a departure that is taken back
  begin
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_p1)), v_lis, v_p1, v_day + interval '1 hour');
    v_d1 := voyage.sim_hours(v_vy) / 24.0;
    raise exception using errcode = 'ZY294';
  exception when sqlstate 'ZY294' then null;
  end;
  begin
    update public.fleets set port_id = v_p1 where id = v_fa;
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_p1, v_p2)), v_p1, v_p2, v_day + interval '1 hour');
    v_d2 := voyage.sim_hours(v_vy) / 24.0;
    raise exception using errcode = 'ZY294';
  exception when sqlstate 'ZY294' then null;
  end;
  select q.total into v_t1 from world.quote(v_p1, v_i1, 100, 'sell', null, v_fa) q;
  select q.total into v_t2 from world.quote(v_p1, v_i2, 100, 'sell', null, v_fa) q;
  if v_t1 is null or v_t2 is null or v_t1 <= 50000 then
    raise exception 'PN: % does not pay for the first good, or prices none: % / %', v_c1, v_t1, v_t2;
  end if;

  -- ── PN_ONE_CALL ──
  begin
    v_plan := public.plan_nets(v_fa, v_a,
      jsonb_build_array(jsonb_build_object('cost', 50000, 'stop', 1, 'hold', 80000, 'legs', jsonb_build_array(v_d1)),
                        jsonb_build_object('cost', 30000, 'stop', 1, 'hold', 80000, 'legs', jsonb_build_array(v_d1))),
      jsonb_build_array(jsonb_build_object('port', v_c1, 'good', v_g1, 'units', 100, 'total', v_t1, 'live', true),
                        jsonb_build_object('port', v_c1, 'good', v_g2, 'units', 100, 'total', v_t2, 'live', true)));
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_p1)), v_lis, v_p1, v_day + interval '1 hour');
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    v_r1 := cmd.do_sell(v_fa, jsonb_build_object('good', v_i1));
    v_r2 := cmd.do_sell(v_fa, jsonb_build_object('good', v_i2));
    if (v_plan -> 0 ->> 'net')::bigint is distinct from (v_r1 ->> 'trip_net')::bigint or (v_plan -> 1 ->> 'net')::bigint is distinct from (v_r2 ->> 'trip_net')::bigint
       or (v_r1 ->> 'dock_fee')::bigint <= 0 or (v_r2 ->> 'dock_fee')::bigint <> 0 or (v_r1 ->> 'wages')::bigint <= 0 or (v_r1 ->> 'tax')::bigint <= 0 then
      raise exception 'PN: two goods in one call: plan % / sales % ; %', v_plan, v_r1, v_r2;
    end if;
    raise notice 'PASS: PN_ONE_CALL — LIS-%: planned % and %; the sales left % (tax %, wages %, dock %) and % (tax %, wages %, dock 0)', v_c1,
      v_plan -> 0 ->> 'net', v_plan -> 1 ->> 'net', v_r1 ->> 'trip_net', v_r1 ->> 'tax', v_r1 ->> 'wages', v_r1 ->> 'dock_fee', v_r2 ->> 'trip_net', v_r2 ->> 'tax', v_r2 ->> 'wages';
    raise exception using errcode = 'ZP294';
  exception when sqlstate 'ZP294' then null;
  end;

  -- ── PN_TWO_STOPS: the first good at the first stop, the second at the second ──
  begin
    select q.total into v_t2 from world.quote(v_p2, v_i2, 100, 'sell', null, v_fa) q;
    v_plan := public.plan_nets(v_fa, v_a,
      jsonb_build_array(jsonb_build_object('cost', 50000, 'stop', 1, 'hold', 80000, 'legs', jsonb_build_array(v_d1)),
                        jsonb_build_object('cost', 30000, 'stop', 2, 'hold', 30000, 'legs', jsonb_build_array(v_d1, v_d2))),
      jsonb_build_array(jsonb_build_object('port', v_c1, 'good', v_g1, 'units', 100, 'total', v_t1, 'live', true),
                        jsonb_build_object('port', v_c2, 'good', v_g2, 'units', 100, 'total', v_t2, 'live', true)));
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_p1)), v_lis, v_p1, v_day + interval '1 hour');
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    v_r1 := cmd.do_sell(v_fa, jsonb_build_object('good', v_i1));
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_p1, v_p2)), v_p1, v_p2, v_eta + interval '10 minutes');
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    v_r2 := cmd.do_sell(v_fa, jsonb_build_object('good', v_i2));
    if (v_plan -> 0 ->> 'net')::bigint is distinct from (v_r1 ->> 'trip_net')::bigint or (v_plan -> 1 ->> 'net')::bigint is distinct from (v_r2 ->> 'trip_net')::bigint then
      raise exception 'PN: two stops: plan % / sales % ; %', v_plan, v_r1, v_r2;
    end if;
    raise notice 'PASS: PN_TWO_STOPS — LIS-%-%: planned % and %; the sales left % and % (the second: tax %, wages %, dock %)', v_c1, v_c2,
      v_plan -> 0 ->> 'net', v_plan -> 1 ->> 'net', v_r1 ->> 'trip_net', v_r2 ->> 'trip_net', v_r2 ->> 'tax', v_r2 ->> 'wages', v_r2 ->> 'dock_fee';
    raise exception using errcode = 'ZP294';
  exception when sqlstate 'ZP294' then null;
  end;

  -- ── PN_LOSS: the first good cost more than the harbour gives ──
  begin
    update public.ships set cargo = jsonb_build_object(v_g1, 100), cargo_basis = jsonb_build_object(v_g1, round(v_t1 / 100.0) + 50) where fleet_id = v_fa;
    v_plan := public.plan_nets(v_fa, v_a,
      jsonb_build_array(jsonb_build_object('cost', (round(v_t1 / 100.0) + 50) * 100, 'stop', 1, 'hold', (round(v_t1 / 100.0) + 50) * 100, 'legs', jsonb_build_array(v_d1))),
      jsonb_build_array(jsonb_build_object('port', v_c1, 'good', v_g1, 'units', 100, 'total', v_t1, 'live', true)));
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_p1)), v_lis, v_p1, v_day + interval '1 hour');
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    v_r1 := cmd.do_sell(v_fa, jsonb_build_object('good', v_i1));
    if (v_plan -> 0 ->> 'net')::bigint is distinct from (v_r1 ->> 'trip_net')::bigint or (v_r1 ->> 'trip_net')::bigint >= 0
       or (v_r1 ->> 'tax')::bigint <> 0 or (v_r1 ->> 'wages')::bigint <> 0 or (v_r1 ->> 'dock_fee')::bigint <= 0 then
      raise exception 'PN: a losing sale: plan % / sale %', v_plan, v_r1;
    end if;
    raise notice 'PASS: PN_LOSS — planned %; the sale left % (profit %, no tax, no wage, dock %)', v_plan -> 0 ->> 'net', v_r1 ->> 'trip_net', v_r1 ->> 'profit', v_r1 ->> 'dock_fee';
    raise exception using errcode = 'ZP294';
  exception when sqlstate 'ZP294' then null;
  end;

  -- ── PN_HERE and PN_DOOR: she has landed and not sold: the plan of a sale where she lies, by plan_nets and by the tray's own read ──
  begin
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_p1)), v_lis, v_p1, v_day + interval '1 hour');
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    v_plan := public.plan_nets(v_fa, v_a,
      jsonb_build_array(jsonb_build_object('cost', 50000, 'stop', 0, 'hold', 80000, 'legs', '[]'::jsonb)),
      jsonb_build_array(jsonb_build_object('port', v_c1, 'good', v_g1, 'units', 100, 'total', v_t1, 'live', true)));
    v_read := world.sale_totals(v_fa, jsonb_build_array(jsonb_build_object('port', v_c1, 'good', v_g1, 'units', 100, 'cost', 50000, 'stop', 0, 'hold', 80000, 'legs', '[]'::jsonb)));
    v_bare := world.sale_totals(v_fa, jsonb_build_array(jsonb_build_object('port', v_c1, 'good', v_g1, 'units', 100)));
    v_r1 := cmd.do_sell(v_fa, jsonb_build_object('good', v_i1));
    if (v_plan -> 0 ->> 'net')::bigint is distinct from (v_r1 ->> 'trip_net')::bigint or (v_r1 ->> 'dock_fee')::bigint <= 0 then
      raise exception 'PN: a sale where she lies: plan % / sale %', v_plan, v_r1;
    end if;
    raise notice 'PASS: PN_HERE — landed at % and not yet sold: planned %; the sale left % (the call''s fee %)', v_c1, v_plan -> 0 ->> 'net', v_r1 ->> 'trip_net', v_r1 ->> 'dock_fee';
    if (v_read ->> 'on')::boolean is not true or (v_read #>> '{sales,0,live}')::boolean is not true
       or (v_read #>> '{sales,0,total}')::numeric <> (v_r1 ->> 'total')::numeric or (v_read #>> '{sales,0,net}')::bigint is distinct from (v_r1 ->> 'trip_net')::bigint
       or v_bare #> '{sales,0}' is distinct from ((v_read #> '{sales,0}') - 'cost' - 'stop' - 'hold' - 'legs' - 'net') || jsonb_build_object('net', null)
       or (v_bare #> '{sales,0}') ? 'cost' then
      raise exception 'PN: the tray''s read: with figures % / without % / the sale %', v_read, v_bare, v_r1;
    end if;
    raise notice 'PASS: PN_DOOR — world.sale_totals with the plan''s figures: total % and net %, the sale''s own; without them: the same total, net null', v_read #>> '{sales,0,total}', v_read #>> '{sales,0,net}';
    raise exception using errcode = 'ZP294';
  exception when sqlstate 'ZP294' then null;
  end;

  -- ── PN_CAP: SHE OWES TEN TIMES THE CAP when she sails. The arrival forgives what stands above the cap (public.owe_wages); the plan
  --    kept it and so paid more wages than the sale (the review, 2026-12-27) ──
  begin
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
    update public.ships set water_t = 500, food_t = 500, cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fa;
    update public.ships s set cargo = jsonb_build_object(v_g1, 100), cargo_basis = jsonb_build_object(v_g1, 10)
     where s.id = (select s2.id from public.ships s2 where s2.fleet_id = v_fa order by s2.id limit 1);
    update public.port_goods set week_sold = null, week_sold_from = null where port_id = v_p1 and good_id = v_i1;
    insert into public.fleet_wages (fleet_id, owed) values (v_fa, 0) on conflict (fleet_id) do nothing;
    update public.fleet_wages set owed = 10 * public.wc_int('wages_owed_cap_days') * public.fleet_wage(v_fa, false), visit_net = 0, visit_paid = 0 where fleet_id = v_fa;
    if public.wc_int('wages_owed_cap_days') < 1 or public.fleet_wage(v_fa, false) <= 0 then
      raise exception 'PN: the world has no wage cap or her crew no wage';
    end if;
    begin
      v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_p1)), v_lis, v_p1, v_day + interval '1 hour');
      v_d1 := voyage.sim_hours(v_vy) / 24.0;
      raise exception using errcode = 'ZQ294';
    exception when sqlstate 'ZQ294' then null;
    end;
    select q.total into v_t1 from world.quote(v_p1, v_i1, 100, 'sell', null, v_fa) q;
    v_plan := public.plan_nets(v_fa, v_a,
      jsonb_build_array(jsonb_build_object('cost', 1000, 'stop', 1, 'hold', 1000, 'legs', jsonb_build_array(v_d1))),
      jsonb_build_array(jsonb_build_object('port', v_c1, 'good', v_g1, 'units', 100, 'total', v_t1, 'live', true)));
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_p1)), v_lis, v_p1, v_day + interval '1 hour');
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    v_r1 := cmd.do_sell(v_fa, jsonb_build_object('good', v_i1));
    if (v_r1 ->> 'wages')::numeric <= 0 or (v_r1 ->> 'wages')::numeric > public.wc_int('wages_owed_cap_days') * public.fleet_wage(v_fa, false)
       or (v_plan -> 0 ->> 'net')::bigint is distinct from (v_r1 ->> 'trip_net')::bigint then
      raise exception 'PN: wages above the cap: plan % / sale % (the cap is %)', v_plan, v_r1, public.wc_int('wages_owed_cap_days') * public.fleet_wage(v_fa, false);
    end if;
    raise notice 'PASS: PN_CAP — she owed % when she sailed (ten times the cap of %): the arrival forgave what stood above it, the sale paid % in wages, and the plan said the same net (%)',
      10 * public.wc_int('wages_owed_cap_days') * public.fleet_wage(v_fa, false), public.wc_int('wages_owed_cap_days') * public.fleet_wage(v_fa, false), v_r1 ->> 'wages', v_r1 ->> 'trip_net';
    raise exception using errcode = 'ZP294';
  exception when sqlstate 'ZP294' then null;
  end;
end
$p$;
