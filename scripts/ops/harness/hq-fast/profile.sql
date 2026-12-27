-- HQ-FAST: TWO HQ board reads of the owner's company (JOOHOON HA) in one transaction, the SECOND profiled (the first warms the plans and
-- the pages): her identity and function tracking set for this transaction alone. world.hq_board is STABLE; nothing is written; ROLLBACK.
-- A PROD CHECK: read-only, ONE statement. Run with the gate green, one reader at a time.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/hq-fast/profile.sql
-- `fns`: every function the SECOND read spent 3 ms or more in ITSELF, [name, calls, total ms, self ms], the most self time first.
-- `state`: what the read prices (her fleets, where they lie, whether a job or a route holds them) and the cards it drew.
begin transaction read only;
set local statement_timeout = '15s';
set local track_functions = 'all';
with who as materialized (
  select p.id, set_config('request.jwt.claim.sub', p.auth_uid::text, true) as a,
         set_config('request.jwt.claims', json_build_object('sub', p.auth_uid)::text, true) as b
    from public.players p where p.id = 'c85b31cb-8274-4801-999d-6c40f57ddf74'
), t0 as materialized (select clock_timestamp() as t, who.id from who
), hq1 as materialized (select world.hq_board() as r, t0.t as t0, t0.id from t0
), s1 as materialized (
  select hq1.id, hq1.t0, clock_timestamp() as t1,
         (select coalesce(jsonb_object_agg(f.funcid::text, jsonb_build_array(f.calls, f.total_time, f.self_time)), '{}'::jsonb) from pg_stat_xact_user_functions f) as st
    from hq1
), hq2 as materialized (select world.hq_board() as r, s1.t0, s1.t1, s1.st, s1.id from s1
), t2 as materialized (select hq2.*, clock_timestamp() as t2 from hq2)
select jsonb_build_object(
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'first_ms', (select round(extract(epoch from t1 - t0) * 1000) from t2),
  'second_ms', (select round(extract(epoch from t2 - t1) * 1000) from t2),
  'moves', (select jsonb_agg(jsonb_build_array(m->>'kind', m->'score', m->'profit', m->'seconds', m #>> '{needs,good}', m #>> '{needs,to}', m->>'at')) from t2, jsonb_array_elements(r->'moves') m),
  'unfit', (select r->'unfit' from t2), 'unpriced', (select r->'unpriced' from t2),
  'state', (select jsonb_agg(jsonb_build_object('status', fl.status, 'at', p.code, 'ships', (select count(*) from public.ships s where s.fleet_id = fl.id),
                                               'job', (select j.kind from public.fleet_jobs j where j.fleet_id = fl.id),
                                               'route', exists (select 1 from public.standing_routes r where r.fleet_id = fl.id),
                                               'orders', (select count(*) from public.orders o where o.fleet_id = fl.id and o.status in ('pending', 'active'))))
              from t2 join public.fleets fl on fl.player_id = t2.id left join public.ports p on p.id = fl.port_id),
  'rows', (select jsonb_build_object('events', (select count(*) from public.events e where e.player_id = t2.id),
                                     'ledger', (select count(*) from public.ledger l where l.player_id = t2.id)) from t2),
  'fns', (select jsonb_agg(jsonb_build_array(x.name, x.calls, round(x.total::numeric), round(x.self::numeric)) order by x.self desc)
            from (select f.schemaname || '.' || f.funcname as name,
                         f.calls - coalesce((t2.st -> f.funcid::text ->> 0)::bigint, 0) as calls,
                         f.total_time - coalesce((t2.st -> f.funcid::text ->> 1)::float8, 0) as total,
                         f.self_time - coalesce((t2.st -> f.funcid::text ->> 2)::float8, 0) as self
                    from pg_stat_xact_user_functions f, t2) x
           where x.self >= 3)) as r;
rollback;
