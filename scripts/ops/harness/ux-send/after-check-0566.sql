-- 0566 AFTER (read only; one statement): the door and the read are live and granted as written, both among the client's entry points,
-- the three verbs untouched in their grants, the probe left nothing, and the beat. Run at +1 and +30 minutes. (The door writes no row of
-- its own: what it pays are ordinary HIRED / PROVISIONED / REPAIRING events of the three verbs, so its use is not counted here.)
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-send/after-check-0566.sql
-- Expected: head 20260818000566 (or later); door true; risk true; risk_stable true; entries 2; entry_hunk 1; verbs_closed true;
-- probe_left 0; beat_ms as before the deploy.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'door', has_function_privilege('authenticated', 'cmd.make_ready(uuid,text[],boolean)', 'execute')
          and not has_function_privilege('anon', 'cmd.make_ready(uuid,text[],boolean)', 'execute'),
  'risk', has_function_privilege('authenticated', 'world.course_risk(text[])', 'execute')
          and not has_function_privilege('anon', 'world.course_risk(text[])', 'execute'),
  'risk_stable', (select p.provolatile = 's' from pg_proc p where p.oid = 'world.course_risk(text[])'::regprocedure),
  'entries', (select count(*) from public.client_rpc_entry_points() e
               where ((e.schema_name = 'cmd' and e.function_name = 'make_ready') or (e.schema_name = 'world' and e.function_name = 'course_risk'))
                 and e.fn is not null),
  'entry_hunk', (select (length(d) - length(replace(d, $t$      ('cmd',         'make_ready',            'uuid, text[], boolean'),$t$, ''))) / length($t$      ('cmd',         'make_ready',            'uuid, text[], boolean'),$t$)
                   from (select replace(pg_get_functiondef('public.client_rpc_entry_points()'::regprocedure), E'\r', '') d) q),
  'verbs_closed', not has_function_privilege('authenticated', 'cmd.do_hire(uuid,jsonb)', 'execute')
                  and not has_function_privilege('authenticated', 'cmd.do_provision(uuid,jsonb)', 'execute')
                  and not has_function_privilege('authenticated', 'cmd.do_repair(uuid,jsonb)', 'execute'),
  'probe_left', (select count(*) from public.players p where p.company_name = 'Casa Pronta 0566'),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes')) as r;
rollback;
