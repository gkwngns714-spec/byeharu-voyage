-- 0546 AFTER (read only; one statement): the hunks are live, and ONE HQ read of the owner's company (JOOHOON HA), profiled: her identity and function
-- tracking set for this transaction alone. world.hq_board is STABLE; nothing is written; ROLLBACK. Run once, at +5 minutes, with the gate green.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/reads-fast/after-check.sql
-- BEFORE 0546 (2026-12-06, head 0545, no card drawn): ms 3,846; voyage.reach_passage 2 calls 3,620 ms; world.board_passages 2; public.sea_closed 4
--   (1,784 ms); public.title_level 12 (1,018 ms); public.player_progress 12.
-- EXPECTED AFTER (while she draws no card): live true; ms about 1,300-1,600; voyage.reach_passage 1; world.board_passages 1; public.sea_closed 1;
--   public.title_level 2. With a card drawn: reach_passage 2, sea_closed 2 (one a passage).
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
  'live', (select pg_get_functiondef('voyage.reach_passage(uuid,uuid,uuid,numeric)'::regprocedure) like '%if v_beyond is null then%'
             and pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure) like '%v_stops := null;   -- 0546%'),
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'ms', (select round(extract(epoch from t - t0) * 1000) from t1), 'own_ms', (select r->'ms' from t1),
  'moves', (select jsonb_array_length(r->'moves') from t1), 'kinds', (select jsonb_agg(m->>'kind') from t1, jsonb_array_elements(r->'moves') m),
  'unpriced', (select r->'unpriced' from t1),
  'fns', (select jsonb_agg(jsonb_build_array(f.schemaname || '.' || f.funcname, f.calls, round(f.total_time::numeric), round(f.self_time::numeric)) order by f.total_time desc)
            from (select * from pg_stat_xact_user_functions, t1 order by total_time desc limit 45) f)) as r;
rollback;
