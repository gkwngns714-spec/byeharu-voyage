-- ═════════════════════════════════════════════════════════════════════
-- news: none (a removal: nothing a player sees moves; no client has asked the board since #984)
-- 0575 - THE HQ BOARD IS GONE  (owner row 411, 2026-12-08: "Best move is REMOVED"; remaster row 413, R2; owner order 2026-12-14)
--   world.hq_board() (0480) and everything only it called are dropped; its eight knobs (hq_board_*) are deleted. #984 (My route) put
--   Best move out of the client, 0572 gave HQ's hero its rate alone (world.company_rate), and nothing live asks the board.
-- ═════════════════════════════════════════════════════════════════════
-- MEASURED (read only, prod head 0572, 2026-12-14; every function asked about is STABLE):
--   CALLERS of world.hq_board(): no function body but its own registry row (public.client_rpc_entry_points) and a comment of world.company_rate;
--     no cron job; the client's catalog entry worldHqBoard has no caller (src/features/city/board/useBoard.ts reads world.company_rate).
--   CALLERS of public.hq_board_for(uuid): world.hq_board() alone.
--   CALLED ONLY BY public.hq_board_for (no other function body names them, prod pg_proc.prosrc): public.courier_moves(uuid,bigint),
--     public.nation_race_marks(uuid,jsonb), public.ship_role_moves(uuid), public.ship_role_yard(uuid), public.ship_roles_build_below().
--   (public.captain_places_full(uuid) is NOT dropped: cmd.hire_officer, the Inn's door, asks it. It was found by scanning every schema, not
--   public and world alone.)
--   KEPT, because something live still reads them: public.cards_fit (public.fleet_job_plan, public.sea_actions_for), public.hq_course_risk
--     (world.course_risk, the Send body's danger), world.best_sales (the Assign desk), public.sale_lines, public.ship_role_next / _pick /
--     _slots / _best_ship / _gain (world.ship_roles), public.nation_race_leaders, public.company_rate_for.
--   KNOBS hq_board_enabled, _fleets, _budget_ms, _runs, _request_floor_s (read by courier_moves), _idle_coin, _build_below (read by
--     ship_roles_build_below), _danger_warn: read by no function left.
-- WHAT: DROP FUNCTION x7 (no CASCADE: a dependent object would refuse it); DELETE x8 world_config rows; public.client_rpc_entry_points two
--   hunks (the hq_board row with its comment, and the word "world.hq_board's moves" in 0572's comment), each once in the live body.
-- budget: no table, no cron job, no autovacuum or fillfactor setting.
-- retention: none (no table).
-- LOCKS: DROP FUNCTION and CREATE OR REPLACE take brief catalog locks; 8 world_config rows deleted (lock_timeout 5 s). No data table is touched.
-- ALTERS LIVE PLAY: no (no client asks the board). A +1 / +30 after-check: the drift, arrivals and sail doors run, no error in the logs.
-- ROLLBACK: forward only: the bodies are in 0480..0559 (and their hunks); nothing needs them.
-- SELF-ASSERT: the seven are gone and no other function body (comments cut) names them; the entry-point registry lists no hq_board and is
--   otherwise what it was (hunks reversing to the pre-image); no other function moved (bodies and grants), no world_config row moved but
--   the eight; no client write grant appeared.
-- VERSION: 0575 (prod head 0572; 0573 is #987 and 0574 is #991 (quest steps), deployed first: renumber to prod head + 1 at deploy).
-- ═════════════════════════════════════════════════════════════════════

do $m$
declare
  c_drop  constant text[] := array['world.hq_board()', 'public.hq_board_for(uuid)', 'public.courier_moves(uuid,bigint)',
                                   'public.nation_race_marks(uuid,jsonb)', 'public.ship_role_moves(uuid)', 'public.ship_role_yard(uuid)',
                                   'public.ship_roles_build_below()'];
  c_kept  constant text[] := array['public.cards_fit(uuid,uuid,uuid,jsonb,integer,boolean)', 'public.hq_course_risk(text[])',
                                   'world.course_risk(text[])', 'world.company_rate()', 'public.fleet_job_plan(uuid)', 'public.sea_actions_for(uuid,uuid)',
                                   'world.ship_roles()', 'public.company_rate_for(uuid)', 'public.client_rpc_entry_points()', 'public.captain_places_full(uuid)',
                                   'cmd.hire_officer(text,uuid)'];
  c_keys  constant text[] := array['hq_board_enabled', 'hq_board_fleets', 'hq_board_budget_ms', 'hq_board_runs', 'hq_board_request_floor_s',
                                   'hq_board_idle_coin', 'hq_board_build_below', 'hq_board_danger_warn'];
  c_old1  constant text := E'      -- 0480: the HQ board (dark: {"on": false})\n      (''world'',       ''hq_board'',              ''''),\n';
  c_old2  constant text := E'HQ''s hero reads it, not world.hq_board''s moves (Best move is gone)';
  c_new2  constant text := E'HQ''s hero reads it (Best move is gone)';
  f             text;
  v_pre         text;
  v_def         text;
  v_fn_before   text;
  v_cfg_before  text;
  v_pat         text := '\m(hq_board_for|courier_moves|nation_race_marks|ship_role_moves|ship_role_yard|ship_roles_build_below)\M|world\.hq_board\M';
  v_bad         text;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- 0. GUARD: applied once; the world is the one this was written against
  if exists (select 1 from unnest(c_drop) d where to_regprocedure(d) is null)
     or exists (select 1 from unnest(c_kept) k where to_regprocedure(k) is null)
     or (select count(*) from public.world_config where key = any(c_keys)) <> 8 then
    raise exception '0575 refuses: the board, a function it must leave, or its eight knobs are not as measured (applied once already?)';
  end if;

  -- 1. THE PRE-IMAGES
  v_pre := replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '');
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select d::regprocedure::oid from unnest(c_drop) d))
     and p.oid <> 'public.client_rpc_entry_points()'::regprocedure;
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c where c.key <> all(c_keys);

  -- 2. THE REGISTRY: two hunks, each once
  if (length(v_pre) - length(replace(v_pre, c_old1, ''))) / length(c_old1) <> 1
     or (length(v_pre) - length(replace(v_pre, c_old2, ''))) / length(c_old2) <> 1 then
    raise exception '0575 self-assert FAIL: a hunk of public.client_rpc_entry_points does not occur once: the deployed body is not what this file was written against';
  end if;
  v_def := replace(replace(v_pre, c_old1, ''), c_old2, c_new2);
  execute v_def;

  -- 3. THE DROP
  foreach f in array c_drop loop
    execute 'drop function ' || f;
  end loop;
  delete from public.world_config where key = any(c_keys);

  -- 4. SELF-ASSERT
  if exists (select 1 from unnest(c_drop) d where to_regprocedure(d) is not null) then
    raise exception '0575 self-assert FAIL: a dropped function is still there';
  end if;
  select string_agg(p.oid::regprocedure::text, ', ') into v_bad
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname not in ('pg_catalog', 'information_schema', 'extensions', 'pg_toast') and p.prokind in ('f', 'p')
     and regexp_replace(p.prosrc, '--[^\n]*', '', 'g') ~ v_pat;
  if v_bad is not null then
    raise exception '0575 self-assert FAIL: a function body still names the board or a builder: %', v_bad;
  end if;
  if exists (select 1 from public.client_rpc_entry_points() e where e.function_name = 'hq_board') then
    raise exception '0575 self-assert FAIL: the registry still lists hq_board';
  end if;
  v_def := replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '');
  if (length(v_def) - length(replace(v_def, c_new2, ''))) / length(c_new2) <> 1 then
    raise exception '0575 self-assert FAIL: hunk 2 is not in the new registry once';
  end if;
  v_def := replace(v_def, c_new2, c_old2);
  -- reverse hunk 1: it stood between the goods mastery row and the away report row
  if (select count(*) from regexp_matches(v_def, E'\\(''world'',\\s+''goods_mastery'',\\s*''''\\),\n', 'g')) <> 1 then
    raise exception '0575 self-assert FAIL: the registry has no single goods_mastery row to put hunk 1 back after';
  end if;
  v_def := regexp_replace(v_def, E'(\\(''world'',\\s+''goods_mastery'',\\s*''''\\),\n)', E'\\1' || replace(c_old1, '\', '\\'));
  if v_def <> v_pre then
    raise exception '0575 self-assert FAIL: public.client_rpc_entry_points does not reverse to its pre-image';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> 'public.client_rpc_entry_points()'::regprocedure) <> v_fn_before then
    raise exception '0575 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before
     or exists (select 1 from public.world_config c where c.key like 'hq\_board%') then
    raise exception '0575 self-assert FAIL: a world_config row other than the eight moved, or one of the eight is left';
  end if;
  if (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0575 self-assert FAIL: a client write grant appeared';
  end if;
  raise notice '0575 self-assert ok: the HQ board and its six builders are gone, its eight knobs deleted, nothing else moved';
end
$m$;
