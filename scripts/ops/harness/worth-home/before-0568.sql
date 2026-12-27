-- 0568 BEFORE (read only; one statement): prod is at the head before it, each hunk's OLD text is in its live body once, nothing of 0568 is
-- there, and what the file's probe leans on is so (the probe founds two companies of PRT, keeps goods in a Storage in her home's nearest
-- remembered harbour with a warehouse, lights fleet_jobs_enabled and bring_home_enabled inside itself, sends her fleet, and is rolled back).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/worth-home/before-0568.sql
-- Expected: head = 20260818000567 (0567, the migration before 0568 in the deploy order); every hunk 1; here false;
-- names_free true; kinds = best, fixed, land, round; home_warehouse > 0; near_warehouses >= 1; goods >= 2; leans true.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunks', jsonb_build_object(
    'world.cargo() 1', (select (length(d) - length(replace(d, $t$-- the board's bid: no slide of a lot, no day's allowance, no tax, no captain's share. A ship's worth is her class's build price.$t$, ''))) / length($t$-- the board's bid: no slide of a lot, no day's allowance, no tax, no captain's share. A ship's worth is her class's build price.$t$) from (select replace(pg_get_functiondef('world.cargo()'::regprocedure), E'\r', '') d) q),
    'world.cargo() 2', (select (length(d) - length(replace(d, $t$    select s.id, s.fleet_id, s.cargo, c.build_cost, h.cap,
           public.ship_cargo_tuns(s.id) as cargo_t, public.stores_in_hold(s.water_t + s.food_t) as stores_t
      from public.ships s
      join public.ship_classes c on c.id = s.class_id
$t$, ''))) / length($t$    select s.id, s.fleet_id, s.cargo, c.build_cost, h.cap,
           public.ship_cargo_tuns(s.id) as cargo_t, public.stores_in_hold(s.water_t + s.food_t) as stores_t
      from public.ships s
      join public.ship_classes c on c.id = s.class_id
$t$) from (select replace(pg_get_functiondef('world.cargo()'::regprocedure), E'\r', '') d) q),
    'world.cargo() 3', (select (length(d) - length(replace(d, $t$coalesce(sum(sh.build_cost), 0) as ships_worth,$t$, ''))) / length($t$coalesce(sum(sh.build_cost), 0) as ships_worth,$t$) from (select replace(pg_get_functiondef('world.cargo()'::regprocedure), E'\r', '') d) q),
    'world.cargo() 4', (select (length(d) - length(replace(d, $t$round(coalesce((select sum(sh.build_cost) from sh), 0))::bigint as ships)$t$, ''))) / length($t$round(coalesce((select sum(sh.build_cost) from sh), 0))::bigint as ships)$t$) from (select replace(pg_get_functiondef('world.cargo()'::regprocedure), E'\r', '') d) q),
    'public.fleet_job_plan(uuid) 1', (select (length(d) - length(replace(d, $t$  elsif j.kind = 'round' then
    return public.round_plan(p_fleet);   -- 0519: a job of rounds
$t$, ''))) / length($t$  elsif j.kind = 'round' then
    return public.round_plan(p_fleet);   -- 0519: a job of rounds
$t$) from (select replace(pg_get_functiondef('public.fleet_job_plan(uuid)'::regprocedure), E'\r', '') d) q),
    'public.fleet_job_set_for(uuid,uuid,text,jsonb) 1', (select (length(d) - length(replace(d, $t$  else
    perform cmd.refuse('E_BAD_ORDER', 'a job is best, fixed or land');$t$, ''))) / length($t$  else
    perform cmd.refuse('E_BAD_ORDER', 'a job is best, fixed or land');$t$) from (select replace(pg_get_functiondef('public.fleet_job_set_for(uuid,uuid,text,jsonb)'::regprocedure), E'\r', '') d) q),
    'public.client_rpc_entry_points() 1', (select (length(d) - length(replace(d, $t$      ('cmd',         'move_cargo',            'uuid, uuid, uuid, numeric'),$t$, ''))) / length($t$      ('cmd',         'move_cargo',            'uuid, uuid, uuid, numeric'),$t$) from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') d) q)
  ),
  'here', to_regprocedure('public.ship_sale_value(uuid)') is not null or to_regprocedure('cmd.bring_home(uuid,uuid)') is not null
          or exists (select 1 from public.world_config c where c.key = 'bring_home_enabled'),
  'names_free', not exists (select 1 from public.players p where p.company_name in ('Casa Lar 0568', 'Casa Alheia 0568')),
  'kinds', (select pg_get_constraintdef(c.oid) from pg_constraint c where c.conrelid = 'public.fleet_jobs'::regclass and c.conname = 'fleet_jobs_kind_check'),
  'home_warehouse', (select public.storage_cap(p.id) from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR'),
  'near_warehouses', (select count(*) from public.npc_known_legs((select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR')) k
                        join public.ports p on p.id = k.to_port where p.kind = 'HARBOUR' and public.storage_cap(k.to_port) > 0),
  'goods', (select count(*) from public.goods g where g.bulk > 0),
  'fleet_jobs_on', public.wc('fleet_jobs_enabled'),
  'leans', to_regprocedure('public.fleet_job_start_now(uuid)') is not null and to_regprocedure('public.fleet_job_sails(uuid,uuid,text[])') is not null
           and to_regprocedure('public.fleet_trip_stores(uuid,uuid,text[])') is not null and to_regprocedure('public.lines_nm(jsonb)') is not null
           and to_regprocedure('public.run_need(uuid,uuid,uuid,jsonb)') is not null and to_regprocedure('public.ship_base(uuid)') is not null
           and to_regprocedure('public.fleet_unfit(uuid)') is not null and to_regprocedure('public.fleet_state(uuid)') is not null
           and to_regprocedure('public.home_port_of(uuid)') is not null) as r;
rollback;
