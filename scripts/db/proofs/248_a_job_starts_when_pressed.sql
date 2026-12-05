-- ═════════════════════════════════════════════════════════════════�
-- PROOF 248 - A JOB STARTS WHEN IT IS PRESSED  (migration 0544; owner 2026-12-04: "loading time when assigned takes too long ... it should
--             be straight away")
--
--   Before 0544 a job set by cmd.set_fleet_job lay unstarted until public.tick_fleet_jobs ran (pg_cron, every 2 minutes). This proof plays the
--   door that starts it at once: a fixed route set and started in the same breath with NO tick, then the second press, a stranger, the dark door.
--
-- @pass SJ_BEFORE   set alone (no tick, no start): her job is due, no order, no run, no voyage (the wait the owner saw)
-- @pass SJ_NOW      cmd.start_fleet_job starts it: BUY ALL / SAIL / SELL ALL queued, runs 1, her last act written, she sails, her report says working
-- @pass SJ_ONCE     a second press starts nothing (not due: orders queued, she sails): runs stay 1, no second plan of orders
-- @pass SJ_DOORS    a stranger's fleet is E_NO_SUCH_FLEET, a fleet with no job E_NO_JOB, the switch off E_NOT_IN_USE; the tick afterwards starts nothing twice
-- ═════════════════════════════════════════════════════════════════�

do $p$
declare
  c_a     constant uuid := '00000000-0544-4000-8000-0000000001a1';
  c_b     constant uuid := '00000000-0544-4000-8000-0000000001b1';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_fb    uuid;
  v_sell  text;
  v_sid   uuid;
  v_g     text;
  v_r     jsonb;
  v_j     record;
  v_rep   jsonb;
  v_texts text;
  v_n     int;
begin
  v_a := public.new_house(c_a, 'Casa da Pressa 248', 'PRT');
  v_b := public.new_house(c_b, 'Casa da Calma 248', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  select f.id into v_fb from public.fleets f where f.player_id = v_b;
  update public.players p set ducats = 60000 where p.id in (v_a, v_b);
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
  update public.world_config set value = 'true'::jsonb where key = 'fleet_jobs_enabled';
  select k2.code, k2.to_port, g.code into v_sell, v_sid, v_g
    from public.npc_known_legs(v_lis) k2
    join public.port_goods pg on pg.port_id = v_lis
    join public.goods g on g.id = pg.good_id
    join public.port_goods ps on ps.port_id = k2.to_port and ps.good_id = g.id
   where public.port_offers(v_lis, g.id)
     and not public.culture_refuses((select p.culture from public.ports p where p.id = k2.to_port), g.culture_mask)
   order by k2.nm, pg.stock_target desc, g.code limit 1;

  -- SJ_BEFORE
  perform cmd.assume_identity(c_a);
  v_r := cmd.set_fleet_job(v_fa, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell));
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
  if (v_r->>'ok')::boolean is not true or v_j.runs <> 0 or v_j.last is not null
     or not exists (select 1 from public.fleet_jobs_due() d where d.fleet_id = v_fa)
     or exists (select 1 from public.orders o where o.fleet_id = v_fa) or exists (select 1 from public.voyages v where v.fleet_id = v_fa) then
    raise exception 'SJ_BEFORE: a job just set is not waiting for a start: % / %', v_r, to_jsonb(v_j);
  end if;
  raise notice 'PASS: SJ_BEFORE — set alone, her job is due and nothing has started: no order, no run, no voyage (the tick''s two minutes)';

  -- SJ_NOW
  v_r := cmd.start_fleet_job(v_fa);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
  select string_agg(o.raw_text, ' / ' order by o.seq) into v_texts from public.orders o where o.fleet_id = v_fa and o.plan_id = v_j.last_plan;
  v_rep := world.away_report();
  if (v_r->>'ok')::boolean is not true or (v_r->>'started')::int <> 1 or v_j.runs <> 1 or (v_j.last->>'ok')::boolean is not true
     or v_texts is distinct from format('BUY %s ALL / SAIL %s / SELL %s ALL', v_g, v_sell, v_g)
     or not exists (select 1 from public.voyages v where v.fleet_id = v_fa and v.status = 'SAILING')
     or (v_rep #>> '{jobs,0,runs}')::int <> 1 or v_rep #>> '{jobs,0,state}' <> 'working' then
    raise exception 'SJ_NOW: the press did not start her run: % / % / % / %', v_r, v_texts, to_jsonb(v_j), left(v_rep::text, 300);
  end if;
  raise notice 'PASS: SJ_NOW — pressed once: % ; runs 1, she sails, her report says working', v_texts;

  -- SJ_ONCE
  v_n := (select count(*) from public.orders o where o.fleet_id = v_fa);
  v_r := cmd.start_fleet_job(v_fa);
  if (v_r->>'ok')::boolean is not true or (v_r->>'started')::int <> 0 or (select j.runs from public.fleet_jobs j where j.fleet_id = v_fa) <> 1
     or (select count(*) from public.orders o where o.fleet_id = v_fa) <> v_n then
    raise exception 'SJ_ONCE: a second press started something: %', v_r;
  end if;
  raise notice 'PASS: SJ_ONCE — a second press started nothing (runs 1, % orders as before)', v_n;

  -- SJ_DOORS
  v_r := cmd.start_fleet_job(v_fb);
  if v_r->>'error_code' is distinct from 'E_NO_SUCH_FLEET' then
    raise exception 'SJ_DOORS: a stranger''s fleet was not refused: %', v_r;
  end if;
  perform cmd.assume_identity(c_b);
  v_r := cmd.start_fleet_job(v_fb);
  if v_r->>'error_code' is distinct from 'E_NO_JOB' then
    raise exception 'SJ_DOORS: a fleet with no job was not refused E_NO_JOB: %', v_r;
  end if;
  update public.world_config set value = 'false'::jsonb where key = 'fleet_jobs_enabled';
  v_r := cmd.start_fleet_job(v_fb);
  if v_r->>'error_code' is distinct from 'E_NOT_IN_USE' then
    raise exception 'SJ_DOORS: the dark door did not answer E_NOT_IN_USE: %', v_r;
  end if;
  update public.world_config set value = 'true'::jsonb where key = 'fleet_jobs_enabled';
  perform cmd.assume_identity(c_a);
  call public.tick_fleet_jobs(false);
  if (select j.runs from public.fleet_jobs j where j.fleet_id = v_fa) <> 1 then
    raise exception 'SJ_DOORS: the tick started her run a second time';
  end if;
  raise notice 'PASS: SJ_DOORS — a stranger E_NO_SUCH_FLEET, no job E_NO_JOB, dark E_NOT_IN_USE; the tick after a press starts nothing twice';
end
$p$;
