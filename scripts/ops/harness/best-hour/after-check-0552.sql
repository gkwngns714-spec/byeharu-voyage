-- 0552 AFTER (read only; one statement): the hunks are live, and ONE HQ read of the owner's company (JOOHOON HA), profiled: her identity and function
-- tracking set for this transaction alone. world.hq_board is STABLE; nothing is written; ROLLBACK. Run once at +5 minutes, with the gate green
-- (and again at +30 only if the first read was cut by a slow beat).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/best-hour/after-check-0552.sql
-- BEFORE 0552 (2026-12-07, head 0547, docs/dev-log/2026-12-06-reads-fast-2.md): one HQ read ~1,550 ms warm; public.run_day and public.job_trip asked
--   once a trade card (the day's figure).
-- EXPECTED AFTER: live true; trip_rate true (every trade card's score is its profit x 3600 over its seconds); ordered true; unfit an array (empty
--   while her fleets can sail; a fleet short of crew or with her flagship's hull at nought is named there and has no trade card: unfit_priced 0);
--   public.run_day and public.job_trip absent from fns (0 calls); ms no more than before.
begin transaction read only;
set local statement_timeout = '15s';
set local track_functions = 'all';
with who as materialized (
  select p.id, set_config('request.jwt.claim.sub', p.auth_uid::text, true) as a,
         set_config('request.jwt.claims', json_build_object('sub', p.auth_uid)::text, true) as b
    from public.players p where p.id = 'c85b31cb-8274-4801-999d-6c40f57ddf74'
), t0 as materialized (select clock_timestamp() as t from who
), hq as materialized (select world.hq_board() as r, t0.t as t0 from t0
), t1 as materialized (select hq.r, hq.t0, clock_timestamp() as t from hq)
select jsonb_build_object(
  'live', (select pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure) like '%''unfit'', v_unfit,%'
             and pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure) not like '%jobs_wait_on()%'
             and pg_get_functiondef('public.courier_moves(uuid,bigint)'::regprocedure) like '%and public.fleet_unfit(f.id) is null%'),
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'ms', (select round(extract(epoch from t - t0) * 1000) from t1), 'own_ms', (select r->'ms' from t1),
  'moves', (select jsonb_agg(jsonb_build_array(m->>'kind', m->'score', m->'profit', m->'seconds', m #> '{needs,collateral}')) from t1, jsonb_array_elements(r->'moves') m),
  'trip_rate', (select coalesce(bool_and((m->>'score')::numeric = round((m->>'profit')::numeric * 3600 / greatest((m->>'seconds')::numeric, 1))), true)
                  from t1, jsonb_array_elements(r->'moves') m where m->>'kind' = 'trade'),
  'ordered', (select jsonb_array_length(r->'moves') = 0
                     or r->'moves' is not distinct from (select jsonb_agg(m.e order by (m.e->>'band')::int, (m.e->>'score')::numeric desc nulls last,
                                                                                 (m.e->>'profit')::numeric desc nulls last, m.e->>'id')
                                                           from jsonb_array_elements(r->'moves') m(e)) from t1),
  'unfit', (select r->'unfit' from t1),
  'unfit_priced', (select count(*) from t1, jsonb_array_elements(r->'moves') m, jsonb_array_elements(coalesce(r->'unfit', '[]'::jsonb)) u
                    where m->>'fleet' = u->>'fleet' and (m->>'kind' = 'trade' or m #>> '{act,rpc}' = 'cmd.take_contract')),
  'fns', (select jsonb_agg(jsonb_build_array(f.schemaname || '.' || f.funcname, f.calls, round(f.total_time::numeric), round(f.self_time::numeric)) order by f.total_time desc)
            from (select * from pg_stat_xact_user_functions, t1 order by total_time desc limit 45) f)) as r;
rollback;
