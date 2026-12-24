-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 257 - A GOOD'S BOARD IS READ FAST  (migration 0553; docs/dev-log/2026-12-07-board-fast.md)
--
--   Two companies, the switches as prod has them (the economy closed, the purses and regard lit, the seas lit, the boundary at 1): one with cargo
--   aboard at Lisbon, one lying beyond the boundary. The 0552 bodies are made again here as pg_temp copies (0553's hunks reversed, text for text)
--   and asked beside the live ones: the same answers; and the live ones ask less (the calls counted by pg_stat_xact_user_functions, this
--   transaction alone). Its own companies; rolled back by proof.mjs.
--
-- @pass GBF_BOARD     world.good_board answers as its 0552 body did (her cargo, and from beyond the boundary) and asks the routes' seas once (0552: twice)
-- @pass GBF_PASSAGE   voyage.reach_passage answers as its 0552 body did for five caps and both fleets (120 nm shuts harbours: two passes)
-- @pass GBF_DUES      public.port_dues answers as its 0552 body did at every harbour, and asks her regard factor once a harbour (0552: twice)
-- @pass GBF_READERS   the ten readers are plpgsql with their SQL body word for word inside 0487's wrapper, STABLE, their definer and search path kept
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  v_a uuid; v_c uuid; v_fa uuid; v_fc uuid; v_def text; x record; h record; v_old text; v_new text; v_bad text := ''; v_n0 bigint; v_n1 bigint; i int;
  v_lis  uuid := (select id from public.ports where code = 'LIS' and kind = 'HARBOUR');
  v_coal uuid := (select id from public.goods where code = 'coal');
  v_far  uuid;
begin
  perform set_config('track_functions', 'all', true);
  v_a := public.new_house('00000000-0553-4000-8000-0000000002a1', 'Casa Carga 257', 'PRT');
  v_c := public.new_house('00000000-0553-4000-8000-0000000002c1', 'Casa Longe 257', 'PRT');
  select id into v_fa from public.fleets where player_id = v_a;
  select id into v_fc from public.fleets where player_id = v_c;
  update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id in (v_fa, v_fc);
  update public.players set ducats = 50000, created_at = '2026-01-01 00:00:00+00' where id in (v_a, v_c);
  update public.ships s set cargo = coalesce(s.cargo, '{}'::jsonb) || jsonb_build_object('coal', 5),
                            cargo_basis = coalesce(s.cargo_basis, '{}'::jsonb) || jsonb_build_object('coal', 0)
   where s.id in (select distinct on (s0.fleet_id) s0.id from public.ships s0 where s0.fleet_id in (v_fa, v_fc) order by s0.fleet_id, s0.is_flagship desc, s0.id);
  select p.id into v_far
    from public.ports p join public.sea_leg_asks a on a.from_port = p.id and a.to_port = p.id join public.sea_zones z on z.code = a.zones[1]
   where p.kind = 'HARBOUR' and z.title_min > 1 order by z.title_min desc, p.code limit 1;
  update public.fleets set port_id = v_far where id = v_fc;
  update public.world_config set value = 'true'::jsonb
   where key in ('economy_closed', 'city_treasury_enabled', 'regard_enabled', 'pirate_ports_free', 'logbook_enabled', 'sea_conditions_bite', 'sea_courses_enabled', 'levels_bite', 'crew_bite');
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  if public.sea_beyond(v_a, v_fa) or not public.sea_beyond(v_c, v_fc) then
    raise exception 'PROOF 257 FAIL: the scene''s seas are not as meant (one fleet within the boundary, one beyond it)';
  end if;

  -- 0552's three bodies, as pg_temp copies: 0553's hunks reversed (the texts of the migration, word for word)
  create temp table p257_hunks (fn text, ord int, old text, new text) on commit drop;
  insert into p257_hunks values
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
  -- 0591 CUT TWO LINES OF THIS HUNK AGAIN (coin opens the level: a leg with a harbour of a square she paid for at either end is judged by her hull
  -- alone, 'case when v_paid[..] then v_hull else v_closed end' where 0553 wrote 'v_closed'), so 0553's own words are no longer in the live body and
  -- this proof failed on 'hunk 1 ... is not in the live body once'. The hunk below is 0553's with those two lines as they read today, in its old
  -- text and its new alike: the copy made from it is today's body with 0553's cut alone taken out, and the passages must still be the same. (No
  -- company here holds a square of her own, so v_paid is null and every such line reads v_closed, as 0553 wrote it.)
  ('voyage.reach_passage(uuid,uuid,uuid,numeric)', 1,
$h$    select array_agg(coalesce(not s.zones && (case when v_paid[a.i] or v_paid[b.j] then v_hull else v_closed end), true) or x.to_port is not null order by a.i, b.j)   -- 0513: or on her pass home
      into ok
$h$,
$h$    -- 0553: ONLY THE LEGS BETWEEN HARBOURS OPEN TO HER ARE ASKED OF THE SEAS AND SEARCHED. Which harbours are open is read here, before the legs (the
    -- very reading v_open takes below, from the same two answers). A leg into a harbour shut to her is never taken (v_open) and one out of it is
    -- never looked at (no passage reaches it), so the searches below are the same searches over fewer legs: the same passages. With her way home
    -- shut to her every harbour is open (0513) and every leg is kept, as before.
    if not v_beyond then
      select array_agg(a.id = p_from or coalesce(not s.zones && (case when v_paid[a.i] then v_hull else v_closed end), true) order by a.i)
        into v_open
        from unnest(v_ids) with ordinality a(id, i)
        left join public.sea_leg_asks s on s.from_port = a.id and s.to_port = a.id;
      select coalesce(array_agg(q.o order by q.o), '{}'), array_agg(q.w order by q.o) into v_at, v_aw
        from unnest(v_at, v_aw) q(o, w)
       where v_open[(q.o - 1) / v_n + 1] and v_open[(q.o - 1) % v_n + 1];
    end if;
    select array_agg(coalesce(not s.zones && (case when v_paid[a.i] or v_paid[b.j] then v_hull else v_closed end), true) or x.to_port is not null order by a.i, b.j)   -- 0513: or on her pass home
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
  for h in select * from (values ('world.good_board(uuid,uuid,uuid,numeric)', 'FUNCTION world.good_board(', 'FUNCTION pg_temp.board_0552('),
                                 ('voyage.reach_passage(uuid,uuid,uuid,numeric)', 'FUNCTION voyage.reach_passage(', 'FUNCTION pg_temp.reach_0552('),
                                 ('public.port_dues(uuid,uuid,numeric)', 'FUNCTION public.port_dues(', 'FUNCTION pg_temp.dues_0552(')) q(fn, was, becomes) loop
    v_def := replace(pg_get_functiondef(h.fn::regprocedure), E'\r', '');
    for x in select * from p257_hunks k where k.fn = h.fn order by k.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception 'PROOF 257 FAIL: 0553''s hunk % of % is not in the live body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    execute replace(v_def, h.was, h.becomes);
  end loop;

  -- ── GBF_BOARD ──
  for x in select * from (values ('00000000-0553-4000-8000-0000000002a1'::uuid, v_fa), ('00000000-0553-4000-8000-0000000002c1', v_fc)) q(uid, fl) loop
    perform cmd.assume_identity(x.uid);
    select coalesce(sum(calls) filter (where funcname = 'sea_routes'), 0) into v_n0 from pg_stat_xact_user_functions;
    v_old := pg_temp.board_0552(v_coal, x.fl)::text;
    select coalesce(sum(calls) filter (where funcname = 'sea_routes'), 0) - v_n0 into v_n0 from pg_stat_xact_user_functions;
    select coalesce(sum(calls) filter (where funcname = 'sea_routes'), 0) into v_n1 from pg_stat_xact_user_functions;
    v_new := world.good_board(v_coal, x.fl)::text;
    select coalesce(sum(calls) filter (where funcname = 'sea_routes'), 0) - v_n1 into v_n1 from pg_stat_xact_user_functions;
    if v_new is distinct from v_old or v_n0 <> 2 or v_n1 <> 1 or jsonb_array_length(v_new::jsonb->'sell') < 1
       or not exists (select 1 from jsonb_array_elements(v_new::jsonb->'sell') e where e ? 'sea') then
      raise exception 'PROOF 257 FAIL: a board moved, or asked the routes'' seas % times (0552: %): % / %', v_n1, v_n0, left(v_old, 300), left(v_new, 300);
    end if;
  end loop;
  raise notice 'PASS: GBF_BOARD - two boards the same as 0552''s (% sell rows, % of them closed by a sea); the routes'' seas asked % time (0552: %)',
    jsonb_array_length(v_new::jsonb->'sell'),
    (select count(*) from jsonb_array_elements(world.good_board(v_coal, v_fc)->'sell') e where e->'sea'->>'refusal' is not null), v_n1, v_n0;

  -- ── GBF_PASSAGE ──
  i := 0;
  for x in select * from (values (v_a, v_fa, v_lis, null::numeric), (v_a, v_fa, v_lis, 120), (v_a, v_fa, v_lis, 500), (v_a, v_fa, v_far, 250), (v_c, v_fc, v_far, 500),
                                 (v_c, v_fc, v_lis, 120)) q(pl, fl, port, cap) loop
    v_old := (select string_agg(concat_ws('|', r.code, r.nm, r.direct_nm, r.stops::text, r.max_leg_nm, r.shut_leg_nm), ',' order by r.code) from pg_temp.reach_0552(x.pl, x.fl, x.port, x.cap) r);
    v_new := (select string_agg(concat_ws('|', r.code, r.nm, r.direct_nm, r.stops::text, r.max_leg_nm, r.shut_leg_nm), ',' order by r.code) from voyage.reach_passage(x.pl, x.fl, x.port, x.cap) r);
    if v_new is distinct from v_old or v_new is null then
      v_bad := v_bad || format(' %s/%s', x.port, x.cap);
    end if;
    i := i + 1;
  end loop;
  if v_bad <> '' then
    raise exception 'PROOF 257 FAIL: a passage moved:%', v_bad;
  end if;
  raise notice 'PASS: GBF_PASSAGE - % passages the same as 0552''s; from Lisbon within 120 nm % harbours reached, % shut by the cap', i,
    (select count(*) from voyage.reach_passage(v_a, v_fa, v_lis, 120) r where r.nm is not null),
    (select count(*) from voyage.reach_passage(v_a, v_fa, v_lis, 120) r where r.nm is null and r.shut_leg_nm is not null);

  -- ── GBF_DUES ──
  select coalesce(sum(calls) filter (where funcname = 'regard_factor'), 0) into v_n0 from pg_stat_xact_user_functions;
  v_old := (select jsonb_agg(jsonb_build_array(p.code, pg_temp.dues_0552(p.id, v_a, null), pg_temp.dues_0552(p.id, v_a, 12345.67), pg_temp.dues_0552(p.id, null, 100)) order by p.code)
              from public.ports p where p.kind = 'HARBOUR')::text;
  select coalesce(sum(calls) filter (where funcname = 'regard_factor'), 0) - v_n0 into v_n0 from pg_stat_xact_user_functions;
  select coalesce(sum(calls) filter (where funcname = 'regard_factor'), 0) into v_n1 from pg_stat_xact_user_functions;
  v_new := (select jsonb_agg(jsonb_build_array(p.code, public.port_dues(p.id, v_a, null), public.port_dues(p.id, v_a, 12345.67), public.port_dues(p.id, null, 100)) order by p.code)
              from public.ports p where p.kind = 'HARBOUR')::text;
  select coalesce(sum(calls) filter (where funcname = 'regard_factor'), 0) - v_n1 into v_n1 from pg_stat_xact_user_functions;
  if v_new is distinct from v_old or v_new not like '%"fee"%' or v_n1 >= v_n0 then
    raise exception 'PROOF 257 FAIL: the dues moved, served no fee, or asked her regard factor % times (0552: %)', v_n1, v_n0;
  end if;
  raise notice 'PASS: GBF_DUES - the dues of % harbours the same as 0552''s; her regard factor asked % times (0552: %)',
    (select count(*) from public.ports p where p.kind = 'HARBOUR'), v_n1, v_n0;

  -- ── GBF_READERS ──
  select string_agg(r.fn, ', ') into v_bad
    from (values ('public.sea_refusal(integer,numeric,text[],jsonb,integer)', true), ('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)', true),
                 ('public.sea_open_rung(boolean)', false), ('public.passage_needs(uuid,numeric)', true), ('public.passage_reach_nm(uuid)', true),
                 ('public.passage_reach_at(integer)', true), ('public.skill_level(uuid,text)', true), ('public.city_capital(uuid)', true),
                 ('public.pirate_power(uuid)', true), ('public.wanted_nations(uuid,timestamp with time zone)', true)) r(fn, definer)
    left join pg_proc p on p.oid = to_regprocedure(r.fn)
    left join pg_language l on l.oid = p.prolang
   where p.oid is null or l.lanname <> 'plpgsql' or p.provolatile <> 's' or p.prosecdef is distinct from r.definer
      or p.proconfig is distinct from case when r.definer then array['search_path=public, pg_temp'] end
      or p.prosrc not like E'\n#variable_conflict use_column\nbegin\n  -- 0553: plpgsql so its plan is kept for the session%'
      or p.prosrc !~ (case when p.proretset then E'\n  ;\nend\n$' else E'\n  \\);\nend\n$' end);
  if v_bad is not null then
    raise exception 'PROOF 257 FAIL: not a plan-once reader as 0553 left it: %', v_bad;
  end if;
  raise notice 'PASS: GBF_READERS - ten readers plpgsql, their SQL bodies inside 0487''s wrapper, STABLE, definer and search path kept';
end $p$;
