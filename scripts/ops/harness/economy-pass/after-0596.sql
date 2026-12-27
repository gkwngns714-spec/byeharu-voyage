-- AFTER 0596 (read only, one statement): the three knobs as written, the column there, every standing job with its count, and the
-- week's most sold rows (what the stronger fall now bites on). Read once after the push and once 30 minutes on.
-- Expect: price_fall_half_share 0.3, price_fall_min_target 2000 (read it with the other knobs below), square_prices
--   [50000, 200000, 600000, 1500000, 4000000], job_runs_max 5, trips_column true, failed_job_runs_30m 0, the merchants as before.
-- Run (the file opens its own read-only transaction): npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/economy-pass/after-0596.sql
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_build_object(
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'knobs', (select jsonb_object_agg(c.key, c.value) from public.world_config c where c.key in ('price_fall_enabled', 'price_fall_half_share', 'price_fall_min_target', 'square_prices', 'job_runs_max')),
  'trips_column', exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'fleet_jobs' and c.column_name = 'trips'),
  'merchants', (select jsonb_build_object('houses', count(*), 'coin', sum(p.ducats), 'under_1000', count(*) filter (where p.ducats < 1000)) from public.players p where p.is_npc),
  'jobs', (select coalesce(jsonb_agg(jsonb_build_object('kind', j.kind, 'paused', j.paused_reason, 'trips', j.trips, 'runs', j.runs, 'last', j.last ->> 'sentence') order by j.since), '[]'::jsonb) from public.fleet_jobs j),
  'failed_job_runs_30m', (select count(*) from cron.job_run_details d where d.start_time > now() - interval '30 minutes' and d.status = 'failed'),
  'most_sold_this_week', (select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb)
                            from (select p.code as port, g.code as good, pg.week_sold, pg.stock_target,
                                         round(public.price_fall_now(pg.week_sold, pg.week_sold_from, pg.stock_target), 3) as pays_share
                                    from public.port_goods pg join public.ports p on p.id = pg.port_id join public.goods g on g.id = pg.good_id
                                   where pg.week_sold_from = public.week_start(now()) and pg.week_sold > 0
                                   order by pg.week_sold desc limit 12) t)
) as after_0596;
rollback;
