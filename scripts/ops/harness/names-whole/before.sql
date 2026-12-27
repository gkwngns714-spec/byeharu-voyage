-- 0537 NAMES ARE WHOLE, BEFORE. A PROD CHECK: read-only, ONE statement, the gate first.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/names-whole/before.sql
-- Expect: head 20260818000536; cut {fleets 7, routes 7} (14 rows, measured 2026-11-30); over_24 0; the checks at 24; long_tx 0.
begin transaction read only;
set local statement_timeout = '15s';
select json_build_object(
  'at', now(),
  'gate', json_build_object(
    'beat_mean_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
    'io_waiting', (select count(*) from pg_stat_activity a where a.pid <> pg_backend_pid() and a.wait_event_type = 'IO' and a.state = 'active')),
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'cut', json_build_object(
    'fleets', (select count(*) from public.fleets where name in ('Droga Sanlucar de Barram', 'Course Kingston upon Hul', 'Voyage Kingston upon Hul')),
    'routes', (select count(*) from public.standing_routes where name in ('Droga Sanlucar de Barram', 'Course Kingston upon Hul', 'Voyage Kingston upon Hul'))),
  'over_24', (select count(*) from public.fleets where length(btrim(name)) > 24) + (select count(*) from public.standing_routes where length(btrim(name)) > 24),
  'checks', (select json_agg(pg_get_constraintdef(c.oid)) from pg_constraint c where c.conname in ('fleets_name_check', 'standing_routes_name_length')),
  'long_tx', (select count(*) from pg_stat_activity a where a.pid <> pg_backend_pid() and a.state <> 'idle' and a.xact_start < now() - interval '4 seconds' and a.backend_type = 'client backend'));
rollback;
