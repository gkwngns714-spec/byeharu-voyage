-- READS-FAST 1: what PostgREST's HQ reads cost on prod (pg_stat_statements, top level), and whether each is STABLE. A PROD CHECK: read-only, ONE
-- statement, the statistics views and the catalog alone.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/reads-fast/stmts.sql
begin transaction read only;
set local statement_timeout = '15s';
select jsonb_build_object(
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'settings', (select jsonb_object_agg(n, current_setting(n, true)) from unnest(array['track_functions', 'pg_stat_statements.track', 'plan_cache_mode', 'jit']) n),
  'since', (select stats_reset from extensions.pg_stat_statements_info),
  'rpc', (select jsonb_agg(x order by x.total_s desc) from (
            select substring(s.query from '"(?:world|public)"\."([a-z_0-9]+)"') as fn, sum(s.calls) as calls,
                   round((sum(s.total_exec_time) / greatest(sum(s.calls), 1))::numeric) as mean_ms, round(max(s.max_exec_time)::numeric) as max_ms,
                   round((sum(s.total_exec_time) / 1000)::numeric) as total_s, round((sum(s.shared_blks_hit + s.shared_blks_read) / greatest(sum(s.calls), 1))::numeric) as blks
              from extensions.pg_stat_statements s
             where s.query like '%pgrst_call%' and s.query ~ '"(world|public)"\."'
             group by 1 order by sum(s.total_exec_time) desc limit 30) x),
  'vol', (select jsonb_object_agg(p.oid::regprocedure::text, p.provolatile::text || case when p.prosecdef then '+def' else '' end || ':' || l.lanname)
            from pg_proc p join pg_language l on l.oid = p.prolang
           where p.pronamespace in ('world'::regnamespace, 'public'::regnamespace)
             and p.proname in ('hq_board', 'hq_board_for', 'building_yard', 'fleets', 'player', 'market', 'sea_zone_map', 'best_sales', 'sea_conditions', 'levels', 'workers', 'town_hall'))
) as r;
rollback;
