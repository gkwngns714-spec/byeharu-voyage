-- BOARD-FAST PROFILE (owner row 400): ONE world.good_board of the owner's company (JOOHOON HA) for Sea Coal, profiled: her identity and function tracking
-- set for this transaction alone. world.good_board is STABLE; nothing is written; ROLLBACK. A PROD CHECK: read-only, ONE statement. It costs the
-- players its own run time (4.7 s warm before 0553): run it once, with the gate green, never while the beat is slow.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/board-fast/profile.sql
-- MEASURED 2026-12-06 19:02 UTC (head 0547, beat 172 ms, 47 Sea Coal aboard, under way to BEI): 4,732 ms, 3 buy rows, 254 sell rows (13 priced), 296 KB.
--   By function (calls / total ms / self ms): world.board_origin 1 / 1,647 (voyage.reach_passage 1 / 1,554 / 804); world.board_sell_memo 1 / 1,435 / 88;
--   public.sea_closed 3 / 1,324; public.sea_routes 2 / 1,160 / 247; public.sea_judge 262 / 1,108 / 92; public.sea_refusal 791 / 701 / 603;
--   public.port_dues 254 / 647; public.sea_passes_lit 2 / 582; public.player_progress 13 / 538 / 534; public.title_level 9 / 480;
--   public.sea_open_rung 791 / 322 / 322; public.passage_needs 222 / 317; public.wc 13,773 / 317; public.port_fee_terms 273 / 272; public.regard_line
--   254 / 224; public.passage_reach_nm 448 / 185; public.passage_reach_at 1,780 / 144; public.regard_factor 535 / 143; world.game_day 731 / 111;
--   public.city_capital 249 / 104. (An earlier read of the same board, colder, by #940: 8,624 ms.)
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
