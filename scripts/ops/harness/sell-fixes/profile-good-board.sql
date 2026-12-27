-- SELL-FIXES PROFILE (owner row 400, 2026-12-07: "i press sell and it says canceling statement due to statement timeout"): ONE world.good_board of
-- the owner's company (JOOHOON HA) for a good in her hold, profiled: her identity and function tracking set for this transaction alone.
-- world.good_board is STABLE; nothing is written; ROLLBACK. A PROD CHECK: read-only, ONE statement. It costs the players its own run time
-- (8.6 s on 2026-12-06): run it once, with the gate green, never while the beat is slow.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/sell-fixes/profile-good-board.sql
-- MEASURED 2026-12-06 17:45 UTC (head 0547, beat 156 ms mean, Sea Coal, 47 aboard at Lisbon): 8,624 ms, 254 sell rows, 296 KB. The role
--   `authenticated` is cut at 8 s (statement_timeout), so this read never answers her. By function (calls, total ms, self ms):
--   world.board_sell_memo 1 / 2,648 / 186; world.board_origin 1 / 2,470 / 21 (world.board_passages 2,079: voyage.reach_passage 2,059 / 405);
--   public.sea_closed 3 / 2,332 (public.sea_judge 260 / 2,187; public.sea_refusal 785 / 1,389 / 1,178; public.sea_open_rung 785 / 645);
--   public.sea_routes 2 / 1,432 / 353 (public.sea_passes_lit 2 / 710: each asks public.sea_closed again); public.port_dues 254 / 1,214;
--   world.quote 3 / 848 (public.crew_terms 4 / 638; public.player_progress 13 / 617); public.wc 13,896 / 709; world.board_legs 1 / 664.
--   pg_stat_statements since 2026-11-01: 24 answered calls, mean 4,563 ms, max 7,955 ms (the cancelled ones are not counted).
-- The client (#sell-fixes) no longer asks it for every good of her hold at once, and a sale where she lies does not wait for it. The read
--   itself is still over the limit for her: cutting it (the seas asked once a read, not three times; the dues once a harbour) is its own slice.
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
  'ms', (select round(extract(epoch from t1 - t0) * 1000) from a), 'bytes', (select length(gb::text) from a),
  'sell_rows', (select jsonb_array_length(gb->'sell') from a), 'keys', (select jsonb_agg(x) from a, jsonb_object_keys(a.gb) x),
  'fns', (select jsonb_agg(jsonb_build_array(f.schemaname || '.' || f.funcname, f.calls, round(f.total_time::numeric), round(f.self_time::numeric)) order by f.total_time desc)
            from (select * from pg_stat_xact_user_functions, a order by total_time desc limit 40) f),
  'self', (select jsonb_agg(jsonb_build_array(f.schemaname || '.' || f.funcname, f.calls, round(f.self_time::numeric)) order by f.self_time desc)
            from (select * from pg_stat_xact_user_functions, a order by self_time desc limit 12) f)) as r;
rollback;
