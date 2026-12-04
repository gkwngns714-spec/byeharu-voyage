-- ═══════════════════════════════════════════════════════════════════════════�
-- 0544 - A JOB STARTS WHEN IT IS PRESSED  (a new door; no switch, no knob, no table, no cron job)
-- ═══════════════════════════════════════════════════════════════════════════�
-- THE OWNER, 2026-12-04: "getting ready - loading time when assigned takes too long, why does it need loading time? and report itself comes
--   after a long time too, it should be straight away."
-- THE CAUSE (measured in the running app, docs/dev-log/2026-12-04-ready-delay.md): cmd.set_fleet_job (0481) only writes the job's row. Her
--   first run is started by public.tick_fleet_jobs, the pg_cron job `byeharu-voyage:fleet-jobs` at '*/2 * * * *' (public.fleet_job_tick_s() =
--   120). An assigned fleet therefore lies in port, drawn "Loading" (src/features/city/corp/workerRows.ts: berth), for 0 to 120 s, 60 s on
--   average, and the report (world.away_report) has nothing to say until the run is opened. No owner row asks for that wait: it is the
--   sweep's period. THE RULES THAT ARE DELIBERATE ARE NOT TOUCHED: the 60 s port time (0237, owner row 215) and every run's own duration.
-- WHAT: cmd.start_fleet_job(fleet) (a client door, her own fleet) starts HER job's first run NOW, by the tick's own steps in the tick's own
--   order and through the tick's own writers: a land job's party collected, public.fleet_job_plan (outside the quay), a wait or a stop written
--   by public.fleet_job_note, else public.fleet_job_open (under the quay; the one writer of a run). It starts only a job that is DUE
--   (public.fleet_jobs_due: her fleet docked with nothing queued, not stopped, not waiting for a later ask), so it can never start what the
--   tick would not, and a second press starts nothing. public.fleet_job_start_now(fleet) is the one body (server only); the door checks hers.
--   The tick stays the sweep that starts a job when a fleet comes home; nothing here is a second timer or a second store.
-- LOAD: one plan and one open for a press of hers, never a sweep: the same work the tick does for one job, at the moment she pressed (a
--   `best` plan is world.best_sales, cut at 2.5 s as the tick's is). Taken in the tick's lock order: no row lock before the quay.
-- THE HUNK (1: public.client_rpc_entry_points, the door's row; once in the live body, reverses). NEW: public.fleet_job_start_now (server
--   only), cmd.start_fleet_job (authenticated).
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: CREATE FUNCTION x2, CREATE OR REPLACE x1. COST: a press: one plan and one open. BUDGET: statement_timeout 45 s, lock_timeout 5 s; fails above 30 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED: the client calls the door after every assign; until the push lands it is refused (the
--   client treats that as "the tick will start her", as before).
-- ROLLBACK (forward): a migration dropping the two functions and reversing the hunk.
-- SELF-ASSERT: the hunk once and reversing; no other function moved; the door authenticated alone, the body server only; no knob moved. Proof
--   248 plays it: a fixed job set, started at once, her orders and report there, a second press starting nothing, a stranger refused.
-- news: none.
-- VERSION: 0544 (0542 and 0543 are open PRs' of the Best read).
-- ═══════════════════════════════════════════════════════════════════════════�

do $m$
declare
  c_hunked constant text[] := array['public.client_rpc_entry_points()'];
  c_new    constant text[] := array['public.fleet_job_start_now(uuid)', 'cmd.start_fleet_job(uuid)'];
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
begin
  perform set_config('statement_timeout', '45s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('public.fleet_jobs_due()') is null or to_regprocedure('public.fleet_job_plan(uuid)') is null
     or to_regprocedure('public.fleet_job_open(uuid,jsonb)') is null or to_regprocedure('public.fleet_job_note(uuid,jsonb)') is null
     or to_regprocedure('public.hold_the_quay()') is null or to_regprocedure('public.client_rpc_entry_points()') is null then
    raise exception '0544 refuses: the standing jobs (0481) are not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0544 (fn text primary key, def text) on commit drop;
  insert into pre_0544 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE NEW BODIES ──
  execute $f$
create function public.fleet_job_start_now(p_fleet uuid)
returns int
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0544: START HER JOB'S RUN NOW (server only). The tick's steps for one job, in the tick's order, through the tick's writers (0481): a land
-- job's party collected; the plan, outside the quay, as her; a wait or a stop written by public.fleet_job_note; else the open, under the quay
-- (public.fleet_job_open, the one writer of a run). Only a job that is DUE (public.fleet_jobs_due) is touched: a fleet at sea, one with orders
-- queued, a stopped job or one waiting for its later ask is left to the tick. 1 = started; 2 = the job stopped on the server's code;
-- 0 = nothing started (not due, waiting, or her fleet moved: the tick asks again); -1 = busy; -2 = the open raised.
declare
  d        record;
  v_sub    text;
  v_claims text;
  v_plan   jsonb;
begin
  select x.* into d from public.fleet_jobs_due() x where x.fleet_id = p_fleet;
  if d.fleet_id is null then
    return 0;
  end if;
  -- the tick's lock order: nothing is locked before the quay. A land job writes first (the party's collect), so it takes the quay first.
  if d.kind = 'land' then
    perform public.hold_the_quay();
    if public.land_on() then
      begin
        perform public.land_collect_for(d.player_id, now());
      exception when others then
        null;
      end;
    end if;
  end if;
  v_sub := current_setting('request.jwt.claim.sub', true);
  v_claims := current_setting('request.jwt.claims', true);
  perform cmd.assume_identity(d.auth_uid);
  begin
    v_plan := public.fleet_job_plan(p_fleet);
  exception when others then
    v_plan := jsonb_build_object('wait', 'fault');
  end;
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true);
  perform set_config('request.jwt.claims', coalesce(v_claims, ''), true);
  if not (v_plan ? 'lines') then
    perform public.fleet_job_note(p_fleet, v_plan);
    return case when v_plan ? 'pause' then 2 else 0 end;
  end if;
  begin
    return public.fleet_job_open(p_fleet, v_plan);
  exception when others then
    return -2;
  end;
end
$body$
  $f$;

  execute $f$
create function cmd.start_fleet_job(p_fleet uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0544: START HER FLEET'S STANDING JOB NOW, rather than at the next sweep of the tick (every 2 minutes). Dark E_NOT_IN_USE; not hers
-- E_NO_SUCH_FLEET; no job E_NO_JOB. Answers {ok, fleet, started}: started is public.fleet_job_start_now's answer (1 = her first run is open).
declare
  v_player uuid := public.current_player_id();
begin
  if v_player is null then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_HOUSE', 'error_message', 'Found a house first.', 'fixes', '[]'::jsonb);
  end if;
  if not public.fleet_jobs_on() then
    return jsonb_build_object('ok', false, 'error_code', 'E_NOT_IN_USE', 'error_message', 'Standing jobs are not open yet.', 'fixes', '[]'::jsonb);
  end if;
  if not exists (select 1 from public.fleets f where f.id = p_fleet and f.player_id = v_player) then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_SUCH_FLEET', 'error_message', 'That fleet is not yours.', 'fixes', '[]'::jsonb);
  end if;
  if not exists (select 1 from public.fleet_jobs j where j.fleet_id = p_fleet and j.player_id = v_player) then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_JOB', 'error_message', 'That fleet has no job.', 'fixes', '[]'::jsonb);
  end if;
  return jsonb_build_object('ok', true, 'fleet', p_fleet, 'started', public.fleet_job_start_now(p_fleet));
end
$body$
  $f$;

  execute 'revoke all on function public.fleet_job_start_now(uuid) from public, anon, authenticated, service_role';
  execute 'revoke all on function cmd.start_fleet_job(uuid) from public, anon';
  execute 'grant execute on function cmd.start_fleet_job(uuid) to authenticated';
  comment on function public.fleet_job_start_now(uuid) is
    '0544: the tick''s steps for ONE due job, now (plan, then note or open). Server only: cmd.start_fleet_job is the door.';
  comment on function cmd.start_fleet_job(uuid) is
    '0544: start her fleet''s standing job now, not at the next tick. Client door; dark E_NOT_IN_USE.';

  -- ── 3. THE HUNK ──
  create temp table hunks_0544 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0544 values
  ('public.client_rpc_entry_points()', 1,
$h$      ('cmd',         'clear_fleet_job',       'uuid'),$h$,
$h$      ('cmd',         'clear_fleet_job',       'uuid'),
      -- 0544: her job starts when she presses (not at the next tick)
      ('cmd',         'start_fleet_job',       'uuid'),$h$);

  for x in select distinct h.fn from hunks_0544 h loop
    v_pre := (select p.def from pre_0544 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0544 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0544 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0544 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0544 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0544 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 4. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0544 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0544 self-assert FAIL: the grants, volatility, definer, search path or owner of the cut body moved';
  end if;
  if has_function_privilege('anon', 'cmd.start_fleet_job(uuid)', 'execute') or not has_function_privilege('authenticated', 'cmd.start_fleet_job(uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.fleet_job_start_now(uuid)', 'execute')
     or has_function_privilege('anon', 'public.fleet_job_start_now(uuid)', 'execute')
     or has_function_privilege('service_role', 'public.fleet_job_start_now(uuid)', 'execute') then
    raise exception '0544 self-assert FAIL: the door is not authenticated alone, or the body is not server only';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0544 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0544 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0544 self-assert ok: A JOB STARTS WHEN IT IS PRESSED. One hunk once and reversing (public.client_rpc_entry_points); two functions new; no other function, grant or knob moved. % ms.',
    round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0544;
  drop table pre_0544;
end $m$;
