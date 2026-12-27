-- ════════════════════════════════════════════════════════════════════════
-- PROOF 303 - AN HONEST IDLE  (migration 0609; docs/dev-log/2026-12-28-honest-idle.md)
--
--   One new company lying at Lisbon, stores in the hold as production keeps them, the purses full, the weather out of the scene.
--   Every door is asked as her client asks it (cmd.assume_identity). Rolled back with proof.mjs's transaction.
--
-- @pass HI_READY_DAYS    casks at one day: Make ready bills the knob's days (7) and the tons they take of her hold, far under the FULL mark (0.45 of the hold); pressed, she holds those days for the bill's coin
-- @pass HI_READY_KEEPS   stores she has are kept: forty days aboard are billed nothing and lose nothing; with the knob at 0 nothing is billed
-- @pass HI_READY_CARGO   a hold full of cargo is billed nothing and loses no cargo; a fleet whose job is working has no supplies line, one whose job is stopped has
-- @pass HI_STORE_NOW     with an order waiting in her queue a STORE through cmd.issue only waits behind it; cmd.move_stored puts the goods ashore at once, and takes them back at once
-- @pass HI_STORE_REFUSED cmd.move_stored refuses any verb but STORE and TAKE, a stranger's fleet and a stale version, and moves nothing
-- @pass HI_WINDOW        world.away_done names her fleet with the sales and the coin of the window asked, nothing for an empty window, nothing to a stranger
-- @pass HI_REWARD        a paid starter step is one STARTER_REWARD event; its ledger row names it; world.ledger lists it with its coin
-- @pass HI_SALE_ROWS     a sale's TAX and WAGES rows name its SOLD event: the line world.ledger serves for the sale moves total - tax - wages, and every row of hers names an event
-- @pass HI_STORED_SALE   a sale out of Storage: its TAX row names its SOLD event too
-- @pass HI_SEND_ENDS     a refused new route leaves her standing job; a clear with no lines leaves it; a new route sent ends it
-- ════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0609-4000-8000-0000000003a1';
  c_b     constant uuid := '00000000-0609-4000-8000-0000000003b1';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_a     uuid; v_f uuid; v_b uuid; v_fb uuid; v_ship uuid;
  v_hold  numeric; v_rate numeric; v_days numeric;
  v_d     jsonb; v_r jsonb; v_q jsonb;
  v_s0    text; v_s1 text;
  v_good  record;
  v_ev    uuid;
  v_to    record;
  v_n     int;
begin
  -- ── THE SCENE ──
  update public.world_config set value = 'false'::jsonb
   where key in ('ship_stores_separate', 'sea_choices_enabled', 'sea_conditions_bite', 'happenings_bite', 'map_squares_on', 'first_cargo_enabled');
  update public.world_config set value = 'true'::jsonb where key in ('economy_closed', 'city_treasury_enabled', 'fleet_jobs_enabled', 'first_voyages_enabled');
  update public.world_config set value = '[{"code":"hull","need":1,"ducats":1000,"reputation":0}]'::jsonb where key = 'first_voyages_steps';
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000;
  v_a := public.new_house(c_a, 'Casa Honesta A 303', 'PRT');
  v_b := public.new_house(c_b, 'Casa Honesta B 303', 'PRT');
  select f.id into v_f from public.fleets f where f.player_id = v_a;
  select f.id into v_fb from public.fleets f where f.player_id = v_b;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null, ready_at = null where id in (v_f, v_fb);
  update public.players set ducats = 500000 where id in (v_a, v_b);
  select s.id into v_ship from public.ships s where s.fleet_id = v_f order by s.is_flagship desc, s.id limit 1;
  update public.ships s set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb, hold_grace_until = null,
                            water_t = round(s.crew * public.wc_num('water_per_crew_day'), 3), food_t = round(s.crew * public.wc_num('food_per_crew_day'), 3)
   where s.fleet_id = v_f;
  select sum(public.ship_hold_capacity(s.id)), sum(s.crew * (public.wc_num('water_per_crew_day') + public.wc_num('food_per_crew_day')))
    into v_hold, v_rate from public.ships s where s.fleet_id = v_f;
  v_days := public.wc_num('make_ready_days');
  insert into public.port_buildings (port_id, kind) select v_lis, 'warehouse'
   where not exists (select 1 from public.port_buildings b where b.port_id = v_lis and b.kind = 'warehouse');
  select g.id, g.code, g.name, g.bulk into v_good from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
   where g.bulk > 0 and g.bulk <= 1 order by g.code limit 1;
  perform cmd.assume_identity(c_a);
  if v_days <> 7 or coalesce(v_rate, 0) <= 0 or v_good.code is null then
    raise exception 'PROOF 303 FAIL: the scene is not set (knob %, a day eats % tons, good %)', v_days, v_rate, v_good.code;
  end if;

  -- ── HI_READY_DAYS ──
  v_d := cmd.make_ready(v_f, array['supplies'], true);
  if jsonb_array_length(v_d->'lines') <> 1 or (v_d #>> '{lines,0,days}')::numeric <> 7
     or abs((v_d #>> '{lines,0,hold_t}')::numeric - v_rate * 6) > 0.01
     or (v_d #>> '{lines,0,hold_t}')::numeric >= v_hold * 0.45 / 10 then
    raise exception 'PROOF 303 FAIL: the bill is not 7 days and the six days'' tons (% a day, hold %): %', v_rate, v_hold, v_d;
  end if;
  v_r := cmd.make_ready(v_f, array['supplies'], false);
  if (v_r->>'total')::bigint <> (v_d->>'total')::bigint or (select p.ducats from public.players p where p.id = v_a) <> 500000 - (v_d->>'total')::bigint
     or abs((select sum(s.water_t + s.food_t) from public.ships s where s.fleet_id = v_f) - v_rate * 7) > 0.01
     or jsonb_array_length(cmd.make_ready(v_f, array['supplies'], false)->'lines') <> 0 then
    raise exception 'PROOF 303 FAIL: the press did not leave her 7 days for the bill''s coin, or billed again: %', v_r;
  end if;
  raise notice 'PASS: HI_READY_DAYS - hold % tons; billed 7 days, % tons, % coin (FULL would have filled % tons)', v_hold, v_d #>> '{lines,0,hold_t}', v_d->>'total', round(v_hold * 0.45, 1);

  -- ── HI_READY_KEEPS ──
  update public.ships s set water_t = round(s.crew * public.wc_num('water_per_crew_day') * 40, 3), food_t = round(s.crew * public.wc_num('food_per_crew_day') * 40, 3)
   where s.fleet_id = v_f;
  select string_agg(concat_ws(':', s.water_t, s.food_t), ',' order by s.id) into v_s0 from public.ships s where s.fleet_id = v_f;
  v_r := cmd.make_ready(v_f, array['supplies'], false);
  select string_agg(concat_ws(':', s.water_t, s.food_t), ',' order by s.id) into v_s1 from public.ships s where s.fleet_id = v_f;
  if jsonb_array_length(v_r->'lines') <> 0 or v_s1 is distinct from v_s0 then
    raise exception 'PROOF 303 FAIL: forty days of stores were billed or lost: % (% / %)', v_r, v_s0, v_s1;
  end if;
  update public.ships s set water_t = round(s.crew * public.wc_num('water_per_crew_day'), 3), food_t = round(s.crew * public.wc_num('food_per_crew_day'), 3)
   where s.fleet_id = v_f;
  update public.world_config set value = '0'::jsonb where key = 'make_ready_days';
  if jsonb_array_length(cmd.make_ready(v_f, array['supplies'], true)->'lines') <> 0 then
    raise exception 'PROOF 303 FAIL: with the knob at 0 stores were still billed';
  end if;
  update public.world_config set value = '7'::jsonb where key = 'make_ready_days';
  raise notice 'PASS: HI_READY_KEEPS - forty days kept to the ton; knob 0 bills nothing';

  -- ── HI_READY_CARGO ──
  v_n := floor((v_hold - v_rate) / v_good.bulk);
  update public.ships s set cargo = jsonb_build_object(v_good.code, v_n), cargo_basis = jsonb_build_object(v_good.code, 1) where s.id = v_ship;
  v_r := cmd.make_ready(v_f, array['supplies'], false);
  if public.fleet_cargo_qty(v_f, v_good.code) <> v_n
     or exists (select 1 from jsonb_array_elements(v_r->'lines') l(e) where coalesce((l.e->>'hold_t')::numeric, 0) > public.fleet_free_hold(v_f) + v_good.bulk + 0.01) then
    raise exception 'PROOF 303 FAIL: a full hold lost cargo to stores, or was billed more than its room: %', v_r;
  end if;
  update public.ships s set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb,
                            water_t = round(s.crew * public.wc_num('water_per_crew_day'), 3), food_t = round(s.crew * public.wc_num('food_per_crew_day'), 3)
   where s.fleet_id = v_f;
  insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at) values (v_f, v_a, 'best', '{}'::jsonb, now(), now());
  if jsonb_array_length(cmd.make_ready(v_f, array['supplies'], true)->'lines') <> 0 then
    raise exception 'PROOF 303 FAIL: a fleet with a working job was billed supplies';
  end if;
  update public.fleet_jobs set paused_reason = 'E_RUNS_DONE' where fleet_id = v_f;
  if jsonb_array_length(cmd.make_ready(v_f, array['supplies'], true)->'lines') <> 1 then
    raise exception 'PROOF 303 FAIL: a fleet whose job is stopped was not billed supplies';
  end if;
  delete from public.fleet_jobs where fleet_id = v_f;
  raise notice 'PASS: HI_READY_CARGO - % units aboard stayed aboard; a working job: no line; a stopped job: one', v_n;

  -- ── HI_STORE_NOW ──
  update public.ships s set cargo = jsonb_build_object(v_good.code, 10), cargo_basis = jsonb_build_object(v_good.code, 1) where s.id = v_ship;
  select p.code, public.sea_course(v_lis, r.port_id) as course into v_to
    from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where r.nm between 20 and 420 and public.sea_course(v_lis, r.port_id) is not null order by r.nm, p.code limit 1;
  -- her minute in port: a SAIL waits in her queue, as a standing job's does
  update public.fleets set ready_at = now() + interval '1 minute' where id = v_f;
  v_q := cmd.issue(v_f, format('SAIL %s', v_to.code), null, v_to.course);
  if v_q #>> '{order,status}' <> 'pending' then
    raise exception 'PROOF 303 FAIL: the scene has no order waiting in her queue: %', v_q;
  end if;
  v_r := cmd.issue(v_f, format('STORE %s 4', v_good.code), null, null);
  if v_r #>> '{order,status}' <> 'pending' or public.fleet_cargo_qty(v_f, v_good.code) <> 10 then
    raise exception 'PROOF 303 FAIL: the old door was expected to queue the STORE behind the SAIL: %', v_r;
  end if;
  perform cmd.issue(v_f, 'CANCEL 2', null, null);
  v_r := cmd.move_stored(v_f, format('STORE %s 4', v_good.code), null);
  if (v_r->>'ok')::boolean is not true or public.fleet_cargo_qty(v_f, v_good.code) <> 6
     or (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_good.id) <> 4
     or jsonb_array_length(v_r->'queue') < 1 then
    raise exception 'PROOF 303 FAIL: cmd.move_stored did not put 4 of 10 ashore at once with her SAIL still waiting: %', v_r;
  end if;
  v_r := cmd.move_stored(v_f, format('TAKE %s 1', v_good.code), (v_r->>'version')::int);
  if (v_r->>'ok')::boolean is not true or public.fleet_cargo_qty(v_f, v_good.code) <> 7 then
    raise exception 'PROOF 303 FAIL: cmd.move_stored did not take 1 back at once: %', v_r;
  end if;
  raise notice 'PASS: HI_STORE_NOW - behind a waiting SAIL: cmd.issue queued the STORE; cmd.move_stored stored 4 and took 1 back at once';

  -- ── HI_STORE_REFUSED ──
  select concat_ws('|', public.fleet_cargo_qty(v_f, v_good.code), (select f.version from public.fleets f where f.id = v_f),
                   (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_good.id)) into v_s0;
  if (cmd.move_stored(v_f, format('SELL %s ALL', v_good.code), null)->>'error_code') is distinct from 'E_PARSE'
     or (cmd.move_stored(v_f, format('STORE %s 1', v_good.code), 0)->>'error_code') is distinct from 'E_STALE'
     or (cmd.move_stored(v_fb, format('STORE %s 1', v_good.code), null)->>'error_code') is distinct from 'E_NO_SUCH_FLEET'
     or (cmd.move_stored(v_f, 'STORE no-such-good-303 1', null)->>'ok')::boolean is not false then
    raise exception 'PROOF 303 FAIL: cmd.move_stored took a verb, a version, a fleet or a good it must refuse';
  end if;
  select concat_ws('|', public.fleet_cargo_qty(v_f, v_good.code), (select f.version from public.fleets f where f.id = v_f),
                   (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_good.id)) into v_s1;
  if v_s1 is distinct from v_s0 then
    raise exception 'PROOF 303 FAIL: a refused move moved something: % / %', v_s0, v_s1;
  end if;
  raise notice 'PASS: HI_STORE_REFUSED - SELL: E_PARSE; a stale version: E_STALE; a stranger''s fleet: E_NO_SUCH_FLEET; nothing moved';
  perform cmd.issue(v_f, 'CLEAR', null, null);
  update public.fleets set ready_at = null where id = v_f;

  -- ── HI_REWARD ──
  v_r := world.first_voyages();
  select e.id into v_ev from public.events e where e.player_id = v_a and e.kind = 'STARTER_REWARD';
  if jsonb_array_length(coalesce(v_r->'just', '[]'::jsonb)) <> 1
     or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'STARTER_REWARD') <> 1
     or (select e.payload from public.events e where e.id = v_ev) @> '{"step": 1, "code": "hull", "ducats": 1000}'::jsonb is not true
     or (select count(*) from public.ledger l where l.player_id = v_a and l.kind = 'VOYAGE_REWARD' and l.ducats_delta = 1000 and l.ref_event_id = v_ev) <> 1
     or not exists (select 1 from jsonb_array_elements(world.ledger(null, 50)->'events') e where e->>'kind' = 'STARTER_REWARD' and (e->>'ducats_delta')::bigint = 1000) then
    raise exception 'PROOF 303 FAIL: the paid step is not one STARTER_REWARD event listed with its 1,000: %', v_r;
  end if;
  -- asked again: the step is paid once
  perform world.first_voyages();
  if (select count(*) from public.events e where e.player_id = v_a and e.kind = 'STARTER_REWARD') <> 1 then
    raise exception 'PROOF 303 FAIL: the starter step was told twice';
  end if;
  raise notice 'PASS: HI_REWARD - step 1 (hull) paid 1,000: one STARTER_REWARD event, named by its ledger row, listed by world.ledger';

  -- ── HI_SALE_ROWS ── (7 units aboard at a cost of 1: a sale at a profit, so a tax; wages owed, so wages)
  insert into public.fleet_wages (fleet_id, owed, visit_net, visit_paid) values (v_f, 20, 0, 0)
  on conflict (fleet_id) do update set owed = 20, visit_net = 0, visit_paid = 0;
  v_r := cmd.issue(v_f, format('SELL %s 5', v_good.code), null, null);
  select e.id into v_ev from public.events e where e.player_id = v_a and e.kind = 'SOLD' and e.payload->>'from' is null;
  if v_r #>> '{order,status}' <> 'done' or v_ev is null
     or coalesce((v_r #>> '{order,result,tax}')::numeric, 0) <= 0 or coalesce((v_r #>> '{order,result,wages}')::numeric, 0) <= 0
     or (select count(*) from public.ledger l where l.ref_event_id = v_ev and l.kind = 'SELL') <> 1
     or (select count(*) from public.ledger l where l.ref_event_id = v_ev and l.kind = 'TAX' and -l.ducats_delta = (v_r #>> '{order,result,tax}')::numeric) <> 1
     or (select count(*) from public.ledger l where l.ref_event_id = v_ev and l.kind = 'WAGES' and -l.ducats_delta = (v_r #>> '{order,result,wages}')::numeric) <> 1
     or (select (e->>'ducats_delta')::numeric from jsonb_array_elements(world.ledger(null, 50)->'events') e where (e->>'id')::uuid = v_ev)
          is distinct from (v_r #>> '{order,result,total}')::numeric - (v_r #>> '{order,result,tax}')::numeric - (v_r #>> '{order,result,wages}')::numeric then
    raise exception 'PROOF 303 FAIL: the sale''s tax and wages are not rows of its SOLD event, or its line is not total - tax - wages: %', v_r;
  end if;
  -- every row of hers since the founding names an event: History adds up to the purse
  if exists (select 1 from public.ledger l where l.player_id = v_a and l.ref_event_id is null and l.kind not in ('FOUNDING')) then
    raise exception 'PROOF 303 FAIL: a ledger row of hers names no event: %',
      (select string_agg(l.kind || ' ' || l.ducats_delta, ', ') from public.ledger l where l.player_id = v_a and l.ref_event_id is null and l.kind not in ('FOUNDING'));
  end if;
  raise notice 'PASS: HI_SALE_ROWS - a sale of % (tax %, wages %): one line of %', v_r #>> '{order,result,total}', v_r #>> '{order,result,tax}', v_r #>> '{order,result,wages}',
    (v_r #>> '{order,result,total}')::numeric - (v_r #>> '{order,result,tax}')::numeric - (v_r #>> '{order,result,wages}')::numeric;

  -- ── HI_STORED_SALE ── (3 units in Storage at a cost of 1)
  v_r := cmd.sell_stored(v_lis, v_good.id, 3, false);
  select e.id into v_ev from public.events e where e.player_id = v_a and e.kind = 'SOLD' and e.payload->>'from' = 'storage';
  if (v_r->>'ok')::boolean is not true or v_ev is null or coalesce((v_r #>> '{result,tax}')::numeric, 0) <= 0
     or (select count(*) from public.ledger l where l.ref_event_id = v_ev and l.kind = 'TAX' and -l.ducats_delta = (v_r #>> '{result,tax}')::numeric) <> 1
     or (select sum(l.ducats_delta) from public.ledger l where l.ref_event_id = v_ev) <> (v_r #>> '{result,total}')::numeric - (v_r #>> '{result,tax}')::numeric then
    raise exception 'PROOF 303 FAIL: a sale out of Storage: its tax is not a row of its SOLD event: %', v_r;
  end if;
  raise notice 'PASS: HI_STORED_SALE - % sold out of Storage (tax %): one line of its net', v_r #>> '{result,total}', v_r #>> '{result,tax}';

  -- ── HI_WINDOW ──
  v_r := world.away_done(now() - interval '1 minute', null);
  if jsonb_array_length(v_r->'fleets') <> 1 or (v_r #>> '{fleets,0,fleet}')::uuid <> v_f or (v_r #>> '{fleets,0,runs}')::int <> 1
     or (v_r #>> '{fleets,0,earned}')::bigint <> (select sum(l.ducats_delta) from public.ledger l where l.player_id = v_a and l.fleet_id = v_f and l.kind <> 'FOUNDING')
     or (v_r->>'coin')::bigint <> (select sum(l.ducats_delta) from public.ledger l where l.player_id = v_a and l.kind <> 'FOUNDING')
     or (v_r->>'coin')::bigint <> (select p.ducats from public.players p where p.id = v_a) - 500000
     or jsonb_array_length(world.away_done(now(), null)->'fleets') <> 0
     or jsonb_array_length(world.away_done(now() - interval '3 minutes', now() - interval '1 minute')->'fleets') <> 0
     or (world.away_done(now() - interval '30 days', null)->>'since')::timestamptz <> now() - interval '7 days' then
    raise exception 'PROOF 303 FAIL: world.away_done is not her fleet''s sales and coin over the window: %', v_r;
  end if;
  perform cmd.assume_identity(c_b);
  if jsonb_array_length(world.away_done(now() - interval '1 minute', null)->'fleets') <> 0 then
    raise exception 'PROOF 303 FAIL: world.away_done told a stranger her fleets';
  end if;
  perform cmd.assume_identity(c_a);
  raise notice 'PASS: HI_WINDOW - one fleet, 1 sale landed, % coin (the purse moved % in all); an empty window and a stranger: nobody', v_r #>> '{fleets,0,earned}', v_r->>'coin';

  -- ── HI_SEND_ENDS ──
  insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at)
  values (v_f, v_a, 'fixed', jsonb_build_object('good', v_good.code, 'buy', 'LIS', 'sell', v_to.code, 'stops', '[]'::jsonb), now(), now());
  v_r := cmd.replace_lines(v_f, jsonb_build_array(jsonb_build_object('text', 'SAIL NO-SUCH-PLACE-303')), null, null);
  if (v_r->>'ok')::boolean is not false or not exists (select 1 from public.fleet_jobs j where j.fleet_id = v_f) then
    raise exception 'PROOF 303 FAIL: a refused route took her job away, or was not refused: %', v_r;
  end if;
  v_r := cmd.replace_lines(v_f, '[]'::jsonb, null, null);
  if (v_r->>'ok')::boolean is not true or not exists (select 1 from public.fleet_jobs j where j.fleet_id = v_f) then
    raise exception 'PROOF 303 FAIL: a clear with no new route took her job away: %', v_r;
  end if;
  v_r := cmd.replace_lines(v_f, jsonb_build_array(jsonb_build_object('text', format('SAIL %s', v_to.code), 'path', v_to.course)), null, null);
  if (v_r->>'ok')::boolean is not true or exists (select 1 from public.fleet_jobs j where j.fleet_id = v_f)
     or (select f.status from public.fleets f where f.id = v_f) <> 'SAILING' then
    raise exception 'PROOF 303 FAIL: a new route was sent and her job still stands, or she did not sail: %', v_r;
  end if;
  raise notice 'PASS: HI_SEND_ENDS - refused: her job stands; cleared: it stands; sent to %: it is gone and she sails', v_to.code;
end
$p$;
