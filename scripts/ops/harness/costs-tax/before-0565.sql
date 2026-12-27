-- BEFORE 0565 (rarer pirates, real upkeep, a tax by city). A PROD CHECK: read-only, ONE statement, cheap.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/costs-tax/before-0565.sql
-- It reads the catalog, world_config, public.ports (254 harbours), public.port_mayor and public.players' human rows. No game table is
-- scanned and the only functions called are stable (pg_get_functiondef, to_regprocedure, has_function_privilege).
-- EXPECTED: head 20260818000564 (0557 to 0564 hunk none of these ten lines: 0563 hunks voyage.settle's arrival arm, not its ransoms; if a later file does, an h_* is not 1 and
--   0565 must be rebased on the live body before the push);
--   applied false; every h_* 1 (the ten hunks, each once in the live body); needs true; the knobs as the owner left them (the file
--   leans on ransom_share above 0 and home_tax_cut); wage_client false (public.fleet_wage is not a client's to call, so the new
--   server-only public.upkeep_mult inside it is reached only by the server); sizes the harbours by size tier (the city's own rate is
--   5 % + 2.5 points a tier above 1); mayors how many cities have a mayor's rate and its range (lit, held to 5-25 %).
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  (exists (select 1 from public.world_config where key in ('raids_softened_enabled', 'upkeep_real_enabled', 'city_tax_by_profit_enabled'))
   or to_regprocedure('public.city_tax(uuid,uuid)') is not null or to_regprocedure('public.ransom_basis(uuid)') is not null) as applied,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('voyage.hazard_roll(uuid,integer)'::regprocedure), E'\r', '') as d,
$h$    occurred := false;
    kind := null;
  end if;

  return next;
end$h$::text as h) t) as h_hazard_roll_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.raid_target(uuid,timestamp with time zone)'::regprocedure), E'\r', '') as d,
$h$    continue when not exists (select 1 from public.ships s where s.fleet_id = r.id and s.durability > 0);
$h$::text as h) t) as h_raid_target_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.raid_price(uuid)'::regprocedure), E'\r', '') as d,
$h$  select public.ransom_take(public.fleet_stock_at_cost(p_fleet))
$h$::text as h) t) as h_raid_price_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('voyage.settle(uuid,timestamp with time zone)'::regprocedure), E'\r', '') as d,
$h$        v_ransom := public.raid_ransom(v_pirate, f.player_id, public.fleet_stock_at_cost(p_fleet));
$h$::text as h) t) as h_settle_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('voyage.settle(uuid,timestamp with time zone)'::regprocedure), E'\r', '') as d,
$h$        v_ransom := public.pirate_ransom(v_pirate, f.player_id, public.fleet_stock_at_cost(p_fleet), null);
$h$::text as h) t) as h_settle_2,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.raid_close(uuid,jsonb,timestamp with time zone)'::regprocedure), E'\r', '') as d,
$h$      v_gold := public.pirate_ransom(v_a, v_dp, public.fleet_stock_at_cost(v_d), null);
$h$::text as h) t) as h_raid_close_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.fleet_wage(uuid,boolean,integer)'::regprocedure), E'\r', '') as d,
$h$    return round(public.crew_wages(v_crew, p_short) * public.running_cost_mult(v_player), 4);
$h$::text as h) t) as h_fleet_wage_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.fleet_wage(uuid,boolean,integer)'::regprocedure), E'\r', '') as d,
$h$  return round(public.crew_wages(v_crew, p_short) * public.running_cost_mult(v_player)
               * (1 - least(v_pct, 100) / 100.0), 4);$h$::text as h) t) as h_fleet_wage_2,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.stores_cost_terms(uuid)'::regprocedure), E'\r', '') as d,
$h$public.wc_num('provision_food_price'), public.running_cost_mult(p_player),
$h$::text as h) t) as h_stores_cost_terms_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('world.tax_rate(uuid,uuid)'::regprocedure), E'\r', '') as d,
$h$  if not public.city_treasury_on() then
    return v_col;
  end if;
$h$::text as h) t) as h_tax_rate_1,
  (to_regprocedure('public.ransom_take(bigint)') is not null and to_regprocedure('public.fleet_stock_at_cost(uuid)') is not null
   and to_regprocedure('public.home_port_of(uuid)') is not null and to_regprocedure('public.hq_at(uuid,uuid)') is not null
   and to_regprocedure('public.port_nation(uuid)') is not null and to_regprocedure('public.trade_tax_cut(uuid,numeric)') is not null
   and to_regprocedure('public.running_cost_mult(uuid)') is not null and to_regprocedure('public.influence_on()') is not null
   and to_regprocedure('world.price(uuid,uuid)') is not null and to_regprocedure('world.roll_raw(text,text)') is not null
   and to_regprocedure('voyage.rng(uuid,integer,text)') is not null and to_regprocedure('voyage.sea_at(double precision,double precision)') is not null
   and to_regprocedure('voyage.fleet_point(uuid,timestamp with time zone)') is not null and to_regprocedure('public.fleet_kind(uuid)') is not null
   and to_regprocedure('public.new_house(uuid,text,text,text,text,text,text,bigint,boolean)') is not null) as needs,
  (select jsonb_object_agg(c.key, c.value) from public.world_config c
    where c.key in ('ransom_share', 'home_tax_cut', 'wage_per_crew_day', 'running_cost_level', 'provision_food_price', 'provision_water_price', 'tax_rate_default',
                    'profit_tax_scale', 'tax_rate_max', 'tax_thirty_enabled', 'city_treasury_enabled', 'influence_enabled', 'economy_closed', 'hq_cities_enabled',
                    'trade_benefits_enabled', 'raid_companies_enabled', 'raid_company_title_min', 'attack_reach_nm', 'hazard_p_max')) as knobs,
  has_function_privilege('authenticated', 'public.fleet_wage(uuid,boolean,integer)', 'execute') as wage_client,
  (select jsonb_object_agg(s.size_tier, s.n) from (select p.size_tier, count(*) as n from public.ports p where p.kind = 'HARBOUR' group by 1) s) as sizes,
  (select jsonb_build_object('n', count(*), 'with_rate', count(m.tax_rate), 'lo', min(m.tax_rate), 'hi', max(m.tax_rate)) from public.port_mayor m) as mayors,
  (select jsonb_build_object('n', count(*), 'under_6h', count(*) filter (where pl.created_at > now() - interval '6 hours'))
     from public.players pl where not pl.is_npc and pl.retired_at is null) as companies;
commit;
