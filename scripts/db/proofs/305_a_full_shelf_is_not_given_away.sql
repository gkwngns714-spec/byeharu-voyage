-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 305 - A FULL SHELF IS NOT GIVEN AWAY  (migration 0611)
--
--   The week's list lit and taken; then a home shelf made as production's are (port wine at Cadiz: 100 times its depth, the glut at
--   its most). Played through the one writer of the list, public.week_turn. Rolled back by proof.mjs.
--
-- @pass FS_STANDS   inside the running week nothing moves: with the shelf full and the knobs in place, public.week_turn answers
--                   null, every listed price and every stock is the one it was, and the full row's quote is to the coin the quote before
-- @pass FS_FLOOR    at the next week's turn the full shelf is emptied to week_shelf_over times its depth, and the row is listed at
--                   week_list_floor of its own value (base x haul), over its hidden price; a sale there is paid by that list, and
--                   clearly less than the same lot in a city whose shelf is not full
-- @pass FS_OWN      the turn moved no stock but the shelves that stood over the multiple, and nothing of a company's: her hold,
--                   her Storage and every other fleet's cargo are to the byte what they were
-- @pass FS_FOUR     four turns: filled again before each, the shelf is emptied again each time; a turn with no shelf over the
--                   multiple moves no stock at all
-- @pass FS_REST     at that turn every row of the world is the greater of its hidden price and its floor, and every row whose
--                   hidden price is over its floor is listed at the hidden price exactly (the rows the floor lifts are counted)
-- @pass FS_OFF      with both knobs at 0 the turn after leaves the full shelf full and lists it at its hidden price (the way back)
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  v_cad   uuid := (select p.id from public.ports p where p.code = 'CAD' and p.kind = 'HARBOUR');
  v_good  uuid := (select g.id from public.goods g where g.code = 'port-wine');
  v_floor numeric := public.week_list_floor();
  v_over  numeric := public.wc_num('week_shelf_over');
  c_a     constant uuid := '00000000-0611-4000-8000-000000030501';
  v_a     uuid;
  v_ship  uuid;
  v_depth numeric;
  v_own0  text;
  v_st0   text;
  v_i     int;
  v_else  numeric;
  v_d0    text;
  v_d1    text;
  v_q0    numeric;
  v_q1    numeric;
  v_own   numeric;
  v_hid   numeric;
  v_list  numeric;
  v_n     int;
  v_bad   int;
  v_r     jsonb;
begin
  if v_cad is null or v_good is null or v_floor <= 0 then
    raise exception 'PROOF 305 FAIL: Cadiz, port wine or the floor is not in this world';
  end if;
  -- a company with a hold and a Storage of the very good, at the very city
  v_a := public.new_house(c_a, 'Casa da Prateleira 305', 'PRT');
  select s.id into v_ship from public.ships s join public.fleets f on f.id = s.fleet_id where f.player_id = v_a order by s.id limit 1;
  update public.ships set cargo = jsonb_build_object('port-wine', 50) where id = v_ship;
  insert into public.player_storage (player_id, port_id, good_id, qty) values (v_a, v_cad, v_good, 70);
  select pg.stock_target into v_depth from public.port_goods pg where pg.port_id = v_cad and pg.good_id = v_good;
  update public.world_config set value = 'true'::jsonb where key = 'week_prices_enabled';
  perform public.week_turn(now());
  if (select count(*) from public.port_goods pg where pg.list_mid is null) > 0 then
    raise exception 'PROOF 305 FAIL: the list was not taken';
  end if;
  select q.total into v_q0 from world.quote(v_cad, v_good, 100, 'sell') q;
  select md5(string_agg(pg.port_id::text || pg.good_id::text || pg.list_mid::text, ',' order by pg.port_id, pg.good_id)) into v_d0 from public.port_goods pg;

  -- the shelf fills, as production's home shelves have
  update public.port_goods pg set stock = pg.stock_target * 100, glut = public.wc_num('glut_max') where pg.port_id = v_cad and pg.good_id = v_good;
  select md5(string_agg(pg.port_id::text || pg.good_id::text || pg.list_mid::text || ':' || pg.stock::text, ',' order by pg.port_id, pg.good_id)) into v_d0 from public.port_goods pg;
  select md5(string_agg(s.id::text || s.cargo::text, ',' order by s.id)) || md5(coalesce(string_agg(distinct (select string_agg(ps.player_id::text || ps.port_id::text || ps.good_id::text || ps.qty::text, ',' order by ps.player_id, ps.port_id, ps.good_id) from public.player_storage ps), ''), '')) into v_own0 from public.ships s;

  -- ── FS_STANDS ──
  v_r := public.week_turn(now());
  select md5(string_agg(pg.port_id::text || pg.good_id::text || pg.list_mid::text || ':' || pg.stock::text, ',' order by pg.port_id, pg.good_id)) into v_d1 from public.port_goods pg;
  select q.total into v_q1 from world.quote(v_cad, v_good, 100, 'sell') q;
  if v_r is not null or v_d1 is distinct from v_d0 or v_q1 is distinct from v_q0 then
    raise exception 'FS_STANDS: inside the week the turn answered %, the list moved (%), or the quote moved (% -> %)', v_r, v_d1 is distinct from v_d0, v_q0, v_q1;
  end if;
  raise notice 'PASS: FS_STANDS — the shelf at 100 times its depth, the week running: the turn answers nothing, every listed price stands, 100 port wine at Cadiz quote % as before', v_q0;

  -- ── the next week's turn ──
  v_r := public.week_turn(now() + interval '7 days');
  create temp table want_305 on commit drop as
  select pg.port_id, pg.good_id, pg.list_mid,
         world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else k.lift end,
                              pg.affinity, pg.demand, pg.haul, pg.glut, pg.stock_target, pg.stock, pg.drift,
                              pg.season_mod, p.dev_commerce, k.e, k.dd, k.blo, k.bhi) as hidden,
         round(g.base_value * case when g.premium_port_id is null then 1 else k.lift end * pg.haul * v_floor, 4) as floor
    from public.port_goods pg join public.goods g on g.id = pg.good_id join public.ports p on p.id = pg.port_id
   cross join (select (select public.premium_lift()) as lift, public.wc_num('price_elasticity') as e, public.wc_num('mid_dev_discount') as dd,
                      public.wc_num('price_band_lo') as blo, public.wc_num('price_band_hi') as bhi) k;
  select w.list_mid, w.hidden, w.floor into v_list, v_hid, v_own from want_305 w where w.port_id = v_cad and w.good_id = v_good;
  select q.total into v_q1 from world.quote(v_cad, v_good, 10, 'sell') q;
  select q.total into v_else from world.quote((select p.id from public.ports p where p.code = 'SNL'), v_good, 10, 'sell') q;
  if v_r is null or v_list <> v_own or v_hid >= v_own or v_q1 <= v_hid * 10 * 0.9 or v_q1 >= v_else * 0.9
     or (select pg.stock from public.port_goods pg where pg.port_id = v_cad and pg.good_id = v_good) <> round(v_depth * v_over, 2) then
    raise exception 'FS_FLOOR: the turn % listed the full row at % (hidden %, floor %), or a sale of 10 is quoted % (not over the hidden price)', v_r - 'news', v_list, v_hid, v_own, v_q1;
  end if;
  raise notice 'PASS: FS_FLOOR — at the next turn the shelf is emptied from 100 to % times its depth (% units), port wine at Cadiz is listed % (% of its value; its hidden price %); 10 units quote % there against % at Sanlucar', v_over, round(v_depth * v_over, 2), v_list, v_floor, v_hid, v_q1, v_else;

  -- ── FS_OWN ──
  if v_own0 is distinct from (select md5(string_agg(s.id::text || s.cargo::text, ',' order by s.id)) || md5(coalesce(string_agg(distinct (select string_agg(ps.player_id::text || ps.port_id::text || ps.good_id::text || ps.qty::text, ',' order by ps.player_id, ps.port_id, ps.good_id) from public.player_storage ps), ''), '')) from public.ships s)
     or (select s.cargo ->> 'port-wine' from public.ships s where s.id = v_ship) <> '50'
     or (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_cad and ps.good_id = v_good) <> 70
     or exists (select 1 from public.port_goods pg where pg.stock > pg.stock_target * v_over) then
    raise exception 'FS_OWN: her hold, her Storage or another fleet''s cargo moved at the turn, or a shelf still stands over the multiple';
  end if;
  raise notice 'PASS: FS_OWN — her 50 port wine aboard and her 70 in Storage at Cadiz are as they were, every fleet''s cargo and every Storage row to the byte; no shelf stands over % times its depth', v_over;

  -- ── FS_FOUR ──
  for v_i in 2 .. 4 loop
    update public.port_goods pg set stock = pg.stock_target * 100 where pg.port_id = v_cad and pg.good_id = v_good;
    perform public.week_turn(now() + make_interval(days => 7 * v_i));
    if (select pg.stock from public.port_goods pg where pg.port_id = v_cad and pg.good_id = v_good) <> round(v_depth * v_over, 2) then
      raise exception 'FS_FOUR: at turn % the refilled shelf was not emptied', v_i;
    end if;
  end loop;
  select md5(string_agg(pg.port_id::text || pg.good_id::text || pg.stock::text, ',' order by pg.port_id, pg.good_id)) into v_st0 from public.port_goods pg;
  perform public.week_turn(now() + interval '35 days');
  if v_st0 is distinct from (select md5(string_agg(pg.port_id::text || pg.good_id::text || pg.stock::text, ',' order by pg.port_id, pg.good_id)) from public.port_goods pg) then
    raise exception 'FS_FOUR: a turn with no shelf over the multiple moved a stock';
  end if;
  raise notice 'PASS: FS_FOUR — filled to 100 times its depth before turns 2, 3 and 4, the shelf was emptied to % times each time; a fifth turn with no shelf over it moved no stock', v_over;
  select w.hidden into v_hid from want_305 w where w.port_id = v_cad and w.good_id = v_good;

  -- ── FS_REST ──
  select count(*) filter (where w.list_mid <> greatest(w.hidden, w.floor) or (w.hidden > w.floor and w.list_mid <> w.hidden)), count(*) filter (where w.hidden < w.floor)
    into v_bad, v_n from want_305 w;
  if v_bad <> 0 or v_n < 1 then
    raise exception 'FS_REST: % row(s) are not the greater of the hidden price and the floor (% lifted)', v_bad, v_n;
  end if;
  raise notice 'PASS: FS_REST — all % rows are the greater of the hidden price and the floor; % lifted by the floor, the others at their hidden price exactly',
    (select count(*) from want_305), v_n;

  -- ── FS_OFF ──
  update public.world_config set value = '0'::jsonb where key in ('week_list_floor', 'week_shelf_over');
  update public.port_goods pg set stock = pg.stock_target * 100 where pg.port_id = v_cad and pg.good_id = v_good;
  perform public.week_turn(now() + interval '42 days');
  select pg.list_mid, world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else (select public.premium_lift()) end, pg.affinity, pg.demand, pg.haul, pg.glut, pg.stock_target, pg.stock, pg.drift,
                                           pg.season_mod, p.dev_commerce, public.wc_num('price_elasticity'), public.wc_num('mid_dev_discount'), public.wc_num('price_band_lo'), public.wc_num('price_band_hi'))
    into v_list, v_hid from public.port_goods pg join public.goods g on g.id = pg.good_id join public.ports p on p.id = pg.port_id where pg.port_id = v_cad and pg.good_id = v_good;
  if v_list <> v_hid or (select pg.stock from public.port_goods pg where pg.port_id = v_cad and pg.good_id = v_good) <> v_depth * 100 then
    raise exception 'FS_OFF: with the knobs at 0 the shelf was emptied or the row is listed %, not its hidden price %', v_list, v_hid;
  end if;
  raise notice 'PASS: FS_OFF — both knobs 0: the shelf stays at 100 times its depth and is listed at its hidden price % (as before 0611)', v_list;
end $p$;
