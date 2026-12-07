-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 0554 - THE SEA IS ANSWERED BEFORE SHE SAILS  (dark: the owner's switch sea_orders_enabled, false; lit, each fleet holds ONE standing
--        answer per kind of sea choice - storm, wreck, strange sail - set on the Go sheet; a choice met at sea is answered at once by it
--        and no card asks; and a fleet that never chose an order against raiders and has no gun that can fire sails under PAY, not FIGHT)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-07 (row 402, the plan's Leg 1, change 5): "Answer sea choices before leaving. One standing answer per fleet per kind
--   (as the raid order is), shown on the Go sheet with its cost; the card on arrival says what happened."
-- WHY (docs/design/gameplay-2026-12-07/systems-audit.md 1.2 and 2.6; player-run.md problem 7): 17 of 17 sea choices offered on prod were
--   settled by the safe default and none was answered: the card appears a quarter of the way into a 16-minute trip, when nobody is
--   watching. And the raid order nobody chose is FIGHT, which a founding hull with no guns loses: raids hit 6 of 31 voyages in the run.
-- WHAT (DECIDED BY DEFAULT; the owner may reverse any of it). Everything below is behind sea_orders_enabled; dark, every answer is as before.
--   THE STANDING ANSWER (public.fleet_sea_orders: one row a fleet a kind; public.sea_order_of(fleet, kind) THE ONE READING): her row when
--     it still names an option of the kind's table (public.sea_choice_options, 0486), else the table's SAFE option (shelter / pass / away):
--     the cheapest answer that risks nothing. cmd.sea_order(fleet, kind, option) keeps it (her own fleet; E_NOT_IN_USE dark,
--     E_NO_SUCH_FLEET, E_BAD_ORDER). It may change at any time and takes hold at her next departure.
--   THE READ world.sea_orders(fleet, cargo, danger) (STABLE; the Go sheet's): dark, or choices at sea dark, or not her fleet {"on": false}.
--     Lit {on, stake, chance, min_s, kinds: [{kind, order, options}]}: each kind's options with their odds and coin from the ONE table, at
--     the stake her cargo aboard plus the cargo this plan buys (p_cargo, at cost) would set, the danger the sheet knows (null: 1) and her
--     guns as they are. Nothing is a forecast of a draw: the odds are the table's own.
--   AT SEA (public.sea_choice_plan, ONE hunk): the event set at her departure is answered at once by her fleet's standing answer
--     (chosen, decided_by 'order'). The coin still moves at her arrival, through the city purse, by 0486's own settle (ONE hunk: its event
--     and row say by 'order'). world.sea_choices (ONE hunk) no longer serves an answered event as open, so HQ's card does not ask.
--   AGAINST RAIDERS (public.raid_order_of(fleet), THE ONE READING of a fleet's order, read by the four that read the table themselves:
--     world.raid_read, voyage.freeze_order, public.battle_opening_stance, and cmd.raid_order's writer): her row; with no row, lit, a
--     COMPANY's fleet with no hull that can fire (public.hulls_can_fire: world.raid_read's own test, moved to one function) is PAY;
--     otherwise FIGHT, as before. Lit, a pressed FIGHT is kept as a row (the check now admits it), so a gunless fleet that chose to fight
--     fights. A merchant's fleet never reads past the row and the switch.
-- ONE AUTHORITY EACH: a kind's standing answer, public.sea_order_of; a fleet's order against raiders, public.raid_order_of; "can she
--   fire", public.hulls_can_fire; the options and their coin, public.sea_choice_options (0486, unmoved); the settle, public.sea_choice_settle.
-- NOT CHANGED: the chance of an event, its kinds, the stake, every option's odds and coin, the draw of an end, the money path (public.city_pays
--   / public.pay_city), the price of a Pay (public.raid_price), a fight, a merchant's order (none), the beat's statements.
-- LOAD (expected extra rows a minute): none dark (one knob read at a departure that freezes an order, one in a company's event plan).
--   Lit: no cron job and no beat step; at a company's departure with no order row one fleets-players probe and one voyage.fleet_hulls read
--   (her own hulls); one row written by a press of hers; one update of her own event row at an eligible departure. A merchant's departure:
--   the row probe it already made, plus one knob read.
-- ROWS: public.fleet_sea_orders: at most three rows a fleet (one a kind), written by a press.
--   -- retention: none, bounded by three rows a fleet (one a kind); a row goes with its fleet (on delete cascade)
--   -- budget: no cron job, no autovacuum or fillfactor change; a press writes one row
-- LOCKS: CREATE TABLE x1 (new), ALTER TABLE x2 (a check constraint each, on public.fleet_raid_orders and public.sea_choices: both a few
--   rows, validated in a moment), CREATE FUNCTION x6, CREATE OR REPLACE x8 by hunks. TIME: a few seconds. BUDGET: statement_timeout 60 s,
--   lock_timeout 5 s; fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED: the client asks world.sea_orders; until the push lands the read is refused and the Go
--   sheet draws nothing of this (as while dark).
-- ROLLBACK (forward, owner only): QUICK, sea_orders_enabled false (no event is answered, the door refuses, the read is {"on": false}, a
--   fleet with no row fights; a kept FIGHT row reads FIGHT, as no row does). Full: scripts/ops/harness/sea-ask/rollback-0554.md.
-- SELF-ASSERT: the hunks once each and reversing; no other function moved; the hunked bodies' grants, volatility, definer, search path and
--   owner unmoved; the one knob; the two doors registered for authenticated alone; every core server only; the table no client's. THE PROBE
--   (rolled back; one transaction): dark the door refuses, the read is {"on": false}, a fleet with no row fights and a pressed FIGHT keeps no
--   row; lit a fleet with no row and no gun pays (one that can fire fights), a pressed FIGHT is kept, her standing answers are kept and
--   read, a departure's event is answered by them at once and is not served as open, and her arrival settles it by 'order' to the ducat.
--   Proof 258 plays the rest.
-- VERSION: 0554 (0548 and 0550-0553 are other open PRs'; no hunk here touches a line of theirs).
-- news: none (dark: nothing changes for a player until the owner lights sea_orders_enabled)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

-- ── 0. GUARD, AND THE PRE-IMAGE (every function this file does not hunk or create: it must not move) ──
do $g$
begin
  if exists (select 1 from public.world_config where key = 'sea_orders_enabled') or to_regclass('public.fleet_sea_orders') is not null then
    raise exception '0554 refuses: it has been applied once';
  end if;
  if to_regprocedure('public.sea_choice_options(text,bigint,numeric,numeric)') is null or to_regprocedure('public.sea_choice_plan(uuid,timestamp with time zone)') is null
     or to_regprocedure('public.sea_choice_settle(uuid)') is null or to_regprocedure('world.sea_choices()') is null
     or to_regprocedure('cmd.raid_order(uuid,text)') is null or to_regprocedure('world.raid_read(uuid)') is null
     or to_regprocedure('voyage.freeze_order(jsonb,uuid)') is null or to_regprocedure('public.battle_opening_stance(uuid)') is null
     or to_regprocedure('voyage.fleet_hulls(uuid)') is null or to_regprocedure('voyage.escort_score(uuid)') is null
     or to_regclass('public.fleet_raid_orders') is null or to_regclass('public.sea_choices') is null then
    raise exception '0554 refuses: 0486, 0357 or 0353 is not in this world';
  end if;
  create temp table pre_0554 on commit drop as
    select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) as fns,
           (select md5(string_agg(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text, ',' order by q.oid::regprocedure::text))
              from pg_proc q where q.oid in ('cmd.raid_order(uuid,text)'::regprocedure, 'world.raid_read(uuid)'::regprocedure, 'voyage.freeze_order(jsonb,uuid)'::regprocedure,
                                             'public.battle_opening_stance(uuid)'::regprocedure, 'public.sea_choice_plan(uuid,timestamp with time zone)'::regprocedure,
                                             'public.sea_choice_settle(uuid)'::regprocedure, 'world.sea_choices()'::regprocedure, 'public.client_rpc_entry_points()'::regprocedure)) as meta,
           (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) as cfg
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
       and p.oid not in ('cmd.raid_order(uuid,text)'::regprocedure, 'world.raid_read(uuid)'::regprocedure, 'voyage.freeze_order(jsonb,uuid)'::regprocedure,
                         'public.battle_opening_stance(uuid)'::regprocedure, 'public.sea_choice_plan(uuid,timestamp with time zone)'::regprocedure,
                         'public.sea_choice_settle(uuid)'::regprocedure, 'world.sea_choices()'::regprocedure, 'public.client_rpc_entry_points()'::regprocedure);
end
$g$;

-- ── 1. THE KNOB ──
insert into public.world_config (key, value, description) values
  ('sea_orders_enabled', 'false'::jsonb,
   '0554: THE SWITCH (the owner''s). true: each fleet holds one standing answer per kind of sea choice (cmd.sea_order; none kept: the safe option), a choice met at sea is answered by it at once and HQ''s card does not ask (the coin still moves at her arrival), and a company''s fleet with no order against raiders and no hull that can fire sails under PAY, not FIGHT. false: every answer is as before 0554; the door refuses E_NOT_IN_USE and world.sea_orders is {"on": false}.');

-- ── 2. THE TABLE, AND THE TWO CHECKS ──
-- retention: none, bounded by three rows a fleet (one a kind); a row goes with its fleet (on delete cascade)
create table public.fleet_sea_orders (
  fleet_id  uuid not null references public.fleets(id) on delete cascade,
  kind      text not null check (kind in ('storm', 'wreck', 'sail')),
  option    text not null,
  set_at    timestamptz not null default now(),
  primary key (fleet_id, kind)
);
alter table public.fleet_sea_orders enable row level security;
revoke all on table public.fleet_sea_orders from public, anon, authenticated;
comment on table public.fleet_sea_orders is
  '0554: a fleet''s standing answer to one kind of sea choice (storm, wreck, strange sail). NO ROW IS THE SAFE OPTION. Written by cmd.sea_order only; read through public.sea_order_of. No client reads or writes it.';

-- a pressed FIGHT is kept while sea_orders_enabled is lit (no row is then PAY for a fleet with no guns)
alter table public.fleet_raid_orders drop constraint fleet_raid_orders_raid_order_check;
alter table public.fleet_raid_orders add constraint fleet_raid_orders_raid_order_check check (raid_order in ('FIGHT', 'FLEE', 'PAY'));
comment on table public.fleet_raid_orders is
  '0353, 0554: a fleet''s standing order when raiders close: FLEE or PAY, and FIGHT when pressed while sea_orders_enabled is lit. NO ROW: public.raid_order_of says (FIGHT; lit, PAY for a company''s fleet with no hull that can fire). Written by cmd.raid_order only. No client reads or writes it.';
-- an event answered by her fleet's standing answer says so
alter table public.sea_choices drop constraint sea_choices_decided_by_check;
alter table public.sea_choices add constraint sea_choices_decided_by_check check (decided_by in ('you', 'default', 'order'));

-- ── 3. THE RULES ──
create function public.sea_orders_on()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0554: THE SWITCH, read once: world_config sea_orders_enabled.
  select coalesce(public.wc('sea_orders_enabled') = 'true'::jsonb, false)
$body$;

create function public.hulls_can_fire(p_hulls jsonb)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $body$
  -- 0554: CAN ANY OF THESE HULLS FIRE? voyage.fleet_hulls' rows: attack, accuracy and hull left (public.fight_volley's own test, as
  -- world.raid_read asked it since 0353; moved here so the read and the default order ask one question). Pure.
  select exists (select 1 from jsonb_array_elements(coalesce(p_hulls, '[]'::jsonb)) e
                  where (e->>'attack')::numeric > 0 and (e->>'accuracy')::numeric > 0 and (e->>'hull')::numeric > 0)
$body$;

create function public.raid_order_of(p_fleet uuid)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0554: THE ONE READING OF A FLEET'S STANDING ORDER AGAINST RAIDERS: FIGHT, FLEE or PAY. Her row (public.fleet_raid_orders). With no row:
-- FIGHT, as since 0353; but while sea_orders_enabled is lit a COMPANY's fleet with no hull that can fire is PAY (a fight she cannot win is
-- not the order nobody chose). A merchant's fleet stops at the switch and the company probe. The callers ask public.raid_orders_on()
-- themselves, as before.
declare
  v text;
begin
  select o.raid_order into v from public.fleet_raid_orders o where o.fleet_id = p_fleet;
  if v is not null then
    return v;
  end if;
  if not public.sea_orders_on()
     or not exists (select 1 from public.fleets f join public.players p on p.id = f.player_id where f.id = p_fleet and not p.is_npc) then
    return 'FIGHT';
  end if;
  return case when public.hulls_can_fire(voyage.fleet_hulls(p_fleet)) then 'FIGHT' else 'PAY' end;
end
$body$;

create function public.sea_order_of(p_fleet uuid, p_kind text)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0554: THE ONE READING OF A FLEET'S STANDING ANSWER TO A KIND OF SEA CHOICE: her row when it still names an option of the kind's
  -- table (public.sea_choice_options; the keys do not depend on the stake, the danger or her guns), else the table's safe option.
  with t as (select e.o->>'key' as key, (e.o->>'safe')::boolean as safe
               from jsonb_array_elements(public.sea_choice_options(p_kind, 1000, 1, 0)) e(o))
  select coalesce((select o.option from public.fleet_sea_orders o
                    where o.fleet_id = p_fleet and o.kind = p_kind and o.option in (select t.key from t)),
                  (select t.key from t where t.safe limit 1))
$body$;

create function cmd.sea_order(p_fleet uuid, p_kind text, p_option text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0554: A FLEET'S STANDING ANSWER TO ONE KIND OF SEA CHOICE (the Go sheet, one press): storm, wreck or sail, and an option of that kind's
-- table. It may change at any time; it takes hold at her next departure (public.sea_choice_plan). {ok, kind, option} or the refusal
-- envelope: E_NO_HOUSE, E_NOT_IN_USE (the switch off), E_NO_SUCH_FLEET, E_BAD_ORDER.
declare
  v_player uuid := public.current_player_id();
  v_det    text;
begin
  if v_player is null then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_HOUSE', 'error_message', 'Found a house first.', 'fixes', '[]'::jsonb);
  end if;
  begin
    if not public.sea_orders_on() then
      perform cmd.refuse('E_NOT_IN_USE', 'standing answers at sea are not in use yet');
    end if;
    if not exists (select 1 from public.fleets f where f.id = p_fleet and f.player_id = v_player) then
      perform cmd.refuse('E_NO_SUCH_FLEET', 'no such fleet of yours');
    end if;
    if p_kind is null or p_kind not in ('storm', 'wreck', 'sail') or p_option is null
       or not exists (select 1 from jsonb_array_elements(public.sea_choice_options(p_kind, 1000, 1, 0)) e(o) where e.o->>'key' = p_option) then
      perform cmd.refuse('E_BAD_ORDER', 'no such answer');
    end if;
    insert into public.fleet_sea_orders (fleet_id, kind, option) values (p_fleet, p_kind, p_option)
    on conflict (fleet_id, kind) do update set option = excluded.option, set_at = now();
    return jsonb_build_object('ok', true, 'kind', p_kind, 'option', p_option);
  exception when others then
    if sqlerrm !~ '^E_[A-Z0-9_]+:' then raise; end if;
    get stacked diagnostics v_det = pg_exception_detail;
    return cmd.refused_envelope(sqlerrm, v_det);
  end;
end
$body$;

create function world.sea_orders(p_fleet uuid, p_cargo bigint, p_danger numeric)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0554: THE GO SHEET'S READ of her fleet's standing answers at sea. Dark (sea_orders_enabled or sea_choices_enabled false), signed out or
-- not her fleet: {"on": false}. Lit: {on, stake, chance, min_s, kinds: [{kind, order, options}]}.
--   stake    what an event on this trip would be played for: her cargo aboard at cost plus p_cargo (the cargo this plan buys, at cost),
--            times sea_choices_stake_pct, held to its floor and ceiling: public.sea_choice_plan's own arithmetic.
--   chance   sea_choices_chance: the share of long trips that meet an event; min_s the shortest trip that can (real seconds).
--   kinds    storm, wreck, sail: her standing answer (public.sea_order_of) and the kind's options with their odds and coin
--            (public.sea_choice_options at this stake, p_danger - null: 1 - and her guns as they are).
-- Writes nothing; no draw is in it.
declare
  v_me    uuid := public.current_player_id();
  v_stake bigint;
  v_guns  numeric;
  v_dng   numeric := least(5, greatest(1, coalesce(p_danger, 1)));
begin
  if not public.sea_orders_on() or not public.sea_choices_on() or v_me is null
     or not exists (select 1 from public.fleets f where f.id = p_fleet and f.player_id = v_me) then
    return jsonb_build_object('on', false);
  end if;
  v_guns := round(coalesce(voyage.escort_score(p_fleet), 0), 2);
  v_stake := least(public.wc_int('sea_choices_stake_max'),
                   greatest(public.wc_int('sea_choices_stake_min'),
                            round((public.fleet_stock_at_cost(p_fleet) + greatest(coalesce(p_cargo, 0), 0)) * public.wc_num('sea_choices_stake_pct'))::bigint));
  return jsonb_build_object(
    'on', true, 'stake', v_stake, 'chance', public.wc_num('sea_choices_chance'), 'min_s', public.wc_int('sea_choices_trip_min_s'),
    'kinds', (select jsonb_agg(jsonb_build_object('kind', k.kind, 'order', public.sea_order_of(p_fleet, k.kind),
                                                  'options', public.sea_choice_options(k.kind, v_stake, v_dng, v_guns)) order by k.ord)
                from (values (1, 'storm'), (2, 'wreck'), (3, 'sail')) k(ord, kind)));
end
$body$;

-- grants: the two doors to authenticated alone; every core server only (service_role too: the platform grants execute on a new function
-- by default, 0484's refusal)
do $gr$
declare
  q text;
begin
  foreach q in array array['cmd.sea_order(uuid,text,text)', 'world.sea_orders(uuid,bigint,numeric)'] loop
    execute format('revoke all on function %s from public, anon, service_role', q::regprocedure);
    execute format('grant execute on function %s to authenticated', q::regprocedure);
  end loop;
  foreach q in array array['public.sea_orders_on()', 'public.hulls_can_fire(jsonb)', 'public.raid_order_of(uuid)', 'public.sea_order_of(uuid,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', q::regprocedure);
  end loop;
end
$gr$;
comment on function world.sea_orders(uuid, bigint, numeric) is
  '0554: her fleet''s standing answers at sea, with each option''s odds and coin at this trip''s stake (dark {"on": false}). A read. Client door.';
comment on function cmd.sea_order(uuid, text, text) is
  '0554: keep her fleet''s standing answer to one kind of sea choice. Client door; dark E_NOT_IN_USE.';

-- ── 4. THE HUNKS, THE SELF-ASSERT, THE PROBE ──
do $m$
declare
  c_new    constant text[] := array['public.sea_orders_on()', 'public.hulls_can_fire(jsonb)', 'public.raid_order_of(uuid)', 'public.sea_order_of(uuid,text)',
                                    'cmd.sea_order(uuid,text,text)', 'world.sea_orders(uuid,bigint,numeric)'];
  c_doors  constant text[] := array['cmd.sea_order(uuid,text,text)', 'world.sea_orders(uuid,bigint,numeric)'];
  c_hunked constant text[] := array['cmd.raid_order(uuid,text)', 'world.raid_read(uuid)', 'voyage.freeze_order(jsonb,uuid)', 'public.battle_opening_stance(uuid)',
                                    'public.sea_choice_plan(uuid,timestamp with time zone)', 'public.sea_choice_settle(uuid)', 'world.sea_choices()',
                                    'public.client_rpc_entry_points()'];
  c_ua     constant uuid := '00000000-0554-4000-8000-0000000000a1';
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  x           record;
  v_def       text;
  v_pre       text;
  v_n         int;
  v_note      text := '';
  v_lived     boolean := false;
  v_day       timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';   -- 00:00 UTC of today: the scene starts at 01:00
  v_a         uuid;
  v_fa        uuid;
  v_lis       uuid;
  v_to        uuid;
  v_good      text;
  v_vy        uuid;
  v_c         public.sea_choices%rowtype;
  v_opt       jsonb;
  v_res       jsonb;
  v_r         jsonb;
  v_read      jsonb;
  v_eta       timestamptz;
  v_led       bigint;
  v_fire      boolean;
  v_want      text;
  v_segs      jsonb := '[{"sea": "probe"}, {"sea": "probe"}]'::jsonb;
  v_mine      text;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── THE HUNKS (each occurs exactly once in the live body, and reverses) ──
  create temp table hunks_0554 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0554 values
  ('cmd.raid_order(uuid,text)', 1,
$h$    if p_order = 'FIGHT' then
$h$,
$h$    if p_order = 'FIGHT' and not public.sea_orders_on() then   -- 0554: lit, a pressed FIGHT is kept as a row (no row is then PAY for a fleet with no guns)
$h$),
  ('world.raid_read(uuid)', 1,
$h$    'order', coalesce((select o.raid_order from public.fleet_raid_orders o where o.fleet_id = p_fleet), 'FIGHT'),
    'guns', exists (select 1 from jsonb_array_elements(v_hulls) e
                     where (e->>'attack')::numeric > 0 and (e->>'accuracy')::numeric > 0 and (e->>'hull')::numeric > 0),
$h$,
$h$    'order', public.raid_order_of(p_fleet),   -- 0554: the one reading (no row: FIGHT; lit, PAY for a fleet with no hull that can fire)
    'guns', public.hulls_can_fire(v_hulls),   -- 0554: the same test, in one function
$h$),
  ('voyage.freeze_order(jsonb,uuid)', 1,
$h$                               from public.fleet_raid_orders o where o.fleet_id = p_fleet), p_segments) end
$h$,
$h$                               from (select public.raid_order_of(p_fleet) as raid_order) o   -- 0554: the one reading; FIGHT freezes nothing, as no row did
                              where o.raid_order in ('FLEE', 'PAY')), p_segments) end
$h$),
  ('public.battle_opening_stance(uuid)', 1,
$h$  select coalesce((select o.raid_order
                     from public.fleet_raid_orders o
                     join public.fleets f on f.id = o.fleet_id
                     join public.players p on p.id = f.player_id
                    where o.fleet_id = p_fleet and not p.is_npc and public.raid_orders_on()), 'FIGHT')
$h$,
$h$  -- 0554: her order by the one reading (public.raid_order_of: her row; lit, PAY for a company's fleet with no row and no hull that can fire)
  select coalesce((select public.raid_order_of(f.id)
                     from public.fleets f
                     join public.players p on p.id = f.player_id
                    where f.id = p_fleet and not p.is_npc and public.raid_orders_on()), 'FIGHT')
$h$),
  ('public.sea_choice_plan(uuid,timestamp with time zone)', 1,
$h$            v.departed_at + make_interval(secs => (v_secs * least(1, greatest(0, public.wc_num('sea_choices_appear_at'))))::double precision), p_at);
$h$,
$h$            v.departed_at + make_interval(secs => (v_secs * least(1, greatest(0, public.wc_num('sea_choices_appear_at'))))::double precision), p_at);
    -- 0554: her fleet's standing answer for this kind answers the event at once (no card asks; the coin moves at her arrival, as before)
    if public.sea_orders_on() then
      update public.sea_choices c set chosen = public.sea_order_of(v.fleet_id, v_kind), chosen_at = p_at, decided_by = 'order' where c.voyage_id = v.id;
    end if;
$h$),
  ('public.sea_choice_settle(uuid)', 1,
$h$    v_by := case when c.chosen is null then 'default' else 'you' end;
$h$,
$h$    v_by := case when c.chosen is null then 'default' when c.decided_by = 'order' then 'order' else 'you' end;   -- 0554: answered by her fleet's standing answer
$h$),
  ('world.sea_choices()', 1,
$h$              where c.player_id = v_me and c.state = 'open' and c.appears_at <= now() and v.status = 'SAILING'),
$h$,
$h$              where c.player_id = v_me and c.state = 'open' and c.appears_at <= now() and v.status = 'SAILING'
                and c.decided_by is distinct from 'order'),   -- 0554: an event her standing answer took is not asked
$h$),
  ('public.client_rpc_entry_points()', 1,
$h$      ('world',       'sea_choices',           ''),$h$,
$h$      ('world',       'sea_choices',           ''),
      -- 0554: a fleet's standing answers at sea (dark: the door E_NOT_IN_USE, the read {"on": false})
      ('cmd',         'sea_order',             'uuid, text, text'),
      ('world',       'sea_orders',            'uuid, bigint, numeric'),$h$);

  for v_h in select h.fn from hunks_0554 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0554 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0554 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0554 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0554 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0554 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── SELF-ASSERT: the catalog, the knob, the doors ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) is distinct from (select pre.fns from pre_0554 pre) then
    raise exception '0554 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text, ',' order by q.oid::regprocedure::text))
        from pg_proc q where q.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q))))
     is distinct from (select pre.meta from pre_0554 pre) then
    raise exception '0554 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c where c.key <> 'sea_orders_enabled')
       is distinct from (select pre.cfg from pre_0554 pre)
     or public.wc('sea_orders_enabled') is distinct from 'false'::jsonb or public.sea_orders_on() then
    raise exception '0554 self-assert FAIL: another knob moved, or the switch is not dark';
  end if;
  if (select count(*) from pg_proc p
       where p.oid = any (array['public.sea_orders_on()', 'public.raid_order_of(uuid)', 'public.sea_order_of(uuid,text)', 'world.sea_orders(uuid,bigint,numeric)']::regprocedure[]::oid[])
         and p.provolatile = 's') <> 4
     or (select p.provolatile from pg_proc p where p.oid = 'public.hulls_can_fire(jsonb)'::regprocedure) <> 'i' then
    raise exception '0554 self-assert FAIL: a read is not STABLE, or the gun test is not pure';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e
       where (e.schema_name, e.function_name, e.arg_types) in (('cmd', 'sea_order', 'uuid, text, text'), ('world', 'sea_orders', 'uuid, bigint, numeric'))
         and e.fn is not null and has_function_privilege('authenticated', e.fn, 'execute') and not has_function_privilege('anon', e.fn, 'execute')
         and not has_function_privilege('service_role', e.fn, 'execute')) <> 2
     or exists (select 1 from unnest(c_new) u(q)
                 where u.q <> all (c_doors)
                   and (has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                        or has_function_privilege('service_role', u.q::regprocedure, 'execute')))
     or has_table_privilege('authenticated', 'public.fleet_sea_orders', 'select,insert,update,delete')
     or has_table_privilege('anon', 'public.fleet_sea_orders', 'select,insert,update,delete')
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.fleet_sea_orders'::regclass)
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0554 self-assert FAIL: a door is not registered for authenticated alone, a core is reachable by a client or service_role, or the table is';
  end if;
  -- the pure parts as written: the gun test, and the safe option of each kind (no fleet: no row)
  if public.hulls_can_fire('[{"attack": 0, "accuracy": 50, "hull": 400}, {"attack": 12, "accuracy": 50, "hull": 0}]'::jsonb)
     or not public.hulls_can_fire('[{"attack": 0, "accuracy": 50, "hull": 400}, {"attack": 12, "accuracy": 50, "hull": 1}]'::jsonb)
     or public.hulls_can_fire(null) or public.hulls_can_fire('[]'::jsonb)
     or public.sea_order_of(null, 'storm') is distinct from 'shelter' or public.sea_order_of(null, 'wreck') is distinct from 'pass'
     or public.sea_order_of(null, 'sail') is distinct from 'away' or public.sea_order_of(null, 'calm') is not null then
    raise exception '0554 self-assert FAIL: the gun test or the safe answers are not as written';
  end if;

  -- ── THE PROBE, rolled back by a raised sentinel ──
  begin
    select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    v_a := public.new_house(c_ua, 'Casa da Ordem 0554', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    update public.players p set ducats = 200000 where p.id = v_a;
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
    select g.code into v_good from public.goods g where g.bulk > 0 order by g.bulk, g.code limit 1;
    update public.ships set water_t = 500, food_t = 500, cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500)
     where fleet_id = v_fa;
    select r.port_id into v_to
      from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
     where r.nm >= 150 and public.sea_course(v_lis, r.port_id) is not null
     order by r.nm, r.code limit 1;
    if v_to is null or v_good is null then
      raise exception '0554 self-assert FAIL: the world has no harbour with a stored course from Lisbon, or no good';
    end if;
    perform cmd.assume_identity(c_ua);
    update public.world_config set value = 'true'::jsonb where key in ('raid_orders_enabled', 'sea_choices_enabled');
    update public.world_config set value = to_jsonb(1) where key = 'sea_choices_chance';
    update public.world_config set value = to_jsonb(0) where key = 'sea_choices_trip_min_s';
    v_fire := public.hulls_can_fire(voyage.fleet_hulls(v_fa));
    v_want := case when v_fire then 'FIGHT' else 'PAY' end;

    -- (a) DARK: the door refuses, the read is {"on": false}, a fleet with no row fights, a pressed FIGHT keeps no row
    v_r := cmd.raid_order(v_fa, 'FIGHT');
    if cmd.sea_order(v_fa, 'storm', 'push')->>'error_code' is distinct from 'E_NOT_IN_USE' or world.sea_orders(v_fa, 0, null) is distinct from '{"on": false}'::jsonb
       or exists (select 1 from public.fleet_sea_orders) or public.raid_order_of(v_fa) <> 'FIGHT' or world.raid_read(v_fa)->>'order' <> 'FIGHT'
       or (world.raid_read(v_fa)->>'guns')::boolean is distinct from v_fire or public.battle_opening_stance(v_fa) <> 'FIGHT'
       or voyage.freeze_order(v_segs, v_fa) is distinct from v_segs
       or (v_r->>'ok')::boolean is not true or exists (select 1 from public.fleet_raid_orders o where o.fleet_id = v_fa) then
      raise exception '0554 self-assert FAIL: dark, the door opened, the read is not {"on": false}, a fleet with no row does not fight, or a pressed FIGHT kept a row';
    end if;
    update public.world_config set value = 'true'::jsonb where key = 'sea_orders_enabled';

    -- (b) LIT, AGAINST RAIDERS: no row and no gun is PAY (a fleet that can fire still fights); a pressed FIGHT is kept; FLEE and PAY as before
    if public.raid_order_of(v_fa) <> v_want or world.raid_read(v_fa)->>'order' <> v_want or public.battle_opening_stance(v_fa) <> v_want
       or voyage.leg_order(voyage.freeze_order(v_segs, v_fa)->1) is distinct from nullif(v_want, 'FIGHT') then
      raise exception '0554 self-assert FAIL: lit, a fleet with no row (can fire: %) is not %: % / % / %', v_fire, v_want, public.raid_order_of(v_fa),
        world.raid_read(v_fa)->>'order', public.battle_opening_stance(v_fa);
    end if;
    v_r := cmd.raid_order(v_fa, 'FIGHT');
    if (v_r->>'ok')::boolean is not true or (select o.raid_order from public.fleet_raid_orders o where o.fleet_id = v_fa) is distinct from 'FIGHT'
       or public.raid_order_of(v_fa) <> 'FIGHT' or public.battle_opening_stance(v_fa) <> 'FIGHT' or voyage.freeze_order(v_segs, v_fa) is distinct from v_segs then
      raise exception '0554 self-assert FAIL: lit, a pressed FIGHT was not kept, or it froze an order on her segments';
    end if;
    v_r := cmd.raid_order(v_fa, 'FLEE');
    if public.raid_order_of(v_fa) <> 'FLEE' or voyage.leg_order(voyage.freeze_order(v_segs, v_fa)->0) is distinct from 'FLEE'
       or (select count(*) from public.fleet_raid_orders o where o.fleet_id = v_fa) <> 1 then
      raise exception '0554 self-assert FAIL: lit, FLEE was not kept and frozen';
    end if;
    -- a merchant's fleet never reads past the row and the company probe
    if exists (select 1 from public.fleets f join public.players p on p.id = f.player_id where p.is_npc)
       and (select public.raid_order_of(f.id) from public.fleets f join public.players p on p.id = f.player_id where p.is_npc order by f.id limit 1) <> 'FIGHT' then
      raise exception '0554 self-assert FAIL: a merchant''s fleet with no row does not fight';
    end if;

    -- (c) LIT, HER STANDING ANSWERS: none kept is the safe one; a press is kept; the wrong ones refused; the read serves them with their coin
    if public.sea_order_of(v_fa, 'storm') <> 'shelter' or public.sea_order_of(v_fa, 'wreck') <> 'pass' or public.sea_order_of(v_fa, 'sail') <> 'away' then
      raise exception '0554 self-assert FAIL: with none kept, her answers are not the safe ones';
    end if;
    -- the presses first, each its own statement (an OR's terms are not evaluated in the order written)
    v_r := cmd.sea_order(v_fa, 'storm', 'push');
    v_read := cmd.sea_order(v_fa, 'wreck', 'salvage');
    v_res := cmd.sea_order(v_fa, 'wreck', 'dive');
    v_opt := cmd.sea_order(v_fa, 'sail', 'hail');
    if (v_r->>'ok')::boolean is not true or (v_read->>'ok')::boolean is not true or (v_res->>'ok')::boolean is not true or (v_opt->>'ok')::boolean is not true
       or v_opt is distinct from '{"ok": true, "kind": "sail", "option": "hail"}'::jsonb
       or (select count(*) from public.fleet_sea_orders o where o.fleet_id = v_fa) <> 3
       or public.sea_order_of(v_fa, 'storm') <> 'push' or public.sea_order_of(v_fa, 'wreck') <> 'dive' or public.sea_order_of(v_fa, 'sail') <> 'hail' then
      raise exception '0554 self-assert FAIL: the door did not keep her answers: % / % / % / %', v_r, v_read, v_res, v_opt;
    end if;
    if cmd.sea_order(v_fa, 'storm', 'dive')->>'error_code' is distinct from 'E_BAD_ORDER' or cmd.sea_order(v_fa, 'calm', 'push')->>'error_code' is distinct from 'E_BAD_ORDER'
       or cmd.sea_order(gen_random_uuid(), 'storm', 'push')->>'error_code' is distinct from 'E_NO_SUCH_FLEET' then
      raise exception '0554 self-assert FAIL: the door took a wrong answer';
    end if;
    if (select count(*) from public.fleet_sea_orders o where o.fleet_id = v_fa) <> 3 or public.sea_order_of(v_fa, 'storm') <> 'push' then
      raise exception '0554 self-assert FAIL: a refused press moved her answers';
    end if;
    v_read := world.sea_orders(v_fa, 0, null);
    if (v_read->>'on')::boolean is not true or (v_read->>'stake')::bigint <> 5000 or jsonb_array_length(v_read->'kinds') <> 3
       or v_read #>> '{kinds,0,kind}' <> 'storm' or v_read #>> '{kinds,0,order}' <> 'push' or v_read #>> '{kinds,1,order}' <> 'dive' or v_read #>> '{kinds,2,order}' <> 'hail'
       or v_read #> '{kinds,1,options}' <> public.sea_choice_options('wreck', 5000, 1, round(coalesce(voyage.escort_score(v_fa), 0), 2))
       or (world.sea_orders(v_fa, 30000, 3)->>'stake')::bigint <> 8000
       or world.sea_orders(v_fa, 30000, 3) #> '{kinds,0,options}' <> public.sea_choice_options('storm', 8000, 3, round(coalesce(voyage.escort_score(v_fa), 0), 2)) then
      raise exception '0554 self-assert FAIL: the read does not serve her answers at the trip''s stake: %', left(v_read::text, 600);
    end if;

    -- (d) LIT, A DEPARTURE'S EVENT IS ANSWERED AT ONCE by her standing answer, is not served as open, and HER ARRIVAL SETTLES IT by 'order'
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
    select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    v_mine := public.sea_order_of(v_fa, v_c.kind);
    if v_c.voyage_id is null or v_c.state <> 'open' or v_c.chosen is distinct from v_mine or v_c.decided_by is distinct from 'order'
       or v_c.chosen_at is distinct from v_day + interval '1 hour' or v_mine not in ('push', 'dive', 'hail') then
      raise exception '0554 self-assert FAIL: the event was not answered at once by her standing answer: %', to_jsonb(v_c);
    end if;
    update public.sea_choices set appears_at = now() - interval '1 second' where voyage_id = v_vy;
    if jsonb_array_length(world.sea_choices()->'open') <> 0 then
      raise exception '0554 self-assert FAIL: an answered event is still served as open';
    end if;
    select o.e into v_opt from jsonb_array_elements(v_c.options) o(e) where o.e->>'key' = v_mine;
    v_res := public.sea_choice_result(v_vy, v_opt);
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
    select coalesce(sum(l.ducats_delta), 0) into v_led from public.ledger l where l.player_id = v_a and l.kind in ('SEA_FIND', 'SEA_LOSS');
    if (select v.status from public.voyages v where v.id = v_vy) <> 'ARRIVED' or v_c.state <> 'settled' or v_c.decided_by <> 'order'
       or v_c.outcome->>'by' <> 'order' or v_c.outcome->>'option' <> v_mine or (v_c.outcome->'good') <> (v_res->'good')
       or (v_c.outcome->>'full')::bigint <> (v_res->>'amount')::bigint or v_led <> (v_c.outcome->>'amount')::bigint
       or not exists (select 1 from public.events e where e.player_id = v_a and e.kind = 'SEA_CHOICE' and e.payload->>'voyage_id' = v_vy::text
                         and e.payload->>'by' = 'order' and (e.payload->>'amount')::bigint = v_led) then
      raise exception '0554 self-assert FAIL: her arrival did not settle the answered event by her order to the ducat: % / ledger %', to_jsonb(v_c), v_led;
    end if;
    v_note := format('lit a fleet with no row (can fire: %s) is %s; %s answered %s at once and settled %s', v_fire, v_want, v_c.kind, v_mine, v_c.outcome->>'amount');

    -- (e) THE SWITCH BACK (the quick rollback): a pressed FIGHT keeps no row again and no row fights; the next event is left to HQ's card
    update public.world_config set value = 'false'::jsonb where key = 'sea_orders_enabled';
    update public.fleets set status = 'DOCKED', port_id = v_to, lat = null, lon = null where id = v_fa;
    v_r := cmd.raid_order(v_fa, 'FIGHT');
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_to, v_lis)), v_to, v_lis, v_eta + interval '10 minutes');
    if public.raid_order_of(v_fa) <> 'FIGHT' or exists (select 1 from public.fleet_raid_orders o where o.fleet_id = v_fa)
       or not exists (select 1 from public.sea_choices c where c.voyage_id = v_vy and c.state = 'open' and c.chosen is null and c.decided_by is null)
       or cmd.sea_order(v_fa, 'storm', 'shelter')->>'error_code' is distinct from 'E_NOT_IN_USE' then
      raise exception '0554 self-assert FAIL: with the switch set back, an order or an answer still counts';
    end if;
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{}', true);
    raise exception using errcode = 'ZX554', message = 'PROBE_ROLLBACK_0554';
  exception when sqlstate 'ZX554' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0554 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name = 'Casa da Ordem 0554' or p.auth_uid = c_ua)
     or exists (select 1 from public.fleet_sea_orders)
     or public.wc('sea_orders_enabled') is distinct from 'false'::jsonb
     or (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c where c.key <> 'sea_orders_enabled')
          is distinct from (select pre.cfg from pre_0554 pre)
     or public.current_player_id() is not null then
    raise exception '0554 self-assert FAIL: the probe left something behind';
  end if;

  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0554 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0554 self-assert ok: THE SEA IS ANSWERED BEFORE SHE SAILS (dark). % hunks once and reversing; grants and volatility unmoved; no other function moved; two doors registered for authenticated alone, every core server only (service_role too); one table (RLS, no client grant); one knob (sea_orders_enabled false), no other knob moved. Probe (rolled back): dark a fleet with no row fights and the door refuses; %. % ms.',
    (select count(*) from hunks_0554), v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
