-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 268 - A RUN REFUSED FOR HER FITNESS WAITS  (migration 0565, after 0555; tests/refusal.drive.spec.ts is the same scene in the browser)
--
--   A company at Lisbon with a fixed job. The tick's two steps with the gap between them, as a raid between a plan and its open: the plan
--   is made while she is fit (public.fleet_job_plan), then her flagship is lost (or a man), then that plan is opened (public.fleet_job_open).
--   (A wreck made INSIDE the run, by a trigger on its SAIL order, is taken back with the run by 0555 and is no wreck: proof 242 LD_WHOLE.)
--   Its own company; rolled back by proof.mjs.
--
-- @pass RW_WRECK   her flagship lost between the plan and its open: the run is taken back whole (0555: nothing bought, no order left) and the job WAITS
--                  on E_FLAGSHIP_DISABLED with the sail's sentence; it is not stopped and not due while she is a wreck
-- @pass RW_ROW     her row as HQ reads it (world.workers): a wait with that code, no stop
-- @pass RW_MENDED  repaired, she is due at once, and the next start sails her with her load bought: the job goes on by itself
-- @pass RW_CREW    the same a man short: she waits on E_CREW_SHORT ("Crew 7 / 8"); hired, the next start sails her
-- @pass RW_OTHER   a run refused on another code still stops the job on that code
-- ═══════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_a   constant uuid := '00000000-0565-4000-8000-000000000268';
  v_a uuid; v_f uuid; v_c text; v_g uuid; v_o int; v_j record; v_w jsonb; v_row jsonb; v_case text; v_code text; v_plan jsonb;
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
begin
  v_a := public.new_house(c_a, 'Casa Espera 268', 'PRT');
  select f.id into v_f from public.fleets f where f.player_id = v_a;
  update public.players p set ducats = 5000000 where p.id = v_a;
  update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled', 'sea_courses_enabled', 'ship_stores_separate');
  update public.world_config set value = 'false'::jsonb where key in ('jobs_wait_enabled', 'run_guard_enabled', 'job_keeps_enabled');
  update public.fleet_jobs set next_at = now() + interval '1 day' where player_id <> v_a;
  update public.ships s set crew = (select b.crew_max from public.ship_base(s.id) b), food_t = 3, water_t = 3 where s.fleet_id = v_f;
  perform cmd.assume_identity(c_a);
  select g.id, g.code into v_g, v_c from public.goods g
   where public.port_offers(v_lis, g.id) and g.bulk <= 1
     and exists (select 1 from public.port_goods pg join public.ports h on h.id = pg.port_id and h.code = 'SET' where pg.good_id = g.id)
     and not public.culture_refuses((select h.culture from public.ports h where h.code = 'SET'), g.culture_mask)
   order by g.code limit 1;
  update public.port_goods pg set stock_target = 1000000, stock = 1000000000, affinity = 0.25, demand = 1, drift = 0, season_mod = 0, glut = 0.5, glut_at = now(), haul = 1
   where pg.port_id = v_lis and pg.good_id = v_g;
  if (cmd.set_fleet_job(v_f, 'fixed', jsonb_build_object('good', v_c, 'buy', 'LIS', 'sell', 'SET'))->>'ok')::boolean is not true then
    raise exception 'PROOF 268 FAIL: the door refused the job';
  end if;
  foreach v_case in array array['flagship', 'crew'] loop
    begin
      v_code := case v_case when 'crew' then 'E_CREW_SHORT' else 'E_FLAGSHIP_DISABLED' end;
      -- the tick's two steps, with the gap between them: THE PLAN while she is fit, then she is not, then THE OPEN of that plan
      v_plan := public.fleet_job_plan(v_f);
      if not (v_plan ? 'lines') or not (v_plan->'lines' @? '$[*] ? (@.text like_regex "^BUY")') then
        raise exception 'RW (%): the scene has no run that buys: %', v_case, left(v_plan::text, 300);
      end if;
      if v_case = 'crew' then
        update public.ships s set crew = c.crew_required - 1 from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_f;
      else
        update public.ships set durability = 0 where fleet_id = v_f and is_flagship;
      end if;
      v_o := public.fleet_job_open(v_f, v_plan);
      select * into v_j from public.fleet_jobs j where j.fleet_id = v_f;
      if v_o <> 0 or v_j.paused_reason is not null or v_j.last->>'wait' is distinct from v_code or coalesce(v_j.last->>'sentence', '') = ''
         or coalesce(public.fleet_cargo_qty(v_f, v_c), 0) <> 0 or (select p.ducats from public.players p where p.id = v_a) <> 5000000
         or exists (select 1 from public.orders o where o.fleet_id = v_f) or (select f.status from public.fleets f where f.id = v_f) <> 'DOCKED'
         or exists (select 1 from public.fleet_jobs_due() d where d.fleet_id = v_f) then
        raise exception 'RW (%): the refused run did not leave her waiting on % with nothing bought (open %): job % / orders %', v_case, v_code, v_o, to_jsonb(v_j),
          (select jsonb_agg(jsonb_build_array(o.raw_text, o.status, o.error_code) order by o.seq) from public.orders o where o.fleet_id = v_f);
      end if;
      if v_case = 'flagship' then
        raise notice 'PASS: RW_WRECK - nothing bought, no order left; the job waits on % ("%"), not stopped, not due', v_j.last->>'wait', v_j.last->>'sentence';
        v_w := world.workers();
        select w into v_row from jsonb_array_elements(v_w->'workers') w where w->>'id' = 'fleet:' || v_f::text;
        if v_row is null or v_row #>> '{wait,code}' is distinct from v_code or v_row->'stop' is distinct from 'null'::jsonb then
          raise exception 'RW_ROW: her row does not read as a wait on %: % (of %)', v_code, v_row, left(v_w::text, 300);
        end if;
        raise notice 'PASS: RW_ROW - world.workers: wait %', v_row->'wait';
      end if;
      -- mended (the yard's work, the inn's): due at once, and the next start sails her with her load
      update public.ships s set durability = (select b.durability from public.ship_base(s.id) b), crew = (select b.crew_max from public.ship_base(s.id) b) where s.fleet_id = v_f;
      if not exists (select 1 from public.fleet_jobs_due() d where d.fleet_id = v_f) then
        raise exception 'RW (%): mended, her job is not due at once: %', v_case, (select to_jsonb(j) from public.fleet_jobs j where j.fleet_id = v_f);
      end if;
      v_o := public.fleet_job_start_now(v_f);
      select * into v_j from public.fleet_jobs j where j.fleet_id = v_f;
      if v_o <> 1 or (select f.status from public.fleets f where f.id = v_f) <> 'SAILING' or v_j.paused_reason is not null or v_j.runs <> 1
         or coalesce(public.fleet_cargo_qty(v_f, v_c), 0) < 1 or exists (select 1 from public.orders o where o.fleet_id = v_f and o.status = 'failed') then
        raise exception 'RW (%): mended, she does not go on with her run (start %): % / %', v_case, v_o, to_jsonb(v_j),
          (select jsonb_agg(jsonb_build_array(o.raw_text, o.status, o.error_code) order by o.seq) from public.orders o where o.fleet_id = v_f);
      end if;
      if v_case = 'flagship' then
        raise notice 'PASS: RW_MENDED - repaired: due at once; started, she sails with % % aboard', public.fleet_cargo_qty(v_f, v_c), v_c;
      else
        raise notice 'PASS: RW_CREW - a man short she waited on E_CREW_SHORT; hired, she sails with % % aboard', public.fleet_cargo_qty(v_f, v_c), v_c;
      end if;
      raise exception using errcode = 'ZP268', message = 'undo';
    exception when sqlstate 'ZP268' then null;
    end;
  end loop;

  -- RW_OTHER: a run the door refuses on another code (a line of it that cannot be read) still stops the job on that code
  v_o := public.fleet_job_open(v_f, jsonb_build_object('lines', jsonb_build_array(jsonb_build_object('text', 'BUY nosuchgood 5')),
                                                      'version', (select f.version from public.fleets f where f.id = v_f), 'note', '{}'::jsonb));
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_f;
  if v_o <> 2 or v_j.paused_reason is null or v_j.paused_reason in ('E_FLAGSHIP_DISABLED', 'E_CREW_SHORT') then
    raise exception 'RW_OTHER: a run refused on another code did not stop the job on it (open %): %', v_o, to_jsonb(v_j);
  end if;
  raise notice 'PASS: RW_OTHER - a run refused on % stops the job on it, as before', v_j.paused_reason;
end $p$;
