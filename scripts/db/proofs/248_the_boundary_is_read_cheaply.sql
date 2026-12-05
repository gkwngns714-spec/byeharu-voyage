-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 248 - THE BOUNDARY IS READ CHEAPLY  (migration 0542; docs/dev-log/2026-12-02-boundary-fast.md)
--
--   The owner, 2026-12-02 (after 0541): "i press best run, assign or anything then assign, the workers fleet, always on waiting". Under the boundary (knob 1)
--   with the switch lit and sea courses on, as prod has them, a Lisbon company's Best job is started by the real tick: the read is answered inside its clock
--   and the run sails. Its own company; rolled back by proof.mjs.
--
-- @pass BF_READERS  the boundary's two readers are plain SQL (inlined), the rule reads the switch once a call
-- @pass BF_READ     world.best_sales at Lisbon under the boundary is not cut, within its 2.5 s clock
-- @pass BF_STARTS   the tick starts her Best job: she sails, her job's last is ok, no wait
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  v_a uuid; v_fa uuid; v_bs jsonb; v_t timestamptz; v_ms numeric; v_j record;
  v_lis uuid := (select id from public.ports where code = 'LIS');
begin
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'fleet_jobs_enabled', 'sea_courses_enabled');

  -- ── BF_READERS ──
  if exists (select 1 from pg_proc p where p.oid in ('public.sea_open_rung(boolean)'::regprocedure, 'public.seas_judged()'::regprocedure) and (p.prosecdef or p.proconfig is not null))
     or pg_get_functiondef('public.sea_refusal(integer,numeric,text[],jsonb,integer)'::regprocedure) not like '%(select public.sea_conditions_on())%' then
    raise exception 'PROOF 248 FAIL: a reader is SECURITY DEFINER or keeps a search path, or the rule reads the switch a row at a time';
  end if;
  raise notice 'PASS: BF_READERS - sea_open_rung and seas_judged plain SQL; sea_refusal reads the switch once a call';

  -- ── BF_READ ──
  v_a := public.new_house('00000000-0542-4000-8000-0000000002b1', 'Casa Melhor 248', 'PRT');
  perform cmd.assume_identity('00000000-0542-4000-8000-0000000002b1');
  select id into v_fa from public.fleets where player_id = v_a;
  update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
  v_t := clock_timestamp();
  v_bs := world.best_sales(v_fa, v_lis);
  v_ms := round(extract(epoch from clock_timestamp() - v_t) * 1000);
  if (v_bs->>'cut')::boolean or v_ms > 2500 or not exists (select 1 from jsonb_array_elements(v_bs->'goods') e where (e->>'pays')::boolean) then
    raise exception 'PROOF 248 FAIL: the Best read at Lisbon under the boundary: cut %, % ms, % cards', v_bs->>'cut', v_ms, jsonb_array_length(v_bs->'goods');
  end if;
  raise notice 'PASS: BF_READ - % ms, not cut, % cards, % paying', v_ms, jsonb_array_length(v_bs->'goods'),
    (select count(*) from jsonb_array_elements(v_bs->'goods') e where (e->>'pays')::boolean);
  raise notice 'TIMING: world.best_sales at Lisbon under the boundary % ms', v_ms;

  -- ── BF_STARTS ──
  perform cmd.set_fleet_job(v_fa, 'best', '{}'::jsonb);
  update public.fleet_jobs set seen_at = now() - interval '1 day' where fleet_id = v_fa;
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
  if (select status from public.fleets where id = v_fa) <> 'SAILING' or (v_j.last->>'ok')::boolean is not true or v_j.last ? 'wait' then
    raise exception 'PROOF 248 FAIL: the tick did not start her Best job: fleet %, job %', (select status from public.fleets where id = v_fa), to_jsonb(v_j);
  end if;
  raise notice 'PASS: BF_STARTS - she sails: % to %, runs %', v_j.last->>'good', v_j.last->>'to', v_j.runs;
end $p$;
