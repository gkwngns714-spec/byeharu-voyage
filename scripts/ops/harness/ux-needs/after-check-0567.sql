-- 0567 AFTER (read only; one statement): the read is live and granted as written, the probe left nothing, and the beat is as before.
-- Run at +1 and +30 minutes.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-needs/after-check-0567.sql
-- Expected: head 20260818000567 (or later); read true; entries 1; read_stable true; knob 60; probe_left 0; beat_ms as before the deploy.
-- `asked`: how often the read is called and what a call costs, from pg_stat_user_functions when the project tracks functions (null
-- when it does not): once its client is live, expect about one call a company a minute at most, a few ms each.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'read', has_function_privilege('authenticated', 'world.needs_me()', 'execute') and not has_function_privilege('anon', 'world.needs_me()', 'execute'),
  'entries', (select count(*) from public.client_rpc_entry_points() e
               where (e.schema_name, e.function_name) = ('world', 'needs_me') and e.fn is not null),
  'read_stable', (select p.provolatile = 's' from pg_proc p where p.oid = 'world.needs_me()'::regprocedure),
  'knob', (select c.value from public.world_config c where c.key = 'needs_stale_wait_minutes'),
  'probe_left', (select count(*) from public.players p where p.company_name in ('Casa Aviso 0567', 'Casa Alheia 0567')),
  'asked', (select jsonb_build_object('calls', f.calls, 'mean_ms', round((f.total_time / nullif(f.calls, 0))::numeric, 2))
              from pg_stat_user_functions f where f.schemaname = 'world' and f.funcname = 'needs_me'),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes')) as r;
rollback;
