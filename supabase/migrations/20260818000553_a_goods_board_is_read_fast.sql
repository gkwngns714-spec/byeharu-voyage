-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (a repair: not one answer moves; one good's board, Your cargo's read, is read faster)
-- 0553 - A GOOD'S BOARD IS READ FAST  (a repair; no switch, no knob, no table, no new function; not one answer moves)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-07 (row 400): "i press sell and it says canceling statement due to statement timeout". #940 took the press out from behind the
--   board; the board itself (world.good_board, asked for every good of Your cargo) was left at 8.6 s cold for her, over the 8 s a signed-in read is given.
-- MEASURED ON PROD (read only, head 0547, gate green, beat 172 ms; docs/dev-log/2026-12-07-board-fast.md; scripts/ops/harness/board-fast/profile.sql):
--   ONE world.good_board of her company (Sea Coal, 47 aboard, under way to BEI), warm: 4,732 ms, 254 sell rows (13 priced), 296 KB. By function
--   (calls / total ms / self ms):
--     public.sea_judge 262 / 1,108 / 92;  public.sea_refusal 791 / 701 / 603;  public.sea_open_rung 791 / 322 / 322   - 1,017 ms SELF in three small
--       SQL-language readers: PostgreSQL 17 plans a SQL body again at every call made from inside a query (0487 found and named this), and the seas'
--       rule is asked once a sea, three lots a sea, by every read of the seas shut to her (public.sea_closed: 3 calls 1,324 ms).
--     voyage.reach_passage 1 / 1,554 / 804   - its own work: the 64,516 harbour pairs are listed and asked of the seas twice (her stores' reach, then her
--       navigation), although the boundary (0541) shuts most harbours to her and no leg into or out of a shut harbour is ever sailed.
--     public.sea_routes 2 / 1,160 / 247   - asked twice a board (the buy rows, then the sell rows): each asks her pass home (public.sea_passes_lit ->
--       public.sea_beyond -> public.sea_closed again), her floors and the seas she keeps again.
--     public.port_dues 254 / 647 (public.port_fee 254 / 241, public.regard_line 254 / 224, public.regard_factor 535 / 143, public.city_capital 249 / 104)
--       - a harbour's country factor and her regard factor are worked out twice a harbour: for `factor`, and again inside the dock fee's terms.
--     public.passage_needs 222 / 317 (public.passage_reach_nm 448 / 185, public.passage_reach_at 1,780 / 144, public.skill_level 735 / 91): SQL readers.
--     world.game_day 731 / 111: a sell row's open request reads the game day twice a harbour.
--     public.player_progress 13 / 538 (public.title_level 9 / 480): NOT cut here (her title is read by each reader of the seas; its own slice).
-- WHAT (nothing new is made; hunks sliced from the live bodies, each once, each reverses; and 0487's rule for ten SQL readers):
--   TEN READERS BECOME plpgsql, THEIR SQL BODY WORD FOR WORD (0487's rule, to the letter: LANGUAGE sql -> plpgsql; the body inside
--     `#variable_conflict use_column / begin / return ( <body> ); / end`, `return query <body>;` for the one set), so their plans are kept for the session:
--     public.sea_refusal, public.sea_judge, public.sea_open_rung, public.passage_needs, public.passage_reach_nm, public.passage_reach_at,
--     public.skill_level, public.city_capital, public.pirate_power, public.wanted_nations. Each is one SELECT that gives one row (or, the set, its
--     rows). Name, arguments, defaults, return type, STABLE, SECURITY DEFINER and search path (public.sea_open_rung has neither, as 0542 left it; it
--     was never inlined: its body has a FROM), owner and grants are kept (asserted).
--   world.good_board (2)        the seas of both lists are asked ONCE: the buy rows' routes and then the sell rows' go to the routes' reader in one call
--                               (it answers each route from its own legs, in the routes' order), so her pass home, her floors and the seas she keeps
--                               are read once a board.
--   voyage.reach_passage (1)    lit, only the legs BETWEEN HARBOURS OPEN TO HER are asked of the seas and searched. A leg into a harbour shut to her is
--                               never taken (v_open) and one out of it never looked at (no passage reaches it): the same search over fewer legs.
--                               The seas are read where 0546 reads them, once a call. With her way home shut (every harbour open), or dark: as before.
--   public.port_dues (2)        her dock fee's terms (public.port_fee_terms, what the dock fee reads) are asked once a harbour: `factor` is the
--                               product of the two factors they hold, the fee the dock fee's own arithmetic on them (public.port_fee_of).
--   world.board_sell_memo (2)   the game day is read once a call (a full board; a lean one never read it), not twice a harbour.
-- NOT CHANGED: any answer (asserted below on a rolled-back probe: three companies, the switches as prod has them - a company with cargo aboard at
--   Lisbon, a new one with an empty hold, one lying beyond the boundary: world.good_board whole for each, a lean world.board_sell, voyage.reach_passage
--   for five caps and both fleets, public.sea_closed, public.port_dues at every harbour, and the ten readers over their inputs, the same text before
--   and after); any knob, grant or other function; world.best_sales' and HQ's clocks.
-- EXPECTED ON PROD (projected from the profile above; not measured until deployed): her board 4,732 -> about 2,400-2,700 ms warm: the three sea readers
--   ~950 ms less, voyage.reach_passage ~400-500, the second read of the routes ~220, public.passage_needs ~250, public.port_dues ~200, the game day ~100.
--   Every other reader of these (world.best_sales, HQ's board, the jobs' tick, world.actions, the door) is the same or faster. NOT under 1 s: what is
--   left is her title read six times (public.player_progress), public.port_dues a harbour, and the priced rows' own quotes.
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none. Tick: less (the jobs' tick asks passages and seas).
-- LOCKS: CREATE OR REPLACE x14. TIME: about 30 s on prod (the probe reads three boards and five passages twice). BUDGET: statement_timeout 150 s,
--   lock_timeout 5 s; fails above 120 s.
-- ROLLBACK (forward): the seven hunks reversed (OLD texts below) and the ten readers written back as LANGUAGE sql with the body inside their 0553
--   wrapper (scripts/ops/harness/board-fast/rollback-0553.sql is the draft).
-- SELF-ASSERT: the ten readers are the SQL readers this file was written against (md5); each hunk once and reversing; each reader's new body unwraps
--   to its old one; no other function or knob moved; grants, volatility, definer, search path, owner, arguments and type kept; THE PROBE (rolled back):
--   every answer above the same before and after, and the board's times.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- 0487'S RULE, as a function of this session only (dropped at the end): a SQL body inside its plpgsql wrapper
create function pg_temp.wrap_0553(p_src text, p_set boolean) returns text language sql immutable as $w$
  select E'\n#variable_conflict use_column\nbegin\n'
         || E'  -- 0553: plpgsql so its plan is kept for the session (PostgreSQL 17 plans a SQL body again at every call: 0487''s rule); the body is its SQL body, word for word\n'
         || case when p_set then '  return query' else '  return (' end
         || p_src
         || case when p_set then E'\n  ;\nend\n' else E'\n  );\nend\n' end
$w$;

-- THE CONVERSION of one reader, from its live definition; answers its new body
create function pg_temp.plan_once_0553(p_fn regprocedure) returns text language plpgsql as $c$
declare
  v_src  text;
  v_set  boolean;
  v_def  text;
  c_sql  constant text := E'\n LANGUAGE sql\n';
begin
  select replace(p.prosrc, E'\r', ''), p.proretset into v_src, v_set from pg_proc p where p.oid = p_fn;
  v_def := replace(pg_get_functiondef(p_fn), E'\r', '');
  if (length(v_def) - length(replace(v_def, c_sql, ''))) / length(c_sql) <> 1
     or (length(v_def) - length(replace(v_def, v_src, ''))) / length(v_src) <> 1 then
    raise exception '0553 self-assert FAIL: % does not show LANGUAGE sql and its body once each', p_fn;
  end if;
  execute replace(replace(v_def, c_sql, E'\n LANGUAGE plpgsql\n'), v_src, pg_temp.wrap_0553(v_src, v_set));
  return (select replace(p.prosrc, E'\r', '') from pg_proc p where p.oid = p_fn);
end $c$;

-- THE ANSWERS COMPARED (read only): k -> the text of what was answered
create function pg_temp.answers_0553(p_a uuid, p_fa uuid, p_b uuid, p_fb uuid, p_c uuid, p_fc uuid, p_far uuid) returns jsonb language plpgsql as $g$
declare
  v_lis  uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_coal uuid := (select g.id from public.goods g where g.code = 'coal');
  v_buy  uuid := (select g.id from public.port_goods pg join public.goods g on g.id = pg.good_id
                   where pg.port_id = v_lis and public.port_offers(v_lis, g.id) and g.code <> 'coal' order by g.code limit 1);
  v_out  jsonb := '{}'::jsonb;
  v_o    jsonb;
  a      record;
  x      record;
begin
  -- one good's board, whole: her cargo (on board), a good bought first (her free hold), and a fleet lying beyond the boundary (her pass home)
  perform cmd.assume_identity('00000000-0553-4000-8000-0000000000a1');
  v_out := v_out || jsonb_build_object('board:a', world.good_board(v_coal, p_fa)::text);
  -- a lean read of her cargo's sell rows (world.best_sales' kind)
  v_o := world.board_origin(p_fa);
  select * into a from world.board_amount(p_fa, v_coal, null);
  v_out := v_out || jsonb_build_object('lean:a', world.board_sell(v_coal, p_fa, v_o || jsonb_build_object(
             'units', a.units, 'basis', a.basis, 'cost_each', a.cost_each, 'src', jsonb_build_object('code', null), 'src_cut', false, 'src_name', null,
             'fit', false, 'lean', true))::text);
  perform cmd.assume_identity('00000000-0553-4000-8000-0000000000b1');
  v_out := v_out || jsonb_build_object('board:b', world.good_board(v_buy, p_fb)::text);
  perform cmd.assume_identity('00000000-0553-4000-8000-0000000000c1');
  v_out := v_out || jsonb_build_object('board:c', world.good_board(v_coal, p_fc)::text);
  -- the passages: within her stores (two passes where they shut a harbour), within a short cap, with none; and from beyond the boundary
  for x in select * from (values ('a:lis:-', p_a, p_fa, v_lis, null::numeric), ('a:lis:120', p_a, p_fa, v_lis, 120), ('a:lis:500', p_a, p_fa, v_lis, 500),
                                 ('a:far:250', p_a, p_fa, p_far, 250), ('c:far:500', p_c, p_fc, p_far, 500)) q(k, pl, fl, port, cap) loop
    v_out := v_out || jsonb_build_object('reach:' || x.k,
               coalesce((select string_agg(concat_ws('|', r.code, r.nm, r.direct_nm, r.stops::text, r.max_leg_nm, r.shut_leg_nm), ',' order by r.code)
                           from voyage.reach_passage(x.pl, x.fl, x.port, x.cap) r), '<none>'));
  end loop;
  v_out := v_out || jsonb_build_object(
    'closed', jsonb_build_array(public.sea_closed(p_a, p_fa), public.sea_closed(p_b, p_fb), public.sea_closed(p_c, p_fc))::text,
    -- what every harbour asks her: for no parcel and for one (the fee's two arms), and nobody
    'dues', (select jsonb_agg(jsonb_build_array(p.code, public.port_dues(p.id, p_a, null), public.port_dues(p.id, p_a, 12345.67), public.port_dues(p.id, null, 100)) order by p.code)
               from public.ports p where p.kind = 'HARBOUR')::text,
    -- THE TEN READERS over their inputs
    'refusal', (select jsonb_agg(jsonb_build_array(t.v, w.v, z.code, o.v, public.sea_refusal(t.v, w.v, array[z.code], null, o.v)) order by t.k, w.k, z.code, o.k)
                  from (values (1, null::int), (2, 1), (3, 8)) t(k, v) cross join (values (1, null::numeric), (2, 40)) w(k, v)
                 cross join public.sea_zones z cross join (values (1, null::int), (2, 1)) o(k, v))::text,
    'refusal_more', jsonb_build_array(
                  public.sea_refusal(3, 20, (select array_agg(z.code order by z.ord) from public.sea_zones z), '{"ice": 0, "current": 0, "light": 0}'::jsonb, null),
                  public.sea_refusal(null, null, (select array_agg(z.code order by z.ord) from public.sea_zones z), '{"ice": 0, "current": 0, "light": 0}'::jsonb, 2),
                  public.sea_refusal(8, 99, null, null, 1), public.sea_refusal(1, 0, '{}'::text[], null, null))::text,
    'judge', (select jsonb_agg(jsonb_build_array(t.v, w.v, z.code, public.sea_judge(t.v, w.v, array[z.code], 1, 10, 2, 15),
                                                 public.sea_judge(t.v, w.v, array[z.code], null, null, 1, 10)) order by t.k, w.k, z.code)
                from (values (1, null::int), (2, 1), (3, 8)) t(k, v) cross join (values (1, null::numeric), (2, 40)) w(k, v) cross join public.sea_zones z)::text,
    'judge_all', jsonb_build_array(public.sea_judge(2, 25, (select array_agg(z.code) from public.sea_zones z), 1, 10, 3, 30),
                                   public.sea_judge(null, 25, (select array_agg(z.code) from public.sea_zones z), 3, 10, 1, 30), public.sea_judge(1, 1, null, 1, 1, 1, 1))::text,
    'rung', jsonb_build_array(public.sea_open_rung(), public.sea_open_rung(true), public.sea_open_rung(false), public.sea_open_rung(null), public.seas_judged())::text,
    'needs', (select jsonb_agg(jsonb_build_array(h.k, n.v, public.passage_needs(h.id, n.v), public.passage_reach_nm(h.id), public.passage_reach(h.id)) order by h.k, n.v nulls first)
                from (values (1, p_a), (2, p_b), (3, null::uuid), (4, (select pl.id from public.players pl where pl.is_npc order by pl.id limit 1))) h(k, id)
               cross join (values (null::numeric), (0), (150), (700), (1500), (3100.5), (9000), (40000)) n(v))::text,
    'reach_at', (select jsonb_agg(jsonb_build_array(l.v, public.passage_reach_at(l.v)) order by l.v nulls first) from (values (null::int), (-1), (0), (1), (2), (3), (5), (9)) l(v))::text,
    'skills', (select jsonb_agg(jsonb_build_array(h.k, s.code, public.skill_level(h.id, s.code)) order by h.k, s.code)
                 from (values (1, p_a), (2, p_b), (3, null::uuid)) h(k, id) cross join (select sk.code from public.skills sk union all select 'NO_SUCH_SKILL') s)::text,
    'capitals', (select jsonb_agg(jsonb_build_array(p.code, public.city_capital(p.id)) order by p.code, p.id) from public.ports p)::text,
    'pirates', (select jsonb_agg(jsonb_build_array(n.id, public.pirate_power(n.id)) order by n.id nulls first) from (select n0.id from public.nations n0 union all select null) n)::text,
    'wanted', (select jsonb_agg(jsonb_build_array(h.k, (select jsonb_agg(to_jsonb(w) order by w.nation_id) from public.wanted_nations(h.id, h.at) w)) order by h.k)
                 from (values (1, p_a, now()), (2, p_a, now() + interval '30 days'), (3, p_b, now()), (4, null::uuid, now()), (5, p_a, null::timestamptz)) h(k, id, at))::text);
  return v_out;
end $g$;

do $m$
declare
  c_hunked constant text[] := array['world.good_board(uuid,uuid,uuid,numeric)', 'voyage.reach_passage(uuid,uuid,uuid,numeric)',
                                    'public.port_dues(uuid,uuid,numeric)', 'world.board_sell_memo(uuid,uuid,jsonb,jsonb)']::text[];
  c_lit    constant text[] := array['economy_closed', 'city_treasury_enabled', 'regard_enabled', 'pirate_ports_free', 'logbook_enabled',
                                    'sea_conditions_bite', 'sea_courses_enabled', 'levels_bite', 'crew_bite']::text[];   -- as prod has them
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  x           record;
  v_def       text;
  v_pre       text;
  v_n         int;
  i           int;
  v_ev        uuid;
  v_fn_before text;
  v_meta      text;
  v_priv      text;
  v_cfg_before text;
  v_lived     boolean := false;
  v_note      text := '';
  v_bad       text;
  v_ans0      jsonb;
  v_ans1      jsonb;
  v_tried     jsonb := '{}'::jsonb;
  v_ms0       numeric;
  v_ms1       numeric;
  v_t         timestamptz;
  v_a   uuid;  v_b   uuid;  v_c   uuid;
  v_fa  uuid;  v_fb  uuid;  v_fc  uuid;
  v_lis  uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_coal uuid := (select g.id from public.goods g where g.code = 'coal');
  v_far  uuid;
begin
  perform set_config('statement_timeout', '150s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD, AND THE TEN READERS AS THIS FILE WAS WRITTEN AGAINST THEM ──
  if exists (select 1 from unnest(c_hunked) u(q) where to_regprocedure(u.q) is null) or to_regprocedure('public.sea_routes(uuid,integer,numeric,jsonb)') is null
     or to_regprocedure('public.port_fee_terms(uuid,uuid)') is null or to_regprocedure('public.port_fee_of(numeric[],numeric)') is null
     or v_lis is null or v_coal is null then
    raise exception '0553 refuses: a function it cuts or reads, Lisbon or Sea Coal is not in this world';
  end if;
  create temp table readers_0553 (ord int primary key, fn text not null, md5 text not null, definer boolean not null) on commit drop;
  insert into readers_0553 (ord, fn, md5, definer) values
    ( 1, 'public.sea_refusal(integer,numeric,text[],jsonb,integer)', 'eba02b51b6b9fb7ce26782618449a7b7', true),
    ( 2, 'public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)', '8e955406fc32b59ef753877948d81710', true),
    ( 3, 'public.sea_open_rung(boolean)', 'a94a0b8307797a7cb53ab34d76469566', false),
    ( 4, 'public.passage_needs(uuid,numeric)', '3eb8c982980f338fa5a6b12bbcf23f57', true),
    ( 5, 'public.passage_reach_nm(uuid)', '6fe0fb0eb2633e2a0bce5a46e89fff9a', true),
    ( 6, 'public.passage_reach_at(integer)', '8159b14610ae329902f679d350021fa3', true),
    ( 7, 'public.skill_level(uuid,text)', 'fe2d40e9d54bcaa66a0250deef17d6a0', true),
    ( 8, 'public.city_capital(uuid)', '13b12a1178550e208c924281c7bec447', true),
    ( 9, 'public.pirate_power(uuid)', 'f6febd3aa8252950060f47ffd1feda1b', true),
    (10, 'public.wanted_nations(uuid,timestamp with time zone)', 'c6ac38b4572e4a8d9a35d8f04c2a11bf', true);
  select string_agg(r.fn, ', ' order by r.ord) into v_bad
    from readers_0553 r
    left join pg_proc p on p.oid = to_regprocedure(r.fn)
    left join pg_language l on l.oid = p.prolang
   where p.oid is null or l.lanname <> 'sql' or p.prosecdef is distinct from r.definer
      or p.proconfig is distinct from case when r.definer then array['search_path=public, pg_temp'] end
      or p.provolatile <> 's' or p.proisstrict or p.prokind <> 'f' or md5(replace(p.prosrc, E'\r', '')) <> r.md5;
  if v_bad is not null then
    raise exception '0553 self-assert FAIL: not the SQL reader this file was written against: %', v_bad;
  end if;

  -- ── 1. THE PRE-IMAGES ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
     and p.oid <> all (array(select r.fn::regprocedure::oid from readers_0553 r));
  select md5(string_agg(u.q || ':' || coalesce(p.proacl::text, '') || ':' || p.proowner::text || ':' || p.prosecdef::text || ':' || coalesce(p.proconfig::text, '')
                        || ':' || p.provolatile::text || p.proisstrict::text || p.proparallel::text || p.proleakproof::text || ':' || p.procost::text || ':' || p.prorows::text
                        || ':' || p.proretset::text || ':' || p.prorettype::text || ':' || p.proargtypes::text || ':' || coalesce(p.proargnames::text, '')
                        || ':' || coalesce(p.proallargtypes::text, '') || ':' || coalesce(p.proargmodes::text, '') || ':' || coalesce(pg_get_expr(p.proargdefaults, 0), ''),
                        ',' order by u.q))
    into v_meta
    from (select unnest(c_hunked) as q union all select r.fn from readers_0553 r) u join pg_proc p on p.oid = to_regprocedure(u.q);
  select string_agg(u.q || ':' || has_function_privilege('anon', u.q, 'execute')::text || has_function_privilege('authenticated', u.q, 'execute')::text
                    || has_function_privilege('service_role', u.q, 'execute')::text, ',' order by u.q)
    into v_priv from (select unnest(c_hunked) as q union all select r.fn from readers_0553 r) u;
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;

  -- ── 2. THE HUNKS (each OLD text once in the live body; each reverses) ──
  create temp table hunks_0553 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0553 values
  ('world.good_board(uuid,uuid,uuid,numeric)', 1,
$h$  v_trips   jsonb;                  -- 0361: her cargo's board: world.board_legs for a trip from where she is (the BUY AT rows' trip, and the sell rows')
begin
$h$,
$h$  v_trips   jsonb;                  -- 0361: her cargo's board: world.board_legs for a trip from where she is (the BUY AT rows' trip, and the sell rows')
  v_seas    jsonb;                  -- 0553: what the seas ask on the buy rows' routes and then on the sell rows', asked once
  v_nbuy    int;                    -- 0553: how many of them are the buy rows'
begin
$h$),
  ('world.good_board(uuid,uuid,uuid,numeric)', 2,
$h$  select coalesce(jsonb_agg(b.e || jsonb_build_object('sea', s.sea) order by b.i), '[]'::jsonb) into v_buy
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
$h$,
$h$  -- 0553: THE SEAS OF BOTH LISTS, ASKED ONCE. The routes' reader answers each route from its own legs, in the routes' order, so the buy rows' routes and
  -- then the sell rows' go in one call: her pass home, her floors and the seas she keeps are read once a board, and each sea is judged once.
  v_nbuy := jsonb_array_length(v_buy);
  v_seas := public.sea_routes(p_fleet, v_title, v_wave,   -- 0402: judged for the fleet in hand, with her floors
           (select coalesce(jsonb_agg(public.sea_route_stops(v_ocode, case when jsonb_typeof(x.e->'miles') = 'number' then x.e->'stops' end,
                                                             x.e->>'port') order by x.i), '[]'::jsonb)
              from jsonb_array_elements(v_buy) with ordinality x(e, i))
           || (select coalesce(jsonb_agg(coalesce(v_bpart, '[]'::jsonb)
                                      || public.sea_route_stops(case when v_bpart is null then v_ocode else v_src.code end,
                                                                -- from the buy city its stops are null when no passage reaches on
                                                                case when v_bpart is not null or jsonb_typeof(x.e->'miles') = 'number' then x.e->'stops' end,
                                                                x.e->>'port') order by x.i), '[]'::jsonb)
              from jsonb_array_elements(v_sell) with ordinality x(e, i)));
  select coalesce(jsonb_agg(b.e || jsonb_build_object('sea', s.sea) order by b.i), '[]'::jsonb) into v_buy
    from jsonb_array_elements(v_buy) with ordinality b(e, i)
    join jsonb_array_elements(v_seas) with ordinality s(sea, i) on s.i = b.i;
  select coalesce(jsonb_agg(b.e || jsonb_build_object('sea', s.sea) order by b.i), '[]'::jsonb) into v_sell
    from jsonb_array_elements(v_sell) with ordinality b(e, i)
    join jsonb_array_elements(v_seas) with ordinality s(sea, i) on s.i = b.i + v_nbuy;
$h$),
  ('voyage.reach_passage(uuid,uuid,uuid,numeric)', 1,
$h$    select array_agg(coalesce(not s.zones && v_closed, true) or x.to_port is not null order by a.i, b.j)   -- 0513: or on her pass home
      into ok
$h$,
$h$    -- 0553: ONLY THE LEGS BETWEEN HARBOURS OPEN TO HER ARE ASKED OF THE SEAS AND SEARCHED. Which harbours are open is read here, before the legs (the
    -- very reading v_open takes below, from the same two answers). A leg into a harbour shut to her is never taken (v_open) and one out of it is
    -- never looked at (no passage reaches it), so the searches below are the same searches over fewer legs: the same passages. With her way home
    -- shut to her every harbour is open (0513) and every leg is kept, as before.
    if not v_beyond then
      select array_agg(a.id = p_from or coalesce(not s.zones && v_closed, true) order by a.i)
        into v_open
        from unnest(v_ids) with ordinality a(id, i)
        left join public.sea_leg_asks s on s.from_port = a.id and s.to_port = a.id;
      select coalesce(array_agg(q.o order by q.o), '{}'), array_agg(q.w order by q.o) into v_at, v_aw
        from unnest(v_at, v_aw) q(o, w)
       where v_open[(q.o - 1) / v_n + 1] and v_open[(q.o - 1) % v_n + 1];
    end if;
    select array_agg(coalesce(not s.zones && v_closed, true) or x.to_port is not null order by a.i, b.j)   -- 0513: or on her pass home
      into ok
$h$),
  ('public.port_dues(uuid,uuid,numeric)', 1,
$h$  v_stance text;
begin
$h$,
$h$  v_stance text;
  v_terms  numeric[];   -- 0553: her dock fee's terms here (public.port_fee_terms), asked once
begin
$h$),
  ('public.port_dues(uuid,uuid,numeric)', 2,
$h$  return jsonb_build_object('dues', jsonb_build_object(
    'stance', v_stance,
    'factor', case when public.port_is_free(p_port) then 0 else public.country_factor(v_stance) * public.regard_factor(p_player, p_port) end,   -- 0319: the factor she really pays; 0338: a pirate home asks no tax
    'fee', public.port_fee(p_port, p_player, p_value),
$h$,
$h$  -- 0553: HER DOCK FEE'S TERMS, ASKED ONCE A HARBOUR (public.port_fee_terms: what the dock fee reads). They hold the country factor of this very
  -- stance and her regard factor, so `factor` is their product, and the fee is the dock fee's own arithmetic on them (public.port_fee_of). No
  -- terms (a free port, a crown's ship): the factor as before, and the fee 0, as the dock fee answers it.
  v_terms := public.port_fee_terms(p_port, p_player);
  return jsonb_build_object('dues', jsonb_build_object(
    'stance', v_stance,
    'factor', case when v_terms is not null then v_terms[3] * v_terms[4]
                   when public.port_is_free(p_port) then 0 else public.country_factor(v_stance) * public.regard_factor(p_player, p_port) end,   -- 0319: the factor she really pays; 0338: a pirate home asks no tax
    'fee', public.port_fee_of(v_terms, p_value),
$h$),
  ('world.board_sell_memo(uuid,uuid,jsonb,jsonb)', 1,
$h$  v_lean    boolean := coalesce((p_ctx->>'lean')::boolean, false);
$h$,
$h$  v_lean    boolean := coalesce((p_ctx->>'lean')::boolean, false);
  v_day     int := case when not v_lean then world.game_day() end;   -- 0553: the game day, read once a call (a row's open request; a lean read asks none)
$h$),
  ('world.board_sell_memo(uuid,uuid,jsonb,jsonb)', 2,
$h$                        (select jsonb_build_object('premium_pct', c.premium_pct, 'days_left', c.expires_day - world.game_day())
                           from public.trade_contracts c
                          where c.port_id = r.id and c.good_id = p_good and c.status = 'open' and c.expires_day >= world.game_day()
$h$,
$h$                        (select jsonb_build_object('premium_pct', c.premium_pct, 'days_left', c.expires_day - v_day)   -- 0553: the game day, read once
                           from public.trade_contracts c
                          where c.port_id = r.id and c.good_id = p_good and c.status = 'open' and c.expires_day >= v_day
$h$);

  -- ── 3. THE PROBE (rolled back): three companies, the switches as prod has them; every answer before and after ──
  begin
    v_a := public.new_house('00000000-0553-4000-8000-0000000000a1', 'Casa Carga 0553', 'PRT');
    v_b := public.new_house('00000000-0553-4000-8000-0000000000b1', 'Casa Nova 0553', 'PRT');
    v_c := public.new_house('00000000-0553-4000-8000-0000000000c1', 'Casa Longe 0553', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    select f.id into v_fb from public.fleets f where f.player_id = v_b;
    select f.id into v_fc from public.fleets f where f.player_id = v_c;
    if (select count(*) from public.fleets f where f.id in (v_fa, v_fb, v_fc) and f.port_id = v_lis) <> 3 then
      raise exception '0553 self-assert FAIL: a Portuguese house does not start at Lisbon';
    end if;
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id in (v_fa, v_fb, v_fc);
    update public.players p set ducats = 50000 where p.id in (v_a, v_b, v_c);
    -- two of them founded before the seas were ordered by continent (public.seas_kept reads them), with a history (her title is read from it)
    update public.players p set created_at = '2026-01-01 00:00:00+00' where p.id in (v_a, v_c);
    for i in 1 .. 40 loop
      perform public.emit_event(v_a, 'VOYAGE_REPORT', jsonb_build_object('to', (array['SET', 'OPO', 'CAD', 'TAN', 'GIB'])[1 + i % 5], 'total_nm', 300 + i));
    end loop;
    for i in 1 .. 20 loop
      v_ev := public.emit_event(v_a, case when i % 2 = 0 then 'BOUGHT' else 'SOLD' end, '{}'::jsonb);
      perform public.credit(v_a, 'PROBE_0553', 100 + i, v_ev);
    end loop;
    -- her cargo as the owner's was: Sea Coal aboard at no cost (a Land haul); and the third fleet with it too
    update public.ships s set cargo = coalesce(s.cargo, '{}'::jsonb) || jsonb_build_object('coal', 5),
                              cargo_basis = coalesce(s.cargo_basis, '{}'::jsonb) || jsonb_build_object('coal', 0)
     where s.id in (select distinct on (s0.fleet_id) s0.id from public.ships s0 where s0.fleet_id in (v_fa, v_fc) order by s0.fleet_id, s0.is_flagship desc, s0.id);
    -- the third fleet lies at a harbour beyond the boundary: her way home is shut to her (public.sea_beyond), every harbour is open by her pass home
    select p.id into v_far
      from public.ports p join public.sea_leg_asks a on a.from_port = p.id and a.to_port = p.id join public.sea_zones z on z.code = a.zones[1]
     where p.kind = 'HARBOUR' and z.title_min > 1 order by z.title_min desc, p.code limit 1;
    if v_far is null then
      raise exception '0553 self-assert FAIL: no harbour lies beyond the boundary';
    end if;
    update public.fleets f set port_id = v_far where f.id = v_fc;
    -- the switches as prod has them, lit after the houses are founded (a world with the economy open founds them from nothing; prod's is closed already)
    update public.world_config set value = 'true'::jsonb where key = any (c_lit) and value is distinct from 'true'::jsonb;
    update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
    if public.sea_beyond(v_a, v_fa) or not public.sea_beyond(v_c, v_fc) or not public.seas_judged() or cardinality(public.sea_closed(v_a, v_fa)) = 0 then
      raise exception '0553 self-assert FAIL: the probe''s seas are not as meant (a fleet at home within the boundary, one beyond it, seas shut)';
    end if;

    -- BEFORE
    v_ans0 := pg_temp.answers_0553(v_a, v_fa, v_b, v_fb, v_c, v_fc, v_far);
    perform cmd.assume_identity('00000000-0553-4000-8000-0000000000a1');
    v_t := clock_timestamp();
    perform world.good_board(v_coal, v_fa);
    v_ms0 := round(extract(epoch from clock_timestamp() - v_t) * 1000);

    -- THE HUNKS AND THE CONVERSION (in the probe; made again for good in step 4)
    for v_h in select h.fn from hunks_0553 h group by h.fn order by h.fn loop
      v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
      for x in select * from hunks_0553 h where h.fn = v_h.fn order by h.ord loop
        if (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old) <> 1 then
          raise exception '0553 refuses: hunk % of % is not in its live body once', x.ord, x.fn;
        end if;
        v_def := replace(v_def, x.old, x.new);
      end loop;
      execute v_def;
    end loop;
    for x in select r.ord, r.fn from readers_0553 r order by r.ord loop
      v_tried := v_tried || jsonb_build_object(x.fn, md5(pg_temp.plan_once_0553(x.fn::regprocedure)));
    end loop;

    -- AFTER
    v_ans1 := pg_temp.answers_0553(v_a, v_fa, v_b, v_fb, v_c, v_fc, v_far);
    perform cmd.assume_identity('00000000-0553-4000-8000-0000000000a1');
    v_t := clock_timestamp();
    perform world.good_board(v_coal, v_fa);
    v_ms1 := round(extract(epoch from clock_timestamp() - v_t) * 1000);

    if v_ans1 is distinct from v_ans0 or (select count(*) from jsonb_object_keys(v_ans0)) <> 22 then
      raise exception '0553 self-assert FAIL: an answer moved: %',
        coalesce((select string_agg(k || ': ' || left(v_ans0->>k, 200) || ' / ' || left(coalesce(v_ans1->>k, '-'), 200), '; ') from jsonb_object_keys(v_ans0) k
                   where v_ans0->k is distinct from v_ans1->k), (select count(*) from jsonb_object_keys(v_ans0))::text || ' answers, not 22');
    end if;
    -- the probe asked what it was meant to: a board of her cargo with priced sell rows and dues, a bought-first board, rows the seas close, two passes
    if (v_ans0->>'board:a')::jsonb->'qty'->>'basis' <> 'on_board' or (v_ans0->>'board:b')::jsonb->'qty'->>'basis' = 'on_board'
       or (select count(*) from jsonb_array_elements((v_ans0->>'board:a')::jsonb->'sell') e where (e->>'quoted')::boolean) < 1
       or (select count(*) from jsonb_array_elements((v_ans0->>'board:a')::jsonb->'sell') e where e->'dues'->>'fee' is not null and e->'dues'->>'factor' is not null) < 1
       or (select count(*) from jsonb_array_elements((v_ans0->>'board:a')::jsonb->'sell') e where e->'sea'->>'refusal' is not null) < 1
       or jsonb_array_length((v_ans0->>'board:b')::jsonb->'buy') < 1
       or (v_ans0->>'reach:a:lis:120') not like '%|%' then
      raise exception '0553 self-assert FAIL: the probe''s boards do not show what they were meant to (her cargo priced with dues, a bought-first board, a sea that refuses)';
    end if;
    v_note := format('22 answers the same (three boards, %s and %s and %s sell rows, %s priced; a lean read; five passages; the dues of %s harbours; the ten readers); her board %s -> %s ms',
                     jsonb_array_length((v_ans0->>'board:a')::jsonb->'sell'), jsonb_array_length((v_ans0->>'board:b')::jsonb->'sell'),
                     jsonb_array_length((v_ans0->>'board:c')::jsonb->'sell'),
                     (select count(*) from jsonb_array_elements((v_ans0->>'board:a')::jsonb->'sell') e where (e->>'quoted')::boolean),
                     (select count(*) from public.ports p where p.kind = 'HARBOUR'), v_ms0, v_ms1);
    raise exception using errcode = 'ZX553', message = 'PROBE_ROLLBACK_0553';
  exception when sqlstate 'ZX553' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Carga 0553', 'Casa Nova 0553', 'Casa Longe 0553')) then
    raise exception '0553 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 4. FOR GOOD (the probe's were rolled back with it): the hunks, each reversing; the ten readers, each unwrapping to its SQL body ──
  for v_h in select h.fn from hunks_0553 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0553 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0553 refuses: hunk % of % is found % times in the live body, not once', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0553 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0553 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0553 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;
  for x in select r.ord, r.fn, r.md5, (select p.proretset from pg_proc p where p.oid = to_regprocedure(r.fn)) as is_set,
                  (select replace(p.prosrc, E'\r', '') from pg_proc p where p.oid = to_regprocedure(r.fn)) as src
             from readers_0553 r order by r.ord loop
    v_def := pg_temp.plan_once_0553(x.fn::regprocedure);
    if v_def <> pg_temp.wrap_0553(x.src, x.is_set) or md5(x.src) <> x.md5 or md5(v_def) is distinct from v_tried->>x.fn
       or (select l.lanname from pg_proc p join pg_language l on l.oid = p.prolang where p.oid = to_regprocedure(x.fn)) <> 'plpgsql' then
      raise exception '0553 self-assert FAIL: % is not its SQL body inside the wrapper, or not the body the probe tried', x.fn;
    end if;
  end loop;

  -- ── 5. SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select r.fn::regprocedure::oid from readers_0553 r))) <> v_fn_before then
    raise exception '0553 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(u.q || ':' || coalesce(p.proacl::text, '') || ':' || p.proowner::text || ':' || p.prosecdef::text || ':' || coalesce(p.proconfig::text, '')
                        || ':' || p.provolatile::text || p.proisstrict::text || p.proparallel::text || p.proleakproof::text || ':' || p.procost::text || ':' || p.prorows::text
                        || ':' || p.proretset::text || ':' || p.prorettype::text || ':' || p.proargtypes::text || ':' || coalesce(p.proargnames::text, '')
                        || ':' || coalesce(p.proallargtypes::text, '') || ':' || coalesce(p.proargmodes::text, '') || ':' || coalesce(pg_get_expr(p.proargdefaults, 0), ''),
                        ',' order by u.q))
        from (select unnest(c_hunked) as q union all select r.fn from readers_0553 r) u join pg_proc p on p.oid = to_regprocedure(u.q)) <> v_meta
     or (select string_agg(u.q || ':' || has_function_privilege('anon', u.q, 'execute')::text || has_function_privilege('authenticated', u.q, 'execute')::text
                           || has_function_privilege('service_role', u.q, 'execute')::text, ',' order by u.q)
           from (select unnest(c_hunked) as q union all select r.fn from readers_0553 r) u) <> v_priv then
    raise exception '0553 self-assert FAIL: the grants, volatility, definer, search path, owner, arguments or type of a body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0553 self-assert FAIL: a knob moved';
  end if;
  if (select count(*) from regexp_matches(pg_get_functiondef('world.good_board(uuid,uuid,uuid,numeric)'::regprocedure), 'public\.sea_routes\(', 'g')) <> 1
     or (select count(*) from regexp_matches(pg_get_functiondef('voyage.reach_passage(uuid,uuid,uuid,numeric)'::regprocedure), 'public\.sea_closed\(', 'g')) <> 1
     or (select count(*) from regexp_matches(pg_get_functiondef('public.port_dues(uuid,uuid,numeric)'::regprocedure), 'public\.port_fee\(', 'g')) <> 0
     or pg_get_functiondef('world.board_sell_memo(uuid,uuid,jsonb,jsonb)'::regprocedure) like '%c.expires_day >= world.game_day()%' then
    raise exception '0553 self-assert FAIL: a board asks the routes'' seas twice, a passage the seas twice, the dues the fee again, or a sell row the game day';
  end if;

  if clock_timestamp() - v_t0 > interval '120 seconds' then
    raise exception '0553 self-assert FAIL: the file took % (budget 120 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0553 self-assert ok: A GOOD''S BOARD IS READ FAST. Ten SQL readers plan once (plpgsql, their bodies word for word); seven hunks, each once and reversing; no other function or knob moved. Probe: %. % ms.', v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;

drop function pg_temp.answers_0553(uuid, uuid, uuid, uuid, uuid, uuid, uuid);
drop function pg_temp.plan_once_0553(regprocedure);
drop function pg_temp.wrap_0553(text, boolean);
