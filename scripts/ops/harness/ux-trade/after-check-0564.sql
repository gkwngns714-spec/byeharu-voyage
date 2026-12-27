-- 0564 AFTER (read only; one statement): the door is live and granted as written, world.usual_mid is server only, world.market carries
-- the hunk, the probe left nothing, and the beat. Run at +1 and +30 minutes. (The door writes no row of its own: a basket's sales and
-- buys are ordinary SOLD / BOUGHT events, so its use is not counted here; no screen calls it until Trade's two faces ship.)
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/ux-trade/after-check-0564.sql
-- Expected: head 20260818000564 (or later); door true; entry true; usual_closed true; market_usual 1; runner_trip 1; basket_kept true; probe_left 0;
-- beat_ms as before the deploy.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'door', has_function_privilege('authenticated', 'cmd.trade_each(uuid,jsonb,integer,boolean)', 'execute')
          and not has_function_privilege('anon', 'cmd.trade_each(uuid,jsonb,integer,boolean)', 'execute'),
  'entry', exists (select 1 from public.client_rpc_entry_points() e where e.schema_name = 'cmd' and e.function_name = 'trade_each' and e.fn is not null),
  'usual_closed', not has_function_privilege('authenticated', 'world.usual_mid(numeric,numeric,numeric,numeric,numeric,integer,numeric,numeric,numeric,numeric)', 'execute')
                  and not has_function_privilege('anon', 'world.usual_mid(numeric,numeric,numeric,numeric,numeric,integer,numeric,numeric,numeric,numeric)', 'execute')
                  and not has_function_privilege('service_role', 'world.usual_mid(numeric,numeric,numeric,numeric,numeric,integer,numeric,numeric,numeric,numeric)', 'execute'),
  'market_usual', (select (length(d) - length(replace(d, $t$'usual', world.usual_mid($t$, ''))) / length($t$'usual', world.usual_mid($t$)
                     from (select replace(pg_get_functiondef('world.market(uuid)'::regprocedure), E'\r', '') d) q),
  'runner_trip', (select (length(d) - length(replace(d, $t$'trip_net', v_r->'trip_net'$t$, ''))) / length($t$'trip_net', v_r->'trip_net'$t$)
                    from (select replace(pg_get_functiondef('cmd.run_manifest(uuid,jsonb)'::regprocedure), E'\r', '') d) q),
  'basket_kept', has_function_privilege('authenticated', 'cmd.trade_basket(uuid,jsonb,integer)', 'execute')
                 and has_function_privilege('authenticated', 'cmd.preview_basket(uuid,jsonb)', 'execute'),
  'probe_left', (select count(*) from public.players p where p.company_name = 'Casa Cesto 0564'),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes')) as r;
rollback;
