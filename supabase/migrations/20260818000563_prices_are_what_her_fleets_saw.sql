-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (dark: nothing changes for a player until the owner lights seen_prices_enabled)
-- 0563 - PRICES ARE WHAT HER FLEETS SAW  (dark: the owner's switch seen_prices_enabled, false; lit, ONE read of a good across the cities
--        she knows a price of: live where a fleet of hers or her HQ gives light, elsewhere the last price a fleet of hers saw, with its
--        age; and a company may pin a good, which her fleets then note wherever they call)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-07 (row 406, the convenience plan, Leg 3 "Prices"; docs/design/ux-convenience-2026-12-07/PLAN.md): "Prices" on any
--   good: every known city with buy, sell, time away, profit on the hold, age of the price; sort Profit / Near / Price; best marked. Pin
--   a good. HIS DECISION 2: "known prices = SEEN PRICES: live for cities in her fleets' light and round her HQ; elsewhere the last price
--   a fleet of hers saw, with its age."
-- WHAT WAS THERE, CHECKED BEFORE A TABLE WAS ADDED: nothing records what a company saw. public.price_history (and its hour and day folds)
--   keeps the pairs a city SELLS (1,448 on prod) and the few a player asked to chart: a city's BID for a good it does not sell is not
--   recorded (0226: every pair would be 7.6 GB a year). public.logbook keeps a harbour's FIRST arrival only. public.company_chart is a
--   bitmap with no times. Her arrival events carry no price. world.watchlist (0171, the unused client door) is every good's cheapest
--   seller from the record: it holds no pin and no company's sight. So the last price SEEN needs its own small store.
-- WHAT (everything behind seen_prices_enabled; dark the reads answer {"on": false}, the door refuses, and nothing is written):
--   public.price_shown(port, good)       THE ONE READING OF A PAIR'S LISTED PRICE for this slice: world.price's own two sides (the one
--                                        price authority), `ask` only where the city sells the good (public.port_offers), neither where
--                                        its culture refuses the good, nothing where it holds no market row. The note and the read both
--                                        ask it, so a seen price and a live price are the same figure taken at two times.
--   public.price_light(player)           THE ONE RULE OF "IN HER LIGHT" for prices: the harbours within public.chart_sight_nm (0526, the
--                                        fog's own radius) of where one of her fleets is now (her berth, her place on the voyage under
--                                        way, or where she lies at anchor), and those within chart_hq_nm (0540) of one of her HQ cities
--                                        (public.company_hqs). With the fog dark (chart_fog_enabled false) every harbour is in light.
--   public.seen_prices                   THE STORE: one row a company a harbour a good: ask, bid, seen_at. Overwritten in place.
--   public.seen_prices_mark(player, port, at)   THE ONE WRITE, at a company's ARRIVAL (voyage.settle's arrival arm, one hunk beside the
--                                        chart's) and at her DEPARTURE (voyage.depart, one hunk in the company-only arm): the harbour
--                                        she calls at and the nearest harbours in her light of it, seen_price_cities (8) in all; of
--                                        each, the goods it sells, the goods aboard any of her ships, and her pinned goods. Her rows
--                                        older than seen_price_keep_days are deleted in the same call. Dark: one knob read. A merchant:
--                                        one players probe. It never raises: a fault is a warning and the voyage goes on.
--   world.good_prices(good, fleet, sort) THE READ (STABLE; registered): {on, good, pinned, fleet, held, sort, sorted_by, fog, keep_days,
--                                        rows, clock}. A row: port, port_id, name, buy (what the city asks; null where it does not
--                                        sell the good), sell (what it pays), live, seen_at and age_s (null and 0 when live), nm and
--                                        seconds (how far and how long for the fleet named in `fleet`), units and paid (what that
--                                        fleet carries of the good and its cost a unit), profit, best_buy, best_sell.
--   public.company_pins, cmd.pin_good(good, on), world.pins()   THE PIN: a company pins up to pin_cap (12) goods. A pinned good is
--                                        noted by her fleets at every call from then on, and world.good_prices says `pinned`.
-- DECIDED BY DEFAULT (the owner may reverse any of it):
--   1. A FLEET SEES A PRICE BY CALLING. The store is written at an arrival and at a departure, not while she sails past: a harbour
--      that was only ever in her light from the open sea is live while lit and unknown afterwards. Along a passage the price she would
--      have "seen" is not the price at her arrival, and writing it per step is load on the beat.
--   2. WHICH GOODS A CALL NOTES: what the city sells, what her ships carry, what she has pinned. NOT all 629 goods at every harbour
--      (that is 138,990 pairs a company): a good she neither carried nor pinned when she called has no seen SELL price at a city that
--      does not sell it. Pinning a good is how she asks her fleets to watch it.
--   3. TIME AWAY IS PLAIN DISTANCE OVER SPEED, NOT A PASSAGE SEARCH: the stored sailed miles between the two harbours
--      (public.sea_reaches through voyage.reach_from: the one pathfinder's direct course) at her fleet's speed now (voyage.fleet_speed),
--      in real seconds (time_compression), after what is left of the voyage under way. It leaves out resupply calls, a sea shut to her
--      and the stay in port, so it is the least time: the Send sheet stays the authority for a trip. A fleet at anchor at sea, in a
--      battle, laid up or wrecked names no time. No voyage.reach_passage and no sea reader is called (0546, 0553 measured them at
--      0.4 to 1.5 s a call).
--   4. PROFIT IS AT THE LISTED PRICE: units aboard x (sell - paid a unit), rounded. It is not the sale's bill: a large hold walks the
--      price down, and the profit tax, the dock fee and wages are the Sell sheet's (world.quote). Null when her cargo has no cost on
--      record. A seen price is an old price: the row says how old.
--   5. THE FLEET: the one named; with none named, of her fleets that carry the good (all of them when none does) the one soonest there,
--      a row at a time.
--   6. BEST: best_sell is the row with the highest profit (the highest sell price when no row has a profit); best_buy the lowest buy.
--      SORT: profit (highest first), near (soonest first), price (carrying the good: the highest sell first; else the lowest buy first;
--      `sorted_by` says which). Every row carries every figure, so a client may sort again without asking.
--   7. A seen price is kept seen_price_keep_days (14 real days) and never served older. The store starts EMPTY: a company's first rows
--      come with her next arrival or departure after the light.
-- NOT CHANGED: any price, any door of the trade, the fog, the chart, world.watchlist and world.good_board (not one answer of theirs moves).
-- LOAD (expected extra rows a minute; the gate read first: beat 132 ms mean, database 1,015 MB, prod 2026-12-07): dark, one knob read at
--   a company's arrival and at her departure. Lit: prod has 19 companies of one fleet each and 61 company voyages in 24 hours, so about
--   122 notes a day, each at most 8 harbours x (the 4 to 10 goods a harbour sells + her cargo's kinds, 2 at most today + her pins, 12 at
--   most) rows: under 200 rows a note, about 15 to 25 rows a minute at most, every one an in-place overwrite once she has called there.
--   No cron job, no beat step of its own.
-- ROWS: public.seen_prices at most one row a company a harbour a good she carried, pinned or the harbour sells; 19 companies x 254
--   harbours x about 8 goods = about 39,000 rows of about 90 bytes (4 MB with the key) if every company called everywhere.
--   public.company_pins at most pin_cap rows a company.
--   -- retention: seen_prices: seen_price_keep_days (14): a company's rows older than it are deleted at her next arrival or departure, and no read serves them
--   -- retention: none, bounded by pin_cap (12) rows a company for company_pins
--   -- budget: no cron job, no autovacuum or fillfactor change, no index beyond each table's key; a note writes under 200 rows
-- LOCKS: CREATE TABLE x2 (new, no foreign key on purpose: one would lock public.players, public.ports and public.goods); CREATE FUNCTION
--   x7; CREATE OR REPLACE x3 by a hunk each (voyage.settle, voyage.depart, public.client_rpc_entry_points); four knobs. TIME: a few
--   seconds. BUDGET: statement_timeout 60 s, lock_timeout 5 s; fails above 45 s.
-- THE CLIENT: this file has no screen. The wrappers (worldGoodPrices, worldPins, cmdPinGood) are in src/lib/rpc; the Prices table, the
--   pin on Trade and the Map's colours are the plan's next PR. Until the owner lights the switch the reads are {"on": false}.
-- ROLLBACK (forward, owner only): QUICK, seen_prices_enabled false (nothing is written, the reads are {"on": false}, the door refuses;
--   the rows stay, inert). FULL: scripts/ops/harness/ux-prices/rollback-0563.md.
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the hunked bodies' grants, volatility, definer, search path and
--   owner unmoved; four knobs added (the switch false), no other moved; the three doors registered for authenticated alone; every core
--   and both tables no client's. THE PROBE (rolled back; its own company, its own rows): dark nothing is written, the reads are
--   {"on": false} and the door refuses; lit a harbour in her light is LIVE at world.price's own figures, her departure through the real
--   voyage.depart notes the harbour she leaves (its sold goods, her cargo, her pin) and at most seen_price_cities harbours, a harbour
--   she has left is served at the SEEN price with its age when the market has moved since, the time away is the stored miles over her
--   speed, the profit is her units at the listed price less what she paid, the sorts order, one best each; an old row is not served
--   and is deleted at her next note; the pin's cap, its refusals and its list; a merchant and another company's fleet get nothing.
--   Proof 266 plays the rest.
-- VERSION: 0563 (0556-0562 are other open PRs'; the three lines this file hunks are none of theirs: 0557 cuts voyage.settle at its
--   ransom lines only).
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

-- ── 0. GUARD, AND THE PRE-IMAGE (every function this file does not hunk or create: it must not move) ──
do $g$
begin
  if exists (select 1 from public.world_config where key in ('seen_prices_enabled', 'seen_price_cities', 'seen_price_keep_days', 'pin_cap'))
     or to_regclass('public.seen_prices') is not null or to_regclass('public.company_pins') is not null then
    raise exception '0563 refuses: it has been applied once';
  end if;
  if to_regprocedure('voyage.settle(uuid,timestamp with time zone)') is null
     or to_regprocedure('voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)') is null
     or to_regprocedure('public.client_rpc_entry_points()') is null
     or to_regprocedure('public.chart_sight_nm(uuid)') is null or to_regprocedure('public.chart_mark(uuid,uuid)') is null
     or to_regprocedure('world.price(uuid,uuid)') is null or to_regprocedure('public.port_offers(uuid,uuid)') is null
     or to_regprocedure('public.port_offered_goods(uuid)') is null or to_regprocedure('public.culture_refuses(text,text[])') is null
     or to_regprocedure('voyage.reach_from(uuid)') is null or to_regprocedure('voyage.fleet_speed(uuid)') is null
     or to_regprocedure('voyage.position(uuid,timestamp with time zone)') is null or to_regprocedure('public.fleet_state(uuid)') is null
     or to_regprocedure('public.fleet_cargo_qty(uuid,text)') is null or to_regprocedure('public.fleet_cargo_basis(uuid,text)') is null
     or to_regclass('public.company_hqs') is null
     or not exists (select 1 from public.world_config where key = 'chart_fog_enabled')
     or not exists (select 1 from public.world_config where key = 'chart_hq_nm') then
    raise exception '0563 refuses: the fog (0526, 0540), the price authority (0170), the stored miles or the one fleet state (0448) is not in this world';
  end if;
  create temp table pre_0563 on commit drop as
    select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) as fns,
           (select md5(string_agg(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text, ',' order by q.oid::regprocedure::text))
              from pg_proc q where q.oid in ('voyage.settle(uuid,timestamp with time zone)'::regprocedure, 'voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)'::regprocedure,
                                             'public.client_rpc_entry_points()'::regprocedure)) as meta,
           (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) as cfg
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
       and p.oid not in ('voyage.settle(uuid,timestamp with time zone)'::regprocedure, 'voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)'::regprocedure,
                         'public.client_rpc_entry_points()'::regprocedure);
end
$g$;

-- ── 1. THE KNOBS ──
insert into public.world_config (key, value, description) values
  ('seen_prices_enabled', 'false'::jsonb,
   '0563: THE SWITCH (the owner''s). true: a company''s fleet notes the prices of the harbour she calls at and of the nearest harbours in her light at every arrival and departure (public.seen_prices_mark, public.seen_prices), world.good_prices serves one good across the cities she knows a price of (live in her light, else the last seen with its age), and a company may pin goods (cmd.pin_good, world.pins). false: nothing is written, the reads are {"on": false} and the door refuses.'),
  ('seen_price_cities', to_jsonb(8),
   '0563: how many harbours one arrival or departure notes: the harbour she calls at first, then the nearest harbours within her sight of it (public.chart_sight_nm). 0: nothing is noted.'),
  ('seen_price_keep_days', to_jsonb(14),
   '0563: how many REAL days a seen price is kept and served. A company''s older rows are deleted at her next arrival or departure, and world.good_prices never serves one.'),
  ('pin_cap', to_jsonb(12),
   '0563: how many goods a company may pin (cmd.pin_good). A pinned good is noted by her fleets at every call.');

-- ── 2. THE TABLES ──
-- retention: seen_price_keep_days (14 real days): a company's rows older than it are deleted at her next arrival or departure (public.seen_prices_mark), and no read serves them
create table public.seen_prices (
  player_id uuid          not null,
  good_id   uuid          not null,
  port_id   uuid          not null,
  ask       numeric(12,2),
  bid       numeric(12,2),
  seen_at   timestamptz   not null,
  primary key (player_id, good_id, port_id),
  check (ask is not null or bid is not null)
);
alter table public.seen_prices enable row level security;
revoke all on table public.seen_prices from public, anon, authenticated;
comment on table public.seen_prices is
  '0563: the last price a fleet of a company saw of one good at one harbour: `ask` what the city asked (null where it does not sell the good), `bid` what it paid, `seen_at` when. '
  'One row a company a harbour a good, overwritten in place by public.seen_prices_mark at her arrivals and departures; kept seen_price_keep_days. Merchants keep none. '
  'No foreign key on purpose: one would lock public.players, public.ports and public.goods. Read by world.good_prices. No client reads or writes it.';

-- retention: none, bounded by pin_cap (12) rows a company
create table public.company_pins (
  player_id uuid        not null,
  good_id   uuid        not null,
  pinned_at timestamptz not null default now(),
  primary key (player_id, good_id)
);
alter table public.company_pins enable row level security;
revoke all on table public.company_pins from public, anon, authenticated;
comment on table public.company_pins is
  '0563: the goods a company has pinned (at most pin_cap). Written by cmd.pin_good only; read by world.pins, world.good_prices and public.seen_prices_mark (her fleets note a pinned good wherever they call). '
  'No foreign key on purpose: one would lock public.players and public.goods. No client reads or writes it.';

-- ── 3. THE RULES ──
create function public.seen_prices_on()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0563: THE SWITCH, read once: world_config seen_prices_enabled.
  select coalesce(public.wc('seen_prices_enabled') = 'true'::jsonb, false)
$body$;

create function public.price_shown(p_port uuid, p_good uuid, out ask numeric, out bid numeric)
returns record
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0563: A PAIR'S LISTED PRICE, THE ONE READING the note (public.seen_prices_mark) and the read (world.good_prices) share: world.price's own
-- two sides (the one price authority; nothing is computed here). `ask` only where the city sells the good (public.port_offers: a price
-- nobody can buy at is not a price, 0061); neither side where its culture refuses the good (public.culture_refuses: the market's own
-- `available`); both null where the harbour holds no market row for it. Writes nothing.
declare
  v_culture text;
  v_mask    text[];
  q         record;
begin
  select p.culture, g.culture_mask into v_culture, v_mask
    from public.port_goods pg
    join public.ports p on p.id = pg.port_id
    join public.goods g on g.id = pg.good_id
   where pg.port_id = p_port and pg.good_id = p_good;
  if not found or public.culture_refuses(v_culture, v_mask) then
    return;
  end if;
  select pr.ask, pr.bid into q from world.price(p_port, p_good) pr;
  ask := case when public.port_offers(p_port, p_good) then q.ask end;
  bid := q.bid;
end
$body$;

create function public.price_light(p_player uuid)
returns table (port_id uuid)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0563: THE HARBOURS IN HER LIGHT, THE ONE RULE for prices (the owner's decision 2: "live for cities in her fleets' light and round her
-- HQ"). With the fog dark (chart_fog_enabled false) the map hides nothing: every harbour. Lit: the harbours within public.chart_sight_nm
-- (0526: the circle the map clears round a fleet) of where one of her fleets is now - her berth, her place on the voyage under way
-- (voyage.position), or where she lies at anchor - and those within chart_hq_nm (0540) of one of her HQ cities (public.company_hqs, the
-- one list). Distances are the sea's own (voyage.gc_distance_nm) to the harbour's coordinate, as the map measures them. Writes nothing.
declare
  v_now   timestamptz := now();
  v_sight float8;
  v_hq    float8;
begin
  if public.wc('chart_fog_enabled') is distinct from 'true'::jsonb then
    return query select p.id from public.ports p where p.kind = 'HARBOUR';
    return;
  end if;
  v_sight := public.chart_sight_nm(p_player);
  v_hq    := greatest(0, coalesce(public.wc_num('chart_hq_nm'), 0));
  return query
  with eyes as materialized (
    -- in a berth
    select p.lat::float8 as lat, p.lon::float8 as lon, v_sight as nm
      from public.fleets f join public.ports p on p.id = f.port_id
     where f.player_id = p_player
    union all
    -- on the voyage under way
    select pos.lat::float8, pos.lon::float8, v_sight
      from public.fleets f
     cross join lateral (select v.id from public.voyages v where v.fleet_id = f.id and v.status = 'SAILING' order by v.departed_at desc limit 1) v
     cross join lateral voyage.position(v.id, v_now) pos
     where f.player_id = p_player and f.port_id is null
    union all
    -- at anchor at sea
    select f.lat::float8, f.lon::float8, v_sight
      from public.fleets f
     where f.player_id = p_player and f.port_id is null and f.lat is not null and f.lon is not null
    union all
    -- her HQ cities
    select p.lat::float8, p.lon::float8, v_hq
      from public.company_hqs h join public.ports p on p.id = h.port_id
     where h.player_id = p_player
  )
  select p.id
    from public.ports p
   where p.kind = 'HARBOUR'
     and exists (select 1 from eyes e
                  where e.lat is not null and e.lon is not null
                    and voyage.gc_distance_nm(e.lat, e.lon, p.lat::float8, p.lon::float8) <= e.nm);
end
$body$;

create function public.seen_prices_mark(p_player uuid, p_port uuid, p_at timestamptz)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0563: WHAT HER FLEET SEES AT A CALL, THE STORE'S ONE WRITE: called once per arrival (voyage.settle's arrival arm) and once per departure
-- (voyage.depart) of a company's fleet, never per step or per day at sea. Dark: nothing after one knob read. No harbour, a merchant or
-- nobody: nothing after one probe. Lit, a company at a harbour: the harbour itself and the nearest harbours within her sight of it
-- (public.chart_sight_nm), seen_price_cities in all; of each, the goods it sells (public.port_offered_goods), the goods aboard any of her
-- ships, and her pinned goods (public.company_pins); each pair's listed price (public.price_shown, the one reading) is written over her
-- row with p_at (a newer row is left alone). Her rows older than seen_price_keep_days are deleted. Never raises: a fault is a warning,
-- so an arrival or a departure never fails here.
declare
  v_cap  int;
  v_keep numeric;
begin
  if not public.seen_prices_on() then
    return;
  end if;
  if p_player is null or p_port is null or p_at is null
     or coalesce((select pl.is_npc from public.players pl where pl.id = p_player), true) then
    return;
  end if;
  begin
    v_cap  := greatest(0, coalesce(public.wc_int('seen_price_cities'), 0));
    v_keep := greatest(0, coalesce(public.wc_num('seen_price_keep_days'), 0));
    delete from public.seen_prices s
     where s.player_id = p_player and s.seen_at < p_at - make_interval(secs => (v_keep * 86400)::double precision);
    if v_cap < 1 or not exists (select 1 from public.ports o where o.id = p_port and o.kind = 'HARBOUR') then
      return;
    end if;
    insert into public.seen_prices (player_id, good_id, port_id, ask, bid, seen_at)
    with sight as materialized (
      select public.chart_sight_nm(p_player)::float8 as nm
    ), near as materialized (
      select q.id
        from public.ports o
        join public.ports q on q.kind = 'HARBOUR'
       cross join sight
       cross join lateral (select case when q.id = o.id then 0::float8
                                       else voyage.gc_distance_nm(o.lat::float8, o.lon::float8, q.lat::float8, q.lon::float8) end as nm) d
       where o.id = p_port and (q.id = o.id or d.nm <= sight.nm)
       order by (q.id = o.id) desc, d.nm, q.code
       limit v_cap
    ), watched as materialized (
      select g.id as good_id
        from public.ships s
       cross join lateral jsonb_each(s.cargo) e
        join public.goods g on g.code = e.key
       where s.player_id = p_player and jsonb_typeof(e.value) = 'number' and (e.value::text)::numeric > 0
      union
      select k.good_id from public.company_pins k where k.player_id = p_player
    ), pairs as materialized (
      select n.id as port_id, w.good_id from near n cross join watched w
      union
      select n.id, o.good_id from near n cross join lateral public.port_offered_goods(n.id) o
    )
    select p_player, x.good_id, x.port_id, pr.ask, pr.bid, p_at
      from pairs x
     cross join lateral public.price_shown(x.port_id, x.good_id) pr
     where pr.ask is not null or pr.bid is not null
    on conflict (player_id, good_id, port_id) do update
      set ask = excluded.ask, bid = excluded.bid, seen_at = excluded.seen_at
      where public.seen_prices.seen_at <= excluded.seen_at;
  exception when others then
    raise warning 'seen_prices_mark: % at % was not noted (SQLSTATE %: %)', p_player, p_port, sqlstate, sqlerrm;
  end;
end
$body$;

create function world.good_prices(p_good uuid, p_fleet uuid default null, p_sort text default 'profit')
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0563: ONE GOOD ACROSS THE CITIES SHE KNOWS A PRICE OF (owner row 406, Leg 3; his decision 2: SEEN PRICES). Dark: {"on": false}.
-- Lit: {on, good: {id, code, name}, pinned, fleet, held, sort, sorted_by, fog, keep_days, rows, clock: {now}}. A row is a harbour:
--   port, port_id, name;
--   buy    what the city asks a unit (null: it does not sell the good);   sell   what it pays a unit;
--   live   true: the harbour is in her light now (public.price_light) and the two prices are the market's now (public.price_shown);
--          false: they are the last a fleet of hers saw (public.seen_prices), `seen_at` says when and `age_s` how many real seconds ago
--          (a live row: seen_at null, age_s 0). A seen price older than seen_price_keep_days is not served.
--   fleet  the fleet the next four figures are for: p_fleet when named; else, of her fleets that carry the good (all of them when
--          none does), the one soonest there. Null: none of them can name a time (then units and paid are those of the one carrying most).
--   nm, seconds   the stored sailed miles between the two harbours (voyage.reach_from: the direct course, no passage search) and
--          the least real seconds to be there: what is left of her voyage under way, then those miles at her speed now
--          (voyage.fleet_speed, time_compression). Resupply calls, a sea shut to her and the stay in port are NOT in it: the Send sheet
--          is the authority for a trip. Null for a fleet at anchor at sea, in a battle, laid up or wrecked, and for a harbour no stored
--          course reaches.
--   units, paid   what that fleet carries of the good, and its cost a unit (null: no cost on record);
--   profit units x (sell - paid), rounded: AT THE LISTED PRICE. Not the sale's bill (world.quote walks the price down a large hold, and
--          the profit tax, dock fee and wages are the Sell sheet's). Null with nothing aboard, no cost on record or no sell price.
--   best_sell   the one row with the highest profit (the highest sell price when no row has a profit);   best_buy   the lowest buy.
-- p_sort: profit (highest first), near (soonest first), price (`sorted_by` sell: the highest sell first, when she carries the good;
-- else buy: the lowest buy first). Identity is the JWT's; a fleet not hers E_NOT_YOURS. Reads; writes nothing; steps no clock.
declare
  v_me   uuid := public.current_player_id();
  g      public.goods%rowtype;
  v_now  timestamptz := now();
  v_tc   numeric;
  v_keep numeric;
  v_sort text := coalesce(p_sort, 'profit');
  v_held numeric;
  v_by   text;
  v_rows jsonb;
begin
  if not public.seen_prices_on() then
    return jsonb_build_object('on', false);
  end if;
  if v_me is null then
    raise exception 'E_NO_PLAYER: there is no company signed in' using errcode = 'P0001';
  end if;
  if p_fleet is not null and not exists (select 1 from public.fleets f where f.id = p_fleet and f.player_id = v_me) then
    raise exception 'E_NOT_YOURS: that is not your fleet' using errcode = 'P0001';
  end if;
  select * into g from public.goods where id = p_good;
  if g.id is null then
    raise exception 'E_NO_SUCH_GOOD: there is no such good' using errcode = 'P0001';
  end if;
  if v_sort not in ('profit', 'near', 'price') then
    raise exception 'E_BAD_SORT: sort by profit, near or price' using errcode = 'P0001';
  end if;
  v_tc   := public.wc_num('time_compression');
  v_keep := greatest(0, coalesce(public.wc_num('seen_price_keep_days'), 0));
  select coalesce(sum(public.fleet_cargo_qty(f.id, g.code)), 0) into v_held
    from public.fleets f where f.player_id = v_me and (p_fleet is null or f.id = p_fleet);
  v_by := case when v_sort <> 'price' then v_sort when v_held > 0 then 'sell' else 'buy' end;

  with fl as materialized (
    -- her fleets (the one named), what each carries of the good, and its state by the one rule (public.fleet_state)
    select f.id, f.port_id, public.fleet_state(f.id) as state,
           public.fleet_cargo_qty(f.id, g.code) as units, public.fleet_cargo_basis(f.id, g.code) as paid
      from public.fleets f
     where f.player_id = v_me and (p_fleet is null or f.id = p_fleet)
  ), cand as materialized (
    -- the fleets a row may name: the one named; else those carrying the good, or all of them when none does
    select fl.id, fl.units, fl.paid,
           case when fl.state in ('port', 'sea') then voyage.fleet_speed(fl.id) end as speed,
           case when fl.port_id is not null then fl.port_id else v.dest_port_id end as origin,
           case when fl.port_id is not null then 0 else greatest(0, extract(epoch from v.eta - v_now)) end::numeric as lead_s
      from fl
      left join lateral (select y.dest_port_id, y.eta from public.voyages y
                          where y.fleet_id = fl.id and y.status = 'SAILING' order by y.departed_at desc limit 1) v on fl.port_id is null
     where p_fleet is not null or v_held = 0 or fl.units > 0
  ), away as materialized (
    -- each such fleet to each harbour: the stored miles from where her passages run (her berth, or the harbour she is bound for)
    select c.id as fleet_id, c.units, c.paid, r.port_id, r.nm,
           c.lead_s + r.nm / c.speed * 3600 / v_tc as secs
      from cand c
     cross join lateral (select rf.port_id, rf.nm from voyage.reach_from(c.origin) rf
                         union all
                         select c.origin, 0::numeric) r
     where c.origin is not null and c.speed > 0 and v_tc > 0
  ), most as materialized (
    select c.units, c.paid from cand c order by c.units desc, c.id limit 1
  ), lit as materialized (
    select l.port_id from public.price_light(v_me) l
  ), priced as materialized (
    select lit.port_id, pr.ask, pr.bid, true as live, null::timestamptz as seen_at
      from lit
     cross join lateral public.price_shown(lit.port_id, p_good) pr
     where pr.ask is not null or pr.bid is not null
    union all
    select s.port_id, s.ask, s.bid, false, s.seen_at
      from public.seen_prices s
     where s.player_id = v_me and s.good_id = p_good
       and s.seen_at >= v_now - make_interval(secs => (v_keep * 86400)::double precision)
       and s.port_id not in (select lit.port_id from lit)
  ), line as materialized (
    select q.port_id, p.code, p.name, q.ask, q.bid, q.live, q.seen_at,
           a.fleet_id, a.nm, a.secs,
           case when a.fleet_id is not null then a.units else m.units end as units,
           case when a.fleet_id is not null then a.paid else m.paid end as paid
      from priced q
      join public.ports p on p.id = q.port_id and p.kind = 'HARBOUR'
      left join lateral (select w.fleet_id, w.nm, w.secs, w.units, w.paid from away w
                          where w.port_id = q.port_id order by w.secs, w.fleet_id limit 1) a on true
      left join most m on true
  ), fig as materialized (
    select l.*,
           case when l.units > 0 and l.paid is not null and l.bid is not null then round(l.units * (l.bid - l.paid)) end as profit
      from line l
  ), marked as (
    select f.*,
           f.bid is not null and row_number() over (order by f.profit desc nulls last, f.bid desc nulls last, f.code) = 1 as best_sell,
           f.ask is not null and row_number() over (order by f.ask asc nulls last, f.code) = 1 as best_buy
      from fig f
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'port', m.code, 'port_id', m.port_id, 'name', m.name,
           'buy', m.ask, 'sell', m.bid,
           'live', m.live, 'seen_at', m.seen_at,
           'age_s', case when m.live then 0 else greatest(0, round(extract(epoch from v_now - m.seen_at))) end,
           'fleet', m.fleet_id, 'nm', round(m.nm), 'seconds', round(m.secs),
           'units', coalesce(m.units, 0), 'paid', round(m.paid, 2), 'profit', m.profit,
           'best_buy', m.best_buy, 'best_sell', m.best_sell)
           order by case when v_by = 'profit' then -m.profit end asc nulls last,
                    case when v_by in ('profit', 'sell') then -m.bid end asc nulls last,
                    case when v_by = 'near' then m.secs end asc nulls last,
                    case when v_by = 'buy' then m.ask end asc nulls last,
                    m.code), '[]'::jsonb)
    into v_rows
    from marked m;

  return jsonb_build_object(
    'on', true,
    'good', jsonb_build_object('id', g.id, 'code', g.code, 'name', g.name),
    'pinned', exists (select 1 from public.company_pins k where k.player_id = v_me and k.good_id = p_good),
    'fleet', p_fleet,
    'held', v_held,
    'sort', v_sort,
    'sorted_by', v_by,
    'fog', public.wc('chart_fog_enabled') = 'true'::jsonb,
    'keep_days', v_keep,
    'rows', v_rows,
    'clock', jsonb_build_object('now', v_now));
end
$body$;

create function world.pins()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0563: HER PINNED GOODS (owner row 406, Leg 3: "Pin a good"). Dark: {"on": false}. Lit, signed out or a merchant: {on, company: false}.
-- Lit, her company: {on, company: true, cap, goods: [{good_id, code, name, pinned_at}]}, the newest pin first. Writes nothing.
declare
  v_me uuid := public.current_player_id();
begin
  if not public.seen_prices_on() then
    return jsonb_build_object('on', false);
  end if;
  if v_me is null or coalesce((select pl.is_npc from public.players pl where pl.id = v_me), true) then
    return jsonb_build_object('on', true, 'company', false);
  end if;
  return jsonb_build_object(
    'on', true,
    'company', true,
    'cap', greatest(0, coalesce(public.wc_int('pin_cap'), 0)),
    'goods', (select coalesce(jsonb_agg(jsonb_build_object('good_id', g.id, 'code', g.code, 'name', g.name, 'pinned_at', k.pinned_at)
                                        order by k.pinned_at desc, g.code), '[]'::jsonb)
                from public.company_pins k join public.goods g on g.id = k.good_id
               where k.player_id = v_me));
end
$body$;

create function cmd.pin_good(p_good uuid, p_on boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0563: PIN A GOOD, OR TAKE ITS PIN OFF (one press). A pinned good is noted by her fleets at every call from then on
-- (public.seen_prices_mark). {ok, good, pinned, pins} (pins: how many she holds now) or the refusal envelope: E_NO_HOUSE, E_NOT_IN_USE
-- (the switch off), E_NO_SUCH_GOOD, E_PIN_FULL (figures {cap}). Pinning a pinned good, or unpinning one that is not, changes nothing.
declare
  v_player uuid := public.current_player_id();
  v_cap    int;
  v_det    text;
begin
  if v_player is null then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_HOUSE', 'error_message', 'Found a house first.', 'fixes', '[]'::jsonb);
  end if;
  begin
    if not public.seen_prices_on() then
      perform cmd.refuse('E_NOT_IN_USE', 'pinned goods are not in use yet');
    end if;
    if p_good is null or not exists (select 1 from public.goods g where g.id = p_good) then
      perform cmd.refuse('E_NO_SUCH_GOOD', 'there is no such good');
    end if;
    if coalesce(p_on, true) then
      v_cap := greatest(0, coalesce(public.wc_int('pin_cap'), 0));
      -- her pins are counted under a lock on her own row, so two presses at once cannot pass the cap together
      perform 1 from public.players pl where pl.id = v_player for update;
      if not exists (select 1 from public.company_pins k where k.player_id = v_player and k.good_id = p_good)
         and (select count(*) from public.company_pins k where k.player_id = v_player) >= v_cap then
        perform cmd.refuse('E_PIN_FULL', format('you can pin %s goods; take one off first', v_cap), jsonb_build_object('cap', v_cap));
      end if;
      insert into public.company_pins (player_id, good_id) values (v_player, p_good)
      on conflict (player_id, good_id) do nothing;
    else
      delete from public.company_pins k where k.player_id = v_player and k.good_id = p_good;
    end if;
    return jsonb_build_object('ok', true, 'good', p_good, 'pinned', coalesce(p_on, true),
                              'pins', (select count(*) from public.company_pins k where k.player_id = v_player));
  exception when others then
    if sqlerrm !~ '^E_[A-Z0-9_]+:' then raise; end if;
    get stacked diagnostics v_det = pg_exception_detail;
    return cmd.refused_envelope(sqlerrm, v_det);
  end;
end
$body$;

-- grants: the two reads and the door for a signed-in client alone; every core server only (service_role too: the platform grants execute by default)
revoke all on function public.seen_prices_on() from public, anon, authenticated, service_role;
revoke all on function public.price_shown(uuid, uuid) from public, anon, authenticated, service_role;
revoke all on function public.price_light(uuid) from public, anon, authenticated, service_role;
revoke all on function public.seen_prices_mark(uuid, uuid, timestamptz) from public, anon, authenticated, service_role;
revoke all on function world.good_prices(uuid, uuid, text) from public, anon, service_role;
revoke all on function world.pins() from public, anon, service_role;
revoke all on function cmd.pin_good(uuid, boolean) from public, anon, service_role;
grant execute on function world.good_prices(uuid, uuid, text) to authenticated;
grant execute on function world.pins() to authenticated;
grant execute on function cmd.pin_good(uuid, boolean) to authenticated;
comment on function world.good_prices(uuid, uuid, text) is
  '0563: one good across the cities she knows a price of: live in her light, else the last a fleet of hers saw with its age; time away (stored miles over her speed), profit on her hold at the listed price, best marked; sort profit, near or price. Dark {"on": false}. A read; no player id.';
comment on function world.pins() is
  '0563: her pinned goods and the cap. Dark {"on": false}. A read; no argument, no player id.';
comment on function cmd.pin_good(uuid, boolean) is
  '0563: pin a good or take its pin off (at most pin_cap). Dark E_NOT_IN_USE. No player id.';

-- ── 4. THE HUNKS, THE SELF-ASSERT AND THE PROBE ──
do $m$
declare
  c_hunked constant text[] := array['voyage.settle(uuid,timestamp with time zone)', 'voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)',
                                    'public.client_rpc_entry_points()'];
  c_server constant text[] := array['public.seen_prices_on()', 'public.price_shown(uuid,uuid)', 'public.price_light(uuid)',
                                    'public.seen_prices_mark(uuid,uuid,timestamp with time zone)'];
  c_doors  constant text[] := array['world.good_prices(uuid,uuid,text)', 'world.pins()', 'cmd.pin_good(uuid,boolean)'];
  c_keys   constant text[] := array['seen_prices_enabled', 'seen_price_cities', 'seen_price_keep_days', 'pin_cap'];
  c_ua     constant uuid := '00000000-0563-4000-8000-000000000001';
  c_ub     constant uuid := '00000000-0563-4000-8000-000000000002';
  v_t0     timestamptz := clock_timestamp();
  v_t      timestamptz;
  v_h      record;
  x        record;
  v_def    text;
  v_pre    text;
  v_n      int;
  v_a      uuid;
  v_b      uuid;
  v_fa     uuid;
  v_fb     uuid;
  v_lis    uuid;
  v_far    uuid;
  v_good   uuid;
  v_code   text;
  v_pin    uuid;
  v_pin2   uuid;
  v_dep    timestamptz;
  v_voy    uuid;
  v_r      jsonb;
  v_row    jsonb;
  v_p      record;
  v_s      record;
  v_speed  numeric;
  v_nm     numeric;
  v_ms     numeric;
  v_ms_mark numeric;
  v_rows0  int;
  v_ports  int;
  v_live   int;
  v_npc    uuid;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── THE HUNKS (each OLD text once in the live body; each reverses) ──
  create temp table hunks_0563 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0563 values
  ('voyage.settle(uuid,timestamp with time zone)', 1,
$h$    perform public.chart_mark(f.player_id, v.id);
$h$,
$h$    perform public.chart_mark(f.player_id, v.id);
    -- 0563: what she sees at this call: the prices of the harbour she made and of the nearest in her light (nothing dark, for a merchant, or at no harbour; never raises)
    perform public.seen_prices_mark(f.player_id, v.dest_port_id, v.eta);
$h$),
  ('voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)', 1,
$h$    perform public.sea_choice_plan(v_voyage, p_at);   -- 0486: does this long trip meet a storm, a wreck or a strange sail? (dark: one knob read; never raises)
$h$,
$h$    perform public.sea_choice_plan(v_voyage, p_at);   -- 0486: does this long trip meet a storm, a wreck or a strange sail? (dark: one knob read; never raises)
    perform public.seen_prices_mark(v_player, p_origin_port, p_at);   -- 0563: the last prices she saw of the harbour she leaves and the nearest in her light (dark: one knob read; never raises)
$h$),
  ('public.client_rpc_entry_points()', 1,
$h$      ('world',       'watchlist',             'uuid'),$h$,
$h$      ('world',       'watchlist',             'uuid'),
      -- 0563: one good across the cities she knows a price of, her pinned goods, and the pin (dark: the reads {"on": false}, the door E_NOT_IN_USE)
      ('world',       'good_prices',           'uuid, uuid, text'),
      ('world',       'pins',                  ''),
      ('cmd',         'pin_good',              'uuid, boolean'),$h$);

  for v_h in select h.fn from hunks_0563 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0563 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0563 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0563 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0563 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0563 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── SELF-ASSERT: the catalog, the knobs, the doors ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_server || c_doors) u(q)))) is distinct from (select pre.fns from pre_0563 pre) then
    raise exception '0563 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text, ',' order by q.oid::regprocedure::text))
        from pg_proc q where q.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q))))
     is distinct from (select pre.meta from pre_0563 pre) then
    raise exception '0563 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c where c.key <> all (c_keys))
       is distinct from (select pre.cfg from pre_0563 pre)
     or public.wc('seen_prices_enabled') is distinct from 'false'::jsonb or public.seen_prices_on()
     or public.wc_int('seen_price_cities') <> 8 or public.wc_num('seen_price_keep_days') <> 14 or public.wc_int('pin_cap') <> 12 then
    raise exception '0563 self-assert FAIL: another knob moved, the switch is not dark, or a knob is not as written';
  end if;
  if (select count(*) from pg_proc p
       where p.oid = any ((array['public.seen_prices_on()', 'public.price_shown(uuid,uuid)', 'public.price_light(uuid)', 'world.good_prices(uuid,uuid,text)', 'world.pins()'])::regprocedure[]::oid[])
         and p.provolatile = 's') <> 5 then
    raise exception '0563 self-assert FAIL: a read is not STABLE';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e
       where (e.schema_name, e.function_name, e.arg_types) in (('world', 'good_prices', 'uuid, uuid, text'), ('world', 'pins', ''), ('cmd', 'pin_good', 'uuid, boolean'))
         and e.fn is not null and has_function_privilege('authenticated', e.fn, 'execute') and not has_function_privilege('anon', e.fn, 'execute')
         and not has_function_privilege('service_role', e.fn, 'execute')) <> 3
     or exists (select 1 from unnest(c_server) u(q)
                 where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                    or has_function_privilege('service_role', u.q::regprocedure, 'execute'))
     or has_table_privilege('authenticated', 'public.seen_prices', 'select,insert,update,delete') or has_table_privilege('anon', 'public.seen_prices', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.company_pins', 'select,insert,update,delete') or has_table_privilege('anon', 'public.company_pins', 'select,insert,update,delete')
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.seen_prices'::regclass)
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.company_pins'::regclass)
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0563 self-assert FAIL: a door is not registered for authenticated alone, a core is reachable by a client or service_role, or a table is';
  end if;

  -- ── THE PROBE, rolled back by a raised sentinel (its own two companies; only their rows are counted) ──
  begin
    select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    -- the founding is not what is judged: it is played with the economy open, so that no city's purse (prod's) can refuse it
    update public.world_config set value = 'false'::jsonb where key in ('economy_closed', 'city_treasury_enabled');
    v_a := public.new_house(c_ua, 'Casa dos Precos 0563', 'PRT');
    v_b := public.new_house(c_ub, 'Casa Alheia 0563', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    select f.id into v_fb from public.fleets f where f.player_id = v_b;
    -- the light is judged on her fleet alone: the fog lit, no HQ circle of hers
    update public.world_config set value = 'true'::jsonb where key = 'chart_fog_enabled';
    delete from public.company_hqs h where h.player_id in (v_a, v_b);
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null, busy_until = null, ready_at = null where id = v_fa;
    -- her cargo: a good Lisbon does not sell but pays for (so its seen row is there only because she carried it), 100 units at 5 a unit
    select g.id, g.code into v_good, v_code
      from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
     where not public.port_offers(v_lis, g.id) and (public.price_shown(v_lis, g.id)).bid > 0
     order by g.code limit 1;
    -- her pins: two more such goods
    select g.id into v_pin from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
     where not public.port_offers(v_lis, g.id) and g.id <> v_good and (public.price_shown(v_lis, g.id)).bid > 0 order by g.code limit 1;
    select g.id into v_pin2 from public.goods g where g.id not in (v_good, v_pin) order by g.code limit 1;
    -- a harbour far out of any sight of Lisbon that a stored course reaches
    select r.port_id, r.nm into v_far, v_nm
      from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
     where r.nm >= 1500 and (public.price_shown(r.port_id, v_good)).bid > 0
     order by r.nm, r.code limit 1;
    if v_good is null or v_pin is null or v_pin2 is null or v_far is null then
      raise exception '0563 self-assert FAIL: the world has no good Lisbon pays for without selling it, or no harbour 1,500 nm off';
    end if;
    update public.ships set cargo = jsonb_build_object(v_code, 100), cargo_basis = jsonb_build_object(v_code, 5) where fleet_id = v_fa;
    perform cmd.assume_identity(c_ua);

    -- (a) DARK: nothing is written, the reads are {"on": false}, the door refuses
    perform public.seen_prices_mark(v_a, v_lis, now());
    if exists (select 1 from public.seen_prices s where s.player_id = v_a)
       or world.good_prices(v_good, null, 'profit') is distinct from '{"on": false}'::jsonb
       or world.pins() is distinct from '{"on": false}'::jsonb
       or cmd.pin_good(v_pin, true)->>'error_code' is distinct from 'E_NOT_IN_USE'
       or exists (select 1 from public.company_pins k where k.player_id = v_a) then
      raise exception '0563 self-assert FAIL: dark, a price was noted, a read is not {"on": false}, or the pin door did not refuse';
    end if;

    update public.world_config set value = 'true'::jsonb where key = 'seen_prices_enabled';

    -- (b) LIT, IN HER LIGHT: Lisbon is live at world.price's own figures; every row is live and within her sight of Lisbon
    v_t := clock_timestamp();
    v_r := world.good_prices(v_good, null, 'profit');
    v_ms := round(extract(epoch from clock_timestamp() - v_t) * 1000, 1);
    select pr.ask, pr.bid into v_p from world.price(v_lis, v_good) pr;
    select e.r into v_row from jsonb_array_elements(v_r->'rows') e(r) where e.r->>'port' = 'LIS';
    v_speed := voyage.fleet_speed(v_fa);
    if (v_r->>'on')::boolean is not true or (v_r->>'fog')::boolean is not true or (v_r->>'pinned')::boolean or (v_r->>'held')::numeric <> 100
       or v_row is null or (v_row->>'live')::boolean is not true or v_row->>'seen_at' is not null or (v_row->>'age_s')::numeric <> 0
       or v_row->>'buy' is not null or (v_row->>'sell')::numeric is distinct from v_p.bid
       or (v_row->>'fleet')::uuid is distinct from v_fa or (v_row->>'nm')::numeric <> 0 or (v_row->>'seconds')::numeric <> 0
       or (v_row->>'units')::numeric <> 100 or (v_row->>'paid')::numeric <> 5
       or (v_row->>'profit')::numeric is distinct from round(100 * (v_p.bid - 5)) then
      raise exception '0563 self-assert FAIL: lit, Lisbon is not live at the market''s own price with her hold''s profit: % (world.price bid %)', v_row, v_p.bid;
    end if;
    if exists (select 1 from jsonb_array_elements(v_r->'rows') e(r) join public.ports p on p.id = (e.r->>'port_id')::uuid
                cross join (select o.lat, o.lon from public.ports o where o.id = v_lis) o
                where (e.r->>'live')::boolean is not true
                   or voyage.gc_distance_nm(o.lat::float8, o.lon::float8, p.lat::float8, p.lon::float8) > public.chart_sight_nm(v_a))
       or (select count(*) from jsonb_array_elements(v_r->'rows') e(r) where (e.r->>'best_sell')::boolean) <> 1
       or (select count(*) from jsonb_array_elements(v_r->'rows') e(r) where (e.r->>'best_buy')::boolean) > 1
       or (select count(*) from jsonb_array_elements(v_r->'rows')) <> (select count(distinct e.r->>'port') from jsonb_array_elements(v_r->'rows') e(r)) then
      raise exception '0563 self-assert FAIL: lit, a row is out of her light or not live, a harbour is listed twice, or the best is not one row: %', v_r->'rows';
    end if;
    v_live := jsonb_array_length(v_r->'rows');

    -- (c) THE PIN: kept, listed, capped; then her fleets note it
    if (cmd.pin_good(v_pin, true)->>'ok')::boolean is not true or (cmd.pin_good(v_pin, true)->>'pins')::int <> 1
       or cmd.pin_good(null, true)->>'error_code' is distinct from 'E_NO_SUCH_GOOD' then
      raise exception '0563 self-assert FAIL: a pin is not kept once, or no good was pinned';
    end if;
    -- (a read is STABLE: it sees what was written before its own statement began, so it is asked in the next one)
    if world.pins() #>> '{goods,0,good_id}' is distinct from v_pin::text or (world.pins()->>'cap')::int <> 12
       or (world.good_prices(v_pin, null, 'near')->>'pinned')::boolean is not true then
      raise exception '0563 self-assert FAIL: a pin is not listed and said by the read: %', world.pins();
    end if;
    update public.world_config set value = to_jsonb(1) where key = 'pin_cap';
    if cmd.pin_good(v_pin2, true)->>'error_code' is distinct from 'E_PIN_FULL' or (cmd.pin_good(v_pin, true)->>'ok')::boolean is not true then
      raise exception '0563 self-assert FAIL: the cap did not refuse a pin over it, or refused the pin she holds';
    end if;
    update public.world_config set value = to_jsonb(12) where key = 'pin_cap';
    if (cmd.pin_good(v_pin2, true)->>'pins')::int <> 2 or (cmd.pin_good(v_pin2, false)->>'pins')::int <> 1 or (cmd.pin_good(v_pin2, false)->>'pins')::int <> 1 then
      raise exception '0563 self-assert FAIL: a second pin was not kept, or taking it off did not remove it once';
    end if;

    -- (d) HER DEPARTURE THROUGH THE REAL DOOR'S CORE (voyage.depart): Lisbon and at most seen_price_cities harbours are noted, each within her sight
    v_dep := now() - interval '2 hours';
    v_t := clock_timestamp();
    v_voy := voyage.depart(v_fa, '[{"a": [38.6, -9.3], "b": [38.5, -9.4], "nm": 8}]'::jsonb, v_lis, null, v_dep);
    v_ms_mark := round(extract(epoch from clock_timestamp() - v_t) * 1000, 1);
    select count(*), count(distinct s.port_id) into v_rows0, v_ports from public.seen_prices s where s.player_id = v_a;
    select s.ask, s.bid, s.seen_at into v_s from public.seen_prices s where s.player_id = v_a and s.port_id = v_lis and s.good_id = v_good;
    if v_ports not between 1 and 8 or v_s.bid is distinct from v_p.bid or v_s.ask is not null or v_s.seen_at is distinct from v_dep
       or not exists (select 1 from public.seen_prices s where s.player_id = v_a and s.port_id = v_lis and s.good_id = v_pin)
       or exists (select 1 from public.port_offered_goods(v_lis) o
                   where not exists (select 1 from public.seen_prices s where s.player_id = v_a and s.port_id = v_lis and s.good_id = o.good_id and s.ask is not null))
       or exists (select 1 from public.seen_prices s join public.ports p on p.id = s.port_id
                   cross join (select o.lat, o.lon from public.ports o where o.id = v_lis) o
                   where s.player_id = v_a
                     and (p.kind <> 'HARBOUR' or voyage.gc_distance_nm(o.lat::float8, o.lon::float8, p.lat::float8, p.lon::float8) > public.chart_sight_nm(v_a)))
       or exists (select 1 from public.seen_prices s where s.player_id = v_a and s.seen_at is distinct from v_dep)
       or exists (select 1 from public.seen_prices s where s.player_id = v_b) then
      raise exception '0563 self-assert FAIL: her departure did not note Lisbon (its sold goods, her cargo, her pin) and only harbours in her sight: % rows at % harbours, Lisbon %', v_rows0, v_ports, v_s;
    end if;
    update public.world_config set value = to_jsonb(1) where key = 'seen_price_cities';
    delete from public.seen_prices s where s.player_id = v_a;
    perform public.seen_prices_mark(v_a, v_lis, v_dep);
    if (select count(distinct s.port_id) from public.seen_prices s where s.player_id = v_a) <> 1
       or exists (select 1 from public.seen_prices s where s.player_id = v_a and s.port_id <> v_lis) then
      raise exception '0563 self-assert FAIL: at one city a note, more than the harbour she called at was noted';
    end if;
    update public.world_config set value = to_jsonb(8) where key = 'seen_price_cities';
    perform public.seen_prices_mark(v_a, v_lis, v_dep);

    -- (e) SHE HAS LEFT: her fleet lies far away, the market at Lisbon has moved, and Lisbon is served at the SEEN price with its age
    update public.voyages set status = 'ARRIVED' where id = v_voy;
    update public.fleets set status = 'DOCKED', port_id = v_far, lat = null, lon = null, busy_until = null, ready_at = null where id = v_fa;
    update public.port_goods set stock = stock * 3 + 50 where port_id = v_lis and good_id = v_good;
    select pr.ask, pr.bid into v_p from world.price(v_lis, v_good) pr;
    v_r := world.good_prices(v_good, v_fa, 'near');
    select e.r into v_row from jsonb_array_elements(v_r->'rows') e(r) where e.r->>'port' = 'LIS';
    if v_p.bid is not distinct from v_s.bid then
      raise exception '0563 self-assert FAIL: the probe did not move Lisbon''s market (bid % both times)', v_p.bid;
    end if;
    if v_row is null or (v_row->>'live')::boolean or (v_row->>'sell')::numeric is distinct from v_s.bid
       or (v_row->>'seen_at')::timestamptz is distinct from v_dep or (v_row->>'age_s')::numeric not between 7199 and 7260
       or (v_row->>'nm')::numeric is distinct from round(v_nm)
       or abs((v_row->>'seconds')::numeric - round(v_nm / v_speed * 3600 / public.wc_num('time_compression'))) > 1
       or (v_row->>'profit')::numeric is distinct from round(100 * (v_s.bid - 5))
       or (v_r->>'fleet')::uuid is distinct from v_fa or v_r->>'sorted_by' <> 'near' then
      raise exception '0563 self-assert FAIL: a harbour she left is not served at the price she saw, with its age and the stored miles over her speed: % (seen %, now %, % nm at % kn)', v_row, v_s.bid, v_p.bid, v_nm, v_speed;
    end if;
    -- where she lies now is live at the market's own price, first by time, and no harbour is both live and seen
    select pr.ask, pr.bid into v_p from world.price(v_far, v_good) pr;
    if v_r #>> '{rows,0,port_id}' is distinct from v_far::text or (v_r #>> '{rows,0,live}')::boolean is not true
       or (v_r #>> '{rows,0,sell}')::numeric is distinct from v_p.bid or (v_r #>> '{rows,0,seconds}')::numeric <> 0
       or (select count(*) from jsonb_array_elements(v_r->'rows')) <> (select count(distinct e.r->>'port') from jsonb_array_elements(v_r->'rows') e(r))
       or exists (select 1 from (select (e.r->>'seconds')::numeric as s, lag((e.r->>'seconds')::numeric) over (order by e.i) as prev
                                   from jsonb_array_elements(v_r->'rows') with ordinality e(r, i)) q where q.s < q.prev) then
      raise exception '0563 self-assert FAIL: where she lies is not live and first by time, a harbour is listed twice, or near is not in order: %', v_r->'rows';
    end if;
    -- the sorts: profit highest first; price (she carries it) the highest sell first
    v_r := world.good_prices(v_good, v_fa, 'profit');
    if exists (select 1 from (select (e.r->>'profit')::numeric as s, lag((e.r->>'profit')::numeric) over (order by e.i) as prev
                                from jsonb_array_elements(v_r->'rows') with ordinality e(r, i)) q where q.s > q.prev)
       or (v_r #>> '{rows,0,best_sell}')::boolean is not true then
      raise exception '0563 self-assert FAIL: profit is not highest first with the best marked: %', v_r->'rows';
    end if;
    v_r := world.good_prices(v_good, v_fa, 'price');
    if v_r->>'sorted_by' <> 'sell'
       or exists (select 1 from (select (e.r->>'sell')::numeric as s, lag((e.r->>'sell')::numeric) over (order by e.i) as prev
                                   from jsonb_array_elements(v_r->'rows') with ordinality e(r, i)) q where q.s > q.prev) then
      raise exception '0563 self-assert FAIL: price, carrying the good, is not the highest sell first: %', v_r->'rows';
    end if;
    begin
      perform world.good_prices(v_good, v_fa, 'cheap');
      raise exception '0563 self-assert FAIL: an unknown sort was answered';
    exception when sqlstate 'P0001' then
      if sqlerrm !~ '^E_BAD_SORT' then raise; end if;
    end;

    -- (f) AN OLD PRICE is not served, and her next note deletes it
    update public.seen_prices s set seen_at = now() - interval '15 days' where s.player_id = v_a and s.port_id = v_lis and s.good_id = v_good;
    v_r := world.good_prices(v_good, v_fa, 'near');
    if exists (select 1 from jsonb_array_elements(v_r->'rows') e(r) where e.r->>'port' = 'LIS') then
      raise exception '0563 self-assert FAIL: a price seen 15 days ago was served';
    end if;
    perform public.seen_prices_mark(v_a, v_far, now());
    if exists (select 1 from public.seen_prices s where s.player_id = v_a and s.seen_at < now() - interval '14 days')
       or not exists (select 1 from public.seen_prices s where s.player_id = v_a and s.port_id = v_far and s.good_id = v_good) then
      raise exception '0563 self-assert FAIL: her next note did not delete her old rows, or did not note where she called';
    end if;

    -- (g) ANOTHER COMPANY, A MERCHANT, NOBODY: nothing of hers is served or written
    begin
      perform world.good_prices(v_good, v_fb, 'profit');
      raise exception '0563 self-assert FAIL: another company''s fleet was answered';
    exception when sqlstate 'P0001' then
      if sqlerrm !~ '^E_NOT_YOURS' then raise; end if;
    end;
    select n.id into v_npc from public.players n where n.is_npc order by n.id limit 1;
    if v_npc is not null then
      perform public.seen_prices_mark(v_npc, v_lis, now());
    end if;
    perform public.seen_prices_mark(null, v_lis, now());
    perform public.seen_prices_mark(v_a, null, now());
    if exists (select 1 from public.seen_prices s where s.player_id is distinct from v_a) then
      raise exception '0563 self-assert FAIL: a merchant, nobody or another company was noted';
    end if;
    raise exception using errcode = 'ZX563', message = 'PROBE_ROLLBACK_0563';
  exception when sqlstate 'ZX563' then null;
  end;

  if exists (select 1 from public.players p where p.auth_uid in (c_ua, c_ub))
     or exists (select 1 from public.seen_prices) or exists (select 1 from public.company_pins)
     or public.wc('seen_prices_enabled') is distinct from 'false'::jsonb or public.wc_int('seen_price_cities') <> 8 or public.wc_int('pin_cap') <> 12
     or (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c where c.key <> all (c_keys))
          is distinct from (select pre.cfg from pre_0563 pre)
     or public.current_player_id() is not null then
    raise exception '0563 self-assert FAIL: the probe left something behind';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0563 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0563 self-assert ok: PRICES ARE WHAT HER FLEETS SAW (dark). 3 hunks once and reversing; no other function moved; the hunked bodies'' grants and volatility unmoved; four knobs added (the switch false; 8 harbours a note, 14 days kept, 12 pins), no other moved; two tables (no row), four cores server only, world.good_prices, world.pins and cmd.pin_good registered for authenticated alone. THE PROBE (rolled back): dark nothing noted, the reads {"on": false}, the door E_NOT_IN_USE; lit % harbour(s) live in her light of Lisbon at world.price''s own figures (the read % ms); a pin kept, capped and listed; her departure through voyage.depart noted % row(s) at % harbour(s) (the departure % ms); the harbour she left served at the price she saw with its age, % nm at % kn; near, profit and price in order, one best; a 15-day-old price not served and deleted at her next note; another company''s fleet E_NOT_YOURS; a merchant and nobody noted nothing. % ms.',
    v_live, v_ms, v_rows0, v_ports, v_ms_mark, round(v_nm), v_speed, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end
$m$;
