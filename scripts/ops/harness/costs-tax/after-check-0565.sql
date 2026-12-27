-- AFTER 0565 (rarer pirates, real upkeep, a tax by city), at +1 and +30 minutes, and again 30 minutes after the owner lights EACH switch
-- (one at a time: each alters live play and gets its own window). A PROD CHECK: read-only, ONE statement, cheap.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/costs-tax/after-check-0565.sql
-- It reads the catalog, world_config, the last hour of public.events through its (kind, created_at) reading, the last hour of the ledger's
-- human rows of four kinds, and the arrivals beat's ring. No volatile function.
-- EXPECTED after the push: head 20260818000565; fns 9; every h_* 1 (each hunk's new text once); the three switches false; the eight
--   value knobs as written; probe_left 0; client_reach 0. Nothing else moves while the switches are dark.
-- EXPECTED once lit (compare each figure with the same read taken before the light):
--   raids_softened_enabled       raids_1h on players' fleets about half of before; ransom_1h well under before; no ransom above its trip's
--                                profit (a BATTLE_REPORT's `lost`, a voyage day's ransom_paid). The paired fight check still applies:
--                                scripts/ops/harness/raid/after-check.sh <start> <end>.
--   upkeep_real_enabled          wages_1h and stores_1h about 3 times before for the same sailing; no fleet of a player's laid up for wages.
--   city_tax_by_profit_enabled   tax_1h / profit_1h between 2.5 % and 25 % (it was about 0.7 % of her profit, systems-audit 1.3);
--                                tax_max_share never above 0.25.
--   beat: the mean and p95 of the arrivals beat as before the light. A rising beat, a ransom above a trip's profit, a tax share above
--   25 %, or a player's fleet stopped for wages is the sign to turn that switch off (QUICK rollback: the switch to false).
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  (select count(*) from unnest(array['public.raids_soft_on()', 'public.raid_spares(uuid,uuid,timestamp with time zone,numeric)',
            'public.raid_spares_fleet(uuid,uuid,timestamp with time zone)', 'public.trip_profit(uuid,uuid)', 'public.ransom_basis_at(bigint,bigint,numeric)',
            'public.ransom_basis(uuid)', 'public.upkeep_mult(uuid)', 'public.city_tax_own(uuid)', 'public.city_tax(uuid,uuid)']) f where to_regprocedure(f) is not null) as fns,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('raids_soft_on', 'raid_spares', 'raid_spares_fleet', 'trip_profit', 'ransom_basis_at', 'ransom_basis', 'upkeep_mult', 'city_tax_own', 'city_tax')
      and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))) as client_reach,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('voyage.hazard_roll(uuid,integer)'::regprocedure), E'\r', '') as d,
$h$    occurred := false;
    kind := null;
  end if;

  -- 0565 (raids_softened_enabled): a PIRATES day passes a player's company by (public.raid_spares): half of them by the day's own fourth
  -- stream (drawn only here, so the three above and every other day are what they were), and every one in her home sea on a voyage that
  -- sailed in her first hours. Her departure is frozen on the voyage: the roll still reads no clock.
  if kind = 'PIRATES' and public.raids_soft_on()
     and coalesce((select public.raid_spares(v.player_id, v_sea, v.departed_at, voyage.rng(p_voyage, p_day, 'spare'))
                     from public.voyages v where v.id = p_voyage), false) then
    occurred := false;
    kind := null;
  end if;

  return next;
end$h$::text as h) t) as h_hazard_roll_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.raid_target(uuid,timestamp with time zone)'::regprocedure), E'\r', '') as d,
$h$    continue when not exists (select 1 from public.ships s where s.fleet_id = r.id and s.durability > 0);
    continue when public.raids_soft_on() and public.raid_spares_fleet(r.id, p_pirate, p_now);   -- 0565: lit, half the pirates pass a player's fleet over, and all of them in her home sea in her first hours
$h$::text as h) t) as h_raid_target_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.raid_price(uuid)'::regprocedure), E'\r', '') as d,
$h$  -- 0565 (raids_softened_enabled): of public.ransom_basis, which is the cargo at cost held to her trip's profit while lit
  select public.ransom_take(public.ransom_basis(p_fleet))
$h$::text as h) t) as h_raid_price_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('voyage.settle(uuid,timestamp with time zone)'::regprocedure), E'\r', '') as d,
$h$        v_ransom := public.raid_ransom(v_pirate, f.player_id, public.ransom_basis(p_fleet));   -- 0565: the cargo at cost, held to her trip's profit while lit
$h$::text as h) t) as h_settle_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('voyage.settle(uuid,timestamp with time zone)'::regprocedure), E'\r', '') as d,
$h$        v_ransom := public.pirate_ransom(v_pirate, f.player_id, public.ransom_basis(p_fleet), null);   -- 0565: as above
$h$::text as h) t) as h_settle_2,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.raid_close(uuid,jsonb,timestamp with time zone)'::regprocedure), E'\r', '') as d,
$h$      v_gold := public.pirate_ransom(v_a, v_dp, public.ransom_basis(v_d), null);   -- 0565: the cargo at cost, held to her trip's profit while lit
$h$::text as h) t) as h_raid_close_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.fleet_wage(uuid,boolean,integer)'::regprocedure), E'\r', '') as d,
$h$    return round(public.crew_wages(v_crew, p_short) * public.running_cost_mult(v_player) * public.upkeep_mult(v_player), 4);   -- 0565 (upkeep_real_enabled): x upkeep_mult for a player's company
$h$::text as h) t) as h_fleet_wage_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.fleet_wage(uuid,boolean,integer)'::regprocedure), E'\r', '') as d,
$h$  return round(public.crew_wages(v_crew, p_short) * public.running_cost_mult(v_player) * public.upkeep_mult(v_player)   -- 0565
               * (1 - least(v_pct, 100) / 100.0), 4);$h$::text as h) t) as h_fleet_wage_2,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('public.stores_cost_terms(uuid)'::regprocedure), E'\r', '') as d,
$h$public.wc_num('provision_food_price'), public.running_cost_mult(p_player) * public.upkeep_mult(p_player),   -- 0565 (upkeep_real_enabled): x upkeep_mult for a player's company
$h$::text as h) t) as h_stores_cost_terms_1,
  (select (length(d) - length(replace(d, h, ''))) / length(h)
     from (select replace(pg_get_functiondef('world.tax_rate(uuid,uuid)'::regprocedure), E'\r', '') as d,
$h$  if not public.city_treasury_on() then
    return v_col;
  end if;
  -- 0565 (city_tax_by_profit_enabled): THE TAX BY CITY (public.city_tax): for a player's company and for the city's posted rate, 5-25 % of
  -- profit by the city's size (or its mayor's rate), half at her HQ city and in her own country, more abroad. Null (dark, a merchant
  -- house): the rule below, as it was.
  v_base := public.city_tax(p_port, p_player);
  if v_base is not null then
    return v_base;
  end if;
$h$::text as h) t) as h_tax_rate_1,
  (select jsonb_object_agg(c.key, c.value) from public.world_config c
    where c.key in ('raids_softened_enabled', 'raid_safe_hours', 'raid_company_pass', 'upkeep_real_enabled', 'upkeep_mult', 'city_tax_by_profit_enabled',
                    'city_tax_min', 'city_tax_size_step', 'city_tax_foreign', 'city_tax_max')) as knobs,
  (select count(*) from public.players p where p.company_name = 'Casa do Custo 0565') as probe_left,
  (select count(*) from public.events e join public.players pl on pl.id = e.player_id and not pl.is_npc
    where e.kind = 'BATTLE_REPORT' and e.created_at > now() - interval '1 hour' and (e.payload->>'raid')::boolean) as raids_1h,
  (select coalesce(jsonb_object_agg(k.kind, jsonb_build_object('n', k.n, 'coin', k.coin)), '{}'::jsonb)
     from (select l.kind, count(*) as n, -sum(l.ducats_delta) as coin
             from public.ledger l join public.players pl on pl.id = l.player_id and not pl.is_npc
            where l.created_at > now() - interval '1 hour' and l.kind in ('RANSOM', 'WAGES', 'PROVISION', 'TAX') group by 1) k) as paid_1h,
  (select jsonb_build_object('sales', count(*), 'profit', sum(greatest((e.payload->>'profit')::numeric, 0)), 'tax', sum((e.payload->>'tax')::numeric),
                             'tax_max_share', max(case when (e.payload->>'profit')::numeric >= 100 then round((e.payload->>'tax')::numeric / (e.payload->>'profit')::numeric, 4) end))
     from public.events e join public.players pl on pl.id = e.player_id and not pl.is_npc
    where e.kind = 'SOLD' and e.created_at > now() - interval '1 hour') as sold_1h,
  (select jsonb_build_object('beats', count(*), 'mean_ms', round(avg(b.ms)), 'p95_ms', round((percentile_cont(0.95) within group (order by b.ms))::numeric),
                             'errors', count(*) filter (where b.error is not null))
     from public.arrivals_beats b where b.at > now() - interval '5 minutes') as beat;
commit;
