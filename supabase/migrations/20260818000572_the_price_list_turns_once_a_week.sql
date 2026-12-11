-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (dark; lit, the week's two biggest moves are news at each turn: kind WEEK_PRICE)
-- 0572 - THE PRICE LIST TURNS ONCE A WEEK  (dark: the owner's new switch week_prices_enabled, false)
--   Lit, every city's listed prices stand for the whole week and turn once, Monday 00:00 Korean time (owner row 411; remaster
--   plan row 413, R2, default 4). Inside the week a trade no longer moves the listed price; the city's stock and purse still cap
--   what it sells and buys (closed economy unchanged).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- WHY (owner 2026-12-08, row 411): "가격 변동도 1주일마다 진행될거고, 1주일동안 어떤 루트로 너가 짜는지가 중요한걸로 바꾸려고"
--   (prices change once a week; what matters is the route you plan for the week). Measured read-only on prod 2026-12-11 (head 0569,
--   scripts/ops/harness/week-prices/measure.sql, price_history_hour, last 7 days, 1,448 recorded pairs): a listed ask moves a median
--   6.8 % an hour (p90 18 %), 21 % a day (p90 56 %); inside one week a pair's high is a median 3.3x its low (p90 4.1x); start to end
--   of the week it moved a median 24 % (p90 61 %). So a plan made today is stale within the hour. Lit: 0 % inside the week; at the
--   turn each pair moves by what the hidden market did over the week (a median ~24 % by the same figures).
--
-- TODAY (the live bodies, read in the chain at head 0569): ONE price expression, world.mid_from_terms, over a market row's terms
--   (stock, drift, season, glut, ...). The drift job steps drift and stock every slot (prod: drift_slot_seconds 300); every trade moves
--   stock and press (glut), so the price walks inside a trade (world.quote_priced's shelves) and after it.
--
-- WHAT THIS FILE ADDS (dark: nothing moves until the owner lights week_prices_enabled):
--   THE LIST    public.port_goods.list_mid (null dark): the row's listed mid for the week. ONE writer, public.week_turn: lit, once a week
--               (public.week_start: Monday 00:00 Asia/Seoul), it sets every row's list_mid to the LIVE expression at that moment
--               (world.mid_from_terms on the row's own terms) and records the week in public.price_weeks. Lit the first time, the list
--               is taken at the next run (within a minute). Dark again, the next run takes the list down (list_mid null everywhere).
--   UNDERNEATH  The market keeps running exactly as today: the drift job steps drift and restocks, trades move stock and press. That
--               hidden market is what the next turn lists, so a good bought out this week is dearer next week. Nothing new is minted.
--   THE READERS (hunks; each reads list_mid first and falls back to the expression, so dark every figure is today's to the digit):
--               world.mid_price (world.price, the quay, the record, every row-at-a-time reader), world.quote_priced (the one trade walk:
--               lit, every shelf at the list: a lot no longer walks the price), world.good_mids and world.cargo (the set-wise readers),
--               public.price_path (lit, the outlook is the list, flat), public.next_drift_change_at (lit, prices next change at the turn:
--               every clock the client counts down), world.price_why (lit, no terms: they would describe the hidden market, i.e. next
--               week's list).
--   THE TURN    public.tick_market_drift_each_port (the drift job) turns it before the harbours drift, in its own transaction, the
--               city wants' pattern (a failure is warned and the next run turns it). public.tick_market_drift with no harbour named
--               (the local world's minute tick) turns it too. A read never turns it.
--   THE NEWS    At a turn with a previous list: the recorded pair (public.price_record_pairs, offered) whose list rose most and the one
--               that fell most, each one WEEK_PRICE line ("This week: Pepper +38% · Venice"). Their figures are the two lists; no coin.
--               World events (lit on prod) keep their own news; nothing else is invented.
--   THE READ    world.week_prices() (STABLE, authenticated): {on, now, week, next, earned, last} (her ledger by fleet this week and last,
--               served dark too: the My route card's planned vs earned) and, lit with a list standing, {list, turned_at, news}.
--               world.port_prices(port) (STABLE, authenticated): one city's prices she knows, live in her light, else as her fleets last
--               saw them with their age (0563's three authorities, world.good_prices' twin by city): the card's Buy / Sell at a stop.
--               world.company_rate() (0493's, server only until now) granted to authenticated and registered: HQ's hero reads her rate
--               alone, so HQ no longer asks world.hq_board (whose moves, each idle fleet's best sales, were Best move's: owner row 411).
--   DECIDED BY DEFAULT (the owner may reverse): inside a week neither a player's, a merchant's nor a pirate's trade moves the listed
--     price (plan question 2); a city's stock and purse still run out (the walk's stock, the bid factor, the want and premium caps are
--     unchanged); "Why this price" shows no terms while a list stands.
-- THE HUNKS (each once in its live body, each reversing): world.mid_price x2, world.quote_priced x4, world.good_mids x2, world.cargo x2,
--   public.price_path x3, public.next_drift_change_at x1, world.price_why x2, public.tick_market_drift x1,
--   public.tick_market_drift_each_port x1, public.client_rpc_entry_points x1.
-- NOT CHANGED: world.mid_from_terms, world.mid_terms, cmd.do_buy, cmd.do_sell (they still move stock and press underneath), the drift,
--   the restock, world.market's range and usual (facts about the row), the wants, the premium, the bid factor.
-- ROWS: dark none. Lit, one UPDATE of every port_goods row (159,766 on prod) once a week (a few seconds, in the drift job's own
--   transaction, before the harbours drift), one price_weeks row and at most two world_news rows a week. No new reader on any tick but
--   one gate read a run (the switch; lit, one look at a table of a row a week).
-- budget: one table (public.price_weeks, one row a week); no cron job, no index beyond its key, no autovacuum or fillfactor setting;
--   lit, 159,766 port_goods row versions once a week (HOT: list_mid is in no index).
-- retention: price_weeks, none, bounded by one row a week (52 a year).
-- LOCKS: ALTER TABLE public.port_goods ADD COLUMN, nullable with no default (no rewrite; ACCESS EXCLUSIVE for an instant; lock_timeout
--   5 s). CREATE TABLE x1, CREATE FUNCTION x5, CREATE OR REPLACE x10 by hunks. TIME: the probe turns the list three times (about 3 x 3 s
--   on prod, row locks on port_goods held to commit: run it with the clock stopped, as bv-deploy.sh does). BUDGET: statement_timeout
--   120 s; fails above 90 s.
-- ALTERS LIVE PLAY only once lit: a 30-minute after-check (scripts/ops/harness/week-prices/after-check.sql) and, at the first Monday
--   turn, the same check. ROLLBACK: week_prices_enabled false (the next drift run takes the list down; prices are the live market again).
-- SELF-ASSERT: the hunks once and reversing, their grants and settings unmoved; no other function moved; no world_config row moved but the
--   new one; the cores server only, the reads authenticated alone, registered and STABLE; world.company_rate's body unmoved (its grant
--   is the one change).
--   THE PROBE (rolled back): DARK every Lisbon price is what it was before this file, to the digit, and a turn does nothing. LIT a turn lists
--   every row; Lisbon's prices are the list; a 200-unit quote walks no price (every unit at the list); the row's stock halved, its drift and
--   press moved: the price, the quote and the outlook are still the list; the read names the week; a second turn the same week does
--   nothing; the next week's turn lists the moved row's new live price and records the second week. DARK AGAIN the next turn takes the
--   list down and every Lisbon price is the expression again.
-- VERSION: 0572 (prod head 0569; 0570 is R0's map squares (#978) and 0571 R1b's quests (#979), deployed first. This file leans on
--   nothing of either; renumber to the prod head + 1 at deploy time if the order changes).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['world.mid_price(uuid,uuid,numeric)',
                                    'world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)',
                                    'world.good_mids(uuid)', 'world.cargo()', 'public.price_path(uuid,uuid,integer)',
                                    'public.next_drift_change_at(timestamp with time zone)', 'world.price_why(uuid,uuid)',
                                    'public.tick_market_drift(timestamp with time zone,uuid)', 'public.tick_market_drift_each_port()',
                                    'public.client_rpc_entry_points()'];
  c_new    constant text[] := array['public.week_prices_on()', 'public.week_start(timestamp with time zone)',
                                    'public.week_turn(timestamp with time zone)', 'world.week_prices()',
                                    'world.port_prices(uuid)'];
  c_knobs  constant text[] := array['week_prices_enabled'];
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
  v_rate_def   text;
  v_lived      boolean := false;
  v_note       text := '';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_good  uuid;
  v_rows  bigint := (select count(*) from public.port_goods);
  v_r     jsonb;
  v_list  numeric;
  v_live  numeric;
  v_mid   numeric;
  v_q     record;
  v_ms1   int;
  v_ms2   int;
begin
  perform set_config('statement_timeout', '120s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from public.world_config c where c.key = any(c_knobs))
     or exists (select 1 from unnest(c_new) f where to_regprocedure(f) is not null)
     or to_regclass('public.price_weeks') is not null
     or exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'port_goods' and c.column_name = 'list_mid') then
    raise exception '0572 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_hunked || array['world.mid_from_terms(numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric,integer,numeric,numeric,numeric,numeric)',
                                                    'world.price(uuid,uuid)', 'world.quote(uuid,uuid,numeric,text,numeric,uuid)',
                                                    'public.price_record_pairs()', 'public.news_post(text,uuid,uuid,uuid,text,text,jsonb)',
                                                    'public.news_place(uuid)', 'public.news_good(uuid)', 'public.premium_lift()']) f
              where to_regprocedure(f) is null)
     or v_lis is null or to_regclass('public.news_kinds') is null then
    raise exception '0572 refuses: the price expression (0053), the quote (0005), the outlook (0170), the news (0347, 0362), the premium lift (0517), the registry or Lisbon is not in this world';
  end if;
  -- the probe's good: Lisbon's own good with the most stock (it sells it; a 200-unit lot walks several shelves)
  select pg.good_id into v_good from public.port_goods pg
   where pg.port_id = v_lis and public.port_offers(pg.port_id, pg.good_id) and pg.stock >= 400
   order by pg.stock desc, pg.good_id limit 1;
  if v_good is null then
    raise exception '0572 refuses: Lisbon sells no good with 400 in stock';
  end if;

  -- ── 1. THE PRE-IMAGES, AND LISBON'S PRICES BEFORE ──
  create temp table pre_0572 (fn text primary key, def text) on commit drop;
  insert into pre_0572 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  create temp table par_0572 on commit drop as
    select pg.good_id, (world.price(pg.port_id, pg.good_id)).mid as mid, (world.price(pg.port_id, pg.good_id)).ask as ask,
           (world.price(pg.port_id, pg.good_id)).bid as bid
      from public.port_goods pg where pg.port_id = v_lis;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
     and p.oid <> 'world.company_rate()'::regprocedure;
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;
  v_rate_def := md5(replace(pg_get_functiondef('world.company_rate()'::regprocedure), E'\r', ''));

  -- ── 2. THE SWITCH, THE COLUMN, THE WEEKS, THE NEWS KIND ──
  insert into public.world_config (key, value, description) values
    ('week_prices_enabled', 'false'::jsonb,
     '0572: THE SWITCH (the owner''s). true: every city''s listed prices stand for the week and turn once, Monday 00:00 Korean time (public.week_turn, run by the drift job): a trade no longer moves the listed price; stock and purse still cap trades; the hidden market keeps moving and is what the next turn lists. Lit, the first list is taken at the next drift run. false: the next drift run takes the list down and prices are the live market again (the rollback).');
  alter table public.port_goods add column list_mid numeric;
  comment on column public.port_goods.list_mid is
    '0572: the row''s listed mid for the week (week_prices_enabled), written by public.week_turn alone; null dark. Every price reader reads it first and falls back to world.mid_from_terms on the row''s terms.';

  -- retention: none, bounded by one row a week (price_weeks: 52 a year)
  create table public.price_weeks (
    week_start timestamptz primary key,
    turned_at  timestamptz not null default now(),
    ended_at   timestamptz,
    pairs      int         not null,
    news       jsonb       not null default '[]'::jsonb
  );
  alter table public.price_weeks enable row level security;
  revoke all on table public.price_weeks from public, anon, authenticated;
  comment on table public.price_weeks is
    '0572: one row a week a price list was turned (public.week_turn): the week''s start (Monday 00:00 Asia/Seoul), when it was turned, when it was taken down (null: the list standing now), the rows listed and the week''s news lines. Read by world.week_prices. No client reads or writes it.';

  insert into public.news_kinds (kind, importance, scope, en, ko)
  values ('WEEK_PRICE', 3, 'world', 'This week: {good} {p} · {city}', 'This week: {good} {p} · {city}');

  -- ── 3. THE NEW FUNCTIONS ──
  execute $f$
create function public.week_prices_on()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0572: THE SWITCH, read once: world_config week_prices_enabled.
  select public.wc('week_prices_enabled') = 'true'::jsonb
$body$
  $f$;

  execute $f$
create function public.week_start(p_at timestamptz)
returns timestamptz
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0572: THE WEEK an instant falls in, by its start: Monday 00:00 Korean time (the owner's turn, row 413 default 4). The one authority:
  -- the turn, the read and the clocks ask it. The next turn is this + 7 days.
  select date_trunc('week', p_at at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'
$body$
  $f$;

  execute $f$
create function public.week_turn(p_now timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0572: THE ONE WRITER OF THE WEEK'S PRICE LIST (port_goods.list_mid). Run by the drift job before the harbours drift and by the local
-- world's whole-market tick; never by a read.
--   Dark: nothing, unless a list still stands (the switch was just put out): then it is taken down (list_mid null everywhere) and its
--   week ended. One look at public.price_weeks a run.
--   Lit: once a week (public.week_start), and at once when lit or re-lit: every row's list_mid becomes the LIVE expression
--   (world.mid_from_terms on the row's own terms, as world.good_mids reads it), the week is recorded, and, when a previous list stood,
--   the recorded pair whose list rose most and the one that fell most are each one WEEK_PRICE news line. A second caller while one
--   turns does nothing (an advisory try-lock). Answers what it did, or null.
declare
  v_week  timestamptz := public.week_start(p_now);
  v_n     int;
  v_news  jsonb := '[]'::jsonb;
  v_id    bigint;
  x       record;
begin
  if not public.week_prices_on() then
    if not exists (select 1 from public.price_weeks w where w.ended_at is null) then
      return null;
    end if;
    if not pg_try_advisory_xact_lock(hashtext('byeharu-voyage:week-turn')) then
      return jsonb_build_object('turned', false, 'why', 'busy');
    end if;
    update public.port_goods pg set list_mid = null where pg.list_mid is not null;
    get diagnostics v_n = row_count;
    update public.price_weeks w set ended_at = p_now where w.ended_at is null;
    return jsonb_build_object('ended', true, 'rows', v_n);
  end if;
  if exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week) then
    return null;
  end if;
  if not pg_try_advisory_xact_lock(hashtext('byeharu-voyage:week-turn')) then
    return jsonb_build_object('turned', false, 'why', 'busy');
  end if;
  if exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week) then
    return null;
  end if;

  -- the week's news: the recorded pairs' old list against the new one (only when a list stood)
  for x in
    with k as materialized (
      select (select public.premium_lift()) as lift, public.wc_num('price_elasticity') as e, public.wc_num('mid_dev_discount') as dd,
             public.wc_num('price_band_lo') as blo, public.wc_num('price_band_hi') as bhi
    ), m as materialized (
      select pr.port_id, pr.good_id, pg.list_mid as was,
             world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else k.lift end,
                                  pg.affinity, pg.demand, pg.haul, pg.glut, pg.stock_target, pg.stock, pg.drift,
                                  pg.season_mod, p.dev_commerce, k.e, k.dd, k.blo, k.bhi) as now
        from public.price_record_pairs() pr
        join public.port_goods pg on pg.port_id = pr.port_id and pg.good_id = pr.good_id
        join public.goods g on g.id = pg.good_id
        join public.ports p on p.id = pg.port_id
       cross join k
       where pr.offered and pg.list_mid > 0
    )
    (select 'up' as dir, m.* from m where m.now > m.was order by m.now / m.was desc, m.port_id, m.good_id limit 1)
    union all
    (select 'down', m.* from m where m.now < m.was order by m.now / m.was, m.port_id, m.good_id limit 1)
  loop
    v_id := public.news_post('WEEK_PRICE', x.port_id, x.good_id, null, null,
              'week:' || to_char(v_week at time zone 'Asia/Seoul', 'YYYYMMDD') || ':' || x.dir,
              jsonb_build_object('words', jsonb_build_object('good', public.news_good(x.good_id), 'city', public.news_place(x.port_id),
                                                             'p', case when x.dir = 'up' then '+' else '-' end || round(abs(x.now / x.was - 1) * 100)::text || '%'),
                                 'before', trim_scale(round(x.was, 2)), 'after', trim_scale(round(x.now, 2)),
                                 'pct', round((x.now / x.was - 1) * 100, 1)));
    if v_id is not null then
      v_news := v_news || jsonb_build_array(v_id);
    end if;
  end loop;

  -- THE LIST: every row at the live expression, now
  with k as materialized (
    select (select public.premium_lift()) as lift, public.wc_num('price_elasticity') as e, public.wc_num('mid_dev_discount') as dd,
           public.wc_num('price_band_lo') as blo, public.wc_num('price_band_hi') as bhi
  )
  update public.port_goods pg
     set list_mid = world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else k.lift end,
                                         pg.affinity, pg.demand, pg.haul, pg.glut, pg.stock_target, pg.stock, pg.drift,
                                         pg.season_mod, p.dev_commerce, k.e, k.dd, k.blo, k.bhi)
    from public.goods g, public.ports p, k
   where g.id = pg.good_id and p.id = pg.port_id;
  get diagnostics v_n = row_count;

  update public.price_weeks w set ended_at = p_now where w.ended_at is null;
  insert into public.price_weeks as w (week_start, turned_at, ended_at, pairs, news)
  values (v_week, p_now, null, v_n, v_news)
  on conflict (week_start) do update set turned_at = excluded.turned_at, ended_at = null, pairs = excluded.pairs,
                                         news = w.news || excluded.news;
  return jsonb_build_object('turned', true, 'week', v_week, 'rows', v_n, 'news', v_news);
end
$body$
  $f$;

  execute $f$
create function world.week_prices()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0572: THE WEEK, FOR HER. {on (the switch: the list turns weekly), now, week (this week's start, Monday 00:00 Korean time), next (the
  -- next turn), earned {fleet id: her ledger's coin in less coin out this week, by fleet}, last {the same for last week}} and, while a
  -- list stands, list (the week it was taken for), turned_at, news (the week's news ids). Dark, the week and her figures are served all
  -- the same (the My route card's planned vs earned); only `on` and the list say whether prices turn weekly. Reads; writes nothing.
  select jsonb_build_object('on', public.week_prices_on(), 'now', now(), 'week', w.wk, 'next', w.wk + interval '7 days',
                            'earned', coalesce((select jsonb_object_agg(e.fleet_id, e.n) from (
                                         select l.fleet_id, sum(l.ducats_delta)::bigint as n from public.ledger l
                                          where l.player_id = public.current_player_id() and l.created_at >= w.wk and l.fleet_id is not null
                                          group by l.fleet_id) e), '{}'::jsonb),
                            'last', coalesce((select jsonb_object_agg(e.fleet_id, e.n) from (
                                         select l.fleet_id, sum(l.ducats_delta)::bigint as n from public.ledger l
                                          where l.player_id = public.current_player_id() and l.created_at >= w.wk - interval '7 days'
                                            and l.created_at < w.wk and l.fleet_id is not null
                                          group by l.fleet_id) e), '{}'::jsonb))
         || coalesce((select jsonb_build_object('list', pw.week_start, 'turned_at', pw.turned_at, 'news', pw.news)
                        from public.price_weeks pw where pw.ended_at is null and public.week_prices_on()
                       order by pw.week_start desc limit 1), '{}'::jsonb)
    from (select public.week_start(now()) as wk) w
$body$
  $f$;

  execute $f$
create function world.port_prices(p_port uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0572: ONE CITY'S PRICES THAT SHE KNOWS (the My route card's Buy / Sell at a stop; owner row 411, plan step 3: "the goods there at the
-- price she saw, and how old"). world.good_prices' twin by city, on the same three authorities (0563): public.price_light (in her light
-- now), public.price_shown (the listed price now, the one reading), public.seen_prices (the last price a fleet of hers saw).
--   Dark (seen_prices_enabled false): {"on": false}.
--   Lit: {on, port: {id, code, name}, live, rows, clock: {now}}. In her light (`live` true) a row for each good the city sells, each good
--   aboard a fleet of hers and each good she pinned, at the listed price now; else the rows her fleets noted there, with their age (none
--   older than seen_price_keep_days; none at all: a city she never called at). A row: good (code), name, buy (what the city asks a unit;
--   null: it does not sell it), sell (what it pays), live, age_s (0 live). By good code. No best, no rank: the figures only.
-- Identity is the JWT's. Reads; writes nothing; steps no clock.
declare
  v_me   uuid := public.current_player_id();
  v_now  timestamptz := now();
  v_keep numeric;
  v_live boolean;
  v_rows jsonb;
  pt     public.ports%rowtype;
begin
  if not public.seen_prices_on() then
    return jsonb_build_object('on', false);
  end if;
  if v_me is null then
    raise exception 'E_NO_PLAYER: there is no company signed in' using errcode = 'P0001';
  end if;
  select * into pt from public.ports p where p.id = p_port and p.kind = 'HARBOUR';
  if pt.id is null then
    raise exception 'E_NO_SUCH_PORT: there is no such harbour' using errcode = 'P0001';
  end if;
  v_keep := greatest(0, coalesce(public.wc_num('seen_price_keep_days'), 0));
  v_live := exists (select 1 from public.price_light(v_me) l where l.port_id = p_port);
  if v_live then
    with gs as (
      select og.good_id from public.port_offered_goods(p_port) og
      union
      select g.id from public.fleets f join public.ships sh on sh.fleet_id = f.id cross join lateral jsonb_each(sh.cargo) c
        join public.goods g on g.code = c.key
       where f.player_id = v_me and (c.value #>> '{}')::numeric > 0
      union
      select k.good_id from public.company_pins k where k.player_id = v_me
    )
    select coalesce(jsonb_agg(jsonb_build_object('good', g.code, 'name', g.name, 'buy', pr.ask, 'sell', pr.bid, 'live', true, 'age_s', 0)
                              order by g.code), '[]'::jsonb)
      into v_rows
      from gs join public.goods g on g.id = gs.good_id
     cross join lateral public.price_shown(p_port, gs.good_id) pr
     where pr.ask is not null or pr.bid is not null;
  else
    select coalesce(jsonb_agg(jsonb_build_object('good', g.code, 'name', g.name, 'buy', s.ask, 'sell', s.bid, 'live', false,
                                                 'age_s', greatest(0, round(extract(epoch from v_now - s.seen_at))))
                              order by g.code), '[]'::jsonb)
      into v_rows
      from public.seen_prices s join public.goods g on g.id = s.good_id
     where s.player_id = v_me and s.port_id = p_port
       and s.seen_at >= v_now - make_interval(secs => (v_keep * 86400)::double precision);
  end if;
  return jsonb_build_object('on', true, 'port', jsonb_build_object('id', pt.id, 'code', pt.code, 'name', pt.name), 'live', v_live,
                            'rows', v_rows, 'clock', jsonb_build_object('now', v_now));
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
  -- HQ'S HERO READS HER RATE ALONE (owner row 411 took Best move away: world.hq_board's moves, its best sales per idle fleet, were Best
  -- move's, and its rate is 0493's one authority, world.company_rate(), served to her own company only). A read: authenticated alone.
  revoke all on function world.company_rate() from public, anon;
  grant execute on function world.company_rate() to authenticated;

  -- ── 4. THE HUNKS ──
  create temp table hunks_0572 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0572 values
  ('world.mid_price(uuid,uuid,numeric)', 1,
$h$  t record;   -- 0134: the row's terms and the price knobs, from world.mid_terms
$h$,
$h$  t record;   -- 0134: the row's terms and the price knobs, from world.mid_terms
  v_list numeric;   -- 0572: the row's listed price for the week (null dark)
$h$),
  ('world.mid_price(uuid,uuid,numeric)', 2,
$h$  select * into t from world.mid_terms(p_port, p_good);
  return world.mid_from_terms($h$,
$h$  -- 0572 (week_prices_enabled; dark: null, the expression below): lit, THE WEEK'S LIST stands whatever the stock (public.week_turn)
  select pg.list_mid into v_list from public.port_goods pg where pg.port_id = p_port and pg.good_id = p_good;
  if v_list is not null then
    return v_list;
  end if;
  select * into t from world.mid_terms(p_port, p_good);
  return world.mid_from_terms($h$),
  ('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)', 1,
$h$  v_gmax   numeric;   -- 0254: glut_max, read once a quote when lit
$h$,
$h$  v_gmax   numeric;   -- 0254: glut_max, read once a quote when lit
  v_list   numeric;   -- 0572: the row's listed price for the week (null dark): lit, every shelf is priced at it
$h$),
  ('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)', 2,
$h$  select pg.stock, pg.want_period into v_stock, v_wper from public.port_goods pg   -- 0255: + the want marker$h$,
$h$  select pg.stock, pg.want_period, pg.list_mid into v_stock, v_wper, v_list from public.port_goods pg   -- 0255: + the want marker; 0572: + the week's list$h$),
  ('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)', 3,
$h$    v_mid := world.mid_from_terms(t.m_base, t.m_affinity, t.m_demand, t.m_haul,$h$,
$h$    v_mid := coalesce(v_list, world.mid_from_terms(t.m_base, t.m_affinity, t.m_demand, t.m_haul,$h$),
  ('world.quote_priced(uuid,uuid,numeric,text,numeric,uuid,numeric,numeric,numeric,numeric)', 4,
$h$                                  t.m_season, t.m_dev, t.m_elasticity, t.m_dev_discount, t.m_band_lo, t.m_band_hi);
    if v_prem then$h$,
$h$                                  t.m_season, t.m_dev, t.m_elasticity, t.m_dev_discount, t.m_band_lo, t.m_band_hi));   -- 0572: lit, the week's list (the stock still runs out)
    if v_prem then$h$),
  ('world.good_mids(uuid)', 1,
$h$         world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else (select public.premium_lift()) end,   -- 0517: world.mid_terms' own base$h$,
$h$         coalesce(pg.list_mid, world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else (select public.premium_lift()) end,   -- 0517: world.mid_terms' own base; 0572: lit, the week's list first$h$),
  ('world.good_mids(uuid)', 2,
$h$(select public.wc_num('price_band_hi'))) as mid$h$,
$h$(select public.wc_num('price_band_hi')))) as mid$h$),
  ('world.cargo()', 1,
$h$                world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else (select public.premium_lift()) end,   -- world.mid_terms' own base$h$,
$h$                coalesce(pg.list_mid, world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else (select public.premium_lift()) end,   -- world.mid_terms' own base; 0572: lit, the week's list first$h$),
  ('world.cargo()', 2,
$h$(select public.wc_num('price_band_hi'))),
                pt.spread$h$,
$h$(select public.wc_num('price_band_hi')))),
                pt.spread$h$),
  ('public.price_path(uuid,uuid,integer)', 1,
$h$  v_fade  numeric := 1 - public.wc_num('glut_decay');$h$,
$h$  v_fade  numeric := 1 - public.wc_num('glut_decay');
  v_list  numeric;                                     -- 0572: the row's listed price for the week (null dark)$h$),
  ('public.price_path(uuid,uuid,integer)', 2,
$h$  select * into t from world.mid_terms(p_port, p_good);   -- refuses a missing row E_NO_SUCH_GOOD
$h$,
$h$  select * into t from world.mid_terms(p_port, p_good);   -- refuses a missing row E_NO_SUCH_GOOD
  select pg.list_mid into v_list from public.port_goods pg where pg.port_id = p_port and pg.good_id = p_good;   -- 0572
$h$),
  ('public.price_path(uuid,uuid,integer)', 3,
$h$    return next;
  end loop;$h$,
$h$    if v_list is not null then   -- 0572: lit, the price stands at the week's list until the turn: the path is the list, flat
      mid := v_list;
      lo  := v_list;
      hi  := v_list;
    end if;
    return next;
  end loop;$h$),
  ('public.next_drift_change_at(timestamp with time zone)', 1,
$h$  select public.clock_start('drift_slot', public.drift_slot_of(p_at) + 1);$h$,
$h$  select case when public.week_prices_on() then public.week_start(p_at) + interval '7 days'   -- 0572: lit, the listed prices next change at the week's turn
              else public.clock_start('drift_slot', public.drift_slot_of(p_at) + 1) end;$h$),
  ('world.price_why(uuid,uuid)', 1,
$h$    'terms', jsonb_build_array($h$,
$h$    -- 0572: lit, while the week's list stands the price is the list: no terms (they would describe the hidden market, next week's list)
    'terms', case when (select pg.list_mid from public.port_goods pg where pg.port_id = p_port and pg.good_id = p_good) is not null
                  then '[]'::jsonb else jsonb_build_array($h$),
  ('world.price_why(uuid,uuid)', 2,
$h$      jsonb_build_object('key', 'glut',        'mult', 1 - t.m_glut)),   -- 0194: recent sales here$h$,
$h$      jsonb_build_object('key', 'glut',        'mult', 1 - t.m_glut)) end,   -- 0194: recent sales here$h$),
  ('public.tick_market_drift(timestamp with time zone,uuid)', 1,
$h$begin

  -- 0289: ONE ROW VERSION A RUN, NOT TWO.$h$,
$h$begin
  -- 0572 (week_prices_enabled; dark: one gate read): the whole-market tick (the local world's minute) turns the week's price list first.
  -- The drift job turns it in its own step (public.tick_market_drift_each_port); a one-harbour call (a read) never does.
  if p_port is null then
    perform public.week_turn(p_now);
  end if;

  -- 0289: ONE ROW VERSION A RUN, NOT TWO.$h$),
  ('public.tick_market_drift_each_port()', 1,
$h$  commit;
  -- 0409: the harbours whose turn this minute is$h$,
$h$  commit;
  -- 0572 (week_prices_enabled): the week's price list, turned once a week before the harbours drift (public.week_turn). Dark: one gate
  -- read a run. A failure is warned and the next run turns it; it never stops the drift.
  begin
    perform public.week_turn(v_now);
  exception when others then
    raise warning 'tick_market_drift_each_port: the week''s price list was not turned (SQLSTATE %: %); the next run turns it',
      sqlstate, sqlerrm;
  end;
  commit;
  -- 0409: the harbours whose turn this minute is$h$),
  ('public.client_rpc_entry_points()', 1,
$h$      ('world',       'first_cargo',         ''),$h$,
$h$      ('world',       'first_cargo',         ''),
      -- 0572: her week (the price clock, the list, her ledger by fleet) and one city's prices she knows (reads)
      ('world',       'week_prices',         ''),
      ('world',       'port_prices',         'uuid'),
      -- 0572: her company's rate alone (0493's, server only until now): HQ's hero reads it, not world.hq_board's moves (Best move is gone)
      ('world',       'company_rate',        ''),$h$);

  for x in select distinct h.fn from hunks_0572 h loop
    v_pre := (select p.def from pre_0572 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0572 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0572 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0572 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0572 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0572 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 5. NOTHING ELSE MOVED ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))
         and p.oid <> 'world.company_rate()'::regprocedure) <> v_fn_before then
    raise exception '0572 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0572 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if exists (select 1 from unnest(c_new) f
              where f like 'public.%' and (has_function_privilege('authenticated', f::regprocedure, 'execute') or has_function_privilege('anon', f::regprocedure, 'execute')
                                           or has_function_privilege('service_role', f::regprocedure, 'execute')))
     or has_function_privilege('anon', 'world.week_prices()', 'execute') or not has_function_privilege('authenticated', 'world.week_prices()', 'execute')
     or (select count(*) from public.client_rpc_entry_points() e
          where (e.schema_name, e.function_name) = ('world', 'week_prices') and e.fn is not null) <> 1
     or (select p.provolatile from pg_proc p where p.oid = 'world.week_prices()'::regprocedure) <> 's'
     or has_function_privilege('anon', 'world.port_prices(uuid)', 'execute') or not has_function_privilege('authenticated', 'world.port_prices(uuid)', 'execute')
     or (select count(*) from public.client_rpc_entry_points() e
          where (e.schema_name, e.function_name) = ('world', 'port_prices') and e.fn is not null) <> 1
     or (select p.provolatile from pg_proc p where p.oid = 'world.port_prices(uuid)'::regprocedure) <> 's'
     or has_function_privilege('anon', 'world.company_rate()', 'execute') or not has_function_privilege('authenticated', 'world.company_rate()', 'execute')
     or (select count(*) from public.client_rpc_entry_points() e
          where (e.schema_name, e.function_name) = ('world', 'company_rate') and e.fn is not null) <> 1
     or (select md5(replace(pg_get_functiondef('world.company_rate()'::regprocedure), E'\r', ''))) <> v_rate_def
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0572 self-assert FAIL: a core is reachable by a client or service_role, a read is not authenticated alone and registered, or it is not stable (or world.company_rate''s body moved)';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c
       where c.key <> all(c_knobs)) <> v_cfg_before
     or public.wc('week_prices_enabled') <> 'false'::jsonb or public.week_prices_on() then
    raise exception '0572 self-assert FAIL: a world_config row this file does not name moved, or the switch is not dark';
  end if;
  if public.week_start('2026-12-13 15:00:00+00'::timestamptz) <> '2026-12-13 15:00:00+00'::timestamptz
     or public.week_start('2026-12-13 14:59:59+00'::timestamptz) <> '2026-12-06 15:00:00+00'::timestamptz
     or public.week_start('2026-12-11 03:00:00+00'::timestamptz) <> '2026-12-06 15:00:00+00'::timestamptz then
    raise exception '0572 self-assert FAIL: the week does not turn at Monday 00:00 Korean time (Sunday 15:00 UTC)';
  end if;

  -- ── 6. THE PROBE (rolled back) ──
  begin
    -- DARK: every Lisbon price is what it was before this file, and a turn does nothing
    if exists (select 1 from par_0572 b join lateral world.price(v_lis, b.good_id) pr on true
                where pr.mid is distinct from b.mid or pr.ask is distinct from b.ask or pr.bid is distinct from b.bid)
       or public.week_turn(now()) is not null or (world.week_prices() ->> 'on')::boolean is not false or world.week_prices() ? 'list'
       or exists (select 1 from public.port_goods pg where pg.list_mid is not null) then
      raise exception '0572 self-assert FAIL: dark, a Lisbon price moved, the turn did something or the read is not {on: false}';
    end if;

    -- the city's known prices: dark {on: false}; lit, a caller with no company is refused
    begin
      v_r := world.port_prices(v_lis);
    exception when sqlstate 'P0001' then
      v_r := '{"refused": true}'::jsonb;
    end;
    if (public.seen_prices_on() and v_r <> '{"refused": true}'::jsonb) or (not public.seen_prices_on() and v_r <> '{"on": false}'::jsonb) then
      raise exception '0572 self-assert FAIL: world.port_prices answered % (seen prices %)', v_r, public.seen_prices_on();
    end if;

    -- LIT: a turn lists every row at its live price
    update public.world_config set value = 'true'::jsonb where key = 'week_prices_enabled';
    v_ms1 := extract(epoch from clock_timestamp() - v_t0) * 1000;
    v_r := public.week_turn(now());
    v_ms2 := extract(epoch from clock_timestamp() - v_t0) * 1000;
    if (v_r ->> 'turned')::boolean is not true or (v_r ->> 'rows')::bigint <> v_rows
       or exists (select 1 from public.port_goods pg where pg.list_mid is null)
       or exists (select 1 from par_0572 b join lateral world.price(v_lis, b.good_id) pr on true where pr.mid is distinct from b.mid)
       or (select count(*) from public.price_weeks w where w.ended_at is null) <> 1
       or (world.week_prices() ->> 'list')::timestamptz <> public.week_start(now())
       or (world.week_prices() ->> 'next')::timestamptz <> public.week_start(now()) + interval '7 days'
       or public.next_drift_change_at(now()) <> public.week_start(now()) + interval '7 days'
       or public.week_turn(now()) is not null then
      raise exception '0572 self-assert FAIL: lit, the turn did not list every row at its live price, record the week once, or turned twice: % / %', v_r, world.week_prices();
    end if;
    select pg.list_mid into v_list from public.port_goods pg where pg.port_id = v_lis and pg.good_id = v_good;
    -- a 200-unit buy and sale walk no price: every unit at the list
    select * into v_q from world.quote(v_lis, v_good, 200, 'buy', null, null);
    if v_q.units <> 200 or v_q.mid_total <> round(v_list * 200, 2) then
      raise exception '0572 self-assert FAIL: lit, a 200-unit buy walked the price: % against the list %', v_q, v_list;
    end if;
    select * into v_q from world.quote(v_lis, v_good, 200, 'sell', null, null);
    if v_q.units <> 200 or v_q.mid_total <> round(v_list * 200, 2) then
      raise exception '0572 self-assert FAIL: lit, a 200-unit sale walked the price: % against the list %', v_q, v_list;
    end if;
    -- the hidden market moves (the stock halved, the drift and the press moved): the listed price, the quote and the outlook do not
    update public.port_goods pg set stock = round(pg.stock / 2), drift = pg.drift + 0.1, glut = least(0.2, pg.glut + 0.1)
     where pg.port_id = v_lis and pg.good_id = v_good;
    select world.mid_from_terms(t.m_base, t.m_affinity, t.m_demand, t.m_haul, t.m_glut, t.m_target, pg.stock, t.m_drift, t.m_season, t.m_dev,
                                t.m_elasticity, t.m_dev_discount, t.m_band_lo, t.m_band_hi)
      into v_live from public.port_goods pg cross join lateral world.mid_terms(pg.port_id, pg.good_id) t
     where pg.port_id = v_lis and pg.good_id = v_good;
    select * into v_q from world.quote(v_lis, v_good, 50, 'buy', null, null);
    if v_live = v_list or (select pr.mid from world.price(v_lis, v_good) pr) <> v_list or v_q.mid_total <> round(v_list * 50, 2)
       or (select gm.mid from world.good_mids(v_good) gm where gm.port_id = v_lis) <> v_list
       or exists (select 1 from public.price_path(v_lis, v_good, 3) pp where pp.mid <> v_list or pp.lo <> v_list or pp.hi <> v_list)
       or jsonb_array_length(world.price_why(v_lis, v_good) -> 'terms') <> 0 then
      raise exception '0572 self-assert FAIL: lit, the hidden market moved the listed price (live %, list %, price %, quote %)', v_live, v_list,
        (select pr.mid from world.price(v_lis, v_good) pr), v_q;
    end if;
    -- the next week's turn lists the row's new live price and records the second week
    v_r := public.week_turn(now() + interval '7 days');
    select pg.list_mid into v_mid from public.port_goods pg where pg.port_id = v_lis and pg.good_id = v_good;
    if (v_r ->> 'turned')::boolean is not true or v_mid <> v_live or (select pr.mid from world.price(v_lis, v_good) pr) <> v_live
       or (select count(*) from public.price_weeks) <> 2 or (select count(*) from public.price_weeks w where w.ended_at is null) <> 1
       or (select count(*) from public.world_news n where n.kind = 'WEEK_PRICE') > 2
       or exists (select 1 from public.world_news n where n.kind = 'WEEK_PRICE'
                   and (n.detail #>> '{words,p}' is null or n.key not like 'week:%' or n.good_id is null or n.port_id is null)) then
      raise exception '0572 self-assert FAIL: the next week''s turn did not list the moved row''s live price % (listed %) or record one week: %', v_live, v_mid, v_r;
    end if;
    v_note := format('lit: %s rows listed in %s ms; a 200-unit lot at the list %s both ways; the hidden row moved to %s and the next week listed it; %s news line(s)',
      v_rows, v_ms2 - v_ms1, v_list, v_live, (select count(*) from public.world_news n where n.kind = 'WEEK_PRICE'));

    -- DARK AGAIN: the next run takes the list down
    update public.world_config set value = 'false'::jsonb where key = 'week_prices_enabled';
    v_r := public.week_turn(now());
    if (v_r ->> 'ended')::boolean is not true or exists (select 1 from public.port_goods pg where pg.list_mid is not null)
       or exists (select 1 from public.price_weeks w where w.ended_at is null) or public.week_turn(now()) is not null
       or (select pr.mid from world.price(v_lis, v_good) pr) <> v_live or (world.week_prices() ->> 'on')::boolean is not false or world.week_prices() ? 'list' then
      raise exception '0572 self-assert FAIL: dark again, the list was not taken down: %', v_r;
    end if;
    raise exception using errcode = 'ZX572', message = 'PROBE_ROLLBACK_0572';
  exception when sqlstate 'ZX572' then
    v_lived := true;
  end;
  if not v_lived or v_note not like 'lit:%' then
    raise exception '0572 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.price_weeks) or exists (select 1 from public.world_news n where n.kind = 'WEEK_PRICE')
     or public.wc('week_prices_enabled') <> 'false'::jsonb
     or exists (select 1 from par_0572 b join lateral world.price(v_lis, b.good_id) pr on true where pr.mid is distinct from b.mid) then
    raise exception '0572 self-assert FAIL: the probe left something behind';
  end if;
  if clock_timestamp() - v_t0 > interval '90 seconds' then
    raise exception '0572 self-assert FAIL: the file took % (budget 90 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0572 self-assert ok: THE PRICE LIST TURNS ONCE A WEEK (dark: week_prices_enabled false). 19 hunks in 10 bodies once and reversing; five functions, one knob, one table, one column, one news kind new; world.company_rate() granted to authenticated and registered; no other function, grant or knob moved. Probe (rolled back): dark every Lisbon price to the digit; %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0572;
  drop table pre_0572;
  drop table par_0572;
end $m$;
