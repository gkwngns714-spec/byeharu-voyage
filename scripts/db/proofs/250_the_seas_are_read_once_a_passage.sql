-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 250 - THE SEAS ARE READ ONCE A PASSAGE, AND HQ ASKS HER PASSAGES ONLY FOR A CARD  (migration 0546; docs/dev-log/2026-12-06-reads-fast.md)
--
--   Two companies at Lisbon, the switches as prod has them (the seas lit, the boundary at 1, HQ's board lit). The 0545 bodies are made again here as
--   pg_temp copies (0546's hunks reversed, text for text) and asked beside the live ones: the same answers; and the live ones ask less (the calls
--   counted by pg_stat_xact_user_functions, this transaction alone). Its own companies; rolled back by proof.mjs.
--
-- @pass RF_SAME    voyage.reach_passage answers as 0545's body did, for six caps from two harbours (120 nm shuts harbours: two passes)
-- @pass RF_ONCE    a two-pass passage asks public.sea_closed once (0545: twice) and public.title_level only through it
-- @pass RF_HQ      HQ's board answers as 0545's did, with cards and without; with no card drawn it asks one passage (0545: two)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  v_a uuid; v_b uuid; v_fa uuid; v_fb uuid; v_def text; x record; v_old text; v_new text; v_bad text := ''; v_n0 bigint; v_n1 bigint; v_t0 bigint; v_t1 bigint;
  v_ka int; v_kb int;
  v_lis uuid := (select id from public.ports where code = 'LIS' and kind = 'HARBOUR');
  v_far uuid := (select p.id from public.ports p where p.kind = 'HARBOUR' and p.code <> 'LIS' order by p.code limit 1);
begin
  perform set_config('track_functions', 'all', true);
  update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'hq_board_enabled', 'fleet_jobs_enabled', 'levels_bite');
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  update public.world_config set value = '3600000'::jsonb where key = 'hq_board_budget_ms';
  v_a := public.new_house('00000000-0546-4000-8000-0000000002a1', 'Casa Leitura 250', 'PRT');
  v_b := public.new_house('00000000-0546-4000-8000-0000000002b1', 'Casa Vazia 250', 'PRT');
  select id into v_fa from public.fleets where player_id = v_a;
  select id into v_fb from public.fleets where player_id = v_b;
  update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id in (v_fa, v_fb);
  update public.players set ducats = 0 where id = v_b;

  -- 0545's two bodies, as pg_temp copies: 0546's hunks reversed (the OLD texts of the migration, word for word)
  v_def := replace(pg_get_functiondef('voyage.reach_passage(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '');
  for x in select * from (values
    (1, $h$  if public.seas_judged() then   -- 0541: the switch or the boundary
    v_title := public.title_level(p_player);
    v_wave  := public.fleet_wave(p_fleet);
    v_closed := public.sea_closed(p_player, p_fleet);$h$,
$h$  if public.seas_judged() then   -- 0541: the switch or the boundary
    -- 0546: THE SEAS SHUT TO HER AND HER WAY HOME, READ ONCE A CALL: the second pass (within her navigation) asks the same company, fleet and snapshot,
    -- so it takes the first pass's two answers. Her title and her fleet's wave are not read here: nothing below asks them (public.sea_closed reads its own).
    if v_beyond is null then
    v_closed := public.sea_closed(p_player, p_fleet);$h$),
    (2, $h$    v_beyond := public.sea_beyond(p_player, p_fleet, v_closed);   -- 0513
$h$, $h$    v_beyond := public.sea_beyond(p_player, p_fleet, v_closed);   -- 0513
    end if;   -- 0546: public.sea_beyond is never null: read once
$h$)) h(ord, old, new) loop
    if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
      raise exception 'PROOF 250 FAIL: 0546''s hunk % of voyage.reach_passage is not in the live body once', x.ord;
    end if;
    v_def := replace(v_def, x.new, x.old);
  end loop;
  execute replace(v_def, 'FUNCTION voyage.reach_passage(', 'FUNCTION pg_temp.reach_0545(');
  v_def := replace(pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure), E'\r', '');
  for x in select * from (values
    (1, $h$    -- her passages from where she lies (the stops of each sale's passage), with her stores' reach, as best_sales' board_origin asks them
    v_pass := world.board_passages(p_player, f.id, f.port_id, (select sr.cap_nm from public.supply_reach(f.id) sr));
    select coalesce(jsonb_object_agg(p.code, coalesce(e->'stops', '[]'::jsonb)), '{}'::jsonb) into v_stops
      from jsonb_array_elements(v_pass) e join public.ports p on p.id = (e->>'port_id')::uuid;
    for s in$h$,
$h$    v_stops := null;   -- 0546: her passages are asked at her first card, below; a fleet with no card drawn asks none
    for s in$h$),
    (2, $h$    loop
      v_dear := greatest(v_dear, coalesce((s.e->>'cost')::numeric, 0));$h$,
$h$    loop
      if v_stops is null then   -- 0546: at her first card
        -- her passages from where she lies (the stops of each sale's passage), with her stores' reach, as best_sales' board_origin asks them
        v_pass := world.board_passages(p_player, f.id, f.port_id, (select sr.cap_nm from public.supply_reach(f.id) sr));
        select coalesce(jsonb_object_agg(p.code, coalesce(e->'stops', '[]'::jsonb)), '{}'::jsonb) into v_stops
          from jsonb_array_elements(v_pass) e join public.ports p on p.id = (e->>'port_id')::uuid;
      end if;
      v_dear := greatest(v_dear, coalesce((s.e->>'cost')::numeric, 0));$h$)) h(ord, old, new) loop
    if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
      raise exception 'PROOF 250 FAIL: 0546''s hunk % of public.hq_board_for is not in the live body once', x.ord;
    end if;
    v_def := replace(v_def, x.new, x.old);
  end loop;
  execute replace(v_def, 'FUNCTION public.hq_board_for(', 'FUNCTION pg_temp.hq_0545(');

  -- ── RF_SAME ──
  for x in select g.port, c.cap from (values (v_lis), (v_far)) g(port)
            cross join (values (null::numeric), (120), (250), (500), (1000), ((select sr.cap_nm from public.supply_reach(v_fa) sr))) c(cap) loop
    v_old := (select string_agg(concat_ws('|', r.code, r.nm, r.direct_nm, r.stops::text, r.max_leg_nm, r.shut_leg_nm), ',' order by r.code) from pg_temp.reach_0545(v_a, v_fa, x.port, x.cap) r);
    v_new := (select string_agg(concat_ws('|', r.code, r.nm, r.direct_nm, r.stops::text, r.max_leg_nm, r.shut_leg_nm), ',' order by r.code) from voyage.reach_passage(v_a, v_fa, x.port, x.cap) r);
    if v_new is distinct from v_old or v_new is null then
      v_bad := v_bad || format(' %s/%s', x.port, x.cap);
    end if;
  end loop;
  if v_bad <> '' then
    raise exception 'PROOF 250 FAIL: a passage moved:%', v_bad;
  end if;
  raise notice 'PASS: RF_SAME - 12 passages the same as 0545''s, % of them shut by 120 nm', (select count(*) from voyage.reach_passage(v_a, v_fa, v_lis, 120) r where r.nm is null and r.shut_leg_nm is not null);

  -- ── RF_ONCE ──
  select coalesce(sum(calls) filter (where funcname = 'sea_closed'), 0), coalesce(sum(calls) filter (where funcname = 'title_level'), 0) into v_n0, v_t0 from pg_stat_xact_user_functions;
  perform count(*) from pg_temp.reach_0545(v_a, v_fa, v_lis, 120);
  select coalesce(sum(calls) filter (where funcname = 'sea_closed'), 0) - v_n0, coalesce(sum(calls) filter (where funcname = 'title_level'), 0) - v_t0 into v_n0, v_t0 from pg_stat_xact_user_functions;
  select coalesce(sum(calls) filter (where funcname = 'sea_closed'), 0), coalesce(sum(calls) filter (where funcname = 'title_level'), 0) into v_n1, v_t1 from pg_stat_xact_user_functions;
  perform count(*) from voyage.reach_passage(v_a, v_fa, v_lis, 120);
  select coalesce(sum(calls) filter (where funcname = 'sea_closed'), 0) - v_n1, coalesce(sum(calls) filter (where funcname = 'title_level'), 0) - v_t1 into v_n1, v_t1 from pg_stat_xact_user_functions;
  if v_n0 <> 2 or v_n1 <> 1 or v_t1 >= v_t0 then
    raise exception 'PROOF 250 FAIL: a two-pass passage asked public.sea_closed % times (0545: %), public.title_level % (0545: %)', v_n1, v_n0, v_t1, v_t0;
  end if;
  raise notice 'PASS: RF_ONCE - a two-pass passage: public.sea_closed % -> %, public.title_level % -> %', v_n0, v_n1, v_t0, v_t1;

  -- ── RF_HQ ──
  perform cmd.assume_identity('00000000-0546-4000-8000-0000000002a1');
  v_old := (pg_temp.hq_0545(v_a) - 'ms')::text;
  v_new := (public.hq_board_for(v_a) - 'ms')::text;
  select count(*) into v_ka from jsonb_array_elements(v_new::jsonb->'moves') m where m->>'kind' = 'trade';
  if v_new is distinct from v_old or v_ka < 1 then
    raise exception 'PROOF 250 FAIL: her board with cards moved, or drew none (% cards): % / %', v_ka, left(v_old, 300), left(v_new, 300);
  end if;
  perform cmd.assume_identity('00000000-0546-4000-8000-0000000002b1');
  select coalesce(sum(calls) filter (where funcname = 'reach_passage'), 0) into v_n0 from pg_stat_xact_user_functions;
  v_old := (pg_temp.hq_0545(v_b) - 'ms')::text;
  select coalesce(sum(calls) filter (where funcname = 'reach_passage'), 0) - v_n0 into v_n0 from pg_stat_xact_user_functions;
  select coalesce(sum(calls) filter (where funcname = 'reach_passage'), 0) into v_n1 from pg_stat_xact_user_functions;
  v_new := (public.hq_board_for(v_b) - 'ms')::text;
  select coalesce(sum(calls) filter (where funcname = 'reach_passage'), 0) - v_n1 into v_n1 from pg_stat_xact_user_functions;
  select count(*) into v_kb from jsonb_array_elements(v_new::jsonb->'moves') m where m->>'kind' = 'trade';
  if v_new is distinct from v_old or v_kb <> 0 or v_n0 <> 2 or v_n1 <> 1 then
    raise exception 'PROOF 250 FAIL: her board with no card moved, drew one (%), or asked % passages (0545: %): % / %', v_kb, v_n1, v_n0, left(v_old, 300), left(v_new, 300);
  end if;
  raise notice 'PASS: RF_HQ - her board the same with % cards and with none; with none it asks % passage (0545: %)', v_ka, v_n1, v_n0;
end $p$;
