-- 0568 AFTER (read only; one statement): the worth reads the sale price, the door is live, granted as written and dark, each hunk's NEW
-- text is in its live body once, the probe left nothing, and any bring-home job since. Run at +1 and +30 minutes.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/worth-home/after-check-0568.sql
-- Expected: head 20260818000568 (or later); every hunk 1; switch false; door true; entries 1; server_closed true; stable true;
-- kinds includes 'fetch'; probe_left 0; fetch_jobs 0 while dark; beat_ms as before the deploy. worth_sample: a few hulls, `sale` =
-- half `build` times `hull` (to the coin).
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'hunks', jsonb_build_object(
    'world.cargo() 1', (select (length(d) - length(replace(d, $t$-- the board's bid: no slide of a lot, no day's allowance, no tax, no captain's share. A ship's worth is what she would sell for
-- (0568: public.ship_sale_value: half her class's build price, less her wear).$t$, ''))) / length($t$-- the board's bid: no slide of a lot, no day's allowance, no tax, no captain's share. A ship's worth is what she would sell for
-- (0568: public.ship_sale_value: half her class's build price, less her wear).$t$) from (select replace(pg_get_functiondef('world.cargo()'::regprocedure), E'\r', '') d) q),
    'world.cargo() 2', (select (length(d) - length(replace(d, $t$    select s.id, s.fleet_id, s.cargo, public.ship_sale_value(s.id) as worth, h.cap,   -- 0568: what she would sell for, once a hull
           public.ship_cargo_tuns(s.id) as cargo_t, public.stores_in_hold(s.water_t + s.food_t) as stores_t
      from public.ships s
$t$, ''))) / length($t$    select s.id, s.fleet_id, s.cargo, public.ship_sale_value(s.id) as worth, h.cap,   -- 0568: what she would sell for, once a hull
           public.ship_cargo_tuns(s.id) as cargo_t, public.stores_in_hold(s.water_t + s.food_t) as stores_t
      from public.ships s
$t$) from (select replace(pg_get_functiondef('world.cargo()'::regprocedure), E'\r', '') d) q),
    'world.cargo() 3', (select (length(d) - length(replace(d, $t$coalesce(sum(sh.worth), 0) as ships_worth,$t$, ''))) / length($t$coalesce(sum(sh.worth), 0) as ships_worth,$t$) from (select replace(pg_get_functiondef('world.cargo()'::regprocedure), E'\r', '') d) q),
    'world.cargo() 4', (select (length(d) - length(replace(d, $t$round(coalesce((select sum(sh.worth) from sh), 0))::bigint as ships)$t$, ''))) / length($t$round(coalesce((select sum(sh.worth) from sh), 0))::bigint as ships)$t$) from (select replace(pg_get_functiondef('world.cargo()'::regprocedure), E'\r', '') d) q),
    'public.fleet_job_plan(uuid) 1', (select (length(d) - length(replace(d, $t$  elsif j.kind = 'round' then
    return public.round_plan(p_fleet);   -- 0519: a job of rounds

  elsif j.kind = 'fetch' then
    return public.bring_home_plan(p_fleet);   -- 0568: a city's Storage brought home
$t$, ''))) / length($t$  elsif j.kind = 'round' then
    return public.round_plan(p_fleet);   -- 0519: a job of rounds

  elsif j.kind = 'fetch' then
    return public.bring_home_plan(p_fleet);   -- 0568: a city's Storage brought home
$t$) from (select replace(pg_get_functiondef('public.fleet_job_plan(uuid)'::regprocedure), E'\r', '') d) q),
    'public.fleet_job_set_for(uuid,uuid,text,jsonb) 1', (select (length(d) - length(replace(d, $t$  elsif p_kind = 'fetch' then
    v_p := public.bring_home_param(p_player, p_fleet, p_params);   -- 0568: a city's Storage brought home (one trip)
  else
    perform cmd.refuse('E_BAD_ORDER', 'a job is best, fixed or land');$t$, ''))) / length($t$  elsif p_kind = 'fetch' then
    v_p := public.bring_home_param(p_player, p_fleet, p_params);   -- 0568: a city's Storage brought home (one trip)
  else
    perform cmd.refuse('E_BAD_ORDER', 'a job is best, fixed or land');$t$) from (select replace(pg_get_functiondef('public.fleet_job_set_for(uuid,uuid,text,jsonb)'::regprocedure), E'\r', '') d) q),
    'public.client_rpc_entry_points() 1', (select (length(d) - length(replace(d, $t$      ('cmd',         'move_cargo',            'uuid, uuid, uuid, numeric'),
      -- 0568: a city's Storage brought home at one press (dark: E_NOT_IN_USE)
      ('cmd',         'bring_home',            'uuid, uuid'),$t$, ''))) / length($t$      ('cmd',         'move_cargo',            'uuid, uuid, uuid, numeric'),
      -- 0568: a city's Storage brought home at one press (dark: E_NOT_IN_USE)
      ('cmd',         'bring_home',            'uuid, uuid'),$t$) from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') d) q)
  ),
  'switch', public.wc('bring_home_enabled'),
  'door', has_function_privilege('authenticated', 'cmd.bring_home(uuid,uuid)', 'execute') and not has_function_privilege('anon', 'cmd.bring_home(uuid,uuid)', 'execute'),
  'entries', (select count(*) from public.client_rpc_entry_points() e where (e.schema_name, e.function_name) = ('cmd', 'bring_home') and e.fn is not null),
  'server_closed', not exists (select 1 from unnest(array['public.ship_sale_value(uuid)', 'public.bring_home_on()', 'public.bring_home_param(uuid,uuid,jsonb)',
                                                           'public.bring_home_plan(uuid)', 'public.bring_home_fleet(uuid,uuid,uuid)']) u(q)
                                where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                                   or has_function_privilege('service_role', u.q::regprocedure, 'execute')),
  'stable', (select bool_and(p.provolatile = 's') from pg_proc p where p.oid in ('world.cargo()'::regprocedure, 'public.ship_sale_value(uuid)'::regprocedure)),
  'kinds', (select pg_get_constraintdef(c.oid) from pg_constraint c where c.conrelid = 'public.fleet_jobs'::regclass and c.conname = 'fleet_jobs_kind_check'),
  'probe_left', (select count(*) from public.players p where p.company_name in ('Casa Lar 0568', 'Casa Alheia 0568')),
  'fetch_jobs', (select count(*) from public.fleet_jobs j where j.kind = 'fetch'),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'worth_sample', (select coalesce(jsonb_agg(jsonb_build_object('build', q.build_cost, 'hull', q.hull, 'sale', q.sale)), '[]'::jsonb)
                     from (select c.build_cost, round(s.durability / nullif((select sb.durability from public.ship_base(s.id) sb), 0), 3) as hull,
                                  public.ship_sale_value(s.id) as sale
                             from public.ships s join public.ship_classes c on c.id = s.class_id
                             join public.fleets f on f.id = s.fleet_id join public.players pl on pl.id = f.player_id and not pl.is_npc
                            order by s.id limit 5) q)) as r;
rollback;
