-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 297 - A ROUTE GOES ON  (migration 0603; docs/dev-log/2026-12-27-route-goes-on.md)
--
--   The migration's own probe holds the measure (a purse for 13 buys 13, not 10), the UPTO buy at the door and the week's sum. This
--   proof plays the play-test's routes through the game's own doors (cmd.issue_lines, the arrival's own queue), every figure it leans
--   on set here and rolled back: the day's allowance out of the way, no weather, the quay's stock and her purse set, the counts taken
--   from the quay's own quote. Rolled back by proof.mjs.
--
-- @pass RG_GOES_ON    a plan that buys up to 25 on a purse for 13, then sails: 13 are bought, the order says planned 25 and why, and she sails
-- @pass RG_NOTHING    the same plan on an empty purse: the buy is done with nothing bought (NOT_BOUGHT), she sails, the sale of nothing at the next stop is said (NOT_SOLD) and the leg after it still runs
-- @pass RG_EXACT      an exact buy of too many (Trade's press, an order queued before 0603) is refused as before and takes the rest of its plan with it, which is written down (PLAN_STOPPED)
-- @pass RG_STOPPED    a line that truly cannot run at a later stop stops the route: world.needs_me names her fleet (kind route) with the refusal's code and sentence; a new order clears it
-- @pass RG_PLAN_BUYS  world.plan_buys walks her purse: 25 wished on a purse for 13 fit 13 at the quote of 13, why purse; after a sale's gain they all fit and nothing is said
-- @pass RG_DAY_LIMIT  world.sale_totals counts a sale for the units the day's allowance takes, and cmd.do_sell's ALL sells exactly those
-- @pass RG_REPEAT     a Repeat that names 18 units writes BUY <good> UPTO 18 when fewer fit (13: the play-test's 18 that became 10), BUY <good> 18 when all do, and BUY <good> ALL when none does
-- @pass RG_GUARD      the guard on a run's purse (public.run_need) reads the UPTO line: held by her purse it judges what ALL would, held by nothing it judges the units named
-- @pass RG_LAST_COIN  a buy that takes her last coin, with no stores aboard: she sails, and sails again from the next city with nothing sold: the stores and the dock fee are owed (0241)
-- @pass RG_REPLACED   a plan replaced before it ran counts for nothing in the week's Planned, one replaced midway for what it earned, one that ran whole for its Planned
-- @pass RG_MERCHANTS  a merchant's route order that is refused writes none of the new events and cancels nothing, and only cmd.issue_lines gives an order a plan
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0603-4000-8000-0000000002a1';
  c_b     constant uuid := '00000000-0603-4000-8000-0000000002b1';
  c_c     constant uuid := '00000000-0603-4000-8000-0000000002c1';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_to    uuid;
  v_tocode text;
  v_gid   uuid;
  v_good  text;
  v_a     uuid;
  v_b     uuid;
  v_c     uuid;
  v_fa    uuid;
  v_fb    uuid;
  v_fc    uuid;
  v_t13   numeric;
  v_t14   numeric;
  v_r     jsonb;
  v_o     public.orders%rowtype;
  v_need  jsonb;
  v_cap   numeric;
  v_line  text;
  k       int;
  c_d     constant uuid := '00000000-0603-4000-8000-0000000002d1';
  c_e     constant uuid := '00000000-0603-4000-8000-0000000002e1';
  v_d     uuid;
  v_fd    uuid;
  v_e     uuid;
  v_fe    uuid;
  v_ev    uuid;
  v_w     public.fleet_weeks%rowtype;
  v_seen  jsonb := '[]'::jsonb;
  v_sail  jsonb;
begin
  update public.world_config set value = 'false'::jsonb
   where key in ('map_squares_on', 'city_wants', 'world_events_enabled', 'premium_goods_enabled', 'bargain_total_enabled', 'pirates_bite',
                 'sea_choices_enabled', 'sea_orders_enabled', 'raid_companies_enabled', 'sea_conditions_bite');
  update public.world_config set value = 'true'::jsonb where key = 'price_fall_enabled';
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
  update public.world_config set value = to_jsonb(1000) where key = 'daily_cap_fraction';
  select r.port_id, r.code into v_to, v_tocode from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where public.sea_course(v_lis, r.port_id) is not null order by r.nm, r.code limit 1;
  insert into public.port_treasury (port_id) select u.pid from unnest(array[v_lis, v_to]) u(pid) on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000 where port_id in (v_lis, v_to);
  select g.code, g.id into v_good, v_gid from public.goods g
   where g.bulk > 0 and g.bulk <= 1
     and public.port_offers(v_lis, g.id)
     and not public.culture_refuses((select p.culture from public.ports p where p.id = v_to), g.culture_mask)
     and exists (select 1 from public.port_goods pg where pg.port_id = v_lis and pg.good_id = g.id and pg.stock_target >= 200)
     and exists (select 1 from public.port_goods pg where pg.port_id = v_to and pg.good_id = g.id)
   order by g.code limit 1;
  if v_to is null or v_gid is null then
    raise exception 'RG: no harbour with a course from Lisbon, or no good both take';
  end if;
  update public.port_goods set stock = 500 where port_id = v_lis and good_id = v_gid;

  v_a := public.new_house(c_a, 'Casa da Rota A 0603', 'PRT');
  v_b := public.new_house(c_b, 'Casa da Rota B 0603', 'PRT');
  v_c := public.new_house(c_c, 'Casa da Rota C 0603', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.id limit 1;
  select f.id into v_fb from public.fleets f where f.player_id = v_b order by f.id limit 1;
  select f.id into v_fc from public.fleets f where f.player_id = v_c order by f.id limit 1;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id in (v_fa, v_fb, v_fc);
  update public.ships set water_t = 40, food_t = 40, cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id in (v_fa, v_fb, v_fc);

  -- ── 1. A BUY THAT COMES UP SHORT: SHE BUYS WHAT FITS AND SAILS ──
  perform cmd.assume_identity(c_a);
  select q.total into v_t13 from world.quote(v_lis, v_gid, 13, 'buy', null, v_fa) q;
  select q.total into v_t14 from world.quote(v_lis, v_gid, 14, 'buy', null, v_fa) q;
  if v_t13 is null or ceil(v_t13) >= v_t14 then
    raise exception 'RG: 13 and 14 % cost % and %: no purse between them', v_good, v_t13, v_t14;
  end if;
  -- (the plan's buys, asked first: a purse for 13, and the same after a sale's gain)
  update public.players set ducats = ceil(v_t13) where id = v_a;
  v_r := world.plan_buys(v_fa, jsonb_build_array(
           jsonb_build_object('port', 'LIS', 'good', v_good, 'units', 25, 'room', 100),
           jsonb_build_object('gain', 100000000),
           jsonb_build_object('port', 'LIS', 'good', v_good, 'units', 25, 'room', 100)));
  if (v_r -> 'buys' -> 0 ->> 'fit')::numeric is distinct from 13 or v_r -> 'buys' -> 0 ->> 'why' is distinct from 'purse'
     or (v_r -> 'buys' -> 0 ->> 'cost')::numeric is distinct from round(v_t13) or (v_r -> 'buys' -> 0 ->> 'most')::numeric is distinct from 13
     or v_r -> 'buys' -> 0 ->> 'bound' is distinct from 'purse' or coalesce(v_r -> 'buys' -> 1 ->> 'bound', '') = ''   -- what sets the Max is always said
     or (v_r -> 'buys' -> 1 ->> 'fit')::numeric is distinct from 25 or v_r -> 'buys' -> 1 ->> 'why' is not null
     or jsonb_array_length(v_r -> 'buys') <> 2 then
    raise exception 'RG: the plan''s buys on a purse of % (13 cost %) answered %', ceil(v_t13), v_t13, v_r;
  end if;
  raise notice 'PASS: RG_PLAN_BUYS — on a purse of % (13 % cost %, 14 cost %) a wish of 25 fits 13, why purse, at the quote of 13; after a gain the same wish fits whole and no reason is given',
    ceil(v_t13), v_good, v_t13, v_t14;

  -- (her stores for the leg are aboard and paid for: the purse is for the cargo alone)
  v_r := cmd.issue_lines(v_fa, jsonb_build_array(
           jsonb_build_object('text', format('BUY %s UPTO 25', v_good)),
           jsonb_build_object('text', 'SAIL ' || v_tocode, 'path', proof.course('LIS', v_tocode))), null);
  select * into v_o from public.orders o where o.fleet_id = v_fa and o.verb = 'BUY' order by o.seq desc limit 1;
  if coalesce((v_r ->> 'ok')::boolean, false) is not true or v_o.status <> 'done' or (v_o.result ->> 'qty')::numeric is distinct from 13
     or (v_o.result ->> 'planned')::numeric is distinct from 25 or v_o.result ->> 'why' is distinct from 'purse'
     or public.fleet_cargo_qty(v_fa, v_good) is distinct from 13::numeric
     or (select f.status from public.fleets f where f.id = v_fa) <> 'SAILING' then
    raise exception 'RG: a plan that buys up to 25 on a purse for 13 did not buy 13 and sail: % · order % % · aboard % · she is %', v_r, v_o.status, v_o.result,
      public.fleet_cargo_qty(v_fa, v_good), (select f.status from public.fleets f where f.id = v_fa);
  end if;
  raise notice 'PASS: RG_GOES_ON — BUY % UPTO 25 on a purse for 13 bought 13 (the order: planned 25, why purse) and she sailed for %', v_good, v_tocode;

  -- ── 2. NOTHING FITS: SHE STILL SAILS, AND THE SALE OF NOTHING DOES NOT STOP HER ──
  perform cmd.assume_identity(c_b);
  update public.players set ducats = 0 where id = v_b;
  v_r := cmd.issue_lines(v_fb, jsonb_build_array(
           jsonb_build_object('text', format('BUY %s UPTO 25', v_good)),
           jsonb_build_object('text', 'SAIL ' || v_tocode, 'path', proof.course('LIS', v_tocode)),
           jsonb_build_object('text', format('SELL %s ALL', v_good)),
           jsonb_build_object('text', 'SAIL LIS', 'path', proof.course(v_tocode, 'LIS'))), null);
  if coalesce((v_r ->> 'ok')::boolean, false) is not true or (select f.status from public.fleets f where f.id = v_fb) <> 'SAILING'
     or not exists (select 1 from public.events e where e.player_id = v_b and e.kind = 'NOT_BOUGHT' and (e.payload ->> 'planned')::numeric = 25 and e.payload ->> 'why' = 'purse')
     or (select o.status from public.orders o where o.fleet_id = v_fb and o.verb = 'BUY') <> 'done' then
    raise exception 'RG: a plan that can buy nothing did not sail on: % · she is % · orders %', v_r, (select f.status from public.fleets f where f.id = v_fb),
      (select jsonb_agg(jsonb_build_object('t', o.raw_text, 's', o.status, 'e', o.error_code) order by o.seq) from public.orders o where o.fleet_id = v_fb);
  end if;
  -- the stores for the second leg, and no port time between her legs: only the queue is on trial
  update public.players set ducats = 100000 where id = v_b;
  for k in 1 .. 12 loop
    exit when (select f.port_id from public.fleets f where f.id = v_fb) = v_to
           or exists (select 1 from public.orders o where o.fleet_id = v_fb and o.verb = 'SELL' and o.status <> 'pending');
    update public.voyages set departed_at = departed_at - (eta - now()) - interval '1 minute', eta = now() - interval '1 minute'
     where fleet_id = v_fb and status = 'SAILING';
    perform world.fleets();
  end loop;
  if (select o.status from public.orders o where o.fleet_id = v_fb and o.verb = 'SELL') <> 'failed'
     or not exists (select 1 from public.events e where e.player_id = v_b and e.kind = 'NOT_SOLD' and e.payload ->> 'code' = 'E_NO_CARGO' and e.payload ->> 'port' = v_tocode)
     or exists (select 1 from public.events e where e.player_id = v_b and e.kind = 'PLAN_STOPPED')
     or (select o.status from public.orders o where o.fleet_id = v_fb and o.verb = 'SAIL' order by o.seq desc limit 1) not in ('pending', 'active', 'done') then
    raise exception 'RG: the sale of nothing stopped her route, or was not said: orders % · events %',
      (select jsonb_agg(jsonb_build_object('t', o.raw_text, 's', o.status, 'e', o.error_code) order by o.seq) from public.orders o where o.fleet_id = v_fb),
      (select jsonb_agg(e.kind) from public.events e where e.player_id = v_b);
  end if;
  raise notice 'PASS: RG_NOTHING — on an empty purse the buy was done with nothing bought (NOT_BOUGHT, why purse) and she sailed; at % the sale of nothing was said (NOT_SOLD E_NO_CARGO) and the leg home is %',
    v_tocode, (select o.status from public.orders o where o.fleet_id = v_fb and o.verb = 'SAIL' order by o.seq desc limit 1);

  -- ── 3. AN EXACT BUY KEEPS ITS MEANING ──
  perform cmd.assume_identity(c_c);
  update public.players set ducats = ceil(v_t13) where id = v_c;
  v_r := cmd.issue_lines(v_fc, jsonb_build_array(
           jsonb_build_object('text', format('BUY %s 25', v_good)),
           jsonb_build_object('text', 'SAIL ' || v_tocode, 'path', proof.course('LIS', v_tocode))), null);
  if (select o.status from public.orders o where o.fleet_id = v_fc and o.verb = 'BUY') <> 'failed'
     or (select o.error_code from public.orders o where o.fleet_id = v_fc and o.verb = 'BUY') <> 'E_INSUFFICIENT_FUNDS'
     or (select o.status from public.orders o where o.fleet_id = v_fc and o.verb = 'SAIL') <> 'cancelled'
     or (select f.status from public.fleets f where f.id = v_fc) <> 'DOCKED'
     or not exists (select 1 from public.events e where e.player_id = v_c and e.kind = 'PLAN_STOPPED' and e.payload ->> 'code' = 'E_INSUFFICIENT_FUNDS' and (e.payload ->> 'cancelled')::int = 1)
     or public.fleet_cargo_qty(v_fc, v_good) <> 0 then
    raise exception 'RG: an exact buy of 25 on a purse for 13 was not refused with the rest of its plan: % · orders %', v_r,
      (select jsonb_agg(jsonb_build_object('t', o.raw_text, 's', o.status, 'e', o.error_code) order by o.seq) from public.orders o where o.fleet_id = v_fc);
  end if;
  -- refused in the press that gave it: she saw it there, so it is not a route that stopped behind her back
  if exists (select 1 from jsonb_array_elements(world.needs_me() -> 'items') it where it ->> 'kind' = 'route') then
    raise exception 'RG: a plan refused in the press that gave it is told as a stopped route: %', world.needs_me();
  end if;
  raise notice 'PASS: RG_EXACT — BUY % 25 on a purse for 13 was refused E_INSUFFICIENT_FUNDS, the SAIL behind it cancelled, PLAN_STOPPED written; nothing bought', v_good;

  -- ── 4. A LINE THAT TRULY CANNOT RUN AT A LATER STOP STOPS THE ROUTE, AND IT IS SAID ──
  update public.players set ducats = 100000 where id = v_c;
  v_r := cmd.issue_lines(v_fc, jsonb_build_array(
           jsonb_build_object('text', 'SAIL ' || v_tocode, 'path', proof.course('LIS', v_tocode)),
           jsonb_build_object('text', format('BUY %s 99999', v_good)),
           jsonb_build_object('text', 'SAIL LIS', 'path', proof.course(v_tocode, 'LIS'))), null);
  if coalesce((v_r ->> 'ok')::boolean, false) is not true or (select f.status from public.fleets f where f.id = v_fc) <> 'SAILING' then
    raise exception 'RG: the three-line plan did not sail: %', v_r;
  end if;
  for k in 1 .. 12 loop
    exit when (select f.status from public.fleets f where f.id = v_fc) <> 'SAILING';
    update public.voyages set departed_at = departed_at - (eta - now()) - interval '1 minute', eta = now() - interval '1 minute'
     where fleet_id = v_fc and status = 'SAILING';
    perform world.fleets();
  end loop;
  select it into v_need from jsonb_array_elements(world.needs_me() -> 'items') it where it ->> 'fleet' = v_fc::text;
  if (select f.port_id from public.fleets f where f.id = v_fc) is distinct from v_to
     or v_need ->> 'kind' is distinct from 'route' or coalesce(v_need ->> 'sentence', '') = ''
     or v_need ->> 'code' is distinct from (select o.error_code from public.orders o where o.fleet_id = v_fc and o.status = 'failed' order by o.seq desc limit 1)
     or v_need ->> 'code' not in ('E_HOLD_FULL', 'E_UNAVAILABLE')
     or not exists (select 1 from public.events e where e.player_id = v_c and e.kind = 'PLAN_STOPPED' and e.payload ->> 'code' = v_need ->> 'code' and e.payload ->> 'port' = v_tocode) then
    raise exception 'RG: a route stopped at % is not named: need % · orders %', v_tocode, v_need,
      (select jsonb_agg(jsonb_build_object('t', o.raw_text, 's', o.status, 'e', o.error_code) order by o.seq) from public.orders o where o.fleet_id = v_fc);
  end if;
  -- ONE VOICE ON HER ROW: a Repeat that made its runs is said as that (her job's stop), never as a stopped route beside it
  insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at, paused_reason, last)
  values (v_fc, v_c, 'best', '{}'::jsonb, now(), now(), 'E_RUNS_DONE', '{"sentence": "5 runs done"}'::jsonb);
  if (select array_agg(it ->> 'kind') from jsonb_array_elements(world.needs_me() -> 'items') it where it ->> 'fleet' = v_fc::text) is distinct from array['stopped'] then
    raise exception 'RG: a fleet whose Repeat has ended and whose last order stopped a route is said twice: %', world.needs_me();
  end if;
  delete from public.fleet_jobs where fleet_id = v_fc;
  -- any new order of hers clears it
  perform cmd.issue_lines(v_fc, jsonb_build_array(jsonb_build_object('text', format('BUY %s UPTO 1', v_good))), null);
  if exists (select 1 from jsonb_array_elements(world.needs_me() -> 'items') it where it ->> 'kind' = 'route') then
    raise exception 'RG: a new order did not clear the stopped route: %', world.needs_me();
  end if;
  raise notice 'PASS: RG_STOPPED — at % an exact buy of 99,999 was refused and the leg home cancelled: world.needs_me named her fleet kind route, code %, "%"; her next order cleared it',
    v_tocode, v_need ->> 'code', v_need ->> 'sentence';

  -- ── 5. THE DAY'S LIMIT ON A SALE: THE PLAN COUNTS WHAT THE DOOR SELLS ──
  update public.world_config set value = to_jsonb(0.05) where key = 'daily_cap_fraction';
  update public.port_goods set week_sold = null, week_sold_from = null where port_id = v_to and good_id = v_gid;
  v_cap := floor(world.daily_cap_remaining(v_c, v_to, v_gid));
  if v_cap < 1 or v_cap > 150 then
    raise exception 'RG: the day''s allowance of % at % is % at a fraction of 0.05: the scene needs 1 to 150', v_good, v_tocode, v_cap;
  end if;
  update public.ships s set cargo = jsonb_build_object(v_good, v_cap + 30), cargo_basis = jsonb_build_object(v_good, 1)
   where s.id = (select s2.id from public.ships s2 where s2.fleet_id = v_fc order by s2.id limit 1);
  update public.ships s set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb
   where s.fleet_id = v_fc and s.id <> (select s2.id from public.ships s2 where s2.fleet_id = v_fc order by s2.id limit 1);
  v_r := world.sale_totals(v_fc, jsonb_build_array(jsonb_build_object('port', v_tocode, 'good', v_good, 'units', v_cap + 30)));
  if (v_r -> 'sales' -> 0 ->> 'takes')::numeric is distinct from v_cap or (v_r -> 'sales' -> 0 ->> 'units')::numeric is distinct from v_cap + 30 then
    raise exception 'RG: a sale of % under a day''s allowance of % is planned as %', v_cap + 30, v_cap, v_r;
  end if;
  v_need := cmd.do_sell(v_fc, jsonb_build_object('good', v_gid));
  if (v_need ->> 'qty')::numeric is distinct from v_cap or (v_need ->> 'total')::numeric is distinct from (v_r -> 'sales' -> 0 ->> 'total')::numeric then
    raise exception 'RG: the plan counted % units for %, the door sold % for %', v_cap, v_r -> 'sales' -> 0 ->> 'total', v_need ->> 'qty', v_need ->> 'total';
  end if;
  -- the allowance spent: the next sale of it there takes none and pays nothing
  v_r := world.sale_totals(v_fc, jsonb_build_array(jsonb_build_object('port', v_tocode, 'good', v_good, 'units', 30)));
  if (v_r -> 'sales' -> 0 ->> 'takes')::numeric is distinct from 0 or (v_r -> 'sales' -> 0 ->> 'total')::numeric is distinct from 0 then
    raise exception 'RG: with the day''s allowance spent a planned sale of 30 is counted as %', v_r;
  end if;
  raise notice 'PASS: RG_DAY_LIMIT — % % carried into % under a day''s allowance of %: the plan counted % for %, and SELL ALL sold exactly that; the allowance spent, the next sale is counted as none',
    v_cap + 30, v_good, v_tocode, v_cap, v_cap, v_need ->> 'total';

  -- ── 6. REPEAT: THE SAME RULE ──
  update public.world_config set value = to_jsonb(1000) where key = 'daily_cap_fraction';
  update public.ships set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fc;
  update public.fleets set status = 'DOCKED', port_id = v_lis where id = v_fc;
  update public.port_goods set stock = 500 where port_id = v_lis and good_id = v_gid;
  select q.total into v_t13 from world.quote(v_lis, v_gid, 13, 'buy', null, v_fc) q;
  update public.players set ducats = ceil(v_t13) where id = v_c;
  v_line := public.fleet_job_buy_line(v_fc, v_good, '{"units": 18}'::jsonb, null);
  if v_line is distinct from format('BUY %s UPTO 18', v_good) or (public.fleet_buy_capacity(v_fc, v_gid) ->> 'max_qty')::numeric <> 13 then
    raise exception 'RG: a Repeat of 18 units on a purse for 13 writes "%" (she can take %)', v_line, public.fleet_buy_capacity(v_fc, v_gid);
  end if;
  update public.players set ducats = 100000 where id = v_c;
  if public.fleet_job_buy_line(v_fc, v_good, '{"units": 18}'::jsonb, null) is distinct from format('BUY %s 18', v_good) then
    raise exception 'RG: a Repeat of 18 units that all fit writes "%"', public.fleet_job_buy_line(v_fc, v_good, '{"units": 18}'::jsonb, null);
  end if;
  update public.players set ducats = 0 where id = v_c;
  if public.fleet_job_buy_line(v_fc, v_good, '{"units": 18}'::jsonb, null) is distinct from format('BUY %s ALL', v_good)
     or public.fleet_job_buy_line(v_fc, v_good, '{}'::jsonb, null) is distinct from format('BUY %s ALL', v_good) then
    raise exception 'RG: a Repeat that can buy none, or names no units, does not keep its line: "%"', public.fleet_job_buy_line(v_fc, v_good, '{"units": 18}'::jsonb, null);
  end if;
  raise notice 'PASS: RG_REPEAT — a Repeat of 18 units on a purse for 13 writes "%" (the door then buys 13 and says why); all 18 within her purse, "BUY % 18"; nothing in the purse, or no units named, "BUY % ALL" as before', v_line, v_good, v_good;

  -- ── 7. THE GUARD ON A RUN'S PURSE READS THE LINE (0502: a run leaves the fees, the stores and a repair) ──
  v_sail := jsonb_build_array(jsonb_build_object('text', 'SAIL ' || v_tocode, 'path', proof.course('LIS', v_tocode)), jsonb_build_object('text', format('SELL %s ALL', v_good)));
  update public.players set ducats = ceil(v_t13) where id = v_c;
  if public.run_need(v_c, v_fc, v_lis, jsonb_build_array(jsonb_build_object('text', format('BUY %s UPTO 18', v_good))) || v_sail)
     is distinct from public.run_need(v_c, v_fc, v_lis, jsonb_build_array(jsonb_build_object('text', format('BUY %s ALL', v_good))) || v_sail) then
    raise exception 'RG: on a purse for 13 the guard judges BUY UPTO 18 as %, BUY ALL as %',
      public.run_need(v_c, v_fc, v_lis, jsonb_build_array(jsonb_build_object('text', format('BUY %s UPTO 18', v_good))) || v_sail),
      public.run_need(v_c, v_fc, v_lis, jsonb_build_array(jsonb_build_object('text', format('BUY %s ALL', v_good))) || v_sail);
  end if;
  update public.players set ducats = 1000000 where id = v_c;
  v_r := public.run_need(v_c, v_fc, v_lis, jsonb_build_array(jsonb_build_object('text', format('BUY %s UPTO 18', v_good))) || v_sail);
  if coalesce((v_r ->> 'units')::numeric, -1) is distinct from 18
     or v_r is distinct from public.run_need(v_c, v_fc, v_lis, jsonb_build_array(jsonb_build_object('text', format('BUY %s 18', v_good))) || v_sail) then
    raise exception 'RG: with a full purse the guard judges BUY UPTO 18 as %', v_r;
  end if;
  raise notice 'PASS: RG_GUARD — public.run_need judges BUY % UPTO 18 as it judges ALL on a purse for 13, and as it judges 18 on a full purse', v_good;

  -- ── 8. HER LAST COIN: THE STORES AND THE FEES ARE OWED, AND SHE SAILS (0241; the economy closed, as production runs) ──
  v_d := public.new_house(c_d, 'Casa da Rota D 0603', 'PRT');
  v_e := public.new_house(c_e, 'Casa da Rota E 0603', 'PRT');
  select f.id into v_fd from public.fleets f where f.player_id = v_d order by f.id limit 1;
  select f.id into v_fe from public.fleets f where f.player_id = v_e order by f.id limit 1;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id in (v_fd, v_fe);
  update public.ships set water_t = 0, food_t = 0, cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fd;
  update public.ships set water_t = 40, food_t = 40, cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fe;
  update public.world_config set value = 'true'::jsonb where key in ('economy_closed', 'city_treasury_enabled');
  if not (public.credit_on(v_lis) and public.credit_on(v_to)) then
    raise exception 'RG: the economy closed and both cities with a purse, no credit is given';
  end if;
  perform cmd.assume_identity(c_d);
  update public.port_goods set stock = 500 where port_id = v_lis and good_id = v_gid;
  select q.total into v_t13 from world.quote(v_lis, v_gid, 13, 'buy', null, v_fd) q;
  update public.players set ducats = ceil(v_t13) where id = v_d;
  v_r := cmd.issue_lines(v_fd, jsonb_build_array(
           jsonb_build_object('text', format('BUY %s UPTO 25', v_good)),
           jsonb_build_object('text', 'SAIL ' || v_tocode, 'path', proof.course('LIS', v_tocode)),
           jsonb_build_object('text', 'SAIL LIS', 'path', proof.course(v_tocode, 'LIS'))), null);
  if coalesce((v_r ->> 'ok')::boolean, false) is not true or public.fleet_cargo_qty(v_fd, v_good) <> 13
     or (select f.status from public.fleets f where f.id = v_fd) <> 'SAILING' or (select p.ducats from public.players p where p.id = v_d) > 1
     or public.company_owed(v_d) <= 0 then
    raise exception 'RG: her last coin spent on 13, with no stores aboard, she did not sail owing: % · purse % · owed % · orders %', v_r, (select p.ducats from public.players p where p.id = v_d),
      public.company_owed(v_d), (select jsonb_agg(jsonb_build_object('t', o.raw_text, 's', o.status, 'e', o.error_code) order by o.seq) from public.orders o where o.fleet_id = v_fd);
  end if;
  v_line := public.company_owed(v_d)::text;
  -- she makes the next city; there her purse and her casks are emptied (a gift of her capital's may have filled the purse), her port
  -- time is run out, and she sails again
  for k in 1 .. 12 loop
    exit when (select f.port_id from public.fleets f where f.id = v_fd) = v_to;
    update public.voyages set departed_at = departed_at - (eta - now()), eta = now() where fleet_id = v_fd and status = 'SAILING';
    perform world.fleets();
  end loop;
  if (select f.port_id from public.fleets f where f.id = v_fd) is distinct from v_to
     or (select o.status from public.orders o where o.fleet_id = v_fd and o.verb = 'SAIL' order by o.seq desc limit 1) <> 'pending' then
    raise exception 'RG: she does not lie at % with a leg to sail', v_tocode;
  end if;
  update public.ships set water_t = 0, food_t = 0 where fleet_id = v_fd;
  update public.players set ducats = 0 where id = v_d;
  v_cap := public.company_owed(v_d);
  update public.fleets set ready_at = now() - interval '1 second' where id = v_fd;
  perform public.port_time_wake(now(), clock_timestamp() + interval '5 seconds', v_fd);
  if (select count(*) from public.orders o where o.fleet_id = v_fd and o.status in ('failed', 'cancelled')) <> 0
     or (select f.status from public.fleets f where f.id = v_fd) <> 'SAILING' or public.company_owed(v_d) <= v_cap then
    raise exception 'RG: with nothing in her purse she did not leave % owing (owed % then %): %', v_tocode, v_cap, public.company_owed(v_d),
      (select jsonb_agg(jsonb_build_object('t', o.raw_text, 's', o.status, 'e', o.error_code, 'm', o.error_message) order by o.seq) from public.orders o where o.fleet_id = v_fd);
  end if;
  raise notice 'PASS: RG_LAST_COIN — 13 % took her last coin, her casks empty: she sailed owing %; at %, her purse and casks empty again (owing %), she sailed home owing %; no order was refused',
    v_good, v_line, v_tocode, v_cap, public.company_owed(v_d);

  -- ── 9. A PLAN REPLACED: THE WEEK'S PLANNED COUNTS IT FOR WHAT IT EARNED ──
  --    (one transaction has one clock: after each press its orders and its plan are set back some hours, as if she had come back later)
  perform cmd.assume_identity(c_e);
  update public.players set ducats = 100000 where id = v_e;
  -- the first plan, Planned 400, sent; replaced at sea before it sold anything
  v_r := cmd.replace_lines(v_fe, jsonb_build_array(
           jsonb_build_object('text', 'SAIL ' || v_tocode, 'path', proof.course('LIS', v_tocode)),
           jsonb_build_object('text', format('SELL %s ALL', v_good)),
           jsonb_build_object('text', 'SAIL LIS', 'path', proof.course(v_tocode, 'LIS'))), null, null);
  if coalesce((v_r ->> 'ok')::boolean, false) is not true then raise exception 'RG: the first plan was refused: %', v_r; end if;
  perform cmd.plan_week(v_fe, jsonb_build_array(v_tocode, 'LIS'), 400);
  update public.orders set issued_at = issued_at - interval '5 hours' where fleet_id = v_fe;
  update public.fleet_weeks set planned_at = planned_at - interval '5 hours' where fleet_id = v_fe;
  v_r := cmd.replace_lines(v_fe, jsonb_build_array(
           jsonb_build_object('text', format('SELL %s ALL', v_good)),
           jsonb_build_object('text', 'SAIL LIS', 'path', proof.course(v_tocode, 'LIS'))), null, null);
  if coalesce((v_r ->> 'ok')::boolean, false) is not true then raise exception 'RG: the second plan was refused: %', v_r; end if;
  perform cmd.plan_week(v_fe, jsonb_build_array(v_tocode, 'LIS'), 300);
  select * into v_w from public.fleet_weeks w where w.fleet_id = v_fe and w.week_start = public.week_start(now());
  v_seen := v_seen || to_jsonb(v_w.planned_week);
  if v_w.planned_week is distinct from 300 or v_w.planned is distinct from 300 or v_w.plans is distinct from 2 then
    raise exception 'RG: a plan of 400 replaced before it sold anything by one of 300 leaves the week at % (last %, plans %)', v_w.planned_week, v_w.planned, v_w.plans;
  end if;
  -- the second plan earns 120 of its 300 and is then replaced
  update public.orders set issued_at = issued_at - interval '3 hours' where fleet_id = v_fe and issued_at = now();
  update public.fleet_weeks set planned_at = planned_at - interval '3 hours' where fleet_id = v_fe;
  v_ev := public.emit_event(v_e, 'SOLD', jsonb_build_object('port', v_tocode, 'fleet', (select f.name from public.fleets f where f.id = v_fe), 'good', v_good, 'qty', 5, 'total', 500, 'trip_net', 120));
  insert into public.ledger (player_id, kind, ducats_delta, balance_after, ref_event_id, fleet_id, created_at) values (v_e, 'SELL', 0, 100000, v_ev, v_fe, now() - interval '2 hours');
  v_r := cmd.replace_lines(v_fe, jsonb_build_array(jsonb_build_object('text', format('BUY %s UPTO 1', v_good))), null, null);
  if coalesce((v_r ->> 'ok')::boolean, false) is not true then raise exception 'RG: the third plan was refused: %', v_r; end if;
  perform cmd.plan_week(v_fe, jsonb_build_array(v_tocode), 50);
  select * into v_w from public.fleet_weeks w where w.fleet_id = v_fe and w.week_start = public.week_start(now());
  v_seen := v_seen || to_jsonb(v_w.planned_week);
  if v_w.planned_week is distinct from 170 or v_w.planned is distinct from 50 then
    raise exception 'RG: a plan of 300 replaced after it earned 120 by one of 50 leaves the week at %, not 170', v_w.planned_week;
  end if;
  -- the third runs whole (its one order is done): it keeps its Planned beside the fourth
  update public.orders set status = 'done' where fleet_id = v_fe and status = 'pending';
  update public.orders set issued_at = issued_at - interval '1 hour' where fleet_id = v_fe and issued_at = now();
  update public.fleet_weeks set planned_at = planned_at - interval '1 hour' where fleet_id = v_fe;
  v_r := cmd.replace_lines(v_fe, jsonb_build_array(jsonb_build_object('text', format('BUY %s UPTO 2', v_good))), null, null);
  perform cmd.plan_week(v_fe, jsonb_build_array(v_tocode), 70);
  select * into v_w from public.fleet_weeks w where w.fleet_id = v_fe and w.week_start = public.week_start(now());
  v_seen := v_seen || to_jsonb(v_w.planned_week);
  if v_w.planned_week is distinct from 240 or (world.week_prices() -> 'plans' -> v_fe::text ->> 'week')::numeric is distinct from 240 then
    raise exception 'RG: a plan of 50 that ran whole and one of 70 leave the week at %, not 240', v_w.planned_week;
  end if;
  raise notice 'PASS: RG_REPLACED — plans of 400 (replaced before a sale), 300 (replaced after it earned 120), 50 (run whole) and 70: the week''s Planned read % after the second, third and fourth', v_seen;

  -- ── 10. THE MERCHANTS: NOTHING OF THEIRS CHANGES ──
  select f.id, f.player_id, sr.id into v_fd, v_d, v_ev
    from public.npc_fleets nf join public.fleets f on f.id = nf.fleet_id join public.standing_routes sr on sr.id = nf.route_id order by f.id limit 1;
  if v_fd is null then raise exception 'RG: no merchant on a route in this world'; end if;
  insert into public.standing_route_laps (route_id, lap_no, started_at) values (v_ev, 999603, now()) returning id into v_ev;
  k := (select coalesce(max(o.seq), 0) from public.orders o where o.fleet_id = v_fd);
  insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, route_lap_id, error_code, error_message)
  values (v_fd, v_d, k + 1, format('SELL %s ALL', v_good), 'SELL', jsonb_build_object('good', v_gid), 'failed', v_ev, 'E_NO_CARGO', 'nothing'),
         (v_fd, v_d, k + 2, 'SAIL LIS', 'SAIL', '{}'::jsonb, 'pending', v_ev, null, null);
  if cmd.release_failed((select o.id from public.orders o where o.fleet_id = v_fd and o.seq = k + 1)) <> 0
     or (select o.status from public.orders o where o.fleet_id = v_fd and o.seq = k + 2) <> 'pending'
     or exists (select 1 from public.events e where e.player_id = v_d and e.kind in ('NOT_SOLD', 'PLAN_STOPPED', 'NOT_BOUGHT'))
     or exists (select 1 from public.orders o join public.players p on p.id = o.player_id where p.is_npc and o.plan_id is not null)
     or (select array_agg(p.oid::regprocedure::text) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prosrc ~ 'set plan_id') is distinct from array['cmd.issue_lines(uuid,jsonb,integer)'] then
    raise exception 'RG: a merchant''s refused sale was released, told, or carries a plan';
  end if;
  raise notice 'PASS: RG_MERCHANTS — a merchant''s refused SELL on her route: nothing cancelled, none of the new events; no merchant order carries a plan, and only cmd.issue_lines gives one';
end
$p$;
