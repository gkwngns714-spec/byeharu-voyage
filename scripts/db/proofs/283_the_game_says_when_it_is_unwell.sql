-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 283 - THE GAME SAYS WHEN IT IS UNWELL  (migrations 0588, 0590; the owner's launch decision 5, "Alerts")
--
--   public.health_ping() is the one thing anon may ask about the game's health, and .github/workflows/health-alert.yml asks it every
--   15 minutes. The migration's own probe proves the reading where pg_cron really is (the disposable Supabase, production). This world
--   has no pg_cron, so this proof stands a run table in its place (same columns as pg_cron's, in this proof's transaction only) and
--   proves the count over a table as large as production's: 80,000 runs, of which only the newest 2,000 are ever read.
--   Asked as of an instant a day and a half ahead, so only this proof's rows are in the windows. Rolled back by proof.mjs.
--
-- @pass HEALTH_STALE     with no beat in the last 600 s the clock is not ok and the game is not ok; a beat that ended in an error is no
--                        clock; a beat 601 s old is no clock (one 599 s old is)
-- @pass HEALTH_WELL      one good beat and no failed run: ok, clock_ok, cron_failed 0
-- @pass HEALTH_JOB       one failed run in the last 30 minutes is counted once and the game is not ok; a good run, a failure 31 minutes
--                        old and a failure older than the newest 2,000 runs are not counted; a failure with no times among the window's
--                        runs is counted
-- @pass HEALTH_PUSH      (0590) a run a push canceled ('job canceled') is not counted; a run failed by an error or a statement timeout is
-- @pass HEALTH_REPORT    a new report raises reports_mark to its id; closing it (handled_at) does not lower the mark
-- @pass HEALTH_ANON      anon is answered by the door, with exactly {ok, clock_ok, cron_failed, reports_mark} as two booleans and two
--                        counts, and nothing of the report it could not read (no text, name, email, key); anon is refused the reading,
--                        the reports table and the beat ring; authenticated and service_role may not execute the door
-- @pass HEALTH_NO_CRON   with no run table the count is null and the game is not ok (a count never taken is not a zero)
-- @pass HEALTH_LAWS      both are STABLE definers; the writers law reads zero; neither is a client entry point
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_door constant text := 'public.health_ping()';
  c_read constant text := 'public.health_at(timestamp with time zone)';
  v_at   timestamptz := now() + interval '1 day 30 minutes';
  v_slot int := (floor(extract(epoch from now() + interval '1 day 30 minutes'))::bigint % 3600)::int;
  v_was  text := current_user;
  v_r jsonb; v_id bigint; v_mark0 bigint; v_code text; v_txt text;
begin
  if to_regprocedure(c_door) is null or to_regprocedure(c_read) is null then
    raise exception 'PROOF 283: 0588 is not in this world';
  end if;

  -- ── NO RUN TABLE (this world as it is) ──
  if to_regclass('cron.job_run_details') is not null then
    raise exception 'PROOF 283: this world has a run table already; the proof was written for the local world, which has none';
  end if;
  insert into public.arrivals_beats (slot, at, ms) values (v_slot, v_at - interval '1 second', 0)
    on conflict (slot) do update set at = excluded.at, ms = excluded.ms, error = null;
  v_r := public.health_at(v_at);
  if (v_r -> 'cron_failed') <> 'null'::jsonb or (v_r ->> 'ok')::boolean is not false or (v_r ->> 'clock_ok')::boolean is not true then
    raise exception 'PROOF 283 FAIL: with no run table the count is not null, or the game reads ok: %', v_r;
  end if;
  raise notice 'PASS: HEALTH_NO_CRON — no run table: cron_failed null, ok false, clock_ok true';
  delete from public.arrivals_beats where slot = v_slot;

  -- ── THE STAND-IN: pg_cron's run table, 80,000 old good runs and 5 old failures (all two days before the instant) ──
  create schema cron;
  create table cron.job_run_details (
    jobid bigint, runid bigint primary key, job_pid integer, database text, username text, command text, status text,
    return_message text, start_time timestamptz, end_time timestamptz);
  insert into cron.job_run_details (jobid, runid, status, start_time, end_time, command)
    select 1, g, case when g % 16000 = 0 then 'failed' else 'succeeded' end, v_at - interval '2 days', v_at - interval '2 days', 'select 1'
      from generate_series(1, 80000) g;

  -- ── STALE ──
  v_r := public.health_at(v_at);
  if (v_r ->> 'clock_ok')::boolean is not false or (v_r ->> 'ok')::boolean is not false or (v_r ->> 'cron_failed') is distinct from '0' then
    raise exception 'PROOF 283 FAIL: with no beat near the instant the clock is not stale: %', v_r;
  end if;
  insert into public.arrivals_beats (slot, at, ms, error) values (v_slot, v_at - interval '1 second', 0, 'proof 283');
  if (public.health_at(v_at) ->> 'clock_ok')::boolean is not false then
    raise exception 'PROOF 283 FAIL: a beat that ended in an error counts as a clock';
  end if;
  update public.arrivals_beats set error = null where slot = v_slot;
  if (public.health_at(v_at + interval '601 seconds') ->> 'clock_ok')::boolean is not false
     or (public.health_at(v_at + interval '598 seconds') ->> 'clock_ok')::boolean is not true then
    raise exception 'PROOF 283 FAIL: the clock''s window is not 600 seconds';
  end if;
  raise notice 'PASS: HEALTH_STALE — no beat, a beat with an error and a beat 601 s old are no clock; ok is false';

  -- ── WELL ──
  v_r := public.health_at(v_at);
  if v_r - 'reports_mark' <> '{"ok": true, "clock_ok": true, "cron_failed": 0}'::jsonb then
    raise exception 'PROOF 283 FAIL: one good beat and no failed run do not read well: %', v_r;
  end if;
  raise notice 'PASS: HEALTH_WELL — one good beat, no failed run: ok true, clock_ok true, cron_failed 0';

  -- ── A FAILED JOB ──
  insert into cron.job_run_details (jobid, runid, status, start_time, end_time) values
    (2, 80001, 'failed',    v_at - interval '31 minutes', v_at - interval '31 minutes'),
    (2, 80002, 'succeeded', v_at - interval '2 minutes',  v_at - interval '2 minutes');
  v_r := public.health_at(v_at);
  if (v_r ->> 'cron_failed') is distinct from '0' or (v_r ->> 'ok')::boolean is not true then
    raise exception 'PROOF 283 FAIL: a good run or a failure 31 minutes old is counted: %', v_r;
  end if;
  insert into cron.job_run_details (jobid, runid, status, start_time, end_time) values
    (2, 80003, 'failed', v_at - interval '1 minute', v_at - interval '1 minute');
  v_r := public.health_at(v_at);
  if v_r - 'reports_mark' <> '{"ok": false, "clock_ok": true, "cron_failed": 1}'::jsonb then
    raise exception 'PROOF 283 FAIL: one failed run in the window is not counted once: %', v_r;
  end if;
  insert into cron.job_run_details (jobid, runid, status) values (2, 80004, 'failed');
  if (public.health_at(v_at) ->> 'cron_failed') is distinct from '2' then
    raise exception 'PROOF 283 FAIL: a failure with no times among the window''s runs is not counted';
  end if;
  -- past the newest 2,000 runs nothing is read: a failure inside the window by its time but 2,000 runs back is not counted
  update cron.job_run_details set start_time = v_at - interval '1 minute', end_time = v_at - interval '1 minute' where runid = 64000;
  if (select status from cron.job_run_details where runid = 64000) <> 'failed' or (public.health_at(v_at) ->> 'cron_failed') is distinct from '2' then
    raise exception 'PROOF 283 FAIL: a run older than the newest 2,000 is read';
  end if;
  raise notice 'PASS: HEALTH_JOB — one failure in 30 min counted once (ok false); a good run, a 31-minute-old failure and one past the newest 2,000 of 80,004 runs not counted; a failure with no times counted';

  -- ── A PUSH (0590) ── two stand counted from above; the canceled one adds none, the two real failures add two
  insert into cron.job_run_details (jobid, runid, status, return_message, start_time, end_time) values
    (2, 80005, 'failed', 'job canceled', v_at - interval '1 minute', v_at - interval '1 minute');
  if (public.health_at(v_at) ->> 'cron_failed') is distinct from '2' then
    raise exception 'PROOF 283 FAIL: a run a push canceled is counted as a failure: %', public.health_at(v_at);
  end if;
  insert into cron.job_run_details (jobid, runid, status, return_message, start_time, end_time) values
    (2, 80006, 'failed', 'ERROR:  division by zero', v_at - interval '1 minute', v_at - interval '1 minute'),
    (2, 80007, 'failed', 'ERROR:  canceling statement due to statement timeout', v_at - interval '1 minute', v_at - interval '1 minute');
  if (public.health_at(v_at) ->> 'cron_failed') is distinct from '4' then
    raise exception 'PROOF 283 FAIL: a run that failed by an error or a timeout is not counted: %', public.health_at(v_at);
  end if;
  raise notice 'PASS: HEALTH_PUSH — a canceled run is not counted; an error and a statement timeout are';

  -- ── A NEW REPORT ──
  v_mark0 := (public.health_at(v_at) ->> 'reports_mark')::bigint;
  insert into public.problem_reports (sender_key, body, name, email, company)
    values ('proof-283', 'Secret words of proof 283.', 'Nome Segredo', 'segredo283@example.com', 'Casa Segredo 283') returning id into v_id;
  if (public.health_at(v_at) ->> 'reports_mark')::bigint is distinct from v_id or v_id <= v_mark0 then
    raise exception 'PROOF 283 FAIL: a new report does not raise the mark to its id (before %, the report %)', v_mark0, v_id;
  end if;
  update public.problem_reports set handled_at = now() where id = v_id;
  if (public.health_at(v_at) ->> 'reports_mark')::bigint is distinct from v_id then
    raise exception 'PROOF 283 FAIL: closing a report moves the mark';
  end if;
  raise notice 'PASS: HEALTH_REPORT — a new report raises the mark from % to its id %; closing it leaves the mark', v_mark0, v_id;

  -- ── ANON ──
  set local role anon;
  v_r := public.health_ping();
  begin perform public.health_at(now()); v_code := 'answered'; exception when insufficient_privilege then v_code := '42501'; end;
  begin perform 1 from public.problem_reports limit 1; v_code := v_code || ' answered'; exception when insufficient_privilege then v_code := v_code || ' 42501'; end;
  begin perform 1 from public.arrivals_beats limit 1; v_code := v_code || ' answered'; exception when insufficient_privilege then v_code := v_code || ' 42501'; end;
  execute format('set local role %I', v_was);
  v_txt := v_r::text;
  if v_code <> '42501 42501 42501' then
    raise exception 'PROOF 283 FAIL: anon is answered by the reading, the reports table or the ring (%)', v_code;
  end if;
  if (select array_agg(k order by k) from jsonb_object_keys(v_r) k) is distinct from array['clock_ok', 'cron_failed', 'ok', 'reports_mark']
     or jsonb_typeof(v_r -> 'ok') <> 'boolean' or jsonb_typeof(v_r -> 'clock_ok') <> 'boolean'
     or jsonb_typeof(v_r -> 'cron_failed') <> 'number' or (v_r ->> 'reports_mark')::bigint is distinct from v_id
     or v_txt ~* 'segredo|secret|proof|@|casa' or length(v_txt) > 90 then
    raise exception 'PROOF 283 FAIL: the door does not answer exactly the four keys as two booleans and two counts: %', v_r;
  end if;
  if not has_function_privilege('anon', c_door, 'execute') or has_function_privilege('authenticated', c_door, 'execute')
     or has_function_privilege('service_role', c_door, 'execute') or has_function_privilege('authenticated', c_read, 'execute')
     or has_function_privilege('service_role', c_read, 'execute') then
    raise exception 'PROOF 283 FAIL: the door is not for anon alone, or a client role may execute the reading';
  end if;
  raise notice 'PASS: HEALTH_ANON — anon is answered % and refused the reading, the reports table and the ring', v_r;

  -- ── THE LAWS ──
  if (select count(*) from pg_proc p where p.oid in (c_door::regprocedure, c_read::regprocedure) and p.provolatile = 's' and p.prosecdef) <> 2
     or (select count(*) from public.client_executable_writers()) <> 0
     or (select count(*) from public.client_rpc_entry_points() e where e.function_name in ('health_ping', 'health_at')) <> 0 then
    raise exception 'PROOF 283 FAIL: the door or the reading is not a STABLE definer, the writers law does not read zero, or one is a client entry point';
  end if;
  raise notice 'PASS: HEALTH_LAWS — two STABLE definers; the writers law reads zero; neither is a client entry point';
end $p$;
