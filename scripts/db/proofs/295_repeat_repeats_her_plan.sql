-- ══════════════════════════════════════════════════════════════════════════════════════
-- PROOF 295 - REPEAT REPEATS HER PLAN  (migration 0601; docs/dev-log/2026-12-27-planned-is-earned.md, "Repeat")
--
--   The case the review played, through the game's own doors (cmd.set_fleet_job, cmd.start_fleet_job, the job's own plan): a company
--   with 40,000 plans 10 units of a good Lisbon sells and turns Repeat on. Before 0601 the job's first run bought all her hold and
--   purse took. The switches that judge a run are lit as on production (the wait for a paying run, the guard on her purse). No
--   weather. Rolled back by proof.mjs.
--
-- @pass RP_PLAYED   10 planned: the job keeps `units` 10, its first run's line is BUY <good> 10, she holds 10 and her purse is down by what 10 cost; the same job with no units (as every job was set before 0601) writes BUY <good> ALL and buys many times more
-- @pass RP_AGAIN    the later runs: asked again at the buy harbour with an empty hold, the job plans BUY <good> 10 again
-- @pass RP_ALL      she planned all the hold takes: a job that names no units, or more than she can take, writes ALL, so a bigger ship later still fills
-- @pass RP_SHORT    the quay's stock under her plan, then her coin under it: the run buys what it can, never more than planned, and is not stopped
-- @pass RP_GUARD    the guard on her purse still holds: a plan her purse cannot bear beside the trip's costs is cut or waits, and never leaves her without coin
-- @pass RP_JUDGED   a run is judged on her units, not on all her hold takes: 1 unit planned where a full hold would pay is not started (it waits), and 10 planned that pay are started where a full hold would lose
-- @pass RP_CARD     the arrival card's Repeat (its server half): a job set with the units that trip bought and the trip's two price limits keeps both, and its run buys those units
-- @pass RP_WORDS    a run that waits because the quay has none of the good says "none for sale", one that waits because the quay has fewer than she planned says "too few for sale"
-- @pass RP_BAD      units that are no count (0, a word) are refused and no job is set; the kinds of job are five and only `fixed` reads units (four functions)
-- ══════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0601-4000-8000-0000000002a1';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_a     uuid;
  v_fa    uuid;
  v_ship  uuid;
  v_sell  text;
  v_sid   uuid;
  v_g     text;
  v_gid   uuid;
  v_r     jsonb;
  v_j     record;
  v_line  text;
  v_have  numeric;
  v_coin0 numeric;
  v_coin1 numeric;
  v_ten   numeric;
  v_all   numeric;
  v_max   numeric;
  v_plan  jsonb;
  v_ok    boolean;
  v_d     jsonb;

  -- her fleet back at Lisbon with an empty hold, no orders and no voyage, her purse as said: the start of a run
begin
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
  update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled', 'jobs_wait_enabled', 'run_guard_enabled');
  update public.world_config set value = 'false'::jsonb where key in ('sea_choices_enabled', 'sea_orders_enabled');
  v_a := public.new_house(c_a, 'Casa da Conta 295', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.id limit 1;
  select s.id into v_ship from public.ships s where s.fleet_id = v_fa order by s.id limit 1;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  update public.ships set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fa;
  update public.players set ducats = 40000 where id = v_a;
  -- the day's prices are set, not drawn: Lisbon a little cheap, every other harbour a little dear (each world draws its own drift; raw
  -- silk at Plymouth pays 1.33 times its cost in one and under the 1.3 asked below in another: PR #1052's run)
  update public.port_goods set drift = case when port_id = v_lis then -0.12 else 0.12 end, list_mid = null,
         drift_slot = public.drift_slot_of(now() + interval '1 day')
   where port_id = v_lis or port_id in (select k.to_port from public.npc_known_legs(v_lis) k);
  -- the good and the sale's harbour: the nearest harbour a remembered course reaches where a good Lisbon sells pays, 10 units of it
  -- within her purse and far more than 10 within her hold (raw silk when Lisbon sells it: the played case)
  select k2.code, k2.to_port, g.code, g.id into v_sell, v_sid, v_g, v_gid
    from public.npc_known_legs(v_lis) k2
    join public.port_goods pg on pg.port_id = v_lis
    join public.goods g on g.id = pg.good_id
    join public.port_goods ps on ps.port_id = k2.to_port and ps.good_id = g.id
   -- a course HER fleet may sail, out and home (a merchant's remembered course may cross a sea shut to her: E_NO_COURSE)
   where not (public.fleet_job_sails(v_fa, v_lis, array[k2.code]) ? 'missing') and not (public.fleet_job_sails(v_fa, k2.to_port, array['LIS']) ? 'missing')
     and public.port_offers(v_lis, g.id) and pg.stock >= 60 and g.bulk <= 1
     and not public.culture_refuses((select p.culture from public.ports p where p.id = k2.to_port), g.culture_mask)
     and (select q.total from world.quote(v_lis, g.id, 10, 'buy', null, null) q) between 500 and 8000
     and (select q.total from world.quote(k2.to_port, g.id, 10, 'sell', null, null) q) > 1.3 * (select q.total from world.quote(v_lis, g.id, 10, 'buy', null, null) q)
   order by (g.code = 'raw-silk') desc, k2.nm, g.code limit 1;
  if v_g is null then
    raise exception 'PROOF 295 FAIL: Lisbon sells no good that pays at a near harbour';
  end if;
  perform cmd.assume_identity(c_a);
  v_max := floor((public.fleet_buy_capacity(v_fa, v_gid) ->> 'max_qty')::numeric);
  if v_max < 30 then
    raise exception 'PROOF 295 FAIL: with 40,000 she can take only % % at Lisbon: the scene needs many times ten', v_max, v_g;
  end if;

  -- ── RP_PLAYED: the old job first (no units: every job set before 0601), in a step that is taken back ──
  begin
    v_r := cmd.set_fleet_job(v_fa, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell));
    if (v_r ->> 'ok')::boolean is not true then
      raise exception 'RP_PLAYED: the old job (% to %) was not set: %', v_g, v_sell, v_r;
    end if;
    v_r := cmd.start_fleet_job(v_fa);
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
    select o.raw_text into v_line from public.orders o where o.fleet_id = v_fa and o.plan_id = v_j.last_plan and o.raw_text like 'BUY %' order by o.seq limit 1;
    v_all := public.fleet_cargo_qty(v_fa, v_g);
    if v_j.params ? 'units' or v_line is null or v_line not like format('BUY %s %%', v_g) or v_all < 30 then
      raise exception 'RP_PLAYED: a job with no units did not load as before: line %, holds %, %', v_line, v_all, v_r;
    end if;
    v_coin1 := (select pl.ducats from public.players pl where pl.id = v_a);
    raise exception using errcode = 'ZA295';
  exception when sqlstate 'ZA295' then null;
  end;
  -- her plan: 10 units
  v_coin0 := (select pl.ducats from public.players pl where pl.id = v_a);
  select q.total into v_ten from world.quote(v_lis, v_gid, 10, 'buy', null, v_fa) q;
  v_r := cmd.set_fleet_job(v_fa, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell, 'units', 10));
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
  if (v_r ->> 'ok')::boolean is not true or (v_j.params ->> 'units')::numeric is distinct from 10 then
    raise exception 'RP_PLAYED: the job did not keep her 10 units: % / %', v_r, v_j.params;
  end if;
  v_r := cmd.start_fleet_job(v_fa);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
  select o.raw_text into v_line from public.orders o where o.fleet_id = v_fa and o.plan_id = v_j.last_plan and o.raw_text like 'BUY %' order by o.seq limit 1;
  v_have := public.fleet_cargo_qty(v_fa, v_g);
  if (v_r ->> 'ok')::boolean is not true or v_line is distinct from format('BUY %s 10', v_g) or v_have <> 10
     or v_coin0 - (select pl.ducats from public.players pl where pl.id = v_a) < v_ten
     or v_coin0 - (select pl.ducats from public.players pl where pl.id = v_a) > v_ten + 3000   -- the 10 units, and her stores for the way
     or not exists (select 1 from public.voyages v where v.fleet_id = v_fa and v.status = 'SAILING') then
    raise exception 'RP_PLAYED: 10 planned: line %, she holds %, her purse % -> % (10 cost %): %', v_line, v_have, v_coin0,
      (select pl.ducats from public.players pl where pl.id = v_a), v_ten, v_r;
  end if;
  raise notice 'PASS: RP_PLAYED — 10 % planned at Lisbon for %: the run''s line is "%", she holds 10 and her purse went % -> % (the 10 cost %); the same job with no units bought % and left her %',
    v_g, v_sell, v_line, v_coin0, (select pl.ducats from public.players pl where pl.id = v_a), v_ten, v_all, v_coin1;

  -- ── RP_AGAIN: a later run. She is back at the buy harbour with her hold empty and nothing queued: the plan is the same ──
  delete from public.orders where fleet_id = v_fa;
  delete from public.voyages where fleet_id = v_fa;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  update public.ships set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fa;
  update public.fleet_jobs set last_plan = null, next_at = null, paused_reason = null, runs = runs + 1 where fleet_id = v_fa;
  v_plan := public.fleet_job_plan(v_fa);
  if not exists (select 1 from jsonb_array_elements(v_plan -> 'lines') l where l ->> 'text' = format('BUY %s 10', v_g))
     or exists (select 1 from jsonb_array_elements(v_plan -> 'lines') l where l ->> 'text' like 'BUY %' and l ->> 'text' <> format('BUY %s 10', v_g)) then
    raise exception 'RP_AGAIN: the next run does not buy her 10: %', v_plan;
  end if;
  raise notice 'PASS: RP_AGAIN — back at Lisbon with an empty hold, the job''s next run is planned with "BUY % 10" again', v_g;

  -- ── RP_ALL: all the hold takes ──
  update public.fleet_jobs set params = params - 'units' where fleet_id = v_fa;
  v_plan := public.fleet_job_plan(v_fa);
  update public.fleet_jobs set params = params || jsonb_build_object('units', v_max + 500) where fleet_id = v_fa;
  if not exists (select 1 from jsonb_array_elements(v_plan -> 'lines') l where l ->> 'text' like format('BUY %s %%', v_g) and l ->> 'text' not like '% 10')
     or exists (select 1 from jsonb_array_elements(public.fleet_job_plan(v_fa) -> 'lines') l
                 where l ->> 'text' like 'BUY %' and split_part(l ->> 'text', ' ', 3) ~ '^[0-9.]+$' and split_part(l ->> 'text', ' ', 3)::numeric > v_max) then
    raise exception 'RP_ALL: a job for all the hold takes does not fill: % / %', v_plan, public.fleet_job_plan(v_fa);
  end if;
  raise notice 'PASS: RP_ALL — no units named: "%"; % planned where she can take %: "%" (what she can take, no count the door would refuse)',
    (select l ->> 'text' from jsonb_array_elements(v_plan -> 'lines') l where l ->> 'text' like 'BUY %' limit 1), v_max + 500, v_max,
    (select l ->> 'text' from jsonb_array_elements(public.fleet_job_plan(v_fa) -> 'lines') l where l ->> 'text' like 'BUY %' limit 1);

  -- ── RP_SHORT: the quay holds 4 where she planned 10; then her coin covers about 4 ──
  update public.fleet_jobs set params = params || jsonb_build_object('units', 10) where fleet_id = v_fa;
  begin
    update public.port_goods set stock = 4 where port_id = v_lis and good_id = v_gid;
    v_r := cmd.start_fleet_job(v_fa);
    v_have := public.fleet_cargo_qty(v_fa, v_g);
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
    if v_have > 4 or v_j.paused_reason is not null
       or exists (select 1 from public.orders o where o.fleet_id = v_fa and o.status = 'failed') then
      raise exception 'RP_SHORT: 4 on the quay, 10 planned: she holds %, the job %: %', v_have, to_jsonb(v_j), v_r;
    end if;
    v_line := format('4 on the quay: she bought %s (%s)', v_have, case when v_have > 0 then 'the run started' else 'the run waits: ' || coalesce(v_j.last ->> 'sentence', v_j.last ->> 'wait', v_r ->> 'sentence', left(coalesce(v_j.last, v_r)::text, 120)) end);
    raise exception using errcode = 'ZB295';
  exception when sqlstate 'ZB295' then null;
  end;
  begin
    update public.players set ducats = floor(v_ten * 0.45) + 600 where id = v_a;
    v_coin0 := (select pl.ducats from public.players pl where pl.id = v_a);
    v_r := cmd.start_fleet_job(v_fa);
    v_have := public.fleet_cargo_qty(v_fa, v_g);
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
    if v_have >= 10 or v_j.paused_reason is not null or (select pl.ducats from public.players pl where pl.id = v_a) < 0
       or exists (select 1 from public.orders o where o.fleet_id = v_fa and o.status = 'failed') then
      raise exception 'RP_SHORT: coin for about 4, 10 planned: she holds %, her purse % -> %, the job %: %', v_have, v_coin0,
        (select pl.ducats from public.players pl where pl.id = v_a), to_jsonb(v_j), v_r;
    end if;
    v_line := v_line || format('; %s of coin where 10 cost %s: she bought %s and kept %s', v_coin0, v_ten, v_have, (select pl.ducats from public.players pl where pl.id = v_a));
    raise exception using errcode = 'ZB295', message = v_line;
  exception when sqlstate 'ZB295' then
    v_line := sqlerrm;
  end;
  raise notice 'PASS: RP_SHORT — %; never more than the 10 planned, no order failed, the job not stopped', v_line;

  -- ── RP_GUARD: the guard on her purse (0502). She plans far more than her purse can bear beside the trip's costs ──
  begin
    update public.fleet_jobs set params = params || jsonb_build_object('units', v_max - 1) where fleet_id = v_fa;
    v_coin0 := (select pl.ducats from public.players pl where pl.id = v_a);
    v_plan := public.fleet_job_plan(v_fa);
    v_r := cmd.start_fleet_job(v_fa);
    v_have := public.fleet_cargo_qty(v_fa, v_g);
    v_coin1 := (select pl.ducats from public.players pl where pl.id = v_a);
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
    if v_have > v_max - 1 or v_coin1 < 0 or v_j.paused_reason is not null
       or exists (select 1 from public.orders o where o.fleet_id = v_fa and o.status = 'failed')
       or (v_have > 0 and v_coin1 < 1) then
      raise exception 'RP_GUARD: % planned of the % she could take: she holds %, her purse % -> %, the job %: % / %', v_max - 1, v_max, v_have, v_coin0, v_coin1, to_jsonb(v_j), v_plan, v_r;
    end if;
    raise exception using errcode = 'ZC295', message = format('%s planned (she could take %s): the run''s line was "%s", she bought %s and kept %s of her %s', v_max - 1, v_max,
      (select l ->> 'text' from jsonb_array_elements(v_plan -> 'lines') l where l ->> 'text' like 'BUY %' limit 1), v_have, v_coin1, v_coin0);
  exception when sqlstate 'ZC295' then
    v_line := sqlerrm;
  end;
  raise notice 'PASS: RP_GUARD — %; no order failed and the job was not stopped', v_line;

  -- ── RP_JUDGED: her fleet at Lisbon again, empty, 40,000 in her purse ──
  delete from public.orders where fleet_id = v_fa;
  delete from public.voyages where fleet_id = v_fa;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  update public.ships set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fa;
  update public.players set ducats = 40000 where id = v_a;
  update public.fleet_jobs set last_plan = null, next_at = null, paused_reason = null, last = null where fleet_id = v_fa;
  -- (a) 1 unit planned. All her hold takes would pay, and one unit does not pay the trip: the run is not started. The sale's harbour
  --     lists the good a little over what Lisbon asks (the week's list, set here on that one row), so a unit's margin is small
  update public.world_config set value = 'true'::jsonb where key = 'week_prices_enabled';
  select q.avg_price into v_ten from world.quote(v_lis, v_gid, 1, 'buy', null, v_fa) q;
  v_ok := false;
  foreach v_have in array array[1.02, 1.04, 1.06, 1.08, 1.1, 1.13, 1.16, 1.2, 1.25, 1.3] loop
    update public.port_goods set list_mid = round(v_ten * v_have, 4) where port_id = v_sid and good_id = v_gid;
    update public.fleet_jobs set params = params - 'units' where fleet_id = v_fa;
    v_plan := public.fleet_run_quote(v_a, v_fa, v_lis, v_g, v_sell, array[v_sell, 'LIS']);
    update public.fleet_jobs set params = params || jsonb_build_object('units', 1) where fleet_id = v_fa;
    v_r := public.fleet_run_quote(v_a, v_fa, v_lis, v_g, v_sell, array[v_sell, 'LIS']);
    if (v_plan ->> 'net')::numeric > 0 and (v_r ->> 'net')::numeric <= 0 then
      v_ok := true;
      exit;
    end if;
  end loop;
  if not v_ok or (v_plan ->> 'units')::numeric < 30 or (v_r ->> 'units')::numeric <> 1 then
    raise exception 'RP_JUDGED: no listed price makes a full hold pay and one unit lose: full %, one %', v_plan, v_r;
  end if;
  begin
    v_coin0 := (select pl.ducats from public.players pl where pl.id = v_a);
    v_r := cmd.start_fleet_job(v_fa);
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
    if public.fleet_cargo_qty(v_fa, v_g) > 0 or exists (select 1 from public.voyages v where v.fleet_id = v_fa and v.status = 'SAILING')
       or (select pl.ducats from public.players pl where pl.id = v_a) <> v_coin0 or v_j.paused_reason is not null then
      raise exception 'RP_JUDGED: one unit planned that does not pay was started: % / %', v_r, to_jsonb(v_j);
    end if;
    raise exception using errcode = 'ZD295', message = coalesce(v_j.last ->> 'sentence', v_r ->> 'sentence', 'waits');
  exception when sqlstate 'ZD295' then
    v_line := sqlerrm;
  end;
  v_line := format('1 planned: judged at %s (a full hold of %s was judged +%s), the run waits ("%s")', public.fleet_run_quote(v_a, v_fa, v_lis, v_g, v_sell, array[v_sell, 'LIS']) ->> 'net',
                   v_plan ->> 'units', v_plan ->> 'net', v_line);
  -- (b) 10 planned that pay, where all her hold takes would lose: the sale's harbour pays less the more it is sold (the week's fall),
  --     set so that a full hold falls under its cost and ten units do not
  update public.port_goods set list_mid = null where port_id = v_sid and good_id = v_gid;
  update public.world_config set value = 'false'::jsonb where key = 'week_prices_enabled';
  update public.world_config set value = 'true'::jsonb where key = 'price_fall_enabled';
  update public.world_config set value = '1'::jsonb where key = 'price_fall_min_target';
  update public.port_goods set week_sold = null, week_sold_from = null where port_id = v_sid and good_id = v_gid;
  v_ok := false;
  foreach v_have in array array[1, 0.5, 0.3, 0.2, 0.15, 0.1, 0.07, 0.05, 0.03, 0.02] loop
    update public.world_config set value = to_jsonb(v_have) where key = 'price_fall_half_share';
    update public.fleet_jobs set params = params - 'units' where fleet_id = v_fa;
    v_plan := public.fleet_run_quote(v_a, v_fa, v_lis, v_g, v_sell, array[v_sell, 'LIS']);
    update public.fleet_jobs set params = params || jsonb_build_object('units', 10) where fleet_id = v_fa;
    v_r := public.fleet_run_quote(v_a, v_fa, v_lis, v_g, v_sell, array[v_sell, 'LIS']);
    if coalesce((v_plan ->> 'net')::numeric, 0) <= 0 and (v_r ->> 'net')::numeric > 0 then
      v_ok := true;
      exit;
    end if;
  end loop;
  if not v_ok or (v_r ->> 'units')::numeric <> 10 then
    raise exception 'RP_JUDGED: no fall makes a full hold lose and ten units pay: full %, ten %', v_plan, v_r;
  end if;
  begin
    v_d := cmd.start_fleet_job(v_fa);
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
    if public.fleet_cargo_qty(v_fa, v_g) <> 10 or not exists (select 1 from public.voyages v where v.fleet_id = v_fa and v.status = 'SAILING') then
      raise exception 'RP_JUDGED: ten units that pay were not started where a full hold would lose: % / %', v_d, to_jsonb(v_j);
    end if;
    raise exception using errcode = 'ZD295';
  exception when sqlstate 'ZD295' then null;
  end;
  raise notice 'PASS: RP_JUDGED — %; 10 planned: judged +% and started with 10 aboard, where a full hold of % was judged %', v_line, v_r ->> 'net', v_plan ->> 'units', v_plan ->> 'net';
  update public.world_config set value = 'false'::jsonb where key = 'price_fall_enabled';

  -- ── RP_WORDS: the same 10 planned, the quay with none of the good, then with 4 ──
  begin
    update public.port_goods set stock = 0 where port_id = v_lis and good_id = v_gid;
    v_plan := public.fleet_job_plan(v_fa);
    update public.port_goods set stock = 4 where port_id = v_lis and good_id = v_gid;
    v_r := public.fleet_job_plan(v_fa);
    if v_plan ->> 'sentence' is distinct from 'none for sale' or not (v_plan ? 'wait')
       or (v_r ? 'wait' and v_r ->> 'sentence' is distinct from 'too few for sale') then
      raise exception 'RP_WORDS: an empty quay says %, four on the quay %', v_plan, v_r;
    end if;
    raise exception using errcode = 'ZE295', message = format('none on the quay: "%s"; four where she planned 10: %s', v_plan ->> 'sentence',
      case when v_r ? 'wait' then '"' || (v_r ->> 'sentence') || '"' else 'the run starts with what there is' end);
  exception when sqlstate 'ZE295' then
    v_line := sqlerrm;
  end;
  raise notice 'PASS: RP_WORDS — % (it said "prices low" for both)', v_line;

  -- ── RP_CARD: the arrival card's Repeat. It sends the good, the two harbours, the trip's two price limits, and (0601) the units that
  --    trip bought. The settings are lit, as the card needs them ──
  update public.world_config set value = 'true'::jsonb where key = 'passive_settings_enabled';
  select q.avg_price into v_ten from world.quote(v_lis, v_gid, 12, 'buy', null, v_fa) q;
  v_r := cmd.set_fleet_job(v_fa, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell, 'units', 12, 'under', round(v_ten * 1.15, 2), 'over', round(v_ten * 1.15, 2)));
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
  if (v_r ->> 'ok')::boolean is not true or (v_j.params ->> 'units')::numeric is distinct from 12 or (v_j.params ->> 'under')::numeric is distinct from round(v_ten * 1.15, 2) then
    raise exception 'RP_CARD: the card''s job did not keep its units and its limits: % / %', v_r, v_j.params;
  end if;
  v_r := cmd.start_fleet_job(v_fa);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
  select o.raw_text into v_line from public.orders o where o.fleet_id = v_fa and o.plan_id = v_j.last_plan and o.raw_text like 'BUY %' order by o.seq limit 1;
  v_have := public.fleet_cargo_qty(v_fa, v_g);
  if v_have > 12 or (v_have < 1 and not (coalesce(v_j.last, '{}'::jsonb) ? 'wait')) or v_j.paused_reason is not null
     or (v_line is not null and split_part(v_line, ' ', 3) ~ '^[0-9.]+$' and split_part(v_line, ' ', 3)::numeric > 12) then
    raise exception 'RP_CARD: a job of 12 units and two limits: line %, she holds %: % / %', v_line, v_have, v_r, to_jsonb(v_j);
  end if;
  if v_have <> 12 then
    raise exception 'RP_CARD: the scene''s limits let the buy through, and she holds % of the 12 (line %): %', v_have, v_line, to_jsonb(v_j);
  end if;
  raise notice 'PASS: RP_CARD — set as the arrival card sets it (12 units, buy under and sell over %): the job keeps both, its run''s line is "%" and she holds 12', round(v_ten * 1.15, 2), v_line;

  -- ── RP_BAD ──
  delete from public.orders where fleet_id = v_fa;
  delete from public.voyages where fleet_id = v_fa;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  delete from public.fleet_jobs where fleet_id = v_fa;
  foreach v_line in array array['0', '"ten"', '-2'] loop
    v_ok := false;
    begin
      v_r := cmd.set_fleet_job(v_fa, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell) || jsonb_build_object('units', v_line::jsonb));
      v_ok := v_r ->> 'error_code' = 'E_BAD_ORDER';
    exception when others then
      v_ok := sqlerrm like '%E_BAD_ORDER%' or sqlerrm like '%names a number%';
    end;
    if not v_ok or exists (select 1 from public.fleet_jobs j where j.fleet_id = v_fa) then
      raise exception 'RP_BAD: units % were not refused, or a job was set: %', v_line, v_r;
    end if;
  end loop;
  if (select pg_get_constraintdef(c.oid) from pg_constraint c where c.conname = 'fleet_jobs_kind_check')
       is distinct from 'CHECK ((kind = ANY (ARRAY[''best''::text, ''fixed''::text, ''land''::text, ''round''::text, ''fetch''::text])))'
     or (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname in ('public', 'cmd', 'world') and p.prosrc like '%fleet_job_units(%') <> 4 then
    raise exception 'RP_BAD: the kinds of job are not the five this proof names, or units are read somewhere else';
  end if;
  raise notice 'PASS: RP_BAD — units 0, "ten" and -2 are refused (E_BAD_ORDER) and no job is set; five kinds of job exist (best, fixed, land, round, fetch) and units are read by the fixed job''s setter, its buy line, its run''s judge and its wait''s word alone';
end $p$;
