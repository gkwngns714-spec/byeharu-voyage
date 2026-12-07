-- ═══════════════════════════════════════════════════════════════════════════════
-- news: none (a repair: a Buy & sell whose sail is refused buys nothing, and says the sail's own refusal)
-- 0555 - A PLAN THAT CANNOT SAIL BUYS NOTHING  (a repair of cmd.issue_lines, 0175; one hunk; no switch, no knob, no table, no cron job)
-- ═══════════════════════════════════════════════════════════════════════════════
-- THE OWNER'S PLAY TEST, 2026-12-07 (row 402; docs/design/gameplay-2026-12-07/player-run.md, problem 3): "Buy & sell takes the money, then the
--   sail is refused." Seven presses in a row bought the cargo and did not sail ("Gaivota: Crew 7 / 8. The rest was cancelled"): the purse went
--   20,366 -> 33, under the 100 one crewman costs, so the hire that would have mended it could no longer be paid.
-- WHY: Trade's Buy & sell sends BUY / SAIL / SELL through cmd.issue_lines. It queues the lines in one sub-transaction (all or none), and THEN
--   runs what she can at once (cmd.advance), outside it: the BUY is done at the quay, the SAIL is asked of voyage.sail_refusal only when its
--   turn comes, is refused (E_CREW_SHORT), cmd.release_failed cancels the SELL behind it, and the answer is still ok. The cargo and the coin
--   spent stand. Reproduced to the letter on the head world before the hunk (this file's own scene: 5 units bought, 429 spent, SAIL failed).
-- WHAT (one hunk, sliced from the live body; once; reverses):
--   cmd.issue_lines   the plan's id (0186) and the run (cmd.advance) move INSIDE the plan's sub-transaction, the one that queues its lines. After
--                     the run: if a line of THIS plan was refused as it ran, and a BUY of this plan had run before it in this call, the plan
--                     is refused WHOLE with that line's own refusal (its code, its sentence, its figures, `line`, the fixes of its code) and
--                     the sub-transaction takes everything back: the lines, the cargo, the coin, the market's move, the news rows, the fleet's
--                     version. Nothing was bought. The sail's rule is asked where it always was (voyage.sail_refusal, when the SAIL runs):
--                     no second judge, and every refusal a sail can make is covered (crew, flagship, stores, the course, a closed sea).
-- NOT CHANGED: a plan none of whose lines is refused (the same answer, the same rows); a plan whose refused line has no BUY of the plan done
--   before it (a lone SAIL refused stands failed in her queue with its reason, as before: nothing was spent); a plan queued while she is at sea
--   (nothing runs at the call; her arrival runs it, cmd.advance, not this door: a BUY at the far quay whose onward SAIL is then refused still
--   stands; not this file's); cmd.issue, cmd.advance, cmd.execute_order, cmd.release_failed, voyage.sail_refusal; any knob, grant or table.
-- A STANDING JOB (public.fleet_job_open) opens its run through this door: a run that bought and whose SAIL was then refused used to count as
--   started and stop at the NEXT plan on the failed order's code; it now stops at once on the same code (the door's own answer, as for any
--   refused plan) with nothing bought.
-- ROWS: none new. A refused Buy & sell now writes nothing (it wrote 3 orders, a BOUGHT event and its ledger rows).
-- budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: CREATE OR REPLACE x1 by one hunk. TIME: under a second (the probe). BUDGET: statement_timeout 60 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward): the hunk reversed (scripts/ops/harness/buy-sail/rollback-0555.sql).
-- SELF-ASSERT: the hunk once and reversing; no other function or knob moved; the body's grants, volatility, definer, search path and owner kept;
--   THE PROBE (its own company where a new house founds; rolled back): BEFORE the hunk the fault (BUY done, SAIL failed, the coin spent); AFTER
--   it the same plan is refused whole on E_CREW_SHORT at line 2 with the crew's figures and nothing of it stands (purse, cargo, the quay's
--   stock, her orders, her events, her ledger, her fleet's version: as before the press); a lone SAIL refused stands failed as before; manned,
--   the same plan stands (the BUY done, the cargo aboard, no line failed).
-- ═══════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_fn   constant text := 'cmd.issue_lines(uuid,jsonb,integer)';
  c_uid  constant uuid := '00000000-0555-4000-8000-0000000000a1';
  c_name constant text := 'Casa Compra 0555';
  c_old  constant text := $h$  exception when sqlstate 'ZQ174' then
    return v_fail || jsonb_build_object('ok', false,
      'error_message', format('Line %s: %s', v_fail->>'line', v_fail->>'error_message'),
      'fixes', cmd.fixes(v_fail->>'error_code', p_fleet), 'queue', cmd.queue(p_fleet));
  end;

  -- 0186: the lines are ONE PLAN and carry its id (the first line's): a refusal at execution cancels the rest.
  update public.orders set plan_id = v_ids[1] where id = any(v_ids);

  -- Run whatever the fleet's state now permits, exactly as cmd.issue does after its one line.
  perform cmd.advance(p_fleet);
$h$;
  c_new  constant text := $h$
    -- 0186: the lines are ONE PLAN and carry its id (the first line's): a refusal at execution cancels the rest.
    update public.orders set plan_id = v_ids[1] where id = any(v_ids);

    -- Run whatever the fleet's state now permits, exactly as cmd.issue does after its one line.
    -- 0555 (owner row 402): INSIDE THE PLAN'S SUB-TRANSACTION. A line of this plan refused as it ran, after a BUY of this plan had run in
    -- this call (Buy & sell at the quay: the cargo bought, then the SAIL refused, Crew 7 / 8): the plan is refused WHOLE with that line's
    -- own refusal, and everything it did is taken back with its lines (the cargo, the coin, the market's move). Nothing was bought.
    perform cmd.advance(p_fleet);
    select jsonb_build_object('error_code', o.error_code, 'error_message', o.error_message, 'figures', o.error_figures,
                              'line', array_position(v_ids, o.id))
      into v_fail
      from public.orders o
     where o.id = any(v_ids) and o.status = 'failed'
       and exists (select 1 from public.orders b where b.id = any(v_ids) and b.verb = 'BUY' and b.status = 'done' and b.seq < o.seq)
     order by o.seq limit 1;
    if v_fail is not null then
      raise exception using errcode = 'ZQ555', message = 'a plan that bought could not go on';
    end if;
  exception when sqlstate 'ZQ174' then
    return v_fail || jsonb_build_object('ok', false,
      'error_message', format('Line %s: %s', v_fail->>'line', v_fail->>'error_message'),
      'fixes', cmd.fixes(v_fail->>'error_code', p_fleet), 'queue', cmd.queue(p_fleet));
  when sqlstate 'ZQ555' then
    return v_fail || jsonb_build_object('ok', false,
      'fixes', cmd.fixes(v_fail->>'error_code', p_fleet), 'queue', cmd.queue(p_fleet));
  end;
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
  v_good       text;
  v_gid        uuid;
  v_path       jsonb;
  v_plan       jsonb;
  v_r          jsonb;
  v_state0     text;
  v_state1     text;
  v_purse0     bigint;
  v_spent      bigint;
  v_sailed     text;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure(c_fn) is null or to_regprocedure('cmd.advance(uuid,timestamp with time zone)') is null
     or to_regprocedure('public.fleet_unfit(uuid)') is null or to_regprocedure('public.sea_course(uuid,uuid)') is null then
    raise exception '0555 refuses: a function it cuts or reads is not in this world';
  end if;
  if exists (select 1 from public.players p where p.company_name = c_name) then
    raise exception '0555 refuses: the probe''s company name is taken';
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
    raise exception '0555 refuses: the hunk is found % times in the live body of %, not once', v_n, c_fn;
  end if;

  -- ── 2. THE PROBE (her own company; rolled back) ──
  begin
    v_p := public.new_house(c_uid, c_name, 'PRT');
    select f.id, f.port_id into v_f, v_here from public.fleets f where f.player_id = v_p;
    update public.players set ducats = 50000 where id = v_p;
    perform cmd.assume_identity(c_uid);
    select g.code, g.id into v_good, v_gid
      from public.goods g
     where public.port_offers(v_here, g.id) and (public.fleet_buy_capacity(v_f, g.id)->>'max_qty')::numeric >= 5
     order by g.code limit 1;
    select p.id, p.code, public.sea_course(v_here, p.id) into v_dest, v_dcode, v_path
      from public.ports p
     where p.kind = 'HARBOUR' and p.code in ('SET', 'CAD', 'OPO', 'FAO', 'LIS') and p.id <> v_here and public.sea_course(v_here, p.id) is not null
     order by p.code desc limit 1;
    if v_f is null or v_here is null or v_good is null or v_dest is null or (select f.status from public.fleets f where f.id = v_f) <> 'DOCKED' then
      raise exception '0555 self-assert FAIL: the probe has no docked fleet, no good to buy or no harbour to sail to (fleet %, good %, to %)', v_f, v_good, v_dcode;
    end if;
    v_plan := jsonb_build_array(jsonb_build_object('text', format('BUY %s 5', v_good)),
                                jsonb_build_object('text', 'SAIL ' || v_dcode, 'path', v_path),
                                jsonb_build_object('text', format('SELL %s ALL', v_good)));
    -- one man short on every hull: the sail's own gate (public.fleet_unfit), the play test's "Crew 7 / 8"
    update public.ships s set crew = c.crew_required - 1 from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_f;
    if public.fleet_unfit(v_f)->>'code' is distinct from 'E_CREW_SHORT' then
      raise exception '0555 self-assert FAIL: the probe''s fleet is not short of crew: %', public.fleet_unfit(v_f);
    end if;
    select ducats into v_purse0 from public.players where id = v_p;

    -- (a) THE FAULT, before the hunk (taken back by its own sub-transaction): the BUY done, the SAIL failed, the coin spent
    begin
      v_r := cmd.issue_lines(v_f, v_plan, null);
      v_spent := v_purse0 - (select ducats from public.players where id = v_p);
      if (v_r->>'ok')::boolean is not true or v_spent <= 0 or coalesce(public.fleet_cargo_qty(v_f, v_good), 0) < 5
         or not exists (select 1 from public.orders o where o.fleet_id = v_f and o.verb = 'SAIL' and o.status = 'failed' and o.error_code = 'E_CREW_SHORT') then
        raise exception '0555 self-assert FAIL: the fault is not reproduced before the hunk (spent %): %', v_spent, left(v_r::text, 500);
      end if;
      raise exception using errcode = 'ZY555', message = 'FAULT_ROLLBACK_0555';
    exception when sqlstate 'ZY555' then null;
    end;

    -- THE HUNK (in the probe; made again for good in step 3)
    execute replace(v_pre, c_old, c_new);

    -- (b) THE SAME PLAN, AFTER: refused whole with the sail's refusal; nothing of it stands
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p), coalesce(public.fleet_cargo_qty(v_f, v_good), 0),
                     (select f.version || ':' || f.status from public.fleets f where f.id = v_f),
                     (select count(*) from public.orders o where o.fleet_id = v_f), (select count(*) from public.events e where e.player_id = v_p),
                     (select count(*) from public.ledger l where l.player_id = v_p),
                     (select md5(pg.stock::text || ':' || pg.demand::text || ':' || coalesce(pg.glut::text, '')) from public.port_goods pg where pg.port_id = v_here and pg.good_id = v_gid))
      into v_state0;
    v_r := cmd.issue_lines(v_f, v_plan, null);
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p), coalesce(public.fleet_cargo_qty(v_f, v_good), 0),
                     (select f.version || ':' || f.status from public.fleets f where f.id = v_f),
                     (select count(*) from public.orders o where o.fleet_id = v_f), (select count(*) from public.events e where e.player_id = v_p),
                     (select count(*) from public.ledger l where l.player_id = v_p),
                     (select md5(pg.stock::text || ':' || pg.demand::text || ':' || coalesce(pg.glut::text, '')) from public.port_goods pg where pg.port_id = v_here and pg.good_id = v_gid))
      into v_state1;
    if (v_r->>'ok')::boolean is not false or v_r->>'error_code' is distinct from 'E_CREW_SHORT' or (v_r->>'line')::int is distinct from 2
       or v_r->>'error_message' not like 'Crew % / %' or (v_r #>> '{figures,have}')::numeric >= (v_r #>> '{figures,need}')::numeric
       or jsonb_typeof(v_r->'fixes') <> 'array' or jsonb_array_length(v_r->'fixes') < 1 or jsonb_typeof(v_r->'queue') <> 'array' then
      raise exception '0555 self-assert FAIL: a plan that bought and could not sail was not refused whole on the sail''s refusal: %', left(v_r::text, 600);
    end if;
    if v_state1 is distinct from v_state0 or v_state0 is null then
      raise exception '0555 self-assert FAIL: a refused plan left something behind: before % / after %', v_state0, v_state1;
    end if;

    -- (c) A LONE SAIL REFUSED (nothing bought before it): as before, ok and the line failed in her queue with its reason
    begin
      v_r := cmd.issue_lines(v_f, jsonb_build_array(v_plan->1), null);
      if (v_r->>'ok')::boolean is not true or v_r #>> '{orders,0,status}' is distinct from 'failed' or v_r #>> '{orders,0,error_code}' is distinct from 'E_CREW_SHORT'
         or not exists (select 1 from public.orders o where o.fleet_id = v_f and o.status = 'failed' and o.error_code = 'E_CREW_SHORT') then
        raise exception '0555 self-assert FAIL: a lone refused SAIL does not stand failed in her queue as before: %', left(v_r::text, 500);
      end if;
      raise exception using errcode = 'ZY555', message = 'LONE_ROLLBACK_0555';
    exception when sqlstate 'ZY555' then null;
    end;

    -- (d) MANNED: the same plan stands. The BUY is done and aboard and the coin spent; no line of it failed. Whether she is under way is
    -- this world's (a sail may wait on her port time, or be refused by a rule of this world: then the plan is refused whole, as (b))
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_f;
    v_r := cmd.issue_lines(v_f, v_plan, null);
    if (v_r->>'ok')::boolean is true then
      if v_r #>> '{orders,0,status}' is distinct from 'done' or exists (select 1 from jsonb_array_elements(v_r->'orders') o where o->>'status' = 'failed')
         or coalesce(public.fleet_cargo_qty(v_f, v_good), 0) < 5 or (select p.ducats from public.players p where p.id = v_p) >= v_purse0 then
        raise exception '0555 self-assert FAIL: manned, the plan did not stand: %', left(v_r::text, 600);
      end if;
      v_sailed := format('manned, the plan stands (her fleet %s, SAIL %s)', (select f.status from public.fleets f where f.id = v_f), v_r #>> '{orders,1,status}');
    else
      if coalesce(public.fleet_cargo_qty(v_f, v_good), 0) <> 0 or (select p.ducats from public.players p where p.id = v_p) <> v_purse0
         or exists (select 1 from public.orders o where o.fleet_id = v_f) then
        raise exception '0555 self-assert FAIL: manned, a refused plan left something behind: %', left(v_r::text, 600);
      end if;
      v_sailed := format('manned, this world refused the plan whole (%s at line %s), nothing bought', v_r->>'error_code', v_r->>'line');
    end if;

    v_note := format('BUY %s 5 / SAIL %s / SELL, one man short: before the hunk %s spent and the SAIL failed; after it refused whole (E_CREW_SHORT, line 2), purse, cargo, stock, orders, events, ledger and version as before the press; a lone refused SAIL stands failed as before; %s',
                     v_good, v_dcode, v_spent, v_sailed);
    raise exception using errcode = 'ZX555', message = 'PROBE_ROLLBACK_0555';
  exception when sqlstate 'ZX555' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = c_name) then
    raise exception '0555 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 3. THE HUNK FOR GOOD (the probe's was rolled back with it) ──
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  if v_def <> v_pre then
    raise exception '0555 self-assert FAIL: the probe did not give the body back';
  end if;
  execute replace(v_def, c_old, c_new);
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  if (length(v_def) - length(replace(v_def, c_new, ''))) / length(c_new) <> 1 or replace(v_def, c_new, c_old) <> v_pre then
    raise exception '0555 self-assert FAIL: % does not reverse to its pre-image', c_fn;
  end if;

  -- ── 4. SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> c_fn::regprocedure::oid) <> v_fn_before then
    raise exception '0555 self-assert FAIL: another function moved';
  end if;
  if (select coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text
        from pg_proc p where p.oid = c_fn::regprocedure::oid) <> v_meta then
    raise exception '0555 self-assert FAIL: the grants, volatility, definer, search path or owner of % moved', c_fn;
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0555 self-assert FAIL: a knob moved';
  end if;
  if not has_function_privilege('authenticated', c_fn, 'execute') or has_function_privilege('anon', c_fn, 'execute') then
    raise exception '0555 self-assert FAIL: the door''s grants are not authenticated-only';
  end if;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0555 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0555 self-assert ok: A PLAN THAT CANNOT SAIL BUYS NOTHING. One hunk once and reversing (cmd.issue_lines); no other function, grant or knob moved. Probe: %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
