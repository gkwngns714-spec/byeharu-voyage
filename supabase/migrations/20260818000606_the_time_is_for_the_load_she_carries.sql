-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (a quote grows honest; no rule of the game moves)
-- 0606 - THE TIME IS FOR THE LOAD SHE CARRIES  (world.route_legs, asked a leg with the cargo her plan carries on it, answers the
--        time that leg will take; one function new, two hunks; no table, no switch, no knob, no job, no beat step)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE PLAY-TEST, 2026-12-27 (docs/dev-log/2026-12-27-clear-words.md, 5): a trip planned at 47 minutes took 64. Send's Time is
--   world.route_legs' `days`: the leg's miles "at her speed now" (0346, voyage.fleet_speed). Her speed falls with her load
--   (voyage.ship_speed_of: k x (1 - load_speed_penalty 0.25 x fill)), she planned with an empty hold, and the plan then bought a full
--   one. A full hold takes a third longer than an empty one, and nothing said so. The price at arrival (world.sale_totals `in_s`), a
--   ship job's clock and the plan's wages lean on that same time.
-- WHAT WAS THERE, AND IS USED: world.trip_leg (0361, 0454, 0459, 0536) is one leg of a trip AS THE GAME SAILS IT: her casks topped
--   up before it as cmd.do_sail tops her, her speed as she leaves (voyage.depart freezes exactly that), the days settled, the casks
--   eaten. world.trip_cost and Trade's board walk a trip with it. world.trip_stow (0459) puts a buy on the way into her walked hulls
--   as public.fleet_load will. Nothing of the speed rule is written again here.
-- WHAT THIS DOES: a leg of p_legs may carry `load`: the tons of goods she carries on it by her plan (the client knows its plan; the
--   speed rule stays here). For such a leg that leaves a harbour, `days` is world.trip_leg's sail_days with her hulls stowed with
--   that load (world.trip_laden, new: the cargo set, not added), her casks walked from leg to leg in the order asked. A leg asked
--   without `load` answers as before, to the digit: the Map's route bar, the passage plans and every other caller are unmoved.
--   Every leg also answers `stop_s`: the real seconds a call at its harbour takes before she can sail on (world.trip_stop_seconds,
--   the one reading; 0 while the economy is open), so a plan of several stops can add them as world.trip_cost does.
--   A leg that begins at sea (`from` null: she is under way) keeps the old figure: her voyage's speed is frozen already.
--   NOT TOUCHED: `shut`, `via`, `sea`, `supplies` (the gate judges her as she is now; cmd.do_sail's own gate is the last net).
-- WEATHER stays outside the figure, as before (0602 holds it to a quarter of the trip, on about 1 to 3.5 trips in 100).
-- MERCHANTS, CROWN AND PIRATE SHIPS: untouched. world.route_legs is a client read (it answers null for a fleet that is not the
--   caller's); no function calls it (asserted below: no other body names `route_legs(`), and no other function's body moves
--   (asserted below by the fingerprint of every function of the four schemas).
-- LOAD: none on the beat; no job. A read with `load`: one world.trip_hulls and one voyage.fleet_speed_parts a call (each read once,
--   as world.trip_cost reads them) and one world.trip_leg a leg; asked by the Send tray when her plan rests.
-- ROWS: none.   -- budget: none (no table, no job, no index, no cron schedule, no knob; one function new, two hunks).
-- LOCKS: CREATE FUNCTION x1, CREATE OR REPLACE x1 by hunks (world.route_legs; lock_timeout 5 s). TIME: a second or two.
-- ROLLBACK (forward): the two hunks reversed (the file's own pre-image), world.trip_laden dropped. QUICK: a client that sends no
--   `load` reads the old figure.
-- SELF-ASSERT: the hunks once and reversing; no other function moved; the hunked body's grants, volatility and owner unmoved; the new
--   function server only and STABLE; no function calls world.route_legs. THE PROBE (rolled back; every figure it leans on is set
--   inside it): a new company at Lisbon; a leg asked with no load answers the old figure; the same leg asked with a full hold answers
--   more; then she is loaded to that hold and sent through the real door (cmd.do_sail), and the days it froze are the days answered.
-- VERSION: 0606 (0604 and 0605 stand below it; this file touches no line of theirs).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

do $g$
begin
  if to_regprocedure('world.trip_laden(jsonb,numeric)') is not null then
    raise exception '0606 refuses: it has been applied once';
  end if;
  if to_regprocedure('world.route_legs(uuid,jsonb)') is null or to_regprocedure('world.trip_leg(jsonb,jsonb,numeric,boolean,numeric)') is null
     or to_regprocedure('world.trip_stow(jsonb,numeric,numeric)') is null or to_regprocedure('world.trip_hulls(uuid)') is null
     or to_regprocedure('world.trip_stop_seconds()') is null or to_regprocedure('voyage.fleet_speed_parts(uuid,boolean)') is null then
    raise exception '0606 refuses: 0346, 0361, 0454 or 0459 is not in this world';
  end if;
  create temp table pre_0606 on commit drop as
    select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) as fns,
           (select md5(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text)
              from pg_proc q where q.oid = 'world.route_legs(uuid,jsonb)'::regprocedure) as meta,
           (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) as cfg
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
       and p.oid <> 'world.route_legs(uuid,jsonb)'::regprocedure;
end
$g$;

create function world.trip_laden(p_hulls jsonb, p_tuns numeric)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0606: HER WALKED HULLS (world.trip_hulls' shape) WITH p_tuns OF CARGO ABOARD AND NO OTHER: what she carries on a leg of her plan.
  -- Her cargo is taken out of every hull (the room her stores may fill is public.ship_stores_room's for an empty hold, as
  -- world.trip_hulls reads it), then p_tuns is stowed as public.fleet_load stows a buy (world.trip_stow: the largest hull first), in
  -- hundredths of a ton so a part of a ton is stowed too. What does not fit is not carried. Read by world.route_legs. Server only.
  select world.trip_stow(
           (select coalesce(jsonb_agg(h.e || jsonb_build_object('cargo', 0, 'room', public.ship_stores_room((h.e ->> 'ship')::uuid, (h.e ->> 'cap')::numeric))
                                      order by h.i), '[]'::jsonb)
              from jsonb_array_elements(coalesce(p_hulls, '[]'::jsonb)) with ordinality h(e, i)),
           floor(greatest(coalesce(p_tuns, 0), 0) * 100), 0.01)
$body$;
revoke all on function world.trip_laden(jsonb, numeric) from public, anon, authenticated, service_role;

do $m$
declare
  c_fn     constant text := 'world.route_legs(uuid,jsonb)';
  c_new    constant text := 'world.trip_laden(jsonb,numeric)';
  c_ua     constant uuid := '00000000-0606-4000-8000-0000000000a1';
  v_t0     timestamptz := clock_timestamp();
  x        record;
  v_def    text;
  v_pre    text;
  v_n      int;
  v_lived  boolean := false;
  v_note   text := '';
  v_a      uuid;
  v_fa     uuid;
  v_lis    uuid;
  v_to     uuid;
  v_code   text;
  v_nm     numeric;
  v_course jsonb;
  v_good   text;
  v_bulk   numeric;
  v_units  int;
  v_load   numeric;
  v_old    numeric;
  v_plain  jsonb;
  v_full   jsonb;
  v_sail   jsonb;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  create temp table hunks_0606 (ord int primary key, old text, new text) on commit drop;
  insert into hunks_0606 values
  (1,
$h$  v_needs  jsonb;                  -- public.supply_needs, by each distinct length
$h$,
$h$  v_needs  jsonb;                  -- public.supply_needs, by each distinct length
  v_days   numeric;                -- 0606: the leg's days as answered
  v_load   numeric;                -- 0606: the tons of goods her plan carries on the leg (p_legs `load`); null: not said
  v_hulls  jsonb;                   -- 0606: her hulls walked along the legs asked with a load (world.trip_hulls, read once)
  v_parts  jsonb;                   -- 0606: her voyage.fleet_speed_parts, read once
  v_stop   numeric;                -- 0606: the seconds a call takes (world.trip_stop_seconds, read once)
$h$),
  (2,
$h$    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'from', v_rows[i] -> 'from',
      'to', v_rows[i] -> 'to',
      'nm', case when v_nm > 0 then round(v_nm, 1) end,
      'days', case when v_nm > 0 then round(v_nm / v_speed / 24, 2) end,
$h$,
$h$    -- 0606: THE TIME IS FOR THE LOAD SHE CARRIES. A leg asked with `load` (the tons of goods her plan carries on it) and leaving a
    -- harbour is timed as the game will sail it: her hulls stowed with that load (world.trip_laden), her casks topped up as
    -- cmd.do_sail tops her and her speed as she then leaves (world.trip_leg: what voyage.depart freezes), the casks walked on to the
    -- next leg asked. Without `load`, or from the open sea: her speed as she is now, as before.
    v_days := case when v_nm > 0 then round(v_nm / v_speed / 24, 2) end;
    v_load := case when jsonb_typeof(p_legs -> (i - 1) -> 'load') = 'number' then greatest((p_legs -> (i - 1) ->> 'load')::numeric, 0) end;
    if v_load is not null and v_nm > 0 and v_from is not null then
      v_parts := coalesce(v_parts, voyage.fleet_speed_parts(p_fleet));
      v_hulls := world.trip_laden(coalesce(v_hulls, world.trip_hulls(p_fleet)), v_load);
      select tl.hulls, round(tl.sail_days, 2) into v_hulls, v_days from world.trip_leg(v_parts, v_hulls, v_nm) tl;
    end if;
    v_stop := coalesce(v_stop, world.trip_stop_seconds());
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'from', v_rows[i] -> 'from',
      'to', v_rows[i] -> 'to',
      'nm', case when v_nm > 0 then round(v_nm, 1) end,
      'days', v_days,
      'stop_s', v_stop,   -- 0606: a call there before she can sail on, in real seconds
$h$);
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  v_pre := v_def;
  for x in select * from hunks_0606 order by ord loop
    v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
    if v_n <> 1 then
      raise exception '0606 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', x.ord, c_fn, v_n;
    end if;
    v_def := replace(v_def, x.old, x.new);
  end loop;
  execute v_def;
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  for x in select * from hunks_0606 order by ord desc loop
    if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
      raise exception '0606 self-assert FAIL: hunk % of % is not in the new body once', x.ord, c_fn;
    end if;
    v_def := replace(v_def, x.new, x.old);
  end loop;
  if v_def <> v_pre then
    raise exception '0606 self-assert FAIL: % does not reverse to its pre-image', c_fn;
  end if;

  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid not in (c_fn::regprocedure, c_new::regprocedure)) is distinct from (select pre.fns from pre_0606 pre)
     or (select md5(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text)
           from pg_proc q where q.oid = c_fn::regprocedure) is distinct from (select pre.meta from pre_0606 pre) then
    raise exception '0606 self-assert FAIL: another function moved, or the grants, volatility, definer, search path or owner of the hunked body did';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c)
       is distinct from (select pre.cfg from pre_0606 pre)
     or has_function_privilege('authenticated', c_new, 'execute') or has_function_privilege('anon', c_new, 'execute')
     or has_function_privilege('service_role', c_new, 'execute')
     or (select p.provolatile from pg_proc p where p.oid = c_new::regprocedure) <> 's' then
    raise exception '0606 self-assert FAIL: a knob moved, or the new function is reachable by a client or not STABLE';
  end if;
  -- NO FUNCTION CALLS THE READ: a merchant's plan, the beat and every job are out of its reach
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> c_fn::regprocedure
                and p.prosrc ~ 'route_legs\s*\(') then
    raise exception '0606 self-assert FAIL: a function calls world.route_legs: %',
      (select string_agg(p.oid::regprocedure::text, ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> c_fn::regprocedure and p.prosrc ~ 'route_legs\s*\(');
  end if;

  -- ── THE PROBE, rolled back. Every figure it leans on is set here ──
  begin
    update public.world_config set value = 'false'::jsonb where key in ('sea_choices_enabled', 'sea_conditions_bite', 'happenings_bite', 'map_squares_on');
    select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    -- the purse a founding draws on (a closed economy pays it out of her country's capital; production's purses can be thin)
    insert into public.port_treasury (port_id)
    select cp.id from public.nations n join public.ports cp on cp.code = n.capital_port_code and cp.kind = 'HARBOUR' where n.code = 'PRT'
    on conflict (port_id) do nothing;
    update public.port_treasury t set ducats = greatest(t.ducats, 10000000)
     where t.port_id = (select cp.id from public.nations n join public.ports cp on cp.code = n.capital_port_code and cp.kind = 'HARBOUR' where n.code = 'PRT');
    v_a := public.new_house(c_ua, 'Casa da Carga 0606', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null, ready_at = null where id = v_fa;
    update public.ships set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fa;
    perform cmd.assume_identity(c_ua);
    -- a harbour with a stored course, far enough for a hundredth of a day to show and near enough for her stores: the farthest
    -- under 420 miles that the gate calls open
    for x in select r.port_id, p.code, r.nm from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
              where r.nm between 100 and 420 and public.sea_course(v_lis, r.port_id) is not null order by r.nm desc, p.code limit 8 loop
      v_course := public.sea_course(v_lis, x.port_id);
      v_plain := world.route_legs(v_fa, jsonb_build_array(jsonb_build_object('from', 'LIS', 'to', x.code, 'course', v_course))) -> 'legs' -> 0;
      if v_plain -> 'shut' = 'null'::jsonb or (v_plain ->> 'shut') is null then
        v_to := x.port_id;
        v_code := x.code;
        exit;
      end if;
    end loop;
    if v_to is null then
      raise exception '0606 self-assert FAIL: no harbour 100 to 420 miles from Lisbon is open to a new company''s ship';
    end if;
    v_nm := (v_plain ->> 'nm')::numeric;
    -- (a) WITHOUT A LOAD: the old figure, to the digit
    v_old := round((select sum((s ->> 'nm')::numeric) from jsonb_array_elements(voyage.segments_from_course(v_course)) s) / greatest(voyage.fleet_speed(v_fa), 0.1) / 24, 2);
    if (v_plain ->> 'days')::numeric is distinct from v_old or not (v_plain ? 'stop_s') or (v_plain ->> 'stop_s')::numeric is distinct from world.trip_stop_seconds() then
      raise exception '0606 self-assert FAIL: a leg asked with no load does not answer the old days (% against %), or no stop_s: %', v_plain ->> 'days', v_old, v_plain;
    end if;
    -- (b) WITH A FULL HOLD: more days, and exactly the days the real door then freezes
    select g.code, g.bulk into v_good, v_bulk from public.goods g where g.bulk > 0 and g.bulk <= 1 order by g.bulk desc, g.code limit 1;
    v_units := floor(public.fleet_free_hold(v_fa) / v_bulk);
    v_load := v_units * v_bulk;
    v_full := world.route_legs(v_fa, jsonb_build_array(jsonb_build_object('from', 'LIS', 'to', v_code, 'course', v_course, 'load', v_load))) -> 'legs' -> 0;
    if v_units < 10 or (v_full ->> 'days')::numeric <= v_old then
      raise exception '0606 self-assert FAIL: a full hold (% tons) does not take longer: % against %', v_load, v_full ->> 'days', v_old;
    end if;
    if (v_full - 'days') is distinct from (v_plain - 'days') then
      raise exception '0606 self-assert FAIL: a load moved something other than the days: % against %', v_full, v_plain;
    end if;
    update public.ships s set cargo = jsonb_build_object(v_good, v_units), cargo_basis = jsonb_build_object(v_good, 1)
     where s.id = (select s2.id from public.ships s2 where s2.fleet_id = v_fa order by s2.id limit 1);
    v_sail := cmd.do_sail(v_fa, jsonb_build_object('dest', v_to, 'path', v_course));
    if abs((v_sail ->> 'voyage_days')::numeric - (v_full ->> 'days')::numeric) > 0.01 then
      raise exception '0606 self-assert FAIL: the days answered for a full hold (%) are not the days the sail froze (%)', v_full ->> 'days', v_sail ->> 'voyage_days';
    end if;
    v_note := format('Lisbon to %s, %s miles: %s days as she lies, %s days with %s tons aboard; cmd.do_sail then froze %s days',
                     v_code, v_nm, v_old, v_full ->> 'days', v_load, v_sail ->> 'voyage_days');
    raise exception using errcode = 'ZX606', message = 'PROBE_ROLLBACK_0606';
  exception when sqlstate 'ZX606' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0606 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name like '% 0606' or p.auth_uid = c_ua) then
    raise exception '0606 self-assert FAIL: the probe left something behind';
  end if;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0606 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0606 self-assert ok: THE TIME IS FOR THE LOAD SHE CARRIES. 2 hunks once and reversing; no other function or knob moved; the new function server only; nothing calls the read. Probe (rolled back): %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
