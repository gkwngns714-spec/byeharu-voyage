-- 0597 AFTER (read only; one statement): the file is live as written, its probe left nothing, and what storms have done since. Run at
-- +1 minute after the deploy, then at +30 minutes and the next day.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/storm-ahead/after-check-0597.sql
-- Expected: head 20260818000597 or later; knobs {trip_min_s 0, appear_at 0, chance 0.15, stake_pct 0.2, stake_max 100000, stake_min 200,
-- keep_days 3, storm_only true, after_sales 6, full_s 450} and sea_dues_share 0.5; door true; cores_closed true; entries 1; probe_left 0; table true; beat_ms as before
-- the push (no beat step was added). storms: the events set since the push by state and who decided (order: her standing answer stood;
-- you: she pressed at sea; default: none), all of kind storm; sea_money: the coin of the last 24 hours by option and end; dues: the
-- coin waiting for companies' next sales (told: taken, not yet in a trip figure; owed: not yet paid). A handful of rows at most.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'knobs', (select jsonb_object_agg(c.key, c.value) from public.world_config c where c.key like 'sea\_choices\_%' and c.key <> 'sea_choices_enabled'),
  'sea_choices', (select c.value from public.world_config c where c.key = 'sea_choices_enabled'),
  'sea_dues_share', (select c.value from public.world_config c where c.key = 'sea_dues_share'),
  'sea_orders', (select c.value from public.world_config c where c.key = 'sea_orders_enabled'),
  'door', has_function_privilege('authenticated', 'world.sea_orders(uuid,bigint,text,text)', 'execute') and not has_function_privilege('anon', 'world.sea_orders(uuid,bigint,text,text)', 'execute')
          and to_regprocedure('world.sea_orders(uuid,bigint,numeric)') is null,
  'cores_closed', not has_function_privilege('authenticated', 'public.storm_level(uuid,uuid)', 'execute') and not has_function_privilege('service_role', 'public.storm_level(uuid,uuid)', 'execute')
                  and not has_function_privilege('authenticated', 'public.storm_ready(uuid)', 'execute') and not has_function_privilege('service_role', 'public.storm_ready(uuid)', 'execute'),
  'entries', (select count(*) from public.client_rpc_entry_points() e where (e.schema_name, e.function_name, e.arg_types) = ('world', 'sea_orders', 'uuid, bigint, text, text') and e.fn is not null),
  'table', to_regclass('public.sea_dues') is not null and not has_table_privilege('authenticated', 'public.sea_dues', 'select'),
  'probe_left', (select count(*) from public.players p where p.company_name = 'Casa da Borrasca 0597'),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'storms', (select coalesce(jsonb_object_agg(q.k, q.n), '{}'::jsonb)
               from (select c.kind || ':' || c.state || ':' || coalesce(c.decided_by, '-') as k, count(*) as n from public.sea_choices c group by 1) q),
  'sea_money', (select coalesce(jsonb_object_agg(q.k, q.total), '{}'::jsonb)
                  from (select (e.payload->>'option') || ':' || (e.payload->>'good') || ':' || (e.payload->>'by') as k, sum((e.payload->>'amount')::bigint) as total from public.events e
                         where e.kind = 'SEA_CHOICE' and e.created_at > now() - interval '24 hours' group by 1) q),
  'dues', (select jsonb_build_object('companies', count(*), 'told', coalesce(sum(d.told), 0), 'owed', coalesce(sum(d.owed), 0)) from public.sea_dues d where d.told <> 0 or d.owed > 0),
  'answers_kept', (select coalesce(jsonb_object_agg(q.k, q.n), '{}'::jsonb) from (select o.kind || ':' || o.option as k, count(*) as n from public.fleet_sea_orders o group by 1) q)) as r;
rollback;
