-- 0548 AFTER (read only; one statement): the door is live and granted as written, the probe left nothing, and what has been sold from Storage
-- since. Run at +1 and +30 minutes.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/sell-fixes/after-check-0548.sql
-- Expected: head 20260818000548; door true; entry true; body_closed true; probe_left 0. sold_from_storage: the sales since the deploy (0 until a
-- company presses Sell in HQ's Storage), each with its total; none with a fleet.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'door', has_function_privilege('authenticated', 'cmd.sell_stored(uuid,uuid,numeric,boolean)', 'execute')
          and not has_function_privilege('anon', 'cmd.sell_stored(uuid,uuid,numeric,boolean)', 'execute'),
  'entry', exists (select 1 from public.client_rpc_entry_points() e where e.schema_name = 'cmd' and e.function_name = 'sell_stored' and e.fn is not null),
  'body_closed', not has_function_privilege('authenticated', 'public.storage_sale_for(uuid,uuid,uuid,numeric)', 'execute')
                 and not has_function_privilege('service_role', 'public.storage_sale_for(uuid,uuid,uuid,numeric)', 'execute'),
  'probe_left', (select count(*) from public.players p where p.company_name in ('Casa Armazem 0548', 'Casa Vazia 0548')),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'sold_from_storage', (select coalesce(jsonb_agg(jsonb_build_object('at', e.created_at, 'port', e.payload->>'port', 'good', e.payload->>'good', 'qty', e.payload->'qty',
                                 'total', e.payload->'total', 'tax', e.payload->'tax', 'fleet', e.payload->'fleet') order by e.created_at), '[]'::jsonb)
                          from public.events e
                         where e.kind = 'SOLD' and e.created_at > now() - interval '2 hours' and e.payload->>'from' = 'storage')) as r;
rollback;
