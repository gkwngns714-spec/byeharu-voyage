-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: one row, public.news_update('0603', ...): "A planned route sails on when a buy comes up short, and says what it bought."
-- 0603 - A ROUTE GOES ON  (a planned buy means "up to N"; what was planned, what was done and why less are kept; a stopped route is
--        named; the most she can buy is counted to the unit; the week's plans add up. Two columns, two functions new, one re-made,
--        hunks in ten; no table, no switch, no cron job, no beat step)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE PLAY-TEST, 2026-12-27 (a newcomer, 11 trips; each finding certain):
--   A. In Send: buy ½ or Max at a stop, add another stop, Sail. When the buy could not be filled WHOLE (cost 88,343 against a purse of
--      49,000; Max 232 against a day limit of 140; 185 against 180 of room) cmd.do_buy refused the order, cmd.release_failed (0186)
--      cancelled the rest of the plan, and she lay idle. No screen said so.
--   B. Planned left out a city's day limit on what she sells, and priced a buy at the listed price, not the lot's.
--      HQ printed the week's Earned beside the LAST plan's Planned.
--   C. Repeat with 18 units planned (cost 12,228, purse 12,513) bought 10.
--   E. Trade's Max said "Max 10: all your coin buys" with 30,486 coin at 1,820 a unit, where 16 fit.
-- WHY C AND E: public.fleet_buy_capacity (0351) walked the purse in whole steps of trade_step_tuns (10) from the hold's limit down, and
--   only below ONE step a unit at a time: the hold takes 40, the purse does not pay for 40, 30 or 20, so the answer was 10, though 16
--   (or 18) were within her purse. No door asks for whole steps: cmd.do_buy takes any whole count. 0601's Repeat read that answer
--   (10 < 18, so "BUY ALL", which buys 10).
-- WHAT THIS DOES:
--   1. THE MOST SHE CAN BUY IS COUNTED TO THE UNIT. public.buy_fit (new; server only) is the one measure: the hold, the stock, the
--      day's allowance, then the largest whole count her purse pays for at the price she would really be charged (world.quote_priced,
--      the same quote a buy walks), found by halving. It can be asked for a wish (`p_want`: no more than that), for a purse and a room
--      that are not hers now (`p_coin`, `p_room`: a plan's later stop) and for a harbour out of her light at a flat price she saw
--      (`p_ask`). public.fleet_buy_capacity is that measure with none of them (same answer shape; never fewer than before).
--   2. A PLANNED BUY MEANS "UP TO N". cmd.parse reads `BUY <good> UPTO <n>` (args: qty n, fill 'upto'); cmd.do_buy then buys what
--      public.buy_fit says fits, n at most, and says so: its answer and its BOUGHT event carry `planned` and, when fewer, `why` (hold,
--      stock, daily cap or purse). When nothing fits the order is DONE with nothing bought (event NOT_BOUGHT), so the plan sails on.
--      `BUY <good> <n>` (Trade's press, every order queued before this file) is exact, as it was. The Send tray writes UPTO.
--   3. A STOPPED ROUTE IS SAID. cmd.release_failed: a plan's refused SELL no longer cancels the rest when her fleet has no standing
--      job (there was nothing to sell, or the city would not take it: she sails on, event NOT_SOLD with the code and the sentence);
--      a refusal that does cancel the rest of a plan writes the event PLAN_STOPPED (fleet, port, code, sentence, the line, how many
--      lines were cancelled). world.needs_me names her fleet under the kind it already had, `route` ("Route paused"), with the
--      refusal's code and sentence, while her last order is one cancelled by a refusal (or a refused SAIL) that ran after she had
--      sailed a leg of that plan (or later than it was given), she lies in port, and nothing is queued. Any new order clears it.
--   4. REPEAT BUYS BY THE SAME RULE. public.fleet_job_buy_line: a job that names its units and can take fewer (one at least) writes
--      `BUY <good> UPTO <units>`, so the run's event says what was planned and why fewer; when none fits the line stays as it was
--      and is refused as before (a job must not sail empty); when they all fit, `BUY <good> <units>` as 0601 wrote it.
--      public.run_need (0502, the guard that leaves a run its fees, stores and a repair) reads that line: it took the third word for a
--      count, and UPTO is none. A run the guard cuts below what fits is written `BUY <good> <count>`, as every cut is.
--   5. THE WEEK'S PLANS ADD UP. public.fleet_weeks gains `planned_week` (the sum of every plan kept for that fleet that week) and
--      `plans` (how many). cmd.plan_week adds to them; `planned`, `stops` and `planned_at` stay the LAST plan's, as before, so no
--      kept plan is lost. world.week_prices' plans carry `week` and `n`. A row kept before this file reads its one plan as the sum.
--      A PLAN CUT SHORT COUNTS FOR WHAT IT EARNED. When a new plan is kept and a line of the plan before it was cancelled or refused (she
--      replaced it before it ran, or midway; the route stopped), that plan's Planned in the sum becomes what her fleet earned from the
--      press that sent it to the press that replaced it (public.week_profit, the one profit): nothing, if it had sold nothing yet. The
--      cargo it bought is aboard, and the new plan's own Planned counts its sale. A plan that ran whole keeps its Planned. The orders
--      are the record (public.orders: plan_id, issued_at, status); no column names a press.
--   6. PLANNED KNOWS THE DAY'S LIMIT AND THE LOT'S PRICE. world.sale_totals: a sale is counted for the units the day's allowance
--      takes (`takes`; cmd.do_sell's own cut of an ALL), and public.plan_nets counts that share of the lot's cost. world.plan_buys
--      (new, a read for the Send tray) walks her plan's buys in order with her purse as the plan leaves it: the most that fits, what
--      fits of her wish, why fewer, and the lot's own cost (the quote of that count, not the listed price).
-- SUPERSEDES public.fleet_buy_capacity (0351's walk, 0543's terms: re-made whole as public.buy_fit's caller; same signature, grants,
--   volatility and answer shape, checked below). THE RE-CUTS, by hunks sliced from the live bodies (each asserted to occur exactly
--   once and to reverse to its pre-image): cmd.parse, cmd.do_buy, cmd.release_failed, world.needs_me, cmd.plan_week,
--   world.week_prices, world.sale_totals, public.plan_nets, public.fleet_job_buy_line, public.run_need, public.client_rpc_entry_points.
-- NOT EXACT, AND SAID SO: a later stop's stock is known only in her light; its day limit is today's; her purse there is the plan's
--   own arithmetic; a harbour out of her light is priced flat at the price she saw. The order itself is judged at the quay.
-- DATA: nothing deleted, nothing rewritten. Two nullable columns (no default: no table rewrite).
-- MERCHANTS: nothing of theirs changes. Their orders are a route's (route_lap_id): cmd.release_failed returns before the new lines, no
--   order of theirs has a plan_id, and every buy of theirs names its count, so neither public.fleet_buy_capacity nor public.buy_fit is
--   asked for them (measured: docs/dev-log/2026-12-27-route-goes-on.md).
-- HER LAST COIN: an UPTO buy may leave her purse at nothing. She sails all the same: the leg's stores and the dock fee are owed to the
--   city (0241, public.credit_on), the wages are owed until a sale (0128). So nothing is held back from a buy, here or in plan_buys.
-- LOAD: no beat work, no job. public.buy_fit asks about log2 of the count in quotes where the walk asked one a step.
--   world.needs_me: one more probe of the fleet's last 20 orders, only when her last order is failed or cancelled.
-- LOCKS: ALTER TABLE public.fleet_weeks ADD COLUMN x2 (instant); CREATE FUNCTION x2; CREATE OR REPLACE x11 (lock_timeout 5 s).
-- ROLLBACK (forward, no data lost): the Send tray writing `BUY <good> <n>` again restores the exact buy (the client's one line,
--   domain/route/weekPlan.ts `stopLines`). Full: every hunk reversed (each is checked to reverse to its pre-image here);
--   public.fleet_buy_capacity re-made from 0543's body; world.plan_buys and public.buy_fit dropped; the two columns may stay (nothing
--   else reads them) or be dropped. Orders already queued as UPTO would then be refused at parse time only if re-issued: a queued
--   order keeps its parsed args, and cmd.do_buy without the hunk reads `qty` alone, so it becomes an exact buy.
-- SELF-ASSERT: each hunk once in the deployed body and reversing; no other function or knob moved; grants, volatility, definer and
--   owner of the changed bodies unmoved; the two cores server only, the read for authenticated alone. THE PROBE (rolled back; every
--   figure it leans on set inside it): the most she can buy is the largest count her purse pays for (one more is too dear); an UPTO
--   buy takes that many and says why; with an empty purse it is done with nothing bought and says so; an exact buy of too many is
--   refused as before; the week's plans add up and the last plan stands (a plan cut short: proof 297, RG_REPLACED).
-- VERSION: 0603 (0600 to 0602 stand below it).
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

do $g$
begin
  if to_regprocedure('public.buy_fit(uuid,uuid,uuid,numeric,numeric,numeric,numeric)') is not null then
    raise exception '0603 refuses: it has been applied once';
  end if;
  if to_regprocedure('public.fleet_job_buy_line(uuid,text,jsonb,text)') is null or to_regprocedure('public.plan_nets(uuid,uuid,jsonb,jsonb)') is null
     or to_regprocedure('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)') is null
     or to_regprocedure('cmd.release_failed(uuid)') is null or to_regprocedure('world.needs_me()') is null
     or to_regprocedure('public.run_need(uuid,uuid,uuid,jsonb)') is null or to_regprocedure('public.week_profit(uuid,timestamptz,timestamptz)') is null
     or to_regprocedure('cmd.plan_week(uuid,jsonb,bigint)') is null or to_regclass('public.fleet_weeks') is null then
    raise exception '0603 refuses: 0601, 0600, 0584, 0567, 0543, 0502 or 0186 is not in this world';
  end if;
  create temp table fns_0603 (fn text primary key) on commit drop;
  insert into fns_0603 values
    ('cmd.parse(uuid,uuid,text)'), ('cmd.do_buy(uuid,jsonb)'), ('cmd.release_failed(uuid)'), ('world.needs_me()'),
    ('cmd.plan_week(uuid,jsonb,bigint)'), ('world.week_prices()'), ('world.sale_totals(uuid,jsonb)'),
    ('public.plan_nets(uuid,uuid,jsonb,jsonb)'), ('public.fleet_job_buy_line(uuid,text,jsonb,text)'),
    ('public.client_rpc_entry_points()'), ('public.run_need(uuid,uuid,uuid,jsonb)'), ('public.fleet_buy_capacity(uuid,uuid)');
  create temp table pre_0603 on commit drop as
    select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) as fns,
           (select md5(string_agg(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text, ',' order by q.oid::regprocedure::text))
              from pg_proc q where q.oid in (select x.fn::regprocedure from fns_0603 x)) as meta,
           (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) as cfg
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
       and p.oid not in (select x.fn::regprocedure from fns_0603 x);
end
$g$;

-- the week's plans, added up (nullable, no default: no rewrite; a row kept before this file reads its one plan as the sum)
alter table public.fleet_weeks add column planned_week bigint, add column plans integer;
comment on column public.fleet_weeks.planned_week is '0603: the sum of every plan kept for this fleet this week, a plan cut short at what it earned (cmd.plan_week); null: read `planned`';
comment on column public.fleet_weeks.plans is '0603: how many plans were kept for this fleet this week; null: one, when planned_at is set';

create function public.buy_fit(p_fleet uuid, p_port uuid, p_good uuid, p_want numeric, p_coin numeric, p_room numeric, p_ask numeric)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0603: THE MOST OF A GOOD A FLEET CAN BUY AT A HARBOUR, TO THE UNIT (the one measure: public.fleet_buy_capacity, cmd.do_buy's UPTO,
-- world.plan_buys). The structural limits first: her hold (`p_room` units when handed: a plan's later stop; else her free hold now),
-- the quay's stock (not asked at a flat price: a harbour out of her light), the day's allowance (world.daily_cap_remaining), and her
-- wish (`p_want`, when handed). Then her purse (`p_coin` when handed, else her coin now) at the price she would really pay: the
-- LARGEST whole count whose quote (world.quote_priced with the quay's terms read once, the quote a buy walks) is within it. A larger
-- count never costs less, so it is found by halving, starting where her purse would land if every unit cost what the limit's did and
-- feeling its way in doubling strides. `p_ask`: a flat price a unit (no quote is asked). Answers {max_qty, est_total, bound_by}:
-- bound_by is hold, stock, daily cap or purse, and null when her wish itself is the count. Reads; writes nothing.
declare
  f        public.fleets%rowtype;
  v_bulk   numeric;
  v_purse  numeric;
  v_stock  numeric;
  v_cap    numeric;
  v_hold   numeric;
  v_qty    numeric;
  v_bound  text;
  v_total  numeric := 0;
  q        record;
  k        record;
  r        record;
  v_lo     numeric;
  v_hi     numeric;
  v_try    numeric;
  v_d      numeric := 1;
  v_way    int := 0;      -- 0 the first guess, 1 striding to larger counts, -1 to smaller, 2 halving
begin
  select * into f from public.fleets where id = p_fleet;
  if f.id is null then
    return jsonb_build_object('max_qty', 0, 'est_total', 0, 'bound_by', 'no such fleet');
  end if;
  if p_port is null then
    return jsonb_build_object('max_qty', 0, 'est_total', 0, 'bound_by', 'at sea');
  end if;
  select bulk into v_bulk from public.goods where id = p_good;
  if v_bulk is null then
    return jsonb_build_object('max_qty', 0, 'est_total', 0, 'bound_by', 'no such good');
  end if;

  v_purse := coalesce(p_coin, (select ducats from public.players where id = f.player_id));
  select stock into v_stock from public.port_goods where port_id = p_port and good_id = p_good;
  v_cap  := world.daily_cap_remaining(f.player_id, p_port, p_good);
  v_hold := case when p_room is null then floor(public.fleet_free_hold(p_fleet) / v_bulk) else floor(greatest(p_room, 0)) end;
  if p_ask is not null then
    v_stock := v_hold;   -- out of her light: the stock is not hers to know
  end if;

  v_qty := floor(least(v_hold, coalesce(v_stock, 0), coalesce(v_cap, 0)));
  v_bound := case
               when v_qty = v_hold then 'hold'
               when v_qty = floor(coalesce(v_stock, 0)) then 'stock'
               else 'daily cap'
             end;
  if p_want is not null and floor(p_want) < v_qty then
    v_qty := floor(p_want);
    v_bound := null;
  end if;

  if v_qty > 0 and p_ask is not null then
    if p_ask * v_qty > v_purse then
      v_bound := 'purse';
      v_qty := case when p_ask > 0 then floor(greatest(v_purse, 0) / p_ask) else 0 end;
    end if;
    v_total := p_ask * v_qty;
  elsif v_qty > 0 then
    select * into k from world.quote_terms(p_port, p_good, p_fleet);
    select * into q from world.quote_priced(p_port, p_good, v_qty, 'buy', null, p_fleet, k.q_spread, k.q_nohag, k.q_tax, k.q_bidf);
    if q.units > 0 and q.total <= v_purse then
      v_total := q.total;
    else
      v_bound := 'purse';
      v_lo := 0;         -- a count known within her purse (none yet)
      v_hi := v_qty;     -- a count known too dear
      v_try := least(v_hi - 1, greatest(1, floor(case when q.total > 0 then v_qty * greatest(v_purse, 0) / q.total else 1 end)));
      while v_hi - v_lo > 1 loop
        select * into r from world.quote_priced(p_port, p_good, v_try, 'buy', null, p_fleet, k.q_spread, k.q_nohag, k.q_tax, k.q_bidf);
        if r.units > 0 and r.total <= v_purse then
          v_lo := v_try;
          v_total := r.total;
          if v_way = 1 then v_d := v_d * 2; elsif v_way = 0 then v_way := 1; else v_way := 2; end if;
        else
          v_hi := v_try;
          if v_way = -1 then v_d := v_d * 2; elsif v_way = 0 then v_way := -1; else v_way := 2; end if;
        end if;
        v_try := case v_way when 1 then least(v_hi - 1, v_lo + v_d)
                            when -1 then greatest(v_lo + 1, v_hi - v_d)
                            else floor((v_lo + v_hi) / 2) end;
      end loop;
      v_qty := v_lo;
    end if;
  end if;

  if v_qty <= 0 then
    return jsonb_build_object('max_qty', 0, 'est_total', 0, 'bound_by', v_bound);
  end if;
  return jsonb_build_object('max_qty', v_qty, 'est_total', round(v_total, 2), 'bound_by', v_bound);
end
$body$;

create or replace function public.fleet_buy_capacity(p_fleet uuid, p_good uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0603: THE MOST SHE CAN BUY WHERE SHE LIES, TO THE UNIT: public.buy_fit, the one measure, with her own hold and purse and no wish.
-- (0351's walk tried whole steps of trade_step_tuns from the hold's limit down and a unit at a time only below one step: it answered
-- 10 where 16 were within her purse.) The same answer shape: {max_qty, est_total, bound_by}.
begin
  return public.buy_fit(p_fleet, (select f.port_id from public.fleets f where f.id = p_fleet), p_good, null, null, null, null);
end
$body$;

create function world.plan_buys(p_fleet uuid, p_plan jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0603: WHAT HER PLANNED BUYS WILL REALLY TAKE (the Send tray; asked when her plan changes, never on a timer).
--   p_plan: her plan's steps in order (the first 48 are read). A step is {gain: n} (coin a sale before it brings, as world.sale_totals
--   told it) or a buy {port, good, units, room}: `units` her wish (0: only the most is asked), `room` the units of it her hold takes
--   there by her plan (absent: her free hold now).
--   Answers {on, buys: [{port, good, units, most, bound, fit, why, cost, live}]}, one row a buy, in order. The purse is walked: her coin now,
--   plus each gain, less each buy's cost. most: the most that fits (public.buy_fit), bound: what sets it (hold, stock, daily cap, purse); fit: her
--   wish held to it; why: what held it (hold, stock, daily cap, purse; null when her wish fits); cost: the lot's own price, the quote
--   of `fit` units. live: where she lies or in her light, the quay's own quote and stock; else the price her fleets saw there, flat
--   (public.seen_prices, not older than seen_price_keep_days) and no stock; no price known: most, fit and cost null.
-- Identity is the JWT's; a fleet that is not hers answers no rows. Reads; writes nothing; steps no clock.
declare
  v_me    uuid := public.current_player_id();
  f       public.fleets%rowtype;
  v_now   timestamptz := now();
  v_keep  numeric;
  v_light uuid[];
  v_coin  numeric;
  v_out   jsonb := '[]'::jsonb;
  e       record;
  v_port  uuid;
  v_good  uuid;
  v_units numeric;
  v_room  numeric;
  v_live  boolean;
  v_ask   numeric;
  m       jsonb;
  c       jsonb;
  v_most  numeric;
  v_fit   numeric;
  v_cost  numeric;
  v_n     int := 0;
begin
  select * into f from public.fleets x where x.id = p_fleet;
  if v_me is null or jsonb_typeof(p_plan) is distinct from 'array' or f.id is null or f.player_id is distinct from v_me then
    return jsonb_build_object('on', true, 'buys', '[]'::jsonb);
  end if;
  v_keep  := greatest(0, coalesce(public.wc_num('seen_price_keep_days'), 0));
  v_light := array(select l.port_id from public.price_light(v_me) l);
  select p.ducats into v_coin from public.players p where p.id = v_me;
  for e in select x.v, x.ord from jsonb_array_elements(p_plan) with ordinality x(v, ord) where x.ord <= 48 order by x.ord loop
    if jsonb_typeof(e.v -> 'gain') = 'number' then
      v_coin := v_coin + (e.v ->> 'gain')::numeric;
      continue;
    end if;
    v_n := v_n + 1;
    exit when v_n > 24;
    v_port := null; v_good := null; v_ask := null; v_most := null; v_fit := null; v_cost := null; m := null;
    v_units := case when jsonb_typeof(e.v -> 'units') = 'number' then greatest(floor((e.v ->> 'units')::numeric), 0) else 0 end;
    v_room  := case when jsonb_typeof(e.v -> 'room') = 'number' then (e.v ->> 'room')::numeric end;
    select p.id, g.id into v_port, v_good
      from public.ports p
      join public.goods g on g.code = e.v ->> 'good'
      join public.port_goods pg on pg.port_id = p.id and pg.good_id = g.id
     where p.code = e.v ->> 'port' and p.kind = 'HARBOUR' and public.port_offers(p.id, g.id);
    v_live := v_port is not null and (v_port = any (v_light) or (f.status = 'DOCKED' and f.port_id = v_port));
    if v_port is not null and not v_live then
      select s.ask into v_ask from public.seen_prices s
       where s.player_id = v_me and s.port_id = v_port and s.good_id = v_good
         and s.seen_at >= v_now - make_interval(secs => (v_keep * 86400)::double precision);
    end if;
    if v_port is not null and (v_live or v_ask > 0) then
      m := public.buy_fit(p_fleet, v_port, v_good, null, v_coin, v_room, v_ask);
      v_most := (m ->> 'max_qty')::numeric;
      if v_units > 0 and v_units < v_most then
        c := public.buy_fit(p_fleet, v_port, v_good, v_units, v_coin, v_room, v_ask);
        v_fit  := (c ->> 'max_qty')::numeric;
        v_cost := (c ->> 'est_total')::numeric;
      else
        v_fit  := case when v_units > 0 then v_most else 0 end;
        v_cost := case when v_units > 0 then (m ->> 'est_total')::numeric else 0 end;
      end if;
      v_coin := v_coin - v_cost;
    end if;
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'port', e.v ->> 'port', 'good', e.v ->> 'good', 'units', v_units, 'most', v_most, 'bound', m ->> 'bound_by', 'fit', v_fit,
      'why', case when v_fit < v_units then m ->> 'bound_by' end, 'cost', round(v_cost), 'live', coalesce(v_live, false)));
  end loop;
  return jsonb_build_object('on', true, 'buys', v_out);
end
$body$;

-- grants: the read to authenticated alone; the core server only (the platform grants execute on a new function to service_role too)
do $r$
begin
  execute format('revoke all on function %s from public, anon, service_role', 'world.plan_buys(uuid,jsonb)'::regprocedure);
  execute format('grant execute on function %s to authenticated', 'world.plan_buys(uuid,jsonb)'::regprocedure);
  execute format('revoke all on function %s from public, anon, authenticated, service_role', 'public.buy_fit(uuid,uuid,uuid,numeric,numeric,numeric,numeric)'::regprocedure);
end
$r$;

do $m$
declare
  c_ua     constant uuid := '00000000-0603-4000-8000-0000000000a1';
  v_t0     timestamptz := clock_timestamp();
  x        record;
  fn       record;
  v_def    text;
  v_pre    text;
  v_n      int;
  v_hunks  int := 0;
  v_lived  boolean := false;
  v_note   text := '';
  v_a      uuid;
  v_fa     uuid;
  v_lis    uuid;
  v_gid    uuid;
  v_good   text;
  v_t13    numeric;
  v_t14    numeric;
  v_cap    jsonb;
  v_r      jsonb;
  v_ev     jsonb;
  v_p      jsonb;
  v_bad    boolean;
  v_det    text;
  v_w      public.fleet_weeks%rowtype;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  create temp table hunks_0603 (fn text, ord int, old text, new text, primary key (fn, ord)) on commit drop;
  insert into hunks_0603 values
  -- ── cmd.parse: BUY <good> UPTO <n> ──
  ('cmd.parse(uuid,uuid,text)', 1,
$h$      v_args := v_args || jsonb_build_object('qty_mode', 'HALF');
$h$,
$h$      v_args := v_args || jsonb_build_object('qty_mode', 'HALF');
    elsif v_tok = 'UPTO' and v_verb = 'BUY' then
      -- 0603: a planned buy: that many at most (cmd.do_buy buys what fits and says why fewer)
      i := i + 1;
      v_num := case when i <= n then cmd.parse_number(t[i]) end;
      if v_num is null or v_num <= 0 then
        raise exception 'E_PARSE: BUY ... UPTO needs a quantity' using errcode = 'P0001';
      end if;
      v_args := v_args || jsonb_build_object('qty', v_num, 'fill', 'upto');
$h$),
  -- ── cmd.do_buy: an UPTO buy takes what fits ──
  ('cmd.do_buy(uuid,jsonb)', 1,
$h$  v_conc    numeric;
begin$h$,
$h$  v_conc    numeric;
  v_plan    numeric;   -- 0603: the units an UPTO buy planned (null: an exact buy)
  v_fit     jsonb;
  v_why     text;
begin$h$),
  ('cmd.do_buy(uuid,jsonb)', 2,
$h$  v_qty  := cmd.resolve_qty(p_fleet, g.code, 'buy', p_args);
$h$,
$h$  v_qty  := cmd.resolve_qty(p_fleet, g.code, 'buy', p_args);
  -- 0603: A PLANNED BUY MEANS "UP TO N" (`BUY <good> UPTO <n>`: the Send tray's line, a Repeat's). She buys what her hold, the stock,
  -- the day's allowance and her purse allow (public.buy_fit, the one measure), and the answer and the event say what was planned and
  -- why fewer. When nothing fits the order is done with nothing bought, so the rest of her plan runs.
  if p_args ->> 'fill' = 'upto' then
    v_plan := floor(v_qty);
    v_fit  := public.buy_fit(p_fleet, f.port_id, g.id, v_plan, null, null, null);
    v_qty  := floor((v_fit ->> 'max_qty')::numeric);
    v_why  := case when v_qty < v_plan then v_fit ->> 'bound_by' end;
    if v_qty <= 0 then
      perform public.emit_event(f.player_id, 'NOT_BOUGHT', jsonb_build_object(
        'port', (select pc.code from public.ports pc where pc.id = f.port_id), 'fleet', f.name, 'good', g.name,
        'qty', 0, 'planned', v_plan, 'why', v_why));
      return jsonb_build_object('good', g.code, 'qty', 0, 'total', 0, 'planned', v_plan, 'why', v_why);
    end if;
  end if;
$h$),
  ('cmd.do_buy(uuid,jsonb)', 3,
$h$      'haggle_saved', q.haggle_saved)));$h$,
$h$      'haggle_saved', q.haggle_saved)
      || case when v_plan is null then '{}'::jsonb else jsonb_strip_nulls(jsonb_build_object('planned', v_plan, 'why', v_why)) end));$h$),
  ('cmd.do_buy(uuid,jsonb)', 4,
$h$                            'spread_total', q.spread_total, 'haggle_saved', q.haggle_saved);$h$,
$h$                            'spread_total', q.spread_total, 'haggle_saved', q.haggle_saved)
         || case when v_plan is null then '{}'::jsonb else jsonb_strip_nulls(jsonb_build_object('planned', v_plan, 'why', v_why)) end;$h$),
  -- ── cmd.release_failed: a refused sale does not stop a plan; a stop is written down ──
  ('cmd.release_failed(uuid)', 1,
$h$    return 0;
  end if;
  v_why := case when o.verb = 'SAIL'$h$,
$h$    return 0;
  end if;
  -- 0603: A PLAN'S REFUSED SALE DOES NOT STOP HER ROUTE (nothing to sell, the day's allowance spent, a city that cannot pay: she sails
  -- on with what she carries, and the event says what was not sold and why). A fleet on a standing job keeps the old rule: the job
  -- reads its own refusals.
  if o.verb = 'SELL' and o.plan_id is not null and not exists (select 1 from public.fleet_jobs j where j.fleet_id = o.fleet_id) then
    perform public.emit_event(o.player_id, 'NOT_SOLD', jsonb_build_object(
      'port', (select p.code from public.fleets fl join public.ports p on p.id = fl.port_id where fl.id = o.fleet_id),
      'fleet', (select fl.name from public.fleets fl where fl.id = o.fleet_id),
      'good', (select gd.name from public.goods gd where gd.id::text = o.args ->> 'good'),
      'code', o.error_code, 'sentence', o.error_message));
    return 0;
  end if;
  v_why := case when o.verb = 'SAIL'$h$),
  ('cmd.release_failed(uuid)', 2,
$h$    update public.fleets set version = version + 1 where id = o.fleet_id;
$h$,
$h$    update public.fleets set version = version + 1 where id = o.fleet_id;
    -- 0603: A STOPPED PLAN IS WRITTEN DOWN (her History, the arrival card): which line was refused, why, and how many were cancelled
    if o.plan_id is not null then
      perform public.emit_event(o.player_id, 'PLAN_STOPPED', jsonb_build_object(
        'port', (select p.code from public.fleets fl join public.ports p on p.id = fl.port_id where fl.id = o.fleet_id),
        'fleet', (select fl.name from public.fleets fl where fl.id = o.fleet_id),
        'line', o.raw_text, 'code', o.error_code, 'sentence', o.error_message, 'cancelled', v_n));
    end if;
$h$),
  -- ── world.needs_me: a plan a refusal stopped is a route paused ──
  ('world.needs_me()', 1,
$h$           lo.verb as last_verb, lo.at as last_order_at,
$h$,
$h$           lo.verb as last_verb, lo.at as last_order_at,
           -- 0603: her last order was cancelled by a refusal, or is a refused SAIL, and the refusal ran after a leg of that plan was sailed (or later than it was given)
           coalesce(lf.late and ((lo.status = 'cancelled' and lo.note like 'cancelled: %') or (lo.status = 'failed' and lo.verb = 'SAIL')), false) as plan_stop,
           lf.error_code as stop_code, lf.error_message as stop_sentence,
$h$),
  ('world.needs_me()', 2,
$h$      left join lateral (select o.verb, o.status, coalesce(o.executed_at, o.issued_at) as at
                           from public.orders o where o.fleet_id = f.id order by o.seq desc limit 1) lo on true
$h$,
$h$      left join lateral (select o.verb, o.status, coalesce(o.executed_at, o.issued_at) as at, o.error_message as note
                           from public.orders o where o.fleet_id = f.id order by o.seq desc limit 1) lo on true
      -- 0603: the refusal behind a stopped plan: the newest failed order among her last 20, read only when her last order is failed or cancelled
      left join lateral (select z.error_code, z.error_message,
                                z.executed_at > z.issued_at + interval '2 seconds'
                                or exists (select 1 from public.orders s where s.fleet_id = z.fleet_id and s.plan_id = z.plan_id
                                                                           and s.verb = 'SAIL' and s.status = 'done' and s.seq < z.seq) as late
                           from (select o.* from public.orders o where o.fleet_id = f.id and lo.status in ('failed', 'cancelled') order by o.seq desc limit 20) z
                          where z.status = 'failed' order by z.seq desc limit 1) lf on true
$h$),
  ('world.needs_me()', 3,
$h$                when not fw.has_job and not fw.routed and fw.state = 'port' and fw.status = 'DOCKED' and fw.hulled and not fw.queued then
$h$,
$h$                when fw.plan_stop and not fw.has_job and not fw.routed and fw.state = 'port' and fw.hulled and not fw.queued then 'route'   -- 0603
                when not fw.has_job and not fw.routed and fw.state = 'port' and fw.status = 'DOCKED' and fw.hulled and not fw.queued then
$h$),
  ('world.needs_me()', 4,
$h$                                  when 'route' then fk.route_paused end,$h$,
$h$                                  when 'route' then coalesce(fk.route_paused, fk.stop_code) end,$h$),
  ('world.needs_me()', 5,
$h$             'sentence', case when fk.kind in ('stopped', 'waiting', 'stale') then fk.last->>'sentence' end,$h$,
$h$             'sentence', case when fk.kind in ('stopped', 'waiting', 'stale') then fk.last->>'sentence'
                              when fk.kind = 'route' and fk.route_paused is null then fk.stop_sentence end,$h$),
  -- ── cmd.plan_week: the week's plans add up ──
  ('cmd.plan_week(uuid,jsonb,bigint)', 1,
$h$  v_at     timestamptz := now();
begin$h$,
$h$  v_at     timestamptz := now();
  k0       public.fleet_weeks%rowtype;   -- 0603: the week's row as the plan before this one left it
  v_press  timestamptz;                  -- 0603: the press that sent this plan's orders
  v_was    timestamptz;                  -- 0603: the press that sent the plan before it
  v_off    numeric := 0;                 -- 0603: what the plan before it is short of its Planned, when it was cut short
begin$h$),
  ('cmd.plan_week(uuid,jsonb,bigint)', 2,
$h$  insert into public.fleet_weeks as k (week_start, player_id, fleet_id, stops, planned, planned_at)
  values (v_week, v_player, p_fleet, v_stops, p_planned, v_at)
  on conflict (week_start, player_id, fleet_id)
  do update set stops = excluded.stops, planned = excluded.planned, planned_at = excluded.planned_at;$h$,
$h$  -- 0603: THE WEEK'S PLANS ADD UP (planned_week, plans): HQ's Planned stands beside the week's Earned, so it is the week's too. The
  -- last plan (stops, planned, planned_at) stands as before.
  -- A PLAN CUT SHORT COUNTS FOR WHAT IT EARNED: a line of the plan before this one was cancelled or refused, so its Planned in the sum
  -- becomes her fleet's profit from the press that sent it to the press that sent this one (public.week_profit, the one profit). Its
  -- cargo is aboard, and this plan counts the sale of it. The press of a plan: the newest order given in the two minutes before the
  -- plan was kept (the tray keeps it as soon as her orders are taken); a Repeat's orders come later, so there the plan's own instant.
  select * into k0 from public.fleet_weeks w where w.week_start = v_week and w.player_id = v_player and w.fleet_id = p_fleet;
  if k0.planned_at is not null then
    v_press := coalesce((select max(o.issued_at) from public.orders o
                          where o.fleet_id = p_fleet and o.issued_at <= v_at and o.issued_at > v_at - interval '2 minutes'), v_at);
    v_was   := coalesce((select max(o.issued_at) from public.orders o
                          where o.fleet_id = p_fleet and o.issued_at <= k0.planned_at and o.issued_at > k0.planned_at - interval '2 minutes'), k0.planned_at);
    if exists (select 1 from public.orders o where o.fleet_id = p_fleet and o.plan_id is not null and o.status in ('cancelled', 'failed')
                                               and o.issued_at >= v_was and o.issued_at < v_press) then
      v_off := k0.planned - coalesce((select e.n from public.week_profit(v_player, v_was, v_press) e where e.fleet_id = p_fleet), 0);
    end if;
  end if;
  insert into public.fleet_weeks as k (week_start, player_id, fleet_id, stops, planned, planned_at, planned_week, plans)
  values (v_week, v_player, p_fleet, v_stops, p_planned, v_at, p_planned, 1)
  on conflict (week_start, player_id, fleet_id)
  do update set stops = excluded.stops, planned = excluded.planned, planned_at = excluded.planned_at,
                planned_week = coalesce(k.planned_week, case when k.planned_at is not null then k.planned end, 0) - v_off + excluded.planned,
                plans = coalesce(k.plans, case when k.planned_at is not null then 1 end, 0) + 1;$h$),
  -- ── world.week_prices: a plan carries the week's sum ──
  ('world.week_prices()', 1,
$h$'planned', k.planned, 'at', k.planned_at))
                                                 from public.fleet_weeks k$h$,
$h$'planned', k.planned, 'at', k.planned_at, 'week', coalesce(k.planned_week, k.planned), 'n', coalesce(k.plans, 1)))
                                                 from public.fleet_weeks k$h$),
  ('world.week_prices()', 2,
$h$'planned', k.planned, 'at', k.planned_at))
                                                      from public.fleet_weeks k$h$,
$h$'planned', k.planned, 'at', k.planned_at, 'week', coalesce(k.planned_week, k.planned), 'n', coalesce(k.plans, 1)))
                                                      from public.fleet_weeks k$h$),
  -- ── world.sale_totals: a sale is counted for what the day's allowance takes ──
  ('world.sale_totals(uuid,jsonb)', 1,
$h$  v_n     numeric;
begin$h$,
$h$  v_n     numeric;
  v_take  numeric;   -- 0603: the units of a sale the day's allowance takes
begin$h$),
  ('world.sale_totals(uuid,jsonb)', 2,
$h$    if v_port is not null and v_units > 0 and v_u0 + v_units <= c_most then
      v_live := v_port = any (v_light);
$h$,
$h$    -- 0603: THE DAY'S LIMIT ON WHAT SHE SELLS (cmd.do_sell's own cut of an ALL: world.daily_cap_remaining, less what this plan has
    -- already sold of the good there): the sale is counted for the units it takes (`takes`); none taken, it pays nothing
    v_take := v_units;
    if v_port is not null and v_units > 0 then
      v_take := least(v_units, greatest(floor(coalesce(world.daily_cap_remaining(v_me, v_port, v_good), v_units)) - v_u0, 0));
    end if;
    if v_port is not null and v_units > 0 and v_take <= 0 then
      v_live := v_port = any (v_light);
      v_all  := v_t0;
    elsif v_port is not null and v_units > 0 and v_u0 + v_units <= c_most then
      v_live := v_port = any (v_light);
$h$),
  ('world.sale_totals(uuid,jsonb)', 3,
$h$          from public.quote_span(v_port, v_good, v_u0 + v_units,$h$,
$h$          from public.quote_span(v_port, v_good, v_u0 + v_take,$h$),
  ('world.sale_totals(uuid,jsonb)', 4,
$h$          v_left := v_u0 + v_units;$h$,
$h$          v_left := v_u0 + v_take;$h$),
  ('world.sale_totals(uuid,jsonb)', 5,
$h$jsonb_build_object('u', v_u0 + v_units, 't', v_all)$h$,
$h$jsonb_build_object('u', v_u0 + v_take, 't', v_all)$h$),
  ('world.sale_totals(uuid,jsonb)', 6,
$h$'total', case when v_all is not null then v_all - v_t0 end, 'live', v_live));$h$,
$h$'total', case when v_all is not null then v_all - v_t0 end, 'live', v_live)
                                        || case when v_take < v_units then jsonb_build_object('takes', v_take) else '{}'::jsonb end);$h$),
  -- ── public.plan_nets: the share of the lot the day's allowance takes ──
  ('public.plan_nets(uuid,uuid,jsonb,jsonb)', 1,
$h$      v_profit := round((e.s ->> 'total')::numeric - (e.a ->> 'cost')::numeric)::bigint;$h$,
$h$      -- 0603: a sale the day's allowance cuts (`takes` of `units`) sells that share of the lot, at that share of its cost
      v_profit := round((e.s ->> 'total')::numeric - (e.a ->> 'cost')::numeric
                        * case when jsonb_typeof(e.s -> 'takes') = 'number' and (e.s ->> 'units')::numeric > 0
                               then (e.s ->> 'takes')::numeric / (e.s ->> 'units')::numeric else 1 end)::bigint;$h$),
  -- ── public.fleet_job_buy_line: a Repeat buys up to its units ──
  ('public.fleet_job_buy_line(uuid,text,jsonb,text)', 1,
$h$  if v_max <= v_plan then
    return v_line;   -- ALL: what she can take, which is no more than she planned
  end if;
  return regexp_replace(v_line, '^BUY (\S+) ALL', 'BUY \1 ' || trim_scale(v_plan));$h$,
$h$  -- 0603: FEWER FIT THAN SHE PLANNED: THE SAME RULE AS A PLAN'S BUY, up to her units (cmd.do_buy's UPTO buys what fits, and its
  -- event says what was planned and why fewer). When not one fits the line stays as it was and is refused as before: a job must not
  -- sail empty. Exactly her units fit: the line as it was (ALL buys them).
  if v_max >= 1 and v_max < v_plan then
    return regexp_replace(v_line, '^BUY (\S+) ALL', 'BUY \1 UPTO ' || trim_scale(v_plan));
  end if;
  if v_max <= v_plan then
    return v_line;
  end if;
  return regexp_replace(v_line, '^BUY (\S+) ALL', 'BUY \1 ' || trim_scale(v_plan));$h$),
  -- ── public.run_need: the guard on a run's purse reads an UPTO line ──
  ('public.run_need(uuid,uuid,uuid,jsonb)', 1,
$h$  v_all    boolean := false;
$h$,
$h$  v_all    boolean := false;
  v_most   numeric;        -- 0603: the units an UPTO line names (null: ALL, or a count)
$h$),
  ('public.run_need(uuid,uuid,uuid,jsonb)', 2,
$h$      v_all := v_w[3] = 'ALL';
$h$,
$h$      -- 0603: `BUY good UPTO n` (public.fleet_job_buy_line): what she can take, n at most
      v_all := v_w[3] in ('ALL', 'UPTO');
      v_most := case when v_w[3] = 'UPTO' then v_w[4]::numeric end;
$h$),
  ('public.run_need(uuid,uuid,uuid,jsonb)', 3,
$h$      v_out := public.fleet_buy_capacity(p_fleet, v_gid);
$h$,
$h$      v_out := case when v_most is null then public.fleet_buy_capacity(p_fleet, v_gid)
                    else public.buy_fit(p_fleet, p_from, v_gid, v_most, null, null, null) end;
$h$),
  -- ── the client's doors: the plan's buys ──
  ('public.client_rpc_entry_points()', 1,
$h$      ('world',       'sale_totals',         'uuid, jsonb'),
$h$,
$h$      ('world',       'sale_totals',         'uuid, jsonb'),
      -- 0603: what her planned buys will really take (the Send tray; a read)
      ('world',       'plan_buys',           'uuid, jsonb'),
$h$);

  for fn in select distinct h.fn from hunks_0603 h order by h.fn loop
    v_def := replace(pg_get_functiondef(fn.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0603 h where h.fn = fn.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0603 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', x.ord, fn.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
      v_hunks := v_hunks + 1;
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(fn.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0603 h where h.fn = fn.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0603 self-assert FAIL: hunk % of % is not in the new body once', x.ord, fn.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0603 self-assert FAIL: % does not reverse to its pre-image', fn.fn;
    end if;
  end loop;

  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid not in (select y.fn::regprocedure from fns_0603 y)
         and p.oid not in ('public.buy_fit(uuid,uuid,uuid,numeric,numeric,numeric,numeric)'::regprocedure, 'world.plan_buys(uuid,jsonb)'::regprocedure))
       is distinct from (select pre.fns from pre_0603 pre) then
    raise exception '0603 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text, ',' order by q.oid::regprocedure::text))
        from pg_proc q where q.oid in (select y.fn::regprocedure from fns_0603 y)) is distinct from (select pre.meta from pre_0603 pre)
     or (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c)
          is distinct from (select pre.cfg from pre_0603 pre) then
    raise exception '0603 self-assert FAIL: the grants, volatility, definer, search path or owner of a changed body moved, or a knob did';
  end if;
  if has_function_privilege('authenticated', 'public.buy_fit(uuid,uuid,uuid,numeric,numeric,numeric,numeric)', 'execute')
     or has_function_privilege('anon', 'public.buy_fit(uuid,uuid,uuid,numeric,numeric,numeric,numeric)', 'execute')
     or has_function_privilege('service_role', 'public.buy_fit(uuid,uuid,uuid,numeric,numeric,numeric,numeric)', 'execute')
     or not has_function_privilege('authenticated', 'world.plan_buys(uuid,jsonb)', 'execute')
     or has_function_privilege('anon', 'world.plan_buys(uuid,jsonb)', 'execute')
     or (select count(*) from pg_proc p where p.oid in ('public.buy_fit(uuid,uuid,uuid,numeric,numeric,numeric,numeric)'::regprocedure, 'world.plan_buys(uuid,jsonb)'::regprocedure) and p.provolatile = 's') <> 2
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0603 self-assert FAIL: the core is reachable by a client, the read is not authenticated''s alone, one of them is not STABLE, or a client may write';
  end if;

  -- ── THE PROBE, rolled back. It stands on nothing the live world decides: the day's allowance out of the way, the squares and every
  --    price-mover dark, the quay's stock and the purse set here, the counts taken from the quay's own quote ──
  begin
    update public.world_config set value = 'false'::jsonb
     where key in ('map_squares_on', 'city_wants', 'world_events_enabled', 'premium_goods_enabled', 'bargain_total_enabled', 'pirates_bite');
    update public.world_config set value = to_jsonb(1000) where key = 'daily_cap_fraction';
    select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    insert into public.port_treasury (port_id) values (v_lis) on conflict (port_id) do nothing;
    update public.port_treasury set ducats = 50000000 where port_id = v_lis;
    select g.code, g.id into v_good, v_gid from public.goods g
     where g.bulk > 0 and g.bulk <= 1 and public.port_offers(v_lis, g.id)
       and exists (select 1 from public.port_goods pg where pg.port_id = v_lis and pg.good_id = g.id and pg.stock_target >= 200)
     order by g.code limit 1;
    if v_gid is null then
      raise exception '0603 self-assert FAIL: Lisbon sells no good of a tun or less a unit';
    end if;
    update public.port_goods set stock = 500 where port_id = v_lis and good_id = v_gid;
    v_a := public.new_house(c_ua, 'Casa da Rota 0603', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.id limit 1;
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
    update public.ships set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fa;
    perform cmd.assume_identity(c_ua);
    if floor(public.fleet_free_hold(v_fa) / (select g.bulk from public.goods g where g.id = v_gid)) < 30 then
      raise exception '0603 self-assert FAIL: her first fleet holds under 30 units of %', v_good;
    end if;
    -- A PURSE THAT PAYS FOR 13 AND NOT FOR 14 (the quay's own quote): the walk before answered 10
    select q.total into v_t13 from world.quote(v_lis, v_gid, 13, 'buy', null, v_fa) q;
    select q.total into v_t14 from world.quote(v_lis, v_gid, 14, 'buy', null, v_fa) q;
    if v_t13 is null or v_t14 is null or ceil(v_t13) >= v_t14 then
      raise exception '0603 self-assert FAIL: 13 and 14 % cost % and %: no purse between them', v_good, v_t13, v_t14;
    end if;
    update public.players set ducats = ceil(v_t13) where id = v_a;
    v_cap := public.fleet_buy_capacity(v_fa, v_gid);
    if (v_cap ->> 'max_qty')::numeric is distinct from 13 or v_cap ->> 'bound_by' is distinct from 'purse' or (v_cap ->> 'est_total')::numeric is distinct from round(v_t13, 2) then
      raise exception '0603 self-assert FAIL: a purse of % (13 cost %, 14 cost %) buys %', ceil(v_t13), v_t13, v_t14, v_cap;
    end if;
    -- THE LINE, PARSED
    v_p := cmd.parse(v_a, v_fa, format('BUY %s UPTO 25', v_good));
    if v_p -> 'args' ->> 'fill' is distinct from 'upto' or (v_p -> 'args' ->> 'qty')::numeric is distinct from 25
       or cmd.parse(v_a, v_fa, format('BUY %s 25', v_good)) -> 'args' ? 'fill' then
      raise exception '0603 self-assert FAIL: BUY ... UPTO 25 is not parsed as up to 25, or an exact buy is: %', v_p;
    end if;
    -- AN EXACT BUY OF TOO MANY IS REFUSED, AS BEFORE
    v_bad := false;
    begin
      perform cmd.do_buy(v_fa, jsonb_build_object('good', v_gid, 'qty', 25));
    exception when others then
      get stacked diagnostics v_det = pg_exception_detail;
      v_note := sqlerrm;
      v_bad := cmd.refusal_caught(sqlerrm, v_det) ->> 'code' = 'E_INSUFFICIENT_FUNDS';
    end;
    if not v_bad then
      raise exception '0603 self-assert FAIL: an exact buy of 25 on a purse for 13 was not refused for want of coin: %', v_note;
    end if;
    -- AN UPTO BUY TAKES WHAT FITS AND SAYS WHY
    v_r := cmd.do_buy(v_fa, v_p -> 'args');
    select e.payload into v_ev from public.events e where e.player_id = v_a and e.kind = 'BOUGHT' order by e.created_at desc limit 1;
    if (v_r ->> 'qty')::numeric is distinct from 13 or (v_r ->> 'planned')::numeric is distinct from 25 or v_r ->> 'why' is distinct from 'purse'
       or (v_ev ->> 'qty')::numeric is distinct from 13 or (v_ev ->> 'planned')::numeric is distinct from 25 or v_ev ->> 'why' is distinct from 'purse'
       or public.fleet_cargo_qty(v_fa, v_good) is distinct from 13::numeric then
      raise exception '0603 self-assert FAIL: an UPTO buy of 25 on a purse for 13 answered % (event %)', v_r, v_ev;
    end if;
    -- NOTHING FITS: DONE WITH NOTHING BOUGHT, AND SAID
    update public.players set ducats = 0 where id = v_a;
    v_r := cmd.do_buy(v_fa, v_p -> 'args');
    select e.payload into v_ev from public.events e where e.player_id = v_a and e.kind = 'NOT_BOUGHT' order by e.created_at desc limit 1;
    if (v_r ->> 'qty')::numeric is distinct from 0 or v_r ->> 'why' is distinct from 'purse' or (v_ev ->> 'planned')::numeric is distinct from 25
       or public.fleet_cargo_qty(v_fa, v_good) is distinct from 13::numeric then
      raise exception '0603 self-assert FAIL: an UPTO buy on an empty purse answered % (event %)', v_r, v_ev;
    end if;
    -- THE WEEK'S PLANS ADD UP, AND THE LAST ONE STANDS
    perform cmd.plan_week(v_fa, '["LIS"]'::jsonb, 400);
    perform cmd.plan_week(v_fa, '["LIS"]'::jsonb, -150);
    select * into v_w from public.fleet_weeks k where k.fleet_id = v_fa and k.week_start = public.week_start(now());
    if v_w.planned is distinct from -150 or v_w.planned_week is distinct from 250 or v_w.plans is distinct from 2
       or (world.week_prices() -> 'plans' -> v_fa::text ->> 'week')::numeric is distinct from 250 then
      raise exception '0603 self-assert FAIL: two plans of 400 and -150 are kept as last %, week %, plans %', v_w.planned, v_w.planned_week, v_w.plans;
    end if;
    v_note := format('a purse of %s buys 13 %s (14 cost %s); BUY UPTO 25 bought 13 and said purse; on an empty purse it was done with none; two plans add to 250',
                     ceil(v_t13), v_good, v_t14);
    raise exception using errcode = 'ZX603', message = 'PROBE_ROLLBACK_0603';
  exception when sqlstate 'ZX603' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0603 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name like '% 0603' or p.auth_uid = c_ua) then
    raise exception '0603 self-assert FAIL: the probe left something behind';
  end if;

  perform public.news_update('0603', 'A planned route sails on when a buy comes up short, and says what it bought.', 'A planned route sails on when a buy comes up short, and says what it bought.');

  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0603 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0603 self-assert ok: A ROUTE GOES ON. % hunks once and reversing in 11 bodies; no other function or knob moved; the core server only. Probe (rolled back): %. % ms.',
    v_hunks, v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
