-- GROWTH-FAST, BEFORE 0556 (owner row 403). A PROD CHECK: read-only, ONE statement, cheap (world_config by key, the catalog, three
-- small counts by index: house_room, hull_orders, players that are not merchants).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/growth-fast/before-0556.sql
-- WANT before the deploy: head 20260818000555 (0552-0555 are before it in the queue); fleet_room_prices [60000, 1000000]; fleet_room_levels [3, 6]; fleet_max 2;
--   fleet_hard_max 6; works_coupon_day 0.018; no starter_fleet_* knob; every function true; bought_room as it is (one company, one FLEET step and one SHIP step, on 2026-12-07).
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_build_object(
  'head', (select max(m.version) from supabase_migrations.schema_migrations m),
  'knobs', (select jsonb_object_agg(c.key, c.value) from public.world_config c
             where c.key in ('fleet_room_prices', 'fleet_room_levels', 'fleet_max', 'fleet_hard_max', 'fleet_room_bite', 'ship_room_prices',
                             'works_coupon_day', 'dividend_hourly_enabled', 'yard_order_enabled', 'yard_order_fee_pct',
                             'yard_order_minutes_per_hour', 'starter_fleet_enabled', 'starter_fleet_price', 'starter_fleet_class',
                             'fleet_ship_base', 'fleet_ship_top', 'economy_closed', 'time_compression')),
  'functions', (select jsonb_object_agg(f, to_regprocedure(f) is not null)
                  from unnest(array['public.fleet_room_caps(uuid)', 'public.buy_room_for(uuid,text)', 'world.house_room()',
                                    'public.commission_ship(uuid,uuid,text,text,boolean,boolean,uuid)', 'public.form_fleet(uuid,text,uuid)',
                                    'public.pay_city(uuid,uuid,text,bigint,uuid)', 'world.building_yard(uuid)',
                                    'public.coupon_day_of(uuid,uuid,numeric)', 'public.client_rpc_entry_points()']) f),
  'bought_room', (select coalesce(jsonb_agg(jsonb_build_object('kind', h.kind, 'steps', h.steps, 'houses', h.n)), '[]'::jsonb)
                    from (select r.kind, r.steps, count(*) as n from public.house_room r group by r.kind, r.steps) h),
  'open_orders', (select count(*) from public.hull_orders o where o.launched_at is null),
  'players', (select count(*) from public.players p where not p.is_npc),
  'players_one_fleet', (select count(*) from public.players p where not p.is_npc
                           and (select count(*) from public.fleets f where f.player_id = p.id) = 1)
) as growth_fast_before;
commit;
