-- BEFORE 0596 (read only, one statement, the catalog and three small tables): the bodies this file cuts are the ones it was written
-- against, the knobs as they stand, the standing jobs that will get five more runs, and who holds a square.
-- Expect: the three hunk_*_once 1, applied_already false, price_fall_half_share 1, price_fall_min_target 400, square_prices
--   [50000, 100000, 200000, 400000, 800000], no job_runs_max.
-- Run (the file opens its own read-only transaction): npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/economy-pass/before-0596.sql
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_build_object(
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'hunk_plan_once', (select (length(d) - length(replace(d, E'  v_s := public.job_keep(p_fleet);\n', ''))) / length(E'  v_s := public.job_keep(p_fleet);\n')
                       from (select replace(pg_get_functiondef('public.fleet_job_plan(uuid)'::regprocedure), E'\r', '') as d) x),
  'hunk_open_once', (select (length(d) - length(replace(d, '       set runs = j.runs + 1, next_at = null, paused_reason = null,', ''))) / length('       set runs = j.runs + 1, next_at = null, paused_reason = null,')
                       from (select replace(pg_get_functiondef('public.fleet_job_open(uuid,jsonb)'::regprocedure), E'\r', '') as d) x),
  'hunk_set_once', (select (length(d) - length(replace(d, '        next_at = null, paused_reason = null, last = null, last_plan = null;', ''))) / length('        next_at = null, paused_reason = null, last = null, last_plan = null;')
                      from (select replace(pg_get_functiondef('public.fleet_job_set_for(uuid,uuid,text,jsonb)'::regprocedure), E'\r', '') as d) x),
  'applied_already', to_regprocedure('public.job_runs_max()') is not null,
  'knobs', (select jsonb_object_agg(c.key, c.value) from public.world_config c
             where c.key in ('price_fall_enabled', 'price_fall_half_share', 'price_fall_min_target', 'price_fall_floor', 'price_fall_power', 'square_prices',
                             'fleet_jobs_enabled', 'job_runs_max', 'assign_home_enabled', 'game_day_seconds', 'daily_cap_fraction')),
  'merchants', (select jsonb_build_object('houses', count(*), 'coin', sum(p.ducats), 'under_1000', count(*) filter (where p.ducats < 1000)) from public.players p where p.is_npc),
  'jobs', (select coalesce(jsonb_agg(jsonb_build_object('kind', j.kind, 'paused', j.paused_reason, 'runs', j.runs, 'since', j.since) order by j.since), '[]'::jsonb) from public.fleet_jobs j),
  'squares_held', (select coalesce(jsonb_agg(jsonb_build_object('squares', s.n, 'companies', s.c) order by s.n), '[]'::jsonb)
                     from (select x.n, count(*) as c from (select cs.player_id, count(*) as n from public.company_squares cs group by cs.player_id) x group by x.n) s)
) as before_0596;
rollback;
