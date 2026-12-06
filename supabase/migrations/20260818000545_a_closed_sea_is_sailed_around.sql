-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 0545 - A CLOSED SEA ON HER COURSE IS SAILED AROUND, HARBOUR BY HARBOUR  (one hunk; no switch, no knob, no table, no cron job)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE FAULT (CI 2026-12-05, PR #929's run 47565851489: tests/hq.corp.spec.ts:65 and tests/passive.settings.drive.spec.ts:22 @390, both
--   "Silk Cloth · Lisbon → Torshavn · Sell ... Stopped"; reproduced on a served build): Assign OFFERED a run Lisbon -> Torshavn; pressed, her
--   job stopped at once: "Line 2 (SAIL TOR): Iceland and Greenland waters closed for now." A player gets the same: an offered run that stops.
-- THE CAUSE (read, not guessed). Torshavn lies in Europe, but its stored course from Lisbon crosses Iceland's waters, which 0541's boundary
--   closes (0541's own header: "one: Torshavn, whose course crosses Iceland's waters"). The leg judge (voyage.leg_refusal -> public.passage_gate
--   -> public.sea_gate) refuses that leg E_SEA_CLOSED. But public.fleet_job_leg_shut (0494) passes on to the job only E_LEG_TOO_FAR and
--   E_ENDURANCE; any other refusal reads as OPEN ("the door says so"). So public.fleet_job_legs_memo hands the one SAIL TOR on the closed
--   course, public.job_trip calls the run sailable, world.actions offers it, the door (public.fleet_job_set_for) takes it, and
--   cmd.issue_lines refuses the SAIL when the run opens: the job stops (public.fleet_job_plan: the plan before failed).
-- THE FIX: public.fleet_job_leg_shut passes on E_SEA_CLOSED too. A closed sea on her COURSE is mended by the harbours between, as length and
--   stores are: the one pathfinder (voyage.reach_passage, which 0541 taught the boundary) finds a chain of harbours whose every leg is judged
--   again, or there is none and the job pauses before any order with "she cannot sail from <A> to <B> harbour by harbour: <sea> is closed
--   for now". So world.actions offers only what she can sail (the chain, priced as sailed; or no row), the door refuses a run with no
--   chain when it is set, and an offered run no longer stops on its first SAIL. Played on a served build: the same job to Torshavn sails
--   by Porto instead of stopping. No sea, boundary, course, gate or refusal changes; only which refusal the job's legs walk around.
-- THE HUNK (1: public.fleet_job_leg_shut, its return; once in the live body, reverses).
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOAD: none new: a leg refused E_SEA_CLOSED asks the pathfinder once a read (memoised in the read, 0504), as a leg too long already does.
-- LOCKS: CREATE OR REPLACE x1. BUDGET: statement_timeout 45 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward): a migration reversing the hunk.
-- SELF-ASSERT: the hunk once and reversing; no other function moved; the grants, volatility, definer, search path and owner kept; no knob moved.
--   The play is tests/jobs.closedSea.spec.ts (a fixed job sent to Torshavn from Lisbon sails, not stopped).
-- news: none.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.fleet_job_leg_shut(uuid,uuid,jsonb)'];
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
  if to_regprocedure('public.fleet_job_leg_shut(uuid,uuid,jsonb)') is null or to_regprocedure('public.sea_open_rung(boolean)') is null then
    raise exception '0545 refuses: the job legs (0494) or the boundary (0541) are not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0545 (fn text primary key, def text) on commit drop;
  insert into pre_0545 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE HUNK ──
  create temp table hunks_0545 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0545 values
  ('public.fleet_job_leg_shut(uuid,uuid,jsonb)', 1,
$h$  return case when v_r->>'code' in ('E_LEG_TOO_FAR', 'E_ENDURANCE') then v_r end;$h$,
$h$  -- 0545: and a closed sea on her course (E_SEA_CLOSED, 0541's boundary): the harbours between sail around it, or the job pauses
  return case when v_r->>'code' in ('E_LEG_TOO_FAR', 'E_ENDURANCE', 'E_SEA_CLOSED') then v_r end;$h$);

  for x in select distinct h.fn from hunks_0545 h loop
    v_pre := (select p.def from pre_0545 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0545 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0545 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0545 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0545 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0545 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 3. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_fn_before then
    raise exception '0545 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0545 self-assert FAIL: the grants, volatility, definer, search path or owner of the cut body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0545 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0545 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0545 self-assert ok: A CLOSED SEA ON HER COURSE IS SAILED AROUND. One hunk once and reversing (public.fleet_job_leg_shut); no other function, grant or knob moved. % ms.',
    round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0545;
  drop table pre_0545;
end $m$;
