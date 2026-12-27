-- FIRST-CARGO, BEFORE 0569 (the gameplay plan of 2026-12-07, row "First cargo, not a quest"). A PROD CHECK: read-only, ONE statement,
-- cheap (world_config by key, the catalog, one pass over public.players: about 1,470 rows, merchants included).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/first-cargo/before-0569.sql
-- WANT before the deploy: head 20260818000568 (0568, PR #971, goes first); no first_cargo_* knob; column false; every function true;
--   found_house_hunk 1 and registry_hunk 1 (each anchor once in the live body); starting_ducats 40000; city_treasury_enabled and
--   economy_closed as the queue records them (lit: her coin goes into Lisbon's purse); signups_7d the companies founded in the week
--   (0 on 2026-12-06).
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_build_object(
  'head', (select max(m.version) from supabase_migrations.schema_migrations m),
  'knobs', (select coalesce(jsonb_object_agg(c.key, c.value), '{}'::jsonb) from public.world_config c
             where c.key in ('first_cargo_enabled', 'first_cargo_purse_share', 'first_cargo_max_seconds', 'starting_ducats',
                             'city_treasury_enabled', 'economy_closed', 'first_hour_enabled', 'buy_tax_enabled', 'time_compression')),
  'column', exists (select 1 from information_schema.columns c
                     where c.table_schema = 'public' and c.table_name = 'players' and c.column_name = 'first_cargo'),
  'functions', (select jsonb_object_agg(f, to_regprocedure(f) is not null)
                  from unnest(array['cmd.found_house(text,text)', 'public.new_house(uuid,text,text,text,text,text,text,bigint,boolean)',
                                    'world.best_sales(uuid,uuid)', 'cmd.do_buy(uuid,jsonb)', 'public.pay_city(uuid,uuid,text,bigint,uuid)',
                                    'public.fleet_cargo_qty(uuid,text)', 'public.client_rpc_entry_points()', 'world.starter_fleet(uuid)',
                                    'public.first_cargo_load(uuid)', 'world.first_cargo()']) f),
  'found_house_hunk', (select (length(d) - length(replace(d, h, ''))) / length(h)
                         from (select replace(pg_get_functiondef('cmd.found_house(text,text)'::regprocedure), E'\r', '') as d,
                                      E'  return jsonb_build_object(\n    ''ok'', true,\n    ''player_id'', v_player,' as h) t),
  'registry_hunk', (select (length(d) - length(replace(d, h, ''))) / length(h)
                      from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') as d,
                                   $$      ('cmd',         'buy_starter_fleet',   'uuid'),$$ as h) t),
  'companies', (select count(*) from public.players p where not p.is_npc),
  'signups_7d', (select count(*) from public.players p where not p.is_npc and p.created_at > now() - interval '7 days')
) as first_cargo_before;
commit;
