-- 0553 BEFORE (read only; one statement): the head, each OLD text of 0553's seven hunks in its live body once, and the ten readers still the SQL
-- readers the migration was written against (generated from the migration: scripts in the dev log). Cheap: the catalog only.
--   npx --yes supabase@2.120.0 db query --linked --output-format json -f scripts/ops/harness/board-fast/before-0553.sql
-- Expected: head = the migration before 0553 in the deploy order, every hunk 1, every reader {"language": "sql", "body": true}.
begin transaction read only;
set local statement_timeout = '15s';
select (select max(version) from supabase_migrations.schema_migrations) as head, jsonb_build_object(
  'world.good_board#1', (select (length(d) - length(replace(d, $t$  v_trips   jsonb;                  -- 0361: her cargo's board: world.board_legs for a trip from where she is (the BUY AT rows' trip, and the sell rows')
begin
$t$, ''))) / length($t$  v_trips   jsonb;                  -- 0361: her cargo's board: world.board_legs for a trip from where she is (the BUY AT rows' trip, and the sell rows')
begin
$t$)
     from (select replace(pg_get_functiondef('world.good_board(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') d) q),
  'world.good_board#2', (select (length(d) - length(replace(d, $t$  select coalesce(jsonb_agg(b.e || jsonb_build_object('sea', s.sea) order by b.i), '[]'::jsonb) into v_buy
    from jsonb_array_elements(v_buy) with ordinality b(e, i)
    join jsonb_array_elements(public.sea_routes(p_fleet, v_title, v_wave,   -- 0402: judged for the fleet in hand, with her floors
           (select coalesce(jsonb_agg(public.sea_route_stops(v_ocode, case when jsonb_typeof(x.e->'miles') = 'number' then x.e->'stops' end,
                                                             x.e->>'port') order by x.i), '[]'::jsonb)
              from jsonb_array_elements(v_buy) with ordinality x(e, i)))) with ordinality s(sea, i) on s.i = b.i;
  select coalesce(jsonb_agg(b.e || jsonb_build_object('sea', s.sea) order by b.i), '[]'::jsonb) into v_sell
    from jsonb_array_elements(v_sell) with ordinality b(e, i)
    join jsonb_array_elements(public.sea_routes(p_fleet, v_title, v_wave,   -- 0402: judged for the fleet in hand, with her floors
           (select coalesce(jsonb_agg(coalesce(v_bpart, '[]'::jsonb)
                                      || public.sea_route_stops(case when v_bpart is null then v_ocode else v_src.code end,
                                                                -- from the buy city its stops are null when no passage reaches on
                                                                case when v_bpart is not null or jsonb_typeof(x.e->'miles') = 'number' then x.e->'stops' end,
                                                                x.e->>'port') order by x.i), '[]'::jsonb)
              from jsonb_array_elements(v_sell) with ordinality x(e, i)))) with ordinality s(sea, i) on s.i = b.i;
$t$, ''))) / length($t$  select coalesce(jsonb_agg(b.e || jsonb_build_object('sea', s.sea) order by b.i), '[]'::jsonb) into v_buy
    from jsonb_array_elements(v_buy) with ordinality b(e, i)
    join jsonb_array_elements(public.sea_routes(p_fleet, v_title, v_wave,   -- 0402: judged for the fleet in hand, with her floors
           (select coalesce(jsonb_agg(public.sea_route_stops(v_ocode, case when jsonb_typeof(x.e->'miles') = 'number' then x.e->'stops' end,
                                                             x.e->>'port') order by x.i), '[]'::jsonb)
              from jsonb_array_elements(v_buy) with ordinality x(e, i)))) with ordinality s(sea, i) on s.i = b.i;
  select coalesce(jsonb_agg(b.e || jsonb_build_object('sea', s.sea) order by b.i), '[]'::jsonb) into v_sell
    from jsonb_array_elements(v_sell) with ordinality b(e, i)
    join jsonb_array_elements(public.sea_routes(p_fleet, v_title, v_wave,   -- 0402: judged for the fleet in hand, with her floors
           (select coalesce(jsonb_agg(coalesce(v_bpart, '[]'::jsonb)
                                      || public.sea_route_stops(case when v_bpart is null then v_ocode else v_src.code end,
                                                                -- from the buy city its stops are null when no passage reaches on
                                                                case when v_bpart is not null or jsonb_typeof(x.e->'miles') = 'number' then x.e->'stops' end,
                                                                x.e->>'port') order by x.i), '[]'::jsonb)
              from jsonb_array_elements(v_sell) with ordinality x(e, i)))) with ordinality s(sea, i) on s.i = b.i;
$t$)
     from (select replace(pg_get_functiondef('world.good_board(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') d) q),
  'voyage.reach_passage#1', (select (length(d) - length(replace(d, $t$    select array_agg(coalesce(not s.zones && v_closed, true) or x.to_port is not null order by a.i, b.j)   -- 0513: or on her pass home
      into ok
$t$, ''))) / length($t$    select array_agg(coalesce(not s.zones && v_closed, true) or x.to_port is not null order by a.i, b.j)   -- 0513: or on her pass home
      into ok
$t$)
     from (select replace(pg_get_functiondef('voyage.reach_passage(uuid,uuid,uuid,numeric)'::regprocedure), E'\r', '') d) q),
  'public.port_dues#1', (select (length(d) - length(replace(d, $t$  v_stance text;
begin
$t$, ''))) / length($t$  v_stance text;
begin
$t$)
     from (select replace(pg_get_functiondef('public.port_dues(uuid,uuid,numeric)'::regprocedure), E'\r', '') d) q),
  'public.port_dues#2', (select (length(d) - length(replace(d, $t$  return jsonb_build_object('dues', jsonb_build_object(
    'stance', v_stance,
    'factor', case when public.port_is_free(p_port) then 0 else public.country_factor(v_stance) * public.regard_factor(p_player, p_port) end,   -- 0319: the factor she really pays; 0338: a pirate home asks no tax
    'fee', public.port_fee(p_port, p_player, p_value),
$t$, ''))) / length($t$  return jsonb_build_object('dues', jsonb_build_object(
    'stance', v_stance,
    'factor', case when public.port_is_free(p_port) then 0 else public.country_factor(v_stance) * public.regard_factor(p_player, p_port) end,   -- 0319: the factor she really pays; 0338: a pirate home asks no tax
    'fee', public.port_fee(p_port, p_player, p_value),
$t$)
     from (select replace(pg_get_functiondef('public.port_dues(uuid,uuid,numeric)'::regprocedure), E'\r', '') d) q),
  'world.board_sell_memo#1', (select (length(d) - length(replace(d, $t$  v_lean    boolean := coalesce((p_ctx->>'lean')::boolean, false);
$t$, ''))) / length($t$  v_lean    boolean := coalesce((p_ctx->>'lean')::boolean, false);
$t$)
     from (select replace(pg_get_functiondef('world.board_sell_memo(uuid,uuid,jsonb,jsonb)'::regprocedure), E'\r', '') d) q),
  'world.board_sell_memo#2', (select (length(d) - length(replace(d, $t$                        (select jsonb_build_object('premium_pct', c.premium_pct, 'days_left', c.expires_day - world.game_day())
                           from public.trade_contracts c
                          where c.port_id = r.id and c.good_id = p_good and c.status = 'open' and c.expires_day >= world.game_day()
$t$, ''))) / length($t$                        (select jsonb_build_object('premium_pct', c.premium_pct, 'days_left', c.expires_day - world.game_day())
                           from public.trade_contracts c
                          where c.port_id = r.id and c.good_id = p_good and c.status = 'open' and c.expires_day >= world.game_day()
$t$)
     from (select replace(pg_get_functiondef('world.board_sell_memo(uuid,uuid,jsonb,jsonb)'::regprocedure), E'\r', '') d) q),
  'readers', (select jsonb_object_agg(r.fn, jsonb_build_object('language', l.lanname, 'body', md5(replace(p.prosrc, E'\r', '')) = r.md5))
     from (values ('public.sea_refusal(integer,numeric,text[],jsonb,integer)', 'eba02b51b6b9fb7ce26782618449a7b7'),
                  ('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)', '8e955406fc32b59ef753877948d81710'),
                  ('public.sea_open_rung(boolean)', 'a94a0b8307797a7cb53ab34d76469566'),
                  ('public.passage_needs(uuid,numeric)', '3eb8c982980f338fa5a6b12bbcf23f57'),
                  ('public.passage_reach_nm(uuid)', '6fe0fb0eb2633e2a0bce5a46e89fff9a'),
                  ('public.passage_reach_at(integer)', '8159b14610ae329902f679d350021fa3'),
                  ('public.skill_level(uuid,text)', 'fe2d40e9d54bcaa66a0250deef17d6a0'),
                  ('public.city_capital(uuid)', '13b12a1178550e208c924281c7bec447'),
                  ('public.pirate_power(uuid)', 'f6febd3aa8252950060f47ffd1feda1b'),
                  ('public.wanted_nations(uuid,timestamp with time zone)', 'c6ac38b4572e4a8d9a35d8f04c2a11bf')) r(fn, md5)
     join pg_proc p on p.oid = to_regprocedure(r.fn) join pg_language l on l.oid = p.prolang)) as r;
commit;
