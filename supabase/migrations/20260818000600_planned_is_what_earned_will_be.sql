-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (a figure is told right: nothing new to press)
-- 0600 - PLANNED IS WHAT EARNED WILL BE  (two functions new, three hunks; no switch, no knob, no table, no cron job, no column, no write)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE LEAD, 2026-12-27, from the storm's own measure (docs/dev-log/2026-12-27-storm-ahead.md, "Planned against Earned"): "Planned never
--   agrees with Earned, because Planned leaves out the sale's tax, wages and dock fee. Every trip therefore reads as having fallen
--   short of its plan. Make Planned the figure Earned will be, when nothing unforeseen happens."
-- WHAT WAS THERE: Send's Planned (src/domain/route/weekPlan.ts planFigures) added up, sale by sale, what the sale pays (the server's:
--   world.sale_totals, 0589) less what the lot cost. Earned (0583, 0594: public.week_profit) is the sum of her sales' trip_net (0474):
--   profit - tax - wages - dock fee (0597: - sea; 0598: + a job's bonus). So Planned stood above Earned on every trip that paid a
--   tax, a wage or a fee. Every other figure that promises a TRIP's profit before the press was already the sale's own: Trade's bill
--   and its "sells at" rows (world.board_sell: profit after tax, wages and the dock fee) and the Sell face (cmd.preview's trip_net).
--   The lot column of Prices, Sell at another city and a ship job's Pays say what a SALE pays (coin in, not profit) and stay so.
-- WHAT THIS DOES:
--   public.trip_net_of(profit, tax, wages, dock, sea, bonus)   THE ONE DEFINITION of what a trip left (IMMUTABLE): profit - tax - wages
--     - dock fee - sea + bonus; null when the profit is not known. cmd.do_sell's two lines that wrote it out (0597's, and 0598's
--     "+ bonus") call it (two hunks), so the sale and the plan cannot hold two formulas.
--   public.plan_nets(fleet, player, asks, sales)   WHAT EACH PLANNED SALE WILL LEAVE, by the sale's own rules, walked in the plan's
--     order as cmd.do_sell and public.pay_wages will walk them:
--       profit  the sale's total (world.sale_totals' own figure) less the lot's cost (the plan's: `cost`)
--       tax     public.profit_tax(harbour, profit, company): the function the sale charges by
--       wages   what her crew is owed by then: public.fleet_wages.owed now, plus public.fleet_wage a sea-day for the sea-days of the
--               legs sailed (`legs`: each leg's days as the server quoted them; a leg is greatest(1, ceil(days)) sea-days, voyage.total_days'
--               own rule; held to wages_owed_cap_days as public.owe_wages holds it), less what earlier sales of the plan paid; paid
--               by public.wages_from_profit out of the profit after tax and no more than the visit's net (public.wages_due's line)
--       dock    public.port_fee(harbour, company, her cargo at cost as she arrives: `hold`), taken by her first sale of that call;
--               where she lies now, the fee already charged for this call and not yet told (fleets.call_fee)
--       net     public.trip_net_of(profit, tax, wages, dock)
--     NOT IN IT, by the lead's word: a storm ("a storm is not planned: it stays its own line"), so neither coin a storm took that a
--     sale has yet to tell (public.sea_dues.told) nor coin owed; and no bonus (a job is delivered by its own press, not by a plan).
--   world.sale_totals (ONE hunk, its last line): each answered sale gains `net` when it was asked with `cost`, `stop`, `hold` and
--     `legs` (the Send tray hands them once every leg to that stop is judged); else `net` is null and the tray adds the sale less its
--     cost, as before. No new read: the same one, asked when her plan changes, never on a timer.
-- HOW CLOSE THE WAGES COME: a sea-day is owed whole, and a leg the server quotes as 0.4 days settles as one; a calm or a gale adds
--   hours and can add a day (unforeseen). On the six trips measured on a served build (dev-log) Planned was Earned to the coin on
--   every trip with no storm and no moved price.
-- NOT CHANGED: any coin that moves; the sale's event and its keys; world.sale_totals' `total` and `live`; Earned; the week's race;
--   cmd.plan_week (it keeps the figure the tray hands it: now the net one).
-- LOAD: none at rest. A plan asked with its figures: per sale one tax-rate read and, per stop, one fee-terms read (the reads the Buy
--   & sell sheet already makes), one fleet row and one fleet_wages row a call. Never on the beat; no timer.
-- ROWS: none. budget: none (no table, no job, no cron, no index, no fillfactor or autovacuum setting). retention: none.
-- LOCKS: CREATE FUNCTION x2, CREATE OR REPLACE x2 by hunks (cmd.do_sell, world.sale_totals; lock_timeout 5 s). TIME: a second or two.
-- THE CLIENT may go live before or after: an older client asks without the four figures and is answered as before.
-- ROLLBACK (forward): a migration reversing the three hunks and dropping the two functions. Nothing stores a figure of theirs.
-- SELF-ASSERT: the hunks once and reversing; no other function or knob moved; grants, volatility and owner of the hunked bodies
--   unmoved; the two cores server only; the definition as written. THE PROBE (rolled back; hazard_p_max 0; its own company): a cargo
--   at a known cost, the plan's net asked for its sale at the next harbour, then the trip is sailed and sold through the game's own
--   doors: the SOLD event's trip_net is the plan's net to the coin, with a tax, a wage and a dock fee all above nought; and a sale
--   asked without its figures has no net.
-- VERSION: 0600 (0596 to 0599 are in this branch's base; this file leans on 0597's and 0598's lines of cmd.do_sell).
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

do $g$
begin
  if to_regprocedure('public.trip_net_of(numeric,numeric,numeric,numeric,numeric,numeric)') is not null then
    raise exception '0600 refuses: it has been applied once';
  end if;
  if to_regprocedure('world.sale_totals(uuid,jsonb)') is null or to_regprocedure('cmd.do_sell(uuid,jsonb)') is null
     or to_regprocedure('public.wages_from_profit(numeric,numeric)') is null or to_regprocedure('public.fleet_wage(uuid,boolean,integer)') is null
     or to_regprocedure('public.port_fee(uuid,uuid,numeric)') is null or to_regprocedure('public.profit_tax(uuid,numeric,uuid)') is null
     or to_regclass('public.fleet_wages') is null or to_regclass('public.sea_dues') is null then
    raise exception '0600 refuses: 0597, 0589, 0474, 0237 or 0128 is not in this world';
  end if;
  create temp table pre_0600 on commit drop as
    select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) as fns,
           (select md5(string_agg(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text, ',' order by q.oid::regprocedure::text))
              from pg_proc q where q.oid in ('cmd.do_sell(uuid,jsonb)'::regprocedure, 'world.sale_totals(uuid,jsonb)'::regprocedure)) as meta,
           (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) as cfg
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
       and p.oid not in ('cmd.do_sell(uuid,jsonb)'::regprocedure, 'world.sale_totals(uuid,jsonb)'::regprocedure);
end
$g$;

create function public.trip_net_of(p_profit numeric, p_tax numeric, p_wages numeric, p_dock numeric, p_sea numeric, p_bonus numeric)
returns bigint
language sql
immutable
set search_path = public, pg_temp
as $body$
  -- 0600: THE ONE DEFINITION OF WHAT A TRIP LEFT (0474's trip_net; 0597: less what the sea cost; 0598: and a job's bonus): the sale's
  -- profit less its tax, the wages it pays and the dock fee of the call, less the sea's coin, plus the bonus. Null when the profit is
  -- not known (a sale with no cost on record has no trip figure). cmd.do_sell writes it by this, and a plan is told it by this.
  select (p_profit - coalesce(p_tax, 0) - coalesce(p_wages, 0) - coalesce(p_dock, 0) - coalesce(p_sea, 0) + coalesce(p_bonus, 0))::bigint
$body$;

create function public.plan_nets(p_fleet uuid, p_player uuid, p_asks jsonb, p_sales jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0600: WHAT EACH PLANNED SALE WILL LEAVE (world.sale_totals' `net`). p_sales: the answered sales, in order ({port, good, units, total,
-- live}); p_asks: the asked ones, the same order, each with what only the plan knows: `cost` (what the lot cost her), `stop` (the plan's
-- stop it is sold at), `hold` (her cargo at cost as she arrives there) and `legs` (the sea-days of every leg sailed from the plan's
-- start to that stop). A sale with a total and all four gains `net`; any other, `net` null. Walked in order, as the sales will run:
-- the wages owed grow with the sea-days sailed and shrink by what each sale pays; a call's dock fee is taken by its first sale.
-- Every figure is an authority's: public.profit_tax, public.fleet_wage, public.wages_from_profit, public.port_fee, and the one
-- definition public.trip_net_of. A storm is not in it. Reads; writes nothing.
declare
  f        public.fleets%rowtype;
  w        public.fleet_wages%rowtype;
  v_wage   numeric;
  v_cap    numeric;
  v_owed   numeric;
  v_vnet   numeric;
  v_vpaid  numeric;
  v_stop   int;
  v_days0  numeric := 0;
  v_days   numeric;
  v_out    jsonb := '[]'::jsonb;
  e        record;
  v_port   uuid;
  v_profit bigint;
  v_tax    bigint;
  v_due    bigint;
  v_dock   bigint;
  v_net    bigint;
begin
  select * into f from public.fleets x where x.id = p_fleet;
  select * into w from public.fleet_wages x where x.fleet_id = p_fleet;
  v_owed  := coalesce(w.owed, 0);
  v_vnet  := coalesce(w.visit_net, 0);
  v_vpaid := coalesce(w.visit_paid, 0);
  v_wage  := coalesce(public.fleet_wage(p_fleet, false), 0);
  v_cap   := coalesce(public.wc_int('wages_owed_cap_days'), 0) * v_wage;
  for e in select x.v as s, p_asks -> (x.ord - 1)::int as a from jsonb_array_elements(p_sales) with ordinality x(v, ord) order by x.ord loop
    v_net := null;
    if jsonb_typeof(e.s -> 'total') = 'number' and jsonb_typeof(e.a -> 'cost') = 'number' and jsonb_typeof(e.a -> 'stop') = 'number'
       and jsonb_typeof(e.a -> 'hold') = 'number' and jsonb_typeof(e.a -> 'legs') = 'array' then
      select p.id into v_port from public.ports p where p.code = e.s ->> 'port' and p.kind = 'HARBOUR';
      v_dock := 0;
      if v_stop is distinct from (e.a ->> 'stop')::int then
        -- A NEW CALL. The sea-days sailed to it: a leg is owed whole days, at least one (voyage.total_days' rule)
        v_stop := (e.a ->> 'stop')::int;
        select coalesce(sum(greatest(1, ceil(d.x::numeric))), 0) into v_days
          from jsonb_array_elements_text(e.a -> 'legs') d(x) where d.x ~ '^[0-9]+(\.[0-9]+)?$';
        if v_days > v_days0 then
          -- she sailed here: the days' wages are owed (public.owe_wages: held to the cap, and the visit starts afresh), and the
          -- harbour charges its fee on the cargo she brings. The arrival FORGIVES what stands above the cap, wages she owed before she
          -- sailed too (least(owed + the day's, cap), a sea-day at a time): so does the plan
          if v_wage > 0 then
            v_owed := least(v_owed + v_wage * (v_days - v_days0), v_cap);
          end if;
          v_vnet  := 0;
          v_vpaid := 0;
          v_days0 := v_days;
          v_dock  := public.port_fee(v_port, p_player, (e.a ->> 'hold')::numeric);
        elsif f.port_id = v_port then
          -- where she lies: the fee of this call, when no sale of hers has told it yet
          v_dock := coalesce(f.call_fee, 0);
        end if;
      end if;
      v_profit := round((e.s ->> 'total')::numeric - (e.a ->> 'cost')::numeric)::bigint;
      v_tax    := public.profit_tax(v_port, v_profit, p_player);
      -- public.wages_due's own line, on the wages she will owe by then
      v_due    := floor(public.wages_from_profit(v_owed, least(v_profit - v_tax, v_vnet + (v_profit - v_tax) - v_vpaid)))::bigint;
      v_owed   := v_owed - v_due;
      v_vnet   := v_vnet + (v_profit - v_tax);
      v_vpaid  := v_vpaid + v_due;
      v_net    := public.trip_net_of(v_profit, v_tax, v_due, v_dock, null, null);
    end if;
    v_out := v_out || jsonb_build_array(e.s || jsonb_build_object('net', v_net));
  end loop;
  return v_out;
end
$body$;

do $gr$
declare
  q text;
begin
  foreach q in array array['public.trip_net_of(numeric,numeric,numeric,numeric,numeric,numeric)', 'public.plan_nets(uuid,uuid,jsonb,jsonb)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', q::regprocedure);
  end loop;
end
$gr$;

do $m$
declare
  c_new    constant text[] := array['public.trip_net_of(numeric,numeric,numeric,numeric,numeric,numeric)', 'public.plan_nets(uuid,uuid,jsonb,jsonb)'];
  c_hunked constant text[] := array['cmd.do_sell(uuid,jsonb)', 'world.sale_totals(uuid,jsonb)'];
  c_ua     constant uuid := '00000000-0600-4000-8000-0000000000a1';
  v_t0     timestamptz := clock_timestamp();
  v_h      record;
  x        record;
  v_def    text;
  v_pre    text;
  v_n      int;
  v_lived  boolean := false;
  v_note   text := '';
  v_day    timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_a      uuid;
  v_fa     uuid;
  v_lis    uuid;
  v_to     uuid;
  v_tocode text;
  v_good   text;
  v_gid    uuid;
  v_vy     uuid;
  v_eta    timestamptz;
  v_days   numeric;
  v_total  numeric;
  v_unit   numeric;
  v_plan   jsonb;
  v_r      jsonb;
  v_ev     jsonb;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  create temp table hunks_0600 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0600 values
  ('cmd.do_sell(uuid,jsonb)', 1,
$h$  v_trip := v_profit - v_tax - v_due - coalesce(v_call, 0) - coalesce(v_sea, 0);   -- 0490: profit - tax - wages - dock fee (0474's trip_net, moved here); 0597: less the sea's
$h$,
$h$  v_trip := public.trip_net_of(v_profit, v_tax, v_due, v_call, v_sea, null);   -- 0600: THE ONE DEFINITION (0490: profit - tax - wages - dock fee; 0597: less the sea's)
$h$),
  ('cmd.do_sell(uuid,jsonb)', 2,
$h$    v_trip := v_trip + v_bonus;
$h$,
$h$    v_trip := public.trip_net_of(v_profit, v_tax, v_due, v_call, v_sea, v_bonus);   -- 0600: the one definition, with the job's bonus
$h$),
  ('world.sale_totals(uuid,jsonb)', 1,
$h$  return jsonb_build_object('on', true, 'sales', v_out);
$h$,
$h$  -- 0600: PLANNED IS WHAT EARNED WILL BE: each sale asked with its plan's figures (cost, stop, hold, legs) also says what it will
  -- leave (`net`: the sale's own trip_net, public.plan_nets); a sale asked without them answers `net` null, as an older tray expects
  return jsonb_build_object('on', true, 'sales', public.plan_nets(p_fleet, v_me, p_sales, v_out));
$h$);

  for v_h in select h.fn from hunks_0600 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0600 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0600 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0600 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0600 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0600 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) is distinct from (select pre.fns from pre_0600 pre) then
    raise exception '0600 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text, ',' order by q.oid::regprocedure::text))
        from pg_proc q where q.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q))))
     is distinct from (select pre.meta from pre_0600 pre)
     or (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c)
        is distinct from (select pre.cfg from pre_0600 pre) then
    raise exception '0600 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved, or a knob did';
  end if;
  if exists (select 1 from unnest(c_new) u(q)
              where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                 or has_function_privilege('service_role', u.q::regprocedure, 'execute'))
     or (select p.provolatile from pg_proc p where p.oid = c_new[1]::regprocedure) <> 'i'
     or (select p.provolatile from pg_proc p where p.oid = c_new[2]::regprocedure) <> 's'
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0600 self-assert FAIL: a core is reachable by a client or service_role, or its volatility is not as written';
  end if;
  -- the definition as written
  if public.trip_net_of(1000, 100, 8, 20, null, null) <> 872 or public.trip_net_of(1000, 100, 8, 20, 300, 50) <> 622
     or public.trip_net_of(null, 0, 0, 0, 0, 0) is not null or public.trip_net_of(-500, 0, 0, 12, null, null) <> -512 then
    raise exception '0600 self-assert FAIL: the definition of what a trip left is not as written';
  end if;

  -- ── THE PROBE, rolled back ──
  -- IT STANDS ON NOTHING THE LIVE WORLD DECIDES (the review, 2026-12-27: it sold 100 units at a fixed cost at whatever the row had been
  -- sold that week, under whatever the day allowed). Inside it: no weather, no storm, no pirate and no raid on her way; the squares
  -- dark; the day's allowance out of the way; the row's week of sales cleared and no event's or city's want on it; the scene's two purses full;
  -- a good the harbour's culture takes; and the lot's cost taken from the quote itself (40 % of it), so the sale always leaves a
  -- profit, a tax and wages whatever the price is today. The departure is at a fixed hour of today; nothing reads the weekday.
  begin
    update public.world_config set value = 'true'::jsonb where key in ('economy_closed', 'city_treasury_enabled', 'price_fall_enabled');
    update public.world_config set value = 'false'::jsonb
     where key in ('map_squares_on', 'sea_choices_enabled', 'sea_orders_enabled', 'pirates_bite', 'raid_companies_enabled', 'city_wants',
                   'world_events_enabled', 'premium_goods_enabled', 'bargain_total_enabled', 'sea_conditions_bite');
    update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
    update public.world_config set value = to_jsonb(1000) where key = 'daily_cap_fraction';
    select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    select r.port_id, r.code into v_to, v_tocode from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
     where r.nm >= 150 and public.sea_course(v_lis, r.port_id) is not null order by r.nm, r.code limit 1;
    -- THE TWO PURSES THE SCENE USES, and no other (it filled all 254, and held their rows to the commit): Lisbon's, which pays her
    -- founding (0234: her country's capital), and the sale's harbour's
    insert into public.port_treasury (port_id) select u.pid from unnest(array[v_lis, v_to]) u(pid) where u.pid is not null on conflict (port_id) do nothing;
    update public.port_treasury set ducats = 50000000 where port_id in (v_lis, v_to);
    select g.code, g.id into v_good, v_gid from public.goods g
     where g.bulk > 0 and not public.culture_refuses((select p.culture from public.ports p where p.id = v_to), g.culture_mask)
       and exists (select 1 from public.port_goods pg where pg.port_id = v_to and pg.good_id = g.id and pg.stock_target >= 400)
     order by g.bulk, g.code limit 1;
    if v_to is null or v_gid is null then
      raise exception '0600 self-assert FAIL: no harbour 150 miles from Lisbon with a course, or no good it takes';
    end if;
    update public.port_goods set week_sold = null, week_sold_from = null where port_id = v_to and good_id = v_gid;
    v_a := public.new_house(c_ua, 'Casa do Plano 0600', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.id limit 1;
    update public.players p set ducats = 200000 where p.id = v_a;
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
    update public.ships set water_t = 500, food_t = 500, cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fa;
    perform cmd.assume_identity(c_ua);
    -- THE LOT'S COST: 40 % of what the harbour gives for it today (a unit's cost, to the coin, so the hold's books and the plan agree)
    select q.total into v_total from world.quote(v_to, v_gid, 100, 'sell', null, v_fa) q;
    v_unit := greatest(1, floor(coalesce(v_total, 0) * 0.4 / 100));
    if coalesce(v_total, 0) < 1000 then
      raise exception '0600 self-assert FAIL: 100 % fetch % at %: too little to prove a tax and wages on', v_good, v_total, v_tocode;
    end if;
    update public.ships s set cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, v_unit)
     where s.id = (select s2.id from public.ships s2 where s2.fleet_id = v_fa order by s2.id limit 1);
    -- the trip's own sea-days, read off a departure that is taken back
    begin
      v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
      v_days := voyage.sim_hours(v_vy) / 24.0;
      raise exception using errcode = 'ZY600';
    exception when sqlstate 'ZY600' then null;
    end;
    -- THE PLAN: what the harbour gives for the lot (its own quote), and the plan's net for it
    v_plan := public.plan_nets(v_fa, v_a,
                jsonb_build_array(jsonb_build_object('port', v_tocode, 'good', v_good, 'units', 100, 'cost', 100 * v_unit, 'stop', 1, 'hold', 100 * v_unit, 'legs', jsonb_build_array(v_days))),
                jsonb_build_array(jsonb_build_object('port', v_tocode, 'good', v_good, 'units', 100, 'total', v_total, 'live', true)));
    -- THE TRIP, through the game's own doors
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid));
    if (v_r ->> 'qty')::numeric is distinct from 100 or (v_r ->> 'total')::numeric is distinct from v_total then
      raise exception '0600 self-assert FAIL: the sale was not the 100 units at the quoted % : %', v_total, v_r;
    end if;
    select e.payload into v_ev from public.events e where e.player_id = v_a and e.kind = 'SOLD' order by e.created_at desc, e.id desc limit 1;
    if (v_ev ->> 'tax')::bigint <= 0 or (v_ev ->> 'wages')::bigint <= 0 or (v_ev ->> 'dock_fee')::bigint <= 0
       or (v_ev ->> 'trip_net')::bigint <> (v_ev ->> 'profit')::bigint - (v_ev ->> 'tax')::bigint - (v_ev ->> 'wages')::bigint - (v_ev ->> 'dock_fee')::bigint
       or (v_plan -> 0 ->> 'net')::bigint is distinct from (v_ev ->> 'trip_net')::bigint then
      raise exception '0600 self-assert FAIL: the plan''s net is not what the sale left: plan % / sale %', v_plan -> 0, v_ev;
    end if;
    -- a sale asked without its figures has no net, and keeps what it had
    if public.plan_nets(v_fa, v_a, jsonb_build_array(jsonb_build_object('port', v_tocode, 'good', v_good, 'units', 100)),
                        jsonb_build_array(jsonb_build_object('port', v_tocode, 'good', v_good, 'units', 100, 'total', v_total, 'live', true)))
         is distinct from jsonb_build_array(jsonb_build_object('port', v_tocode, 'good', v_good, 'units', 100, 'total', v_total, 'live', true, 'net', null)) then
      raise exception '0600 self-assert FAIL: a sale asked without the plan''s figures was given a net, or lost a key';
    end if;
    -- WAGES ABOVE THE CAP ARE FORGIVEN AT THE ARRIVAL (public.owe_wages), so the plan does not keep them: she owes ten times the cap,
    -- sails a day, and the plan pays wages out of no more than the cap
    update public.fleet_wages set owed = 10 * public.wc_int('wages_owed_cap_days') * public.fleet_wage(v_fa, false), visit_net = 0, visit_paid = 0 where fleet_id = v_fa;
    if public.wc_int('wages_owed_cap_days') > 0 and public.fleet_wage(v_fa, false) > 0
       and (public.plan_nets(v_fa, v_a,
              jsonb_build_array(jsonb_build_object('port', v_tocode, 'good', v_good, 'units', 100, 'cost', 0, 'stop', 1, 'hold', 0, 'legs', jsonb_build_array(1))),
              jsonb_build_array(jsonb_build_object('port', v_tocode, 'good', v_good, 'units', 100, 'total', 100000000, 'live', true))) -> 0 ->> 'net')::numeric
           < 100000000 - public.profit_tax(v_to, 100000000, v_a) - public.port_fee(v_to, v_a, 0) - public.wc_int('wages_owed_cap_days') * public.fleet_wage(v_fa, false) - 1 then
      raise exception '0600 self-assert FAIL: the plan pays wages above the cap the arrival forgives';
    end if;
    v_note := format('LIS-%s, 100 %s at cost %s (40 %% of what they fetch): the plan said %s; the sale left %s (profit %s - tax %s - wages %s - dock %s)', v_tocode, v_good, 100 * v_unit,
                     v_plan -> 0 ->> 'net', v_ev ->> 'trip_net', v_ev ->> 'profit', v_ev ->> 'tax', v_ev ->> 'wages', v_ev ->> 'dock_fee');
    raise exception using errcode = 'ZX600', message = 'PROBE_ROLLBACK_0600';
  exception when sqlstate 'ZX600' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0600 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name like '% 0600' or p.auth_uid = c_ua) or public.current_player_id() is not null then
    raise exception '0600 self-assert FAIL: the probe left something behind';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0600 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0600 self-assert ok: PLANNED IS WHAT EARNED WILL BE. 3 hunks once and reversing; no other function or knob moved; two cores server only. Probe (rolled back): %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
