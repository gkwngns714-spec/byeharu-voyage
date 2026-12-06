-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (a repair: not one answer moves; HQ's board and every passage are read faster)
-- 0546 - THE SEAS ARE READ ONCE A PASSAGE, AND HQ ASKS HER PASSAGES ONLY FOR A CARD  (a repair; no switch, no knob, no table; not one answer moves)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-06: "i press build, i press any command and the ui doesnt change, nothing happens". Measured in her browser on prod (head 0545):
--   world.hq_board 6.25 s, world.building_yard 3.3 s, world.market 2.9 s, world.best_sales 2.6 s, world.fleets 1.9 s ... a press shows its result 5-9 s later.
-- MEASURED ON PROD (read only, 2026-12-06; docs/dev-log/2026-12-06-reads-fast.md; scripts/ops/harness/reads-fast/):
--   pg_stat_statements since 2026-11-01: world.hq_board 596 calls, mean 2,032 ms, max 7,724 ms, 174,653 buffers a call (the most of any read);
--   world.best_sales 387 calls, mean 2,430 ms. Gate green (beat 182 ms).
--   ONE HQ read of her company, profiled (pg_stat_xact_user_functions, her identity set for the read alone): 3,846 ms, NO card drawn. Of it:
--     voyage.reach_passage   2 calls 3,620 ms (998 ms self): once inside world.best_sales (world.board_origin), and ONCE MORE by public.hq_board_for
--                            itself (`v_pass`: the stops of each card's passage) - asked although no card was drawn.
--     public.sea_closed      4 calls 1,784 ms: TWICE a passage. voyage.reach_passage searches twice when her stores' reach leaves a harbour unreached
--                            (0231/0536: within her cap, then within her navigation), and each pass asked the seas shut to her again: 64 seas x
--                            public.sea_judge (256 calls 1,412 ms) x public.sea_refusal (772 calls 917 ms self) - the same company, fleet and snapshot.
--     public.title_level     12 calls 1,018 ms (public.player_progress ~85 ms a call): each pass read her title and her fleet's wave (public.fleet_wave)
--                            into v_title / v_wave, which nothing has read since 0510 (public.sea_closed reads its own), and public.sea_closed read both
--                            again (itself and public.seas_kept).
-- WHAT (by hunks sliced from the live bodies; each once, each reverses):
--   voyage.reach_passage (2)  the seas shut to her (public.sea_closed) and her way home (public.sea_beyond) are read ONCE a call, at the first pass; the
--                             second pass uses the same two answers (the same arguments, the same snapshot: a STABLE function sees one). Her title and
--                             her fleet's wave are no longer read into variables nothing reads.
--   public.hq_board_for (2)   her passages (world.board_passages -> voyage.reach_passage) are asked at a fleet's FIRST CARD, not before the cards are
--                             known: a fleet with no card drawn asks none. The cards, their stops and every other figure are as before.
-- NOT CHANGED: any answer (asserted below on a rolled-back probe: two companies at Lisbon, the switches as prod has them, world.hq_board's whole answer
--   but its `ms`, and voyage.reach_passage's rows for six caps from two harbours, the cap shutting harbours or not, the same text before and after);
--   any knob, grant or other function; the clocks of world.best_sales (2.5 s) and of the board (hq_board_budget_ms).
--   One thing only can differ: a fleet with no card no longer asks world.board_passages, so an error there (none is known) no longer fails the board.
-- EXPECTED ON PROD (projected from the profile; not measured until deployed): her HQ read (no card) 3.8 s -> about 1.3-1.6 s (one passage, one sea
--   read: voyage.reach_passage 1 call, public.sea_closed 1, public.title_level 2); a Best read ~0.7 s less where her cap shuts a harbour; every other
--   reader of voyage.reach_passage (world.actions, the jobs' tick, world.good_board, world.route_legs) the same per passage.
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none. Tick: less (the jobs' tick asks passages).
-- LOCKS: CREATE OR REPLACE x2 by hunks. TIME: a few seconds (the probe). BUDGET: statement_timeout 120 s, lock_timeout 5 s; fails above 90 s.
-- ROLLBACK (forward): the four hunks reversed (OLD texts below).
-- SELF-ASSERT: each hunk once and reversing; no other function or knob moved; grants, volatility, definer, search path and owner kept; THE PROBE
--   (rolled back): every answer above the same before and after, and the read's times.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['voyage.reach_passage(uuid,uuid,uuid,numeric)', 'public.hq_board_for(uuid)']::text[];
  c_budget_old constant text := $b$c_budget  constant interval := interval '2.5 seconds';$b$;
  c_budget_new constant text := $b$c_budget  constant interval := interval '1 hour';$b$;
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  x           record;
  v_def       text;
  v_pre       text;
  v_n         int;
  v_fn_before text;
  v_meta      text;
  v_cfg_before text;
  v_lived     boolean := false;
  v_note      text := '';
  v_before    text;
  v_after     text;
  v_ms        numeric[] := '{}';
  v_t         timestamptz;
  v_a   uuid;
  v_b   uuid;
  v_fa  uuid;
  v_fb  uuid;
  v_ka  int;
  v_kb  int;
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_far uuid := (select p.id from public.ports p where p.kind = 'HARBOUR' and p.code <> 'LIS' order by p.code limit 1);
begin
  perform set_config('statement_timeout', '120s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_hunked) u(q) where to_regprocedure(u.q) is null) or to_regprocedure('world.best_sales(uuid,uuid)') is null
     or to_regprocedure('public.sea_closed(uuid,uuid)') is null or v_lis is null or v_far is null then
    raise exception '0546 refuses: a function it cuts or reads is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;

  -- ── 2. THE HUNKS (each OLD text once in the live body; each reverses) ──
  create temp table hunks_0546 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0546 values
  ('voyage.reach_passage(uuid,uuid,uuid,numeric)', 1,
$h$  if public.seas_judged() then   -- 0541: the switch or the boundary
    v_title := public.title_level(p_player);
    v_wave  := public.fleet_wave(p_fleet);
    v_closed := public.sea_closed(p_player, p_fleet);$h$,
$h$  if public.seas_judged() then   -- 0541: the switch or the boundary
    -- 0546: THE SEAS SHUT TO HER AND HER WAY HOME, READ ONCE A CALL: the second pass (within her navigation) asks the same company, fleet and snapshot,
    -- so it takes the first pass's two answers. Her title and her fleet's wave are not read here: nothing below asks them (public.sea_closed reads its own).
    if v_beyond is null then
    v_closed := public.sea_closed(p_player, p_fleet);$h$),
  ('voyage.reach_passage(uuid,uuid,uuid,numeric)', 2,
$h$    v_beyond := public.sea_beyond(p_player, p_fleet, v_closed);   -- 0513
$h$,
$h$    v_beyond := public.sea_beyond(p_player, p_fleet, v_closed);   -- 0513
    end if;   -- 0546: public.sea_beyond is never null: read once
$h$),
  ('public.hq_board_for(uuid)', 1,
$h$    -- her passages from where she lies (the stops of each sale's passage), with her stores' reach, as best_sales' board_origin asks them
    v_pass := world.board_passages(p_player, f.id, f.port_id, (select sr.cap_nm from public.supply_reach(f.id) sr));
    select coalesce(jsonb_object_agg(p.code, coalesce(e->'stops', '[]'::jsonb)), '{}'::jsonb) into v_stops
      from jsonb_array_elements(v_pass) e join public.ports p on p.id = (e->>'port_id')::uuid;
    for s in$h$,
$h$    v_stops := null;   -- 0546: her passages are asked at her first card, below; a fleet with no card drawn asks none
    for s in$h$),
  ('public.hq_board_for(uuid)', 2,
$h$    loop
      v_dear := greatest(v_dear, coalesce((s.e->>'cost')::numeric, 0));$h$,
$h$    loop
      if v_stops is null then   -- 0546: at her first card
        -- her passages from where she lies (the stops of each sale's passage), with her stores' reach, as best_sales' board_origin asks them
        v_pass := world.board_passages(p_player, f.id, f.port_id, (select sr.cap_nm from public.supply_reach(f.id) sr));
        select coalesce(jsonb_object_agg(p.code, coalesce(e->'stops', '[]'::jsonb)), '{}'::jsonb) into v_stops
          from jsonb_array_elements(v_pass) e join public.ports p on p.id = (e->>'port_id')::uuid;
      end if;
      v_dear := greatest(v_dear, coalesce((s.e->>'cost')::numeric, 0));$h$);

  -- ── 3. THE PROBE (rolled back): two companies at Lisbon, the switches as prod has them; every answer before and after the hunks ──
  begin
    update public.world_config set value = 'true'::jsonb
     where key in ('sea_conditions_bite', 'sea_courses_enabled', 'hq_board_enabled', 'fleet_jobs_enabled', 'levels_bite');   -- as prod has them
    update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
    update public.world_config set value = '3600000'::jsonb where key = 'hq_board_budget_ms';   -- no board clock: both reads whole
    -- world.best_sales with its 2.5 s budget off for the probe (rolled back with it): no read compared here can be cut by a clock
    v_def := replace(pg_get_functiondef('world.best_sales(uuid,uuid)'::regprocedure), E'\r', '');
    if (length(v_def) - length(replace(v_def, c_budget_old, ''))) / length(c_budget_old) <> 1 then
      raise exception '0546 refuses: world.best_sales'' budget line is not found once';
    end if;
    execute replace(v_def, c_budget_old, c_budget_new);

    v_a := public.new_house('00000000-0546-4000-8000-0000000000a1', 'Casa Leitura 0546', 'PRT');
    v_b := public.new_house('00000000-0546-4000-8000-0000000000b1', 'Casa Vazia 0546', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    select f.id into v_fb from public.fleets f where f.player_id = v_b;
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id in (v_fa, v_fb);
    update public.players p set ducats = 0 where p.id = v_b;   -- an empty purse: no card is drawn for her

    create temp table ans_0546 (k text primary key, before text, after text) on commit drop;
    for v_n in 0 .. 1 loop
      -- ANSWERS: her HQ board (but its `ms`) for each company, and voyage.reach_passage for six caps from two harbours (120 nm shuts harbours: two passes)
      perform cmd.assume_identity('00000000-0546-4000-8000-0000000000a1');
      perform world.hq_board();   -- warm
      v_t := clock_timestamp();
      v_before := (world.hq_board() - 'ms')::text;
      v_ms := v_ms || round(extract(epoch from clock_timestamp() - v_t) * 1000);
      insert into ans_0546 (k, before) values ('hq_a', v_before) on conflict (k) do update set after = excluded.before;
      perform cmd.assume_identity('00000000-0546-4000-8000-0000000000b1');
      v_t := clock_timestamp();
      v_before := (world.hq_board() - 'ms')::text;
      v_ms := v_ms || round(extract(epoch from clock_timestamp() - v_t) * 1000);
      insert into ans_0546 (k, before) values ('hq_b', v_before) on conflict (k) do update set after = excluded.before;
      v_t := clock_timestamp();
      for x in select g.port, c.cap from (values (v_lis), (v_far)) g(port)
                cross join (values (null::numeric), (120), (250), (500), (1000), ((select sr.cap_nm from public.supply_reach(v_fa) sr))) c(cap) loop
        v_before := (select string_agg(concat_ws('|', r.code, r.nm, r.direct_nm, r.stops::text, r.max_leg_nm, r.shut_leg_nm), ',' order by r.code)
                       from voyage.reach_passage(v_a, v_fa, x.port, x.cap) r);
        insert into ans_0546 (k, before) values (format('reach:%s:%s', x.port, coalesce(x.cap::text, '-')), coalesce(v_before, '<none>'))
          on conflict (k) do update set after = excluded.before;
      end loop;
      v_ms := v_ms || round(extract(epoch from clock_timestamp() - v_t) * 1000);
      exit when v_n = 1;

      -- THE HUNKS (in the probe; made again for good in step 4)
      for v_h in select h.fn from hunks_0546 h group by h.fn order by h.fn loop
        v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
        for x in select * from hunks_0546 h where h.fn = v_h.fn order by h.ord loop
          if (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old) <> 1 then
            raise exception '0546 refuses: hunk % of % is not in its live body once', x.ord, x.fn;
          end if;
          v_def := replace(v_def, x.old, x.new);
        end loop;
        execute v_def;
      end loop;
    end loop;
    if exists (select 1 from ans_0546 a where a.after is distinct from a.before or a.before is null)
       or (select count(*) from ans_0546) <> 14 then
      select string_agg(a.k || ': ' || left(coalesce(a.before, '-'), 160) || ' / ' || left(coalesce(a.after, '-'), 160), '; ') into v_note
        from ans_0546 a where a.after is distinct from a.before or a.before is null;
      raise exception '0546 self-assert FAIL: an answer moved: %', coalesce(v_note, (select count(*) from ans_0546)::text || ' answers, not 14');
    end if;
    select count(*) into v_ka from jsonb_array_elements((select a.before from ans_0546 a where a.k = 'hq_a')::jsonb->'moves') m where m->>'kind' = 'trade';
    select count(*) into v_kb from jsonb_array_elements((select a.before from ans_0546 a where a.k = 'hq_b')::jsonb->'moves') m where m->>'kind' = 'trade';
    v_note := format('14 answers the same (HQ boards with %s and %s trade cards; 12 passages, 120 nm shutting harbours); HQ %s -> %s ms and %s -> %s ms, the passages %s -> %s ms',
                     v_ka, v_kb, v_ms[1], v_ms[4], v_ms[2], v_ms[5], v_ms[3], v_ms[6]);
    raise exception using errcode = 'ZX546', message = 'PROBE_ROLLBACK_0546';
  exception when sqlstate 'ZX546' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Leitura 0546', 'Casa Vazia 0546')) then
    raise exception '0546 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 4. THE HUNKS FOR GOOD (the probe's were rolled back with it) ──
  for v_h in select h.fn from hunks_0546 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0546 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0546 refuses: hunk % of % is found % times in the live body, not once', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0546 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0546 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0546 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── 5. SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_fn_before then
    raise exception '0546 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0546 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0546 self-assert FAIL: a knob moved';
  end if;
  if (select count(*) from regexp_matches(pg_get_functiondef('voyage.reach_passage(uuid,uuid,uuid,numeric)'::regprocedure), 'public\.(title_level|fleet_wave)\(', 'g')) <> 0
     or (select count(*) from regexp_matches(pg_get_functiondef('voyage.reach_passage(uuid,uuid,uuid,numeric)'::regprocedure), 'public\.sea_closed\(', 'g')) <> 1 then
    raise exception '0546 self-assert FAIL: voyage.reach_passage still reads her title or wave, or does not read the seas once';
  end if;

  if clock_timestamp() - v_t0 > interval '90 seconds' then
    raise exception '0546 self-assert FAIL: the file took % (budget 90 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0546 self-assert ok: THE SEAS ARE READ ONCE A PASSAGE, AND HQ ASKS HER PASSAGES ONLY FOR A CARD. Each hunk once and reversing; no other function or knob moved. Probe: %. % ms.', v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
