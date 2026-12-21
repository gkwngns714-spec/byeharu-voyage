-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (dark)
-- 0590 - A CITY PAYS LESS THE MORE IT IS SOLD  (dark: the owner's new switch price_fall_enabled, false)
--   Lit, a city pays less for a good the more units of it were sold there this week, and the count starts again at the week's turn
--   (Monday 00:00 Korean time, public.week_start). ONE rule (public.price_fall_at), read by the sale, by world.quote, by the listed
--   sell price and by the Send tray's Planned figure, so the figure shown is the figure paid.
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-21 (launch decision 1, "Prices", approved: "do all the recommendations").
-- WHY (the audit's fact, read on production): Lisbon to Setubal, cardamom: 72 units bought for 19,788 sell for 100,211, and the price
--   is FLAT for 720 units; 56 of 91 start ports have one dominant destination. Since 0572 the week's list stands whatever is sold
--   (world.quote_priced prices every shelf at port_goods.list_mid), so one short hop pays the same on every lap, all week.
-- WHAT ALREADY MOVES WITH A SALE (the authority this file builds on, not a second one): ONE market row a city and good
--   (public.port_goods), written by ONE statement a sale (cmd.do_sell's and public.storage_sale_for's UPDATE: stock, press), priced by
--   ONE walk (world.quote_priced). Underneath the list the stock and the press still move, but lit they decide NEXT week's list only.
--   This file adds the week's count to that row, in that statement, and its fall to that walk. No new table, no new statement a sale.
-- THE RULE:
--   port_goods.week_sold, week_sold_from   the units sold to this city of this good in the week that began at week_sold_from. A row
--                    whose week_sold_from is not this week's start counts as nothing sold: THE WEEK'S TURN WRITES NOTHING.
--   public.price_fall_at(sold, step, half, power, floor)   THE ONE RULE (immutable): what the city pays for the unit sold after `sold`
--                    units, as a share of its listed price: greatest(floor, 1 / (1 + (s / half) ^ power)), s = `sold` cut down to its
--                    step (trade_step_tuns). The first step of the week is paid in full; at `half` units the city pays half.
--   public.price_fall_terms(sold, from, target)   the row's terms, read once a quote: the units counted this week, the step, and
--                    half = price_fall_half_share x greatest(the row's stock_target, price_fall_min_target). Dark: no terms (no fall).
--   public.price_fall_now(sold, from, target)     the share for the NEXT unit (1 dark, and 1 with no knob read where nothing was sold).
--   public.price_fall_mark(sold, from, units, seller)   the count after a sale: the one writer's arithmetic. Dark: unmoved.
--   public.price_fall_hold(port, good)   THE MARKET ROW HELD FOR THE SALE (lit; dark: nothing), taken BEFORE the sale reads its quote
--                    (public.premium_hold's own lock, FOR NO KEY UPDATE, on the row the sale's UPDATE locks anyway). Without it two
--                    sales at once both read the count before either wrote it and BOTH were paid the unfallen price: a company with
--                    several fleets in one harbour pressing Sell together was paid the first hold's price for every hold. Held, the
--                    second sale waits and quotes after the first's count: the figure paid is the rule's, whoever pressed first.
--   world.sale_totals(fleet, sales)   THE PLAN'S READ (STABLE, authenticated): what each planned sale pays. In her light: world.quote's
--                    total, as the sale pays it now. A city she only has a seen price of: that seen price walked down the same rule
--                    from nothing sold (an estimate: nothing she has not seen is told). Dark: {"on": false}. A sale of more than
--                    10,000 units (alone, or with the sales of that good there before it in the plan) is not answered: the walk is
--                    a step every 10 units, and a client could otherwise ask for 24 walks of a million units (12 s measured).
-- THE KNOBS (world_config; the owner's):
--   price_fall_enabled     false   THE SWITCH.
--   price_fall_half_share  0.2     the units at which the city pays HALF, as a share of the row's depth (port_goods.stock_target).
--   price_fall_min_target  400     a row's depth counts as at least this (a tiny market still takes a first cargo): half >= 80 units.
--   price_fall_power       2       the bend: 2 leaves a small sale almost untouched and then falls fast; 1 falls from the first unit.
--   price_fall_floor       0.1     the city never pays under this share of its list.
--   price_fall_npc_share   0       how much of a merchant's (players.is_npc) sale counts. 0: merchants' sales are NOT counted.
-- WORKED (Setubal cardamom in the chain's world: stock_target 760, so half = 152 units; a hold of 72; the audit's 1,391.82 a unit
--   listed, 274.83 a unit paid in Lisbon, i.e. the hop pays while the share is above 0.197):
--     the first 10 units: 1.000;  the first 20: 0.998;  hold 1 (units 1-72): 0.946 = 94,769 for the hold (was 100,211)
--     hold 2: 0.687 = 68,845;  hold 3: 0.435 = 43,592;  hold 4: 0.278 = 27,859 (still above the 19,788 paid)
--     hold 5: 0.187 = 18,699 (under the 19,788 paid: THE HOP STOPS PAYING AT THE FIFTH HOLD);  hold 8 on: 0.100 (the floor)
--   (proof 285 sells these holds through cmd.do_sell and prints them; production's stock_target for that row is in the PR's PROD CHECKS.)
-- DECIDED BY DEFAULT (the owner may reverse each with its knob):
--   1. MERCHANTS' SALES ARE NOT COUNTED (price_fall_npc_share 0). Production runs up to 885 merchant fleets on standing laps, a route
--      closing up to 100+ laps a day into the same city (docs/WORK_QUEUE.md, lap history): thousands of units a week a sink, against a
--      half of 80 to a few hundred units. Counted, every merchant sink would sit at the floor within hours and no player would be paid
--      its list. Merchants READ the same price (a city a company flooded pays them less too, and their planner turns away from it).
--   2. The fall is on the SELL side only: the mid, the ask, the price history and the week's news are the list, untouched.
--   3. The listed sell price (world.price's bid: Trade, the city's price list, a seen price, the Cargo tab's worth) is what the city pays
--      for the NEXT unit now.
--   4. A wanted good's multiple and a premium good's multiple fall by the same share (one walk).
--   5. The count needs the week of public.week_start, not the list: with week_prices_enabled dark it still falls and still turns.
-- THE HUNKS SLICED (this file re-cuts seven live bodies by hunks; each hunk once in its body and reversing to its pre-image; it
--   supersedes no rule of theirs: dark every figure is today's to the digit):
--   world.quote_priced x4 (the walk: reads the count with the row, the terms once a sale, each step at its share),
--   world.price x3 (the bid for the next unit), world.cargo x1 (the same bid, set-wise), cmd.do_sell x2 and public.storage_sale_for x2
--   (the row held before the quote; the count, in the UPDATE each already runs), public.client_rpc_entry_points x1 (the read),
--   world.market x1 (a row the city pays less for carries `fall`, the share of its list it pays for the next unit; absent dark and at
--   1, so dark the payload is today's to the byte. Trade's Sell printed the MID against the usual price: a good the city paid 23 % of
--   its list for stood at a green "146%". The client multiplies that share by `fall` on the sell side and says "Much sold this week").
--   world.market steps its quay's drift, so this file does not call it (its prices before and after are compared here); proof 285 reads it.
-- EVERY OTHER PLACE THAT PRICES A SALE reads one of those and is not cut: cmd.do_sell_answering, cmd.standing_route_lines (a merchant's
--   keep test), public.fleet_run_quote / run_need / job_settings_judge / sale_fit / sale_lines / cards_fit (Repeat and the standing jobs),
--   public.npc_leg_lines, public.pirate_cargo_plan, world.best_sales, world.board_sell_memo, world.trade_routes, world.fleet_hold,
--   world.good_board (all through world.quote / world.quote_priced); world.market, world.port_prices, world.good_prices,
--   public.price_shown, public.seen_prices_mark, public.trip_profit (through world.price). A bargain (public.bargain_factor) is a share
--   of the walked total; a premium or wanted unit is the walked unit times its multiple.
-- NOT CHANGED: world.mid_price, world.mid_from_terms, world.good_mids (the list), cmd.do_buy and every buy, public.week_turn, the drift,
--   the daily allowance (world.daily_cap_remaining), the empty-purse rule, the tax, the wages.
-- LOAD: dark, one knob read a sale quote and none on a listed price. Lit: NO new row a sale (two more columns in the UPDATE of the row
--   the sale already writes; neither is indexed, the update stays HOT); one row lock a sale, on that same row, taken a moment earlier
--   than its UPDATE takes it (one primary-key read); one read of six knobs and one primary-key read of the seller a sale; a listed
--   price reads the knobs only where something was sold. The week's turn writes nothing for it.
--   MEASURED (the chain's world on PGlite, the week's list lit, against main's chain; ms a call): dark every read is main's within
--   noise (world.price 0.123 -> 0.131, a 72-unit sale quote 0.229 -> 0.245, a buy quote 0.225 -> 0.237; world.best_sales 276 -> 274,
--   world.good_board 271 -> 282, world.trade_routes 268 -> 270, world.market 29 -> 30, world.cargo 2.1 -> 2.2). Lit with nothing sold
--   only a sale quote moves (0.30). Lit with 100 units counted on EVERY row (no real week: only rows a company sold to count):
--   world.price 0.19, a sale quote 0.39; best_sales, good_board, trade_routes, market and cargo unmoved.
-- budget: no table, no cron job, no index, no autovacuum or fillfactor setting; six world_config rows; two nullable columns.
-- LOCKS: ALTER TABLE public.port_goods ADD COLUMN x2, nullable with no default (no rewrite; ACCESS EXCLUSIVE from there to the commit:
--   0.3 s measured on PGlite for the whole file; lock_timeout 5 s). CREATE FUNCTION x6, CREATE OR REPLACE x7 by hunks. TIME: under a few seconds. BUDGET: statement_timeout 60 s; fails above 45 s.
-- ALTERS LIVE PLAY only once lit: a 30-minute after-check (scripts/ops/harness/price-fall/after.sql).
-- ROLLBACK: price_fall_enabled false (the next quote pays the list again; the counts stay and are read by nobody).
-- VERSION: 0590 (prod head 0585; 0586 to 0589 are other open slices. Renumber to the prod head + 1 at deploy time).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)',
                                    'world.price(uuid,uuid)', 'world.cargo()', 'world.market(uuid)', 'cmd.do_sell(uuid,jsonb)',
                                    'public.storage_sale_for(uuid,uuid,uuid,numeric)', 'public.client_rpc_entry_points()'];
  c_new    constant text[] := array['public.price_fall_at(numeric,numeric,numeric,numeric,numeric)',
                                    'public.price_fall_terms(numeric,timestamp with time zone,numeric)',
                                    'public.price_fall_now(numeric,timestamp with time zone,numeric)',
                                    'public.price_fall_mark(numeric,timestamp with time zone,numeric,uuid)',
                                    'public.price_fall_hold(uuid,uuid)',
                                    'world.sale_totals(uuid,jsonb)'];
  c_knobs  constant text[] := array['price_fall_enabled', 'price_fall_half_share', 'price_fall_min_target', 'price_fall_power',
                                    'price_fall_floor', 'price_fall_npc_share'];
  v_t0         timestamptz := clock_timestamp();
  x            record;
  v_def        text;
  v_pre        text;
  v_old        text;
  v_new        text;
  v_n          int;
  v_fn_before  text;
  v_meta       text;
  v_cfg_before text;
  v_lived      boolean := false;
  v_note       text := '';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_good  uuid;
  v_week  timestamptz := public.week_start(now());
  v_step  numeric := public.wc_num('trade_step_tuns');
  v_half  numeric;
  q0      record;   -- 200 units sold, before this file
  q0s     record;   -- one step sold, before this file
  qb0     record;   -- 200 units bought, before this file
  qa      record;
  qb      record;
  qc      record;
  v_bid0  numeric;
  v_bid   numeric;
  v_one0  numeric;
  v_f     numeric;
  v_prev  numeric;
  v_i     int;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from public.world_config c where c.key = any(c_knobs))
     or exists (select 1 from unnest(c_new) f where to_regprocedure(f) is not null)
     or exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'port_goods'
                   and c.column_name in ('week_sold', 'week_sold_from')) then
    raise exception '0590 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_hunked || array['public.week_start(timestamp with time zone)', 'world.quote(uuid,uuid,numeric,text,numeric,uuid)',
                                                    'world.price_sides(numeric,numeric,numeric,numeric)', 'public.price_light(uuid)',
                                                    'public.culture_refuses(text,text[])']) f
              where to_regprocedure(f) is null)
     or v_lis is null or to_regclass('public.seen_prices') is null
     or not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'port_goods' and c.column_name = 'list_mid') then
    raise exception '0590 refuses: the quote (0005, 0169), the week (0572), the seen prices (0563) or Lisbon is not in this world';
  end if;
  -- the probe's row: a Lisbon good with a real depth and a real price (the deepest; a 200-unit lot walks twenty steps)
  select pg.good_id into v_good from public.port_goods pg
    join public.goods g on g.id = pg.good_id
    join public.ports p on p.id = pg.port_id
   where pg.port_id = v_lis and pg.stock_target >= 400 and not public.culture_refuses(p.culture, g.culture_mask)
   order by pg.stock_target desc, pg.good_id limit 1;
  if v_good is null then
    raise exception '0590 refuses: Lisbon has no market row with a depth of 400';
  end if;

  -- ── 1. THE PRE-IMAGES, AND LISBON'S PRICES BEFORE ──
  create temp table pre_0590 (fn text primary key, def text) on commit drop;
  insert into pre_0590 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  create temp table par_0590 on commit drop as
    select pg.good_id, (world.price(pg.port_id, pg.good_id)).mid as mid, (world.price(pg.port_id, pg.good_id)).ask as ask,
           (world.price(pg.port_id, pg.good_id)).bid as bid
      from public.port_goods pg where pg.port_id = v_lis;
  select * into q0  from world.quote(v_lis, v_good, 200, 'sell', null, null);
  select * into q0s from world.quote(v_lis, v_good, v_step, 'sell', null, null);
  select * into qb0 from world.quote(v_lis, v_good, 200, 'buy', null, null);
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE KNOBS AND THE COUNT ──
  insert into public.world_config (key, value, description) values
    ('price_fall_enabled', 'false'::jsonb,
     '0590: THE SWITCH (the owner''s). true: a city pays less for a good the more units of it were sold there this week (public.price_fall_at, read by world.quote_priced, world.price''s bid and world.sale_totals); the count (port_goods.week_sold) starts again at the week''s turn (public.week_start). false: every sale is paid the list and nothing is counted.'),
    ('price_fall_half_share', '0.2'::jsonb,
     '0590: the units sold in a week at which a city pays HALF its list, as a share of the row''s depth (port_goods.stock_target, at least price_fall_min_target). Smaller: the price falls sooner. 0: no fall.'),
    ('price_fall_min_target', '400'::jsonb,
     '0590: a market row''s depth counts as at least this many units for the week''s fall, so a tiny market still takes a first cargo.'),
    ('price_fall_power', '2'::jsonb,
     '0590: the bend of the week''s fall: share = 1 / (1 + (sold / half) ^ power). 2 leaves a small sale almost untouched and then falls fast; 1 falls from the first unit.'),
    ('price_fall_floor', '0.1'::jsonb,
     '0590: a city never pays under this share of its list, however much was sold there this week (0 to 1).'),
    ('price_fall_npc_share', '0'::jsonb,
     '0590: how much of a merchant''s (players.is_npc) sale counts toward the week''s fall, 0 to 1. 0: merchants'' sales are not counted (their volume would hold every merchant sink at the floor). Merchants are paid the same fallen price as everyone.');
  alter table public.port_goods add column week_sold numeric, add column week_sold_from timestamptz;
  comment on column public.port_goods.week_sold is
    '0590: the units sold to this city of this good in the week that began at week_sold_from (public.price_fall_mark, in the sale''s own UPDATE). Read through public.price_fall_terms alone: a row whose week_sold_from is not this week''s start counts as nothing sold.';
  comment on column public.port_goods.week_sold_from is
    '0590: the start (public.week_start) of the week week_sold counts for; null: never counted.';

  -- ── 3. THE NEW FUNCTIONS ──
  execute $f$
create function public.price_fall_at(p_sold numeric, p_step numeric, p_half numeric, p_power numeric, p_floor numeric)
returns numeric
language sql
immutable
parallel safe
as $body$
  -- 0590: THE ONE RULE OF THE WEEK'S FALL. What a city pays for the unit sold after p_sold units of the good this week, as a share of
  -- its list: greatest(floor, 1 / (1 + (s / half) ^ power)), s = p_sold cut down to its step. Every unit of a step is paid alike, so a
  -- lot priced step by step pays the same however it is split; the first step is paid in full; it never rises with p_sold. No half
  -- (null or 0): 1, no fall.
  select case when p_half is null or p_half <= 0 then 1::numeric
              else greatest(least(greatest(coalesce(p_floor, 0), 0), 1),
                            round(1 / (1 + power(floor(greatest(coalesce(p_sold, 0), 0) / greatest(coalesce(p_step, 1), 0.01))
                                                 * greatest(coalesce(p_step, 1), 0.01) / p_half,
                                                 greatest(coalesce(p_power, 1), 0.1))), 6)) end
$body$
  $f$;

  execute $f$
create function public.price_fall_terms(p_sold numeric, p_from timestamptz, p_target numeric,
                                        out f_sold numeric, out f_step numeric, out f_half numeric, out f_power numeric, out f_floor numeric)
returns record
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0590: A MARKET ROW'S TERMS FOR THE WEEK'S FALL, read once a quote: the units counted this week (the row's week_sold while its
-- week_sold_from is this week's start, public.week_start; else 0: the turn writes nothing), the step, and the curve (public.price_fall_at):
-- half = price_fall_half_share x greatest(the row's depth, price_fall_min_target). Dark, or a share of 0: f_half null (no fall).
declare
  k record;
begin
  if public.wc('price_fall_enabled') is distinct from 'true'::jsonb then
    return;
  end if;
  select max((c.value)::text::numeric) filter (where c.key = 'price_fall_half_share') as share,
         max((c.value)::text::numeric) filter (where c.key = 'price_fall_min_target') as min_target,
         max((c.value)::text::numeric) filter (where c.key = 'price_fall_power')      as pow,
         max((c.value)::text::numeric) filter (where c.key = 'price_fall_floor')      as flr,
         max((c.value)::text::numeric) filter (where c.key = 'trade_step_tuns')       as step
    into k
    from public.world_config c
   where c.key in ('price_fall_half_share', 'price_fall_min_target', 'price_fall_power', 'price_fall_floor', 'trade_step_tuns');
  if coalesce(k.share, 0) <= 0 then
    return;
  end if;
  f_sold  := case when p_from is not null and p_from = public.week_start(now()) then greatest(coalesce(p_sold, 0), 0) else 0 end;
  f_step  := greatest(coalesce(k.step, 1), 0.01);
  f_half  := k.share * greatest(coalesce(p_target, 0), coalesce(k.min_target, 0), 1);
  f_power := k.pow;
  f_floor := k.flr;
end
$body$
  $f$;

  execute $f$
create function public.price_fall_now(p_sold numeric, p_from timestamptz, p_target numeric)
returns numeric
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0590: THE SHARE OF ITS LIST A CITY PAYS FOR THE NEXT UNIT NOW (the listed sell price: world.price, world.cargo). 1 dark; 1, with no
-- knob read, on a row nothing was counted on. The rule is public.price_fall_at on public.price_fall_terms.
declare
  k record;
begin
  if p_from is null or coalesce(p_sold, 0) <= 0 then
    return 1;
  end if;
  select * into k from public.price_fall_terms(p_sold, p_from, p_target);
  if k.f_half is null or k.f_sold <= 0 then
    return 1;
  end if;
  return public.price_fall_at(k.f_sold, k.f_step, k.f_half, k.f_power, k.f_floor);
end
$body$
  $f$;

  execute $f$
create function public.price_fall_mark(p_sold numeric, p_from timestamptz, p_units numeric, p_player uuid,
                                       out sold numeric, out sold_from timestamptz)
returns record
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0590: THE WEEK'S COUNT AFTER A SALE (the one arithmetic; written by the sale's own UPDATE of the market row: cmd.do_sell,
-- public.storage_sale_for). This week's count (0 when the row last counted another week) plus the units sold; a merchant's
-- (players.is_npc) units times price_fall_npc_share (0: not counted, the row is left as it was). Dark: the row is left as it was.
declare
  v_week timestamptz;
  v_w    numeric := 1;
begin
  sold      := p_sold;
  sold_from := p_from;
  if coalesce(p_units, 0) <= 0 or public.wc('price_fall_enabled') is distinct from 'true'::jsonb then
    return;
  end if;
  if coalesce((select pl.is_npc from public.players pl where pl.id = p_player), false) then
    v_w := least(greatest(coalesce(public.wc_num('price_fall_npc_share'), 0), 0), 1);
    if v_w <= 0 then
      return;
    end if;
  end if;
  v_week    := public.week_start(now());
  sold      := case when p_from is not null and p_from = v_week then greatest(coalesce(p_sold, 0), 0) else 0 end + p_units * v_w;
  sold_from := v_week;
end
$body$
  $f$;

  execute $f$
create function public.price_fall_hold(p_port uuid, p_good uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0590: THE MARKET ROW HELD FOR THIS SALE (cmd.do_sell, public.storage_sale_for; asked BEFORE the sale reads its quote). Lit, the row is
-- locked as public.premium_hold locks it (FOR NO KEY UPDATE: the lock the sale's own UPDATE takes, a moment earlier), so a second sale
-- of the good here waits for the first and then reads the count the first wrote: two sales at once are never both paid the price
-- before either. Dark: nothing.
begin
  if public.wc('price_fall_enabled') is not distinct from 'true'::jsonb then
    perform 1 from public.port_goods pg where pg.port_id = p_port and pg.good_id = p_good for no key update;
  end if;
end
$body$
  $f$;

  execute $f$
create function world.sale_totals(p_fleet uuid, p_sales jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0590: WHAT HER PLANNED SALES PAY (the Send tray's Planned figure; asked when her plan changes, never on a timer).
--   p_sales: [{port, good, units}] by code, in the plan's order (the first 24 are read).
--   Dark (price_fall_enabled false): {"on": false}: the tray adds up the listed prices as before.
--   Lit: {on, sales: [{port, good, units, total, live}]}, one row an asked sale, in order.
--     live true   the city is in her light (public.price_light): `total` is world.quote's, the figure cmd.do_sell pays now.
--     live false  she has a price her fleets saw there (public.seen_prices, not older than seen_price_keep_days): that price walked
--                 down the one rule (public.price_fall_at) from nothing sold: an estimate; nothing she has not seen is told.
--     total null  no price is known, the city refuses the good, or the sale is not readable (no units, or over 10,000 units of
--                 the good there in the plan so far: the walk is a step every 10 units, and no hold carries that).
--   A second sale of the same good at the same city in one plan starts where the first ended.
-- Identity is the JWT's; a fleet that is not hers answers no rows. Reads; writes nothing; steps no clock.
declare
  c_most  constant numeric := 10000;   -- the most units of one good at one city a plan is answered for
  v_me    uuid := public.current_player_id();
  v_now   timestamptz := now();
  v_keep  numeric;
  v_light uuid[];
  v_out   jsonb := '[]'::jsonb;
  v_cum   jsonb := '{}'::jsonb;
  e       record;
  k       record;
  v_port  uuid;
  v_good  uuid;
  v_units numeric;
  v_key   text;
  v_u0    numeric;
  v_t0    numeric;
  v_all   numeric;
  v_live  boolean;
  v_tgt   numeric;
  v_bid   numeric;
  v_pos   numeric;
  v_left  numeric;
  v_n     numeric;
begin
  if public.wc('price_fall_enabled') is distinct from 'true'::jsonb then
    return jsonb_build_object('on', false);
  end if;
  if v_me is null or jsonb_typeof(p_sales) is distinct from 'array'
     or not exists (select 1 from public.fleets f where f.id = p_fleet and f.player_id = v_me) then
    return jsonb_build_object('on', true, 'sales', '[]'::jsonb);
  end if;
  v_keep  := greatest(0, coalesce(public.wc_num('seen_price_keep_days'), 0));
  v_light := array(select l.port_id from public.price_light(v_me) l);
  for e in select x.v, x.ord from jsonb_array_elements(p_sales) with ordinality x(v, ord) where x.ord <= 24 order by x.ord loop
    v_port := null; v_good := null; v_tgt := null; v_all := null; v_live := false;
    v_units := case when jsonb_typeof(e.v -> 'units') = 'number' then (e.v ->> 'units')::numeric end;
    select p.id, g.id, pg.stock_target into v_port, v_good, v_tgt
      from public.ports p
      join public.goods g on g.code = e.v ->> 'good'
      join public.port_goods pg on pg.port_id = p.id and pg.good_id = g.id
     where p.code = e.v ->> 'port' and p.kind = 'HARBOUR' and not public.culture_refuses(p.culture, g.culture_mask);
    v_key := v_port::text || ':' || v_good::text;
    v_u0  := coalesce((v_cum -> v_key ->> 'u')::numeric, 0);
    v_t0  := coalesce((v_cum -> v_key ->> 't')::numeric, 0);
    if v_port is not null and v_units > 0 and v_u0 + v_units <= c_most then
      v_live := v_port = any (v_light);
      if v_live then
        select q.total into v_all from world.quote(v_port, v_good, v_u0 + v_units, 'sell', null, p_fleet) q;
      else
        select s.bid into v_bid from public.seen_prices s
         where s.player_id = v_me and s.port_id = v_port and s.good_id = v_good
           and s.seen_at >= v_now - make_interval(secs => (v_keep * 86400)::double precision);
        if v_bid is not null then
          select * into k from public.price_fall_terms(0, null, v_tgt);
          v_all  := 0;
          v_pos  := 0;
          v_left := v_u0 + v_units;
          while v_left > 0 loop
            v_n    := case when k.f_half is null then v_left
                           else least(v_left, (floor(v_pos / k.f_step) + 1) * k.f_step - v_pos) end;
            v_all  := v_all + round(v_bid * public.price_fall_at(v_pos, k.f_step, k.f_half, k.f_power, k.f_floor), 2) * v_n;
            v_pos  := v_pos + v_n;
            v_left := v_left - v_n;
          end loop;
          v_all := floor(v_all);
        end if;
      end if;
      if v_all is not null then
        v_cum := v_cum || jsonb_build_object(v_key, jsonb_build_object('u', v_u0 + v_units, 't', v_all));
      end if;
    end if;
    v_out := v_out || jsonb_build_array(jsonb_build_object('port', e.v ->> 'port', 'good', e.v ->> 'good', 'units', v_units,
                                                           'total', case when v_all is not null then v_all - v_t0 end, 'live', v_live));
  end loop;
  return jsonb_build_object('on', true, 'sales', v_out);
end
$body$
  $f$;

  foreach v_def in array c_new loop
    if v_def like 'world.%' then
      execute format('revoke all on function %s from public, anon', v_def::regprocedure);
      execute format('grant execute on function %s to authenticated', v_def::regprocedure);
    else
      execute format('revoke all on function %s from public, anon, authenticated, service_role', v_def::regprocedure);
    end if;
  end loop;

  -- ── 4. THE HUNKS ──
  create temp table hunks_0590 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0590 values
  ('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)', 1,
$h$  v_list   numeric;   -- 0572: the row's listed price for the week (null dark): lit, every shelf is priced at it
$h$,
$h$  v_list   numeric;   -- 0572: the row's listed price for the week (null dark): lit, every shelf is priced at it
  v_wsold  numeric;   -- 0590: the row's count of the week (port_goods.week_sold), read with its stock
  v_wfrom  timestamptz;   -- 0590: the week that count is for
  v_fsold  numeric;   -- 0590: the week's fall for this row (public.price_fall_terms; a sale's, read once): the units counted,
  v_fstep  numeric;   --       the step, and the curve (v_fhalf null: no fall: dark, or a buy)
  v_fhalf  numeric;
  v_fpow   numeric;
  v_ffloor numeric;
$h$),
  ('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)', 2,
$h$  select pg.stock, pg.want_period, pg.list_mid into v_stock, v_wper, v_list from public.port_goods pg   -- 0255: + the want marker; 0572: + the week's list
$h$,
$h$  select pg.stock, pg.want_period, pg.list_mid, pg.week_sold, pg.week_sold_from into v_stock, v_wper, v_list, v_wsold, v_wfrom from public.port_goods pg   -- 0255: + the want marker; 0572: + the week's list; 0590: + the week's count
$h$),
  ('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)', 3,
$h$  select * into t from world.mid_terms(p_port, p_good);
  if v_imp then
$h$,
$h$  select * into t from world.mid_terms(p_port, p_good);
  -- 0590 (dark: price_fall_enabled, one knob read; a buy reads nothing): THE WEEK'S FALL. A sale's units are paid the share of the
  -- price that public.price_fall_at gives for what was already sold here this week (all sellers), step by step below.
  if p_side = 'sell' then
    select x.f_sold, x.f_step, x.f_half, x.f_power, x.f_floor into v_fsold, v_fstep, v_fhalf, v_fpow, v_ffloor
      from public.price_fall_terms(v_wsold, v_wfrom, t.m_target) x;
  end if;
  if v_imp then
$h$),
  ('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)', 4,
$h$    if v_prem then   -- 0517: the premium units first$h$,
$h$    if v_fhalf is not null then   -- 0590: the piece ends where the week's count ends its step; every unit of it at that step's share
      v_n   := least(v_n, (floor((v_fsold + v_units) / v_fstep) + 1) * v_fstep - (v_fsold + v_units));
      v_mid := v_mid * public.price_fall_at(v_fsold + v_units, v_fstep, v_fhalf, v_fpow, v_ffloor);
    end if;
    if v_prem then   -- 0517: the premium units first$h$),
  ('world.price(uuid,uuid)', 1,
$h$  v_bidf   numeric;   -- 0170: the purse's factor, from world.price_terms
$h$,
$h$  v_bidf   numeric;   -- 0170: the purse's factor, from world.price_terms
  v_target numeric;   -- 0590: the row's depth, its count of the week and the week that count is for, read with its stock
  v_wsold  numeric;
  v_wfrom  timestamptz;
  v_fall   numeric;   -- 0590: the share of the list the city pays for the next unit (public.price_fall_now; 1 dark)
$h$),
  ('world.price(uuid,uuid)', 2,
$h$  select pg.stock into v_stock from public.port_goods pg
$h$,
$h$  select pg.stock, pg.stock_target, pg.week_sold, pg.week_sold_from into v_stock, v_target, v_wsold, v_wfrom from public.port_goods pg
$h$),
  ('world.price(uuid,uuid)', 3,
$h$  select s.ask, s.bid into ask, bid from world.price_sides(v_mid, v_spread, v_tax, v_bidf) s;   -- 0170: what you pay, what you receive (one leaf)
$h$,
$h$  select s.ask, s.bid into ask, bid from world.price_sides(v_mid, v_spread, v_tax, v_bidf) s;   -- 0170: what you pay, what you receive (one leaf)
  -- 0590 (dark: 1, nothing more): THE BID IS WHAT THE CITY PAYS FOR THE NEXT UNIT, after what was sold here this week
  v_fall := public.price_fall_now(v_wsold, v_wfrom, v_target);
  if v_fall <> 1 then
    select s.bid into bid from world.price_sides(v_mid * v_fall, v_spread, v_tax, v_bidf) s;
  end if;
$h$),
  ('world.cargo()', 1,
$h$             (world.price_sides(
                coalesce(pg.list_mid, $h$,
$h$             (world.price_sides(
                public.price_fall_now(pg.week_sold, pg.week_sold_from, pg.stock_target) *   -- 0590: world.price's bid: for the next unit, after the week's sales (only .bid is read here)
                coalesce(pg.list_mid, $h$),
  ('world.market(uuid)', 1,
$h$        || coalesce(case when g.premium_port_id is not null then public.premium_face(g.id) end, '{}'::jsonb)
$h$,
$h$        || coalesce(case when g.premium_port_id is not null then public.premium_face(g.id) end, '{}'::jsonb)
        -- 0590: a good the city pays less for after this week's sales carries the share of its list it pays for the next unit (absent dark, and at 1)
        || coalesce((select jsonb_build_object('fall', x.f)
                       from (select public.price_fall_now(pg.week_sold, pg.week_sold_from, pg.stock_target) as f) x where x.f < 1), '{}'::jsonb)
$h$),
  ('cmd.do_sell(uuid,jsonb)', 1,
$h$  perform public.premium_hold(f.port_id, g.id);   -- 0517 (dark: nothing): one sale at a time of a city's premium good, so two never share its last units
$h$,
$h$  perform public.premium_hold(f.port_id, g.id);   -- 0517 (dark: nothing): one sale at a time of a city's premium good, so two never share its last units
  perform public.price_fall_hold(f.port_id, g.id);   -- 0590 (dark: nothing): one sale at a time of a good in a city, so two at once are never both paid the price before either
$h$),
  ('cmd.do_sell(uuid,jsonb)', 2,
$h$  update public.port_goods set stock = q.end_stock, updated_at = now(),
$h$,
$h$  update public.port_goods set stock = q.end_stock, updated_at = now(),
         -- 0590 (dark: unmoved): the week's count of this good sold here (public.price_fall_mark), in the sale's own write
         (week_sold, week_sold_from) = (select m.sold, m.sold_from from public.price_fall_mark(week_sold, week_sold_from, q.units, f.player_id) m),
$h$),
  ('public.storage_sale_for(uuid,uuid,uuid,numeric)', 1,
$h$  select * into q from world.quote(p_port, g.id, v_qty, 'sell', null, null);
  if coalesce(q.units, 0) <= 0 then
$h$,
$h$  perform public.price_fall_hold(p_port, g.id);   -- 0590 (dark: nothing): one sale at a time of a good in a city, as cmd.do_sell holds it
  select * into q from world.quote(p_port, g.id, v_qty, 'sell', null, null);
  if coalesce(q.units, 0) <= 0 then
$h$),
  ('public.storage_sale_for(uuid,uuid,uuid,numeric)', 2,
$h$  update public.port_goods set stock = q.end_stock, updated_at = now(),
$h$,
$h$  update public.port_goods set stock = q.end_stock, updated_at = now(),
         -- 0590 (dark: unmoved): the week's count of this good sold here (public.price_fall_mark), in the sale's own write
         (week_sold, week_sold_from) = (select m.sold, m.sold_from from public.price_fall_mark(week_sold, week_sold_from, q.units, p_player) m),
$h$),
  ('public.client_rpc_entry_points()', 1,
$h$      ('world',       'port_prices',         'uuid'),$h$,
$h$      ('world',       'port_prices',         'uuid'),
      -- 0590: what her planned sales pay, by the one rule of the week's fall (the Send tray's Planned; a read)
      ('world',       'sale_totals',         'uuid, jsonb'),$h$);

  for x in select distinct h.fn from hunks_0590 h loop
    v_pre := (select p.def from pre_0590 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0590 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0590 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0590 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0590 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0590 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 5. NOTHING ELSE MOVED ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0590 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0590 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if exists (select 1 from unnest(c_new) f
              where f like 'public.%' and (has_function_privilege('authenticated', f::regprocedure, 'execute') or has_function_privilege('anon', f::regprocedure, 'execute')
                                           or has_function_privilege('service_role', f::regprocedure, 'execute')))
     or has_function_privilege('anon', 'world.sale_totals(uuid,jsonb)', 'execute') or not has_function_privilege('authenticated', 'world.sale_totals(uuid,jsonb)', 'execute')
     or (select count(*) from public.client_rpc_entry_points() e
          where (e.schema_name, e.function_name) = ('world', 'sale_totals') and e.fn is not null) <> 1
     or (select p.provolatile from pg_proc p where p.oid = 'world.sale_totals(uuid,jsonb)'::regprocedure) <> 's'
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0590 self-assert FAIL: a core is reachable by a client or service_role, or the read is not authenticated alone, registered and stable';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c
       where c.key <> all(c_knobs)) <> v_cfg_before
     or public.wc('price_fall_enabled') <> 'false'::jsonb then
    raise exception '0590 self-assert FAIL: a world_config row this file does not name moved, or the switch is not dark';
  end if;
  -- THE ROW IS HELD BEFORE THE QUOTE in both sales (two sales at once are never both paid the price before either)
  if exists (select 1 from unnest(array['cmd.do_sell(uuid,jsonb)', 'public.storage_sale_for(uuid,uuid,uuid,numeric)']) f
              cross join lateral (select pg_get_functiondef(f::regprocedure) as def) d
              where position('perform public.price_fall_hold(' in d.def) = 0
                 or position('perform public.price_fall_hold(' in d.def) > position('from world.quote(' in d.def)) then
    raise exception '0590 self-assert FAIL: a sale reads its quote before it holds the market row';
  end if;
  -- THE RULE ITSELF (no row read): full at the first step, half at `half`, never rising, never under the floor, 1 with no half
  if public.price_fall_at(0, 10, 150, 2, 0.1) <> 1 or public.price_fall_at(9.99, 10, 150, 2, 0.1) <> 1
     or public.price_fall_at(150, 10, 150, 2, 0.1) <> 0.5 or public.price_fall_at(159, 10, 150, 2, 0.1) <> 0.5
     or public.price_fall_at(1000000, 10, 150, 2, 0.1) <> 0.1 or public.price_fall_at(500, 10, null, 2, 0.1) <> 1
     or public.price_fall_at(500, 10, 0, 2, 0.1) <> 1 then
    raise exception '0590 self-assert FAIL: the rule is not full at the first step, half at its half, floored, or 1 with no half';
  end if;
  v_prev := 1;
  for v_i in 0 .. 400 loop
    v_f := public.price_fall_at(v_i * 5, 10, 150, 2, 0.1);
    if v_f > v_prev or v_f < 0.1 or v_f > 1 then
      raise exception '0590 self-assert FAIL: the rule rose, or left its bounds, at % units (% after %)', v_i * 5, v_f, v_prev;
    end if;
    v_prev := v_f;
  end loop;

  -- ── 6. THE PROBE (rolled back) ──
  begin
    -- DARK: every Lisbon price, a 200-unit sale and a 200-unit buy are what they were before this file; nothing is counted or told
    select * into qa from world.quote(v_lis, v_good, 200, 'sell', null, null);
    select * into qb from world.quote(v_lis, v_good, 200, 'buy', null, null);
    if exists (select 1 from par_0590 b join lateral world.price(v_lis, b.good_id) pr on true
                where pr.mid is distinct from b.mid or pr.ask is distinct from b.ask or pr.bid is distinct from b.bid)
       or qa is distinct from q0 or qb is distinct from qb0
       or (select t.f_half from public.price_fall_terms(50, v_week, 1000) t) is not null
       or public.price_fall_now(50, v_week, 1000) <> 1
       or (select m.sold from public.price_fall_mark(null, null, 50, null) m) is not null
       or world.sale_totals(null, '[]'::jsonb) <> '{"on": false}'::jsonb
 then
      raise exception '0590 self-assert FAIL: dark, a Lisbon price or a 200-unit quote moved, or the fall has terms, a share, a count or a read';
    end if;
    update public.port_goods set week_sold = 5000, week_sold_from = v_week where port_id = v_lis and good_id = v_good;
    select * into qa from world.quote(v_lis, v_good, 200, 'sell', null, null);
    if qa is distinct from q0
       or (select pr.bid from world.price(v_lis, v_good) pr) is distinct from (select b.bid from par_0590 b where b.good_id = v_good) then
      raise exception '0590 self-assert FAIL: dark, a count on the row moved a price';
    end if;
    update public.port_goods set week_sold = null, week_sold_from = null where port_id = v_lis and good_id = v_good;
    v_bid0 := (select b.bid from par_0590 b where b.good_id = v_good);
    v_one0 := (select q.avg_price from world.quote(v_lis, v_good, 1, 'sell', null, null) q);

    -- LIT, NOTHING SOLD: the first step is paid as before, the lot less, the listed price and every buy as before
    update public.world_config set value = 'true'::jsonb where key = 'price_fall_enabled';
    v_half := (select t.f_half from public.price_fall_terms(null, null, (select pg.stock_target from public.port_goods pg where pg.port_id = v_lis and pg.good_id = v_good)) t);
    select * into qa from world.quote(v_lis, v_good, v_step, 'sell', null, null);
    select * into qb from world.quote(v_lis, v_good, 200, 'buy', null, null);
    select * into qc from world.quote(v_lis, v_good, 200, 'sell', null, null);
    if v_half is null or v_half <= 0 or qa is distinct from q0s or qb is distinct from qb0
       or qc.units <> 200 or qc.total >= q0.total or qc.total <= 0
       or exists (select 1 from par_0590 b join lateral world.price(v_lis, b.good_id) pr on true
                   where pr.mid is distinct from b.mid or pr.ask is distinct from b.ask or pr.bid is distinct from b.bid) then
      raise exception '0590 self-assert FAIL: lit with nothing sold, the first step, a buy or a listed price moved, or a 200-unit lot is not paid less (% against %)', qc.total, q0.total;
    end if;

    -- SPLIT: 80 units and then 120 pay what 200 pay at once (each total floored to the coin: never more, at most 1 less)
    select * into qa from world.quote(v_lis, v_good, 80, 'sell', null, null);
    update public.port_goods set week_sold = 80, week_sold_from = v_week, stock = qa.end_stock where port_id = v_lis and good_id = v_good;
    select * into qb from world.quote(v_lis, v_good, 120, 'sell', null, null);
    if qa.total + qb.total > qc.total or qa.total + qb.total < qc.total - 1 then
      raise exception '0590 self-assert FAIL: 80 then 120 units pay % + %, 200 at once pay %', qa.total, qb.total, qc.total;
    end if;
    update public.port_goods set stock = stock - 80 where port_id = v_lis and good_id = v_good;   -- the stock as it was; the count stays
    -- THE LISTED SELL PRICE is the next unit's: under the list, the list's own unit price times the rule's share, and the next unit's quote
    v_bid := (select pr.bid from world.price(v_lis, v_good) pr);
    v_f   := public.price_fall_at(80, v_step, v_half, public.wc_num('price_fall_power'), public.wc_num('price_fall_floor'));
    if v_f >= 1 or v_bid >= v_bid0 or abs(v_bid - v_bid0 * v_f) > 0.02
       or (v_one0 = v_bid0 and (select q.avg_price from world.quote(v_lis, v_good, 1, 'sell', null, null) q) <> v_bid)
       or (select pr.ask from world.price(v_lis, v_good) pr) is distinct from (select b.ask from par_0590 b where b.good_id = v_good)
       or (select pr.mid from world.price(v_lis, v_good) pr) is distinct from (select b.mid from par_0590 b where b.good_id = v_good) then
      raise exception '0590 self-assert FAIL: after 80 units the listed sell price is % (list %, share %), or the ask or the mid moved', v_bid, v_bid0, v_f;
    end if;
    -- THE WEEK TURNS: the same count from last week is nothing sold
    update public.port_goods set week_sold_from = v_week - interval '7 days' where port_id = v_lis and good_id = v_good;
    select * into qa from world.quote(v_lis, v_good, 200, 'sell', null, null);
    if qa.total <> qc.total or (select pr.bid from world.price(v_lis, v_good) pr) <> v_bid0 then
      raise exception '0590 self-assert FAIL: a count from last week still lowers the price (% against %)', qa.total, qc.total;
    end if;
    -- THE COUNT: a company's units are counted, from 0 in a new week; a seller that is no merchant counts whole
    if (select m.sold from public.price_fall_mark(80, v_week, 30, null) m) <> 110
       or (select m.sold from public.price_fall_mark(80, v_week - interval '7 days', 30, null) m) <> 30
       or (select m.sold_from from public.price_fall_mark(80, v_week - interval '7 days', 30, null) m) <> v_week
       or (select m.sold from public.price_fall_mark(80, v_week, 0, null) m) <> 80 then
      raise exception '0590 self-assert FAIL: the count after a sale is not this week''s count plus the units';
    end if;
    v_note := format('lit: Lisbon, depth half %s units: 200 units %s -> %s; 80 then 120 = %s + %s; the next unit after 80: %s -> %s',
                     round(v_half), q0.total, qc.total, (select q.total from world.quote(v_lis, v_good, 80, 'sell', null, null) q), qb.total, v_bid0, v_bid);
    raise exception using errcode = 'ZX590', message = 'PROBE_ROLLBACK_0590';
  exception when sqlstate 'ZX590' then
    v_lived := true;
  end;
  if not v_lived or v_note not like 'lit:%' then
    raise exception '0590 self-assert FAIL: the probe did not run to its end';
  end if;
  if public.wc('price_fall_enabled') <> 'false'::jsonb
     or exists (select 1 from public.port_goods pg where pg.week_sold is not null or pg.week_sold_from is not null)
     or exists (select 1 from par_0590 b join lateral world.price(v_lis, b.good_id) pr on true where pr.bid is distinct from b.bid) then
    raise exception '0590 self-assert FAIL: the probe left something behind';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0590 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0590 self-assert ok: A CITY PAYS LESS THE MORE IT IS SOLD (dark: price_fall_enabled false). 14 hunks in 7 bodies once and reversing; six functions, six knobs, two columns new; no other function, grant or knob moved. The rule: full at the first step, half at its half, never rising, floored. Probe (rolled back): dark every Lisbon price and a 200-unit quote unmoved, with or without a count; %; a count from last week is nothing sold. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0590;
  drop table pre_0590;
  drop table par_0590;
end $m$;
