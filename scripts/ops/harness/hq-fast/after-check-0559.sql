-- 0559 AFTER (read only; one statement): the hunks are live, and TWO HQ reads of the owner's company (JOOHOON HA), the SECOND profiled (profile.sql's
-- read, with `live` and the calls 0559 cuts). world.hq_board is STABLE; nothing is written; ROLLBACK. Run at +5 minutes with the gate green.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/hq-fast/after-check-0559.sql
-- THE READ IS SLOW ONLY WITH CARDS: `state` says whether her fleet lies idle in harbour (cards drawn) or is under way (36 ms on 2026-12-07). Compare
-- like with like; if she is under way, run it again when her Best job has her in port between two runs.
-- BEFORE 0559 (the lead's read of 2026-12-07, head 0552, three trade cards): 3,756 ms; public.sale_lines 6 calls 491 ms; public.player_progress 37 calls
--   689 ms; public.sea_refusal 418 calls 375 ms, public.sea_judge 136 / 591, public.sea_closed 2 / 718.
-- EXPECTED AFTER, with cards: live true; sale_lines = the trade cards drawn (3); sea_refusal = sea_judge (one ask a sea: ~136, not ~418);
--   player_progress about 4 fewer calls (the lines once) and about half the time a call (12.4 -> 6.8 ms for her rows, progress-scans.sql);
--   second_ms about 0.8 s under a read of the same cards at the same beat.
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
  'live', (select pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure) like '%end as x offset 0) l%'
             and pg_get_functiondef('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)'::regprocedure) like '%as x offset 0) r%'
             and pg_get_functiondef('public.player_progress(uuid)'::regprocedure) like '%0559: HER LEDGER AND HER EVENTS ARE EACH READ ONCE%'),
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
           where x.self >= 3),
  -- the second read's calls of what 0559 cuts (read after the reads: t2 is the outer side of the lateral)
  'calls', (select x.c from t2 cross join lateral (
              select jsonb_object_agg(f.funcname, f.calls - coalesce((t2.st -> f.funcid::text ->> 0)::bigint, 0)) as c
                from pg_stat_xact_user_functions f
               where f.funcname in ('sale_lines', 'sea_judge', 'sea_refusal', 'sea_closed', 'player_progress', 'title_level', 'crew_terms', 'reach_passage', 'best_sales')) x)) as r;
rollback;
