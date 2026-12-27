-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 276 - THE WEEK TELLS ITS NEWS  (migration 0576; owner row 413 R2: one or two news lines with each weekly price turn)
--
--   world.week_news() serves the WEEK_UP / WEEK_DOWN lines the weekly turn (public.week_turn, 0572) posted. This proof lights the weekly
--   list in its own transaction, turns it twice through the real writer with a hidden market that moved in between, and shows the
--   lines are TRUE to the two lists: each line's before is the old list's price of its pair, its after is the new list's, its
--   percent is the move between them, and nothing is said that the lists do not say.
--
-- @pass WN_DARK    dark, the read is {on: false, items: []}; lit with the first list (no previous list), items []
-- @pass WN_TRUE    after the second turn the read carries one or two lines of the standing week; each line's before / after are the two lists'
--                  prices of its pair and its percent is the move between them; the bigger rise is first when both are told
-- @pass WN_RULES   a harbour in a SHUT square is never named (the squares' own test); a move above the cap (or below the floor) is left out;
--                  no line when nothing is within the cap
-- @pass WN_WEEK    the next week's turn replaces the lines: the read tells the new week's, none of the old week's
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  v_lis  uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_good uuid;
  v_r    jsonb;
  v_it   jsonb;
  v_wk1  jsonb;
  v_ids1 jsonb;
begin
  if to_regprocedure('world.week_news()') is null then
    raise exception 'PROOF 276: 0576 is not in this world';
  end if;
  select pg.good_id into v_good from public.port_goods pg where pg.port_id = v_lis and public.port_offers(pg.port_id, pg.good_id) and pg.stock >= 100
   order by pg.stock desc, pg.good_id limit 1;
  if v_good is null then raise exception 'PROOF 276: Lisbon sells no good'; end if;

  -- ── DARK, then the first list ──
  v_r := world.week_news();
  if v_r <> jsonb_build_object('on', false, 'week', null, 'items', '[]'::jsonb, 'rumours', '[]'::jsonb, 'rumour_at', null) then raise exception 'WN_DARK: %', v_r; end if;   -- 0599: + the rumour's two keys, empty
  update public.world_config set value = 'true'::jsonb where key = 'week_prices_enabled';
  perform public.week_turn(now());
  v_r := world.week_news();
  if (v_r ->> 'on')::boolean is not true or jsonb_array_length(v_r -> 'items') <> 0 or (v_r ->> 'week')::timestamptz <> public.week_start(now()) then
    raise exception 'WN_DARK: the first list tells news: %', v_r;
  end if;
  raise notice 'PASS: WN_DARK — dark {on: false, items: []}; the first list has no previous one to move from: no line';

  -- ── THE SECOND TURN: the hidden market moved, the lines are the two lists' ──
  create temp table was_276 on commit drop as select pg.port_id, pg.good_id, pg.list_mid as was from public.port_goods pg;
  update public.port_goods pg set stock = greatest(1, round(pg.stock / 8)), drift = pg.drift + 0.3, glut = least(0.2, pg.glut + 0.1)
   where pg.port_id = v_lis and pg.good_id = v_good;
  update public.world_config set value = '100000'::jsonb where key = 'week_news_cap_pct';   -- the hidden move is far above the default cap
  perform public.week_turn(now() + interval '7 days');
  v_r := world.week_news();
  if jsonb_array_length(v_r -> 'items') not between 1 and 2 or (v_r ->> 'week')::timestamptz <> public.week_start(now() + interval '7 days') then
    raise exception 'WN_TRUE: the second turn tells % line(s) for week %', jsonb_array_length(v_r -> 'items'), v_r ->> 'week';
  end if;
  for v_it in select e from jsonb_array_elements(v_r -> 'items') e loop
    if v_it ->> 'kind' <> (case when (v_it #>> '{detail,pct}')::numeric > 0 then 'WEEK_UP' else 'WEEK_DOWN' end) or v_it ->> 'port_id' is null or v_it ->> 'good_id' is null
       or (select round(b.was, 2) from was_276 b where b.port_id = (v_it ->> 'port_id')::uuid and b.good_id = (v_it ->> 'good_id')::uuid) is distinct from (v_it #>> '{detail,before}')::numeric
       or (select round(pg.list_mid, 2) from public.port_goods pg where pg.port_id = (v_it ->> 'port_id')::uuid and pg.good_id = (v_it ->> 'good_id')::uuid) is distinct from (v_it #>> '{detail,after}')::numeric
       or abs(((v_it #>> '{detail,after}')::numeric / (v_it #>> '{detail,before}')::numeric - 1) * 100 - (v_it #>> '{detail,pct}')::numeric) > 0.2
       or (v_it #>> '{detail,words,p}') <> format('%s%s%%', (array['-', '+'])[1 + ((v_it #>> '{detail,pct}')::numeric > 0)::int], round(abs((v_it #>> '{detail,pct}')::numeric))) then
      raise exception 'WN_TRUE: a line is not the two lists'' own: %', v_it;
    end if;
  end loop;
  if jsonb_array_length(v_r -> 'items') = 2 and (v_r #>> '{items,0,detail,pct}')::numeric <= (v_r #>> '{items,1,detail,pct}')::numeric then
    raise exception 'WN_TRUE: the rise is not first: %', v_r;
  end if;
  v_wk1 := v_r -> 'week';
  select jsonb_agg(e -> 'id' order by (e ->> 'id')::bigint) into v_ids1 from jsonb_array_elements(v_r -> 'items') e;
  raise notice 'PASS: WN_TRUE — % line(s), each one the old list''s price, the new list''s and the move between them', jsonb_array_length(v_r -> 'items');

  -- ── THE THIRD TURN replaces the lines ──
  update public.port_goods pg set stock = pg.stock * 8, drift = pg.drift - 0.3
   where pg.port_id = v_lis and pg.good_id = v_good;
  perform public.week_turn(now() + interval '14 days');
  v_r := world.week_news();
  if v_r -> 'week' = v_wk1 or (v_r ->> 'week')::timestamptz <> public.week_start(now() + interval '14 days')
     or exists (select 1 from jsonb_array_elements(v_r -> 'items') e where v_ids1 @> jsonb_build_array(e -> 'id')) then
    raise exception 'WN_WEEK: the new week tells the old week''s lines: %', v_r;
  end if;
  raise notice 'PASS: WN_WEEK — the next week''s turn tells its own lines (%), none of last week''s', jsonb_array_length(v_r -> 'items');

  -- ── THE RULES: a shut square tells nothing; a jump above the cap is not news ──
  update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
  update public.map_squares set open = false where id = public.harbour_square(v_lis);
  update public.port_goods pg set stock = greatest(1, round(pg.stock / 8)), drift = pg.drift + 0.3, glut = least(0.2, pg.glut + 0.1)
   where pg.port_id = v_lis and pg.good_id = v_good;
  perform public.week_turn(now() + interval '21 days');
  v_r := world.week_news();
  if exists (select 1 from jsonb_array_elements(v_r -> 'items') e where public.square_shut(public.harbour_square((e ->> 'port_id')::uuid)))
     or exists (select 1 from public.world_news n where n.kind in ('WEEK_UP', 'WEEK_DOWN') and n.port_id = v_lis and n.at >= now() - interval '1 minute'
                  and n.key like 'week:' || to_char(public.week_start(now() + interval '21 days') at time zone 'Asia/Seoul', 'YYYYMMDD') || '%') then
    raise exception 'WN_RULES: a harbour in a shut square is named: %', v_r;
  end if;
  update public.map_squares set open = true where id = public.harbour_square(v_lis);
  update public.world_config set value = '1'::jsonb where key = 'week_news_cap_pct';   -- every move is above 1 %: none is news
  update public.port_goods pg set stock = pg.stock * 8, drift = pg.drift - 0.3 where pg.port_id = v_lis and pg.good_id = v_good;
  perform public.week_turn(now() + interval '28 days');
  v_r := world.week_news();
  if jsonb_array_length(v_r -> 'items') <> 0 then
    raise exception 'WN_RULES: a move above the cap is told: %', v_r;
  end if;
  raise notice 'PASS: WN_RULES — a shut square is named by no line, and a move above the cap is left out';
end
$p$;
