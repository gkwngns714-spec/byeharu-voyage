-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 254 - A JOB KEEPS ITSELF GOING  (migration 0550; owner rows 112 and 402: "assign ... and run them continuously. you will earn gold
--             afk"; the play test of 2026-12-07: a job stalled on one missing crewman, another sailed on until her hull was 0)
--
--   Played through the tick itself (public.tick_fleet_jobs, one pass in this transaction): what the job does before a run when she is a
--   hand short, when her purse cannot pay, when her hull is worn at a yard and away from one, and when the keep's own order was refused.
--
-- @pass JK_DARK    dark, a fleet one hand short waits as 0500 left her: nothing ordered, the sail's own sentence ("Crew 7 / 8")
-- @pass JK_CREW    lit, the tick hires the hand she lacks (HIRE 1, done, at the Inn's price, the coin to the city as any hire's); the tick after starts her run
-- @pass JK_STORES  that run buys its own stores: her casks were empty, the run is BUY / SAIL / SELL and she sails with water and food aboard
-- @pass JK_FIRST   a fleet of two, the flagship one short and a new ship with no crew: dark one hand goes to the ship with most room; lit to the flagship; the job hires both whole
-- @pass JK_PURSE   a purse under the hire: she waits with "purse 50, 1 crew cost 100", not stopped, served as her wait; the purse back, she hires
-- @pass JK_HULL    a hull at 30 % at a yard: REPAIR, mended to whole at the yard's price, she lies repairing; a hull at the floor is not kept
-- @pass JK_YARD    a hull at 30 % away from a yard: she sails to a harbour with a yard and REPAIR waits there; nothing is bought
-- @pass JK_STOP    the keep's own order refused: the job stops on the door's code and words, and orders nothing more
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0550-4000-8000-0000000002a1';
  c_b     constant uuid := '00000000-0550-4000-8000-0000000002b1';
  c_c     constant uuid := '00000000-0550-4000-8000-0000000002c1';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_a     uuid;
  v_b     uuid;
  v_c     uuid;
  v_fa    uuid;
  v_fb    uuid;
  v_fc    uuid;
  v_sa    uuid;
  v_sb    uuid;
  v_sb2   uuid;
  v_sc    uuid;
  v_req   int;
  v_base  numeric;
  v_sell  text;
  v_g     text;
  v_far   uuid;
  v_r     jsonb;
  v_j     record;
  v_w     jsonb;
  v_texts text;
  v_n     int;
  v_cost  numeric;
  v_purse numeric;
  v_city  numeric;
begin
  v_a := public.new_house(c_a, 'Casa do Zelo 254', 'PRT');
  v_b := public.new_house(c_b, 'Casa das Duas 254', 'PRT');
  v_c := public.new_house(c_c, 'Casa do Estaleiro 254', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  select f.id into v_fb from public.fleets f where f.player_id = v_b;
  select f.id into v_fc from public.fleets f where f.player_id = v_c;
  update public.players p set ducats = 60000 where p.id in (v_a, v_b, v_c);
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
  update public.world_config set value = to_jsonb(600000) where key = 'fleet_jobs_budget_ms';
  update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled', 'sea_courses_enabled');
  update public.ports p set crew_pool = greatest(p.crew_pool, 200) where p.id = v_lis;
  select s.id, c.crew_required, (select sb.durability from public.ship_base(s.id) sb) into v_sa, v_req, v_base
    from public.ships s join public.ship_classes c on c.id = s.class_id where s.fleet_id = v_fa and s.is_flagship;
  select s.id into v_sb from public.ships s where s.fleet_id = v_fb and s.is_flagship;
  select s.id into v_sc from public.ships s where s.fleet_id = v_fc and s.is_flagship;
  select k2.code, g.code into v_sell, v_g
    from public.npc_known_legs(v_lis) k2
    join public.port_goods pg on pg.port_id = v_lis
    join public.goods g on g.id = pg.good_id
    join public.port_goods ps on ps.port_id = k2.to_port and ps.good_id = g.id
   where public.port_offers(v_lis, g.id)
     and not public.culture_refuses((select p.culture from public.ports p where p.id = k2.to_port), g.culture_mask)
   order by k2.nm, pg.stock_target desc, g.code limit 1;

  -- JK_DARK
  perform cmd.assume_identity(c_a);
  v_r := cmd.set_fleet_job(v_fa, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell));
  if (v_r->>'ok')::boolean is not true then
    raise exception 'JK_DARK: the job was not set: %', v_r;
  end if;
  update public.ships s set crew = v_req - 1 where s.id = v_sa;
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
  if exists (select 1 from public.orders o where o.fleet_id = v_fa) or v_j.last->>'wait' is distinct from 'E_CREW_SHORT'
     or coalesce(v_j.last->>'sentence', 'purse') like 'purse%' or v_j.paused_reason is not null then
    raise exception 'JK_DARK: dark, a fleet one hand short does not wait as before: %', to_jsonb(v_j);
  end if;
  raise notice 'PASS: JK_DARK — dark, one hand short: nothing ordered, she waits with "%"', v_j.last->>'sentence';

  -- JK_CREW
  update public.world_config set value = 'true'::jsonb where key = 'job_keeps_enabled';
  update public.fleet_jobs set next_at = null where fleet_id = v_fa;
  v_cost := (public.crew_hire_cost(v_fa, 1)->>'cost')::numeric;
  v_city := (select coalesce(sum(l.ducats_delta), 0) from public.ledger l where l.player_id = v_a and l.kind = 'HIRE');
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
  select string_agg(o.raw_text || ':' || o.status, ' / ' order by o.seq) into v_texts from public.orders o where o.fleet_id = v_fa and o.plan_id = v_j.last_plan;
  if v_texts is distinct from 'HIRE 1:done' or (select s.crew from public.ships s where s.id = v_sa) <> v_req or public.fleet_unfit(v_fa) is not null
     or (select coalesce(sum(l.ducats_delta), 0) from public.ledger l where l.player_id = v_a and l.kind = 'HIRE') - v_city <> -v_cost
     or (select p.ducats from public.players p where p.id = v_a) <> 60000 - v_cost
     or not exists (select 1 from public.events e where e.player_id = v_a and e.kind = 'HIRED' and (e.payload->>'count')::int = 1)
     or v_j.last->>'keep' is distinct from 'crew' or v_j.paused_reason is not null then
    raise exception 'JK_CREW: the tick did not hire the hand she lacked: % / crew % of % / %', v_texts, (select s.crew from public.ships s where s.id = v_sa), v_req, to_jsonb(v_j);
  end if;
  -- her casks emptied: the run that follows must buy its own stores
  update public.ships s set water_t = 0, food_t = 0 where s.id = v_sa;
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
  select string_agg(split_part(o.raw_text, ' ', 1), ' / ' order by o.seq) into v_texts from public.orders o where o.fleet_id = v_fa and o.plan_id = v_j.last_plan;
  if v_texts not like '%BUY / SAIL%SELL' or not exists (select 1 from public.voyages v where v.fleet_id = v_fa and v.status = 'SAILING') or v_j.last ? 'keep' then
    raise exception 'JK_CREW: the tick after her hire did not start her run: % / %', v_texts, to_jsonb(v_j);
  end if;
  raise notice 'PASS: JK_CREW — lit, the tick hired 1 hand at % (HIRE 1, done; the coin a hire''s); the tick after started her run: %', v_cost, v_texts;

  -- JK_STORES
  if (select s.water_t + s.food_t from public.ships s where s.id = v_sa) <= 0
     or not exists (select 1 from public.ledger l where l.player_id = v_a and l.kind = 'PROVISION' and l.ducats_delta < 0) then
    raise exception 'JK_STORES: she sailed with empty casks, or bought no stores (water % food %)', (select s.water_t from public.ships s where s.id = v_sa), (select s.food_t from public.ships s where s.id = v_sa);
  end if;
  raise notice 'PASS: JK_STORES — her casks were empty: the run bought its own stores (% t aboard as she sails)',
    (select round(s.water_t + s.food_t, 2) from public.ships s where s.id = v_sa);

  -- JK_FIRST
  perform cmd.assume_identity(c_b);
  v_r := cmd.set_fleet_job(v_fb, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell));
  insert into public.ships (fleet_id, player_id, class_id, name, durability, crew, is_flagship)
  select s.fleet_id, s.player_id, s.class_id, 'Nova 254', s.durability, 0, false from public.ships s where s.id = v_sb
  returning id into v_sb2;
  update public.ships s set crew = v_req - 1 where s.id = v_sb;
  update public.world_config set value = 'false'::jsonb where key = 'job_keeps_enabled';
  perform cmd.do_hire(v_fb, '{"count": 1}'::jsonb);
  if (select s.crew from public.ships s where s.id = v_sb) <> v_req - 1 or (select s.crew from public.ships s where s.id = v_sb2) <> 1 then
    raise exception 'JK_FIRST: dark, the hand did not go to the ship with most room (flagship %, new %)', (select s.crew from public.ships s where s.id = v_sb), (select s.crew from public.ships s where s.id = v_sb2);
  end if;
  update public.ships s set crew = 0 where s.id = v_sb2;
  update public.world_config set value = 'true'::jsonb where key = 'job_keeps_enabled';
  perform cmd.do_hire(v_fb, '{"count": 1}'::jsonb);
  if (select s.crew from public.ships s where s.id = v_sb) <> v_req or (select s.crew from public.ships s where s.id = v_sb2) <> 0 then
    raise exception 'JK_FIRST: lit, the hand did not go to the flagship that lacked it (flagship %, new %)', (select s.crew from public.ships s where s.id = v_sb), (select s.crew from public.ships s where s.id = v_sb2);
  end if;
  update public.ships s set crew = v_req - 1 where s.id = v_sb;
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fb;
  select string_agg(o.raw_text || ':' || o.status, ' / ' order by o.seq) into v_texts from public.orders o where o.fleet_id = v_fb and o.plan_id = v_j.last_plan;
  if v_texts is distinct from format('HIRE %s:done', v_req + 1) or public.fleet_unfit(v_fb) is not null
     or (select s.crew from public.ships s where s.id = v_sb) <> v_req or (select s.crew from public.ships s where s.id = v_sb2) <> v_req then
    raise exception 'JK_FIRST: the job did not hire both ships whole: % (flagship %, new %, need %)', v_texts, (select s.crew from public.ships s where s.id = v_sb), (select s.crew from public.ships s where s.id = v_sb2), v_req;
  end if;
  raise notice 'PASS: JK_FIRST — dark the one hand went to the empty new ship; lit to the flagship that lacked it; the job hired % and both ships can sail', v_req + 1;

  -- JK_PURSE
  update public.ships s set crew = v_req - 1 where s.id = v_sb;
  update public.players p set ducats = 50 where p.id = v_b;
  v_n := (select count(*) from public.orders o where o.fleet_id = v_fb);
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fb;
  v_w := (select e from jsonb_array_elements(world.workers()->'workers') e where e->>'fleet' = v_fb::text);
  if (select count(*) from public.orders o where o.fleet_id = v_fb) <> v_n or v_j.paused_reason is not null or v_j.last->>'wait' is distinct from 'E_CREW_SHORT'
     or v_j.last->>'sentence' is distinct from format('purse 50, 1 crew cost %s', v_cost) or v_j.next_at <= now()
     or v_w->>'state' is distinct from 'waiting' or v_w #>> '{wait,code}' is distinct from 'E_CREW_SHORT' or v_w #>> '{wait,sentence}' is distinct from v_j.last->>'sentence' then
    raise exception 'JK_PURSE: a purse under the hire did not wait with its sentence: % / %', to_jsonb(v_j), v_w;
  end if;
  update public.players p set ducats = 60000 where p.id = v_b;
  update public.fleet_jobs set next_at = null where fleet_id = v_fb;
  call public.tick_fleet_jobs(false);
  if public.fleet_unfit(v_fb) is not null or (select p.ducats from public.players p where p.id = v_b) <> 60000 - v_cost then
    raise exception 'JK_PURSE: the purse back, she did not hire';
  end if;
  raise notice 'PASS: JK_PURSE — purse 50: she waits, not stopped, served as her wait: "%"; the purse back, the next tick hired', v_j.last->>'sentence';

  -- JK_HULL
  if not public.port_has_shipyard(v_lis) then
    raise exception 'JK_HULL: Lisbon has no yard in this world';
  end if;
  update public.ships s set durability = (select sb.durability from public.ship_base(s.id) sb) * 0.4 where s.fleet_id = v_fb;
  if public.job_keep(v_fb) is not null then
    raise exception 'JK_HULL: a hull AT the floor is kept: %', public.job_keep(v_fb);
  end if;
  update public.ships s set durability = v_base * 0.3 where s.id = v_sb;
  v_cost := (public.job_keep(v_fb) #>> '{note,cost}')::numeric;
  v_purse := (select p.ducats from public.players p where p.id = v_b);
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fb;
  select string_agg(o.raw_text, ' / ' order by o.seq) into v_texts from public.orders o where o.fleet_id = v_fb and o.plan_id = v_j.last_plan;
  if v_texts is distinct from 'REPAIR' or v_j.last->>'keep' is distinct from 'repair' or coalesce(v_cost, 0) <= 0
     or (select min(s.durability / (select sb.durability from public.ship_base(s.id) sb)) from public.ships s where s.fleet_id = v_fb) < 1
     or (select f.status from public.fleets f where f.id = v_fb) <> 'REPAIRING'
     or (select p.ducats from public.players p where p.id = v_b) <> v_purse - v_cost
     or exists (select 1 from public.fleet_jobs_due() d where d.fleet_id = v_fb) then
    raise exception 'JK_HULL: a hull at 30 %% at a yard was not repaired: % / % / status % / cost %', v_texts, to_jsonb(v_j), (select f.status from public.fleets f where f.id = v_fb), v_cost;
  end if;
  raise notice 'PASS: JK_HULL — hull at 30 %% at Lisbon''s yard: REPAIR at %, every hull whole, she lies repairing; at the floor (40 %%) nothing is kept', v_cost;

  -- JK_STOP
  update public.fleets f set status = 'DOCKED', busy_until = null where f.id = v_fb;
  update public.ships s set durability = v_base * 0.3 where s.id = v_sb;
  update public.orders o set status = 'failed', error_code = 'E_INSUFFICIENT_FUNDS', error_message = 'the purse will not cover the repair'
   where o.fleet_id = v_fb and o.plan_id = v_j.last_plan;
  v_n := (select count(*) from public.orders o where o.fleet_id = v_fb);
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fb;
  v_w := (select e from jsonb_array_elements(world.workers()->'workers') e where e->>'fleet' = v_fb::text);
  if v_j.paused_reason is distinct from 'E_INSUFFICIENT_FUNDS' or v_j.last->>'sentence' is distinct from 'the purse will not cover the repair'
     or (select count(*) from public.orders o where o.fleet_id = v_fb) <> v_n or v_w->>'state' is distinct from 'stopped'
     or v_w #>> '{stop,sentence}' is distinct from 'the purse will not cover the repair' or exists (select 1 from public.fleet_jobs_due() d where d.fleet_id = v_fb) then
    raise exception 'JK_STOP: a refused keep did not stop the job on the door''s words: % / %', to_jsonb(v_j), v_w;
  end if;
  raise notice 'PASS: JK_STOP — the keep''s order refused: the job is stopped (%: "%"), nothing more ordered, not asked again', v_j.paused_reason, v_j.last->>'sentence';

  -- JK_YARD
  perform cmd.assume_identity(c_c);
  v_r := cmd.set_fleet_job(v_fc, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell));
  select k.to_port into v_far from public.npc_known_legs(v_lis) k join public.ports p on p.id = k.to_port and p.kind = 'HARBOUR'
   where not public.port_has_shipyard(k.to_port) order by k.nm, k.code limit 1;
  if v_far is null then
    raise exception 'JK_YARD: no harbour without a yard on a lane from Lisbon';
  end if;
  update public.fleets f set port_id = v_far where f.id = v_fc;
  update public.ships s set durability = (select sb.durability from public.ship_base(s.id) sb) * 0.3 where s.id = v_sc;
  call public.tick_fleet_jobs(false);
  select * into v_j from public.fleet_jobs j where j.fleet_id = v_fc;
  select string_agg(split_part(o.raw_text, ' ', 1), ' / ' order by o.seq) into v_texts from public.orders o where o.fleet_id = v_fc and o.plan_id = v_j.last_plan;
  if v_texts !~ '^SAIL( / SAIL)* / REPAIR$' or v_j.last->>'keep' is distinct from 'yard'
     or not public.port_has_shipyard((select p.id from public.ports p where p.code = v_j.last->>'to' and p.kind = 'HARBOUR'))
     or not exists (select 1 from public.voyages v where v.fleet_id = v_fc and v.status = 'SAILING')
     or exists (select 1 from public.orders o where o.fleet_id = v_fc and o.raw_text like 'BUY %')
     or (select o.status from public.orders o where o.fleet_id = v_fc and o.plan_id = v_j.last_plan and o.raw_text = 'REPAIR') not in ('pending', 'active') then
    raise exception 'JK_YARD: away from a yard she did not sail to one to repair: % / %', v_texts, to_jsonb(v_j);
  end if;
  raise notice 'PASS: JK_YARD — hull at 30 %% at % (no yard): % to % (a yard); nothing bought', (select p.name from public.ports p where p.id = v_far), v_texts, v_j.last->>'to';
end
$p$;
