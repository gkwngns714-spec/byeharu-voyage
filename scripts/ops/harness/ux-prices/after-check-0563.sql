-- 0563 AFTER (read only; one statement): the file is live as written and dark, its probe left nothing, and what the switch has done since
-- it was lit. Run at +1 minute after the deploy (dark: every count 0), then at +1 and +30 minutes after the light.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-prices/after-check-0563.sql
-- Expected: head 20260818000563 or later; doors true; cores_closed true; entries 3; hunks 2; probe_left 0; switch as set. Dark: seen
-- rows 0. Lit: `seen` grows with company arrivals and departures only (under 200 rows a note; about 122 notes a day on 2026-12-07), no
-- row older than keep_days after a company's next call, `per_company_max` under about 2,000, and the beat as it was before the light.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'switch', (select c.value from public.world_config c where c.key = 'seen_prices_enabled'),
  'knobs', (select jsonb_object_agg(c.key, c.value) from public.world_config c where c.key in ('seen_price_cities', 'seen_price_keep_days', 'pin_cap')),
  'doors', has_function_privilege('authenticated', 'world.good_prices(uuid,uuid,text)', 'execute') and not has_function_privilege('anon', 'world.good_prices(uuid,uuid,text)', 'execute')
           and has_function_privilege('authenticated', 'world.pins()', 'execute') and not has_function_privilege('anon', 'world.pins()', 'execute')
           and has_function_privilege('authenticated', 'cmd.pin_good(uuid,boolean)', 'execute') and not has_function_privilege('anon', 'cmd.pin_good(uuid,boolean)', 'execute'),
  'cores_closed', not has_function_privilege('authenticated', 'public.seen_prices_mark(uuid,uuid,timestamp with time zone)', 'execute')
                  and not has_function_privilege('service_role', 'public.seen_prices_mark(uuid,uuid,timestamp with time zone)', 'execute')
                  and not has_function_privilege('authenticated', 'public.price_light(uuid)', 'execute') and not has_function_privilege('authenticated', 'public.price_shown(uuid,uuid)', 'execute')
                  and not has_table_privilege('authenticated', 'public.seen_prices', 'select') and not has_table_privilege('authenticated', 'public.company_pins', 'select'),
  'entries', (select count(*) from public.client_rpc_entry_points() e
               where (e.schema_name, e.function_name) in (('world', 'good_prices'), ('world', 'pins'), ('cmd', 'pin_good')) and e.fn is not null),
  'hunks', (select count(*) from (values ('voyage.settle(uuid,timestamp with time zone)'), ('voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)')) f(fn)
             where position('public.seen_prices_mark(' in pg_get_functiondef(f.fn::regprocedure)) > 0),
  'probe_left', (select count(*) from public.players p where p.company_name in ('Casa dos Precos 0563', 'Casa Alheia 0563')),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'beat_p95_ms', (select round((percentile_cont(0.95) within group (order by b.ms))::numeric) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'seen', (select jsonb_build_object('rows', count(*), 'companies', count(distinct s.player_id), 'harbours', count(distinct s.port_id),
                                     'newest', max(s.seen_at), 'oldest', min(s.seen_at),
                                     'noted_last_hour', count(*) filter (where s.seen_at > now() - interval '1 hour'))
             from public.seen_prices s),
  'per_company_max', (select coalesce(max(q.n), 0) from (select count(*) as n from public.seen_prices s group by s.player_id) q),
  'table_kb', (select (c.relpages::bigint * 8) from pg_class c where c.oid = 'public.seen_prices'::regclass),
  'pins', (select jsonb_build_object('rows', count(*), 'companies', count(distinct k.player_id)) from public.company_pins k)) as r;
rollback;
