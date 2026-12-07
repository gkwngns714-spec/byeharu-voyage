-- ═══════════════════════════════════════════════════════════════════════════════
-- news: none (a repair: a job whose run is refused because she cannot sail waits for her repair or her crew, as before 0555; it is not stopped)
-- 0565 - A RUN REFUSED FOR HER FITNESS WAITS  (a repair of public.fleet_job_open after 0555; one hunk; no switch, no knob, no table, no cron job)
-- ═══════════════════════════════════════════════════════════════════════════════
-- MAIN WAS RED after 0555 (#942): tests/refusal.drive.spec.ts at 390 and 1440, "her job does not wait on the wreck with a repair to press".
-- TWO THINGS, read from the bodies and played on the head world:
--   (1) THE SPEC'S SCENE (not this file's; mended in tests/corpWorld.fixture.ts): it wrecked her flagship by a trigger as the run's first SAIL
--       order was written. Since 0555 the door takes a run that bought and cannot sail back whole, and the trigger's wreck went back with it:
--       no wreck at all, a job stopped on a code that was no longer true, started again at the next tick.
--   (2) THE REAL CASE, this file's: her flagship (or a man) lost between a job's plan and its open (the tick plans outside the quay and opens
--       in a second transaction; a raid can fall between). Before 0555 the run counted as started, its SAIL failed in her queue, and the next
--       plan (public.fleet_job_plan, 0500) found her unfit and wrote the WAIT: her row on HQ wore Repair, and mended she went on by herself.
--       Since 0555 the door refuses the run whole (nothing bought: right) and public.fleet_job_open wrote that refusal as a STOP
--       (paused_reason), as it does any refused run. 0500's rule is that a fleet that cannot sail WAITS; a stop is for what she cannot mend.
-- WHAT (one hunk, sliced from the live body; once; reverses):
--   public.fleet_job_open   a run the door refused with the sail's own fitness code (E_FLAGSHIP_DISABLED, E_CREW_SHORT), while the one fitness
--                           rule (public.fleet_unfit) says that same code of her now, is written as 0500's plan writes it and by the same
--                           writer (public.fleet_job_note {wait: unfit, code, sentence}): the job WAITS with the sail's code and sentence,
--                           is asked again 10 minutes on or at the first run after her repair or her hire (public.fleet_jobs_due), and is not
--                           stopped. Answer 0 (nothing started; asked again). As the plan's own rule: short of crew where none can be hired
--                           (public.port_hires) is still a stop on the code.
-- NOT CHANGED: 0555's rule (the refused run buys nothing; no order of it stands); a run refused on any other code (it stops on that code, as
--   before); a run that starts; public.fleet_job_plan, public.fleet_job_note, public.fleet_jobs_due, cmd.issue_lines; any knob, grant or table.
-- WHAT A PLAYER SEES: her row on HQ wears Repair (or Hire crew) at the server's price and says she waits; pressed, she goes on with her run by
--   herself. With job_keeps_enabled lit (0550) her next plan mends her by itself where it can. Her queue holds no refused order of that run:
--   the door took the run back whole (0555), so the Trade desk has no refused line to announce; the bill's own "cannot sail" press stands there.
-- ROWS: none new. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: CREATE OR REPLACE x1 by one hunk. TIME: under a second (the probe). BUDGET: statement_timeout 60 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward): the hunk reversed (scripts/ops/harness/wreck-wait/rollback-0565.md).
-- SELF-ASSERT: the hunk once and reversing; no other function or knob moved; the body's grants, volatility, definer, search path and owner kept;
--   THE PROBE (its own company where a new house founds; rolled back; her job's run opened by public.fleet_job_open with her flagship wrecked,
--   or a man lost, since its plan): BEFORE the hunk the fault (answer 2, the job stopped on E_FLAGSHIP_DISABLED); AFTER it answer 0, the
--   job not stopped, waiting on the code with the sail's sentence, asked again 10 minutes on, nothing bought and no order left; mended, she is
--   due at once; the same a man short (E_CREW_SHORT); a man short where no crew can be hired is still a stop.
-- ═══════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_fn   constant text := 'public.fleet_job_open(uuid,jsonb)';
  c_uid  constant uuid := '00000000-0565-4000-8000-0000000000a1';
  c_name constant text := 'Casa Espera 0565';
  c_old  constant text := $h$  if v_r->>'error_code' = 'E_STALE' then
    return 0;
  end if;
  update public.fleet_jobs
     set paused_reason = coalesce(v_r->>'error_code', 'E_REFUSED'),
$h$;
  c_new  constant text := $h$  if v_r->>'error_code' = 'E_STALE' then
    return 0;
  end if;
  -- 0565: THE DOOR REFUSED THE RUN BECAUSE SHE CANNOT SAIL (her flagship or her crew lost between the plan and its SAIL; since 0555 such a
  -- run is refused whole, nothing bought). The one fitness rule says so of her now: she WAITS as 0500's plan makes her wait, written by the
  -- same writer, and goes on by herself once mended; the job is not stopped. Short of crew where none can be hired stays a stop, as the plan's.
  if v_r->>'error_code' in ('E_FLAGSHIP_DISABLED', 'E_CREW_SHORT')
     and public.fleet_unfit(p_fleet)->>'code' is not distinct from v_r->>'error_code'
     and not (v_r->>'error_code' = 'E_CREW_SHORT' and not public.port_hires((select f.port_id from public.fleets f where f.id = p_fleet))) then
    perform public.fleet_job_note(p_fleet, jsonb_build_object('wait', 'unfit', 'code', v_r->>'error_code',
                                                             'sentence', public.fleet_unfit(p_fleet)->>'sentence'));
    return 0;
  end if;
  update public.fleet_jobs
     set paused_reason = coalesce(v_r->>'error_code', 'E_REFUSED'),
$h$;
  v_t0         timestamptz := clock_timestamp();
  v_def        text;
  v_pre        text;
  v_n          int;
  v_fn_before  text;
  v_meta       text;
  v_cfg_before text;
  v_lived      boolean := false;
  v_note       text := '';
  v_p          uuid;
  v_f          uuid;
  v_here       uuid;
  v_dest       uuid;
  v_dcode      text;
  v_hcode      text;
  v_good       text;
  v_path       jsonb;
  v_plan       jsonb;
  v_r          jsonb;
  v_o          int;
  v_j          record;
  v_purse      bigint;
  v_case       text;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure(c_fn) is null or to_regprocedure('public.fleet_job_note(uuid,jsonb)') is null or to_regprocedure('public.fleet_unfit(uuid)') is null
     or to_regprocedure('public.port_hires(uuid)') is null or to_regprocedure('public.fleet_jobs_due()') is null
     or to_regprocedure('cmd.issue_lines(uuid,jsonb,integer)') is null or to_regprocedure('public.sea_course(uuid,uuid)') is null
     or (select p.prosrc from pg_proc p where p.oid = 'cmd.issue_lines(uuid,jsonb,integer)'::regprocedure) not like '%ZQ555%' then
    raise exception '0565 refuses: a function it cuts or reads is not in this world, or 0555 is not';
  end if;
  if exists (select 1 from public.players p where p.company_name = c_name) then
    raise exception '0565 refuses: the probe''s company name is taken';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> c_fn::regprocedure::oid;
  select coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text
    into v_meta from pg_proc p where p.oid = c_fn::regprocedure::oid;
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;

  v_pre := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  v_n := (length(v_pre) - length(replace(v_pre, c_old, ''))) / length(c_old);
  if v_n <> 1 then
    raise exception '0565 refuses: the hunk is found % times in the live body of %, not once', v_n, c_fn;
  end if;

  -- ── 2. THE PROBE (her own company; rolled back) ──
  begin
    update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled', 'sea_courses_enabled');   -- lit for the probe, as prod has them (rolled back with it)
    v_p := public.new_house(c_uid, c_name, 'PRT');
    select f.id, f.port_id into v_f, v_here from public.fleets f where f.player_id = v_p;
    select p.code into v_hcode from public.ports p where p.id = v_here;
    update public.players set ducats = 50000 where id = v_p;
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_f;
    perform cmd.assume_identity(c_uid);
    select p.id, p.code, public.sea_course(v_here, p.id) into v_dest, v_dcode, v_path
      from public.ports p
     where p.kind = 'HARBOUR' and p.code in ('SET', 'CAD', 'OPO', 'FAO', 'LIS') and p.id <> v_here and public.sea_course(v_here, p.id) is not null
     order by p.code desc limit 1;
    select g.code into v_good
      from public.goods g
     where public.port_offers(v_here, g.id) and (public.fleet_buy_capacity(v_f, g.id)->>'max_qty')::numeric >= 5
       and exists (select 1 from public.port_goods pg where pg.port_id = v_dest and pg.good_id = g.id)
     order by g.code limit 1;
    if v_f is null or v_good is null or v_dest is null or (select f.status from public.fleets f where f.id = v_f) <> 'DOCKED' then
      raise exception '0565 self-assert FAIL: the probe has no docked fleet, no good to carry or no harbour to sail to (fleet %, good %, to %)', v_f, v_good, v_dcode;
    end if;
    v_r := cmd.set_fleet_job(v_f, 'fixed', jsonb_build_object('good', v_good, 'buy', v_hcode, 'sell', v_dcode));
    if (v_r->>'ok')::boolean is not true or not exists (select 1 from public.fleet_jobs_due() d where d.fleet_id = v_f) then
      raise exception '0565 self-assert FAIL: the probe''s job was not set, or is not due: %', left(v_r::text, 400);
    end if;
    select ducats into v_purse from public.players where id = v_p;
    -- her run is opened with her no longer fit, as in the gap between a plan and its open: her flagship a wreck, or a man lost. No trigger
    -- (it would lock public.orders): the probe opens the run itself (public.fleet_job_open), which asks nothing of her fitness
    -- (a) THE FAULT, before the hunk (taken back by its own sub-transaction): the run refused whole, and the job STOPPED
    begin
      update public.ships set durability = 0 where fleet_id = v_f and is_flagship;
      v_plan := jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('text', format('BUY %s 5', v_good)), jsonb_build_object('text', 'SAIL ' || v_dcode, 'path', v_path)),
                                   'version', (select f.version from public.fleets f where f.id = v_f), 'note', jsonb_build_object('kind', 'fixed'));
      v_o := public.fleet_job_open(v_f, v_plan);
      select * into v_j from public.fleet_jobs j where j.fleet_id = v_f;
      if v_o <> 2 or v_j.paused_reason is distinct from 'E_FLAGSHIP_DISABLED' or exists (select 1 from public.orders o where o.fleet_id = v_f) then
        raise exception '0565 self-assert FAIL: the fault is not reproduced before the hunk (open %): %', v_o, to_jsonb(v_j);
      end if;
      raise exception using errcode = 'ZY565', message = 'FAULT_ROLLBACK_0565';
    exception when sqlstate 'ZY565' then null;
    end;

    -- THE HUNK (in the probe; made again for good in step 3)
    execute replace(v_pre, c_old, c_new);

    -- (b) AFTER: she WAITS on the sail's code, for her flagship and for her crew; nothing bought, no order left; mended, she is due at once
    foreach v_case in array array['flagship', 'crew'] loop
      begin
        if v_case = 'crew' then
          update public.ships s set crew = c.crew_required - 1 from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_f;
        else
          update public.ships set durability = 0 where fleet_id = v_f and is_flagship;
        end if;
        v_plan := jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('text', format('BUY %s 5', v_good)), jsonb_build_object('text', 'SAIL ' || v_dcode, 'path', v_path)),
                                     'version', (select f.version from public.fleets f where f.id = v_f), 'note', jsonb_build_object('kind', 'fixed'));
        v_o := public.fleet_job_open(v_f, v_plan);
        select * into v_j from public.fleet_jobs j where j.fleet_id = v_f;
        if v_o <> 0 or v_j.paused_reason is not null
           or v_j.last->>'wait' is distinct from (case v_case when 'crew' then 'E_CREW_SHORT' else 'E_FLAGSHIP_DISABLED' end)
           or coalesce(v_j.last->>'sentence', '') = '' or v_j.next_at is null or v_j.next_at <= now() or v_j.runs <> 0 or v_j.last_plan is not null
           or exists (select 1 from public.orders o where o.fleet_id = v_f) or (select ducats from public.players where id = v_p) <> v_purse
           or coalesce(public.fleet_cargo_qty(v_f, v_good), 0) <> 0
           or exists (select 1 from public.fleet_jobs_due() d where d.fleet_id = v_f) then
          raise exception '0565 self-assert FAIL: a run refused for her % does not wait (open %): % / orders %', v_case, v_o, to_jsonb(v_j),
            (select jsonb_agg(jsonb_build_array(o.raw_text, o.status, o.error_code) order by o.seq) from public.orders o where o.fleet_id = v_f);
        end if;
        v_note := v_note || format('%s: waits on %s ("%s"); ', v_case, v_j.last->>'wait', v_j.last->>'sentence');
        -- mended: due at the first run, not 10 minutes on
        update public.ships s set durability = greatest(s.durability, 1), crew = greatest(s.crew, c.crew_required) from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_f;
        if public.fleet_unfit(v_f) is not null or not exists (select 1 from public.fleet_jobs_due() d where d.fleet_id = v_f) then
          raise exception '0565 self-assert FAIL: mended (%), her job is not due at once: unfit %, job %', v_case, public.fleet_unfit(v_f),
            (select to_jsonb(j) from public.fleet_jobs j where j.fleet_id = v_f);
        end if;
        raise exception using errcode = 'ZY565', message = 'CASE_ROLLBACK_0565';
      exception when sqlstate 'ZY565' then null;
      end;
    end loop;

    -- (c) A MAN SHORT WHERE NO CREW CAN BE HIRED: still a stop on the code, as the plan's own rule
    begin
      update public.ships s set crew = c.crew_required - 1 from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_f;
      update public.ports set crew_pool = 0 where id = v_here;
      v_plan := jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('text', format('BUY %s 5', v_good)), jsonb_build_object('text', 'SAIL ' || v_dcode, 'path', v_path)),
                                   'version', (select f.version from public.fleets f where f.id = v_f), 'note', jsonb_build_object('kind', 'fixed'));
      v_o := public.fleet_job_open(v_f, v_plan);
      select * into v_j from public.fleet_jobs j where j.fleet_id = v_f;
      if public.port_hires(v_here) or v_o <> 2 or v_j.paused_reason is distinct from 'E_CREW_SHORT' then
        raise exception '0565 self-assert FAIL: a man short where no crew can be hired is not a stop (open %): %', v_o, to_jsonb(v_j);
      end if;
      raise exception using errcode = 'ZY565', message = 'STOP_ROLLBACK_0565';
    exception when sqlstate 'ZY565' then null;
    end;

    v_note := format('BUY %s 5 / SAIL %s as a job''s run, unfit since its plan: before the hunk stopped (E_FLAGSHIP_DISABLED); after it %snothing bought, no order left, mended she is due at once; a man short where no crew can be hired is still a stop',
                     v_good, v_dcode, v_note);
    raise exception using errcode = 'ZX565', message = 'PROBE_ROLLBACK_0565';
  exception when sqlstate 'ZX565' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = c_name) then
    raise exception '0565 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 3. THE HUNK FOR GOOD (the probe's was rolled back with it) ──
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  if v_def <> v_pre then
    raise exception '0565 self-assert FAIL: the probe did not give the body back';
  end if;
  execute replace(v_def, c_old, c_new);
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  if (length(v_def) - length(replace(v_def, c_new, ''))) / length(c_new) <> 1 or replace(v_def, c_new, c_old) <> v_pre then
    raise exception '0565 self-assert FAIL: % does not reverse to its pre-image', c_fn;
  end if;

  -- ── 4. SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> c_fn::regprocedure::oid) <> v_fn_before then
    raise exception '0565 self-assert FAIL: another function moved';
  end if;
  if (select coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text
        from pg_proc p where p.oid = c_fn::regprocedure::oid) <> v_meta then
    raise exception '0565 self-assert FAIL: the grants, volatility, definer, search path or owner of % moved', c_fn;
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0565 self-assert FAIL: a knob moved';
  end if;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0565 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0565 self-assert ok: A RUN REFUSED FOR HER FITNESS WAITS. One hunk once and reversing (public.fleet_job_open); no other function, grant or knob moved. Probe: %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
