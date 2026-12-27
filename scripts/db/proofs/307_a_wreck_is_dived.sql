-- ════════════════════════════════════════════════════════════════════════
-- PROOF 307 - A WRECK IS DIVED  (migration 0613; docs/dev-log/2026-12-28-wreck-dive.md)
--
--   One company past her first sales, one Barca, 100 units at 500 aboard (a cargo at cost 50,000), bound from Lisbon for a harbour
--   300 to 1,100 miles off, on a world with wreck_dive_enabled lit and every such trip sighting a wreck (so nothing waits on the
--   sighting's dice). The doors are pressed as her client presses them. Rolled back with proof.mjs's transaction.
--
-- @pass WD_ODDS      each of the five dives, 500 times through the door: it came up within 0.075 of the chance the read printed for it
-- @pass WD_PRINTED   what a dive brought up, and what a failure took (the pile, the hull), are the figures the read printed before the press
-- @pass WD_ONE_DRAW  the read asked twice says the same and moves nothing; the same dive pressed twice draws once; the same wreck dived again from the same state does not repeat one answer
-- @pass WD_ROOM      a dive is cut to the units her free hold takes beside the pile; with no room it is not offered and the door refuses
-- @pass WD_HULL      failure after failure, her flagship is never taken under the floor, is never unfit to sail, and no other ship, cargo or coin is touched; at the floor the dive is refused
-- @pass WD_SALE      the pile sells with her cargo: the sale's cost is what she paid for it (her 100 units' cost spread over 110), its profit is the sale less that, and the trip figure is profit less tax, wages, dock fee and sea
-- @pass WD_NOBODY    a fleet nobody answers for: the wreck passes at her arrival; her cargo, hull, coin and events are as they were
-- @pass WD_TURNED    a leg that leaves a wreck behind (turned back at the quay) puts its pile aboard and tells it, and the leg after it sights nothing
-- @pass WD_ALONE     one wreck in the world (off beside 0486's old kind); no function, standing answer or job presses the doors; no cron job names it; the day's limit holds
-- ════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a    constant uuid := '00000000-0613-4000-8000-0000000003a1';
  v_from uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_to   uuid;
  v_a uuid; v_f uuid; v_vy uuid; v_vy2 uuid;
  v_good text; v_gid uuid; v_best numeric; v_dur numeric; v_eta timestamptz;
  v_nx jsonb; v_r jsonb; v_read jsonb; v_ev jsonb;
  v_n int; v_up int; v_p numeric; v_k int; v_pile int; v_units int;
  v_coin bigint; v_evs bigint; v_note text := '';
  v_cap numeric;
  v_t0 timestamptz;
  course constant text := $q$select voyage.depart($1, voyage.segments_from_course(public.sea_course($2, $3)), $2, $3, now())$q$;
  dock   constant text := $q$update public.fleets set status = 'DOCKED', port_id = $2, lat = null, lon = null, ready_at = null where id = $1$q$;
begin
  update public.world_config set value = 'false'::jsonb where key in ('first_cargo_enabled', 'sea_choices_enabled', 'sea_conditions_bite', 'happenings_bite');
  update public.world_config set value = 'true'::jsonb where key in ('wreck_dive_enabled', 'sea_choices_storm_only', 'ship_stores_separate');
  update public.world_config set value = to_jsonb(0) where key in ('hazard_p_max', 'wreck_trip_min_s', 'wreck_appear_at', 'sea_choices_after_sales');
  update public.world_config set value = to_jsonb(1) where key = 'wreck_chance';
  update public.world_config set value = to_jsonb(100000) where key = 'wreck_day_max';
  update public.world_config set value = to_jsonb(0.05) where key = 'wreck_stake_pct';   -- base 5 units: dives of 5, 5, 8, 10, 15
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000;
  select r.port_id into v_to
    from voyage.reach_from(v_from) r join public.ports b on b.id = r.port_id and b.kind = 'HARBOUR'
   where r.nm between 300 and 1100 and public.sea_course(v_from, r.port_id) is not null
   order by r.nm, b.code limit 1;
  -- a good of bulk 1 the harbour she makes trades, so the pile can be sold there
  select g.code, g.id into v_good, v_gid from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_to
   where g.bulk = 1 order by g.code limit 1;
  if v_to is null or v_good is null then
    raise exception 'PROOF 307 FAIL: no harbour 300 to 1,100 miles from Lisbon with a stored course and a good of bulk 1';
  end if;
  v_a := public.new_house(c_a, 'Casa do Mergulho 307', 'PRT');
  select f.id into v_f from public.fleets f where f.player_id = v_a;
  execute dock using v_f, v_from;
  select (public.ship_base(s.id)).durability, public.ship_hold_capacity(s.id) into v_best, v_cap from public.ships s where s.fleet_id = v_f and s.is_flagship;
  update public.ships set water_t = 30, food_t = 30, cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500), hold_grace_until = null, durability = v_best
   where fleet_id = v_f;
  perform cmd.assume_identity(c_a);
  execute course into v_vy using v_f, v_from, v_to;
  if not exists (select 1 from public.wrecks w where w.voyage_id = v_vy and w.base = 5 and w.good = v_good) then
    raise exception 'PROOF 307 FAIL: her trip sighted no wreck of 5 units a dive';
  end if;

  -- ── WD_ODDS: each dive 500 times, from the state the read printed it for ──
  v_t0 := clock_timestamp();
  for v_k in 1..5 loop
    v_pile := case v_k when 1 then 0 when 2 then 5 when 3 then 10 when 4 then 18 else 28 end;
    update public.wrecks set dives = v_k - 1, pile = v_pile, state = 'open', closed_at = null, last = null where voyage_id = v_vy;
    update public.ships set durability = v_best where fleet_id = v_f;
    v_p := (world.wrecks() #>> '{open,0,next,p}')::numeric;
    v_up := 0;
    for v_n in 1..500 loop
      v_r := cmd.wreck_dive(v_vy, v_k);
      if (v_r->>'ok')::boolean is not true or (v_r->>'again')::boolean then
        raise exception 'PROOF 307 FAIL: dive % was not drawn: %', v_k, v_r;
      end if;
      if (v_r->>'good')::boolean then v_up := v_up + 1; end if;
      update public.wrecks set dives = v_k - 1, pile = v_pile, state = 'open', closed_at = null, last = null where voyage_id = v_vy;
      update public.ships set durability = v_best where fleet_id = v_f;
    end loop;
    if v_p is distinct from (public.wc('wreck_steps') -> (v_k - 1) ->> 'p')::numeric or abs(v_up / 500.0 - v_p) > 0.075 then
      raise exception 'PROOF 307 FAIL: dive % came up % of 500 times against % printed', v_k, v_up, v_p;
    end if;
    v_note := v_note || format('%s%s of 500 at %s', case when v_k > 1 then ', ' else '' end, v_up, v_p);
  end loop;
  raise notice 'PASS: WD_ODDS - dives 1 to 5 came up % (% ms a press)', v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000 / 2500, 1);

  -- ── WD_PRINTED, WD_ONE_DRAW ──
  update public.wrecks set dives = 0, pile = 0, state = 'open', closed_at = null, last = null where voyage_id = v_vy;
  v_read := world.wrecks();
  if world.wrecks() is distinct from v_read or (select w.dives from public.wrecks w where w.voyage_id = v_vy) <> 0 then
    raise exception 'PROOF 307 FAIL: the read asked twice did not say the same, or it moved the wreck';
  end if;
  update public.world_config set value = '[{"p": 1, "g": 1}, {"p": 1, "g": 1}, {"p": 0, "g": 1.5}]'::jsonb where key = 'wreck_steps';
  v_nx := world.wrecks() #> '{open,0,next}';
  v_r := cmd.wreck_dive(v_vy, 1);
  if (v_r #>> '{wreck,pile}')::int <> (v_nx->>'units')::int or (v_r #>> '{wreck,last,units}')::int <> 5
     or (cmd.wreck_dive(v_vy, 1)->>'again')::boolean is not true or (cmd.wreck_dive(v_vy, 1) #>> '{wreck,pile}')::int <> 5 then
    raise exception 'PROOF 307 FAIL: a dive brought up other than the units printed, or the same dive pressed again drew again: %', v_r;
  end if;
  v_r := cmd.wreck_dive(v_vy, 2);
  v_nx := world.wrecks() #> '{open,0,next}';
  v_r := cmd.wreck_dive(v_vy, 3);
  select s.durability into v_dur from public.ships s where s.fleet_id = v_f and s.is_flagship;
  if (v_nx->>'p')::numeric <> 0 or (v_r->>'good')::boolean or (v_r #>> '{wreck,last,lost}')::int <> 10 or (v_r #>> '{wreck,pile}')::int <> 0
     or v_best - v_dur <> (v_nx->>'hull')::numeric or (v_r #>> '{wreck,last,hull_pct}')::numeric <> (v_nx->>'hull_pct')::numeric
     or round((v_best - v_dur) / v_best * 100, 1) <> (v_nx->>'hull_pct')::numeric then
    raise exception 'PROOF 307 FAIL: a failure took other than the pile and the hull printed: % / next %', v_r, v_nx;
  end if;
  raise notice 'PASS: WD_PRINTED - a dive brought up the 5 units printed; a failure took the pile of 10 and % of her hull, as printed', (v_nx->>'hull_pct') || '%';
  -- the same wreck, the same state, 200 times at the first dive's odds: both answers come (nothing of the draw is kept in the row or the voyage)
  update public.world_config set value = '[{"p": 0.5, "g": 1}]'::jsonb where key = 'wreck_steps';
  v_up := 0;
  for v_n in 1..200 loop
    update public.wrecks set dives = 0, pile = 0, state = 'open', closed_at = null, last = null where voyage_id = v_vy;
    update public.ships set durability = v_best where fleet_id = v_f;
    if (cmd.wreck_dive(v_vy, 1)->>'good')::boolean then v_up := v_up + 1; end if;
  end loop;
  if v_up < 60 or v_up > 140 then
    raise exception 'PROOF 307 FAIL: the same wreck dived again from the same state came up % of 200 times at 0.5', v_up;
  end if;
  raise notice 'PASS: WD_ONE_DRAW - the read twice is the same and moves nothing; the same dive twice draws once; the same state dived 200 times came up % times at 0.5', v_up;

  -- ── WD_ROOM ──
  update public.world_config set value = '[{"p": 1, "g": 1}, {"p": 1, "g": 1}, {"p": 1, "g": 1.5}]'::jsonb where key = 'wreck_steps';
  update public.wrecks set dives = 0, pile = 0, state = 'open', closed_at = null, last = null where voyage_id = v_vy;
  update public.ships set durability = v_best, cargo = jsonb_build_object(v_good, v_cap - 7) where fleet_id = v_f;   -- room for 7
  v_r := cmd.wreck_dive(v_vy, 1);
  v_nx := public.wreck_next(v_vy);
  if (v_r #>> '{wreck,pile}')::int <> 5 or (v_nx->>'units')::int <> 2 or (v_nx->>'can')::boolean is not true then
    raise exception 'PROOF 307 FAIL: with room for 7 and a pile of 5 the next dive is not cut to 2: %', v_nx;
  end if;
  v_r := cmd.wreck_dive(v_vy, 2);
  v_nx := public.wreck_next(v_vy);
  if (v_r #>> '{wreck,pile}')::int <> 7 or (v_nx->>'can')::boolean or v_nx->>'why' <> 'hold' or (cmd.wreck_dive(v_vy, 3)->>'error_code') is distinct from 'E_HOLD_FULL'
     or (select w.dives from public.wrecks w where w.voyage_id = v_vy) <> 2 then
    raise exception 'PROOF 307 FAIL: a dive with no room was offered or drawn: % / %', v_r, v_nx;
  end if;
  v_r := cmd.wreck_take(v_vy);
  if public.fleet_free_hold(v_f) <> 0 or public.fleet_cargo_qty(v_f, v_good) <> v_cap then
    raise exception 'PROOF 307 FAIL: the pile of 7 did not fill her hold exactly';
  end if;
  raise notice 'PASS: WD_ROOM - room for 7: dives of 5 and 2, then not offered (hold) and refused E_HOLD_FULL; the pile fills her hold exactly';

  -- ── WD_HULL: failure after failure on new trips ──
  update public.world_config set value = '[{"p": 0, "g": 1}]'::jsonb where key = 'wreck_steps';
  update public.voyages set status = 'ARRIVED' where id = v_vy;
  execute dock using v_f, v_from;
  update public.ships set cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500) where fleet_id = v_f;
  v_coin := (select p.ducats from public.players p where p.id = v_a);
  v_k := 0;
  for v_n in 1..40 loop
    execute course into v_vy using v_f, v_from, v_to;
    exit when not exists (select 1 from public.wrecks w where w.voyage_id = v_vy);
    v_r := cmd.wreck_dive(v_vy, 1);
    if (v_r->>'ok')::boolean is not true or (v_r->>'good')::boolean then
      raise exception 'PROOF 307 FAIL: a dive at chance 0 did not fail: %', v_r;
    end if;
    v_k := v_k + 1;
    select s.durability into v_dur from public.ships s where s.fleet_id = v_f and s.is_flagship;
    if v_dur < v_best * 0.5 or public.fleet_unfit(v_f) is not null then
      raise exception 'PROOF 307 FAIL: failure % took her flagship to % of % (under the floor), or made her unfit', v_k, v_dur, v_best;
    end if;
    update public.voyages set status = 'ARRIVED' where id = v_vy;
    execute dock using v_f, v_from;
  end loop;
  -- at the floor nothing more is sighted; a wreck already open there offers no dive and the door refuses
  update public.ships set durability = v_best where fleet_id = v_f;
  update public.voyages set status = 'ARRIVED' where id = v_vy;
  execute dock using v_f, v_from;
  execute course into v_vy using v_f, v_from, v_to;
  update public.ships set durability = v_dur where fleet_id = v_f;
  v_nx := public.wreck_next(v_vy);
  if v_k <> 10 or v_dur <> v_best * 0.5 or (v_nx->>'can')::boolean or v_nx->>'why' <> 'hull' or (cmd.wreck_dive(v_vy, 1)->>'error_code') is distinct from 'E_HULL_LOW'
     or (select s.durability from public.ships s where s.fleet_id = v_f and s.is_flagship) <> v_dur
     or public.fleet_cargo_qty(v_f, v_good) <> 100 or public.fleet_stock_at_cost(v_f) <> 50000 or (select p.ducats from public.players p where p.id = v_a) <> v_coin then
    raise exception 'PROOF 307 FAIL: % failures left her at % of %, or the dive at the floor was offered, or cargo or coin moved: %', v_k, v_dur, v_best, v_nx;
  end if;
  raise notice 'PASS: WD_HULL - 10 failures took her flagship from % to % and no further (floor 0.5); never unfit; at the floor E_HULL_LOW; cargo 100 at 50,000 and her coin unmoved', v_best, v_dur;

  -- ── WD_SALE: 10 found units sell with her 100 ──
  update public.ships set durability = v_best where fleet_id = v_f;
  update public.world_config set value = '[{"p": 1, "g": 1}, {"p": 1, "g": 1}]'::jsonb where key = 'wreck_steps';
  v_r := cmd.wreck_dive(v_vy, 1);
  v_r := cmd.wreck_dive(v_vy, 2);
  select v.eta into v_eta from public.voyages v where v.id = v_vy;
  perform voyage.settle(v_f, v_eta + interval '1 second');
  if public.fleet_cargo_qty(v_f, v_good) <> 110 or public.fleet_stock_at_cost(v_f) <> 50000
     or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'WRECK' and e.payload->>'result' = 'taken' and (e.payload->>'qty')::int = 10 and e.payload->>'by' = 'arrival') <> 1 then
    raise exception 'PROOF 307 FAIL: the pile of 10 was not put aboard and told at her arrival';
  end if;
  update public.fleets set ready_at = null where id = v_f;
  v_r := cmd.do_sell(v_f, jsonb_build_object('good', v_gid));
  select e.payload into v_ev from public.events e where e.player_id = v_a and e.kind = 'SOLD' order by e.created_at desc, e.id desc limit 1;
  -- (the harbour may take only part of the lot in a day: whatever it took is costed at her cargo's own cost a unit, 50,000 / 110)
  if (v_ev->>'qty')::numeric < 1 or abs((v_ev->>'basis')::numeric - 50000 / 110.0) > 0.0001 or (v_ev->>'cost')::numeric <> round((v_ev->>'qty')::numeric * 50000 / 110.0)
     or (v_ev->>'profit')::numeric <> (v_ev->>'total')::numeric - (v_ev->>'cost')::numeric
     or abs(public.fleet_stock_at_cost(v_f) - (50000 - (v_ev->>'qty')::numeric * 50000 / 110.0)) > 1
     or (v_ev->>'trip_net')::bigint is distinct from (v_ev->>'profit')::bigint - (v_ev->>'tax')::bigint - (v_ev->>'wages')::bigint - (v_ev->>'dock_fee')::bigint - coalesce((v_ev->>'sea')::bigint, 0)
     or (v_r->>'trip_net')::bigint is distinct from (v_ev->>'trip_net')::bigint then
    raise exception 'PROOF 307 FAIL: the sale of her cargo with the pile is not at her cargo''s own cost, or its trip figure is not its own arithmetic: % / %', v_ev, v_r;
  end if;
  raise notice 'PASS: WD_SALE - sold % of 110 for %: cost % (50,000 / 110 a unit: what she paid for 100), profit %, trip figure % = profit - tax - wages - dock fee - sea', v_ev->>'qty', v_ev->>'total', v_ev->>'cost', v_ev->>'profit', v_ev->>'trip_net';

  -- ── WD_NOBODY ──
  execute dock using v_f, v_from;
  update public.ships set cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500) where fleet_id = v_f;
  select count(*) into v_evs from public.events e where e.player_id = v_a and e.kind in ('WRECK', 'SEA_CHOICE');
  v_coin := (select p.ducats from public.players p where p.id = v_a);
  execute course into v_vy using v_f, v_from, v_to;
  select v.eta into v_eta from public.voyages v where v.id = v_vy;
  if (select w.state from public.wrecks w where w.voyage_id = v_vy) is distinct from 'open' then
    raise exception 'PROOF 307 FAIL: the trip nobody answers sighted no wreck (the scene is wrong)';
  end if;
  perform voyage.settle(v_f, v_eta + interval '1 second');
  if (select w.state from public.wrecks w where w.voyage_id = v_vy) is distinct from 'passed' or public.fleet_cargo_qty(v_f, v_good) <> 100
     or public.fleet_stock_at_cost(v_f) <> 50000 or (select s.durability from public.ships s where s.fleet_id = v_f and s.is_flagship) <> v_best
     or (select count(*) from public.events e where e.player_id = v_a and e.kind in ('WRECK', 'SEA_CHOICE')) <> v_evs
     or exists (select 1 from public.ledger l where l.player_id = v_a and l.kind like 'SEA%') then
    raise exception 'PROOF 307 FAIL: an unanswered wreck cost her something, or was told';
  end if;
  raise notice 'PASS: WD_NOBODY - unanswered, the wreck passed at her arrival: cargo 100 at 50,000, hull %, no event, no sea coin', v_best;

  -- ── WD_TURNED ──
  execute dock using v_f, v_from;
  execute course into v_vy using v_f, v_from, v_to;
  v_r := cmd.wreck_dive(v_vy, 1);
  update public.voyages set departed_at = departed_at - interval '1 hour' where fleet_id = v_f and id <> v_vy;
  update public.voyages set status = 'ABORTED' where id = v_vy;   -- cmd.divert in her first mile: back at the quay
  execute dock using v_f, v_from;
  execute course into v_vy2 using v_f, v_from, v_to;
  if (select w.state from public.wrecks w where w.voyage_id = v_vy) is distinct from 'taken' or public.fleet_cargo_qty(v_f, v_good) <> 105
     or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'WRECK' and (e.payload->>'voyage_id')::uuid = v_vy and (e.payload->>'qty')::int = 5) <> 1
     or exists (select 1 from public.wrecks w where w.voyage_id = v_vy2) then
    raise exception 'PROOF 307 FAIL: a wreck left behind did not put its pile aboard and tell it, or the leg after a turn sighted another';
  end if;
  raise notice 'PASS: WD_TURNED - the pile of 5 of a leg turned back went aboard and was told; the leg after it sighted nothing';

  -- ── WD_ALONE ──
  update public.voyages set status = 'ARRIVED' where id = v_vy2;
  execute dock using v_f, v_from;
  update public.world_config set value = to_jsonb((select count(*) from public.wrecks w where w.player_id = v_a)) where key = 'wreck_day_max';
  execute course into v_vy using v_f, v_from, v_to;
  update public.world_config set value = 'false'::jsonb where key = 'sea_choices_storm_only';
  v_n := 0;   -- the scheduler's table is the platform's: absent on the proof's own world
  if to_regclass('cron.job') is not null then
    execute $q$select count(*) from cron.job j where j.command ~* 'wreck'$q$ into v_n;
  end if;
  if exists (select 1 from public.wrecks w where w.voyage_id = v_vy) or public.wreck_dive_on() or world.wrecks() <> '{"on": false}'::jsonb
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.prosrc ~ 'wreck_(dive|take)\s*\(')
     or v_n <> 0
     or (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prosrc ~ 'wreck_plan\s*\(' and p.oid <> 'public.wreck_plan(uuid,timestamp with time zone)'::regprocedure) <> 1 then
    raise exception 'PROOF 307 FAIL: the day''s limit did not hold, the switch is on beside the old wreck, a function presses a door, a cron job names a wreck, or wreck_plan has a second caller';
  end if;
  raise notice 'PASS: WD_ALONE - off beside 0486''s old wreck; the doors pressed by no function; no cron job; one caller of the plan (voyage.depart); the day''s limit held';
end
$p$;
