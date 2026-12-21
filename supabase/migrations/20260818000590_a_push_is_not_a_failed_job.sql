-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none
-- 0590 - A PUSH IS NOT A FAILED JOB  (one function re-cut, two hunks; no table, no knob, no cron job, no grant)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- WHY: the alert of 0588 went red on its first three runs (2026-12-21 17:00 UTC) on a well game. bv-deploy.sh stops the clock for a push
--   (public.unwind_the_clock), and pg_cron then ends the runs under way as status 'failed', return_message 'job canceled'. So every
--   deploy would email the owner for 30 minutes. Read on production that day: of all the failed runs kept, 11 are 'job canceled', each
--   in the minute of a deploy, and 3 are 'server restarted' (2026-11-01).
-- WHAT: public.health_at (0588) no longer counts a failed run whose message is exactly 'job canceled'. This supersedes 0588's rule
--   "any failed cron run in 30 minutes is not ok" for that one message and no other: a job that ends in an error, a timeout
--   ('ERROR: canceling statement ...'), a server restart, or a failure with no message at all is counted as before.
-- WHAT IS NOT LOST: a job canceled because the clock was stopped, and left stopped, is told by clock_ok (no beat in 600 s).
-- public.health_ping() is untouched: it reads health_at. The four keys, the grants, STABLE and the search path stand.
-- budget: no table, no index, no cron job, no autovacuum or fillfactor setting; the same 2,000 rows are read.
-- LOCKS: one CREATE OR REPLACE FUNCTION; lock_timeout 5 s. TIME: under a second. BUDGET: statement_timeout 60 s.
-- ROLLBACK (forward): the two hunks the other way round.
-- SELF-ASSERT: each hunk stands once and reverses to the pre-image; the owner, grants, volatility and settings of the reading stand; no
--   other function moved; the door still answers the four keys. THE PROBE (rolled back; where the migrating role may write pg_cron's
--   run table): as of an instant a day and a half ahead, a canceled run is not counted, and a run failed by an error, by a statement
--   timeout and with no message are.
-- VERSION: 0590 (0589 is the head; this file leans on 0588 only).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_read  constant text := 'public.health_at(timestamp with time zone)';
  c_old1  constant text := 'select d.runid, d.status, coalesce(d.start_time, d.end_time) as t';
  c_new1  constant text := 'select d.runid, d.status, d.return_message, coalesce(d.start_time, d.end_time) as t';
  c_old2  constant text := $h$     where t.status = 'failed' and t.runid >= e.r$h$;
  c_new2  constant text := $h$     where t.status = 'failed'
       and t.return_message is distinct from 'job canceled'   -- 0590: a push stops the clock and ends the runs under way so; a clock left stopped is clock_ok's
       and t.runid >= e.r$h$;
  v_at        timestamptz := now() + interval '1 day 30 minutes';
  v_pre       text;
  v_def       text;
  v_fn_before text;
  v_meta      text;
  v_top       bigint;
  v_probe     boolean := false;
  v_lived     boolean := false;
  v_a         text;
  v_b         text;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD, AND THE WORLD AS FOUND ──
  if to_regprocedure(c_read) is null or to_regprocedure('public.health_ping()') is null then
    raise exception '0590 refuses: the health reading of 0588 is not in this world';
  end if;
  v_pre := replace(pg_get_functiondef(c_read::regprocedure), E'\r', '');
  if (length(v_pre) - length(replace(v_pre, c_old1, ''))) / length(c_old1) <> 1
     or (length(v_pre) - length(replace(v_pre, c_old2, ''))) / length(c_old2) <> 1 then
    raise exception '0590 refuses: a hunk does not stand exactly once in the deployed reading';
  end if;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> c_read::regprocedure;
  select concat_ws('|', p.proowner, p.proacl::text, p.provolatile, p.prosecdef, p.proconfig::text) into v_meta from pg_proc p where p.oid = c_read::regprocedure;

  -- ── 1. THE HUNKS ──
  v_def := replace(replace(v_pre, c_old1, c_new1), c_old2, c_new2);
  if replace(replace(v_def, c_new2, c_old2), c_new1, c_old1) <> v_pre then
    raise exception '0590 self-assert FAIL: the hunks do not reverse to the pre-image';
  end if;
  execute v_def;
  comment on function public.health_at(timestamptz) is
    '0588: the game''s health as of an instant: {ok, clock_ok, cron_failed, reports_mark}, two booleans and two counts and nothing else. clock_ok: a beat without an error in the last 600 s. cron_failed: failed pg_cron runs in the last 30 min among the newest 2,000, but for the runs a push canceled (0590) (null with no pg_cron). reports_mark: the highest problem_reports id. Server only.';

  -- ── 2. THE PROBE (rolled back) ──
  begin
    if to_regclass('cron.job_run_details') is not null then
      begin
        select coalesce(max(d.runid), 0) + 1000000 into v_top from cron.job_run_details d;
        insert into cron.job_run_details (jobid, runid, database, username, command, status, return_message, start_time, end_time) values
          (-590, v_top + 1, current_database(), current_user, 'probe 0590', 'failed', 'job canceled', v_at - interval '2 minutes', v_at - interval '1 minute');
        v_probe := true;
      exception when insufficient_privilege then
        v_probe := false;   -- said in the notice below; proof 283 proves the count on a stand-in table
      end;
    end if;
    if v_probe then
      v_a := public.health_at(v_at) ->> 'cron_failed';
      insert into cron.job_run_details (jobid, runid, database, username, command, status, return_message, start_time, end_time) values
        (-590, v_top + 2, current_database(), current_user, 'probe 0590', 'failed', 'ERROR:  probe', v_at - interval '1 minute', v_at - interval '1 minute'),
        (-590, v_top + 3, current_database(), current_user, 'probe 0590', 'failed', 'ERROR:  canceling statement due to statement timeout', v_at - interval '1 minute', v_at - interval '1 minute'),
        (-590, v_top + 4, current_database(), current_user, 'probe 0590', 'failed', null, v_at - interval '1 minute', v_at - interval '1 minute');
      v_b := public.health_at(v_at) ->> 'cron_failed';
      if v_a is distinct from '0' or v_b is distinct from '3' then
        raise exception '0590 self-assert FAIL: a canceled run is counted (% for 0), or a real failure is not (% for 3)', v_a, v_b;
      end if;
    end if;
    raise exception using errcode = 'ZX590', message = 'PROBE_ROLLBACK_0590';
  exception when sqlstate 'ZX590' then
    v_lived := true;
  end;

  -- ── 3. THE SELF-ASSERT ──
  if not v_lived then
    raise exception '0590 self-assert FAIL: the probe did not run to its end';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> c_read::regprocedure) <> v_fn_before
     or (select concat_ws('|', p.proowner, p.proacl::text, p.provolatile, p.prosecdef, p.proconfig::text) from pg_proc p where p.oid = c_read::regprocedure) is distinct from v_meta then
    raise exception '0590 self-assert FAIL: another function moved, or the reading''s owner, grants, volatility or settings did';
  end if;
  if (select array_agg(k order by k) from jsonb_object_keys(public.health_ping()) k) is distinct from array['clock_ok', 'cron_failed', 'ok', 'reports_mark'] then
    raise exception '0590 self-assert FAIL: the door does not answer the four keys';
  end if;
  raise notice '0590 self-assert ok: A PUSH IS NOT A FAILED JOB. Runs probed: %.', v_probe;
end $m$;
