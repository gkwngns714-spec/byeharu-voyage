-- PROD CHECK for 0588 (the game says when it is unwell). Read only, ONE statement, cheap: the catalog, and public.health_at twice (a
-- STABLE function: the ring of 3,600 rows, the newest 2,000 cron runs by primary key, one max(id)). No game table is scanned.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/health-ping/prod-check-0588.sql
-- BEFORE the push: head 0585 or later, door_there false (nothing else is read then; `now` and `ahead` are null).
-- AFTER the push, expect:
--   head 20260818000588 (or later); door_there and read_there true; both_stable_definers true;
--   door_anon true; door_authenticated false; door_service false; read_any_client false; writers 0; registered 0;
--   anon_reads_reports false; probe_left 0;
--   now    {"ok": true, "clock_ok": true, "cron_failed": 0, "reports_mark": <the highest report id>}   (the clock is wound again)
--   ahead  {"ok": false, "clock_ok": false, "cron_failed": 0, ...}   the same reading asked for tomorrow: a stopped clock reads not ok
-- If `now` says cron_failed above 0, read which with scripts/ops/health.sh ("cron: last 15 min per job"): the alert will fire for it.
begin transaction read only;
set local statement_timeout = '15s';
select
  (select max(version) from supabase_migrations.schema_migrations) as head,
  to_regprocedure('public.health_ping()') is not null as door_there,
  to_regprocedure('public.health_at(timestamp with time zone)') is not null as read_there,
  (select count(*) = 2 from pg_proc p
    where p.oid in (to_regprocedure('public.health_ping()'), to_regprocedure('public.health_at(timestamp with time zone)'))
      and p.provolatile = 's' and p.prosecdef and p.proconfig = array['search_path=public, pg_temp']) as both_stable_definers,
  (select has_function_privilege('anon', p.oid, 'execute') from pg_proc p where p.oid = to_regprocedure('public.health_ping()')) as door_anon,
  (select has_function_privilege('authenticated', p.oid, 'execute') from pg_proc p where p.oid = to_regprocedure('public.health_ping()')) as door_authenticated,
  (select has_function_privilege('service_role', p.oid, 'execute') from pg_proc p where p.oid = to_regprocedure('public.health_ping()')) as door_service,
  (select has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute')
          or has_function_privilege('service_role', p.oid, 'execute')
     from pg_proc p where p.oid = to_regprocedure('public.health_at(timestamp with time zone)')) as read_any_client,
  (select count(*) from public.client_executable_writers()) as writers,
  (select count(*) from public.client_rpc_entry_points() e where e.function_name in ('health_ping', 'health_at')) as registered,
  has_table_privilege('anon', 'public.problem_reports', 'select') as anon_reads_reports,
  (select count(*) from public.problem_reports r where r.sender_key = 'probe-0588') as probe_left,
  (select public.health_at(now()) where to_regprocedure('public.health_at(timestamp with time zone)') is not null) as now,
  (select public.health_at(now() + interval '1 day') where to_regprocedure('public.health_at(timestamp with time zone)') is not null) as ahead;
commit;
