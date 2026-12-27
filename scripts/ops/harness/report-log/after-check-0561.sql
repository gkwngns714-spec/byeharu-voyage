-- AFTER 0561 (the Report is a voyage log). A PROD CHECK: read-only, ONE statement, the catalog only (the read itself is not called:
-- it answers the company signed in, and this session is none).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/report-log/after-check-0561.sql
-- GREEN: ok true. The read is there, STABLE, definer, for authenticated alone; the registry lists it once and resolves it; no client
-- write grant appeared.
begin transaction read only;
set local statement_timeout = '15s';
with f as (
  select p.oid, p.provolatile, p.prosecdef from pg_proc p where p.oid = to_regprocedure('world.report_log(timestamp with time zone,integer)')
), r as (
  select count(*) as n, bool_and(e.fn is not null) as resolved
    from public.client_rpc_entry_points() e
   where (e.schema_name, e.function_name, e.arg_types) = ('world', 'report_log', 'timestamptz, int')
)
select jsonb_build_object(
  'read_there', exists (select 1 from f),
  'stable_definer', coalesce((select f.provolatile = 's' and f.prosecdef from f), false),
  'authenticated_alone', coalesce((select has_function_privilege('authenticated', f.oid, 'execute')
                                      and not has_function_privilege('anon', f.oid, 'execute')
                                      and not has_function_privilege('service_role', f.oid, 'execute') from f), false),
  'registered_once', (select r.n = 1 and r.resolved from r),
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'ok', exists (select 1 from f)
        and coalesce((select f.provolatile = 's' and f.prosecdef and has_function_privilege('authenticated', f.oid, 'execute')
                         and not has_function_privilege('anon', f.oid, 'execute') and not has_function_privilege('service_role', f.oid, 'execute') from f), false)
        and (select r.n = 1 and r.resolved from r)
) as after_0561;
commit;
