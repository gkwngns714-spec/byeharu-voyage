-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none
-- 0589 - THE GAME SAYS WHEN IT IS UNWELL  (two readings, one of them for anyone; no table, no knob, no cron job, no hunk)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-21 (launch decision 5, "Alerts", the day before launch): a health reading anyone may ask, and a GitHub Action
--   every 15 minutes that fails (GitHub then emails the owner) when the game is unwell or a new problem report came in.
-- WHY: until now the game's health is read by hand (scripts/ops/health.sh, db-health/gate.sql), by a lead who is awake. A stopped
--   clock or a player's report at night is seen the next morning.
-- WHAT:
--   public.health_at(p_now)   THE ONE READING, as of an instant. Server only. A jsonb of four keys and nothing else:
--        ok            boolean  clock_ok and cron_failed = 0
--        clock_ok      boolean  the arrivals beat (public.arrivals_beats, 0248: one row a second) ran without an error in the last
--                               600 seconds. 600, not 60: bv-deploy.sh stops the clock for a push, and that is not an outage.
--        cron_failed   integer  the pg_cron runs that failed in the last 30 minutes, among the newest 2,000 runs. null where there is
--                               no pg_cron (the local world), and then ok is false: a count never taken is not a zero.
--        reports_mark  integer  the highest id in public.problem_reports (0577), 0 with none: a mark that only rises when a report
--                               comes in. The Action keeps the last mark it saw and alerts once when it rises.
--   public.health_ping()      THE DOOR, for anon: public.health_at(now()). No argument.
-- WHAT IT DOES NOT TELL: no report's text, name, email, company or account; no player, fleet or coin; no job's name or message; no
--   time. Two booleans and two counts. The mark tells how many reports were ever kept, to the nearest id: that is the whole leak.
-- THE GRANTS: health_ping is executable by anon ALONE (not authenticated, not service_role: the Action asks with the anon key the
--   public client ships with, and nothing in the client asks it, so it is not a row of public.client_rpc_entry_points()). health_at
--   by nobody but its owner. Both are STABLE definers, so the writers law (public.client_executable_writers, volatile definers) does
--   not read them, and still reads zero.
-- LOAD (anon may ask as often as they like, so each part is bounded whatever the tables hold):
--   the clock   EXISTS over the ring (3,600 rows at most, by construction). Well: it stops at the first row of the last 600 s (one
--               row in six). Stopped: the whole ring once.
--   the jobs    the newest 2,000 rows of cron.job_run_details, by its primary key backwards (ORDER BY runid DESC LIMIT 2000), never
--               the table (two days of runs are kept, 0125: about 80,000 rows). 27 jobs, a run a minute at most each, is 810 runs in
--               30 minutes, so 2,000 holds the window twice over; past that the oldest of the window are not counted.
--   the mark    max(id): one step down the primary key.
--   Measured on PGlite with a stand-in of 80,000 runs and a full ring: see docs/dev-log/2026-12-21-alerts.md. NEVER ON THE BEAT.
-- budget: no table, no index, no cron job, no autovacuum or fillfactor setting; no reader added to any tick.
-- LOCKS: CREATE FUNCTION x2 and their grants (catalog writes); lock_timeout 5 s. TIME: under a second. BUDGET: statement_timeout 60 s;
--   fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS WORKFLOW IS MERGED (.github/workflows/health-alert.yml). bv-deploy.sh does it in that order; and a
--   workflow that finds no such function and has never seen one passes with a warning (scripts/ci/health-alert.mjs).
-- ROLLBACK (forward): a migration dropping the two functions (the workflow then fails "the health reading is gone": disable it first).
-- SELF-ASSERT: no other function moved; no knob moved; both STABLE definers with the search path pinned; the door for anon alone, the
--   reading for no client role; the writers law zero; the door not a client entry point. THE PROBE (rolled back), asked as of an
--   instant a day and a half ahead so that nothing of the live world is in its windows: a stale clock is not ok; one beat makes the
--   clock ok; a beat with an error does not; where pg_cron is, one failed run is counted once, a good run and an old failure are not,
--   a failure with no times among the window's runs is; a new report raises the mark to its id; anon is answered by the door with
--   exactly the four keys and is refused the reading and the reports table. Only the probe's own rows are read.
-- VERSION: 0589 (0586 to 0588 and 0590 are other open slices; this file leans on 0248 and 0577 only).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_new    constant text[] := array['public.health_at(timestamp with time zone)', 'public.health_ping()'];
  c_door   constant text := 'public.health_ping()';
  c_read   constant text := 'public.health_at(timestamp with time zone)';
  c_keys   constant text[] := array['clock_ok', 'cron_failed', 'ok', 'reports_mark'];
  c_job    constant bigint := -589;
  v_t0         timestamptz := clock_timestamp();
  -- the probe's instant: a day and a half ahead. No beat, run or report of the live world is in a window that ends there, and its
  -- second's slot of the ring (30 minutes from this one) is not the one a beat would write now.
  v_at         timestamptz := now() + interval '1 day 30 minutes';
  v_slot       int := (floor(extract(epoch from now() + interval '1 day 30 minutes'))::bigint % 3600)::int;
  v_was        text := current_user;   -- restored by name: `reset role` would drop to the session's login role (0489)
  v_cron       boolean := to_regclass('cron.job_run_details') is not null;
  v_cron_probe boolean := false;
  v_anon_probe boolean := false;
  v_fn_before  text;
  v_cfg_before text;
  v_lived      boolean := false;
  v_top        bigint;
  v_id         bigint;
  v_mark0      bigint;
  v_r          jsonb;
  v_code       text;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regclass('public.arrivals_beats') is null or to_regclass('public.problem_reports') is null
     or to_regprocedure('public.client_rpc_entry_points()') is null or to_regprocedure('public.client_executable_writers()') is null then
    raise exception '0589 refuses: the beat ring, the reports table, the registry or the writers law is not in this world';
  end if;
  if to_regprocedure(c_door) is not null or to_regprocedure(c_read) is not null then
    raise exception '0589 refuses: its door or its reading is already here';
  end if;

  -- ── 1. THE WORLD AS FOUND ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p');
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE READING ──
  execute $f$
create function public.health_at(p_now timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0589: THE GAME'S HEALTH AS OF AN INSTANT, in two booleans and two counts and nothing else (no text, no name, no id of a player, no
-- time). Server only; public.health_ping() is the door. Every part is bounded whatever the tables hold: the ring is 3,600 rows, the
-- runs are the newest 2,000 by their primary key, the mark is one step down a primary key.
declare
  c_clock_s   constant int := 600;    -- the beat is every second; a push stops the clock for a few minutes, and that is not an outage
  c_cron_min  constant int := 30;
  c_cron_rows constant int := 2000;   -- 27 jobs, a run a minute at most each: 810 runs in 30 minutes
  v_now    timestamptz := coalesce(p_now, now());
  v_clock  boolean;
  v_failed int;
  v_mark   bigint;
begin
  v_clock := exists (select 1 from public.arrivals_beats b
                      where b.at > v_now - make_interval(secs => c_clock_s) and b.at <= v_now and b.error is null);
  -- pg_cron is not in the local world: the count is then null, and ok false (a count never taken is not a zero)
  if to_regclass('cron.job_run_details') is not null then
    -- a run that failed before it started has no times (job startup timeout): it counts when it stands among the window's runs
    with top as (
      select d.runid, d.status, coalesce(d.start_time, d.end_time) as t
        from cron.job_run_details d
       order by d.runid desc
       limit c_cron_rows
    ), edge as (
      select min(t.runid) as r from top t where t.t > v_now - make_interval(mins => c_cron_min) and t.t <= v_now
    )
    select count(*)::int into v_failed
      from top t, edge e
     where t.status = 'failed' and t.runid >= e.r
       and (t.t is null or (t.t > v_now - make_interval(mins => c_cron_min) and t.t <= v_now));
  end if;
  select coalesce(max(r.id), 0) into v_mark from public.problem_reports r;
  return jsonb_build_object(
    'ok', v_clock and coalesce(v_failed = 0, false),
    'clock_ok', v_clock,
    'cron_failed', v_failed,
    'reports_mark', v_mark);
end
$body$
  $f$;

  -- ── 3. THE DOOR ──
  execute $f$
create function public.health_ping()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0589: the game's health now, for anyone (the GitHub Action asks it with the anon key): {ok, clock_ok, cron_failed, reports_mark}.
  select public.health_at(now())
$body$
  $f$;

  execute format('revoke all on function %s from public, anon, authenticated, service_role', c_read::regprocedure);
  execute format('revoke all on function %s from public, anon, authenticated, service_role', c_door::regprocedure);
  execute format('grant execute on function %s to anon', c_door::regprocedure);
  comment on function public.health_at(timestamptz) is
    '0589: the game''s health as of an instant: {ok, clock_ok, cron_failed, reports_mark}, two booleans and two counts and nothing else. clock_ok: a beat without an error in the last 600 s. cron_failed: failed pg_cron runs in the last 30 min among the newest 2,000 (null with no pg_cron). reports_mark: the highest problem_reports id. Server only.';
  comment on function public.health_ping() is
    '0589: public.health_at(now()), for anon alone (.github/workflows/health-alert.yml asks it every 15 minutes with the anon key). Tells no text, name, email, player or time. Not a client entry point.';

  -- ── 4. THE PROBE (rolled back): as of an instant a day and a half ahead, so only its own rows are in the windows ──
  begin
    -- a stale clock: nothing has beaten near that instant
    v_r := public.health_at(v_at);
    if (v_r ->> 'clock_ok')::boolean is not false or (v_r ->> 'ok')::boolean is not false
       or (v_cron and (v_r ->> 'cron_failed') is distinct from '0') or (not v_cron and (v_r -> 'cron_failed') <> 'null'::jsonb) then
      raise exception '0589 self-assert FAIL: with no beat near the instant the clock is not stale, or the runs are not counted as none: %', v_r;
    end if;
    -- a beat with an error is not a clock
    insert into public.arrivals_beats (slot, at, ms, error) values (v_slot, v_at - interval '1 second', 0, 'probe 0589')
      on conflict (slot) do update set at = excluded.at, ms = excluded.ms, error = excluded.error;
    v_r := public.health_at(v_at);
    if (v_r ->> 'clock_ok')::boolean is not false then
      raise exception '0589 self-assert FAIL: a beat that ended in an error counts as a clock: %', v_r;
    end if;
    -- one good beat: the clock is ok, and the game is ok where the runs can be counted
    update public.arrivals_beats set error = null where slot = v_slot;
    v_r := public.health_at(v_at);
    if (v_r ->> 'clock_ok')::boolean is not true or (v_r ->> 'ok')::boolean is distinct from v_cron then
      raise exception '0589 self-assert FAIL: one good beat does not make the clock ok, or ok is not (clock and no failed run): %', v_r;
    end if;
    -- a beat just outside the window is stale again
    if (public.health_at(v_at + interval '601 seconds') ->> 'clock_ok')::boolean is not false then
      raise exception '0589 self-assert FAIL: a beat 601 seconds old still counts as a clock';
    end if;

    -- the runs, where pg_cron is. The migrating role may not be let to write the run table: then this part is said as not probed.
    if v_cron then
      begin
        select coalesce(max(d.runid), 0) + 1000000 into v_top from cron.job_run_details d;
        insert into cron.job_run_details (jobid, runid, database, username, command, status, start_time, end_time) values
          (c_job, v_top + 1, current_database(), current_user, 'probe 0589', 'failed',    v_at - interval '31 minutes', v_at - interval '31 minutes'),
          (c_job, v_top + 2, current_database(), current_user, 'probe 0589', 'succeeded', v_at - interval '2 minutes',  v_at - interval '2 minutes');
        v_cron_probe := true;
      exception when insufficient_privilege then
        v_cron_probe := false;
      end;
    end if;
    if v_cron_probe then
      v_r := public.health_at(v_at);
      if (v_r ->> 'cron_failed') is distinct from '0' or (v_r ->> 'ok')::boolean is not true then
        raise exception '0589 self-assert FAIL: a good run or a failure 31 minutes old is counted as a failed run: %', v_r;
      end if;
      insert into cron.job_run_details (jobid, runid, database, username, command, status, start_time, end_time) values
        (c_job, v_top + 3, current_database(), current_user, 'probe 0589', 'failed', v_at - interval '1 minute', v_at - interval '1 minute');
      v_r := public.health_at(v_at);
      if (v_r ->> 'cron_failed') is distinct from '1' or (v_r ->> 'ok')::boolean is not false or (v_r ->> 'clock_ok')::boolean is not true then
        raise exception '0589 self-assert FAIL: one failed run in the window is not counted once, or the game is still ok: %', v_r;
      end if;
      insert into cron.job_run_details (jobid, runid, database, username, command, status) values
        (c_job, v_top + 4, current_database(), current_user, 'probe 0589', 'failed');
      v_r := public.health_at(v_at);
      if (v_r ->> 'cron_failed') is distinct from '2' then
        raise exception '0589 self-assert FAIL: a failure with no times, among the window''s runs, is not counted: %', v_r;
      end if;
    end if;

    -- a new report raises the mark to its id
    v_mark0 := (public.health_at(v_at) ->> 'reports_mark')::bigint;
    insert into public.problem_reports (sender_key, body) values ('probe-0589', 'Probe report 0589.') returning id into v_id;
    v_r := public.health_at(v_at);
    if v_mark0 is null or (v_r ->> 'reports_mark')::bigint is distinct from v_id or v_id <= v_mark0 then
      raise exception '0589 self-assert FAIL: a new report does not raise the mark to its id (before %, the report %): %', v_mark0, v_id, v_r;
    end if;

    -- as anon: the door answers with the four keys and nothing else; the reading and the table refuse
    begin
      set local role anon;
      v_anon_probe := true;
    exception when insufficient_privilege then
      v_anon_probe := false;   -- the migrating role may not become anon here: the catalog asserts below still hold
    end;
    if v_anon_probe then
      v_r := public.health_ping();
      begin
        perform public.health_at(now());
        v_code := 'answered';
      exception when insufficient_privilege then
        v_code := '42501';
      end;
      if v_code <> '42501' then
        execute format('set local role %I', v_was);
        raise exception '0589 self-assert FAIL: anon is answered by the reading itself';
      end if;
      begin
        perform 1 from public.problem_reports limit 1;
        v_code := 'answered';
      exception when insufficient_privilege then
        v_code := '42501';
      end;
      execute format('set local role %I', v_was);
      if v_code <> '42501' then
        raise exception '0589 self-assert FAIL: anon reads the reports table';
      end if;
    else
      v_r := public.health_ping();
    end if;
    if (select array_agg(k order by k) from jsonb_object_keys(v_r) k) is distinct from c_keys
       or jsonb_typeof(v_r -> 'ok') <> 'boolean' or jsonb_typeof(v_r -> 'clock_ok') <> 'boolean'
       or jsonb_typeof(v_r -> 'cron_failed') <> (case when v_cron then 'number' else 'null' end)
       or jsonb_typeof(v_r -> 'reports_mark') <> 'number' or (v_r ->> 'reports_mark')::bigint is distinct from v_id then
      raise exception '0589 self-assert FAIL: the door does not answer exactly {ok, clock_ok, cron_failed, reports_mark} as two booleans and two counts: %', v_r;
    end if;
    raise exception using errcode = 'ZX589', message = 'PROBE_ROLLBACK_0589';
  exception when sqlstate 'ZX589' then
    v_lived := true;
  end;
  if not v_lived or current_user <> v_was
     or exists (select 1 from public.problem_reports r where r.sender_key = 'probe-0589')
     or exists (select 1 from public.arrivals_beats b where b.at > now() + interval '1 day') then
    raise exception '0589 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the laws, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0589 self-assert FAIL: another function moved';
  end if;
  if (select count(*) from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))
         and p.provolatile = 's' and p.prosecdef and p.proconfig = array['search_path=public, pg_temp']) <> 2 then
    raise exception '0589 self-assert FAIL: the door or the reading is not a STABLE definer with its search path pinned';
  end if;
  if not has_function_privilege('anon', c_door, 'execute') or not has_schema_privilege('anon', 'public', 'usage')
     or has_function_privilege('authenticated', c_door, 'execute') or has_function_privilege('service_role', c_door, 'execute')
     or has_function_privilege('anon', c_read, 'execute') or has_function_privilege('authenticated', c_read, 'execute')
     or has_function_privilege('service_role', c_read, 'execute') then
    raise exception '0589 self-assert FAIL: the door is not for anon alone, or a client role may execute the reading';
  end if;
  if has_table_privilege('anon', 'public.problem_reports', 'select') or has_table_privilege('anon', 'public.arrivals_beats', 'select') then
    raise exception '0589 self-assert FAIL: anon reads the reports table or the beat ring';
  end if;
  if (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception '0589 self-assert FAIL: a client role can execute a writer that is not a declared entry point';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e where e.function_name in ('health_ping', 'health_at')) <> 0 then
    raise exception '0589 self-assert FAIL: the door or the reading stands in the client registry (it is no client call)';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0589 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0589 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0589 self-assert ok: THE GAME SAYS WHEN IT IS UNWELL. One reading and one door new, the door for anon alone; four keys; no other function, grant or knob moved. pg_cron here: %; failed runs probed: %; asked as anon: %. % ms.',
    v_cron, v_cron_probe, v_anon_probe, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
