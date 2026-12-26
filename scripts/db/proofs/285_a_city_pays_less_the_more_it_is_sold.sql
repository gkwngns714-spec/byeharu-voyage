-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 285 - A CITY PAYS LESS THE MORE IT IS SOLD  (migration 0589; the owner's launch decision 1, "Prices")
--
--   The audit's hop, played through the game's own doors: a company sells cardamom at Setubal, hold after hold (72 units), with the
--   week's fall lit. The audit's figures are kept as ratios: the hold was bought for 19,788 and sold for 100,211, so the hop pays while
--   a hold fetches more than 19,788 / 100,211 = 19.75 % of its listed price.
--
-- @pass PF_DARK    dark: a sale is paid the list, counts nothing, and the plan's read says {"on": false}
-- @pass PF_FIRST   lit: the first 10 units are paid the list to the coin, the first 20 within 1 %, a first whole hold within 10 %
-- @pass PF_PAID    before every sale world.quote, world.sale_totals and world.fleet_hold say one figure, and cmd.do_sell pays it to the coin
-- @pass PF_FALL    hold after hold the hold fetches less and the listed sell price (the next unit's) never rises; it stops at the floor
-- @pass PF_SPLIT   a hold sold as 30 units and then 42 pays what the hold was quoted at once: never more, at most a coin less
-- @pass PF_HOP     the audit's hop stops paying after a few full holds: the first hold that fetches under 19.75 % of its list is the 4th to the 6th
-- @pass PF_ALL     another company's sale lowers the price for everyone; a merchant is paid the same fallen price and its sale is not counted
-- @pass PF_WEEK    the count of a week that is over is nothing sold: the hold fetches the first hold's figure again, and the next sale counts from 0
-- @pass PF_TOLD    the market read (world.market) carries `fall`, the rule's share for the next unit, on the row the city pays less for and on no other; dark, and before anything is sold, no row carries it
-- @pass PF_HELD    lit, a sale holds the market row before it reads its quote (the row is locked by this transaction; both sales' bodies ask the hold before world.quote); dark nothing is held
-- @pass PF_MOST    the plan's read answers no sale over 10,000 units of a good at a city, alone or added up, and is quick when asked for 24 sales of a million
-- @pass PF_SEEN    a city out of her light is planned from the price her fleet saw, walked down the same rule; a city she knows nothing of says no figure
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0589-4000-8000-0000000002a1';
  c_b     constant uuid := '00000000-0589-4000-8000-0000000002b1';
  c_n     constant uuid := '00000000-0589-4000-8000-0000000002c1';
  c_hold  constant numeric := 72;
  c_pays  constant numeric := 19788.0 / 100211.0;
  v_set   uuid := (select p.id from public.ports p where p.code = 'SET' and p.kind = 'HARBOUR');
  v_good  uuid := (select g.id from public.goods g where g.code = 'cardamom');
  v_week  timestamptz := public.week_start(now());
  v_a     uuid;
  v_b     uuid;
  v_n     uuid;
  v_fa    uuid;
  v_fb    uuid;
  v_fn    uuid;
  v_ship  uuid;
  v_list  numeric;   -- a hold at the list (dark)
  v_bid0  numeric;
  v_bid   numeric;
  v_prev  numeric;
  v_q     record;
  v_q2    record;
  v_r     jsonb;
  v_s     jsonb;
  v_h     jsonb;
  v_tot   numeric[] := '{}';
  v_told  text := '';
  v_stop  int;
  v_half  numeric;
  v_tgt   numeric;
  v_i     int;
  v_cnt   numeric;
  v_far   uuid;
  v_farc  text;
  v_want  numeric;
  v_pos   numeric;
  k       record;
begin
  if v_set is null or v_good is null then
    raise exception 'PROOF 285 FAIL: Setubal or cardamom is not in this world';
  end if;
  -- THIS PROOF'S OWN KNOBS: the figures below are 0589's as it was written (half share 0.2 of a depth of at least 400). 0596 moved the
  -- depth's floor to 2,000 for the game; the rule proved here is the same, read at the knobs this proof was measured with.
  update public.world_config set value = '0.2'::jsonb where key = 'price_fall_half_share';
  update public.world_config set value = '400'::jsonb where key = 'price_fall_min_target';
  v_a := public.new_house(c_a, 'Casa da Queda 285', 'PRT');
  v_b := public.new_house(c_b, 'Casa Segunda 285', 'PRT');
  v_n := public.new_house(c_n, 'Casa Mercante 285', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.id limit 1;
  select f.id into v_fb from public.fleets f where f.player_id = v_b order by f.id limit 1;
  select f.id into v_fn from public.fleets f where f.player_id = v_n order by f.id limit 1;
  update public.players set is_npc = true, auth_uid = null where id = v_n;
  update public.fleets set status = 'DOCKED', port_id = v_set, lat = null, lon = null where id in (v_fa, v_fb, v_fn);
  update public.ships set water_t = 0, food_t = 0, cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id in (v_fa, v_fb, v_fn);
  select s.id into v_ship from public.ships s where s.fleet_id = v_fa order by s.id limit 1;
  -- the day's allowance and the city's purse are other rules: out of this proof's way
  update public.world_config set value = '1000'::jsonb where key = 'daily_cap_fraction';
  select pg.stock_target into v_tgt from public.port_goods pg where pg.port_id = v_set and pg.good_id = v_good;
  perform cmd.assume_identity(c_a);

  -- PF_DARK
  update public.ships set cargo = jsonb_build_object('cardamom', c_hold) where id = v_ship;
  select * into v_q from world.quote(v_set, v_good, c_hold, 'sell', null, v_fa);
  v_bid0 := (select pr.bid from world.price(v_set, v_good) pr);
  v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_good, 'qty_mode', 'ALL'));
  if (v_r->>'total')::bigint <> v_q.total or world.sale_totals(v_fa, '[{"port":"SET","good":"cardamom","units":72}]'::jsonb) <> '{"on": false}'::jsonb
     or exists (select 1 from public.port_goods pg where pg.week_sold is not null or pg.week_sold_from is not null) then
    raise exception 'PF_DARK: dark, the sale paid % against %, something was counted, or the read answered', v_r->>'total', v_q.total;
  end if;
  if exists (select 1 from jsonb_array_elements(world.market(v_set) -> 'goods') r where r.value ? 'fall') then
    raise exception 'PF_TOLD: dark, the market read carries a fall';
  end if;
  raise notice 'PASS: PF_DARK — dark, 72 cardamom at Setubal fetch % (the quote), nothing is counted, the read is off', v_q.total;
  -- the row as it was, so every figure below starts from the same market
  update public.port_goods set stock = stock - c_hold, glut = 0 where port_id = v_set and good_id = v_good;
  update public.world_config set value = 'true'::jsonb where key = 'price_fall_enabled';
  -- the week's list stands (as on production): a lot walks no stock price, so every fall below is the week's alone
  update public.port_goods pg set list_mid = world.mid_price(pg.port_id, pg.good_id, pg.stock) where pg.port_id = v_set;
  v_bid0 := (select pr.bid from world.price(v_set, v_good) pr);
  v_list := floor(v_bid0 * c_hold);
  select t.f_half into v_half from public.price_fall_terms(null, null, v_tgt) t;

  -- PF_FIRST
  select * into v_q from world.quote(v_set, v_good, 10, 'sell', null, null);
  select * into v_q2 from world.quote(v_set, v_good, 20, 'sell', null, null);
  if v_q.total <> floor(v_bid0 * 10) or v_q2.total < 0.99 * v_bid0 * 20 or v_q2.total >= floor(v_bid0 * 20)
     or (select q.total from world.quote(v_set, v_good, c_hold, 'sell', null, null) q) < 0.90 * v_list then
    raise exception 'PF_FIRST: the first units are not nearly the list: 10 fetch % (list %), 20 fetch % (list %)', v_q.total, floor(v_bid0 * 10), v_q2.total, floor(v_bid0 * 20);
  end if;
  raise notice 'PASS: PF_FIRST — list % a unit, depth %, half at % units: the first 10 fetch % (the list), the first 20 fetch % (%), a first hold of 72 fetches % (%)',
    v_bid0, v_tgt, v_half, v_q.total, v_q2.total, round(v_q2.total / (v_bid0 * 20) * 100, 1) || ' %',
    (select q.total from world.quote(v_set, v_good, c_hold, 'sell', null, null) q),
    round((select q.total from world.quote(v_set, v_good, c_hold, 'sell', null, null) q) / v_list * 100, 1) || ' %';

  -- PF_PAID, PF_FALL, PF_SPLIT, PF_HOP: twelve holds, each read three ways and then sold
  v_prev := v_bid0;
  for v_i in 1..12 loop
    update public.ships set cargo = jsonb_build_object('cardamom', c_hold), cargo_basis = '{}'::jsonb where id = v_ship;
    select * into v_q from world.quote(v_set, v_good, c_hold, 'sell', null, v_fa);
    v_s := world.sale_totals(v_fa, '[{"port":"SET","good":"cardamom","units":72}]'::jsonb);
    v_h := world.fleet_hold(v_fa);
    -- PF_TOLD: with the hold aboard the quay shows her cardamom: its row carries the share of the list paid for the next unit (the
    -- listed sell price over the list's), and no other row carries one; before the first sale no row does
    if v_i in (1, 3) then
      select string_agg(r.value ->> 'code' || ' ' || (r.value ->> 'fall'), ', ') into v_farc
        from jsonb_array_elements(world.market(v_set) -> 'goods') r where r.value ? 'fall';
      if (v_i = 1 and v_farc is not null)
         or (v_i = 3 and (v_farc is distinct from 'cardamom ' || public.price_fall_at(144, 10, v_half, 2, 0.1)::text
                          or abs((select pr.bid from world.price(v_set, v_good) pr) - v_bid0 * public.price_fall_at(144, 10, v_half, 2, 0.1)) > 0.02
                          or not exists (select 1 from jsonb_array_elements(world.market(v_set) -> 'goods') r where r.value ->> 'code' = 'cardamom'))) then
        raise exception 'PF_TOLD: before hold % the market read says % (the rule after 144 units: %)', v_i, v_farc, public.price_fall_at(144, 10, v_half, 2, 0.1);
      end if;
      v_told := v_told || format('before hold %s: %s; ', v_i, coalesce(v_farc, 'no row'));
    end if;
    if (v_s->>'on')::boolean is not true or (v_s #>> '{sales,0,total}')::bigint <> v_q.total or (v_s #>> '{sales,0,live}')::boolean is not true
       or (v_h #>> '{cargo,0,sale}')::bigint <> v_q.total then
      raise exception 'PF_PAID: hold %: the quote says %, the plan %, her hold %', v_i, v_q.total, v_s, v_h #>> '{cargo,0,sale}';
    end if;
    if v_i = 2 then
      -- PF_SPLIT: this hold in two sales
      v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_good, 'qty', 30));
      v_h := cmd.do_sell(v_fa, jsonb_build_object('good', v_good, 'qty_mode', 'ALL'));
      if (v_r->>'qty')::numeric <> 30 or (v_h->>'qty')::numeric <> 42
         or (v_r->>'total')::bigint + (v_h->>'total')::bigint > v_q.total or (v_r->>'total')::bigint + (v_h->>'total')::bigint < v_q.total - 1 then
        raise exception 'PF_SPLIT: 30 then 42 units paid % + %, the hold was quoted %', v_r->>'total', v_h->>'total', v_q.total;
      end if;
      raise notice 'PASS: PF_SPLIT — hold 2 sold as 30 then 42 units paid % + % = %; quoted at once: %',
        v_r->>'total', v_h->>'total', (v_r->>'total')::bigint + (v_h->>'total')::bigint, v_q.total;
    else
      v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_good, 'qty_mode', 'ALL'));
      if (v_r->>'qty')::numeric <> c_hold or (v_r->>'total')::bigint <> v_q.total then
        raise exception 'PF_PAID: hold %: the sale paid % for %, the quote said %', v_i, v_r->>'total', v_r->>'qty', v_q.total;
      end if;
    end if;
    v_tot := v_tot || v_q.total;
    v_bid := (select pr.bid from world.price(v_set, v_good) pr);
    select pg.week_sold into v_cnt from public.port_goods pg where pg.port_id = v_set and pg.good_id = v_good and pg.week_sold_from = v_week;
    if v_cnt is distinct from c_hold * v_i or v_bid > v_prev or (v_i > 1 and v_tot[v_i] > v_tot[v_i - 1])
       or v_bid <> (select q.avg_price from world.quote(v_set, v_good, 1, 'sell', null, null) q) then
      raise exception 'PF_FALL: after hold % the count is %, the listed sell price % (before %), the hold fetched % (the one before %)',
        v_i, v_cnt, v_bid, v_prev, v_tot[v_i], v_tot[v_i - 1];
    end if;
    v_prev := v_bid;
    if v_stop is null and v_tot[v_i] < c_pays * v_list then
      v_stop := v_i;
    end if;
  end loop;
  if v_tot[1] <= v_tot[4] or v_tot[12] > 0.11 * v_list or v_tot[12] < 0.09 * v_list or v_bid < 0.09 * v_bid0 then
    raise exception 'PF_FALL: the holds did not fall to the floor: %', v_tot;
  end if;
  raise notice 'PASS: PF_TOLD — the market read of Setubal, dark: no row carries a fall; lit, %its sell price is the list''s times that share', v_told;
  raise notice 'PASS: PF_PAID — twelve holds: world.quote, world.sale_totals and world.fleet_hold said one figure each time and cmd.do_sell paid it to the coin';
  raise notice 'PASS: PF_FALL — a hold of 72 at the list fetches %; hold by hold: % (as shares of the list: %); the listed sell price fell from % to % and never rose',
    v_list, v_tot, (select array_agg(round(x / v_list, 3) order by o) from unnest(v_tot) with ordinality u(x, o)), v_bid0, v_bid;
  if v_stop is null or v_stop not between 4 and 6 then
    raise exception 'PF_HOP: the audit''s hop stops paying at hold % (a few full holds: the 4th to the 6th): %', v_stop, v_tot;
  end if;
  raise notice 'PASS: PF_HOP — bought for 19.75 %% of its list, the hop pays for % holds and loses on hold % (it fetches % of the list); at the audit''s prices: hold 1 fetches %, hold % fetches % against 19,788 paid',
    v_stop - 1, v_stop, round(v_tot[v_stop] / v_list * 100, 1) || ' %', round(100211 * v_tot[1] / v_list), v_stop, round(100211 * v_tot[v_stop] / v_list);

  -- PF_ALL: the price is the city's, whoever sold. Another company reads the fallen price; so does a merchant, whose sale is not counted
  select pg.week_sold into v_cnt from public.port_goods pg where pg.port_id = v_set and pg.good_id = v_good;
  update public.port_goods set week_sold = c_hold where port_id = v_set and good_id = v_good;   -- one hold sold this week, by the first company
  perform cmd.assume_identity(c_b);
  update public.ships set cargo = jsonb_build_object('cardamom', c_hold) where id = (select s.id from public.ships s where s.fleet_id = v_fb order by s.id limit 1);
  v_r := cmd.do_sell(v_fb, jsonb_build_object('good', v_good, 'qty_mode', 'ALL'));
  if (v_r->>'total')::bigint <> v_tot[2] or (select pg.week_sold from public.port_goods pg where pg.port_id = v_set and pg.good_id = v_good) <> 2 * c_hold then
    raise exception 'PF_ALL: the second company''s hold paid % (the second hold: %) or was not counted', v_r->>'total', v_tot[2];
  end if;
  update public.ships set cargo = jsonb_build_object('cardamom', c_hold) where id = (select s.id from public.ships s where s.fleet_id = v_fn order by s.id limit 1);
  select * into v_q from world.quote(v_set, v_good, c_hold, 'sell', null, v_fn);
  v_h := cmd.do_sell(v_fn, jsonb_build_object('good', v_good, 'qty_mode', 'ALL'));
  if (v_h->>'total')::bigint <> v_q.total or v_q.total >= v_tot[2]
     or (select pg.week_sold from public.port_goods pg where pg.port_id = v_set and pg.good_id = v_good) <> 2 * c_hold then
    raise exception 'PF_ALL: the merchant was paid % (quoted %; the second hold fetched %) or its sale was counted', v_h->>'total', v_q.total, v_tot[2];
  end if;
  raise notice 'PASS: PF_ALL — after one company''s hold another company''s hold fetches % (the second hold''s figure) and is counted; a merchant''s hold then fetches % and the count stays at %',
    v_r->>'total', v_h->>'total', 2 * c_hold;

  -- PF_WEEK
  perform cmd.assume_identity(c_a);
  update public.port_goods set week_sold = 12 * c_hold, week_sold_from = v_week - interval '7 days' where port_id = v_set and good_id = v_good;
  update public.ships set cargo = jsonb_build_object('cardamom', c_hold) where id = v_ship;
  select * into v_q from world.quote(v_set, v_good, c_hold, 'sell', null, v_fa);
  v_bid := (select pr.bid from world.price(v_set, v_good) pr);
  v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_good, 'qty_mode', 'ALL'));
  select pg.week_sold into v_cnt from public.port_goods pg where pg.port_id = v_set and pg.good_id = v_good and pg.week_sold_from = v_week;
  if v_q.total <> v_tot[1] or v_bid <> v_bid0 or (v_r->>'total')::bigint <> v_tot[1] or v_cnt is distinct from c_hold then
    raise exception 'PF_WEEK: with last week''s count the hold fetches % (the first hold: %), listed % (list %), counted %', v_q.total, v_tot[1], v_bid, v_bid0, v_cnt;
  end if;
  raise notice 'PASS: PF_WEEK — 864 units counted for last week: the listed sell price is the list (%) again, the hold fetches % (the first hold''s figure), and the count starts at 72', v_bid, v_q.total;

  -- PF_HELD: two sales at once cannot both read the count before either writes it: the sale holds the row first (one session here,
  -- so the lock itself is read: the row's xmax is this transaction's after the hold, lit; dark it is left as it was)
  -- a row nothing in this proof has touched (a sale's own records lock the row it sold to): Setubal's first other good
  select pg.good_id into v_far from public.port_goods pg where pg.port_id = v_set and pg.good_id <> v_good order by pg.good_id limit 1;
  select pg.xmax::text into v_farc from public.port_goods pg where pg.port_id = v_set and pg.good_id = v_far;
  update public.world_config set value = 'false'::jsonb where key = 'price_fall_enabled';
  perform public.price_fall_hold(v_set, v_far);
  if (select pg.xmax::text from public.port_goods pg where pg.port_id = v_set and pg.good_id = v_far) is distinct from v_farc then
    raise exception 'PF_HELD: dark, the hold touched the row (xmax % -> %)', v_farc, (select pg.xmax::text from public.port_goods pg where pg.port_id = v_set and pg.good_id = v_far);
  end if;
  update public.world_config set value = 'true'::jsonb where key = 'price_fall_enabled';
  perform public.price_fall_hold(v_set, v_far);
  if (select pg.xmax::text from public.port_goods pg where pg.port_id = v_set and pg.good_id = v_far) is distinct from (pg_current_xact_id()::xid)::text
     or v_farc = (pg_current_xact_id()::xid)::text
     or exists (select 1 from unnest(array['cmd.do_sell(uuid,jsonb)', 'public.storage_sale_for(uuid,uuid,uuid,numeric)']) f
                 cross join lateral (select pg_get_functiondef(f::regprocedure) as def) d
                 where position('perform public.price_fall_hold(' in d.def) = 0
                    or position('perform public.price_fall_hold(' in d.def) > position('from world.quote(' in d.def))
     or has_function_privilege('authenticated', 'public.price_fall_hold(uuid,uuid)', 'execute') then
    raise exception 'PF_HELD: lit, the hold did not lock the row (xmax %, this transaction %), a sale quotes before it holds, or a client may call the hold',
      (select pg.xmax::text from public.port_goods pg where pg.port_id = v_set and pg.good_id = v_far), pg_current_xact_id();
  end if;
  raise notice 'PASS: PF_HELD — lit, the hold locks a market row of Setubal for this transaction (xmax % -> %) and cmd.do_sell and public.storage_sale_for ask it before world.quote; dark it touches nothing',
    v_farc, (select pg.xmax::text from public.port_goods pg where pg.port_id = v_set and pg.good_id = v_far);

  -- PF_MOST: the plan's read walks a step every 10 units: a sale over 10,000 units is not answered, alone or added up
  v_s := world.sale_totals(v_fa, '[{"port":"SET","good":"cardamom","units":10000},{"port":"SET","good":"cardamom","units":1},{"port":"SET","good":"cardamom","units":10001},{"port":"SET","good":"cardamom","units":1000000000}]'::jsonb);
  if v_s #> '{sales,0,total}' = 'null'::jsonb or v_s #> '{sales,1,total}' <> 'null'::jsonb or v_s #> '{sales,2,total}' <> 'null'::jsonb or v_s #> '{sales,3,total}' <> 'null'::jsonb then
    raise exception 'PF_MOST: 10,000 units are answered and nothing over: %', v_s;
  end if;
  v_prev := extract(epoch from clock_timestamp());
  perform world.sale_totals(v_fa, (select jsonb_agg(jsonb_build_object('port', 'SET', 'good', g.code, 'units', 1000000)) from (select g2.code from public.goods g2 order by g2.code limit 24) g));
  if extract(epoch from clock_timestamp()) - v_prev > 1 then
    raise exception 'PF_MOST: 24 sales of a million units took % s', round(extract(epoch from clock_timestamp()) - v_prev, 2);
  end if;
  raise notice 'PASS: PF_MOST — 10,000 cardamom at Setubal are answered (%), one more unit, 10,001 at once and a thousand million are not; 24 sales of a million units answer in % ms (12 s before the limit)',
    v_s #>> '{sales,0,total}', round((extract(epoch from clock_timestamp()) - v_prev) * 1000);

  -- PF_SEEN: the fog lit, a harbour out of her light that her fleet saw at 1,000 a unit
  update public.world_config set value = 'true'::jsonb where key in ('chart_fog_enabled', 'seen_prices_enabled');
  select p.id, p.code into v_far, v_farc
    from public.ports p join public.port_goods pg on pg.port_id = p.id and pg.good_id = v_good
   where p.kind = 'HARBOUR' and p.id not in (select l.port_id from public.price_light(v_a) l)
     and not public.culture_refuses(p.culture, (select g.culture_mask from public.goods g where g.id = v_good))
   order by p.code limit 1;
  if v_far is null then
    raise exception 'PF_SEEN: with the fog lit every harbour is in her light';
  end if;
  v_s := world.sale_totals(v_fa, jsonb_build_array(jsonb_build_object('port', v_farc, 'good', 'cardamom', 'units', 100),
                                                   jsonb_build_object('port', 'SET', 'good', 'no_such_good', 'units', 5)));
  if (v_s #>> '{sales,0,live}')::boolean is not false or v_s #> '{sales,0,total}' <> 'null'::jsonb or v_s #> '{sales,1,total}' <> 'null'::jsonb
     or jsonb_array_length(v_s->'sales') <> 2 then
    raise exception 'PF_SEEN: a harbour she knows no price of, or a good that does not exist, was answered: %', v_s;
  end if;
  insert into public.seen_prices (player_id, good_id, port_id, ask, bid, seen_at) values (v_a, v_good, v_far, null, 1000, now());
  select * into k from public.price_fall_terms(null, null, (select pg.stock_target from public.port_goods pg where pg.port_id = v_far and pg.good_id = v_good));
  v_want := 0;
  v_pos  := 0;
  while v_pos < 100 loop
    v_want := v_want + round(1000 * public.price_fall_at(v_pos, k.f_step, k.f_half, k.f_power, k.f_floor), 2) * k.f_step;
    v_pos  := v_pos + k.f_step;
  end loop;
  v_s := world.sale_totals(v_fa, jsonb_build_array(jsonb_build_object('port', v_farc, 'good', 'cardamom', 'units', 100)));
  if 100 % k.f_step <> 0 or (v_s #>> '{sales,0,total}')::numeric <> floor(v_want) or v_want >= 100000 or v_want <= 10000
     or (v_s #>> '{sales,0,live}')::boolean is not false
     or world.sale_totals(v_fb, jsonb_build_array(jsonb_build_object('port', v_farc, 'good', 'cardamom', 'units', 100))) <> '{"on": true, "sales": []}'::jsonb then
    raise exception 'PF_SEEN: 100 units at a seen 1,000 are planned at % (the rule: %), or another company''s fleet was answered', v_s, v_want;
  end if;
  raise notice 'PASS: PF_SEEN — % is out of her light: unknown, no figure; seen at 1,000 a unit, 100 units are planned at % (the rule from nothing sold, not 100,000); a fleet that is not hers is told nothing',
    v_farc, v_s #>> '{sales,0,total}';
end $p$;
