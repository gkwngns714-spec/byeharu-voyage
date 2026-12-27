-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (dark: wreck_dive_enabled false; the owner's light is its own act and its own news)
-- 0613 - A WRECK IS DIVED  (one push-your-luck decision at sea, for a player who is there: a fleet sights a wreck; each Dive brings
--        up goods or loses the pile; she may take the pile at any time. Dark behind wreck_dive_enabled)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- WHY (the play-test, 2026-12-27, playtest2-shots/steplog.txt): "Both at sea, 3 to 5 minutes with nothing to decide" and "Both ships
--   out for 15 minutes, nothing to press". A storm (0597) is answered before she sails; nothing at sea rewards being there.
-- THE OLD WRECK (0486's kind 'wreck': pass / salvage / dive for coin) stays switched off by sea_choices_storm_only (0597): its Dive
--   paid coin with nothing risked, and a standing answer printed it. It is NOT reused: its row is one answer settled at her arrival
--   by a draw seeded with the voyage, and this needs many presses, each drawn at the press. So a small path of its own, and ONE
--   wreck in the world: public.wreck_dive_on() is false while sea_choices_storm_only is false (the old kind could be met), whatever
--   this file's switch says.
-- WHAT SHE GETS (all of it behind wreck_dive_enabled, false):
--   SIGHTED  A trip harbour to harbour of wreck_trip_min_s (180) real seconds or more, of a company past her first sales
--            (public.storm_ready: 0597's own rule), with no storm met on it, sights a wreck when its draw is under wreck_chance (0.25),
--            at most wreck_day_max (8) a company a UTC day. Shown from wreck_appear_at (0.10) of the trip. Not sighted: a cargo too
--            small (below), a hold with no room for the first dive's goods, a flagship too hurt to risk a failure, a leg that
--            follows one turned back at the quay (no asking the sea twice).
--   THE PILE IS GOODS, the good she carries most of (at cost): it sells where her cargo sells. A dive of weight g brings up
--            greatest(1, round(g x base)) units, base = wreck_stake_pct (0.01) x her cargo at cost (to wreck_stake_max 5,000 coins)
--            / what a unit of that good cost her; a cargo whose base is under wreck_unit_min (0.5 of a unit) sights nothing. Never
--            scaled to her purse. What does not fit in her free hold beside the pile is not offered.
--   DIVE     wreck_steps, the one table: dive 1 85% for 1, dive 2 75% for 1, dive 3 65% for 1.5, dive 4 55% for 2, dive 5 45% for 3.
--            public.wreck_next is THE ONE READING of the next dive (its number, odds, units, what a failure costs): the read serves
--            it and the door draws by it, so the odds printed are the odds drawn. The draw is random() AT THE PRESS, under the
--            row's lock: nothing of it exists before, so no read, reload or second tab can learn or replay it.
--            (The door locks her fleet's row first, as voyage.settle does, so a press and her arrival cannot wait on each other.) The press names the
--            dive it means (p_n): a second press of the same dive, or the same press from another tab, draws nothing and answers
--            what stands ({again: true}).
--   A FAILED DIVE loses the pile and takes wreck_hull_pct (0.05) of her flagship's best hull, and ends the wreck. A dive is refused
--            (and the row says so) when that would take her under wreck_hull_floor (0.5) of her best: so it never disables her
--            (public.fleet_unfit asks for a hull above 0), never strands her, and touches no cargo, coin or other ship.
--   TAKE IT  at any time: the pile goes into her hold at no cost (public.fleet_load at a unit cost of 0).
--   NOBODY THERE LOSES NOTHING: an unanswered wreck passes at her arrival with nothing written but the row's state; a pile found
--            and not taken is put aboard at her arrival (before her queued sale runs). There is no standing answer and no Repeat.
--   COST BASIS: 0. The found units blend into her line of that good (public.blend_basis), so the cargo's total cost is what she
--            paid, unmoved: the sale's cost, its profit (0474), its tax, trip_net, the week's Earned and the race are all the
--            same arithmetic as ever, and the find is in every one of them once, as profit. Send's Planned is the plan's and is
--            not moved; Earned is over it by the find, and the arrival card says why in one line.
--   ONE EVENT, WRECK, written at her arrival (or when a leg turned at sea ends the wreck) for a wreck she dived: {fleet, voyage_id,
--            port, result: taken | lost, good, good_name, qty, dives, hull_pct, by}: one History line, one arrival-card line.
-- SIZE (docs/dev-log/2026-12-28-wreck-dive.md has the table and the simulation): with base 1 unit, stopping after 1 / 2 / 3 / 4 / 5
--   dives is worth 0.85 / 1.28 / 1.45 / 1.25 / 0.87 units on average: about 1.3 to 1.5% of the cargo's cost, against a trip that
--   leaves 8.7% (0597's measurement): 15 to 18% of an ordinary trip's profit on a trip that has a wreck, 4% of income at one trip
--   in four. A third dive risks 2 units for 1.5 at 65%; a fourth risks 3.5 for 2 at 55%: stopping at two and going to three are
--   both reasonable. It cannot out-earn trading: the same trip's own profit is six times the wreck's average, the wreck needs a
--   cargo aboard and room beside it, and a company sights no more than 8 a day.
-- THE HOOKS (two one-line hunks; both in the company's own block, so a merchant's voyage reads nothing):
--   voyage.depart  after public.sea_choice_plan: perform public.wreck_plan(voyage, at).  Dark: one index probe, two knob reads.
--   voyage.settle  after public.sea_choice_settle: perform public.wreck_settle(voyage).  One primary-key probe of public.wrecks.
--   public.client_rpc_entry_points: the read and the two doors (one hunk).
-- LOAD (expected extra rows a minute): none on the beat, no job, no scan. Lit: a company's departure reads her knobs and, on one
--   trip in four of those long enough, her cargo, her hold and her last voyage, and writes one row; a dive or a take is one row
--   update (a take: her ships' cargo too); her arrival one probe and at most one event. At 6 companies and about 100 trips each a
--   week: some 150 rows a week in all.
-- ROWS: public.wrecks, ONE ROW A SIGHTED WRECK (its voyage is its key).
--   -- retention: wreck_keep_days (3): a closed wreck older than that is deleted at her company's next departure, and a row goes
--      with its voyage, fleet or company (on delete cascade). At most 8 a company a day, so under 32 rows a company.
--   -- budget: no cron job, no autovacuum or fillfactor change; one small table, one index.
-- LOCKS: CREATE TABLE x1 (new), CREATE FUNCTION x10, CREATE OR REPLACE x3 by hunks (voyage.depart, voyage.settle,
--   public.client_rpc_entry_points; lock_timeout 5 s). TIME: about a second. BUDGET: statement_timeout 60 s; fails above 30 s.
-- THE CLIENT may be merged before or after the push: without the functions it reads nothing and draws nothing (the read is not
--   asked while it answers "no such function"; the strip is there only for a served wreck).
-- ROLLBACK (forward, owner only). QUICK and whole for a player: wreck_dive_enabled false: nothing is sighted, the read is
--   {"on": false}, the doors refuse. A pile already found is NOT lost by that: her arrival still puts it aboard. Full:
--   scripts/ops/harness/wreck-dive/rollback-0613.md (the three hunks reversed, the functions and the table dropped).
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the hunked bodies' grants, volatility, definer, search path
--   and owner unmoved; no other knob moved; the doors for authenticated alone, the cores for nobody; the table under RLS with no
--   client grant. THE PROBE (its own two companies, rolled back; every figure it leans on is set inside it): dark nothing is
--   sighted; in her first sales nothing; lit, the read's next dive is the door's; a dive brings up what was printed; the same
--   press twice draws once; Take it puts the pile aboard with her cargo's cost unmoved; a failed dive loses the pile, takes the
--   printed hull and nothing else, and ends the wreck; a pile not taken is hers at her arrival; an unanswered wreck passes and
--   writes no event; a full hold, a storm on the trip, a hurt flagship and the day's limit sight nothing; a stranger is refused.
--   Proof 307 plays the odds (2,000 dives a step against the table) and the rest.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

-- ── 0. GUARD, AND THE PRE-IMAGE (every function this file does not hunk or create: it must not move) ──
do $g$
begin
  if exists (select 1 from public.world_config where key = 'wreck_dive_enabled') or to_regclass('public.wrecks') is not null then
    raise exception '0613 refuses: it has been applied once';
  end if;
  if to_regprocedure('public.storm_ready(uuid)') is null or to_regprocedure('public.sea_choice_plan(uuid,timestamp with time zone)') is null
     or to_regprocedure('public.sea_choice_settle(uuid)') is null or to_regprocedure('cmd.land_stores(uuid,boolean)') is null
     or to_regprocedure('public.fleet_load(uuid,text,numeric,numeric)') is null or to_regprocedure('public.fleet_free_hold(uuid)') is null
     or to_regprocedure('public.fleet_stock_at_cost(uuid)') is null or to_regprocedure('public.ship_base(uuid)') is null
     or to_regprocedure('voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)') is null
     or to_regprocedure('voyage.settle(uuid,timestamp with time zone)') is null
     or not exists (select 1 from public.world_config where key = 'sea_choices_storm_only') then
    raise exception '0613 refuses: 0612, 0597, 0486 or the cargo''s own rules are not in this world';
  end if;
  create temp table pre_0613 on commit drop as
    select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) as fns,
           (select md5(string_agg(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text, ',' order by q.oid::regprocedure::text))
              from pg_proc q where q.oid in ('voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)'::regprocedure, 'voyage.settle(uuid,timestamp with time zone)'::regprocedure,
                                             'public.client_rpc_entry_points()'::regprocedure)) as meta,
           (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) as cfg
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
       and p.oid not in ('voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)'::regprocedure, 'voyage.settle(uuid,timestamp with time zone)'::regprocedure,
                         'public.client_rpc_entry_points()'::regprocedure);
end
$g$;

-- ── 1. THE KNOBS ──
insert into public.world_config (key, value, description) values
  ('wreck_dive_enabled', 'false'::jsonb,
   '0613: THE SWITCH (the owner''s). true: a company''s trip may sight a wreck she can dive while she is at sea (public.wreck_plan, cmd.wreck_dive, cmd.wreck_take). false: nothing is sighted, the read is {"on": false}, the doors refuse; a pile already found is still put aboard at her arrival. It is also off while sea_choices_storm_only is false (0486''s old wreck could be met): one wreck in the world.'),
  ('wreck_chance', to_jsonb(0.25),
   '0613: the chance a trip that can sight a wreck does (voyage.rng(voyage, 0, ''wreck'') under it): one trip in four.'),
  ('wreck_trip_min_s', to_jsonb(180),
   '0613: the shortest trip, in real seconds from departure to arrival, that can sight a wreck: long enough to dive it.'),
  ('wreck_appear_at', to_jsonb(0.10),
   '0613: the share of the trip after which the wreck is shown and may be dived (it closes at her arrival).'),
  ('wreck_day_max', to_jsonb(8),
   '0613: the most wrecks a company sights in one UTC day, over all her fleets. 0: none.'),
  ('wreck_stake_pct', to_jsonb(0.01),
   '0613: a dive of weight 1 brings up this share of her cargo''s cost at departure, in units of the good she carries most of (at what a unit cost her). Never her purse.'),
  ('wreck_stake_max', to_jsonb(5000),
   '0613: the most coin (at her own cost) a dive of weight 1 brings up, however great the cargo.'),
  ('wreck_unit_min', to_jsonb(0.5),
   '0613: a cargo so small, or so dear a unit, that a dive of weight 1 would be under this share of one unit sights no wreck (a dive brings up whole units, at least one).'),
  ('wreck_steps', '[{"p": 0.85, "g": 1}, {"p": 0.75, "g": 1}, {"p": 0.65, "g": 1.5}, {"p": 0.55, "g": 2}, {"p": 0.45, "g": 3}]'::jsonb,
   '0613: THE ONE TABLE OF DIVES, in order: p the chance the dive brings goods up, g its weight (units = greatest(1, round(g x base))). After the last there is nothing deeper. Read by public.wreck_next alone, which the read serves and the door draws by.'),
  ('wreck_hull_pct', to_jsonb(0.05),
   '0613: what a failed dive takes from her flagship''s hull, as a share of her best (public.ship_base).'),
  ('wreck_hull_floor', to_jsonb(0.5),
   '0613: a dive is refused when a failure would take her flagship under this share of her best hull: a wreck never disables a ship.'),
  ('wreck_keep_days', to_jsonb(3),
   '0613: a closed wreck is kept this many days, then deleted at her company''s next departure.');

-- ── 2. THE TABLE ──
-- retention: wreck_keep_days (3 days, deleted at her next departure); bounded by wreck_day_max (8) a company a day; a row goes with its voyage, fleet or company
create table public.wrecks (
  voyage_id  uuid primary key references public.voyages(id) on delete cascade,
  player_id  uuid not null references public.players(id) on delete cascade,
  fleet_id   uuid not null references public.fleets(id) on delete cascade,
  good       text not null,
  base       numeric not null check (base > 0),
  dives      int not null default 0 check (dives >= 0),
  pile       int not null default 0 check (pile >= 0),
  state      text not null default 'open' check (state in ('open', 'taken', 'lost', 'passed')),
  taken_by   text check (taken_by in ('you', 'arrival')),
  last       jsonb,
  told       boolean not null default false,
  appears_at timestamptz not null,
  created_at timestamptz not null,
  closed_at  timestamptz
);
create index wrecks_player_day on public.wrecks (player_id, created_at);
create index wrecks_fleet_open on public.wrecks (fleet_id) where state = 'open';
alter table public.wrecks enable row level security;
revoke all on table public.wrecks from public, anon, authenticated;
comment on table public.wrecks is
  '0613: one row a wreck a company''s trip sighted (its voyage is its key): the good, what a dive of weight 1 brings up (base, units), the dives made, the pile found and not yet aboard, its end (taken: the pile went aboard, by her press or at her arrival; lost: a dive failed; passed: never dived), and the last dive''s result. Written by public.wreck_plan, cmd.wreck_dive, cmd.wreck_take and public.wreck_settle alone. Server only.';

-- ── 3. THE RULES ──
create function public.wreck_dive_on()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0613: THE SWITCH, read once: wreck_dive_enabled, and never beside 0486's old wreck (met only while sea_choices_storm_only is false)
  select coalesce(public.wc('wreck_dive_enabled') = 'true'::jsonb, false) and coalesce(public.wc('sea_choices_storm_only') = 'true'::jsonb, false)
$body$;

create function public.wreck_next(p_voyage uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0613: THE ONE READING OF THE NEXT DIVE of an open wreck. Null: no such open wreck, or nothing deeper (the table's last dive is
  -- made). Else {n, p, units, good, hull_pct, hull, can, why}:
  --   n        the dive's number (dives made + 1)        p      the chance it brings goods up (wreck_steps[n].p)
  --   units    what it brings up: greatest(1, round(g x base)), cut to the whole units her free hold takes beside the pile
  --   hull_pct what a failure takes from her flagship, in per cent of her best hull; hull: the same in points
  --   can      false when nothing fits (why 'hold') or a failure would take her flagship under the floor (why 'hull')
  -- The read (world.wrecks) serves this and the door (cmd.wreck_dive) draws by it: the odds shown are the odds drawn.
  select jsonb_build_object(
           'n', w.dives + 1, 'p', (s.step->>'p')::numeric, 'units', greatest(0, u.units), 'good', w.good,
           'hull_pct', round(h.pct * 100, 1), 'hull', h.dmg,
           'can', u.units >= 1 and h.fit,
           'why', case when not h.fit then 'hull' when u.units < 1 then 'hold' end)
    from public.wrecks w
   cross join lateral (select public.wc('wreck_steps') -> w.dives as step) s
   cross join lateral (select least(greatest(1, round((s.step->>'g')::numeric * w.base))::int,
                                    floor(public.fleet_free_hold(w.fleet_id) / greatest(0.001, (select g.bulk from public.goods g where g.code = w.good)))::int - w.pile) as units) u
   cross join lateral (select x.pct, round(x.best * x.pct, 2) as dmg,
                              coalesce(x.dur - round(x.best * x.pct, 2) >= x.best * greatest(0, public.wc_num('wreck_hull_floor')) and x.dur - round(x.best * x.pct, 2) > 0, false) as fit
                         from (select greatest(0, public.wc_num('wreck_hull_pct')) as pct,
                                      (select sh.durability from public.ships sh where sh.fleet_id = w.fleet_id and sh.is_flagship) as dur,
                                      (select (public.ship_base(sh.id)).durability from public.ships sh where sh.fleet_id = w.fleet_id and sh.is_flagship) as best) x) h
   where w.voyage_id = p_voyage and w.state = 'open' and jsonb_typeof(s.step) = 'object'
$body$;

create function public.wreck_row(p_voyage uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0613: one wreck as the read serves it: the fleet, the good and its name, the pile, the dives made, its state, from when it is
  -- shown and until when (her arrival), the last dive's result, and the next dive (public.wreck_next; null once it is closed or nothing is deeper).
  select jsonb_build_object('id', w.voyage_id, 'fleet', w.fleet_id, 'fleet_name', f.name, 'good', w.good,
           'good_name', (select g.name from public.goods g where g.code = w.good),
           'pile', w.pile, 'dives', w.dives, 'state', w.state, 'by', w.taken_by, 'appears_at', w.appears_at, 'deadline', v.eta, 'last', w.last,
           'next', public.wreck_next(w.voyage_id))
    from public.wrecks w
    join public.voyages v on v.id = w.voyage_id
    left join public.fleets f on f.id = w.fleet_id
   where w.voyage_id = p_voyage
$body$;

create function public.wreck_close(p_voyage uuid, p_by text, p_at timestamptz)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0613: AN OPEN WRECK ENDS WITH ITS PILE ABOARD (Take it: p_by 'you'; her arrival, or a leg that left it behind: 'arrival'). The pile
-- goes into her hold through public.fleet_load at a unit cost of 0: it blends into her line of that good, so what her cargo cost
-- is unmoved and the find is profit when it is sold. Nothing found: the wreck passed. Answers the new state; null: not open.
declare
  w       public.wrecks%rowtype;
  v_took  numeric := 0;
begin
  select * into w from public.wrecks x where x.voyage_id = p_voyage and x.state = 'open' for update;
  if w.voyage_id is null then
    return null;
  end if;
  if w.pile > 0 then
    v_took := public.fleet_load(w.fleet_id, w.good, w.pile, 0);
    update public.fleets set version = version + 1 where id = w.fleet_id;
    update public.wrecks x set state = 'taken', taken_by = p_by, pile = v_took::int, closed_at = p_at where x.voyage_id = p_voyage;
    return 'taken';
  end if;
  update public.wrecks x set state = 'passed', closed_at = p_at where x.voyage_id = p_voyage;
  return 'passed';
end
$body$;

create function public.wreck_tell(p_voyage uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0613: THE ONE EVENT of a wreck she dived (never of one that passed undived, so a fleet nobody watched writes nothing): WRECK
-- {fleet, voyage_id, port, result, good, good_name, qty, dives, hull_pct, by}. Once a wreck (told). Answers the event, or null.
declare
  w    public.wrecks%rowtype;
  v_ev uuid;
begin
  select * into w from public.wrecks x where x.voyage_id = p_voyage and x.state in ('taken', 'lost') and not x.told and x.dives > 0 for update;
  if w.voyage_id is null then
    return null;
  end if;
  v_ev := public.emit_event(w.player_id, 'WRECK', jsonb_build_object(
            'fleet', (select f.name from public.fleets f where f.id = w.fleet_id), 'voyage_id', p_voyage,
            'port', (select p.code from public.voyages v join public.ports p on p.id = v.dest_port_id where v.id = p_voyage),
            'result', w.state, 'good', w.good, 'good_name', (select g.name from public.goods g where g.code = w.good),
            'qty', case when w.state = 'taken' then w.pile else coalesce((w.last->>'lost')::int, 0) end,
            'dives', w.dives, 'hull_pct', case when w.state = 'lost' then (w.last->>'hull_pct')::numeric else 0 end, 'by', w.taken_by));
  update public.wrecks x set told = true where x.voyage_id = p_voyage;
  return v_ev;
end
$body$;

create function public.wreck_plan(p_voyage uuid, p_at timestamptz)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0613: DOES THIS DEPARTURE SIGHT A WRECK? Called by voyage.depart for a company alone, after public.sea_choice_plan (so a storm
-- met on this trip is already on record). First, whatever the switch says: a wreck her fleet left open on an earlier leg (she
-- turned at sea) ends here with its pile aboard, and is told. Dark: that one index probe, then false. Lit: her old rows go
-- (wreck_keep_days); then a leg from a harbour to another of wreck_trip_min_s or more, of a company past her first sales, with
-- no storm open on her fleet, that does not follow a leg turned back at the quay, under the day's limit, sights a wreck when its
-- draw is under wreck_chance: the good she carries most of, where a dive of weight 1 is wreck_unit_min of a unit or more, the
-- first dive's goods fit her free hold and her flagship can bear a failure. Never raises: a fault is a warning and false.
declare
  v       public.voyages%rowtype;
  r       record;
  v_secs  numeric;
  v_good  text;
  v_unit  numeric;
  v_bulk  numeric;
  v_base  numeric;
  v_first int;
begin
  begin
    for r in select x.voyage_id from public.wrecks x
              where x.fleet_id = (select y.fleet_id from public.voyages y where y.id = p_voyage) and x.state = 'open' and x.voyage_id <> p_voyage loop
      perform public.wreck_close(r.voyage_id, 'arrival', p_at);
      perform public.wreck_tell(r.voyage_id);
    end loop;
    if not public.wreck_dive_on() then
      return false;
    end if;
    select * into v from public.voyages x where x.id = p_voyage;
    if v.id is null or not exists (select 1 from public.players p where p.id = v.player_id and not p.is_npc) then
      return false;
    end if;
    delete from public.wrecks x
     where x.player_id = v.player_id and x.state <> 'open' and x.closed_at < p_at - make_interval(days => greatest(1, public.wc_int('wreck_keep_days')));
    v_secs := extract(epoch from v.eta - v.departed_at);
    if v.origin_port_id is null or v.dest_port_id is null or v.origin_port_id = v.dest_port_id
       or v_secs < public.wc_num('wreck_trip_min_s')
       or (select count(*) from public.ports p where p.id in (v.origin_port_id, v.dest_port_id) and p.kind = 'HARBOUR') <> 2
       or voyage.rng(v.id, 0, 'wreck') >= public.wc_num('wreck_chance')
       -- never beside a storm on the same trip (public.sea_choice_plan has just run for this leg)
       or exists (select 1 from public.sea_choices c where c.fleet_id = v.fleet_id and c.state = 'open')
       -- a leg that follows one turned back (cmd.divert in its first mile: ABORTED) sights nothing: the sea is not asked twice
       or coalesce((select x.status = 'ABORTED' from public.voyages x where x.fleet_id = v.fleet_id and x.id <> v.id order by x.departed_at desc, x.id limit 1), false)
       or (select count(*) from public.wrecks x where x.player_id = v.player_id
              and x.created_at >= date_trunc('day', p_at at time zone 'utc') at time zone 'utc') >= public.wc_int('wreck_day_max')
       or not public.storm_ready(v.player_id) then
      return false;
    end if;
    -- THE GOOD: the line of her cargo that cost the most (its cost on record), and what a unit of it cost her
    select c.code, c.cost / c.qty into v_good, v_unit
      from (select e.key as code, sum((e.value)::text::numeric) as qty, sum((e.value)::text::numeric * (s.cargo_basis->>e.key)::numeric) as cost
              from public.ships s cross join lateral jsonb_each(s.cargo) e
             where s.fleet_id = v.fleet_id and jsonb_typeof(e.value) = 'number' and jsonb_typeof(s.cargo_basis->e.key) = 'number'
             group by e.key) c
     where c.qty > 0 and c.cost > 0
     order by c.cost desc, c.code limit 1;
    select g.bulk into v_bulk from public.goods g where g.code = v_good;
    if v_good is null or coalesce(v_bulk, 0) <= 0 then
      return false;
    end if;
    v_base := least(public.wc_num('wreck_stake_max'), public.fleet_stock_at_cost(v.fleet_id) * public.wc_num('wreck_stake_pct')) / v_unit;
    v_first := greatest(1, round(coalesce((public.wc('wreck_steps')->0->>'g')::numeric, 1) * v_base))::int;
    if v_base < public.wc_num('wreck_unit_min') or v_base <= 0 or floor(public.fleet_free_hold(v.fleet_id) / v_bulk) < v_first then
      return false;
    end if;
    insert into public.wrecks (voyage_id, player_id, fleet_id, good, base, appears_at, created_at)
    values (v.id, v.player_id, v.fleet_id, v_good, round(v_base, 4),
            v.departed_at + make_interval(secs => (v_secs * least(1, greatest(0, public.wc_num('wreck_appear_at'))))::double precision), p_at);
    -- her flagship must be able to bear one failure, by the reading the door will use; else nothing was sighted
    if not coalesce((public.wreck_next(v.id)->>'can')::boolean, false) then
      delete from public.wrecks x where x.voyage_id = v.id;
      return false;
    end if;
    return true;
  exception when others then
    raise warning 'wreck_plan: voyage % was not judged (SQLSTATE %: %)', p_voyage, sqlstate, sqlerrm;
    return false;
  end;
end
$body$;

create function public.wreck_settle(p_voyage uuid)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0613: HER ARRIVAL (voyage.settle, the company block, before her queued orders run). One primary-key probe; no row: null. An open
-- wreck ends: its pile is put aboard (it is hers), or it passes. A wreck she dived is told once (WRECK). It does not ask the
-- switch: a pile found before the switch went off is still hers. Never raises: a fault is a warning.
declare
  v_state text;
begin
  if not exists (select 1 from public.wrecks x where x.voyage_id = p_voyage) then
    return null;
  end if;
  begin
    v_state := public.wreck_close(p_voyage, 'arrival', (select v.eta from public.voyages v where v.id = p_voyage));
    perform public.wreck_tell(p_voyage);
    return coalesce(v_state, (select x.state from public.wrecks x where x.voyage_id = p_voyage));
  exception when others then
    raise warning 'wreck_settle: voyage % was not settled (SQLSTATE %: %)', p_voyage, sqlstate, sqlerrm;
    return null;
  end;
end
$body$;

create function world.wrecks()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0613: HER WRECKS AT SEA (the client's one read). Dark {"on": false}; lit, signed out or a merchant {"on": true, "company": false};
-- lit, her company {"on", "company", "open": [public.wreck_row]}: every wreck of a voyage of hers still under way, open or already
-- ended (a wreck taken or lost stays on her fleet's row until she lands). It is served from her departure with the instant it is
-- shown from (appears_at), so her screen needs no second ask to show it; the door refuses a dive before then. Writes nothing; no draw.
declare
  v_me uuid := public.current_player_id();
begin
  if not public.wreck_dive_on() then
    return jsonb_build_object('on', false);
  end if;
  if v_me is null or coalesce((select pl.is_npc from public.players pl where pl.id = v_me), true) then
    return jsonb_build_object('on', true, 'company', false);
  end if;
  return jsonb_build_object('on', true, 'company', true,
    'open', (select coalesce(jsonb_agg(public.wreck_row(w.voyage_id) order by w.appears_at, w.voyage_id), '[]'::jsonb)
               from public.wrecks w join public.voyages v on v.id = w.voyage_id
              where w.player_id = v_me and v.status = 'SAILING'));
end
$body$;

create function cmd.wreck_dive(p_wreck uuid, p_n int)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0613: DIVE (her fleet's row at sea, one press). p_n is the dive she means (the number the read served as next.n). Under the
-- wreck's row lock: a dive already made (p_n at or under the dives on record: a second press, another tab, a reload) draws
-- NOTHING and answers what stands, {ok, again: true, wreck}. Else the next dive by public.wreck_next, drawn here and now by
-- random(): up, its units join the pile; failed, the pile is lost, her flagship loses the printed hull, the wreck ends.
-- {ok, again: false, good, wreck}. Refusals as the {ok: false} envelope: E_NOT_IN_USE (the switch), E_NO_HOUSE, E_NO_WRECK (not
-- hers, not shown yet, out of step, nothing deeper), E_TOO_LATE (ended, or she has made port), E_HOLD_FULL, E_HULL_LOW.
declare
  v_me  uuid := public.current_player_id();
  w     public.wrecks%rowtype;
  v     public.voyages%rowtype;
  nx    jsonb;
  v_up  boolean;
  v_det text;
begin
  if not public.wreck_dive_on() then
    return jsonb_build_object('ok', false, 'error_code', 'E_NOT_IN_USE', 'error_message', 'Wrecks are not open yet.', 'fixes', '[]'::jsonb);
  end if;
  if v_me is null or coalesce((select pl.is_npc from public.players pl where pl.id = v_me), true) then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_HOUSE', 'error_message', 'Found a house first.', 'fixes', '[]'::jsonb);
  end if;
  begin
    -- HER FLEET'S ROW FIRST, then the wreck's: voyage.settle's own order (it locks the fleet, and ends the wreck at her arrival), so a
    -- press in the second she lands waits for the arrival, or the arrival for the press, and neither is undone
    perform 1 from public.fleets f where f.id = (select x.fleet_id from public.wrecks x where x.voyage_id = p_wreck and x.player_id = v_me) for update;
    select * into w from public.wrecks x where x.voyage_id = p_wreck for update;
    if w.voyage_id is null or w.player_id is distinct from v_me or p_n is null or p_n < 1 then
      perform cmd.refuse('E_NO_WRECK', 'there is no such wreck');
    end if;
    if w.dives >= p_n then
      return jsonb_build_object('ok', true, 'again', true, 'wreck', public.wreck_row(p_wreck));
    end if;
    select * into v from public.voyages x where x.id = w.voyage_id;
    if w.state <> 'open' or v.status is distinct from 'SAILING' or now() >= v.eta then
      perform cmd.refuse('E_TOO_LATE', 'the wreck is behind her');
    end if;
    if now() < w.appears_at or p_n <> w.dives + 1 then
      perform cmd.refuse('E_NO_WRECK', 'no such dive');
    end if;
    perform 1 from public.ships sh where sh.fleet_id = w.fleet_id order by sh.id for update;
    nx := public.wreck_next(p_wreck);
    if nx is null then
      perform cmd.refuse('E_NO_WRECK', 'there is nothing deeper');
    end if;
    if not (nx->>'can')::boolean then
      if nx->>'why' = 'hull' then
        perform cmd.refuse('E_HULL_LOW', 'she is too damaged to dive');
      end if;
      perform cmd.refuse('E_HOLD_FULL', 'her hold is full');
    end if;
    v_up := random() < (nx->>'p')::numeric;
    if v_up then
      update public.wrecks x
         set dives = p_n, pile = x.pile + (nx->>'units')::int,
             last = jsonb_build_object('n', p_n, 'good', true, 'units', (nx->>'units')::int, 'p', nx->'p')
       where x.voyage_id = p_wreck;
    else
      update public.ships sh set durability = greatest(0, sh.durability - (nx->>'hull')::numeric) where sh.fleet_id = w.fleet_id and sh.is_flagship;
      update public.fleets set version = version + 1 where id = w.fleet_id;
      update public.wrecks x
         set dives = p_n, pile = 0, state = 'lost', closed_at = now(),
             last = jsonb_build_object('n', p_n, 'good', false, 'lost', x.pile, 'hull_pct', nx->'hull_pct', 'p', nx->'p')
       where x.voyage_id = p_wreck;
    end if;
    return jsonb_build_object('ok', true, 'again', false, 'good', v_up, 'wreck', public.wreck_row(p_wreck));
  exception when others then
    if sqlerrm !~ '^E_[A-Z0-9_]+:' then raise; end if;
    get stacked diagnostics v_det = pg_exception_detail;
    return cmd.refused_envelope(sqlerrm, v_det);
  end;
end
$body$;

create function cmd.wreck_take(p_wreck uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0613: TAKE IT (one press): the pile goes into her hold and the wreck ends (public.wreck_close). A wreck already taken answers
-- what stands, {ok, again: true, wreck}. Refusals: E_NOT_IN_USE, E_NO_HOUSE, E_NO_WRECK (not hers, or nothing found yet),
-- E_TOO_LATE (lost, passed, or she has made port: her arrival puts a pile aboard by itself).
declare
  v_me  uuid := public.current_player_id();
  w     public.wrecks%rowtype;
  v     public.voyages%rowtype;
  v_det text;
begin
  if not public.wreck_dive_on() then
    return jsonb_build_object('ok', false, 'error_code', 'E_NOT_IN_USE', 'error_message', 'Wrecks are not open yet.', 'fixes', '[]'::jsonb);
  end if;
  if v_me is null or coalesce((select pl.is_npc from public.players pl where pl.id = v_me), true) then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_HOUSE', 'error_message', 'Found a house first.', 'fixes', '[]'::jsonb);
  end if;
  begin
    perform 1 from public.fleets f where f.id = (select x.fleet_id from public.wrecks x where x.voyage_id = p_wreck and x.player_id = v_me) for update;   -- the fleet first: voyage.settle's order
    select * into w from public.wrecks x where x.voyage_id = p_wreck for update;
    if w.voyage_id is null or w.player_id is distinct from v_me then
      perform cmd.refuse('E_NO_WRECK', 'there is no such wreck');
    end if;
    if w.state = 'taken' then
      return jsonb_build_object('ok', true, 'again', true, 'wreck', public.wreck_row(p_wreck));
    end if;
    select * into v from public.voyages x where x.id = w.voyage_id;
    if w.state <> 'open' or v.status is distinct from 'SAILING' or now() >= v.eta then
      perform cmd.refuse('E_TOO_LATE', 'the wreck is behind her');
    end if;
    if w.pile < 1 then
      perform cmd.refuse('E_NO_WRECK', 'nothing has been found yet');
    end if;
    perform public.wreck_close(p_wreck, 'you', now());
    return jsonb_build_object('ok', true, 'again', false, 'wreck', public.wreck_row(p_wreck));
  exception when others then
    if sqlerrm !~ '^E_[A-Z0-9_]+:' then raise; end if;
    get stacked diagnostics v_det = pg_exception_detail;
    return cmd.refused_envelope(sqlerrm, v_det);
  end;
end
$body$;

-- grants: the read and the two doors to authenticated alone; the cores to nobody (service_role too: the platform grants execute on
-- a new function by default, 0484's refusal)
do $gr$
declare
  q text;
begin
  foreach q in array array['world.wrecks()', 'cmd.wreck_dive(uuid,integer)', 'cmd.wreck_take(uuid)'] loop
    execute format('revoke all on function %s from public, anon, service_role', q::regprocedure);
    execute format('grant execute on function %s to authenticated', q::regprocedure);
  end loop;
  foreach q in array array['public.wreck_dive_on()', 'public.wreck_next(uuid)', 'public.wreck_row(uuid)', 'public.wreck_close(uuid,text,timestamp with time zone)',
                           'public.wreck_tell(uuid)', 'public.wreck_plan(uuid,timestamp with time zone)', 'public.wreck_settle(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', q::regprocedure);
  end loop;
end
$gr$;
comment on function world.wrecks() is
  '0613: her wrecks at sea: each with its pile, the next dive''s odds, units and what a failure costs (public.wreck_next: the door draws by the same reading). Dark {"on": false}. A read. Client door.';
comment on function cmd.wreck_dive(uuid, integer) is
  '0613: one dive of a wreck, drawn at the press under the row''s lock; a dive already made draws nothing ({again: true}). Client door.';
comment on function cmd.wreck_take(uuid) is
  '0613: the pile of a wreck goes into her hold at no cost, and the wreck ends. Client door.';

-- ── 4. THE HUNKS, THE SELF-ASSERT, THE PROBE ──
do $m$
declare
  c_new    constant text[] := array['public.wreck_dive_on()', 'public.wreck_next(uuid)', 'public.wreck_row(uuid)', 'public.wreck_close(uuid,text,timestamp with time zone)',
                                    'public.wreck_tell(uuid)', 'public.wreck_plan(uuid,timestamp with time zone)', 'public.wreck_settle(uuid)',
                                    'world.wrecks()', 'cmd.wreck_dive(uuid,integer)', 'cmd.wreck_take(uuid)'];
  c_hunked constant text[] := array['voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)', 'voyage.settle(uuid,timestamp with time zone)', 'public.client_rpc_entry_points()'];
  c_keys   constant text[] := array['wreck_dive_enabled', 'wreck_chance', 'wreck_trip_min_s', 'wreck_appear_at', 'wreck_day_max', 'wreck_stake_pct', 'wreck_stake_max',
                                    'wreck_unit_min', 'wreck_steps', 'wreck_hull_pct', 'wreck_hull_floor', 'wreck_keep_days'];
  c_ua     constant uuid := '00000000-0613-4000-8000-0000000000a1';
  c_ub     constant uuid := '00000000-0613-4000-8000-0000000000a2';
  c_name   constant text := 'Casa do Mergulho 0613';
  v_t0     timestamptz := clock_timestamp();
  v_h      record;
  x        record;
  v_def    text;
  v_pre    text;
  v_n      int;
  v_note   text := '';
  v_lived  boolean := false;
  v_a      uuid;
  v_b      uuid;
  v_fa     uuid;
  v_from   uuid;
  v_to     uuid;
  v_good   text;
  v_vy     uuid;
  v_w      public.wrecks%rowtype;
  v_r      jsonb;
  v_read   jsonb;
  v_nx     jsonb;
  v_eta    timestamptz;
  v_best   numeric;
  v_dur    numeric;
  v_evs    bigint;
  v_led    bigint;
  v_coin   bigint;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── THE HUNKS (each occurs exactly once in the live body, and reverses) ──
  create temp table hunks_0613 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0613 values
  ('voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)', 1,
$h$    perform public.sea_choice_plan(v_voyage, p_at);   -- 0486: does this long trip meet a storm, a wreck or a strange sail? (dark: one knob read; never raises)
$h$,
$h$    perform public.sea_choice_plan(v_voyage, p_at);   -- 0486: does this long trip meet a storm, a wreck or a strange sail? (dark: one knob read; never raises)
    perform public.wreck_plan(v_voyage, p_at);   -- 0613: does this trip sight a wreck she can dive? never beside a storm (dark: one index probe, two knob reads; never raises)
$h$),
  ('voyage.settle(uuid,timestamp with time zone)', 1,
$h$      perform public.sea_choice_settle(v.id);
$h$,
$h$      perform public.sea_choice_settle(v.id);
      -- 0613: a wreck sighted on this trip ends at her arrival: a pile found and not taken is put aboard, before her queued orders run (public.wreck_settle; one primary-key probe; never raises)
      perform public.wreck_settle(v.id);
$h$),
  ('public.client_rpc_entry_points()', 1,
$h$      ('cmd',         'land_stores',           'uuid, boolean'),$h$,
$h$      ('cmd',         'land_stores',           'uuid, boolean'),
      -- 0613: a wreck sighted at sea: the read (each wreck with its next dive's odds), one dive, and the pile into her hold
      ('world',       'wrecks',                ''),
      ('cmd',         'wreck_dive',            'uuid, integer'),
      ('cmd',         'wreck_take',            'uuid'),$h$);

  for v_h in select h.fn from hunks_0613 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0613 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0613 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0613 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0613 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0613 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── SELF-ASSERT: the catalog, the knobs, the doors, the table ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) is distinct from (select pre.fns from pre_0613 pre) then
    raise exception '0613 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text, ',' order by q.oid::regprocedure::text))
        from pg_proc q where q.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q))))
     is distinct from (select pre.meta from pre_0613 pre) then
    raise exception '0613 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
        from public.world_config c where c.key <> all (c_keys)) is distinct from (select pre.cfg from pre_0613 pre)
     or (select count(*) from public.world_config c where c.key = any (c_keys)) <> 12
     or public.wc('wreck_dive_enabled') <> 'false'::jsonb or public.wreck_dive_on()
     or public.wc_num('wreck_chance') <> 0.25 or public.wc_int('wreck_trip_min_s') <> 180 or public.wc_num('wreck_appear_at') <> 0.10
     or public.wc_int('wreck_day_max') <> 8 or public.wc_num('wreck_stake_pct') <> 0.01 or public.wc_int('wreck_stake_max') <> 5000
     or public.wc_num('wreck_unit_min') <> 0.5 or public.wc_num('wreck_hull_pct') <> 0.05 or public.wc_num('wreck_hull_floor') <> 0.5
     or public.wc_int('wreck_keep_days') <> 3 or jsonb_array_length(public.wc('wreck_steps')) <> 5
     -- each dive is riskier than the last, and every chance is a chance
     or exists (select 1 from jsonb_array_elements(public.wc('wreck_steps')) with ordinality s(e, i)
                 where not ((s.e->>'p')::numeric > 0 and (s.e->>'p')::numeric < 1 and (s.e->>'g')::numeric > 0)
                    or (s.i > 1 and (s.e->>'p')::numeric >= (public.wc('wreck_steps') -> (s.i::int - 2) ->> 'p')::numeric)) then
    raise exception '0613 self-assert FAIL: the knobs are not as written, another knob moved, or the switch is not dark';
  end if;
  if (select count(*) from pg_proc p where p.oid = any (c_new::regprocedure[]::oid[]) and p.provolatile = 's') <> 4   -- the switch, the next dive, the row, the read
     or (select count(*) from public.client_rpc_entry_points() e
          where e.fn = any (array['world.wrecks()', 'cmd.wreck_dive(uuid,integer)', 'cmd.wreck_take(uuid)']::regprocedure[])
            and has_function_privilege('authenticated', e.fn, 'execute') and not has_function_privilege('anon', e.fn, 'execute')
            and not has_function_privilege('service_role', e.fn, 'execute')) <> 3
     or exists (select 1 from unnest(c_new[1:7]) u(q)
                 where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                    or has_function_privilege('service_role', u.q::regprocedure, 'execute'))
     or has_table_privilege('authenticated', 'public.wrecks', 'select,insert,update,delete') or has_table_privilege('anon', 'public.wrecks', 'select,insert,update,delete')
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.wrecks'::regclass)
     or (select count(*) from public.client_write_grants()) <> 0
     -- the doors are her own press: no function calls them (no standing answer, no job, no Repeat)
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.prosrc ~ 'wreck_(dive|take)\s*\(') then
    raise exception '0613 self-assert FAIL: a read is not STABLE, a door is not registered for authenticated alone, a core is reachable by a client, or a function presses a door';
  end if;

  -- ── THE PROBE, rolled back by a raised sentinel. Every figure it leans on is set here ──
  begin
    -- a harbour far enough from Lisbon that she is under way for the whole scene, with a stored course
    select a.id, r.port_id into v_from, v_to
      from public.ports a cross join lateral voyage.reach_from(a.id) r join public.ports b on b.id = r.port_id and b.kind = 'HARBOUR'
     where a.code = 'LIS' and a.kind = 'HARBOUR' and r.nm between 300 and 1100 and public.sea_course(a.id, r.port_id) is not null
     order by r.nm, b.code limit 1;
    select g.code into v_good from public.goods g where g.bulk = 1 order by g.code limit 1;
    if v_from is null or v_to is null or v_good is null then
      raise exception '0613 self-assert FAIL: the world has no harbour 300 to 1,100 miles from Lisbon with a stored course, or no good of bulk 1';
    end if;
    -- a founding in a closed economy is paid out of her capital's purse: the probe fills its own
    insert into public.port_treasury (port_id)
    select cp.id from public.nations n join public.ports cp on cp.code = n.capital_port_code and cp.kind = 'HARBOUR' where n.code = 'PRT'
    on conflict (port_id) do nothing;
    update public.port_treasury t set ducats = greatest(t.ducats, 10000000)
     where t.port_id in (select cp.id from public.nations n join public.ports cp on cp.code = n.capital_port_code where n.code = 'PRT');
    v_a := public.new_house(c_ua, c_name, 'PRT');
    v_b := public.new_house(c_ub, c_name || ' B', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null, ready_at = null where id = v_fa;
    -- her stores for the trip, and 100 units at 500 (a cargo at cost 50,000; stores kept out of the hold's sum by their own switch)
    update public.world_config set value = 'true'::jsonb where key = 'ship_stores_separate';
    select (public.ship_base(s.id)).durability into v_best from public.ships s where s.fleet_id = v_fa and s.is_flagship;
    update public.ships set water_t = 30, food_t = 30, cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500), hold_grace_until = null,
           durability = v_best
     where fleet_id = v_fa;
    perform cmd.assume_identity(c_ua);
    update public.world_config set value = 'false'::jsonb where key in ('sea_choices_enabled', 'first_cargo_enabled');
    update public.world_config set value = 'true'::jsonb where key = 'sea_choices_storm_only';
    update public.world_config set value = to_jsonb(0) where key in ('hazard_p_max', 'wreck_trip_min_s', 'wreck_appear_at');
    update public.world_config set value = to_jsonb(1) where key = 'wreck_chance';
    update public.world_config set value = to_jsonb(0.05) where key = 'wreck_stake_pct';   -- base 5 units: dives of 5, 5, 8
    update public.world_config set value = to_jsonb(6) where key = 'sea_choices_after_sales';

    -- (a) DARK: nothing is sighted, the read says so, the door refuses
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, now());
    if exists (select 1 from public.wrecks) or world.wrecks() <> '{"on": false}'::jsonb or (cmd.wreck_dive(v_vy, 1)->>'error_code') is distinct from 'E_NOT_IN_USE'
       or (cmd.wreck_take(v_vy)->>'error_code') is distinct from 'E_NOT_IN_USE' then
      raise exception '0613 self-assert FAIL: dark, a wreck was sighted, the read is not {"on": false}, or a door did not refuse';
    end if;
    update public.voyages set status = 'ARRIVED' where id = v_vy;
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null, ready_at = null where id = v_fa;
    update public.world_config set value = 'true'::jsonb where key = 'wreck_dive_enabled';

    -- (b) LIT, IN HER FIRST SALES: nothing; and never beside 0486's old wreck
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, now());
    update public.world_config set value = 'false'::jsonb where key = 'sea_choices_storm_only';
    if exists (select 1 from public.wrecks) or public.wreck_dive_on() then
      raise exception '0613 self-assert FAIL: a company with no sale sighted a wreck, or the switch is on beside the old wreck';
    end if;
    update public.world_config set value = 'true'::jsonb where key = 'sea_choices_storm_only';
    update public.world_config set value = to_jsonb(0) where key = 'sea_choices_after_sales';
    update public.voyages set status = 'ARRIVED' where id = v_vy;
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null, ready_at = null where id = v_fa;

    -- (c) SIGHTED: the good she carries, 5 units a dive of weight 1; the read's next dive is public.wreck_next's, to the byte
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, now());
    select * into v_w from public.wrecks w where w.voyage_id = v_vy;
    v_read := world.wrecks();
    v_nx := public.wreck_next(v_vy);
    if v_w.voyage_id is null or v_w.good <> v_good or v_w.base <> 5 or v_w.state <> 'open' or v_w.pile <> 0
       or jsonb_array_length(v_read->'open') <> 1 or v_read #> '{open,0,next}' <> v_nx or (v_nx->>'n')::int <> 1 or (v_nx->>'p')::numeric <> 0.85
       or (v_nx->>'units')::int <> 5 or (v_nx->>'hull_pct')::numeric <> 5 or (v_nx->>'hull')::numeric <> round(v_best * 0.05, 2) or (v_nx->>'can')::boolean is not true then
      raise exception '0613 self-assert FAIL: the wreck sighted is not the good she carries at 5 units a dive, or the read''s next dive is not the door''s: % / %', to_jsonb(v_w), v_read;
    end if;
    -- a stranger, a dive out of step, a take with nothing found: refused, nothing moved
    perform cmd.assume_identity(c_ub);
    v_r := cmd.wreck_dive(v_vy, 1);
    perform cmd.assume_identity(c_ua);
    if (v_r->>'error_code') is distinct from 'E_NO_WRECK' or (cmd.wreck_dive(v_vy, 2)->>'error_code') is distinct from 'E_NO_WRECK'
       or (cmd.wreck_take(v_vy)->>'error_code') is distinct from 'E_NO_WRECK' or (select w.dives from public.wrecks w where w.voyage_id = v_vy) <> 0 then
      raise exception '0613 self-assert FAIL: a stranger''s dive, a dive out of step or a take of nothing was not refused: %', v_r;
    end if;

    -- (d) A DIVE BRINGS UP WHAT WAS PRINTED; THE SAME PRESS TWICE DRAWS ONCE; TAKE IT puts the pile aboard and her cargo's cost is unmoved
    update public.world_config set value = '[{"p": 1, "g": 1}, {"p": 1, "g": 1}, {"p": 0, "g": 1.5}]'::jsonb where key = 'wreck_steps';
    v_r := cmd.wreck_dive(v_vy, 1);
    if (v_r->>'ok')::boolean is not true or (v_r->>'again')::boolean or (v_r->>'good')::boolean is not true or (v_r #>> '{wreck,pile}')::int <> 5
       or (cmd.wreck_dive(v_vy, 1)->>'again')::boolean is not true or (select w.pile from public.wrecks w where w.voyage_id = v_vy) <> 5 then
      raise exception '0613 self-assert FAIL: a dive did not bring up the units printed, or the same press drew twice: %', v_r;
    end if;
    v_r := cmd.wreck_dive(v_vy, 2);
    v_coin := (select p.ducats from public.players p where p.id = v_a);
    v_r := cmd.wreck_take(v_vy);
    select * into v_w from public.wrecks w where w.voyage_id = v_vy;
    if (v_r->>'ok')::boolean is not true or v_w.state <> 'taken' or v_w.taken_by <> 'you' or v_w.pile <> 10
       or public.fleet_cargo_qty(v_fa, v_good) <> 110 or public.fleet_stock_at_cost(v_fa) <> 50000
       or (select p.ducats from public.players p where p.id = v_a) <> v_coin
       or (cmd.wreck_take(v_vy)->>'again')::boolean is not true or public.fleet_cargo_qty(v_fa, v_good) <> 110
       or (cmd.wreck_dive(v_vy, 3)->>'error_code') is distinct from 'E_TOO_LATE'
       or world.wrecks() #>> '{open,0,state}' <> 'taken' or world.wrecks() #> '{open,0,next}' <> 'null'::jsonb then
      raise exception '0613 self-assert FAIL: Take it did not put 10 units aboard at no cost, or the wreck went on after it: % / %', v_r, to_jsonb(v_w);
    end if;
    -- her arrival tells it once, and only now
    if exists (select 1 from public.events e where e.player_id = v_a and e.kind = 'WRECK') then
      raise exception '0613 self-assert FAIL: a wreck was told before her arrival';
    end if;
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    if (select count(*) from public.events e where e.player_id = v_a and e.kind = 'WRECK' and e.payload->>'result' = 'taken' and (e.payload->>'qty')::int = 10
           and (e.payload->>'dives')::int = 2 and e.payload->>'by' = 'you') <> 1
       or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'WRECK') <> 1
       or (select v.status from public.voyages v where v.id = v_vy) <> 'ARRIVED' then
      raise exception '0613 self-assert FAIL: her arrival did not tell the wreck she took, once';
    end if;
    v_note := 'Take it: 10 units aboard, cargo at cost 50,000 unmoved';

    -- (e) A FAILED DIVE loses the pile, takes the printed hull and nothing else, and ends the wreck
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null, ready_at = null where id = v_fa;
    update public.ships set cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500) where fleet_id = v_fa;
    update public.ships set durability = v_best where fleet_id = v_fa;
    update public.world_config set value = '[{"p": 1, "g": 1}, {"p": 0, "g": 1}]'::jsonb where key = 'wreck_steps';
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, now());
    v_r := cmd.wreck_dive(v_vy, 1);
    v_nx := public.wreck_next(v_vy);
    select coalesce(sum(l.ducats_delta), 0) into v_led from public.ledger l where l.player_id = v_a;
    v_coin := (select p.ducats from public.players p where p.id = v_a);
    v_r := cmd.wreck_dive(v_vy, 2);
    select * into v_w from public.wrecks w where w.voyage_id = v_vy;
    select s.durability into v_dur from public.ships s where s.fleet_id = v_fa and s.is_flagship;
    if (v_nx->>'p')::numeric <> 0 or (v_r->>'ok')::boolean is not true or (v_r->>'good')::boolean or v_w.state <> 'lost' or v_w.pile <> 0 or (v_w.last->>'lost')::int <> 5
       or v_dur <> v_best - (v_nx->>'hull')::numeric or v_dur <> v_best - round(v_best * 0.05, 2)
       or public.fleet_cargo_qty(v_fa, v_good) <> 100 or public.fleet_stock_at_cost(v_fa) <> 50000
       or (select p.ducats from public.players p where p.id = v_a) <> v_coin
       or (select coalesce(sum(l.ducats_delta), 0) from public.ledger l where l.player_id = v_a) <> v_led
       or public.fleet_unfit(v_fa) is not null
       or (cmd.wreck_dive(v_vy, 2)->>'again')::boolean is not true or (select s.durability from public.ships s where s.fleet_id = v_fa and s.is_flagship) <> v_dur
       or (cmd.wreck_dive(v_vy, 3)->>'error_code') is distinct from 'E_TOO_LATE' or (cmd.wreck_take(v_vy)->>'error_code') is distinct from 'E_TOO_LATE' then
      raise exception '0613 self-assert FAIL: a failed dive did not lose the pile and the printed hull alone, or the wreck went on: % / % / hull % of %', v_r, to_jsonb(v_w), v_dur, v_best;
    end if;
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    if (select count(*) from public.events e where e.player_id = v_a and e.kind = 'WRECK' and e.payload->>'result' = 'lost' and (e.payload->>'qty')::int = 5
           and (e.payload->>'hull_pct')::numeric = 5) <> 1 then
      raise exception '0613 self-assert FAIL: her arrival did not tell the wreck she lost';
    end if;
    v_note := v_note || format('; a failed dive: pile of 5 lost, hull %s -> %s, cargo and coin unmoved', v_best, v_dur);

    -- (f) A PILE FOUND AND NOT TAKEN IS HERS AT HER ARRIVAL
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null, ready_at = null where id = v_fa;
    update public.ships set cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500) where fleet_id = v_fa;
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, now());
    v_r := cmd.wreck_dive(v_vy, 1);
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    select * into v_w from public.wrecks w where w.voyage_id = v_vy;
    if v_w.state <> 'taken' or v_w.taken_by <> 'arrival' or public.fleet_cargo_qty(v_fa, v_good) <> 105 or public.fleet_stock_at_cost(v_fa) <> 50000
       or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'WRECK' and e.payload->>'by' = 'arrival' and (e.payload->>'qty')::int = 5) <> 1 then
      raise exception '0613 self-assert FAIL: a pile not taken was not put aboard at her arrival: %', to_jsonb(v_w);
    end if;

    -- (g) AN UNANSWERED WRECK PASSES: nothing moves and nothing is told
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null, ready_at = null where id = v_fa;
    update public.ships set cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500) where fleet_id = v_fa;
    select count(*) into v_evs from public.events e where e.player_id = v_a and e.kind = 'WRECK';
    select s.durability into v_dur from public.ships s where s.fleet_id = v_fa and s.is_flagship;
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, now());
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    if (select w.state from public.wrecks w where w.voyage_id = v_vy) is distinct from 'passed' or public.fleet_cargo_qty(v_fa, v_good) <> 100
       or (select s.durability from public.ships s where s.fleet_id = v_fa and s.is_flagship) <> v_dur
       or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'WRECK') <> v_evs then
      raise exception '0613 self-assert FAIL: an unanswered wreck did not pass with nothing moved and nothing told';
    end if;

    -- (h) NOTHING IS SIGHTED: a hurt flagship; a full hold; the day's limit; a storm on the same trip
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null, ready_at = null where id = v_fa;
    update public.ships set durability = round(v_best * 0.52, 2) where fleet_id = v_fa and is_flagship;
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, now());
    if exists (select 1 from public.wrecks w where w.voyage_id = v_vy) then
      raise exception '0613 self-assert FAIL: a flagship that could not bear a failure sighted a wreck';
    end if;
    update public.voyages set status = 'ARRIVED' where id = v_vy;
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null, ready_at = null where id = v_fa;
    update public.ships set durability = v_best where fleet_id = v_fa;
    update public.ships s set cargo = jsonb_build_object(v_good, public.ship_hold_capacity(s.id) - 2), cargo_basis = jsonb_build_object(v_good, 500) where s.fleet_id = v_fa;
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, now());
    if exists (select 1 from public.wrecks w where w.voyage_id = v_vy) then
      raise exception '0613 self-assert FAIL: a hold with no room for the first dive sighted a wreck';
    end if;
    update public.voyages set status = 'ARRIVED' where id = v_vy;
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null, ready_at = null where id = v_fa;
    update public.ships s set cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500) where s.fleet_id = v_fa;
    update public.world_config set value = to_jsonb((select count(*) from public.wrecks w where w.player_id = v_a)) where key = 'wreck_day_max';
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, now());
    if exists (select 1 from public.wrecks w where w.voyage_id = v_vy) then
      raise exception '0613 self-assert FAIL: a company at the day''s limit sighted a wreck';
    end if;
    update public.voyages set status = 'ARRIVED' where id = v_vy;
    update public.fleets set status = 'DOCKED', port_id = v_from, lat = null, lon = null, ready_at = null where id = v_fa;
    update public.world_config set value = to_jsonb(100) where key = 'wreck_day_max';
    update public.world_config set value = 'true'::jsonb where key in ('sea_choices_enabled', 'sea_orders_enabled');
    update public.world_config set value = to_jsonb(1) where key = 'sea_choices_chance';
    update public.world_config set value = to_jsonb(0) where key in ('sea_choices_trip_min_s', 'sea_choices_full_s');
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_from, v_to)), v_from, v_to, now());
    if not exists (select 1 from public.sea_choices c where c.voyage_id = v_vy and c.kind = 'storm') or exists (select 1 from public.wrecks w where w.voyage_id = v_vy) then
      raise exception '0613 self-assert FAIL: a trip that met a storm sighted a wreck too (or met no storm: the scene is wrong)';
    end if;
    v_note := v_note || '; a pile not taken is hers at arrival; unanswered it passes untold; a hurt flagship, a full hold, the day''s limit and a storm sight nothing';
    raise exception using errcode = 'ZX613', message = 'PROBE_ROLLBACK_0613';
  exception when sqlstate 'ZX613' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0613 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name like c_name || '%' or p.auth_uid in (c_ua, c_ub)) or exists (select 1 from public.wrecks)
     or public.wc('wreck_dive_enabled') <> 'false'::jsonb or public.wc_num('wreck_chance') <> 0.25 or jsonb_array_length(public.wc('wreck_steps')) <> 5
     or public.current_player_id() is not null then
    raise exception '0613 self-assert FAIL: the probe left something behind';
  end if;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0613 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0613 self-assert ok: A WRECK IS DIVED (dark). % hunks once and reversing; grants and volatility unmoved; no other function or knob moved; the read and two doors registered for authenticated alone, pressed by no function; one table (RLS, no client grant). Probe (rolled back): dark and in her first sales nothing is sighted; the read''s next dive is the door''s; the same press draws once; %. % ms.',
    (select count(*) from hunks_0613), v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
