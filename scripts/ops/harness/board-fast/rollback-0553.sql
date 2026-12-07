-- 0553 ROLLBACK DRAFT (a WRITE: never run on prod by hand; it becomes the next migration if 0553 must go). Reverses the seven hunks (the NEW texts
-- of the migration back to their OLD ones, each once) and writes the ten readers back as LANGUAGE sql, their body taken out of its 0553 wrapper.
-- Every answer is the same either way: only the time of the reads goes back.
do $$ begin if inet_server_addr() is not null then raise exception 'local PGlite world only: this scene writes'; end if; end $$;
do $r$
declare
  v_def text;
  v_src text;
  v_old text;
  v_top text;
  v_end text;
  h     record;
  x     record;
  c_head constant text := E'\n#variable_conflict use_column\nbegin\n'
    || E'  -- 0553: plpgsql so its plan is kept for the session (PostgreSQL 17 plans a SQL body again at every call: 0487''s rule); the body is its SQL body, word for word\n';
begin
  create temp table rb_0553 (fn text, ord int, old text, new text) on commit drop;
  insert into rb_0553 values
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
  for h in select k.fn from rb_0553 k group by k.fn order by k.fn loop
    v_def := replace(pg_get_functiondef(h.fn::regprocedure), E'\r', '');
    for x in select * from rb_0553 k where k.fn = h.fn order by k.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception 'rollback 0553 refuses: hunk % of % is not in the live body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    execute v_def;
  end loop;
  for x in select r.fn, p.proretset, replace(p.prosrc, E'\r', '') as src
             from (values ('public.sea_refusal(integer,numeric,text[],jsonb,integer)'), ('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)'), ('public.sea_open_rung(boolean)'), ('public.passage_needs(uuid,numeric)'), ('public.passage_reach_nm(uuid)'), ('public.passage_reach_at(integer)'), ('public.skill_level(uuid,text)'), ('public.city_capital(uuid)'), ('public.pirate_power(uuid)'), ('public.wanted_nations(uuid,timestamp with time zone)')) r(fn)
             join pg_proc p on p.oid = r.fn::regprocedure loop
    v_src := x.src;
    v_top := c_head || (case when x.proretset then '  return query' else '  return (' end);
    v_end := (case when x.proretset then E'
  ;
end
' else E'
  );
end
' end);
    if left(v_src, length(v_top)) <> v_top or right(v_src, length(v_end)) <> v_end then
      raise exception 'rollback 0553 refuses: % is not inside its 0553 wrapper', x.fn;
    end if;
    v_old := substr(v_src, length(v_top) + 1, length(v_src) - length(v_top) - length(v_end));
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    if (length(v_def) - length(replace(v_def, v_src, ''))) / length(v_src) <> 1 or v_def not like E'%\n LANGUAGE plpgsql\n%' then
      raise exception 'rollback 0553 refuses: % does not show LANGUAGE plpgsql and its body once', x.fn;
    end if;
    execute replace(replace(v_def, v_src, v_old), E'\n LANGUAGE plpgsql\n', E'\n LANGUAGE sql\n');
  end loop;
end $r$;
