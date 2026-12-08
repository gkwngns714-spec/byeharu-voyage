-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (dark: nothing changes for a player until the owner lights one of the three switches)
-- 0565 - RARER PIRATES, REAL UPKEEP, AND A TAX BY CITY  (dark: the owner's three switches, all false:
--        raids_softened_enabled, upkeep_real_enabled, city_tax_by_profit_enabled)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER (row 403, 2026-12-07), choosing among the plan's options:
--   Trip costs = "Rarer pirates, real upkeep (home waters safe for a new company's first hours; raid odds halved; a ransom never more
--                than one trip's profit; wages and stores x3)".
--   City tax   = "Tax by city (5-25% of profit set by each city, bigger/foreign higher, halved at HQ and home nation, shown on the bill
--                before selling)".
-- THE EVIDENCE (docs/design/gameplay-2026-12-07/systems-audit.md 1.3 and 2.4, 2.5; player-run.md): in her week ransom was 190,254 (22 % of
--   her trade profit), wages + stores 2,866 (0.3 %), tax 6,041 (0.7 %). "The costs the spec wants the player to plan do not matter; the
--   one she cannot plan dominates."
-- TODAY, in the live bodies (read from prod's catalog, head 0550):
--   raids   two doors. (1) THE DAY'S ROLL, voyage.hazard_roll: a day of a voyage is a PIRATES day by the sea's mix; voyage.settle fights it.
--           (2) A NAMED PIRATE SHIP, public.raid_target: the nearest fleet within attack_reach_nm, and public.pirate_strike opens a battle.
--   ransom  public.ransom_take: ransom_share (0.08) of the cargo aboard AT COST (public.fleet_stock_at_cost), asked in four places:
--           public.raid_price (the Pay figure and the Pay refusal), voyage.settle twice (public.raid_ransom, public.pirate_ransom) and
--           public.raid_close (public.pirate_ransom).
--   wages   public.fleet_wage, THE one reading of a fleet's daily wage: public.crew_wages x public.running_cost_mult (1 for a player).
--   stores  public.stores_cost_terms, the reads behind public.stores_cost (THE price of stores): its third term is running_cost_mult.
--   tax     ALREADY ON PROFIT (0122): cmd.do_sell and public.storage_sale_for (0548) charge public.profit_tax(city, profit, company) =
--           round(profit x world.tax_rate(city, company)); a good that cost nothing is all profit. world.tax_rate is THE one authority of
--           the rate: the city's column (tax_rate_default 0.03) x profit_tax_scale (5), under tax_rate_max; a mayor's rate in its place;
--           then her country's standing (home 0.25x, ally 0.5x, rival and war 2x), her regard, her home half (0505), her Trading level.
--
-- WHAT, each behind its own switch so the owner lights and measures them one at a time (dark, every body answers as before):
--
-- A. raids_softened_enabled  (RARER PIRATES; a PLAYER'S company only, a merchant house, a crown's cargo ship and a navy are as they were)
--   public.raid_spares(company, sea, at, coin)   THE one rule of "this raid passes her by". True when
--       * the coin is under raid_company_pass (0.5): HALF THE RAIDS ON A PLAYER'S COMPANY DO NOT HAPPEN; or
--       * HOME WATERS, HER FIRST HOURS: `at` is within raid_safe_hours (6, DECIDED BY DEFAULT: the owner said "first hours") of her
--         company's founding (players.created_at; a Restart founds a new company, so it counts again) and `sea` is the sea of her home
--         port (public.home_port_of: her HQ slot 1, or her founding port).
--   voyage.hazard_roll (1 hunk)   a PIRATES day passes a spared voyage by (as 0429's does a pirates' own cargo ship): the coin is a
--       FOURTH stream of the day's own dice (voyage.rng(voyage, day, 'spare')), drawn only on a PIRATES day and only lit, so the three
--       streams and every other day are untouched; `at` is the voyage's departure (frozen: the roll still reads no clock), `sea` the
--       day's leg's.
--   public.raid_target (1 hunk)   a named pirate passes a spared fleet over (public.raid_spares_fleet): the coin is one throw a
--       (pirate, voyage) pair, so half the pirate ships that would set upon her on a voyage never do, however often they look; `at` is
--       now, `sea` the sea under her (voyage.sea_at of voyage.fleet_point).
--   A RANSOM IS NEVER MORE THAN ONE TRIP'S PROFIT. Defined: ONE TRIP'S PROFIT (public.trip_profit(fleet, port)) is, for the cargo aboard,
--       units x (what a unit sells for at her voyage's destination now, world.price's bid, less what a unit cost her), summed over the
--       goods that city buys and whose cost the hold knows, never under 0. public.ransom_basis(fleet) is what public.ransom_take is asked
--       of: the cargo at cost as before, held so that ransom_share of it is no more than that profit (public.ransom_basis_at, the
--       arithmetic) and, so that Pay stays an order she can give, never under 1 ducat where there is cargo. A fleet on no voyage
--       (docked, at anchor) has no trip: the cargo at cost, as before. The four askers each take it (4 hunks: public.raid_price,
--       voyage.settle x2, public.raid_close).
-- B. upkeep_real_enabled  (REAL UPKEEP; a PLAYER'S company only: DECIDED BY DEFAULT, because two thirds of merchant laps already lose
--       money (systems-audit 1.4) and tripling their costs is its own measured change)
--   public.upkeep_mult(company)   upkeep_mult (3) for a player's company while lit, else 1.
--   public.fleet_wage (2 hunks)   her daily wage x it: voyage.settle owes it, world.crew_cost and every trip quote say it.
--   public.stores_cost_terms (1 hunk)   the price of her stores x it (the term running_cost_mult rides): cmd.do_provision charges it, a
--       sail's top-up and every trip quote say it. What a crew EATS is not changed, so no endurance and no reach moves.
-- C. city_tax_by_profit_enabled  (TAX BY CITY; a PLAYER'S company only, and the city's posted rate; a merchant house pays as before)
--   public.city_tax(city, company)   the rate, of PROFIT (the charge is 0122's, untouched):
--       THE CITY'S OWN RATE   city_tax_min (5 %) + city_tax_size_step (2.5 points) a size tier above 1: 5, 7.5, 10, 12.5, 15 % for
--                             sizes 1 to 5 (BIGGER HIGHER). Where a mayor has set a rate (0147) it is the city's, held to
--                             city_tax_min .. city_tax_max (25 %).
--       HOME   in a city where she has an HQ (public.hq_at) or that her own country holds: (1 - home_tax_cut) = HALF the city's rate.
--       FOREIGN   in a city another country holds: the city's rate + city_tax_foreign (10 points), never above city_tax_max.
--       ELSE (a city no country holds) the city's rate. Then her Trading level's points, as every rate of hers today (trade_tax_cut).
--       So she pays 2.5 % to 25 %. With no company: the city's own rate (what a market's and a hall's posted figure reads).
--       Null (not this rule): dark, or a merchant house.
--   world.tax_rate (1 hunk)   asks it first, after the two exits that stand (a pirate home asks no tax; the purses dark).
--   NOT ASKED OF HER WHILE LIT: her country's standing factor and her regard on the TAX (they still move her dock fee), and 0505's
--   home half (this file's replaces it). The buy tax (0507: buy_tax_share of this rate, at most buy_tax_max) follows by itself.
--   CLOSED ECONOMY: the tax is paid to the city of the sale as today (public.pay_city, kind TAX). No coin is made or lost by this file.
-- NOT CHANGED: cmd.do_sell, public.storage_sale_for, public.profit_tax, public.profit_tax_at, public.ransom_take, public.raid_ransom,
--   public.pirate_ransom, public.crew_wages, public.running_cost_mult (it also prices repairs and tows), public.port_dues (its `factor`
--   still says her dock fee's), voyage.risk_quote (insurance is priced as before), any existing knob, any table, cron job or beat step.
-- ROWS: eleven world_config rows. 0 new rows a minute, dark or lit.
-- budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOAD: dark, one switch read more in a PIRATES day's roll, in each fleet a pirate weighs (8 at most), in a ransom, a wage, a stores
--   price and a tax rate. Lit: a PIRATES day or a weighed fleet of a player's reads her company row and at most her home port; a ransom
--   of a player's reads one price a good aboard at her destination.
-- LOCKS: eleven INSERTs (world_config); CREATE FUNCTION x9; CREATE OR REPLACE x7 by 10 hunks (voyage.settle among them: the same
--   statement every settle slice has run). TIME: a few seconds. BUDGET: statement_timeout 60 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward, owner only): QUICK, the switch back to false (each is read at every call). FULL:
--   scripts/ops/harness/costs-tax/rollback-0565.md (the draft).
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the hunked bodies' grants, volatility, definer, search path and
--   owner unmoved; the nine new functions server only and none volatile; eleven knobs added, no other moved; A DARK SCENE (the tax rate
--   at every harbour, for nobody, for a merchant house and for a player's company at 40; the wage and the Pay price of 40 fleets; the
--   stores price of 40 companies) equal before and after the hunks. THE PROBE (rolled back by a raised sentinel; its own company and
--   its own rows): dark every new rule answers "not this rule"; lit, each rule's figures as written above, a merchant house unmoved.
--   Proof 260 plays them through the doors (a sale, a voyage's days, a ransom).
-- VERSION: 0565 (renumbered from 0557; 0552 to 0556 hunk none of this file's eight bodies; 0557 to 0564 are other builders', and
--   before-0565.sql says each hunk is still once in the live body before the push).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['voyage.hazard_roll(uuid,integer)', 'public.raid_target(uuid,timestamp with time zone)', 'public.raid_price(uuid)',
                                    'voyage.settle(uuid,timestamp with time zone)', 'public.raid_close(uuid,jsonb,timestamp with time zone)',
                                    'public.fleet_wage(uuid,boolean,integer)', 'public.stores_cost_terms(uuid)', 'world.tax_rate(uuid,uuid)'];
  c_new    constant text[] := array['public.raids_soft_on()', 'public.raid_spares(uuid,uuid,timestamp with time zone,numeric)',
                                    'public.raid_spares_fleet(uuid,uuid,timestamp with time zone)', 'public.trip_profit(uuid,uuid)',
                                    'public.ransom_basis_at(bigint,bigint,numeric)', 'public.ransom_basis(uuid)', 'public.upkeep_mult(uuid)',
                                    'public.city_tax_own(uuid)', 'public.city_tax(uuid,uuid)'];
  c_knobs  constant text[] := array['raids_softened_enabled', 'raid_safe_hours', 'raid_company_pass', 'upkeep_real_enabled', 'upkeep_mult',
                                    'city_tax_by_profit_enabled', 'city_tax_min', 'city_tax_size_step', 'city_tax_foreign', 'city_tax_max', 'city_tax_note'];
  c_uid    constant uuid := '00000000-0565-4000-8000-000000000001';
  -- THE DARK SCENE: what the hunked bodies answer, read before the hunks and after them (dark): equal, figure for figure
  c_scene  constant text := $q$
    select md5(concat_ws('|',
      (select string_agg(p.id::text || ':' || coalesce(world.tax_rate(p.id)::text, '-'), ',' order by p.id) from public.ports p where p.kind = 'HARBOUR'),
      (select string_agg(p.id::text || ':' || coalesce(world.tax_rate(p.id, (select x.id from public.players x where x.is_npc order by x.id limit 1))::text, '-')
                         || ':' || coalesce(world.tax_rate(p.id, (select x.id from public.players x where not x.is_npc and x.retired_at is null order by x.id limit 1))::text, '-'), ',' order by p.id)
         from (select q.id from public.ports q where q.kind = 'HARBOUR' order by q.id limit 40) p),
      (select string_agg(f.id::text || ':' || public.fleet_wage(f.id, false)::text || ':' || public.raid_price(f.id)::text, ',' order by f.id)
         from (select q.id from public.fleets q order by q.id limit 40) f),
      (select string_agg(x.id::text || ':' || public.stores_cost(x.id, 3, 2)::text, ',' order by x.id)
         from (select q.id from public.players q order by q.id limit 40) x)))
  $q$;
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
  v_scene0     text;
  v_scene1     text;
  v_lived      boolean := false;
  v_me         uuid;
  v_npc        uuid;
  v_fl         uuid;
  v_lis        uuid;
  v_nat        uuid;
  v_sea        uuid;
  v_sea2       uuid;
  v_own        numeric;
  v_r          numeric;
  v_r0         numeric;
  v_w0         numeric;
  v_s0         bigint;
  v_nw0        numeric;
  v_ns0        bigint;
  v_nf         uuid;
  v_port       uuid;
  v_good       record;
  v_bid        numeric;
  v_share      numeric;
  v_dark       bigint;
  v_p          bigint;
  v_tp         bigint;
  v_note       text := '';
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from public.world_config where key = any (c_knobs))
     or exists (select 1 from unnest(c_new) f where to_regprocedure(f) is not null) then
    raise exception '0565 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_hunked || array['public.ransom_take(bigint)', 'public.fleet_stock_at_cost(uuid)', 'public.home_port_of(uuid)', 'public.hq_at(uuid,uuid)',
                                                    'public.port_nation(uuid)', 'public.trade_tax_cut(uuid,numeric)', 'public.running_cost_mult(uuid)', 'public.influence_on()',
                                                    'world.price(uuid,uuid)', 'world.roll_raw(text,text)', 'voyage.rng(uuid,integer,text)', 'voyage.sea_at(double precision,double precision)',
                                                    'voyage.fleet_point(uuid,timestamp with time zone)', 'public.fleet_kind(uuid)', 'public.stores_cost(uuid,numeric,numeric)',
                                                    'public.new_house(uuid,text,text,text,text,text,text,bigint,boolean)']) f
              where to_regprocedure(f) is null)
     or not exists (select 1 from public.world_config c where c.key = 'ransom_share')
     or not exists (select 1 from public.world_config c where c.key = 'home_tax_cut') or to_regclass('public.port_mayor') is null then
    raise exception '0565 refuses: the raids (0427), the ransom (0322), the wage (0154), the stores price (0536), the profit tax (0122) or the home half (0505) is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0565 (fn text primary key, def text) on commit drop;
  insert into pre_0565 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;
  execute c_scene into v_scene0;

  -- ── 2. THE KNOBS ──
  insert into public.world_config (key, value, description) values
    ('raids_softened_enabled', 'false'::jsonb,
     '0565: THE SWITCH (the owner''s). true: a PLAYER''S company is raided less. raid_company_pass of the raids on her pass her by (a day''s PIRATES roll, a named pirate''s pick); no raid in the sea of her home port within raid_safe_hours of her founding; and a ransom is never more than her trip''s profit (the cargo aboard at her destination''s price now, less its cost). false: as before 0565.'),
    ('raid_safe_hours', '6'::jsonb,
     '0565: the real hours after a company''s founding (a Restart founds a new one) in which no raid finds her in the sea of her home port. Read only while raids_softened_enabled. Decided by default: the owner said "first hours".'),
    ('raid_company_pass', '0.5'::jsonb,
     '0565: the share of raids on a player''s company that pass her by (0.5: raid odds halved). 0: none pass. Read only while raids_softened_enabled.'),
    ('upkeep_real_enabled', 'false'::jsonb,
     '0565: THE SWITCH (the owner''s). true: a PLAYER''S company pays upkeep_mult times the wage (public.fleet_wage) and upkeep_mult times the price of stores (public.stores_cost). A merchant house pays as before. false: as before 0565.'),
    ('upkeep_mult', '3'::jsonb,
     '0565: what a player''s wages and stores price are multiplied by while upkeep_real_enabled (the owner: "wages and stores x3").'),
    ('city_tax_by_profit_enabled', 'false'::jsonb,
     '0565: THE SWITCH (the owner''s). true: the profit tax of a PLAYER''S company is the city''s own rate (city_tax_min + city_tax_size_step a size tier above 1, or its mayor''s rate held to city_tax_min .. city_tax_max), half of it (home_tax_cut) where she has an HQ or her country holds the city, + city_tax_foreign where another country holds it (never above city_tax_max), less her Trading level''s points. A merchant house pays as before. false: as before 0565.'),
    ('city_tax_min', '0.05'::jsonb, '0565: the lowest rate a city sets, a share of profit (a size 1 city''s own rate). Read only while city_tax_by_profit_enabled.'),
    ('city_tax_size_step', '0.025'::jsonb, '0565: what a city''s own rate rises by, a size tier above 1 (sizes 1 to 5: 5, 7.5, 10, 12.5, 15 %). Read only while city_tax_by_profit_enabled.'),
    ('city_tax_foreign', '0.10'::jsonb, '0565: what a company pays more, in a city another country holds (points of profit). Read only while city_tax_by_profit_enabled.'),
    ('city_tax_max', '0.25'::jsonb, '0565: the highest rate a city asks of anyone, a share of profit. Read only while city_tax_by_profit_enabled.'),
    ('city_tax_note', '"5-25 % of profit by city size; half at an HQ city and in her own country; +10 points abroad"'::jsonb,
     '0565: the rule in words, for whoever reads the knobs. No body reads it.');

  -- ── 3. THE NEW BODIES ──
  execute $f$
create function public.raids_soft_on()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0565: THE SWITCH, read once: world_config raids_softened_enabled.
  select coalesce(public.wc('raids_softened_enabled') = 'true'::jsonb, false)
$body$
  $f$;

  execute $f$
create function public.raid_spares(p_company uuid, p_sea uuid, p_at timestamptz, p_coin numeric)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0565 (raids_softened_enabled; owner row 403): THE ONE RULE OF "THIS RAID PASSES HER BY", for a PLAYER'S company (a merchant house, a
-- retired company and nobody: false). True when the coin (a figure in [0, 1) that the asker drew: the day's own dice for a voyage's roll,
-- one throw a pirate and voyage for a named pirate) is under raid_company_pass: half the raids on her do not happen. Or when it is HOME
-- WATERS IN HER FIRST HOURS: p_at within raid_safe_hours of her founding (players.created_at) and p_sea the sea of her home port
-- (public.home_port_of). Dark: false. Read by voyage.hazard_roll and public.raid_spares_fleet.
declare
  v_born timestamptz;
  v_home uuid;
begin
  if p_company is null or not public.raids_soft_on() then
    return false;
  end if;
  select pl.created_at into v_born from public.players pl where pl.id = p_company and not pl.is_npc and pl.retired_at is null;
  if v_born is null then
    return false;
  end if;
  if coalesce(p_coin, 1) < coalesce(public.wc_num('raid_company_pass'), 0) then
    return true;
  end if;
  if p_sea is null or p_at is null
     or p_at >= v_born + make_interval(secs => (coalesce(public.wc_num('raid_safe_hours'), 0) * 3600)::float8) then
    return false;
  end if;
  select p.sea_id into v_home from public.ports p where p.id = public.home_port_of(p_company);
  return coalesce(v_home = p_sea, false);
end
$body$
  $f$;

  execute $f$
create function public.raid_spares_fleet(p_fleet uuid, p_pirate uuid, p_now timestamptz)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0565 (raids_softened_enabled): DOES THIS NAMED PIRATE PASS THIS FLEET OVER? public.raid_spares for a player's fleet (public.fleet_kind
-- COMPANY; any other: false): the sea under her now (voyage.sea_at of voyage.fleet_point), the time now, and ONE throw a (pirate, voyage)
-- pair (world.roll_raw, the world's own dice): the same pirate gets the same answer for the whole of her voyage, so looking again a minute
-- later is not a second chance. At anchor (no voyage) the throw is a (pirate, fleet, real hour). Dark: false. Read by public.raid_target.
declare
  v_company uuid;
  v_voy     uuid;
begin
  if not public.raids_soft_on() or public.fleet_kind(p_fleet) is distinct from 'COMPANY' then
    return false;
  end if;
  select f.player_id into v_company from public.fleets f where f.id = p_fleet;
  select v.id into v_voy from public.voyages v where v.fleet_id = p_fleet and v.status = 'SAILING' order by v.departed_at desc limit 1;
  return public.raid_spares(
    v_company,
    (select voyage.sea_at(pt.lat::float8, pt.lon::float8) from voyage.fleet_point(p_fleet, p_now) pt),
    p_now,
    world.roll_raw(coalesce(p_pirate::text, '-') || ':' || coalesce(v_voy::text, p_fleet::text || ':' || to_char(p_now at time zone 'UTC', 'YYYYMMDDHH24')) || ':spare',
                   public.wc_text('world_secret')));
end
$body$
  $f$;

  execute $f$
create function public.trip_profit(p_fleet uuid, p_port uuid)
returns bigint
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0565: ONE TRIP'S PROFIT, as a ransom is held to it: for the cargo aboard, units x (what a unit sells for at p_port now, world.price's
-- bid, less what a unit cost her: ships.cargo_basis, the basis public.fleet_stock_at_cost reads), summed over the goods that city buys
-- and whose cost the hold knows; never under 0. No size of sale, no tax, no wage is in it: it is a ceiling, not a quote.
begin
  return (
    select greatest(0, coalesce(round(sum((e.value)::text::numeric * ((select pr.bid from world.price(p_port, g.id) pr) - (s.cargo_basis->>e.key)::numeric))), 0))::bigint
      from public.ships s
     cross join lateral jsonb_each(s.cargo) e
      join public.goods g on g.code = e.key
      join public.port_goods pg on pg.port_id = p_port and pg.good_id = g.id
     where s.fleet_id = p_fleet and jsonb_typeof(s.cargo_basis->e.key) = 'number' and jsonb_typeof(e.value) = 'number');
end
$body$
  $f$;

  execute $f$
create function public.ransom_basis_at(p_stock bigint, p_profit bigint, p_share numeric)
returns bigint
language sql
immutable
set search_path = public, pg_temp
as $body$
  -- 0565: THE ARITHMETIC of a ransom held to a trip's profit. public.ransom_take answers floor(basis x ransom_share), so the basis is held
  -- to floor(profit / share): the ransom is then no more than the profit. And never under ceil(1 / share), so a cargo with no profit in
  -- it still ransoms for 1 ducat and Pay stays an order she can give; never above the cargo at cost, which is what it was.
  select case when coalesce(p_share, 0) <= 0 then p_stock
              else least(p_stock, greatest(ceil(1 / p_share), floor(greatest(coalesce(p_profit, 0), 0) / p_share)))::bigint end
$body$
  $f$;

  execute $f$
create function public.ransom_basis(p_fleet uuid)
returns bigint
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0565 (raids_softened_enabled; owner row 403: "a ransom never more than one trip's profit"): WHAT public.ransom_take IS ASKED OF, for this
-- fleet: her cargo at cost (public.fleet_stock_at_cost), as it always was; and, lit, for a PLAYER'S fleet on a voyage, held so that the
-- ransom is no more than public.trip_profit at her voyage's destination (public.ransom_basis_at). Dark, a merchant's fleet, an empty hold
-- or a fleet on no voyage: the cargo at cost. Read by public.raid_price, voyage.settle and public.raid_close.
declare
  v_stock bigint := public.fleet_stock_at_cost(p_fleet);
  v_dest  uuid;
begin
  if v_stock <= 0 or not public.raids_soft_on()
     or not exists (select 1 from public.fleets f join public.players pl on pl.id = f.player_id where f.id = p_fleet and not pl.is_npc) then
    return v_stock;
  end if;
  select v.dest_port_id into v_dest from public.voyages v where v.fleet_id = p_fleet and v.status = 'SAILING' order by v.departed_at desc limit 1;
  if v_dest is null then
    return v_stock;
  end if;
  return public.ransom_basis_at(v_stock, public.trip_profit(p_fleet, v_dest), public.wc_num('ransom_share'));
end
$body$
  $f$;

  execute $f$
create function public.upkeep_mult(p_player uuid)
returns numeric
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0565 (upkeep_real_enabled; owner row 403: "wages and stores x3"): WHAT A COMPANY'S WAGES AND STORES PRICE ARE MULTIPLIED BY: upkeep_mult
-- for a player's company while lit; 1 dark, for a merchant house and for nobody. Read by public.fleet_wage and public.stores_cost_terms.
begin
  if public.wc('upkeep_real_enabled') is distinct from 'true'::jsonb
     or not exists (select 1 from public.players p where p.id = p_player and not p.is_npc) then
    return 1;
  end if;
  return greatest(coalesce(public.wc_num('upkeep_mult'), 1), 0);
end
$body$
  $f$;

  execute $f$
create function public.city_tax_own(p_port uuid)
returns numeric
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0565: THE CITY'S OWN RATE, a share of profit: city_tax_min + city_tax_size_step a size tier above 1 (a bigger city asks more); where its
-- mayor has set a rate (0147, while the race is on) that rate is the city's. Held to city_tax_min .. city_tax_max. Read by public.city_tax.
begin
  return least(public.wc_num('city_tax_max'), greatest(public.wc_num('city_tax_min'), coalesce(
           case when public.influence_on() then (select m.tax_rate from public.port_mayor m where m.port_id = p_port) end,
           public.wc_num('city_tax_min')
             + (coalesce((select p.size_tier from public.ports p where p.id = p_port), 1) - 1) * public.wc_num('city_tax_size_step'))));
end
$body$
  $f$;

  execute $f$
create function public.city_tax(p_port uuid, p_player uuid)
returns numeric
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0565 (city_tax_by_profit_enabled; owner row 403: "5-25% of profit set by each city, bigger/foreign higher, halved at HQ and home
-- nation"): THE RATE OF THE PROFIT TAX BY CITY, for world.tax_rate, which stays the one authority and asks this first. NULL: not this
-- rule (dark, a merchant house, an unknown company), and world.tax_rate answers as before. With no company: the city's own rate
-- (public.city_tax_own). For a player's company: HALF of it (home_tax_cut) in a city where she has an HQ (public.hq_at) or that her own
-- country holds (public.port_nation); + city_tax_foreign in a city another country holds, never above city_tax_max; the city's rate
-- where no country holds it. Then less her Trading level's points (public.trade_tax_cut), as every rate of hers.
declare
  v_npc  boolean;
  v_nat  uuid;
  v_hold uuid;
  v_city numeric;
begin
  if public.wc('city_tax_by_profit_enabled') is distinct from 'true'::jsonb then
    return null;
  end if;
  if p_player is not null then
    select pl.is_npc, pl.nation_id into v_npc, v_nat from public.players pl where pl.id = p_player;
    if v_npc is null or v_npc then
      return null;
    end if;
  end if;
  v_city := public.city_tax_own(p_port);
  if p_player is null then
    return v_city;
  end if;
  v_hold := public.port_nation(p_port);
  if public.hq_at(p_player, p_port) or (v_hold is not null and v_hold is not distinct from v_nat) then
    return public.trade_tax_cut(p_player, v_city * (1 - public.wc_num('home_tax_cut')));
  elsif v_hold is not null then
    return public.trade_tax_cut(p_player, least(public.wc_num('city_tax_max'), v_city + public.wc_num('city_tax_foreign')));
  end if;
  return public.trade_tax_cut(p_player, v_city);
end
$body$
  $f$;

  for x in select u.q from unnest(c_new) u(q) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', x.q);
  end loop;
  comment on function public.raid_spares(uuid, uuid, timestamptz, numeric) is
    '0565 (raids_softened_enabled): THE one rule of "this raid passes a player''s company by": the coin under raid_company_pass, or her home sea within raid_safe_hours of her founding. Dark: false.';
  comment on function public.ransom_basis(uuid) is
    '0565 (raids_softened_enabled): what public.ransom_take is asked of: the cargo at cost, held for a player''s fleet on a voyage so the ransom is no more than public.trip_profit at her destination.';
  comment on function public.upkeep_mult(uuid) is '0565 (upkeep_real_enabled): upkeep_mult for a player''s company while lit, else 1. Rides the wage and the price of stores.';
  comment on function public.city_tax(uuid, uuid) is
    '0565 (city_tax_by_profit_enabled): the profit tax''s rate by city for world.tax_rate (5-25 % by size and mayor; half at an HQ city and in her own country; + city_tax_foreign abroad). Null: not this rule.';

  -- ── 4. THE HUNKS (each once in the live body, each reverses) ──
  create temp table hunks_0565 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0565 values
  ('voyage.hazard_roll(uuid,integer)', 1,
$h$    occurred := false;
    kind := null;
  end if;

  return next;
end$h$,
$h$    occurred := false;
    kind := null;
  end if;

  -- 0565 (raids_softened_enabled): a PIRATES day passes a player's company by (public.raid_spares): half of them by the day's own fourth
  -- stream (drawn only here, so the three above and every other day are what they were), and every one in her home sea on a voyage that
  -- sailed in her first hours. Her departure is frozen on the voyage: the roll still reads no clock.
  if kind = 'PIRATES' and public.raids_soft_on()
     and coalesce((select public.raid_spares(v.player_id, v_sea, v.departed_at, voyage.rng(p_voyage, p_day, 'spare'))
                     from public.voyages v where v.id = p_voyage), false) then
    occurred := false;
    kind := null;
  end if;

  return next;
end$h$),
  ('public.raid_target(uuid,timestamp with time zone)', 1,
$h$    continue when not exists (select 1 from public.ships s where s.fleet_id = r.id and s.durability > 0);
$h$,
$h$    continue when not exists (select 1 from public.ships s where s.fleet_id = r.id and s.durability > 0);
    continue when public.raids_soft_on() and public.raid_spares_fleet(r.id, p_pirate, p_now);   -- 0565: lit, half the pirates pass a player's fleet over, and all of them in her home sea in her first hours
$h$),
  ('public.raid_price(uuid)', 1,
$h$  select public.ransom_take(public.fleet_stock_at_cost(p_fleet))
$h$,
$h$  -- 0565 (raids_softened_enabled): of public.ransom_basis, which is the cargo at cost held to her trip's profit while lit
  select public.ransom_take(public.ransom_basis(p_fleet))
$h$),
  ('voyage.settle(uuid,timestamp with time zone)', 1,
$h$        v_ransom := public.raid_ransom(v_pirate, f.player_id, public.fleet_stock_at_cost(p_fleet));
$h$,
$h$        v_ransom := public.raid_ransom(v_pirate, f.player_id, public.ransom_basis(p_fleet));   -- 0565: the cargo at cost, held to her trip's profit while lit
$h$),
  ('voyage.settle(uuid,timestamp with time zone)', 2,
$h$        v_ransom := public.pirate_ransom(v_pirate, f.player_id, public.fleet_stock_at_cost(p_fleet), null);
$h$,
$h$        v_ransom := public.pirate_ransom(v_pirate, f.player_id, public.ransom_basis(p_fleet), null);   -- 0565: as above
$h$),
  ('public.raid_close(uuid,jsonb,timestamp with time zone)', 1,
$h$      v_gold := public.pirate_ransom(v_a, v_dp, public.fleet_stock_at_cost(v_d), null);
$h$,
$h$      v_gold := public.pirate_ransom(v_a, v_dp, public.ransom_basis(v_d), null);   -- 0565: the cargo at cost, held to her trip's profit while lit
$h$),
  ('public.fleet_wage(uuid,boolean,integer)', 1,
$h$    return round(public.crew_wages(v_crew, p_short) * public.running_cost_mult(v_player), 4);
$h$,
$h$    return round(public.crew_wages(v_crew, p_short) * public.running_cost_mult(v_player) * public.upkeep_mult(v_player), 4);   -- 0565 (upkeep_real_enabled): x upkeep_mult for a player's company
$h$),
  ('public.fleet_wage(uuid,boolean,integer)', 2,
$h$  return round(public.crew_wages(v_crew, p_short) * public.running_cost_mult(v_player)
               * (1 - least(v_pct, 100) / 100.0), 4);$h$,
$h$  return round(public.crew_wages(v_crew, p_short) * public.running_cost_mult(v_player) * public.upkeep_mult(v_player)   -- 0565
               * (1 - least(v_pct, 100) / 100.0), 4);$h$),
  ('public.stores_cost_terms(uuid)', 1,
$h$public.wc_num('provision_food_price'), public.running_cost_mult(p_player),
$h$,
$h$public.wc_num('provision_food_price'), public.running_cost_mult(p_player) * public.upkeep_mult(p_player),   -- 0565 (upkeep_real_enabled): x upkeep_mult for a player's company
$h$),
  ('world.tax_rate(uuid,uuid)', 1,
$h$  if not public.city_treasury_on() then
    return v_col;
  end if;
$h$,
$h$  if not public.city_treasury_on() then
    return v_col;
  end if;
  -- 0565 (city_tax_by_profit_enabled): THE TAX BY CITY (public.city_tax): for a player's company and for the city's posted rate, 5-25 % of
  -- profit by the city's size (or its mayor's rate), half at her HQ city and in her own country, more abroad. Null (dark, a merchant
  -- house): the rule below, as it was.
  v_base := public.city_tax(p_port, p_player);
  if v_base is not null then
    return v_base;
  end if;
$h$);

  for x in select distinct h.fn from hunks_0565 h loop
    v_pre := (select p.def from pre_0565 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0565 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0565 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0565 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0565 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0565 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;
  if (select count(distinct h.fn) from hunks_0565 h) <> cardinality(c_hunked) or (select count(*) from hunks_0565) <> 10 then
    raise exception '0565 self-assert FAIL: the hunks are not the ten of the eight bodies';
  end if;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the knobs, the dark scene ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_new) u(q)))) <> v_fn_before then
    raise exception '0565 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0565 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if exists (select 1 from unnest(c_new) u(q)
              where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                 or has_function_privilege('service_role', u.q::regprocedure, 'execute'))
     or exists (select 1 from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_new) u(q))) and p.provolatile = 'v')
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0565 self-assert FAIL: a new function is reachable by a client or service_role, or is volatile';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
        from public.world_config c where c.key <> all (c_knobs)) <> v_cfg_before
     or (select count(*) from public.world_config c where c.key = any (c_knobs)) <> cardinality(c_knobs)
     or public.wc('raids_softened_enabled') is distinct from 'false'::jsonb or public.wc('upkeep_real_enabled') is distinct from 'false'::jsonb
     or public.wc('city_tax_by_profit_enabled') is distinct from 'false'::jsonb or public.raids_soft_on() then
    raise exception '0565 self-assert FAIL: a knob other than the eleven new moved, or a switch is not false';
  end if;
  execute c_scene into v_scene1;
  if v_scene1 is distinct from v_scene0 then
    raise exception '0565 self-assert FAIL: dark, a tax rate, a wage, a Pay price or a stores price is not what it was before the hunks';
  end if;

  -- ── 6. THE PROBE, rolled back by a raised sentinel (its own company; its own rows) ──
  begin
    v_me := public.new_house(c_uid, 'Casa do Custo 0565', 'PRT');
    select f.id, f.port_id into v_fl, v_lis from public.fleets f where f.player_id = v_me;
    select pl.nation_id into v_nat from public.players pl where pl.id = v_me;
    select pn.id into v_npc from public.players pn where pn.is_npc order by pn.id limit 1;
    select n.fleet_id into v_nf from public.npc_fleets n order by n.fleet_id limit 1;
    select p.sea_id into v_sea from public.ports p where p.id = public.home_port_of(v_me);
    select s.id into v_sea2 from public.seas s where s.id is distinct from v_sea order by s.id limit 1;
    update public.world_config set value = 'true'::jsonb where key = 'city_treasury_enabled';   -- the purses lit, so the profit tax is asked (as on prod)
    update public.world_config set value = 'false'::jsonb where key = 'influence_enabled';      -- no mayor in the probe's scene: the city's rate is its size's
    if v_sea is null or v_sea2 is null or public.home_port_of(v_me) is distinct from v_lis then
      raise exception '0565 self-assert FAIL: the probe''s company has no home sea, or her home is not where she was founded';
    end if;

    -- (a) DARK: every new rule answers "not this rule"
    v_r0 := world.tax_rate(v_lis, v_me);
    v_w0 := public.fleet_wage(v_fl, false);
    v_s0 := public.stores_cost(v_me, 30, 20);
    v_nw0 := case when v_nf is not null then public.fleet_wage(v_nf, false) end;
    v_ns0 := case when v_npc is not null then public.stores_cost(v_npc, 30, 20) end;
    if public.city_tax(v_lis, v_me) is not null or public.city_tax(v_lis, null) is not null or public.upkeep_mult(v_me) <> 1
       or public.raid_spares(v_me, v_sea, now(), 0) or public.raid_spares_fleet(v_fl, c_uid, now()) or v_w0 <= 0 then
      raise exception '0565 self-assert FAIL: dark, a new rule answers (tax %, upkeep %, wage %)', public.city_tax(v_lis, v_me), public.upkeep_mult(v_me), v_w0;
    end if;

    -- (b) TAX BY CITY, lit: the city's own rate by its size; half at her HQ city; half in her own country; + city_tax_foreign abroad; a merchant house as before
    update public.world_config set value = 'true'::jsonb where key = 'city_tax_by_profit_enabled';
    v_own := 0.05 + ((select p.size_tier from public.ports p where p.id = v_lis) - 1) * 0.025;
    v_r := world.tax_rate(v_lis, v_me);
    if public.port_is_free(v_lis) or world.tax_rate(v_lis) <> v_own or v_own < 0.05 or v_own > 0.15
       or v_r <> public.trade_tax_cut(v_me, v_own * 0.5) or v_r > v_own * 0.5
       or public.profit_tax(v_lis, 100000, v_me) <> round(100000 * v_r) or public.profit_tax(v_lis, 0, v_me) <> 0 or public.profit_tax(v_lis, -5, v_me) <> 0 then
      raise exception '0565 self-assert FAIL: lit, her HQ city does not ask half its own rate (own %, hers %, posted %)', v_own, v_r, world.tax_rate(v_lis);
    end if;
    v_note := format('tax at her HQ city %s %% of profit (the city''s own %s %%; before %s %%)', round(v_r * 100, 2), round(v_own * 100, 2), round(v_r0 * 100, 2));
    select p.id into v_port from public.ports p
     where p.kind = 'HARBOUR' and p.id <> v_lis and not public.port_is_free(p.id) and public.port_nation(p.id) is not distinct from v_nat order by p.code limit 1;
    if v_port is not null then
      if world.tax_rate(v_port, v_me) <> public.trade_tax_cut(v_me, public.city_tax_own(v_port) * 0.5) then
        raise exception '0565 self-assert FAIL: lit, a city of her own country does not ask half its rate: % of %', world.tax_rate(v_port, v_me), public.city_tax_own(v_port);
      end if;
      v_note := v_note || format('; her own country''s %s: %s %%', (select p.code from public.ports p where p.id = v_port), round(world.tax_rate(v_port, v_me) * 100, 2));
    end if;
    select p.id into v_port from public.ports p
     where p.kind = 'HARBOUR' and not public.port_is_free(p.id) and public.port_nation(p.id) is not null and public.port_nation(p.id) is distinct from v_nat order by p.code limit 1;
    if v_port is not null then
      if world.tax_rate(v_port, v_me) <> public.trade_tax_cut(v_me, least(0.25, public.city_tax_own(v_port) + 0.10))
         or world.tax_rate(v_port, v_me) <= world.tax_rate(v_port) or world.tax_rate(v_port, v_me) > 0.25 then
        raise exception '0565 self-assert FAIL: lit, a foreign city does not ask its rate + 10 points: % of %', world.tax_rate(v_port, v_me), public.city_tax_own(v_port);
      end if;
      v_note := v_note || format('; foreign %s: %s %%', (select p.code from public.ports p where p.id = v_port), round(world.tax_rate(v_port, v_me) * 100, 2));
      -- a mayor's rate is the city's, held to the band
      update public.world_config set value = 'true'::jsonb where key = 'influence_enabled';
      delete from public.port_mayor m where m.port_id = v_port;
      insert into public.port_mayor (port_id, player_id, since, tax_rate, tax_set_at) values (v_port, v_me, now(), 0.30, now());
      if public.city_tax_own(v_port) <> 0.25 then
        raise exception '0565 self-assert FAIL: a mayor''s 30 %% is not held to 25 %%: %', public.city_tax_own(v_port);
      end if;
      update public.port_mayor m set tax_rate = 0 where m.port_id = v_port;
      if public.city_tax_own(v_port) <> 0.05 then
        raise exception '0565 self-assert FAIL: a mayor''s 0 %% is not held to 5 %%: %', public.city_tax_own(v_port);
      end if;
      update public.world_config set value = 'false'::jsonb where key = 'influence_enabled';
    end if;
    if v_npc is not null and public.city_tax(v_lis, v_npc) is not null then
      raise exception '0565 self-assert FAIL: lit, a merchant house is asked the tax by city';
    end if;
    update public.world_config set value = 'false'::jsonb where key = 'city_tax_by_profit_enabled';
    if world.tax_rate(v_lis, v_me) <> v_r0 then
      raise exception '0565 self-assert FAIL: the tax switch back off does not give her old rate back';
    end if;

    -- (c) REAL UPKEEP, lit: her wage and her stores price x upkeep_mult; a merchant's unmoved
    update public.world_config set value = 'true'::jsonb where key = 'upkeep_real_enabled';
    if abs(public.fleet_wage(v_fl, false) - 3 * v_w0) > 0.001 or abs(public.stores_cost(v_me, 30, 20) - 3 * v_s0) > 2
       or (v_s0 > 0 and public.stores_cost(v_me, 30, 20) <= v_s0)
       or (v_nf is not null and public.fleet_wage(v_nf, false) <> v_nw0) or (v_npc is not null and public.stores_cost(v_npc, 30, 20) <> v_ns0) then
      raise exception '0565 self-assert FAIL: lit, her upkeep is not x3 or a merchant''s moved (wage % from %, stores % from %)',
        public.fleet_wage(v_fl, false), v_w0, public.stores_cost(v_me, 30, 20), v_s0;
    end if;
    v_note := v_note || format('; wage a day %s from %s, stores %s from %s', public.fleet_wage(v_fl, false), v_w0, public.stores_cost(v_me, 30, 20), v_s0);
    update public.world_config set value = 'false'::jsonb where key = 'upkeep_real_enabled';

    -- (d) RARER PIRATES, lit: the coin; her home sea in her first hours; a merchant never
    update public.world_config set value = 'true'::jsonb where key = 'raids_softened_enabled';
    if not public.raid_spares(v_me, v_sea, now(), 0.99) or public.raid_spares(v_me, v_sea2, now(), 0.99)
       or not public.raid_spares(v_me, v_sea2, now(), 0.49) or public.raid_spares(v_me, v_sea2, now(), 0.5)
       or public.raid_spares(v_me, v_sea, now() + interval '6 hours 1 minute', 0.99) or not public.raid_spares(v_me, v_sea, now() + interval '5 hours 59 minutes', 0.99)
       or (v_npc is not null and public.raid_spares(v_npc, v_sea, now(), 0)) or public.raid_spares(null, v_sea, now(), 0)
       or public.raid_spares_fleet(v_fl, c_uid, now()) is null or (v_nf is not null and public.raid_spares_fleet(v_nf, c_uid, now())) then
      raise exception '0565 self-assert FAIL: lit, a raid does not pass her by as written (the coin, her home sea, her first six hours, a merchant never)';
    end if;
    perform public.raid_target(c_uid, now());   -- the hunked body runs (nobody at that id: no target)

    -- (e) A RANSOM NEVER MORE THAN HER TRIP'S PROFIT: her own cargo, her own voyage row
    v_share := public.wc_num('ransom_share');
    -- a good another harbour buys at 20 or more: the first by code (asked one at a time, a handful at most)
    select p.id into v_port from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis order by p.code limit 1;
    v_good := null;
    for v_good in select g.id, g.code, pg.port_id from public.port_goods pg join public.goods g on g.id = pg.good_id where pg.port_id = v_port order by g.code limit 40 loop
      exit when (select pr.bid from world.price(v_good.port_id, v_good.id) pr) >= 20;
      v_good := null;
    end loop;
    if v_good.id is not null and v_share > 0 then
      v_bid := (select pr.bid from world.price(v_good.port_id, v_good.id) pr);
      -- a cargo with little profit in it: 100 units that cost 99 % of what they sell for
      update public.ships s set cargo = jsonb_build_object(v_good.code, 100), cargo_basis = jsonb_build_object(v_good.code, round(v_bid * 0.99, 2))
       where s.fleet_id = v_fl and s.is_flagship;
      v_dark := public.ransom_take(public.fleet_stock_at_cost(v_fl));
      if public.raid_price(v_fl) <> v_dark or v_dark <= 0 then
        raise exception '0565 self-assert FAIL: docked (no trip), Pay is not ransom_share of the cargo at cost: % against %', public.raid_price(v_fl), v_dark;
      end if;
      insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
      values (v_fl, v_me, '[[38.7,-9.2],[37.0,-9.0]]'::jsonb, 100, '{}'::jsonb, now(), now() + interval '2 hours', 'SAILING', v_lis, v_good.port_id);
      v_tp := public.trip_profit(v_fl, v_good.port_id);
      v_p := public.raid_price(v_fl);
      if v_tp <> greatest(0, round(100 * (v_bid - round(v_bid * 0.99, 2))))::bigint or v_p > greatest(v_tp, 1) or v_p < 1 or v_p >= v_dark then
        raise exception '0565 self-assert FAIL: on a voyage, Pay (%) is not held to her trip''s profit (%); it was %', v_p, v_tp, v_dark;
      end if;
      v_note := v_note || format('; a ransom on a cargo worth %s with %s of profit in it: %s (was %s)', public.fleet_stock_at_cost(v_fl), v_tp, v_p, v_dark);
      -- a cargo with plenty of profit in it: the ransom is what it was
      update public.ships s set cargo_basis = jsonb_build_object(v_good.code, round(v_bid * 0.5, 2)) where s.fleet_id = v_fl and s.is_flagship;
      if public.raid_price(v_fl) <> public.ransom_take(public.fleet_stock_at_cost(v_fl)) or public.raid_price(v_fl) > public.trip_profit(v_fl, v_good.port_id) then
        raise exception '0565 self-assert FAIL: a cargo with profit to spare does not ransom at ransom_share of its cost';
      end if;
      -- and dark, on the same voyage: as before
      update public.world_config set value = 'false'::jsonb where key = 'raids_softened_enabled';
      if public.raid_price(v_fl) <> public.ransom_take(public.fleet_stock_at_cost(v_fl)) then
        raise exception '0565 self-assert FAIL: dark, Pay on a voyage is not ransom_share of the cargo at cost';
      end if;
    else
      v_note := v_note || '; no priced good in this world: the ransom arm not played';
    end if;
    if public.ransom_basis_at(1000, 40, 0.08) <> 500 or public.ransom_basis_at(1000, 0, 0.08) <> 13 or public.ransom_basis_at(1000, 5000, 0.08) <> 1000
       or public.ransom_basis_at(5, 0, 0.08) <> 5 or public.ransom_basis_at(1000, 40, 0) <> 1000 or floor(public.ransom_basis_at(1000, 40, 0.08) * 0.08) > 40 then
      raise exception '0565 self-assert FAIL: the ransom''s arithmetic';
    end if;
    raise exception using errcode = 'ZX565', message = 'PROBE_ROLLBACK_0565';
  exception when sqlstate 'ZX565' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0565 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name = 'Casa do Custo 0565' or p.auth_uid = c_uid)
     or public.wc('raids_softened_enabled') is distinct from 'false'::jsonb or public.wc('upkeep_real_enabled') is distinct from 'false'::jsonb
     or public.wc('city_tax_by_profit_enabled') is distinct from 'false'::jsonb
     or (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
           from public.world_config c where c.key <> all (c_knobs)) <> v_cfg_before then
    raise exception '0565 self-assert FAIL: the probe left something behind';
  end if;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0565 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0565 self-assert ok: RARER PIRATES, REAL UPKEEP, A TAX BY CITY (dark: three switches false). Ten hunks once and reversing in eight bodies; nine new functions server only, none volatile; no other function moved; eleven knobs; the dark scene equal before and after. Probe (rolled back): %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0565;
  drop table pre_0565;
end $m$;
