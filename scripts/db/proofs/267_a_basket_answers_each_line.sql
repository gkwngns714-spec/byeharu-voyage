-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 267 - A BASKET ANSWERS EACH LINE, AND A PRICE SAYS WHAT IS USUAL  (migration 0564; owner row 406,
--   docs/design/ux-convenience-2026-12-07/PLAN.md Leg 1 "Trade in one visit")
--
--   A company where a new house founds, as a player will live Trade's two faces: a Buy basket and Sell all, through cmd.trade_each,
--   as her. Its own company; rolled back by proof.mjs.
--
-- @pass TE_BUY     a Buy basket whose later line cannot be paid buys the earlier lines and keeps that line with its reason (it is not
--                  refused whole); the receipt is the purse's own move
-- @pass TE_SELL    Sell all of the hold with a line for a good she does not carry: every good aboard is sold in one call, that line
--                  stays with its reason; a line that asks more than she carries sells what she has
-- @pass TE_PROFIT  each sold line says the sale's own figures, those of its SOLD event: trip_net (the one profit of the trip), the
--                  dock fee, the tax and the profit; the dry run said the same trip_net before the press; a bought line says none
-- @pass TE_NONE    a dry run moves nothing; a basket none of whose lines can go leaves purse, cargo, events, ledger and her fleet's
--                  version as they were, and answers no receipt
-- @pass TE_WHOLE   the all-or-none basket (cmd.trade_basket) and the plan door (cmd.issue_lines) are as they were: the same lines are
--                  refused whole by the one, and one good line through either basket door is the same receipt
-- @pass TE_USUAL   every row of the quay carries `usual`, the one price expression at rest; a row put at rest is priced at it
-- ═══════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_uid constant uuid := '00000000-0564-4000-8000-0000000002a1';
  v_p uuid; v_f uuid; v_here uuid; v_g text[]; v_gone text; v_id1 uuid; v_r jsonb; v_d jsonb; v_b jsonb;
  v_buy jsonb; v_purse bigint; v_s0 text; v_s1 text; v_rows int; v_bad int;
begin
  v_p := public.new_house(c_uid, 'Casa Cesto 267', 'PRT');
  select f.id, f.port_id into v_f, v_here from public.fleets f where f.player_id = v_p;
  update public.players set ducats = 50000 where id = v_p;
  perform cmd.assume_identity(c_uid);
  select array_agg(q.code order by q.code) into v_g
    from (select g.code from public.goods g
           where public.port_offers(v_here, g.id) and (public.fleet_buy_capacity(v_f, g.id)->>'max_qty')::numeric >= 6
           order by g.code limit 3) q;
  if coalesce(cardinality(v_g), 0) < 3 then
    raise exception 'PROOF 267 FAIL: the scene has no three goods to buy at her quay';
  end if;
  select g.code into v_gone from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_here
   where g.code <> all (v_g) order by g.code limit 1;
  select g.id into v_id1 from public.goods g where g.code = v_g[1];

  -- TE_BUY: three lines, the second far past her purse
  select ducats into v_purse from public.players where id = v_p;
  v_r := cmd.trade_each(v_f, jsonb_build_array(jsonb_build_object('side', 'buy', 'good', v_g[1], 'qty', 4),
                                               jsonb_build_object('side', 'buy', 'good', v_g[2], 'qty', 5000000),
                                               jsonb_build_object('side', 'buy', 'good', v_g[3], 'qty', 2)),
                        (select f.version from public.fleets f where f.id = v_f), false);
  if (v_r->>'ok')::boolean is not true or jsonb_array_length(v_r #> '{receipt,lines}') <> 2 or jsonb_array_length(v_r->'refused') <> 1
     or (v_r #>> '{receipt,lines,0,index}')::int <> 0 or (v_r #>> '{receipt,lines,1,index}')::int <> 2
     or (v_r #>> '{refused,0,index}')::int <> 1 or v_r #>> '{refused,0,error_code}' not like 'E\_%' or coalesce(v_r #>> '{refused,0,error_message}', '') = ''
     or coalesce(public.fleet_cargo_qty(v_f, v_g[1]), 0) <> 4 or coalesce(public.fleet_cargo_qty(v_f, v_g[2]), 0) <> 0
     or coalesce(public.fleet_cargo_qty(v_f, v_g[3]), 0) <> 2
     or v_purse - (select ducats from public.players where id = v_p) <> (v_r #>> '{receipt,totals,bought}')::bigint
     or (v_r #>> '{receipt,purse,after}')::bigint <> (select ducats from public.players where id = v_p) then
    raise exception 'TE_BUY: a Buy basket with one line that cannot be paid did not buy the others: %', left(v_r::text, 800);
  end if;
  v_buy := v_r;
  raise notice 'PASS: TE_BUY — % 4 and % 2 bought for %, % 5,000,000 kept with its reason (%: %)', v_g[1], v_g[3],
    v_r #>> '{receipt,totals,bought}', v_g[2], v_r #>> '{refused,0,error_code}', v_r #>> '{refused,0,error_message}';

  -- TE_NONE: a dry run of the Sell all moves nothing; a basket none of whose lines can go leaves everything as it was
  select concat_ws('|', (select ducats from public.players where id = v_p), coalesce(public.fleet_cargo_qty(v_f, v_g[1]), 0),
                   coalesce(public.fleet_cargo_qty(v_f, v_g[3]), 0), (select f.version from public.fleets f where f.id = v_f),
                   (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p),
                   (select pg.stock::text from public.port_goods pg where pg.port_id = v_here and pg.good_id = v_id1))
    into v_s0;
  v_d := cmd.trade_each(v_f, jsonb_build_array(jsonb_build_object('side', 'sell', 'good', v_gone, 'qty', 2),
                                               jsonb_build_object('side', 'sell', 'good', v_g[1], 'qty', 4),
                                               jsonb_build_object('side', 'sell', 'good', v_g[3], 'qty', 900)), null, true);
  v_r := cmd.trade_each(v_f, jsonb_build_array(jsonb_build_object('side', 'sell', 'good', v_gone, 'qty', 2),
                                               jsonb_build_object('side', 'sell', 'good', v_g[2], 'qty', 1)),
                        (select f.version from public.fleets f where f.id = v_f), false);
  select concat_ws('|', (select ducats from public.players where id = v_p), coalesce(public.fleet_cargo_qty(v_f, v_g[1]), 0),
                   coalesce(public.fleet_cargo_qty(v_f, v_g[3]), 0), (select f.version from public.fleets f where f.id = v_f),
                   (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p),
                   (select pg.stock::text from public.port_goods pg where pg.port_id = v_here and pg.good_id = v_id1))
    into v_s1;
  if (v_d->>'ok')::boolean is not true or (v_d->>'dry')::boolean is not true or jsonb_array_length(v_d #> '{receipt,lines}') <> 2
     or (v_r->>'ok')::boolean is not true or jsonb_typeof(v_r->'receipt') <> 'null' or jsonb_array_length(v_r->'refused') <> 2
     or v_s1 is distinct from v_s0 or v_s0 is null then
    raise exception 'TE_NONE: a dry run or a basket that could do nothing left something behind: before % / after % / %', v_s0, v_s1, left(v_r::text, 500);
  end if;
  raise notice 'PASS: TE_NONE — a dry Sell all and a basket of two lines that cannot go: purse, cargo, events, ledger, stock and version as before (%)', v_s1;

  -- TE_WHOLE: the all-or-none basket refuses the same hold whole; one good line is the same receipt through both doors
  v_b := cmd.preview_basket(v_f, jsonb_build_array(jsonb_build_object('side', 'sell', 'good', v_gone, 'qty', 2),
                                                   jsonb_build_object('side', 'sell', 'good', v_g[1], 'qty', 4)));
  if (v_b->>'ok')::boolean is not false or (v_b->>'line')::int <> 0 or v_b->>'error_code' is distinct from v_d #>> '{refused,0,error_code}' then
    raise exception 'TE_WHOLE: the all-or-none basket did not refuse the same hold whole on the same line and code: %', left(v_b::text, 400);
  end if;
  v_b := cmd.preview_basket(v_f, jsonb_build_array(jsonb_build_object('side', 'sell', 'good', v_g[1], 'qty', 4)));
  v_r := cmd.trade_each(v_f, jsonb_build_array(jsonb_build_object('side', 'sell', 'good', v_g[1], 'qty', 4)), null, true);
  if (v_b->>'ok')::boolean is not true or v_r->'receipt' is distinct from v_b->'estimate' then
    raise exception 'TE_WHOLE: one good line is not the same receipt through both doors: % / %', left(v_r::text, 400), left(v_b::text, 400);
  end if;
  raise notice 'PASS: TE_WHOLE — cmd.preview_basket refuses the same hold whole (line 0, %); one good line is the same receipt through both doors', v_b->>'ok';

  -- TE_SELL: the Sell all, pressed: every good aboard sold in one call, the line for a good she does not carry kept with its reason
  select ducats into v_purse from public.players where id = v_p;
  v_r := cmd.trade_each(v_f, jsonb_build_array(jsonb_build_object('side', 'sell', 'good', v_gone, 'qty', 2),
                                               jsonb_build_object('side', 'sell', 'good', v_g[1], 'qty', 4),
                                               jsonb_build_object('side', 'sell', 'good', v_g[3], 'qty', 900)),
                        (select f.version from public.fleets f where f.id = v_f), false);
  if (v_r->>'ok')::boolean is not true or v_r #> '{receipt,totals}' is distinct from v_d #> '{receipt,totals}' or v_r->'refused' is distinct from v_d->'refused'
     or jsonb_array_length(v_r->'refused') <> 1 or (v_r #>> '{refused,0,index}')::int <> 0 or v_r #>> '{refused,0,good}' <> v_gone
     or (v_r #>> '{receipt,lines,1,index}')::int <> 2 or (v_r #>> '{receipt,lines,1,qty}')::numeric <> 2
     or coalesce(public.fleet_cargo_qty(v_f, v_g[1]), 0) <> 0 or coalesce(public.fleet_cargo_qty(v_f, v_g[3]), 0) <> 0
     or (select ducats from public.players where id = v_p) <> (v_r #>> '{receipt,purse,after}')::bigint
     or (select ducats from public.players where id = v_p) <= v_purse
     or (select count(*) from public.events e where e.player_id = v_p and e.kind = 'SOLD') <> 2 then
    raise exception 'TE_SELL: Sell all with one line that cannot sell did not sell the rest as its dry run said: % / dry %', left(v_r::text, 800), left(v_d::text, 300);
  end if;
  raise notice 'PASS: TE_SELL — one call sold % 4 and % 2 of 900 asked for % (as the dry run said); % kept with its reason (%: %)', v_g[1], v_g[3],
    v_r #>> '{receipt,totals,sold}', v_gone, v_r #>> '{refused,0,error_code}', v_r #>> '{refused,0,error_message}';

  -- TE_PROFIT: the two sold lines against their own SOLD events (hers, written by this call), and against the dry run
  select count(*), count(*) filter (where
           jsonb_typeof(l->'trip_net') is distinct from 'number'
           or (l->>'trip_net')::numeric is distinct from (e.payload->>'trip_net')::numeric
           or (l->>'dock_fee')::numeric is distinct from (e.payload->>'dock_fee')::numeric
           or (l->>'tax')::numeric is distinct from (e.payload->>'tax')::numeric
           or (l->>'profit')::numeric is distinct from (e.payload->>'profit')::numeric
           or (l->>'trip_net')::numeric is distinct from (l->>'profit')::numeric - (l->>'tax')::numeric - (e.payload->>'wages')::numeric - (l->>'dock_fee')::numeric
           or (l->>'trip_net')::numeric is distinct from (select (dl->>'trip_net')::numeric from jsonb_array_elements(v_d #> '{receipt,lines}') dl where dl->>'good' = l->>'good'))
    into v_rows, v_bad
    from jsonb_array_elements(v_r #> '{receipt,lines}') l
    join public.events e on e.player_id = v_p and e.kind = 'SOLD' and e.payload->>'good' = l->>'name';
  if v_rows <> 2 or v_bad <> 0
     or exists (select 1 from jsonb_array_elements(v_buy #> '{receipt,lines}') bl where jsonb_typeof(bl->'trip_net') <> 'null' or jsonb_typeof(bl->'dock_fee') <> 'null') then
    raise exception 'TE_PROFIT: % of % sold lines do not say their SOLD event''s own figures (or a bought line says a trip profit): %', v_bad, v_rows, v_r #> '{receipt,lines}';
  end if;
  raise notice 'PASS: TE_PROFIT — % sold lines say their SOLD event''s trip_net, dock fee, tax and profit, as the dry run did (% and %); a bought line says none', v_rows,
    v_r #>> '{receipt,lines,0,trip_net}', v_r #>> '{receipt,lines,1,trip_net}';

  -- TE_USUAL
  v_r := world.market(v_here);
  select count(*), count(*) filter (where
           jsonb_typeof(e->'usual') is distinct from 'number' or (e->>'usual')::numeric <= 0
           or (e->>'usual')::numeric is distinct from world.mid_from_terms(
                g.base_value * case when g.premium_port_id is null then 1 else public.premium_lift() end,
                pg.affinity, pg.demand, pg.haul, 0, pg.stock_target, pg.stock_target, 0, 0, pr.dev_commerce,
                public.wc_num('price_elasticity'), public.wc_num('mid_dev_discount'), public.wc_num('price_band_lo'), public.wc_num('price_band_hi')))
    into v_rows, v_bad
    from jsonb_array_elements(v_r->'goods') e
    join public.goods g on g.id = (e->>'good_id')::uuid
    join public.port_goods pg on pg.port_id = v_here and pg.good_id = g.id
    join public.ports pr on pr.id = v_here;
  update public.port_goods set stock = stock_target, drift = 0, season_mod = 0, glut = 0 where port_id = v_here and good_id = v_id1;
  v_d := (select e from jsonb_array_elements(world.market(v_here)->'goods') e where e->>'code' = v_g[1]);
  if v_rows < 3 or v_bad <> 0 or (v_d->>'mid')::numeric is distinct from (v_d->>'usual')::numeric then
    raise exception 'TE_USUAL: % of % rows carry no usual price or not the expression at rest; at rest: %', v_bad, v_rows, v_d;
  end if;
  raise notice 'PASS: TE_USUAL — % rows of her quay carry `usual`; % at rest is priced at it (mid % = usual %)', v_rows, v_g[1], v_d->>'mid', v_d->>'usual';
end $p$;
