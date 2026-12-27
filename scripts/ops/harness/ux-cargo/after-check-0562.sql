-- 0562 AFTER (read only; one statement): the read and the door are live and granted as written, the probe left nothing, and what has been
-- moved between fleets since. Run at +1 and +30 minutes.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-cargo/after-check-0562.sql
-- Expected: head 20260818000562 (or later); read true; door true; entries 2; body_closed true; read_stable true; probe_left 0; beat_ms as
-- before the deploy. moved: the moves since the deploy (none until the Cargo tab lands: no face calls the door yet).
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'read', has_function_privilege('authenticated', 'world.cargo()', 'execute') and not has_function_privilege('anon', 'world.cargo()', 'execute'),
  'door', has_function_privilege('authenticated', 'cmd.move_cargo(uuid,uuid,uuid,numeric)', 'execute')
          and not has_function_privilege('anon', 'cmd.move_cargo(uuid,uuid,uuid,numeric)', 'execute'),
  'entries', (select count(*) from public.client_rpc_entry_points() e
               where (e.schema_name, e.function_name) in (('world', 'cargo'), ('cmd', 'move_cargo')) and e.fn is not null),
  'body_closed', not has_function_privilege('authenticated', 'public.cargo_move_for(uuid,uuid,uuid,uuid,numeric)', 'execute')
                 and not has_function_privilege('service_role', 'public.cargo_move_for(uuid,uuid,uuid,uuid,numeric)', 'execute'),
  'read_stable', (select p.provolatile = 's' from pg_proc p where p.oid = 'world.cargo()'::regprocedure),
  'probe_left', (select count(*) from public.players p where p.company_name in ('Casa Carga 0562', 'Casa Alheia 0562')),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'moved', (select coalesce(jsonb_agg(jsonb_build_object('at', e.created_at, 'port', e.payload->>'port', 'good', e.payload->>'good', 'qty', e.payload->'qty',
                                 'from', e.payload->>'from', 'to', e.payload->>'to') order by e.created_at), '[]'::jsonb)
              from public.events e
             where e.kind = 'CARGO_MOVED' and e.created_at > now() - interval '2 hours')) as r;
rollback;
