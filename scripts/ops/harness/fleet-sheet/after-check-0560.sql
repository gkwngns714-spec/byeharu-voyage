-- 0560 AFTER (read only; one statement): the file is live as written and its probe left nothing. Run at +1 minute after the deploy.
-- The read changes no play: there is no switch to light and nothing to watch but the beat.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/fleet-sheet/after-check-0560.sql
-- Expected: head 20260818000560 or later; door true; stable true; entry 1; probe_left 0; beat_ms as before the deploy.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'door', has_function_privilege('authenticated', 'world.fleet_hold(uuid)', 'execute') and not has_function_privilege('anon', 'world.fleet_hold(uuid)', 'execute')
          and not has_function_privilege('service_role', 'world.fleet_hold(uuid)', 'execute'),
  'stable', (select p.provolatile = 's' from pg_proc p where p.oid = 'world.fleet_hold(uuid)'::regprocedure),
  'entry', (select count(*) from public.client_rpc_entry_points() e where (e.schema_name, e.function_name) = ('world', 'fleet_hold') and e.fn is not null),
  'probe_left', (select count(*) from public.players p where p.company_name = 'Casa do Porao 0560')
                + (select count(*) from public.orders o where o.raw_text like '%(0560 probe)'),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes')) as r;
rollback;
