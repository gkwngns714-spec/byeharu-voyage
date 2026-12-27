-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 249 - A BEST READ ASKS HER CAPTAINS ONCE  (migration 0543; docs/dev-log/2026-12-02-best-read-fast.md)
--
--   A busy company at Lisbon with a goods trader seated past level 1, the switches as prod has them (crew and levels lit, the seas lit, the boundary at 1):
--   her captains' level answers the same whether her company's progress is handed down or read; the tray's Max and the Best read take a quote's terms once a
--   call; the Best read is answered inside its clock and her Best job starts. Its own company; rolled back by proof.mjs.
--
-- @pass BR_LEVEL   public.captain_level / captain_level_mult with her company's progress handed down answer as when they read it, every track
-- @pass BR_ONCE    the tray's Max (public.fleet_buy_capacity, by public.buy_fit since 0603) and world.board_sell_memo's buys quote with terms read once a call (no bare world.quote left)
-- @pass BR_READ    her Best read at Lisbon is not cut, within 2.5 s, and the tick starts her Best job
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  v_a uuid; v_fa uuid; v_sh uuid; v_ev uuid; v_po uuid; v_r jsonb; v_bs jsonb; v_t timestamptz; v_ms numeric; v_j record; i int; v_bad text;
  v_lis uuid := (select id from public.ports where code = 'LIS');
begin
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'crew_bite', 'levels_bite', 'fleet_jobs_enabled');
  v_a := public.new_house('00000000-0543-4000-8000-0000000002c1', 'Casa Peso 249', 'PRT');
  select id into v_fa from public.fleets where player_id = v_a;
  select id into v_sh from public.ships where fleet_id = v_fa limit 1;
  update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
  for i in 1 .. 120 loop
    perform public.emit_event(v_a, 'VOYAGE_REPORT', jsonb_build_object('to', (array['SET', 'OPO', 'CAD', 'TAN', 'GIB'])[1 + i % 5], 'total_nm', 300 + i));
  end loop;
  for i in 1 .. 30 loop
    v_ev := public.emit_event(v_a, case when i % 2 = 0 then 'BOUGHT' else 'SOLD' end, '{}'::jsonb);
    perform public.credit(v_a, 'PROOF_249', 100 + i, v_ev);
  end loop;
  perform public.sign_officer(v_a, 'MOREAU', null);
  perform public.seat_captain_for(v_a, 'MOREAU', v_sh, 1);
  select po.id into v_po from public.player_officers po join public.officers o on o.id = po.officer_id and o.code = 'MOREAU' where po.player_id = v_a;
  insert into public.captain_active (player_officer_id, trait) values (v_po, 'ART_TRADER'), (v_po, 'BOOK_TRADER') on conflict do nothing;
  update public.captain_xp cx set exploration = public.level_points(10), trading = public.level_points(10), combat = public.level_points(10) where cx.player_officer_id = v_po;

  -- ── BR_LEVEL ──
  select string_agg(t.focus, ' ') into v_bad
    from (values ('trading'), ('exploration'), ('combat')) t(focus)
   where public.captain_level(v_po, t.focus) is distinct from public.captain_level(v_po, t.focus, public.player_progress(v_a))
      or public.captain_level_mult(v_po, t.focus) is distinct from public.captain_level_mult(v_po, t.focus, public.player_progress(v_a));
  if v_bad is not null then
    raise exception 'PROOF 249 FAIL: her level handed down is not her level read : %', v_bad;
  end if;
  raise notice 'PASS: BR_LEVEL - trading %, exploration %, combat %, the same handed down and read', public.captain_level(v_po, 'trading'),
    public.captain_level(v_po, 'exploration'), public.captain_level(v_po, 'combat');

  -- ── BR_ONCE ──
  -- (0603: the Max is public.buy_fit, which reads the terms once and halves; public.fleet_buy_capacity asks it and quotes nothing itself)
  if pg_get_functiondef('public.fleet_buy_capacity(uuid,uuid)'::regprocedure) ~ 'world\.quote'
     or pg_get_functiondef('public.fleet_buy_capacity(uuid,uuid)'::regprocedure) not like '%public.buy_fit(%'
     or (select count(*) from regexp_matches(pg_get_functiondef('public.buy_fit(uuid,uuid,uuid,numeric,numeric,numeric,numeric)'::regprocedure), 'world\.quote_terms\(', 'g')) <> 1
     or pg_get_functiondef('public.buy_fit(uuid,uuid,uuid,numeric,numeric,numeric,numeric)'::regprocedure) like '%world.quote(%'
     or pg_get_functiondef('world.board_sell_memo(uuid,uuid,jsonb,jsonb)'::regprocedure) like '%world.quote((select id from src)%'
     or pg_get_functiondef('public.crew_terms(uuid,timestamp with time zone)'::regprocedure) not like '%v_prog := public.player_progress(v_player)%' then
    raise exception 'PROOF 249 FAIL: a quote is still asked without its terms, or crew_terms does not read her progress once';
  end if;
  raise notice 'PASS: BR_ONCE - the Max and the buys quote with terms read once; crew_terms reads her progress once a call';

  -- ── BR_READ ──
  perform cmd.assume_identity('00000000-0543-4000-8000-0000000002c1');
  v_t := clock_timestamp();
  v_bs := world.best_sales(v_fa, v_lis);
  v_ms := round(extract(epoch from clock_timestamp() - v_t) * 1000);
  if (v_bs->>'cut')::boolean or v_ms > 2500 then
    raise exception 'PROOF 249 FAIL: her Best read is cut or slow: cut %, % ms', v_bs->>'cut', v_ms;
  end if;
  perform cmd.set_fleet_job(v_fa, 'best', '{}'::jsonb);
  update public.fleet_jobs set seen_at = now() - interval '1 day' where fleet_id = v_fa;
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
  if (select status from public.fleets where id = v_fa) <> 'SAILING' or (v_j.last->>'ok')::boolean is not true then
    raise exception 'PROOF 249 FAIL: her Best job did not start: %', to_jsonb(v_j);
  end if;
  raise notice 'PASS: BR_READ - % ms, not cut, % cards; her Best job sails: % to %', v_ms, jsonb_array_length(v_bs->'goods'), v_j.last->>'good', v_j.last->>'to';
  raise notice 'TIMING: her Best read with a trader captain % ms', v_ms;
end $p$;
