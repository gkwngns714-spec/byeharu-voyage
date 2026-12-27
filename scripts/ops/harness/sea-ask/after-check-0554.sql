-- 0554 AFTER (read only; one statement): the file is live as written and dark, its probe left nothing, and what the switch has done since
-- it was lit. Run at +1 minute after the deploy (dark: every count 0), then at +1 and +30 minutes after the owner's light.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/sea-ask/after-check-0554.sql
-- Expected: head 20260818000554 or later; doors true; cores_closed true; entries 2; probe_left 0; switch as the owner set it. Dark:
-- answers_kept {} and answered 0. Lit: answers_kept grows by a press; orders_kept may show FIGHT rows; answered counts the events her
-- standing answers took (state:by), and sea_money is the SEA_FIND / SEA_LOSS coin of the last 2 hours (the same money path as before).
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'switch', (select c.value from public.world_config c where c.key = 'sea_orders_enabled'),
  'doors', has_function_privilege('authenticated', 'cmd.sea_order(uuid,text,text)', 'execute') and not has_function_privilege('anon', 'cmd.sea_order(uuid,text,text)', 'execute')
           and has_function_privilege('authenticated', 'world.sea_orders(uuid,bigint,numeric)', 'execute') and not has_function_privilege('anon', 'world.sea_orders(uuid,bigint,numeric)', 'execute'),
  'cores_closed', not has_function_privilege('authenticated', 'public.raid_order_of(uuid)', 'execute') and not has_function_privilege('service_role', 'public.raid_order_of(uuid)', 'execute')
                  and not has_function_privilege('authenticated', 'public.sea_order_of(uuid,text)', 'execute') and not has_function_privilege('service_role', 'public.sea_order_of(uuid,text)', 'execute'),
  'entries', (select count(*) from public.client_rpc_entry_points() e where (e.schema_name, e.function_name) in (('cmd', 'sea_order'), ('world', 'sea_orders')) and e.fn is not null),
  'probe_left', (select count(*) from public.players p where p.company_name = 'Casa da Ordem 0554'),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'answers_kept', (select coalesce(jsonb_object_agg(q.k, q.n), '{}'::jsonb) from (select o.kind || ':' || o.option as k, count(*) as n from public.fleet_sea_orders o group by 1) q),
  'orders_kept', (select coalesce(jsonb_object_agg(q.raid_order, q.n), '{}'::jsonb) from (select o.raid_order, count(*) as n from public.fleet_raid_orders o group by 1) q),
  'answered', (select coalesce(jsonb_object_agg(q.k, q.n), '{}'::jsonb)
                 from (select c.state || ':' || coalesce(c.decided_by, '-') as k, count(*) as n from public.sea_choices c group by 1) q),
  'sea_money', (select coalesce(jsonb_object_agg(q.kind, q.total), '{}'::jsonb)
                  from (select e.payload->>'by' as kind, sum((e.payload->>'amount')::bigint) as total from public.events e
                         where e.kind = 'SEA_CHOICE' and e.created_at > now() - interval '2 hours' group by 1) q)) as r;
rollback;
