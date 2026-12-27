-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 305 - A FULL SHELF IS NOT GIVEN AWAY  (migration 0611)
--
--   The week's list lit and taken; then a home shelf made as production's are (port wine at Cadiz: 100 times its depth, the glut at
--   its most). Played through the one writer of the list, public.week_turn. Rolled back by proof.mjs.
--
-- @pass FS_STANDS   inside the running week nothing moves: with the shelf full and the knob in place, public.week_turn answers
--                   null, every listed price is the one it was, and the full row's quote for a lot is to the coin the quote before
-- @pass FS_FLOOR    at the next week's turn the full row is listed at week_list_floor of its own value (base x haul), where its
--                   hidden price is under half of that; a sale of it there is paid at that list
-- @pass FS_REST     at that turn every row of the world is the greater of its hidden price and its floor, and every row whose
--                   hidden price is over its floor is listed at the hidden price exactly (the rows the floor lifts are counted)
-- @pass FS_OFF      with the knob at 0 the turn after lists the full row at its hidden price again (the way back)
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  v_cad   uuid := (select p.id from public.ports p where p.code = 'CAD' and p.kind = 'HARBOUR');
  v_good  uuid := (select g.id from public.goods g where g.code = 'port-wine');
  v_floor numeric := public.week_list_floor();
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
  update public.world_config set value = 'true'::jsonb where key = 'week_prices_enabled';
  perform public.week_turn(now());
  if (select count(*) from public.port_goods pg where pg.list_mid is null) > 0 then
    raise exception 'PROOF 305 FAIL: the list was not taken';
  end if;
  select q.total into v_q0 from world.quote(v_cad, v_good, 100, 'sell') q;
  select md5(string_agg(pg.port_id::text || pg.good_id::text || pg.list_mid::text, ',' order by pg.port_id, pg.good_id)) into v_d0 from public.port_goods pg;

  -- the shelf fills, as production's home shelves have
  update public.port_goods pg set stock = pg.stock_target * 100, glut = public.wc_num('glut_max') where pg.port_id = v_cad and pg.good_id = v_good;

  -- ── FS_STANDS ──
  v_r := public.week_turn(now());
  select md5(string_agg(pg.port_id::text || pg.good_id::text || pg.list_mid::text, ',' order by pg.port_id, pg.good_id)) into v_d1 from public.port_goods pg;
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
  if coalesce((v_r ->> 'turned')::boolean, v_r is not null) is not true or v_list <> v_own or v_hid >= v_own * 0.5 or v_q1 <= v_hid * 10 then
    raise exception 'FS_FLOOR: the turn % listed the full row at % (hidden %, floor %), or a sale of 10 is quoted % (not over the hidden price)', v_r - 'news', v_list, v_hid, v_own, v_q1;
  end if;
  raise notice 'PASS: FS_FLOOR — at the next turn port wine at Cadiz is listed % (% of its value), where its hidden price is %; 10 units quote %', v_list, v_floor, v_hid, v_q1;

  -- ── FS_REST ──
  select count(*) filter (where w.list_mid <> greatest(w.hidden, w.floor) or (w.hidden > w.floor and w.list_mid <> w.hidden)), count(*) filter (where w.hidden < w.floor)
    into v_bad, v_n from want_305 w;
  if v_bad <> 0 or v_n < 1 then
    raise exception 'FS_REST: % row(s) are not the greater of the hidden price and the floor (% lifted)', v_bad, v_n;
  end if;
  raise notice 'PASS: FS_REST — all % rows are the greater of the hidden price and the floor; % lifted by the floor, the others at their hidden price exactly',
    (select count(*) from want_305), v_n;

  -- ── FS_OFF ──
  update public.world_config set value = '0'::jsonb where key = 'week_list_floor';
  perform public.week_turn(now() + interval '14 days');
  select pg.list_mid into v_list from public.port_goods pg where pg.port_id = v_cad and pg.good_id = v_good;
  if v_list <> v_hid then
    raise exception 'FS_OFF: with the knob at 0 the row is listed %, not its hidden price %', v_list, v_hid;
  end if;
  raise notice 'PASS: FS_OFF — week_list_floor 0: the turn after lists it at its hidden price % again', v_list;
end $p$;
