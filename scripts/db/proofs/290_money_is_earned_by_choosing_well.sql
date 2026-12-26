-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 290 - MONEY IS EARNED BY CHOOSING WELL  (migration 0596; the owner, 2026-12-27)
--
--   Its own companies at Lisbon; rolled back by proof.mjs. The fall is played through cmd.do_sell, the run count through the tick
--   itself (public.tick_fleet_jobs, one pass in this transaction).
--
-- @pass EP_LADDER   a new company is asked the first figure of world_config square_prices; one that holds a square (a row of
--                   public.company_squares, kept as it was) the second; one that holds more squares than the ladder is long, the last;
--                   each figure is above the one before it
-- @pass EP_FALL     the same hold of the same good sold to the same city three times in the week pays clearly less each time: the
--                   second hold under 88 % of the first, the third under 85 % of the second (through cmd.do_sell); with the knobs
--                   at the old 1 and 400 the second hold paid over 88 % of the first. The first hold still pays over 90 % of the list
-- @pass EP_RUNS     a fixed job at its buy harbour, one run under the knob: the tick starts the run and counts it (trips = the knob);
--                   a job at the knob: the tick stops it with E_RUNS_DONE and "5 runs done", sends nothing, and HQ's read
--                   (world.workers) serves her stopped with that code and sentence; set again it is at 0 and the tick starts a run
-- @pass EP_NO_LIMIT with the knob at 0 a job far past any count is started by the tick, as before 0596
-- @pass EP_DOORS    the three new functions are for no client role
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_a     constant uuid := '00000000-0596-4000-8000-000000029001';
  c_b     constant uuid := '00000000-0596-4000-8000-000000029002';
  c_c     constant uuid := '00000000-0596-4000-8000-000000029003';
  c_hold  constant numeric := 180;   -- a Barca's hold of a good of bulk 1
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_set   uuid := (select p.id from public.ports p where p.code = 'SET' and p.kind = 'HARBOUR');
  v_good  uuid := (select g.id from public.goods g where g.code = 'cardamom');
  v_lad   jsonb := public.wc('square_prices');
  v_max   int := public.job_runs_max();
  v_a     uuid;
  v_b     uuid;
  v_c     uuid;
  v_fa    uuid;
  v_fb    uuid;
  v_fc    uuid;
  v_ship  uuid;
  v_sell  text;
  v_g     text;
  v_r     jsonb;
  v_w     jsonb;
  v_j     record;
  v_list  numeric;
  v_new   numeric[] := '{}';
  v_old   numeric[] := '{}';
  v_i     int;
  v_n     int;
begin
  if v_lis is null or v_set is null or v_good is null or v_max < 1 or jsonb_array_length(v_lad) < 2 then
    raise exception 'PROOF 290 FAIL: Lisbon, Setubal, cardamom, a run limit or a ladder of two figures is not in this world';
  end if;
  v_a := public.new_house(c_a, 'Casa da Escada 290', 'PRT');
  v_b := public.new_house(c_b, 'Casa das Voltas 290', 'PRT');
  v_c := public.new_house(c_c, 'Casa Sem Fim 290', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  select f.id into v_fb from public.fleets f where f.player_id = v_b;
  select f.id into v_fc from public.fleets f where f.player_id = v_c;
  update public.players p set ducats = 60000 where p.id in (v_a, v_b, v_c);
  update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id in (v_fa, v_fb, v_fc);
  update public.ports p set crew_pool = greatest(p.crew_pool, 200) where p.id = v_lis;

  -- ── EP_LADDER ──
  if exists (select 1 from jsonb_array_elements(v_lad) with ordinality e(v, i)
              where e.i > 1 and (e.v::text)::numeric <= ((v_lad -> (e.i::int - 2))::text)::numeric) then
    raise exception 'EP_LADDER: the ladder does not rise: %', v_lad;
  end if;
  if public.square_price_for(v_a) is distinct from ((v_lad -> 0)::text)::numeric then
    raise exception 'EP_LADDER: a new company is asked %, not %', public.square_price_for(v_a), v_lad -> 0;
  end if;
  insert into public.company_squares (player_id, square_id, price) values (v_a, 'N15W030', 50000);
  if public.square_price_for(v_a) is distinct from ((v_lad -> 1)::text)::numeric
     or (select cs.price from public.company_squares cs where cs.player_id = v_a and cs.square_id = 'N15W030') <> 50000 then
    raise exception 'EP_LADDER: a company that holds one square is asked %, not %, or her square''s own row moved', public.square_price_for(v_a), v_lad -> 1;
  end if;
  insert into public.company_squares (player_id, square_id, price)
  select v_a, s.id, 1 from public.map_squares s where s.id <> 'N15W030' order by s.id limit jsonb_array_length(v_lad) + 2;
  if public.square_price_for(v_a) is distinct from ((v_lad -> -1)::text)::numeric then
    raise exception 'EP_LADDER: past the ladder''s end she is asked %, not its last figure %', public.square_price_for(v_a), v_lad -> -1;
  end if;
  raise notice 'PASS: EP_LADDER — a new company is asked %, with one square %, past the end %; the ladder % rises; her own square''s row unmoved',
    v_lad -> 0, v_lad -> 1, v_lad -> -1, v_lad;

  -- ── EP_FALL: three holds of 180 cardamom at Setubal, at the file's knobs and at the old ones (1, 400) ──
  update public.world_config set value = 'true'::jsonb where key = 'price_fall_enabled';
  update public.world_config set value = '1000'::jsonb where key = 'daily_cap_fraction';
  update public.fleets set status = 'DOCKED', port_id = v_set, lat = null, lon = null where id = v_fa;
  select s.id into v_ship from public.ships s where s.fleet_id = v_fa order by s.id limit 1;
  update public.ships set water_t = 0, food_t = 0, cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where id = v_ship;
  update public.port_goods pg set list_mid = world.mid_price(pg.port_id, pg.good_id, pg.stock), glut = 0 where pg.port_id = v_set and pg.good_id = v_good;
  v_list := floor((select pr.bid from world.price(v_set, v_good) pr) * c_hold);
  perform cmd.assume_identity(c_a);
  for v_n in 1 .. 2 loop
    update public.port_goods set week_sold = null, week_sold_from = null where port_id = v_set and good_id = v_good;
    if v_n = 2 then
      update public.world_config set value = '1'::jsonb where key = 'price_fall_half_share';
      update public.world_config set value = '400'::jsonb where key = 'price_fall_min_target';
    end if;
    for v_i in 1 .. 3 loop
      update public.ships set cargo = jsonb_build_object('cardamom', c_hold) where id = v_ship;
      v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_good, 'qty_mode', 'ALL'));
      if v_n = 1 then v_new := v_new || (v_r ->> 'total')::numeric; else v_old := v_old || (v_r ->> 'total')::numeric; end if;
    end loop;
  end loop;
  if v_new[1] < 0.90 * v_list or v_new[2] >= 0.88 * v_new[1] or v_new[3] >= 0.85 * v_new[2] or v_old[2] < 0.88 * v_old[1] then
    raise exception 'EP_FALL: three holds pay % (list %); at the old knob %', v_new, v_list, v_old;
  end if;
  raise notice 'PASS: EP_FALL — 180 cardamom at Setubal, list %: three holds in one week pay % / % / % (% %% / % %% / % %% of the list); at the old knobs (1, 400) they paid % / % / %',
    v_list, v_new[1], v_new[2], v_new[3], round(100 * v_new[1] / v_list), round(100 * v_new[2] / v_list), round(100 * v_new[3] / v_list), v_old[1], v_old[2], v_old[3];

  -- ── EP_RUNS: through the tick ──
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
  update public.world_config set value = to_jsonb(600000) where key = 'fleet_jobs_budget_ms';
  update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled', 'sea_courses_enabled');
  update public.world_config set value = '0.35'::jsonb where key = 'daily_cap_fraction';
  select k.code, g.code into v_sell, v_g
    from public.npc_known_legs(v_lis) k
    join public.port_goods pg on pg.port_id = v_lis
    join public.goods g on g.id = pg.good_id
    join public.port_goods ps on ps.port_id = k.to_port and ps.good_id = g.id
   where public.port_offers(v_lis, g.id)
     and not public.culture_refuses((select p.culture from public.ports p where p.id = k.to_port), g.culture_mask)
   order by k.nm, pg.stock_target desc, g.code limit 1;
  perform cmd.assume_identity(c_b);
  v_r := cmd.set_fleet_job(v_fb, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell));
  if (v_r ->> 'ok')::boolean is not true or (select j.trips from public.fleet_jobs j where j.fleet_id = v_fb) <> 0 then
    raise exception 'EP_RUNS: the job was not set at 0: %', v_r;
  end if;
  perform cmd.assume_identity(c_c);
  v_r := cmd.set_fleet_job(v_fc, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell));
  update public.fleet_jobs set trips = v_max - 1 where fleet_id = v_fb;   -- one run under the knob
  update public.fleet_jobs set trips = v_max where fleet_id = v_fc;       -- at the knob
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fb;
  if v_j.trips <> v_max or v_j.paused_reason is not null or v_j.last ->> 'ok' is distinct from 'true'
     or not exists (select 1 from public.orders o where o.fleet_id = v_fb and o.plan_id = v_j.last_plan and o.raw_text like 'BUY %') then
    raise exception 'EP_RUNS: one run under the knob, the tick did not start and count her run: %', to_jsonb(v_j);
  end if;
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fc;
  perform cmd.assume_identity(c_c);
  v_w := (select e from jsonb_array_elements(world.workers() -> 'workers') e where e ->> 'fleet' = v_fc::text);
  if v_j.paused_reason is distinct from 'E_RUNS_DONE' or v_j.last ->> 'sentence' is distinct from format('%s runs done', v_max) or v_j.trips <> v_max
     or exists (select 1 from public.orders o where o.fleet_id = v_fc)
     or (select f.status from public.fleets f where f.id = v_fc) <> 'DOCKED'
     or v_w ->> 'state' is distinct from 'stopped' or v_w #>> '{stop,code}' is distinct from 'E_RUNS_DONE'
     or v_w #>> '{stop,sentence}' is distinct from format('%s runs done', v_max) then
    raise exception 'EP_RUNS: at the knob the tick did not stop her with the sentence, or HQ''s read does not say so: % / %', to_jsonb(v_j), v_w;
  end if;
  v_r := cmd.set_fleet_job(v_fc, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell));
  if (select j.trips from public.fleet_jobs j where j.fleet_id = v_fc) <> 0 or (select j.paused_reason from public.fleet_jobs j where j.fleet_id = v_fc) is not null then
    raise exception 'EP_RUNS: set again, her count is not 0 or her stop stands';
  end if;
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fc;
  if v_j.trips <> 1 or v_j.paused_reason is not null
     or not exists (select 1 from public.orders o where o.fleet_id = v_fc and o.plan_id = v_j.last_plan and o.raw_text like 'BUY %') then
    raise exception 'EP_RUNS: set again, the tick did not start her first run: %', to_jsonb(v_j);
  end if;
  raise notice 'PASS: EP_RUNS — % to %: one run under the knob the tick started and counted run %; at the knob it stopped her with E_RUNS_DONE "%", nothing sent, HQ serves her stopped with it; set again she counts from 0 and the tick started run 1',
    v_g, v_sell, v_max, format('%s runs done', v_max);

  -- ── EP_NO_LIMIT ──
  update public.world_config set value = to_jsonb(0) where key = 'job_runs_max';
  perform cmd.assume_identity(c_a);
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  update public.ships set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fa;
  v_r := cmd.set_fleet_job(v_fa, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell));
  update public.fleet_jobs set trips = 999 where fleet_id = v_fa;
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
  if (v_r ->> 'ok')::boolean is not true or v_j.paused_reason is not null or v_j.trips <> 1000
     or not exists (select 1 from public.orders o where o.fleet_id = v_fa and o.plan_id = v_j.last_plan) then
    raise exception 'EP_NO_LIMIT: with the knob at 0 a job past any count was not started: % / %', v_r, to_jsonb(v_j);
  end if;
  raise notice 'PASS: EP_NO_LIMIT — job_runs_max 0: a job at 999 runs was started by the tick (no limit, as before 0596)';

  -- ── EP_DOORS ──
  if exists (select 1 from unnest(array['public.job_runs_max()', 'public.job_runs_done(text,integer)', 'public.job_run_counts(text,jsonb,jsonb)']) f,
                           unnest(array['anon', 'authenticated']) r where has_function_privilege(r, f, 'execute')) then
    raise exception 'EP_DOORS: a new function is open to a client role';
  end if;
  raise notice 'PASS: EP_DOORS — the three new functions are for no client role';
end $p$;
