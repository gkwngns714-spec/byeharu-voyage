-- 0547 AFTER (read only; one statement): the hunks are live, and ONE HQ read of the owner's company (JOOHOON HA), profiled: her identity and function
-- tracking set for this transaction alone. world.hq_board is STABLE; nothing is written; ROLLBACK. Run once, at +5 minutes, with the gate green.
-- Then profile-fleets.sql once (world.fleets' read, its STABLE last SELECT).
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/reads-fast/after-check-0547.sql
-- BEFORE 0547 (2026-12-06, head 0546): ms 1,691; world.best_sales 1,646; world.spread_purser 13 calls 460 ms; public.crew_terms 26 calls 447 ms;
--   public.player_progress 28 calls 343 ms; public.crew_pct 67 calls 473 ms. profile-fleets.sql: 1,072 ms; crew_terms 5; player_progress 5 (467 ms).
-- EXPECTED AFTER: live true; world.spread_purser ~5-7 (one a category of Lisbon's goods + world.quote's); public.crew_terms ~6-9; public.player_progress
--   ~8-11; ms about 1,250-1,400 (~300-450 ms less). profile-fleets.sql: crew_terms 4, player_progress 4 (one progress read less: ~12-93 ms).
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
  'live', (select pg_get_functiondef('world.board_sell_memo(uuid,uuid,jsonb,jsonb)'::regprocedure) like '%v_memo->''p''->>v_cat%'
             and pg_get_functiondef('public.crew_pct(uuid,uuid,text,uuid,timestamp with time zone)'::regprocedure) like '%0547: a category_spread term counts only%'
             and pg_get_functiondef('world.crew_bonuses(uuid)'::regprocedure) like '%as v offset 0) cp%'),
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'ms', (select round(extract(epoch from t - t0) * 1000) from t1), 'own_ms', (select r->'ms' from t1),
  'moves', (select jsonb_array_length(r->'moves') from t1), 'kinds', (select jsonb_agg(m->>'kind') from t1, jsonb_array_elements(r->'moves') m),
  'fns', (select jsonb_agg(jsonb_build_array(f.schemaname || '.' || f.funcname, f.calls, round(f.total_time::numeric), round(f.self_time::numeric)) order by f.total_time desc)
            from (select * from pg_stat_xact_user_functions, t1 order by total_time desc limit 45) f)) as r;
rollback;
