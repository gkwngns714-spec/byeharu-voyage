-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (dark: nothing changes for a player until the owner lights job_keeps_enabled)
-- 0550 - A JOB KEEPS ITSELF GOING  (dark: the owner's switch job_keeps_enabled, false)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER (row 112): "assign captains ... and run them continuously. you will earn gold afk." Row 402, the play test of 2026-12-07
--   (docs/design/gameplay-2026-12-07/player-run.md, problems 1 and 8): an assigned fleet stalled 20 minutes in on ONE missing crewman
--   ("Hire crew 100", and it stayed stalled: 9 hours earned 2,576), and another ran until her hull was 0 and she lay wrecked.
-- THE CAUSE, in the bodies as they stand:
--   crew   public.fleet_job_plan (0500) answers {wait: unfit, E_CREW_SHORT} for a fleet short of crew where hands can be hired, and waits
--          for HER to hire. Nothing hires. And cmd.do_hire signs new hands onto the ship with the most ROOM first, so in a fleet of two
--          the men went to the wrong ship and the flagship stayed one short.
--   hull   no plan reads her hull against a floor (0502's guard weighs ONE run against the hull she has; 0516's stop_damage is a setting
--          of a fixed job, off unless she set it). A hull worn run by run is sailed on until it is 0.
--   stores are NOT a cause: a run's own lines take them on (0508, PROVISION DAYS) and every SAIL tops her casks up (cmd.do_sail). Nothing
--          is changed for stores; proof 254 plays a run that buys its own.
-- WHAT (lit; dark every body answers as before):
--   public.job_keeps_on()   THE SWITCH, read once: world_config job_keeps_enabled.
--   public.job_keep(fleet)  WHAT A JOB'S FLEET MUST MEND BEFORE ITS NEXT RUN, as she lies docked in a harbour (a read; every figure an
--                           authority's). Null: nothing to mend (two cheap reads: her crew, her hulls), the plan goes on. Else a plan:
--       crew    a ship has fewer hands than she needs to sail (public.fleet_crew_shortfall) and hands are to be had here
--               (public.port_hires): {lines: [HIRE n]} for exactly the hands she lacks, at the Inn's price (public.crew_hire_cost; paid
--               by cmd.do_hire through public.pay_city, where every hire's coin goes). Her purse under that price: {wait: unfit,
--               code: E_CREW_SHORT, sentence: "purse 33, 1 crew cost 100"}, asked again 10 minutes on or at the first run after her
--               own hire (0500's wait, unchanged). No hands here: null, and 0500's stop stands (E_CREW_SHORT).
--       hull    her worst hull is under job_hull_floor of its own (the reading of 0502's hull_left). A yard here
--               (public.port_has_shipyard): {lines: [REPAIR]} at the yard's price (public.fleet_repair_due, public.fleet_repair_cost;
--               paid by cmd.do_repair). No yard here: {lines: [SAIL ..., REPAIR]} to the nearest harbour with a yard that her job's own
--               legs reach (public.fleet_job_sails, harbour by harbour: the three nearest are asked, nearest first), with no cargo
--               bought and no run started. Her purse under the repair: {wait: unfit, code: E_HULL_LOW, sentence}, asked again 10 minutes
--               on. No yard within her reach: the same wait, saying so. A flagship that cannot sail and no yard here: null (0500's wait).
--       The keep before was refused by its door (its order failed): {pause: the door's code, sentence: the door's words}: the job
--       STOPS, as any plan whose order failed stops (0481).
--   public.fleet_job_plan   (1 hunk) asks it FIRST, before the fitness rule: a keep is this run's whole plan. public.fleet_job_open
--                           issues its lines as any plan's (cmd.issue_lines, as her), and the next run is planned from what she then is.
--   cmd.do_hire             (1 hunk) THE HANDS A SHIP LACKS TO SAIL ARE SIGNED ON FIRST (her flagship's, then the others'), the rest by
--                           room as before. The count, the price, the pool and the refusals are untouched.
-- NOT CHANGED: public.fleet_job_note, public.fleet_jobs_due, public.tick_fleet_jobs, public.fleet_job_open (the waits and the stop are
--   0500's and 0481's own paths); any knob but the two new; any table, cron job or beat step; a fleet with no job.
-- NOT DONE: "no fight leaves a ship one man short of sailing" (the raid's own rule: another slice).
-- ROWS: two world_config rows. 0 new rows a minute. Lit, a keep is one plan of one to a few orders, only when she is short or worn.
-- budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOAD (lit): a plan asks two more reads (her ships by their fleet index, twice). A keep itself is rare: one HIRE or REPAIR order where
--   she lies; a sail to a yard reads at most three ways (public.fleet_job_sails). Prod 2026-12-07: 1 job, 0 stopped, 0 short, 0 worn.
-- LOCKS: one INSERT (world_config); CREATE FUNCTION x2; CREATE OR REPLACE x2 by hunks. TIME: under a second. BUDGET: statement_timeout
--   60 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward, owner only): QUICK, job_keeps_enabled false. FULL: scripts/ops/harness/job-keeps/rollback-0550.sql (the draft).
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the hunked bodies' grants and meta unmoved; the two new functions
--   STABLE definer reads, server only; two knobs added, no other moved. THE PROBE (rolled back by a raised sentinel; its own company, its
--   own rows counted): dark the plan is 0500's wait; lit it is HIRE for the hands she lacks, a thin purse waits with its sentence, the
--   open hires them at the Inn's price and she is fit; a worn hull at a yard is REPAIR and is mended at the yard's price; away from a
--   yard she sails to one (or waits, saying none is in reach); the floor at 0 keeps no hull.
-- VERSION: 0550 (0548 and 0549 are other builders'; this file's anchors are in neither).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.fleet_job_plan(uuid)', 'cmd.do_hire(uuid,jsonb)'];
  c_new    constant text[] := array['public.job_keeps_on()', 'public.job_keep(uuid)'];
  c_uid    constant uuid := '00000000-0550-4000-8000-000000000001';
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
  v_me         uuid;
  v_fl         uuid;
  v_lis        uuid;
  v_far        uuid;
  v_ship       uuid;
  v_req        int;
  v_base       numeric;
  v_cost       numeric;
  v_p0         jsonb;
  v_p          jsonb;
  v_w          jsonb;
  v_b          int;
  v_j          public.fleet_jobs%rowtype;
  v_note       text := '';
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from public.world_config where key in ('job_keeps_enabled', 'job_hull_floor')) or to_regprocedure('public.job_keep(uuid)') is not null then
    raise exception '0550 refuses: it has been applied once';
  end if;
  if to_regprocedure('public.fleet_unfit(uuid)') is null or to_regprocedure('public.port_hires(uuid)') is null
     or to_regprocedure('public.fleet_crew_shortfall(uuid)') is null or to_regprocedure('public.crew_hire_cost(uuid,integer)') is null
     or to_regprocedure('public.fleet_repair_due(uuid,numeric)') is null or to_regprocedure('public.fleet_repair_cost(uuid,numeric,jsonb)') is null
     or to_regprocedure('public.port_has_shipyard(uuid)') is null or to_regprocedure('public.fleet_job_sails(uuid,uuid,text[])') is null
     or to_regprocedure('public.fleet_job_open(uuid,jsonb)') is null then
    raise exception '0550 refuses: the standing jobs (0481), the fitness rule (0500) or a reading it asks is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0550 (fn text primary key, def text) on commit drop;
  insert into pre_0550 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE KNOBS ──
  insert into public.world_config (key, value, description) values
    ('job_keeps_enabled', 'false'::jsonb,
     '0550: THE SWITCH (the owner''s). true: before each run a standing job''s fleet mends what would stop it: it hires the hands a ship lacks to sail (at the Inn''s price, where hands are to be had), and under job_hull_floor of a hull it repairs at the yard where she lies, or sails to the nearest yard and repairs there; a purse that cannot pay waits with its sentence. And a HIRE signs the hands a ship lacks to sail on first. false: as before 0550.'),
    ('job_hull_floor', '0.4'::jsonb,
     '0550: the share of its own hull (her worst ship''s) under which a standing job repairs before it runs again. 0: no hull is kept. Read only while job_keeps_enabled.');

  -- ── 3. THE NEW BODIES ──
  execute $f$
create function public.job_keeps_on()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0550: THE SWITCH, read once: world_config job_keeps_enabled.
  select public.wc('job_keeps_enabled') = 'true'::jsonb
$body$
  $f$;

  execute $f$
create function public.job_keep(p_fleet uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0550: WHAT A JOB'S FLEET MUST MEND BEFORE ITS NEXT RUN, as she lies docked in a harbour with nothing queued (public.fleet_job_plan asks
-- this first). Null: nothing (dark; no job; her crew whole and her hulls over job_hull_floor; or what ails her cannot be mended here:
-- 0500's rule answers). Else a plan as public.fleet_job_plan's: {lines, version, note: {kind, keep: crew | repair | yard, ...}} (HIRE the
-- hands she lacks; REPAIR where she lies; SAIL to the nearest yard her legs reach, then REPAIR), {wait: unfit, code, sentence} (her purse
-- cannot pay: E_CREW_SHORT, E_HULL_LOW; no yard in reach: E_HULL_LOW), or {pause, sentence} (the keep before was refused by its door).
-- The terms: 0550's header. Writes nothing.
declare
  j        public.fleet_jobs%rowtype;
  f        public.fleets%rowtype;
  v_at     text;
  v_short  int;
  v_floor  numeric;
  v_left   numeric;
  v_purse  numeric;
  v_cost   numeric;
  v_pts    numeric;
  v_gear   jsonb;
  v_fail   record;
  v_s      jsonb;
  v_pct    text;
  y        record;
begin
  if not public.job_keeps_on() then
    return null;
  end if;
  select * into j from public.fleet_jobs x where x.fleet_id = p_fleet;
  select * into f from public.fleets x where x.id = p_fleet;
  if j.fleet_id is null or f.id is null or f.status <> 'DOCKED' then
    return null;
  end if;
  v_at := (select p.code from public.ports p where p.id = f.port_id and p.kind = 'HARBOUR');
  if v_at is null then
    return null;
  end if;
  -- the two readings: the hands she lacks to sail, and her worst hull's share of its own (0502's hull_left)
  v_short := public.fleet_crew_shortfall(p_fleet);
  v_floor := coalesce(public.wc_num('job_hull_floor'), 0);
  select min(sh.durability / nullif(sb.durability, 0)) into v_left
    from public.ships sh cross join lateral public.ship_base(sh.id) sb where sh.fleet_id = p_fleet;
  if v_short <= 0 and (v_floor <= 0 or coalesce(v_left, 1) >= v_floor) then
    return null;
  end if;
  -- the keep before this one was refused by its door: the job stops on the door's own words (as any plan whose order failed, 0481)
  if j.last ? 'keep' and j.last_plan is not null and j.paused_reason is null then
    select o.error_code, o.error_message into v_fail
      from public.orders o where o.fleet_id = p_fleet and o.plan_id = j.last_plan and o.status = 'failed' order by o.seq limit 1;
    if found then
      return jsonb_build_object('pause', coalesce(v_fail.error_code, 'E_REFUSED'), 'sentence', v_fail.error_message);
    end if;
  end if;
  v_purse := (select p.ducats from public.players p where p.id = j.player_id);

  -- THE CREW: the hands she lacks to sail, where hands are to be had
  if v_short > 0 then
    if not public.port_hires(f.port_id) then
      return null;   -- none to be had here: 0500's stop stands
    end if;
    v_cost := (public.crew_hire_cost(p_fleet, v_short)->>'cost')::numeric;
    if v_purse < v_cost then
      return jsonb_build_object('wait', 'unfit', 'code', 'E_CREW_SHORT',
                                'sentence', format('purse %s, %s crew cost %s', to_char(v_purse, 'FM999,999,999,990'), v_short, to_char(v_cost, 'FM999,999,999,990')));
    end if;
    return jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('text', format('HIRE %s', v_short))), 'version', f.version,
                              'note', jsonb_build_object('kind', j.kind, 'keep', 'crew', 'at', v_at, 'hire', v_short, 'cost', v_cost));
  end if;

  -- THE HULL: under the floor she is mended before she sails on
  v_pct := trim_scale(round(100 * greatest(coalesce(v_left, 0), 0)))::text;
  select d.points, d.gear into v_pts, v_gear from public.fleet_repair_due(p_fleet, 100) d;
  v_cost := public.fleet_repair_cost(p_fleet, v_pts, v_gear);
  if public.port_has_shipyard(f.port_id) then
    if v_purse < v_cost then
      return jsonb_build_object('wait', 'unfit', 'code', 'E_HULL_LOW',
                                'sentence', format('hull at %s %%: purse %s, the repair costs %s', v_pct, to_char(v_purse, 'FM999,999,999,990'), to_char(v_cost, 'FM999,999,999,990')));
    end if;
    return jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('text', 'REPAIR')), 'version', f.version,
                              'note', jsonb_build_object('kind', j.kind, 'keep', 'repair', 'at', v_at, 'hull', v_pct::numeric, 'cost', v_cost));
  end if;
  if coalesce((select s.durability from public.ships s where s.fleet_id = p_fleet and s.is_flagship), 0) <= 0 then
    return null;   -- she cannot sail and no yard is here: 0500's wait stands
  end if;
  if v_purse < v_cost then
    return jsonb_build_object('wait', 'unfit', 'code', 'E_HULL_LOW',
                              'sentence', format('hull at %s %%: purse %s, a repair costs %s', v_pct, to_char(v_purse, 'FM999,999,999,990'), to_char(v_cost, 'FM999,999,999,990')));
  end if;
  -- no yard here: the nearest harbour with one that her job's own legs reach (the three nearest by the chart, nearest first)
  for y in
    select p.code
      from public.ports p cross join (select o.lat, o.lon from public.ports o where o.id = f.port_id) h
     where p.kind = 'HARBOUR' and p.id <> f.port_id and public.port_has_shipyard(p.id)
     order by asin(sqrt(power(sin(radians(p.lat - h.lat) / 2), 2) + cos(radians(h.lat)) * cos(radians(p.lat)) * power(sin(radians(p.lon - h.lon) / 2), 2))), p.code
     limit 3
  loop
    v_s := public.fleet_job_sails(p_fleet, f.port_id, array[y.code]);
    if not (v_s ? 'missing') and jsonb_array_length(coalesce(v_s->'lines', '[]'::jsonb)) > 0 then
      return jsonb_build_object('lines', (v_s->'lines') || jsonb_build_array(jsonb_build_object('text', 'REPAIR')), 'version', f.version,
                                'note', jsonb_build_object('kind', j.kind, 'keep', 'yard', 'from', v_at, 'to', y.code, 'hull', v_pct::numeric));
    end if;
  end loop;
  return jsonb_build_object('wait', 'unfit', 'code', 'E_HULL_LOW', 'sentence', format('hull at %s %%: no yard within her reach', v_pct));
end
$body$
  $f$;

  execute 'revoke all on function public.job_keeps_on() from public, anon, authenticated, service_role';
  execute 'revoke all on function public.job_keep(uuid) from public, anon, authenticated, service_role';
  comment on function public.job_keeps_on() is '0550: THE SWITCH, read once: world_config job_keeps_enabled.';
  comment on function public.job_keep(uuid) is
    '0550: what a standing job''s fleet must mend before its next run (HIRE the hands she lacks; REPAIR here or at the nearest yard), as a plan; null when nothing. A read: public.fleet_job_plan asks it first.';

  -- ── 4. THE HUNKS ──
  create temp table hunks_0550 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0550 values
  ('public.fleet_job_plan(uuid)', 1,
$h$  v_s := public.fleet_unfit(p_fleet);
  if v_s is not null then
    -- short of crew where none can be hired$h$,
$h$  -- 0550 (job_keeps_enabled): SHE KEEPS HERSELF GOING. What she must mend before this run is the run's whole plan (public.job_keep): the
  -- hands she lacks hired, a hull under job_hull_floor repaired here or at the nearest yard; a purse that cannot pay waits with its sentence
  v_s := public.job_keep(p_fleet);
  if v_s is not null then
    return v_s;
  end if;
  v_s := public.fleet_unfit(p_fleet);
  if v_s is not null then
    -- short of crew where none can be hired$h$),
  ('cmd.do_hire(uuid,jsonb)', 1,
$h$  v_left := v_count;
  for r in select s.id, (public.ship_base(s.id)).crew_max - s.crew as room
$h$,
$h$  v_left := v_count;
  -- 0550 (job_keeps_enabled): THE HANDS A SHIP LACKS TO SAIL ARE SIGNED ON FIRST (her flagship's, then the others'); the rest by room, below
  if public.job_keeps_on() then
    for r in select s.id, least(c.crew_required, (public.ship_base(s.id)).crew_max) - s.crew as room
               from public.ships s join public.ship_classes c on c.id = s.class_id
              where s.fleet_id = p_fleet and s.crew < c.crew_required order by s.is_flagship desc, s.id loop
      exit when v_left <= 0;
      continue when r.room <= 0;
      update public.ships set crew = crew + least(v_left, r.room) where id = r.id;
      v_left := v_left - least(v_left, r.room);
    end loop;
  end if;
  for r in select s.id, (public.ship_base(s.id)).crew_max - s.crew as room
$h$);

  for x in select distinct h.fn from hunks_0550 h loop
    v_pre := (select p.def from pre_0550 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0550 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0550 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0550 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0550 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0550 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_new) u(q)))) <> v_fn_before then
    raise exception '0550 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0550 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if exists (select 1 from unnest(c_new) u(q)
              where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                 or has_function_privilege('service_role', u.q::regprocedure, 'execute'))
     or (select count(*) from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_new) u(q))) and p.provolatile = 's' and p.prosecdef) <> 2
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0550 self-assert FAIL: a new function is reachable by a client or service_role, or is not a STABLE definer read';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
        from public.world_config c where c.key not in ('job_keeps_enabled', 'job_hull_floor')) <> v_cfg_before
     or public.wc('job_keeps_enabled') is distinct from 'false'::jsonb or public.job_keeps_on() or public.wc_num('job_hull_floor') <> 0.4 then
    raise exception '0550 self-assert FAIL: a knob other than the two new moved, or the switch is not false';
  end if;

  -- ── 6. THE PROBE, rolled back by a raised sentinel (its own company; its own rows counted) ──
  begin
    v_me := public.new_house(c_uid, 'Casa do Zelo 0550', 'PRT');
    select f.id, f.port_id into v_fl, v_lis from public.fleets f where f.player_id = v_me;
    update public.players p set ducats = 5000000 where p.id = v_me;
    update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled', 'sea_courses_enabled');
    update public.ports p set crew_pool = greatest(p.crew_pool, 50) where p.id = v_lis;   -- hands on her quay, whatever the day has drawn
    perform cmd.assume_identity(c_uid);
    v_w := cmd.set_fleet_job(v_fl, 'best', '{}'::jsonb);
    if (v_w->>'ok')::boolean is not true then
      raise exception '0550 self-assert FAIL: the probe could not set its job: %', v_w;
    end if;
    select s.id, c.crew_required, (select sb.durability from public.ship_base(s.id) sb) into v_ship, v_req, v_base
      from public.ships s join public.ship_classes c on c.id = s.class_id where s.fleet_id = v_fl and s.is_flagship;
    update public.ships s set crew = v_req - 1 where s.id = v_ship;

    -- (a) DARK: 0500's wait, to the letter; the keep answers nothing
    v_p0 := public.fleet_job_plan(v_fl);
    if v_p0->>'wait' is distinct from 'unfit' or v_p0->>'code' is distinct from 'E_CREW_SHORT' or v_p0->>'sentence' like 'purse %' or public.job_keep(v_fl) is not null then
      raise exception '0550 self-assert FAIL: dark, a fleet one hand short is not 0500''s wait: %', v_p0;
    end if;
    -- (b) LIT: the plan is the hire of the hands she lacks, and nothing else
    update public.world_config set value = 'true'::jsonb where key = 'job_keeps_enabled';
    v_p := public.fleet_job_plan(v_fl);
    v_cost := (public.crew_hire_cost(v_fl, 1)->>'cost')::numeric;
    if v_p->'lines' is distinct from '[{"text": "HIRE 1"}]'::jsonb or v_p #>> '{note,keep}' is distinct from 'crew' or (v_p #>> '{note,cost}')::numeric <> v_cost or v_cost <= 0 then
      raise exception '0550 self-assert FAIL: lit, one hand short is not HIRE 1 at the Inn''s price (%): %', v_cost, v_p;
    end if;
    -- (c) LIT, A PURSE UNDER THE PRICE: she waits with her sentence, not stopped, nothing ordered
    update public.players p set ducats = (v_cost - 1)::bigint where p.id = v_me;
    v_w := public.fleet_job_plan(v_fl);
    if v_w->>'wait' is distinct from 'unfit' or v_w->>'code' is distinct from 'E_CREW_SHORT' or coalesce(v_w->>'sentence', '') !~ '^purse .* 1 crew cost ' or v_w ? 'lines' then
      raise exception '0550 self-assert FAIL: a purse under the hire does not wait with its sentence: %', v_w;
    end if;
    perform public.fleet_job_note(v_fl, v_w);
    select * into v_j from public.fleet_jobs q where q.fleet_id = v_fl;
    if v_j.paused_reason is not null or v_j.last->>'wait' <> 'E_CREW_SHORT' or v_j.last->>'sentence' <> v_w->>'sentence' or v_j.next_at <= now()
       or exists (select 1 from public.orders o where o.fleet_id = v_fl) or exists (select 1 from public.fleet_jobs_due() d where d.fleet_id = v_fl) then
      raise exception '0550 self-assert FAIL: she did not wait for her purse: %', to_jsonb(v_j);
    end if;
    -- (d) LIT, THE PURSE BACK: the open hires them at the Inn's price, onto the ship that lacked them, and she is fit
    update public.players p set ducats = 5000000 where p.id = v_me;
    update public.fleet_jobs set next_at = null, last = null where fleet_id = v_fl;
    v_b := public.fleet_job_open(v_fl, v_p);
    perform cmd.assume_identity(c_uid);
    if v_b <> 1 or (select s.crew from public.ships s where s.id = v_ship) <> v_req or public.fleet_unfit(v_fl) is not null
       or (select coalesce(sum(l.ducats_delta), 0) from public.ledger l where l.player_id = v_me and l.kind = 'HIRE') <> -v_cost
       or (select p.ducats from public.players p where p.id = v_me) <> 5000000 - v_cost
       or public.job_keep(v_fl) is not null
       or (select q.last->>'keep' from public.fleet_jobs q where q.fleet_id = v_fl) is distinct from 'crew' then
      raise exception '0550 self-assert FAIL: the open did not hire the hand at the Inn''s price (open %, crew % of %, HIRE rows %)', v_b,
        (select s.crew from public.ships s where s.id = v_ship), v_req, (select sum(l.ducats_delta) from public.ledger l where l.player_id = v_me and l.kind = 'HIRE');
    end if;
    v_note := format('one hand short: HIRE 1 at %s, hired', v_cost);
    -- (e) LIT, A WORN HULL AT A YARD: REPAIR at the yard's price; a thin purse waits; the floor at 0 keeps no hull
    delete from public.orders o where o.fleet_id = v_fl;   -- the probe's own orders (rolled back with it)
    update public.fleet_jobs set next_at = null, last = null, last_plan = null where fleet_id = v_fl;
    update public.ships s set durability = v_base * 0.3 where s.id = v_ship;
    if public.port_has_shipyard(v_lis) then
      v_p := public.job_keep(v_fl);
      v_cost := (v_p #>> '{note,cost}')::numeric;
      if v_p->'lines' is distinct from '[{"text": "REPAIR"}]'::jsonb or v_p #>> '{note,keep}' is distinct from 'repair' or coalesce(v_cost, 0) <= 0
         or v_cost <> public.fleet_repair_cost(v_fl, (select d.points from public.fleet_repair_due(v_fl, 100) d), (select d.gear from public.fleet_repair_due(v_fl, 100) d)) then
        raise exception '0550 self-assert FAIL: a hull at 30 %% at a yard is not REPAIR at the yard''s price: %', v_p;
      end if;
      update public.world_config set value = '0'::jsonb where key = 'job_hull_floor';
      if public.job_keep(v_fl) is not null then
        raise exception '0550 self-assert FAIL: the floor at 0 still keeps a hull';
      end if;
      update public.world_config set value = '0.4'::jsonb where key = 'job_hull_floor';
      update public.ships s set durability = v_base * 0.4 where s.id = v_ship;
      if public.job_keep(v_fl) is not null then
        raise exception '0550 self-assert FAIL: a hull AT the floor is kept (it is under the floor that she repairs)';
      end if;
      update public.ships s set durability = v_base * 0.3 where s.id = v_ship;
      update public.players p set ducats = (v_cost - 1)::bigint where p.id = v_me;
      v_w := public.job_keep(v_fl);
      if v_w->>'wait' is distinct from 'unfit' or v_w->>'code' is distinct from 'E_HULL_LOW' or coalesce(v_w->>'sentence', '') !~ '^hull at 30 %: purse ' then
        raise exception '0550 self-assert FAIL: a purse under the repair does not wait with its sentence: %', v_w;
      end if;
      update public.players p set ducats = 5000000 where p.id = v_me;
      v_b := public.fleet_job_open(v_fl, v_p);
      perform cmd.assume_identity(c_uid);
      if v_b <> 1 or (select s.durability from public.ships s where s.id = v_ship) < v_base
         or (select coalesce(sum(l.ducats_delta), 0) from public.ledger l where l.player_id = v_me and l.kind = 'REPAIR') <> -v_cost then
        raise exception '0550 self-assert FAIL: the open did not mend her at the yard''s price (open %, hull % of %, REPAIR rows %)', v_b,
          (select s.durability from public.ships s where s.id = v_ship), v_base, (select sum(l.ducats_delta) from public.ledger l where l.player_id = v_me and l.kind = 'REPAIR');
      end if;
      v_note := v_note || format('; hull at 30 %%: REPAIR at %s, mended', v_cost);
    else
      v_note := v_note || '; Lisbon has no yard in this world: the yard arm not played';
    end if;
    -- (f) LIT, A WORN HULL AWAY FROM A YARD: she sails to one and repairs there, or waits saying none is in reach (static rows, not asked a sign)
    select k.to_port into v_far from public.npc_known_legs(v_lis) k join public.ports p on p.id = k.to_port and p.kind = 'HARBOUR'
     where not public.port_has_shipyard(k.to_port) order by k.nm, k.code limit 1;
    if v_far is not null then
      delete from public.orders o where o.fleet_id = v_fl;
      update public.fleets q set status = 'DOCKED', port_id = v_far, busy_until = null where q.id = v_fl;
      update public.fleet_jobs set next_at = null, last = null, last_plan = null where fleet_id = v_fl;
      update public.ships s set durability = v_base * 0.3 where s.id = v_ship;
      v_p := public.job_keep(v_fl);
      if v_p ? 'lines' then
        if v_p #>> '{lines,0,text}' !~ '^SAIL ' or v_p #>> array['lines', (jsonb_array_length(v_p->'lines') - 1)::text, 'text'] <> 'REPAIR' or v_p #>> '{note,keep}' <> 'yard'
           or not public.port_has_shipyard((select p.id from public.ports p where p.code = v_p #>> '{note,to}' and p.kind = 'HARBOUR')) then
          raise exception '0550 self-assert FAIL: away from a yard her keep is not a sail to a yard and a repair: %', left(v_p::text, 300);
        end if;
        v_note := v_note || format('; away from a yard: %s sail(s) to %s, then REPAIR', jsonb_array_length(v_p->'lines') - 1, v_p #>> '{note,to}');
      elsif v_p->>'wait' is distinct from 'unfit' or v_p->>'code' is distinct from 'E_HULL_LOW' or coalesce(v_p->>'sentence', '') !~ 'no yard within her reach$' then
        raise exception '0550 self-assert FAIL: away from a yard she neither sails to one nor waits: %', left(v_p::text, 300);
      else
        v_note := v_note || '; away from a yard: none in reach, waits';
      end if;
    end if;
    raise exception using errcode = 'ZX550', message = 'PROBE_ROLLBACK_0550';
  exception when sqlstate 'ZX550' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0550 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name = 'Casa do Zelo 0550' or p.auth_uid = c_uid)
     or public.wc('job_keeps_enabled') is distinct from 'false'::jsonb or public.wc_num('job_hull_floor') <> 0.4 then
    raise exception '0550 self-assert FAIL: the probe left something behind';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
        from public.world_config c where c.key not in ('job_keeps_enabled', 'job_hull_floor')) <> v_cfg_before then
    raise exception '0550 self-assert FAIL: the probe left a knob moved';
  end if;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0550 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0550 self-assert ok: A JOB KEEPS ITSELF GOING (dark). Two hunks once and reversing (public.fleet_job_plan, cmd.do_hire); two new functions STABLE and server only; no other function moved; two knobs (job_keeps_enabled false, job_hull_floor 0.4). Probe (rolled back): %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0550;
  drop table pre_0550;
end $m$;
