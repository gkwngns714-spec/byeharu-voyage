-- BEFORE AND AFTER THE TURN OF 0611 (read only; the lead runs it: once before Monday's turn, once after it, once a week on).
-- How many market shelves stand over their depth, what the turn will lift or empty, and the merchants' count and coin beside it.
-- Reads public.port_goods once (about 160,000 rows, no join to any history, ledger or event), public.goods, public.world_config and
-- public.players' merchants. Expect after the turn: over_2 0, under_floor 0; a week on: over_2 says how fast the houses fill them again.
-- Run: npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/money-pace/prod-shelves.sql
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_build_object(
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'week', public.week_start(now()),
  'knobs', (select jsonb_object_agg(c.key, c.value) from public.world_config c where c.key in ('week_list_floor', 'week_shelf_over', 'price_band_lo', 'glut_max')),
  'shelves', (select jsonb_build_object(
                'rows', count(*),
                'over_2', count(*) filter (where pg.stock > pg.stock_target * 2),
                'over_5', count(*) filter (where pg.stock > pg.stock_target * 5),
                'over_20', count(*) filter (where pg.stock > pg.stock_target * 20),
                'units_over_2', round(coalesce(sum(pg.stock - pg.stock_target * 2) filter (where pg.stock > pg.stock_target * 2), 0)),
                'under_floor', count(*) filter (where pg.list_mid < round(g.base_value * pg.haul * 0.65, 4)),
                'under_floor_offered', count(*) filter (where pg.list_mid < round(g.base_value * pg.haul * 0.65, 4) and pg.production_rate > 0))
                from public.port_goods pg join public.goods g on g.id = pg.good_id),
  'merchants', (select jsonb_build_object('houses', count(*), 'coin', sum(p.ducats), 'under_1000', count(*) filter (where p.ducats < 1000)) from public.players p where p.is_npc)
) as prod_shelves;
rollback;
