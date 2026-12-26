-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: one row, public.news_update('0597', ...): "A storm can cost a cargo: choose Shelter or Push on, on Send and at sea."
-- 0597 - STORM AHEAD  (the sea can cost her, and asks first: on the Send sheet before she sails, and on her fleet's row once a storm is
--        met; her standing answer is the default for a player who is away; the loss is told in her trip's profit)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-27: "keep going without my permissions, add and remove parts of the game for better experience. make it solid and
--   playable. fun ... make this game worthy." THE DESIGN: docs/design/worthy-2026-12-27.md slice 1 ("Storm ahead"); the measurements and
--   what the design had wrong: docs/dev-log/2026-12-27-storm-ahead.md.
-- WHAT WAS THERE (0486 choices at sea, 0554 standing answers; both lit on production), AND WHAT WAS WRONG WITH IT, READ IN THE BODIES:
--   1. THE ODDS SHOWN WERE NOT THE ODDS SETTLED. The Go sheet's read (world.sea_orders) took the danger from the CLIENT and held it to
--      1..5 (the client sent none: 1), so it printed Push on 82%. The departure (public.sea_choice_plan) read the danger frozen on her
--      legs (voyage.leg_danger), which is the sea's piracy figure, 0.12 to 0.45 in every European water: Push on was settled at 86 to 89%.
--   2. ONE ANSWER WAS ALWAYS BETTER. At those odds Push on loses 0.09 to 0.11 of the stake on average, Shelter a sure 0.25. Not a choice.
--   3. NOTHING WAS AT STAKE. The stake was a tenth of the cargo, never over 20,000, and only trips of 10 minutes or more met an event
--      (her trips are 3 to 14 minutes); 17 of 17 events on production were left to the safe default.
--   4. AN ANSWERED EVENT COULD NOT BE CHANGED: 0554 answered it at her departure and stopped serving it.
--   5. THE LOSS WAS IN NO TRIP FIGURE. SEA_LOSS is a ledger row of its own; the sale's trip_net (0474), the week's Earned (0583) and her
--      place in the week's race (0594: public.week_profit) are sums of trip_net, so a storm cost her coin and moved none of them.
-- WHAT THIS DOES (DECIDED BY DEFAULT; the owner may reverse any of it; every figure is a knob or one line of the one table):
--   ONE KIND: a company's trip meets a STORM or nothing (sea_choices_storm_only, new, true). A wreck and a strange sail stay in the table
--     and are not met: as built "Dive" has a positive expected coin with nothing risked, so one standing answer prints coin.
--   THE STORM'S DANGER IS HER HARBOURS' WATERS (public.storm_level(from, to), new, THE ONE READING): the higher authored danger level
--     (seas.danger_level, 1 home waters .. 5 deadly: the level the chart tells) of the sea she leaves and the sea she makes. Static: the
--     same figure when the sheet asks and when she sails. The table (public.sea_choice_options, the storm's two lines re-cut):
--       SHELTER  a sure -0.20 of the stake (was -0.25)
--       PUSH ON  the odds 0.89 - 0.07 x level (was 0.90 - 0.08 x a figure that was never a level): 82% in home waters, 75% at level 2,
--                68% at level 3, 61%, 54%; held: 0, else -0.80 of the stake.
--     So in home waters (level 1: the Channel, the Narrow Seas, the Baltic, the Adriatic) Push on loses less on average (0.144 against
--     0.20), in the North Atlantic, Biscay, the Aegean (level 2) the two are level on average (a sure 1 against 1 in 4 of losing 4) and
--     the question is how much she can afford to lose, and in the Mediterranean and beyond (level 3 and over) Shelter loses less. Both
--     answers are right somewhere, by figures the chart already shows.
--   THE STAKE: her cargo at cost times sea_choices_stake_pct, to sea_choices_stake_max. A cargo too small to reach sea_choices_stake_min
--     meets no storm (it used to be played for the floor: an empty hold lost 50).
--   WHO MEETS ONE: a company that has sold sea_choices_after_sales (new, 6) cargoes or more (public.storm_ready, new): her first quests
--     (her first cargo, her first buy, her first route) are sailed in peace. Quest progress is stored nowhere (0571: read from what she
--     did) and a route plan can be put off for ever, so the test is her sales, which cannot.
--   THE SHEET'S READ, RE-CUT (world.sea_orders(fleet, cargo, to): the third argument is now the CODE of the harbour she sails for; the
--     numeric one is dropped with its body): it works the level out itself, by the function the departure uses. {on, stake, chance,
--     min_s, level, kinds: [{kind, order, options}]}. Proof 291 holds the sheet's options against the event's, to the byte.
--   HER STANDING ANSWER IS THE DEFAULT, NOT THE END (three hunks): the event set at her departure still takes her fleet's standing answer
--     at once (0554: so a player who then closes the game was asked), and is now SERVED AS OPEN until her arrival (world.sea_choices),
--     from the moment she sails (sea_choices_appear_at 0); a press at sea (cmd.sea_choose) changes it and the record says by 'you'.
--   THE LOSS IS IN HER TRIP'S PROFIT (fleets.call_sea, new; public.sea_choice_settle, cmd.do_sell): the coin a choice at sea took is kept
--     on her fleet, as the dock fee of the call is (0474's fleets.call_fee), and her next sale takes it: the SOLD event says `sea` and its
--     trip_net is profit - tax - wages - dock fee - sea. So the arrival card's Profit, the week's Earned and her place in the week's race
--     (all sums of trip_net) tell the storm with no line of theirs changed. A find (a wreck, were it lit) is a negative `sea`.
--   NO "BEST": the read no longer names the option with the highest expected coin (public.sea_choice_row loses `best`); the game gives
--     no answers (owner row 411).
-- THE KNOBS (old -> new; measured on the local world, docs/dev-log/2026-12-27-storm-ahead.md):
--   sea_choices_trip_min_s 600 -> 120      sea_choices_appear_at 0.25 -> 0      sea_choices_chance 0.35 -> 0.15
--   sea_choices_stake_pct 0.10 -> 0.20     sea_choices_stake_max 20000 -> 100000     sea_choices_stake_min 200 (unmoved)
--   So a storm costs a cargo 4% of what it cost for sure (Shelter), or 16% of it at the odds shown (Push on); measured over 122
--   simulated trips of one Barca (a trip leaves 8.7% of its cargo's cost): 5.3% of the week's trading profit for a company that takes
--   the lower average loss, 5.8% for one that always shelters (the answer of a player who is away), 4.9% for one that always pushes on.
--   new: sea_choices_storm_only true, sea_choices_after_sales 6
-- MONEY STAYS CLOSED: nothing is minted or burnt. A loss is paid by her purse to the purse of the harbour she made (public.pay_city,
--   SEA_LOSS: 0486's path, unmoved), cut to what her purse holds; the city spends it as it spends any coin.
-- SHE CAN ALWAYS TRADE AGAIN: the loss is taken from her PURSE at her arrival, never from her hold, and never more than the purse
--   holds. A company with one ship and every coin in the cargo loses nothing she does not have, and lands with her whole cargo to sell.
-- THE OTHER THING CALLED STORM: a hazard day (0035, 0511) already tells itself "Gale: hull -n" in the voyage report; the client's own
--   word for that kind is now Gale too (same PR). A player meets one meaning of Storm: this choice.
-- NOT CHANGED: the draw of an event (voyage.rng, the voyage is the seed) and of an end; one open event a company; the money path; a
--   merchant's voyage (never asked); voyage.depart and voyage.settle (not a line); the beat; any cron job; public.run_need's reading of
--   the storm's safe coin (0502: it reads the same table, so a job's reserve follows the new figures).
-- LOAD (expected extra rows a minute): none on the beat and no job. A company's departure with cargo: two ports-seas probes and, only
--   when the draw says a storm is met (15 in 100), one bounded read of her own SOLD events (6 rows by her index). A storm met writes what
--   it wrote before and one update of her own fleet row at her arrival; her next sale one more column on the update it already made.
--   At 6 companies and about 100 trips each a week: about 15 storms a company a week, some 90 events a week in all.
-- ROWS: two world_config rows, one news row. public.fleets gains one nullable column with no default (catalog only).
--   -- budget: no table, no cron job, no autovacuum or fillfactor change; one nullable column
--   -- retention: none new (call_sea lives on its fleet and is cleared by her next sale)
-- LOCKS: ALTER TABLE public.fleets ADD COLUMN (catalog only, a moment's exclusive lock: lock_timeout 5 s, the file fails rather than
--   wait; 0474 did the same), DROP FUNCTION x1, CREATE FUNCTION x3, CREATE OR REPLACE x7 by hunks. TIME: a few seconds. BUDGET:
--   statement_timeout 60 s; fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED: the client asks world.sea_orders with a harbour's code. An older client is not hurt:
--   it shows no sea orders (the launch list hid them), and a card it asks for is refused and draws nothing.
-- ROLLBACK (forward, owner only): QUICK and whole for a player, sea_choices_enabled false (no storm is set, the read is {"on": false},
--   the door refuses; an open storm is not settled and lapses). The knobs alone: the six `update`s below reversed (the old values are in
--   the header's own line). Full: scripts/ops/harness/storm-ahead/rollback-0597.md.
-- SELF-ASSERT: each hunk once in the live body and reversing; no other function moved; the hunked bodies' grants, volatility, definer,
--   search path and owner unmoved; the knobs as written and no other moved; the table's storm lines; the doors. THE PROBE (rolled back;
--   its own company, one transaction): before her sixth sale no storm is set and the read is {"on": false}; then the sheet's storm
--   options are the event's own, to the byte, at two harbours of different waters; the event takes her standing answer, is served open
--   and is hers to change; her arrival settles it; the coin is on her fleet and in her next sale's trip_net; an empty hold meets nothing.
--   Proof 291 plays the rest (the odds drawn, the poorest company, the week's profit, the closed purse).
-- VERSION: 0597 (0594 the week's race and 0595 less waiting are in this branch's base; 0596 is another builder's; no hunk here touches
--   a line of theirs).
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

-- ── 0. GUARD, AND THE PRE-IMAGE (every function this file does not hunk, create or drop: it must not move) ──
do $g$
begin
  if exists (select 1 from public.world_config where key = 'sea_choices_storm_only') or to_regprocedure('public.storm_level(uuid,uuid)') is not null then
    raise exception '0597 refuses: it has been applied once';
  end if;
  if to_regprocedure('public.sea_choice_options(text,bigint,numeric,numeric)') is null or to_regprocedure('public.sea_choice_plan(uuid,timestamp with time zone)') is null
     or to_regprocedure('public.sea_choice_settle(uuid)') is null or to_regprocedure('public.sea_choice_pick(uuid,uuid,text,timestamp with time zone)') is null
     or to_regprocedure('public.sea_choice_row(uuid)') is null or to_regprocedure('world.sea_choices()') is null
     or to_regprocedure('world.sea_orders(uuid,bigint,numeric)') is null or to_regprocedure('public.sea_order_of(uuid,text)') is null
     or to_regprocedure('cmd.do_sell(uuid,jsonb)') is null or to_regclass('public.sea_choices') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fleets' and column_name = 'call_fee')
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'seas' and column_name = 'danger_level') then
    raise exception '0597 refuses: 0554, 0490, 0486, 0474 or 0040 is not in this world';
  end if;
  create temp table pre_0597 on commit drop as
    select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) as fns,
           (select md5(string_agg(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text, ',' order by q.oid::regprocedure::text))
              from pg_proc q where q.oid in ('public.sea_choice_options(text,bigint,numeric,numeric)'::regprocedure, 'public.sea_choice_plan(uuid,timestamp with time zone)'::regprocedure,
                                             'public.sea_choice_settle(uuid)'::regprocedure, 'public.sea_choice_pick(uuid,uuid,text,timestamp with time zone)'::regprocedure,
                                             'public.sea_choice_row(uuid)'::regprocedure, 'world.sea_choices()'::regprocedure, 'cmd.do_sell(uuid,jsonb)'::regprocedure,
                                             'public.client_rpc_entry_points()'::regprocedure)) as meta,
           (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
              from public.world_config c
             where c.key not in ('sea_choices_trip_min_s', 'sea_choices_appear_at', 'sea_choices_chance', 'sea_choices_stake_pct', 'sea_choices_stake_max')) as cfg
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
       and p.oid not in ('public.sea_choice_options(text,bigint,numeric,numeric)'::regprocedure, 'public.sea_choice_plan(uuid,timestamp with time zone)'::regprocedure,
                         'public.sea_choice_settle(uuid)'::regprocedure, 'public.sea_choice_pick(uuid,uuid,text,timestamp with time zone)'::regprocedure,
                         'public.sea_choice_row(uuid)'::regprocedure, 'world.sea_choices()'::regprocedure, 'cmd.do_sell(uuid,jsonb)'::regprocedure,
                         'public.client_rpc_entry_points()'::regprocedure, 'world.sea_orders(uuid,bigint,numeric)'::regprocedure);
end
$g$;

-- ── 1. THE KNOBS ──
update public.world_config set value = to_jsonb(120)    where key = 'sea_choices_trip_min_s';
update public.world_config set value = to_jsonb(0)      where key = 'sea_choices_appear_at';
update public.world_config set value = to_jsonb(0.15)   where key = 'sea_choices_chance';
update public.world_config set value = to_jsonb(0.20)   where key = 'sea_choices_stake_pct';
update public.world_config set value = to_jsonb(100000) where key = 'sea_choices_stake_max';
insert into public.world_config (key, value, description) values
  ('sea_choices_storm_only', 'true'::jsonb,
   '0597: true: an event met at sea is always a STORM (a wreck and a strange sail stay in the table and are not met: as built they pay with nothing risked). false: the kinds are drawn as 0486 wrote them (0.40 storm, 0.35 wreck, 0.25 sail).'),
  ('sea_choices_after_sales', to_jsonb(6),
   '0597: a company meets no storm until she has sold this many cargoes (public.storm_ready): her first quests are sailed in peace. 0: from her first trip.');

-- ── 2. THE COLUMN ──
alter table public.fleets add column call_sea bigint;
comment on column public.fleets.call_sea is
  '0597: the coin a choice at sea took from this company''s fleet since her last sale (public.sea_choice_settle; a find is negative), until her next sale takes it into that sale''s SOLD event (`sea`, `trip_net`). Null: none.';

-- ── 3. THE RULES ──
create function public.storm_level(p_from uuid, p_to uuid)
returns numeric
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0597: THE ONE READING OF A STORM'S DANGER ON A TRIP: the higher authored danger level (seas.danger_level, 1-5: the level the chart
  -- tells) of the sea she leaves and the sea she makes; 1 where neither harbour names a sea. Static rows only: no clock, no pressure,
  -- no client figure, so the Send sheet (world.sea_orders) and her departure (public.sea_choice_plan) cannot read two figures.
  select coalesce((select max(s.danger_level) from public.ports p join public.seas s on s.id = p.sea_id where p.id in (p_from, p_to)), 1)::numeric
$body$;

create function public.storm_ready(p_player uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0597: HAS THIS COMPANY LEFT HER FIRST QUESTS? She has sold sea_choices_after_sales cargoes or more (her own SOLD events, counted no
  -- further than the knob: a bounded read of her own rows). Before that she meets no storm and the Send sheet shows none.
  select (select count(*) from (select 1 from public.events e where e.player_id = p_player and e.kind = 'SOLD'
                                 limit greatest(public.wc_int('sea_choices_after_sales'), 0)) x)
         >= greatest(public.wc_int('sea_choices_after_sales'), 0)
$body$;

drop function world.sea_orders(uuid, bigint, numeric);
create function world.sea_orders(p_fleet uuid, p_cargo bigint, p_to text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0554, re-cut by 0597: THE SEND SHEET'S READ of what the sea can ask of this trip, and her fleet's standing answer. Dark
-- (sea_orders_enabled or sea_choices_enabled false), signed out, not her fleet, or nothing can be met (a company still in her first
-- sales, with storms the only kind): {"on": false}. Lit: {on, stake, chance, min_s, level, kinds: [{kind, order, options}]}.
--   stake    what a storm on this trip would be played for: her cargo aboard at cost plus p_cargo (the cargo this plan buys where she
--            lies, at cost), times sea_choices_stake_pct, to sea_choices_stake_max; 0 when that is under sea_choices_stake_min (such a
--            cargo meets no storm): public.sea_choice_plan's own arithmetic.
--   chance   the share of trips of min_s real seconds or more that meet a storm.
--   level    public.storm_level(where she lies, or the harbour she is sailing for; p_to, the harbour this plan sails for: null, none yet).
--   kinds    storm (when she is past her first sales), and wreck and sail unless sea_choices_storm_only: her standing answer
--            (public.sea_order_of) and the kind's options with their odds and coin from the ONE table (public.sea_choice_options) at
--            this stake, this level (a wreck and a sail: 1, as the sheet always asked) and her guns as they are.
-- THE DANGER IS NOT THE CLIENT'S (0597): the figure the old third argument carried was held to 1..5 here and was a piracy figure of
-- 0.12 to 0.45 at her departure, so the sheet's odds were not the odds settled. Writes nothing; no draw is in it.
declare
  v_me    uuid := public.current_player_id();
  f       public.fleets%rowtype;
  v_from  uuid;
  v_to    uuid;
  v_raw   numeric;
  v_stake bigint;
  v_guns  numeric;
  v_lvl   numeric;
  v_only  boolean := coalesce(public.wc('sea_choices_storm_only') = 'true'::jsonb, false);
  v_kinds jsonb;
begin
  if not public.sea_orders_on() or not public.sea_choices_on() or v_me is null then
    return jsonb_build_object('on', false);
  end if;
  select * into f from public.fleets x where x.id = p_fleet and x.player_id = v_me;
  if f.id is null then
    return jsonb_build_object('on', false);
  end if;
  v_from := coalesce(f.port_id, (select v.dest_port_id from public.voyages v where v.fleet_id = f.id and v.status = 'SAILING' order by v.departed_at desc limit 1));
  v_to   := (select p.id from public.ports p where p.code = p_to and p.kind = 'HARBOUR');
  v_lvl  := public.storm_level(v_from, coalesce(v_to, v_from));
  v_guns := round(coalesce(voyage.escort_score(p_fleet), 0), 2);
  v_raw  := (public.fleet_stock_at_cost(p_fleet) + greatest(coalesce(p_cargo, 0), 0)) * public.wc_num('sea_choices_stake_pct');
  v_stake := case when v_raw < public.wc_int('sea_choices_stake_min') then 0
                  else least(public.wc_int('sea_choices_stake_max'), round(v_raw)::bigint) end;
  select jsonb_agg(jsonb_build_object('kind', k.kind, 'order', public.sea_order_of(p_fleet, k.kind),
                                      'options', public.sea_choice_options(k.kind, case when k.kind = 'storm' then v_stake else greatest(v_stake, public.wc_int('sea_choices_stake_min')) end,
                                                                           case when k.kind = 'storm' then v_lvl else 1 end, v_guns)) order by k.ord)
    into v_kinds
    from (values (1, 'storm'), (2, 'wreck'), (3, 'sail')) k(ord, kind)
   where case when k.kind = 'storm' then public.storm_ready(v_me) else not v_only end;
  if v_kinds is null then
    return jsonb_build_object('on', false);
  end if;
  return jsonb_build_object(
    'on', true, 'stake', v_stake,
    'chance', public.wc_num('sea_choices_chance') * case when v_only then 1 else 0.40 end,
    'min_s', public.wc_int('sea_choices_trip_min_s'), 'level', v_lvl, 'kinds', v_kinds);
end
$body$;

-- grants: the door to authenticated alone; the two cores server only (service_role too: the platform grants execute on a new function
-- by default, 0484's refusal)
do $gr$
declare
  q text;
begin
  execute format('revoke all on function %s from public, anon, service_role', 'world.sea_orders(uuid,bigint,text)'::regprocedure);
  execute format('grant execute on function %s to authenticated', 'world.sea_orders(uuid,bigint,text)'::regprocedure);
  foreach q in array array['public.storm_level(uuid,uuid)', 'public.storm_ready(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', q::regprocedure);
  end loop;
end
$gr$;
comment on function world.sea_orders(uuid, bigint, text) is
  '0554, 0597: what the sea can ask of this trip (a storm''s odds and coin at this cargo''s stake and her harbours'' waters) and her fleet''s standing answer (dark {"on": false}). A read. Client door.';

-- ── 4. THE HUNKS, THE SELF-ASSERT, THE PROBE ──
do $m$
declare
  c_new    constant text[] := array['public.storm_level(uuid,uuid)', 'public.storm_ready(uuid)', 'world.sea_orders(uuid,bigint,text)'];
  c_hunked constant text[] := array['public.sea_choice_options(text,bigint,numeric,numeric)', 'public.sea_choice_plan(uuid,timestamp with time zone)',
                                    'public.sea_choice_settle(uuid)', 'public.sea_choice_pick(uuid,uuid,text,timestamp with time zone)',
                                    'public.sea_choice_row(uuid)', 'world.sea_choices()', 'cmd.do_sell(uuid,jsonb)', 'public.client_rpc_entry_points()'];
  c_ua     constant uuid := '00000000-0597-4000-8000-0000000000a1';
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  x           record;
  v_def       text;
  v_pre       text;
  v_n         int;
  v_note      text := '';
  v_lived     boolean := false;
  v_day       timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';   -- 00:00 UTC of today: the scenes start at 01:00
  v_a         uuid;
  v_fa        uuid;
  v_from      uuid;
  v_to        uuid;
  v_good      text;
  v_gid       uuid;
  v_vy        uuid;
  v_c         public.sea_choices%rowtype;
  v_opt       jsonb;
  v_res       jsonb;
  v_r         jsonb;
  v_read      jsonb;
  v_eta       timestamptz;
  v_led       bigint;
  v_sea       bigint;
  v_lvl       numeric;
  v_p         numeric;
  v_ev        jsonb;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── THE HUNKS (each occurs exactly once in the live body, and reverses) ──
  create temp table hunks_0597 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0597 values
  ('public.sea_choice_options(text,bigint,numeric,numeric)', 1,
$h$      (1, 'shelter', 1.0, -0.25, -0.25, true),
      (2, 'push',    round(least(0.95, greatest(0.30, 0.90 - 0.08 * coalesce(p_danger, 1))), 2), 0.0, -0.8, false)) s
$h$,
$h$      -- 0597: a storm's p_danger is the authored level (1-5) of her harbours' waters (public.storm_level). Shelter a sure -0.20 of the
      -- stake; Push on holds at 0.89 - 0.07 x level (82, 75, 68, 61, 54%), else -0.80: Push on loses less on average at level 1, the
      -- two are level at 2, Shelter loses less from 3
      (1, 'shelter', 1.0, -0.20, -0.20, true),
      (2, 'push',    round(least(0.95, greatest(0.30, 0.89 - 0.07 * coalesce(p_danger, 1))), 2), 0.0, -0.8, false)) s
$h$),
  ('public.sea_choice_plan(uuid,timestamp with time zone)', 1,
$h$    v_kind := case when v_r < 0.40 then 'storm' when v_r < 0.75 then 'wreck' else 'sail' end;
$h$,
$h$    -- 0597: with sea_choices_storm_only an event is always a storm
    v_kind := case when v_r < 0.40 or coalesce(public.wc('sea_choices_storm_only') = 'true'::jsonb, false) then 'storm' when v_r < 0.75 then 'wreck' else 'sail' end;
$h$),
  ('public.sea_choice_plan(uuid,timestamp with time zone)', 2,
$h$    select coalesce(max(voyage.leg_danger(e)), 1) into v_dng from jsonb_array_elements(v.path) e;
$h$,
$h$    select coalesce(max(voyage.leg_danger(e)), 1) into v_dng from jsonb_array_elements(v.path) e;
    -- 0597: A STORM is judged by her harbours' waters (public.storm_level: the Send sheet's own figure, not a leg's piracy figure); a
    -- cargo too small to reach the least stake meets none, and neither does a company still in her first sales (public.storm_ready)
    if v_kind = 'storm' then
      v_dng := public.storm_level(v.origin_port_id, v.dest_port_id);
      if public.fleet_stock_at_cost(v.fleet_id) * public.wc_num('sea_choices_stake_pct') < public.wc_int('sea_choices_stake_min')
         or not public.storm_ready(v.player_id) then
        return false;
      end if;
    end if;
$h$),
  ('public.sea_choice_pick(uuid,uuid,text,timestamp with time zone)', 1,
$h$  update public.sea_choices x set chosen = p_option, chosen_at = p_now where x.voyage_id = p_choice;
$h$,
$h$  update public.sea_choices x set chosen = p_option, chosen_at = p_now, decided_by = 'you' where x.voyage_id = p_choice;   -- 0597: her press at sea takes her standing answer's place
$h$),
  ('world.sea_choices()', 1,
$h$              where c.player_id = v_me and c.state = 'open' and c.appears_at <= now() and v.status = 'SAILING'
                and c.decided_by is distinct from 'order'),   -- 0554: an event her standing answer took is not asked
$h$,
$h$              where c.player_id = v_me and c.state = 'open' and c.appears_at <= now() and v.status = 'SAILING'),   -- 0597: her standing answer is the default, and the event is hers to change until she lands
$h$),
  ('public.sea_choice_row(uuid)', 1,
$h$           'options', c.options, 'best', public.sea_choice_best(c.options), 'chosen', c.chosen, 'state', c.state, 'by', c.decided_by,
$h$,
$h$           'options', c.options, 'chosen', c.chosen, 'state', c.state, 'by', c.decided_by,   -- 0597: no `best`: the game names no answer
$h$),
  ('public.sea_choice_settle(uuid)', 1,
$h$      perform public.pay_city(c.player_id, v.dest_port_id, 'SEA_LOSS', -v_amt, v_ev);
    end if;
$h$,
$h$      perform public.pay_city(c.player_id, v.dest_port_id, 'SEA_LOSS', -v_amt, v_ev);
    end if;
    -- 0597: the coin the sea took (a find: negative) is kept on her fleet until her next sale tells it in its trip figure (cmd.do_sell)
    if v_amt <> 0 then
      update public.fleets x set call_sea = coalesce(x.call_sea, 0) - v_amt where x.id = c.fleet_id;
    end if;
$h$),
  ('cmd.do_sell(uuid,jsonb)', 1,
$h$  v_trip    bigint;        -- 0490: THE ONE PROFIT of the trip (0474's trip_net), worked out once: the event writes it, the result returns it
$h$,
$h$  v_trip    bigint;        -- 0490: THE ONE PROFIT of the trip (0474's trip_net), worked out once: the event writes it, the result returns it
  v_sea     bigint;        -- 0597: the coin a choice at sea took since her last sale (fleets.call_sea), taken by this sale
$h$),
  ('cmd.do_sell(uuid,jsonb)', 2,
$h$  v_trip := v_profit - v_tax - v_due - coalesce(v_call, 0);   -- 0490: profit - tax - wages - dock fee (0474's trip_net, moved here)
$h$,
$h$  -- 0597: what the sea took on the way (a storm's loss; a find is negative) is part of what the trip left: this sale takes it
  v_sea := f.call_sea;
  if v_sea is not null then
    update public.fleets set call_sea = null where id = p_fleet;
  end if;
  v_trip := v_profit - v_tax - v_due - coalesce(v_call, 0) - coalesce(v_sea, 0);   -- 0490: profit - tax - wages - dock fee (0474's trip_net, moved here); 0597: less the sea's
$h$),
  ('cmd.do_sell(uuid,jsonb)', 3,
$h$      'wages', v_due, 'dock_fee', coalesce(v_call, 0), 'trip_net', v_trip,   -- 0474 (0490: v_trip)
$h$,
$h$      'wages', v_due, 'dock_fee', coalesce(v_call, 0), 'sea', coalesce(v_sea, 0), 'trip_net', v_trip,   -- 0474 (0490: v_trip; 0597: sea)
$h$),
  ('cmd.do_sell(uuid,jsonb)', 4,
$h$                            'dock_fee', coalesce(v_call, 0), 'trip_net', v_trip,
$h$,
$h$                            'dock_fee', coalesce(v_call, 0), 'sea', coalesce(v_sea, 0), 'trip_net', v_trip,
$h$),
  ('public.client_rpc_entry_points()', 1,
$h$      ('world',       'sea_orders',            'uuid, bigint, numeric'),$h$,
$h$      ('world',       'sea_orders',            'uuid, bigint, text'),$h$);

  for v_h in select h.fn from hunks_0597 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0597 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0597 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0597 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0597 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0597 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── SELF-ASSERT: the catalog, the knobs, the door, the table ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) is distinct from (select pre.fns from pre_0597 pre) then
    raise exception '0597 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text, ',' order by q.oid::regprocedure::text))
        from pg_proc q where q.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q))))
     is distinct from (select pre.meta from pre_0597 pre) then
    raise exception '0597 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
        from public.world_config c
       where c.key not in ('sea_choices_trip_min_s', 'sea_choices_appear_at', 'sea_choices_chance', 'sea_choices_stake_pct', 'sea_choices_stake_max',
                           'sea_choices_storm_only', 'sea_choices_after_sales')) is distinct from (select pre.cfg from pre_0597 pre)
     or public.wc_int('sea_choices_trip_min_s') <> 120 or public.wc_num('sea_choices_appear_at') <> 0 or public.wc_num('sea_choices_chance') <> 0.15
     or public.wc_num('sea_choices_stake_pct') <> 0.20 or public.wc_int('sea_choices_stake_max') <> 100000 or public.wc_int('sea_choices_stake_min') <> 200
     or public.wc('sea_choices_storm_only') <> 'true'::jsonb or public.wc_int('sea_choices_after_sales') <> 6 then
    raise exception '0597 self-assert FAIL: the knobs are not as written, or another knob moved';
  end if;
  if (select count(*) from pg_proc p where p.oid = any (c_new::regprocedure[]::oid[]) and p.provolatile = 's') <> 3
     or (select p.provolatile from pg_proc p where p.oid = 'public.sea_choice_options(text,bigint,numeric,numeric)'::regprocedure) <> 'i' then
    raise exception '0597 self-assert FAIL: a read is not STABLE, or the table of options is no longer pure';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e
       where (e.schema_name, e.function_name, e.arg_types) = ('world', 'sea_orders', 'uuid, bigint, text')
         and e.fn is not null and has_function_privilege('authenticated', e.fn, 'execute') and not has_function_privilege('anon', e.fn, 'execute')
         and not has_function_privilege('service_role', e.fn, 'execute')) <> 1
     or exists (select 1 from public.client_rpc_entry_points() e where (e.schema_name, e.function_name) = ('world', 'sea_orders') and e.arg_types <> 'uuid, bigint, text')
     or exists (select 1 from unnest(array['public.storm_level(uuid,uuid)', 'public.storm_ready(uuid)']) u(q)
                 where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                    or has_function_privilege('service_role', u.q::regprocedure, 'execute'))
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0597 self-assert FAIL: the door is not registered for authenticated alone, or a core is reachable by a client or service_role';
  end if;
  -- the storm's two lines as written, at every level (pure: no clock, no draw); the other kinds unmoved
  if public.sea_choice_options('storm', 1000, 1, 0) <> '[{"p": 1.0, "ev": -200, "key": "shelter", "win": -200, "lose": -200, "safe": true}, {"p": 0.82, "ev": -144, "key": "push", "win": 0, "lose": -800, "safe": false}]'::jsonb
     or (public.sea_choice_options('storm', 1000, 2, 0)->1->>'p')::numeric <> 0.75 or (public.sea_choice_options('storm', 1000, 2, 0)->1->>'ev')::bigint <> -200
     or (public.sea_choice_options('storm', 1000, 3, 0)->1->>'p')::numeric <> 0.68 or (public.sea_choice_options('storm', 1000, 4, 0)->1->>'p')::numeric <> 0.61
     or (public.sea_choice_options('storm', 1000, 5, 0)->1->>'p')::numeric <> 0.54
     or public.sea_choice_options('wreck', 1000, 1, 0) <> '[{"p": 1.0, "ev": 0, "key": "pass", "win": 0, "lose": 0, "safe": true}, {"p": 0.70, "ev": 470, "key": "salvage", "win": 800, "lose": -300, "safe": false}, {"p": 0.35, "ev": 550, "key": "dive", "win": 2500, "lose": -500, "safe": false}]'::jsonb
     or public.sea_order_of(null, 'storm') is distinct from 'shelter' then
    raise exception '0597 self-assert FAIL: the storm''s lines are not as written, or another kind moved: %', public.sea_choice_options('storm', 1000, 1, 0);
  end if;
  -- the level is the authored one of the two harbours' waters, the higher; 1 with no harbour
  if public.storm_level(null, null) <> 1
     or exists (select 1 from public.ports p join public.seas s on s.id = p.sea_id where p.kind = 'HARBOUR' and public.storm_level(p.id, p.id) <> s.danger_level) then
    raise exception '0597 self-assert FAIL: a harbour''s storm level is not its sea''s authored level';
  end if;

  -- ── THE PROBE, rolled back by a raised sentinel ──
  begin
    -- two harbours of different waters, joined by a stored course: the nearest such pair to Lisbon's own sea, by code
    select a.id, b.id into v_from, v_to
      from public.ports a join public.seas sa on sa.id = a.sea_id
      join public.ports b on b.kind = 'HARBOUR' and b.id <> a.id join public.seas sb on sb.id = b.sea_id
     where a.code = 'LIS' and a.kind = 'HARBOUR' and sb.danger_level > sa.danger_level and public.sea_course(a.id, b.id) is not null
     order by (select r.nm from voyage.reach_from(a.id) r where r.port_id = b.id), b.code limit 1;
    select g.code, g.id into v_good, v_gid from public.goods g where g.bulk > 0 order by g.bulk, g.code limit 1;
    if v_from is null or v_to is null or v_good is null then
      raise exception '0597 self-assert FAIL: the world has no harbour of rougher waters with a stored course from Lisbon, or no good';
    end if;
    v_a := public.new_house(c_ua, 'Casa da Borrasca 0597', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    update public.players p set ducats = 200000 where p.id = v_a;
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null where id = v_fa;
    -- her stores for the trip, and a cargo at cost 50,000 (the stake 10,000)
    update public.ships set water_t = 500, food_t = 500, cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500)
     where fleet_id = v_fa;
    perform cmd.assume_identity(c_ua);
    update public.world_config set value = 'true'::jsonb where key in ('sea_choices_enabled', 'sea_orders_enabled');
    update public.world_config set value = to_jsonb(1) where key = 'sea_choices_chance';
    update public.world_config set value = to_jsonb(0) where key = 'sea_choices_trip_min_s';
    v_lvl := public.storm_level(v_from, v_to);

    -- (a) IN HER FIRST SALES: the sheet shows nothing and her departure meets nothing
    v_read := world.sea_orders(v_fa, 0, (select p.code from public.ports p where p.id = v_to));
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, v_day + interval '1 hour');
    if v_read is distinct from '{"on": false}'::jsonb or public.storm_ready(v_a) or exists (select 1 from public.sea_choices c where c.player_id = v_a) then
      raise exception '0597 self-assert FAIL: a company with no sale was shown a storm, or met one: %', v_read;
    end if;
    update public.voyages set status = 'ARRIVED' where id = v_vy;
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null where id = v_fa;
    update public.world_config set value = to_jsonb(0) where key = 'sea_choices_after_sales';

    -- (b) THE SHEET: her standing answer (none kept: the safe one), the stake of this cargo and of the cargo a plan adds, the level of
    --     the harbour named, and the storm alone
    v_read := world.sea_orders(v_fa, 0, (select p.code from public.ports p where p.id = v_to));
    if (v_read->>'on')::boolean is not true or (v_read->>'stake')::bigint <> 10000 or (v_read->>'level')::numeric <> v_lvl or jsonb_array_length(v_read->'kinds') <> 1
       or v_read #>> '{kinds,0,kind}' <> 'storm' or v_read #>> '{kinds,0,order}' <> 'shelter' or (v_read->>'chance')::numeric <> 1
       or v_read #> '{kinds,0,options}' <> public.sea_choice_options('storm', 10000, v_lvl, round(coalesce(voyage.escort_score(v_fa), 0), 2))
       or (world.sea_orders(v_fa, 30000, null)->>'stake')::bigint <> 16000
       or (world.sea_orders(v_fa, 30000, null)->>'level')::numeric <> public.storm_level(v_from, v_from)
       or (world.sea_orders(v_fa, 9000000, null)->>'stake')::bigint <> 100000 then
      raise exception '0597 self-assert FAIL: the sheet does not serve the storm at this cargo''s stake and her harbours'' level: %', left(v_read::text, 600);
    end if;

    -- (c) HER DEPARTURE MEETS THE STORM THE SHEET SHOWED, to the byte; it takes her standing answer, is served open, and is hers to change
    v_r := cmd.sea_order(v_fa, 'storm', 'push');
    v_read := world.sea_orders(v_fa, 0, (select p.code from public.ports p where p.id = v_to));
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, v_day + interval '2 hours');
    select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    if v_c.voyage_id is null or v_c.kind <> 'storm' or v_c.state <> 'open' or v_c.stake <> 10000 or v_c.danger <> v_lvl
       or v_c.options is distinct from (v_read #> '{kinds,0,options}') or v_c.chosen is distinct from 'push' or v_c.decided_by is distinct from 'order'
       or v_c.appears_at <> v_day + interval '2 hours' then
      raise exception '0597 self-assert FAIL: the storm met is not the storm the sheet showed, or it did not take her standing answer: % / %', to_jsonb(v_c), v_read;
    end if;
    update public.voyages set departed_at = now() - interval '1 minute', eta = now() + interval '1 hour' where id = v_vy;   -- under way now, for the read and the door
    update public.sea_choices set appears_at = now() - interval '1 minute' where voyage_id = v_vy;
    v_read := world.sea_choices();
    if jsonb_array_length(v_read->'open') <> 1 or v_read #>> '{open,0,chosen}' <> 'push' or v_read #>> '{open,0,by}' <> 'order' or (v_read #> '{open,0}') ? 'best'
       or v_read #> '{open,0,options}' <> v_c.options then
      raise exception '0597 self-assert FAIL: the storm her standing answer took is not served open, or it names a best: %', left(v_read::text, 600);
    end if;
    v_r := cmd.sea_choose(v_vy, 'shelter');
    select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
    if (v_r->>'ok')::boolean is not true or v_c.chosen <> 'shelter' or v_c.decided_by <> 'you' or public.sea_order_of(v_fa, 'storm') <> 'push' then
      raise exception '0597 self-assert FAIL: her press at sea did not change the answer by ''you'', or it moved her standing answer: % / %', v_r, to_jsonb(v_c);
    end if;
    v_r := cmd.sea_choose(v_vy, 'push');
    update public.voyages set departed_at = v_day + interval '2 hours', eta = v_eta where id = v_vy;

    -- (d) HER ARRIVAL SETTLES IT; the coin is on her fleet; HER NEXT SALE TELLS IT in its trip figure and clears it
    select o.e into v_opt from jsonb_array_elements(v_c.options) o(e) where o.e->>'key' = 'push';
    v_res := public.sea_choice_result(v_vy, v_opt);
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
    select coalesce(sum(l.ducats_delta), 0) into v_led from public.ledger l where l.player_id = v_a and l.kind in ('SEA_FIND', 'SEA_LOSS');
    select f.call_sea into v_sea from public.fleets f where f.id = v_fa;
    if (select v.status from public.voyages v where v.id = v_vy) <> 'ARRIVED' or v_c.state <> 'settled' or v_c.decided_by <> 'you' or v_c.outcome->>'option' <> 'push'
       or (v_c.outcome->'good') <> (v_res->'good') or (v_c.outcome->>'full')::bigint <> (v_res->>'amount')::bigint or v_led <> (v_c.outcome->>'amount')::bigint
       or coalesce(v_sea, 0) <> -v_led or (v_led <> 0) is distinct from (v_sea is not null) then
      raise exception '0597 self-assert FAIL: her arrival did not settle the storm, or its coin is not on her fleet: % / ledger % / call_sea %', to_jsonb(v_c), v_led, v_sea;
    end if;
    -- a loss is planted where the gamble held, so the sale's arithmetic is asked either way
    if v_sea is null then
      update public.fleets set call_sea = 1234 where id = v_fa;
      v_sea := 1234;
    end if;
    v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid));
    select e.payload into v_ev from public.events e where e.player_id = v_a and e.kind = 'SOLD' order by e.created_at desc, e.id desc limit 1;
    if (v_r->>'sea')::bigint is distinct from v_sea or (v_ev->>'sea')::bigint is distinct from v_sea
       or (v_ev->>'trip_net')::bigint is distinct from (v_ev->>'profit')::bigint - (v_ev->>'tax')::bigint - (v_ev->>'wages')::bigint - (v_ev->>'dock_fee')::bigint - v_sea
       or (v_r->>'trip_net')::bigint is distinct from (v_ev->>'trip_net')::bigint
       or (select f.call_sea from public.fleets f where f.id = v_fa) is not null then
      raise exception '0597 self-assert FAIL: her sale did not take the sea''s coin into its trip figure: % / %', v_r, v_ev;
    end if;
    v_note := format('level %s, stake 10,000: %s; push %s -> %s; the sale''s trip figure less %s', v_lvl, v_c.options->1->>'p', v_c.outcome->>'good', v_c.outcome->>'amount', v_sea);

    -- (e) AN EMPTY HOLD MEETS NOTHING, and the sheet says a stake of nothing
    update public.ships set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fa;
    v_from := v_to;
    select p.id into v_to from public.ports p where p.code = 'LIS';
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null where id = v_fa;
    v_read := world.sea_orders(v_fa, 0, 'LIS');
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, v_eta + interval '1 hour');
    if (v_read->>'stake')::bigint <> 0 or (v_read #>> '{kinds,0,options,1,lose}')::bigint <> 0 or exists (select 1 from public.sea_choices c where c.voyage_id = v_vy) then
      raise exception '0597 self-assert FAIL: an empty hold was shown a stake, or met a storm: %', v_read;
    end if;
    raise exception using errcode = 'ZX597', message = 'PROBE_ROLLBACK_0597';
  exception when sqlstate 'ZX597' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0597 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name like '% 0597' or p.auth_uid = c_ua)
     or public.wc_num('sea_choices_chance') <> 0.15 or public.wc_int('sea_choices_after_sales') <> 6
     or public.current_player_id() is not null then
    raise exception '0597 self-assert FAIL: the probe left something behind';
  end if;

  perform public.news_update('0597', 'A storm can cost a cargo: choose Shelter or Push on, on Send and at sea.', 'A storm can cost a cargo: choose Shelter or Push on, on Send and at sea.');

  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0597 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0597 self-assert ok: STORM AHEAD. % hunks once and reversing; grants and volatility unmoved; no other function or knob moved; the door registered for authenticated alone; one column. Probe (rolled back): no storm before her sales; %. % ms.',
    (select count(*) from hunks_0597), v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
