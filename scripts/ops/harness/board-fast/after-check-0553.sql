-- 0553 AFTER (read only; one statement): the hunks and the ten readers are live, and ONE world.good_board of the owner's company, profiled as
-- profile.sql does. Run once, at +5 minutes, with the gate green.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/board-fast/after-check-0553.sql
-- BEFORE 0553 (2026-12-06 19:02 UTC, head 0547): ms 4,732; public.sea_routes 2 calls; public.sea_closed 3; public.sea_refusal 791 calls 603 ms self;
--   public.sea_open_rung 791 / 322 self; public.sea_judge 262 / 1,108; voyage.reach_passage 804 ms self; public.port_dues 254 / 647;
--   public.regard_factor 535; public.passage_needs 222 / 317; world.game_day 731; public.title_level 9.
-- EXPECTED AFTER: live true; plan_once 10; ms about 2,400-2,700 (same cargo and place; fewer sell rows priced or a docked fleet read differently);
--   public.sea_routes 1; public.sea_closed 2; public.sea_refusal and public.sea_open_rung a few tens of ms self; voyage.reach_passage ~300-400 self;
--   public.regard_factor ~280; world.game_day ~225 (the clock's other readers); public.title_level 6. The answer's shape as before: keys, row_keys,
--   254 sell rows, every one with_sea and with_dues.
begin transaction read only;
set local statement_timeout = '15s';
set local track_functions = 'all';
with who as materialized (
  select p.id, set_config('request.jwt.claim.sub', p.auth_uid::text, true) as a,
         set_config('request.jwt.claims', json_build_object('sub', p.auth_uid)::text, true) as b
    from public.players p where p.id = 'c85b31cb-8274-4801-999d-6c40f57ddf74'
), k as materialized (
  select who.id as pl, '51b8f474-9c57-4e4e-b3f2-da2143c2838d'::uuid as fl,
         (select g.id from public.goods g where g.code = 'coal') as coal, clock_timestamp() as t0 from who
), a as materialized (select k.*, world.good_board(k.coal, k.fl, null, null) as gb, clock_timestamp() as t1 from k)
select jsonb_build_object('now', now(),
  'live', (select pg_get_functiondef('world.good_board(uuid,uuid,uuid,numeric)'::regprocedure) like '%0553: THE SEAS OF BOTH LISTS, ASKED ONCE%'
             and pg_get_functiondef('voyage.reach_passage(uuid,uuid,uuid,numeric)'::regprocedure) like '%0553: ONLY THE LEGS BETWEEN HARBOURS OPEN TO HER%'
             and pg_get_functiondef('public.port_dues(uuid,uuid,numeric)'::regprocedure) like '%v_terms := public.port_fee_terms(p_port, p_player);%'
             and pg_get_functiondef('world.board_sell_memo(uuid,uuid,jsonb,jsonb)'::regprocedure) like '%c.expires_day >= v_day%'),
  'plan_once', (select count(*) from pg_proc p join pg_language l on l.oid = p.prolang
                 where l.lanname = 'plpgsql' and p.prosrc like '%-- 0553: plpgsql so its plan is kept for the session%'),
  'head', (select max(version) from supabase_migrations.schema_migrations),
  'beat_ms', (select round(avg(b.ms)) from public.arrivals_beats b where b.at > now() - interval '5 minutes'),
  'ms', (select round(extract(epoch from t1 - t0) * 1000) from a), 'bytes', (select length(gb::text) from a),
  'qty', (select gb->'qty' from a), 'where', (select gb->'fleet'->'where' from a),
  'buy_rows', (select jsonb_array_length(gb->'buy') from a), 'sell_rows', (select jsonb_array_length(gb->'sell') from a),
  'priced', (select count(*) from a, jsonb_array_elements(a.gb->'sell') e where (e->>'quoted')::boolean),
  'with_sea', (select count(*) from a, jsonb_array_elements(a.gb->'sell') e where e ? 'sea'),
  'with_dues', (select count(*) from a, jsonb_array_elements(a.gb->'sell') e where e ? 'dues'),
  'keys', (select jsonb_agg(x order by x) from a, jsonb_object_keys(a.gb) x),
  'row_keys', (select jsonb_agg(distinct x order by x) from a, jsonb_array_elements(a.gb->'sell') e, jsonb_object_keys(e) x),
  'fns', (select jsonb_agg(jsonb_build_array(f.schemaname || '.' || f.funcname, f.calls, round(f.total_time::numeric), round(f.self_time::numeric)) order by f.total_time desc)
            from (select * from pg_stat_xact_user_functions, a order by total_time desc limit 60) f)) as r;
rollback;
