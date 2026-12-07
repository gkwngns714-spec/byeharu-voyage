-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 262 - HQ IS READ WITH LESS WORK  (migration 0559; docs/dev-log/2026-12-07-hq-fast.md)
--
--   A company where a new house founds (Lisbon), manned, with a planted history of every kind public.player_progress reads; the switches as prod
--   has them; the board's clock and world.best_sales' clock off. The calls are counted with pg_stat_xact_user_functions (this transaction alone).
--   Its own company; rolled back by proof.mjs.
--
-- @pass HF_LINES     one HQ read draws its trade cards and asks public.sale_lines once a card (twice before 0559), each card with its lines
-- @pass HF_RULE      public.sea_judge asks the rule (public.sea_refusal) once a sea, shut or open, with floors and without; with no floor its answer is the rule's own, to the letter
-- @pass HF_PROGRESS  public.player_progress says the planted figures (turnover, given, a mayor's day, the ports, the miles) and what five separate reads of her rows say
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_uid constant uuid := '00000000-0559-4000-8000-0000000002a1';
  v_a uuid; v_fa uuid; v_ev uuid; v_def text; v_b jsonb; v_kc int; v_c0 bigint; v_c1 bigint; v_j0 bigint; v_j1 bigint; v_n int; v_shut int; v_p jsonb;
  v_turn numeric; v_given numeric; v_ports int; v_nm numeric; v_md int;
  fn_calls constant text := $q$select coalesce(sum(f.calls), 0) from pg_stat_xact_user_functions f where f.schemaname = 'public' and f.funcname = $1$q$;
begin
  perform set_config('track_functions', 'all', true);
  update public.world_config set value = 'true'::jsonb
   where key in ('sea_conditions_bite', 'sea_courses_enabled', 'hq_board_enabled', 'fleet_jobs_enabled', 'levels_bite', 'jobs_wait_enabled');
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  update public.world_config set value = '3600000'::jsonb where key = 'hq_board_budget_ms';
  v_def := replace(pg_get_functiondef('world.best_sales(uuid,uuid)'::regprocedure), E'\r', '');
  execute replace(v_def, $b$c_budget  constant interval := interval '2.5 seconds';$b$, $b$c_budget  constant interval := interval '1 hour';$b$);
  v_a := public.new_house(c_uid, 'Casa Menos 262', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
  update public.players p set ducats = 50000 where p.id = v_a;
  for i in 1 .. 60 loop
    perform public.emit_event(v_a, 'VOYAGE_REPORT', jsonb_build_object('to', (array['SET', 'OPO', 'CAD', 'TAN', 'GIB'])[1 + i % 5], 'total_nm', 300 + i));
  end loop;
  perform public.emit_event(v_a, 'VOYAGE_REPORT', jsonb_build_object('to', 'FAO'));
  perform public.emit_event(v_a, 'VOYAGE_REPORT', jsonb_build_object('total_nm', 77.5));
  for i in 1 .. 30 loop
    v_ev := public.emit_event(v_a, (array['BOUGHT', 'SOLD', 'INVESTED', 'DONATED', 'HIRED'])[1 + i % 5], '{}'::jsonb);
    perform public.credit(v_a, 'PROBE_262', 100 + i, v_ev);
  end loop;
  perform public.emit_event(v_a, 'MAYOR_DAY', '{}'::jsonb);
  perform cmd.assume_identity(c_uid);
  perform world.fleets();

  -- HF_LINES
  execute fn_calls into v_c0 using 'sale_lines';
  v_b := public.hq_board_for(v_a);
  execute fn_calls into v_c1 using 'sale_lines';
  select count(*) into v_kc from jsonb_array_elements(v_b->'moves') m where m->>'kind' = 'trade';
  if v_kc < 1 or v_c1 - v_c0 <> v_kc
     or exists (select 1 from jsonb_array_elements(v_b->'moves') m where m->>'kind' = 'trade' and jsonb_typeof(m #> '{act,args,lines}') is distinct from 'array') then
    raise exception 'HF_LINES: % trade cards, public.sale_lines asked % times, or a card without its lines: %', v_kc, v_c1 - v_c0, left((v_b->'moves')::text, 900);
  end if;
  raise notice 'PASS: HF_LINES — % trade cards, each with its lines; public.sale_lines asked % times', v_kc, v_c1 - v_c0;

  -- HF_RULE: every sea alone, with floors (title 3, hull 20; lying in a sea of rank 2, home rank 1) and with none
  select count(*) into v_n from public.sea_zones;
  execute fn_calls into v_c0 using 'sea_refusal';
  execute fn_calls into v_j0 using 'sea_judge';
  select count(public.sea_judge(3, 20, array[z.code], 2, 25, 1, 10)) into v_shut from public.sea_zones z;
  perform public.sea_judge(3, 20, array[z.code], null, null, null, null) from public.sea_zones z;
  execute fn_calls into v_c1 using 'sea_refusal';
  execute fn_calls into v_j1 using 'sea_judge';
  if v_j1 - v_j0 <> 2 * v_n or v_c1 - v_c0 <> 2 * v_n or v_shut not between 1 and v_n - 1 then
    raise exception 'HF_RULE: % seas judged twice (% asks), the rule asked % times (not once a sea), % shut', v_n, v_j1 - v_j0, v_c1 - v_c0, v_shut;
  end if;
  if exists (select 1 from public.sea_zones z cross join (values (1), (3)) t(v) cross join (values (5::numeric), (20::numeric)) w(v)
              -- (a title and a hull given: with one of them null the judge writes that figure as null, where the rule leaves it out)
              where public.sea_judge(t.v, w.v, array[z.code], null, null, null, null)
                    is distinct from public.sea_refusal(t.v, w.v, array[z.code], null, public.sea_open_rung()))
     or public.sea_judge(3, 20, '{}'::text[], 2, 25, 1, 10) is not null or public.sea_judge(3, 20, null, 2, 25, 1, 10) is not null then
    raise exception 'HF_RULE: with no floor the judge''s answer is not the rule''s own, or no sea is refused';
  end if;
  raise notice 'PASS: HF_RULE — % seas, each asked of the rule once with floors (% shut) and once with none; with no floor the answer is the rule''s own', v_n, v_shut;

  -- HF_PROGRESS: the planted figures, and five separate reads of her rows (public.player_progress' reads before 0559)
  v_p := public.player_progress(v_a);
  select coalesce(sum(abs(l.ducats_delta)), 0) into v_turn from public.ledger l join public.events e on e.id = l.ref_event_id where l.player_id = v_a and e.kind in ('BOUGHT', 'SOLD');
  select coalesce(sum(abs(l.ducats_delta)), 0) into v_given from public.ledger l join public.events e on e.id = l.ref_event_id where l.player_id = v_a and e.kind in ('INVESTED', 'DONATED');
  select count(distinct e.payload->>'to') into v_ports from public.events e where e.player_id = v_a and e.kind = 'VOYAGE_REPORT' and e.payload ? 'to';
  select coalesce(sum((e.payload->>'total_nm')::numeric), 0) into v_nm from public.events e where e.player_id = v_a and e.kind = 'VOYAGE_REPORT' and e.payload ? 'total_nm';
  select count(*) into v_md from public.events e where e.player_id = v_a and e.kind = 'MAYOR_DAY';
  if (v_p #>> '{trading,turnover}')::numeric <> v_turn or (v_p #>> '{trading,given}')::numeric <> v_given or (v_p #>> '{trading,mayor_days}')::int <> v_md
     or (v_p #>> '{exploration,ports_reached}')::int <> v_ports or (v_p #>> '{exploration,nm_sailed}')::numeric <> round(v_nm, 1)
     or v_ports <> 6 or v_nm <> 19907.5 or v_md <> 1 or v_given <= 0 or v_turn <= v_given
     or (v_p #>> '{trading,points}')::int <> (floor((v_turn + v_given) / nullif(public.wc_num('fame_ducats_per_point'), 0)) + v_md * public.wc_num('fame_per_mayor_day'))::int
     or (v_p #>> '{exploration,points}')::int <> (v_ports * public.wc_num('fame_per_port') + floor(v_nm / nullif(public.wc_num('fame_nm_per_point'), 0)))::int
     or (v_p #>> '{combat,points}')::int <> 0 or (v_p #>> '{combat,playable}')::boolean is not true
     or (select count(*) from regexp_matches(pg_get_functiondef('public.player_progress(uuid)'::regprocedure), 'from public\.(ledger|events) [le]\M', 'g')) <> 2 then
    raise exception 'HF_PROGRESS: her progress % is not her rows'' (turnover %, given %, ports %, miles %, mayor days %), or it reads them more than once each', v_p, v_turn, v_given, v_ports, v_nm, v_md;
  end if;
  raise notice 'PASS: HF_PROGRESS — turnover %, given %, % ports, % miles, % mayor''s day: her ledger and her events each read once', v_turn, v_given, v_ports, v_nm, v_md;
end $p$;
