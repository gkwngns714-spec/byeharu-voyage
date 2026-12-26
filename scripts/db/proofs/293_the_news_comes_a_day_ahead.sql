-- ══════════════════════════════════════════════════════════════════════════════════════
-- PROOF 293 - THE NEWS COMES A DAY AHEAD, AND SATURDAY HAS A RUMOUR  (migration 0599; docs/design/worthy-2026-12-27.md slices 3 and 5;
--             docs/dev-log/2026-12-27-news-ahead.md)
--
--   Played through the game's own doors on the world as production runs it (the squares, the weekly list, the week's fall and the
--   world events lit; a closed economy): the buff-calendar job's call names the events, a company and a merchant house sell into a
--   famine through cmd.do_sell, a company sells what she stored through cmd.sell_stored with no ship there, the drift job's weekly
--   turn tells the rumour and judges it. Rolled back with proof.mjs's transaction.
--
-- @pass NA_HOURS    over ten days of the job's calls, an event starts at 12:00 and at 21:00 Korean time each day and at no other hour, none named more than 20 hours before; never more than three at once
-- @pass NA_WHERE    every event named is a famine or a festival at a harbour in a square open to the world, and no blockade is named
-- @pass NA_BROUGHT  a famine pays x2 for a food the city does not sell and the plain price for one it sells: a hold bought at its own quay and sold back fetches less than it cost
-- @pass NA_STORED   a company that stored a food in the city before the famine sells it from Storage with no ship there, at the famine's price, under the week's list and the week's fall; the city's purse pays it
-- @pass NA_HOUSES   a merchant house selling the same food there is paid the plain price and fills none of the want; the company after it is still paid x2
-- @pass NA_LEFT     the read says how much of the want is left (all, about half with every second good sold out, none) and when it is all sold says when the city wants more
-- @pass NA_REACH    an event in a square shut to the world is not served to a company, and is served to the company that opened that square
-- @pass NA_RUMOUR   through the weekly turn's own call: nothing before Saturday 12:00 Korean time; at the hour one strong and one weak pair are told, once; the lines say no figure
-- @pass NA_JUDGED   at the next turn the pair whose list rose is "held" and the one that did not is "failed", each with the two lists' own figure; the read serves the rumour, then the results, then nothing
-- @pass NA_DARK     with week_rumour_enabled false nothing is told, judged or served; with world_events_enabled false nothing is named, served or paid
-- ══════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0599-4000-8000-0000000002a1';
  c_n     constant uuid := '00000000-0599-4000-8000-0000000002c1';
  v_a     uuid;
  v_n     uuid;
  v_fa    uuid;
  v_fn    uuid;
  v_ship  uuid;
  v_shipn uuid;
  v_p     uuid;      -- the famine's harbour: the first, in a square open to the world, that sells a food itself
  v_code  text;
  v_sq    text;
  v_far   uuid;      -- a harbour in a square shut to the world
  v_fsq   text;
  v_x     uuid;      -- a food Lisbon does not sell
  v_xc    text;
  v_y     uuid;      -- a food or grain Lisbon sells
  v_yc    text;
  v_cap   numeric;
  v_t     timestamptz;
  v_day   int;
  v_r     jsonb;
  v_d     jsonb;
  v_q     record;
  v_q0    record;
  v_paid  numeric;
  v_back  numeric;
  v_bal0  numeric;
  v_bal1  numeric;
  v_coin0 numeric;
  v_coin1 numeric;
  v_n1    int;
  v_n2    int;
  v_left  numeric;
  v_week  timestamptz;
  v_ga    uuid;
  v_gb    uuid;
  v_ev    record;
begin
  update public.world_config set value = 'true'::jsonb
   where key in ('map_squares_on', 'world_events_enabled', 'week_prices_enabled', 'economy_closed', 'price_fall_enabled');
  update public.world_config set value = 'false'::jsonb where key = 'city_wants';
  delete from public.active_buffs ab where ab.source like 'event:%';
  select p.id, p.code into v_p, v_code from public.ports p
   where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id))
     and exists (select 1 from public.port_goods pg join public.goods g on g.id = pg.good_id
                  where pg.port_id = p.id and g.category in ('food', 'grain') and public.port_offers(pg.port_id, pg.good_id) and pg.stock >= 40)
     and (select count(*) from public.price_record_pairs() pr join public.port_goods pg on pg.port_id = pr.port_id and pg.good_id = pr.good_id
           where pr.port_id = p.id and pr.offered and pg.stock > 0) >= 2
   order by p.code limit 1;
  v_sq := public.harbour_square(v_p);
  if v_p is null then
    raise exception 'PROOF 293 FAIL: no harbour in an open square sells a food';
  end if;

  -- ── NA_HOURS, NA_WHERE: ten days of the job's own calls, one every ten minutes of the hours that matter and once an hour otherwise ──
  v_t := '2099-03-01 00:00:00+09';
  for v_day in 0 .. 9 loop
    for v_n1 in 0 .. 23 loop
      perform public.tick_buff_calendar(v_t + make_interval(days => v_day, hours => v_n1));
      perform public.tick_buff_calendar(v_t + make_interval(days => v_day, hours => v_n1, mins => 10));
    end loop;
    if (select count(*) from public.active_buffs ab where ab.source like 'event:%' and ab.ends_at > v_t + make_interval(days => v_day, hours => 23)) > 3 then
      raise exception 'NA_HOURS: more than three events are running or named at once on day %', v_day;
    end if;
  end loop;
  -- the keep deletes an event a day after it ends, so the rows left are the last days'; the news rows are every one ever named: the
  -- two of each of the ten days, and the 12:00 of the day after (named at 16:00 on the last day)
  select count(*) into v_n1 from public.world_news n where n.kind like 'EVENT_%' and (n.detail ->> 'starts_at')::timestamptz >= v_t;
  if v_n1 <> 21
     or (select count(*) from public.world_news n where n.kind like 'EVENT_%' and (n.detail ->> 'starts_at')::timestamptz >= v_t
           and extract(hour from (n.detail ->> 'starts_at')::timestamptz at time zone 'Asia/Seoul') not in (12, 21)) <> 0
     or (select count(distinct (n.detail ->> 'starts_at')::timestamptz) from public.world_news n where n.kind like 'EVENT_%' and (n.detail ->> 'starts_at')::timestamptz >= v_t) <> 21
     or (select max((n.detail ->> 'starts_at')::timestamptz) from public.world_news n where n.kind like 'EVENT_%' and (n.detail ->> 'starts_at')::timestamptz >= v_t) <> v_t + interval '10 days 12 hours' then
    raise exception 'NA_HOURS: ten days did not name twenty-one events, one at each 12:00 and 21:00 Korean time up to the 12:00 after the last day (% named)', v_n1;
  end if;
  -- named 20 hours before: the first call of the ten days (00:00 on day 0) names day 0's 12:00 at once (it is inside the lead), and
  -- the 21:00 one at 01:00; from then on each start is named in the hour its lead begins
  if exists (select 1 from public.active_buffs ab where ab.source like 'event:at:%' and ab.starts_at > v_t + interval '10 days' + interval '20 hours') then
    raise exception 'NA_HOURS: an event was named more than 20 hours ahead';
  end if;
  raise notice 'PASS: NA_HOURS — ten days of the job''s calls named % events: one at 12:00 and one at 21:00 Korean time each day, none at another hour, none more than 20 hours ahead, never more than three at once', v_n1;

  if exists (select 1 from public.world_news n where n.kind = 'EVENT_BLOCKADE' and (n.detail ->> 'starts_at')::timestamptz >= v_t)
     or exists (select 1 from public.world_news n where n.kind like 'EVENT_%' and (n.detail ->> 'starts_at')::timestamptz >= v_t
                 and public.square_shut(public.harbour_square(n.port_id)))
     or (select count(distinct n.kind) from public.world_news n where n.kind like 'EVENT_%' and (n.detail ->> 'starts_at')::timestamptz >= v_t) <> 2 then
    raise exception 'NA_WHERE: a blockade was named, an event was named in a shut square, or twenty draws named one kind only';
  end if;
  raise notice 'PASS: NA_WHERE — % famines and % festivals at % harbours, every one in a square open to the world (% of the world''s % harbours are); no blockade',
    (select count(*) from public.world_news n where n.kind = 'EVENT_FAMINE' and (n.detail ->> 'starts_at')::timestamptz >= v_t),
    (select count(*) from public.world_news n where n.kind = 'EVENT_FESTIVAL' and (n.detail ->> 'starts_at')::timestamptz >= v_t),
    (select count(distinct n.port_id) from public.world_news n where n.kind like 'EVENT_%' and (n.detail ->> 'starts_at')::timestamptz >= v_t),
    (select count(*) from public.ports p where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id))),
    (select count(*) from public.ports p where p.kind = 'HARBOUR');
  delete from public.active_buffs ab where ab.source like 'event:%';

  -- ── THE SCENE: a company and a merchant house at that harbour; the week's list stands there ──
  v_a := public.new_house(c_a, 'Casa da Fome 293', 'PRT');
  v_n := public.new_house(c_n, 'Casa Mercante 293', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.id limit 1;
  select f.id into v_fn from public.fleets f where f.player_id = v_n order by f.id limit 1;
  update public.players set is_npc = true, auth_uid = null where id = v_n;
  update public.fleets set status = 'DOCKED', port_id = v_p, lat = null, lon = null where id in (v_fa, v_fn);
  update public.ships set water_t = 0, food_t = 0, cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id in (v_fa, v_fn);
  select s.id into v_ship from public.ships s where s.fleet_id = v_fa order by s.id limit 1;
  select s.id into v_shipn from public.ships s where s.fleet_id = v_fn order by s.id limit 1;
  update public.world_config set value = '1000'::jsonb where key = 'daily_cap_fraction';   -- the day's allowance is another rule
  -- the cities' purses are lit, as on production: a sale is paid out of the city's purse or not at all (public.treasury_post)
  update public.world_config set value = 'true'::jsonb where key = 'city_treasury_enabled';
  insert into public.port_treasury (port_id) values (v_p) on conflict (port_id) do nothing;
  perform public.treasury_post(v_p, 'BUY', 10000000, null, null);
  update public.port_goods set list_mid = null, week_sold = null, week_sold_from = null where port_id = v_p;
  update public.port_goods pg set list_mid = world.mid_price(pg.port_id, pg.good_id, pg.stock) where pg.port_id = v_p;
  delete from public.city_want_fills where port_id = v_p;
  select pg.good_id, g.code, round(public.wc_num('world_event_want_cap_pct') * pg.stock_target, 2) into v_x, v_xc, v_cap
    from public.port_goods pg join public.goods g on g.id = pg.good_id
   where pg.port_id = v_p and g.category = 'food' and not public.port_offers(pg.port_id, pg.good_id) and pg.stock_target >= 400
   order by g.code limit 1;
  select pg.good_id, g.code into v_y, v_yc from public.port_goods pg join public.goods g on g.id = pg.good_id
   where pg.port_id = v_p and g.category in ('food', 'grain') and public.port_offers(pg.port_id, pg.good_id) and pg.stock >= 40
   order by g.code limit 1;
  if v_x is null or v_y is null or v_cap < 80 then
    raise exception 'PROOF 293 FAIL: % has no food it does not sell (deep enough), or none it sells: % / %', v_code, v_xc, v_yc;
  end if;
  perform cmd.assume_identity(c_a);

  -- she stores 60 of the food there BEFORE the famine, through the fleet's own door (5 stay in her hold, so the market lists the
  -- good for her), and buys 40 of a food the city sells
  update public.ships set cargo = jsonb_build_object(v_xc, 65), cargo_basis = jsonb_build_object(v_xc, 10) where id = v_ship;
  perform cmd.do_store(v_fa, jsonb_build_object('good', v_x, 'qty', 60));
  if (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_p and ps.good_id = v_x) is distinct from 60 then
    raise exception 'NA_STORED: her 60 % were not stored at %', v_xc, v_code;
  end if;
  v_r := cmd.do_buy(v_fa, jsonb_build_object('good', v_y, 'qty', 40));
  v_paid := (v_r ->> 'total')::numeric;
  select * into v_q0 from world.quote(v_p, v_x, 60, 'sell', null, null);   -- the plain price of her stored lot

  -- THE FAMINE IS ON
  insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
    values ('FAMINE', v_p, null, now() - interval '1 minute', now() + interval '5 hours', 'event:at:proof-293');
  update public.port_goods pg set want_period = coalesce(pg.want_period, public.want_period(now()))
    from public.goods g where g.id = pg.good_id and pg.port_id = v_p and g.category in ('food', 'grain');

  -- ── NA_BROUGHT ──
  if (select w.mult from world.want_left(v_p, v_x) w) is distinct from 2.00 or (select w.left_units from world.want_left(v_p, v_x) w) is distinct from v_cap
     or exists (select 1 from world.want_left(v_p, v_y)) then
    raise exception 'NA_BROUGHT: the famine does not want % at x2 up to %, or it wants % that the city sells itself', v_xc, v_cap, v_yc;
  end if;
  if (select (e ->> 'wanted')::numeric from jsonb_array_elements(world.market(v_p) -> 'goods') e where (e ->> 'good_id')::uuid = v_x) is distinct from 2
     or (select e ? 'wanted' from jsonb_array_elements(world.market(v_p) -> 'goods') e where (e ->> 'good_id')::uuid = v_y) then
    raise exception 'NA_BROUGHT: the market''s rows do not say it (% wanted 2, % nothing)', v_xc, v_yc;
  end if;
  v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_y, 'qty_mode', 'ALL'));
  v_back := (v_r ->> 'total')::numeric;
  if v_back >= v_paid then
    raise exception 'NA_BROUGHT: 40 % bought at % for % sold back in the famine for %: the event prints coin', v_yc, v_code, v_paid, v_back;
  end if;
  raise notice 'PASS: NA_BROUGHT — the famine at % wants % (the city does not sell it) at x2 for % units a want-period and not % (it sells it): 40 bought there for % sell back for %',
    v_code, v_xc, v_cap, v_yc, v_paid, v_back;

  -- ── NA_HOUSES: the house sells first ──
  update public.ships set cargo = jsonb_build_object(v_xc, 40), cargo_basis = jsonb_build_object(v_xc, 10) where id = v_shipn;
  select * into v_q from (select set_config('byeharu.want_off', 'on', true)) s, world.quote(v_p, v_x, 40, 'sell', null, v_fn) q;
  perform set_config('byeharu.want_off', '', true);
  v_r := cmd.do_sell(v_fn, jsonb_build_object('good', v_x, 'qty_mode', 'ALL'));
  if (v_r ->> 'total')::numeric <> v_q.total
     or exists (select 1 from public.city_want_fills f where f.port_id = v_p and f.good_id = v_x and f.units > 0)
     or current_setting('byeharu.event_off', true) = 'on'
     or (select w.left_units from world.want_left(v_p, v_x) w) is distinct from v_cap then
    raise exception 'NA_HOUSES: a house''s 40 % fetched % (plain %), or filled the want, or the flag outlived its sale', v_xc, v_r ->> 'total', v_q.total;
  end if;
  v_left := (v_r ->> 'total')::numeric;

  -- ── NA_STORED: her stored lot, with no ship of hers in that city (her fleet lies in another harbour) ──
  update public.fleets set port_id = (select p.id from public.ports p where p.kind = 'HARBOUR' and p.id <> v_p order by p.code limit 1) where id = v_fa;
  select * into v_q from world.quote(v_p, v_x, 60, 'sell', null, null);
  v_bal0 := public.treasury_balance(v_p);
  select pl.ducats into v_coin0 from public.players pl where pl.id = v_a;
  v_d := cmd.sell_stored(v_p, v_x, 60, true);
  v_r := cmd.sell_stored(v_p, v_x, 60, false);
  if (v_r ->> 'ok')::boolean is not true then
    raise exception 'NA_STORED: her stored sale was refused: %', v_r;
  end if;
  v_r := v_r -> 'result';
  v_bal1 := public.treasury_balance(v_p);
  select pl.ducats into v_coin1 from public.players pl where pl.id = v_a;
  if (v_r ->> 'total')::numeric is distinct from v_q.total
     or v_q.total < 1.9 * v_q0.total or v_q.total > 2.0 * v_q0.total + 1
     or (v_d #>> '{estimate,total}')::numeric is distinct from v_q.total
     or v_coin1 - v_coin0 is distinct from (v_r ->> 'net')::numeric
     or v_bal0 - v_bal1 is distinct from (v_r ->> 'total')::numeric - (v_r ->> 'tax')::numeric
     or (select f.units from public.city_want_fills f where f.port_id = v_p and f.good_id = v_x and f.period = public.want_period(now())) is distinct from 60 then
    raise exception 'NA_STORED: her stored 60 % fetched % (plain %, quoted %, dry run %); her purse % -> %, the city''s % -> %: %', v_xc, v_r ->> 'total', v_q0.total, v_q.total,
      v_d #>> '{estimate,total}', v_coin0, v_coin1, v_bal0, v_bal1, v_r;
  end if;
  raise notice 'PASS: NA_STORED — 60 % stored before the famine sell from Storage with no ship there for % (plain %: x%), the dry run said the same; her purse +% (the sale less the city''s tax on her profit), the city''s purse −% (the same coin: none is made)',
    v_xc, v_q.total, v_q0.total, round(v_q.total / v_q0.total, 2), v_coin1 - v_coin0, v_bal0 - v_bal1;
  raise notice 'PASS: NA_HOUSES — a house''s 40 % fetched % (the plain price) and filled none of the want; the company after it was paid x% and her 60 units are the tally',
    v_xc, v_left, round(v_q.total / v_q0.total, 2);

  -- ── NA_LEFT ──
  v_r := world.world_events();
  select (e ->> 'left_pct')::numeric into v_left from jsonb_array_elements(v_r -> 'events') e where e ->> 'port_code' = v_code;
  if v_left is distinct from 100
     or (select e -> 'more_at' from jsonb_array_elements(v_r -> 'events') e where e ->> 'port_code' = v_code) <> 'null'::jsonb then
    raise exception 'NA_LEFT: after her 60 units of a want of tens of thousands the read does not say (to the percent) all is left: %', v_r;
  end if;
  -- every second good's cap sold: about half is left
  insert into public.city_want_fills (port_id, good_id, period, units)
  select z.port_id, z.good_id, public.want_period(now()), z.cap
    from (select pg.port_id, pg.good_id, round(public.wc_num('world_event_want_cap_pct') * pg.stock_target, 2) as cap, row_number() over (order by g.code) as i
            from public.port_goods pg join public.goods g on g.id = pg.good_id
           where pg.port_id = v_p and g.category in ('food', 'grain') and pg.stock_target > 0 and not public.port_offers(pg.port_id, pg.good_id)) z
   where z.i % 2 = 0
  on conflict (port_id, good_id, period) do update set units = excluded.units;
  select (e ->> 'left_pct')::numeric into v_left from jsonb_array_elements(world.world_events() -> 'events') e where e ->> 'port_code' = v_code;
  if v_left is null or v_left < 25 or v_left > 75 then
    raise exception 'NA_LEFT: with every second good sold out the read says % %% is left', v_left;
  end if;
  insert into public.city_want_fills (port_id, good_id, period, units)
  select pg.port_id, pg.good_id, public.want_period(now()), round(public.wc_num('world_event_want_cap_pct') * pg.stock_target, 2)
    from public.port_goods pg join public.goods g on g.id = pg.good_id
   where pg.port_id = v_p and g.category in ('food', 'grain') and pg.stock_target > 0 and not public.port_offers(pg.port_id, pg.good_id)
  on conflict (port_id, good_id, period) do update set units = excluded.units;
  v_d := world.world_events();
  if (select (e ->> 'left_pct')::numeric from jsonb_array_elements(v_d -> 'events') e where e ->> 'port_code' = v_code) <> 0
     or (select (e ->> 'more_at')::timestamptz from jsonb_array_elements(v_d -> 'events') e where e ->> 'port_code' = v_code)
          is distinct from public.clock_start('want_period', public.want_period(now()) + 1) then
    raise exception 'NA_LEFT: with all of it sold the read does not say nothing is left and when the city wants more: %', v_d;
  end if;
  raise notice 'PASS: NA_LEFT — her 60 units are nothing of a want of tens of thousands (100 %% left); with every second good sold out % %% is left; all sold, 0 %% and "more at" the next want-period (%)', v_left,
    (select e ->> 'more_at' from jsonb_array_elements(v_d -> 'events') e where e ->> 'port_code' = v_code);

  -- ── NA_REACH ──
  select p.id, public.harbour_square(p.id) into v_far, v_fsq from public.ports p
   where p.kind = 'HARBOUR' and public.square_shut(public.harbour_square(p.id)) order by p.code limit 1;
  if v_far is null then
    raise exception 'PROOF 293 FAIL: no harbour lies in a shut square';
  end if;
  insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
    values ('FESTIVAL', v_far, null, now() + interval '2 hours', now() + interval '6 hours', 'event:at:proof-293-far');
  if exists (select 1 from jsonb_array_elements(world.world_events() -> 'events') e where (e ->> 'port_id')::uuid = v_far) then
    raise exception 'NA_REACH: an event in a square shut to her is served';
  end if;
  insert into public.company_squares (player_id, square_id, price) values (v_a, v_fsq, 50000);
  if not exists (select 1 from jsonb_array_elements(world.world_events() -> 'events') e where (e ->> 'port_id')::uuid = v_far and not (e ->> 'live')::boolean) then
    raise exception 'NA_REACH: an event in a square she opened is not served to her';
  end if;
  raise notice 'PASS: NA_REACH — a festival at % (a square shut to the world) is not served to her, and is once she has opened that square',
    (select p.code from public.ports p where p.id = v_far);

  -- ── NA_RUMOUR: through the weekly turn's own call ──
  update public.world_config set value = 'true'::jsonb where key = 'week_rumour_enabled';
  v_week := '2099-03-02 00:00:00+09';   -- a Monday, Korean time
  if public.week_start(v_week + interval '3 days') <> v_week then
    raise exception 'PROOF 293 FAIL: 2099-03-02 is not a Monday in Korean time';
  end if;
  update public.price_weeks set ended_at = v_week where ended_at is null;
  v_r := public.week_turn(v_week + interval '1 minute');
  if (v_r ->> 'turned')::boolean is not true then
    raise exception 'PROOF 293 FAIL: the list was not turned: %', v_r;
  end if;
  -- only that harbour's square is open; the turn has just listed every pair at the hidden market's own price, and two pairs the
  -- harbour sells are now listed 30 % and 12 % under it
  update public.map_squares set open = (id = v_sq);
  select pr.good_id into v_ga from public.price_record_pairs() pr join public.port_goods pg on pg.port_id = pr.port_id and pg.good_id = pr.good_id
   where pr.port_id = v_p and pr.offered and pg.stock > 0 and pg.list_mid > 0 order by pr.good_id limit 1;
  select pr.good_id into v_gb from public.price_record_pairs() pr join public.port_goods pg on pg.port_id = pr.port_id and pg.good_id = pr.good_id
   where pr.port_id = v_p and pr.offered and pg.stock > 0 and pg.list_mid > 0 and pr.good_id <> v_ga order by pr.good_id limit 1;
  update public.port_goods set list_mid = list_mid / 1.30 where port_id = v_p and good_id = v_ga;
  update public.port_goods set list_mid = list_mid / 1.12 where port_id = v_p and good_id = v_gb;
  if public.week_turn(v_week + interval '5 days 11 hours 50 minutes') is not null
     or exists (select 1 from public.world_news n where n.kind = 'WEEK_RUMOUR') then
    raise exception 'NA_RUMOUR: a rumour was told before Saturday 12:00 Korean time';
  end if;
  v_r := public.week_turn(v_week + interval '5 days 12 hours 1 minute');
  if (v_r ->> 'told')::boolean is not true or (v_r ->> 'rumours')::int <> 2
     or (select count(*) from public.world_news n where n.kind = 'WEEK_RUMOUR' and n.port_id = v_p and n.good_id in (v_ga, v_gb)) <> 2
     or public.week_turn(v_week + interval '5 days 12 hours 2 minutes') is not null
     or (select count(*) from public.world_news n where n.kind = 'WEEK_RUMOUR') <> 2
     or exists (select 1 from public.world_news n where n.kind = 'WEEK_RUMOUR' and (n.detail - 'words' <> '{}'::jsonb or n.detail -> 'words' ? 'p')) then
    raise exception 'NA_RUMOUR: at the hour the strong and the weak pair were not told once, or a line carries a figure: %', v_r;
  end if;
  v_d := world.week_news();
  if jsonb_array_length(v_d -> 'rumours') <> 2 or (v_d ->> 'rumour_at')::timestamptz <> v_week + interval '5 days 12 hours'
     or (v_d #>> '{rumours,0,en}') <> 'Rumour: {good} may be dear in {city} next week' then
    raise exception 'NA_RUMOUR: the read does not serve the two rumours: %', v_d;
  end if;
  raise notice 'PASS: NA_RUMOUR — nothing at Saturday 11:50; at 12:01 the turn''s call told two (one % above its list, one % above), once; the lines carry the good and the city and no figure',
    '30 %', '12 %';

  -- ── NA_JUDGED: by Monday the strong pair's hidden price is where it was, the weak one's has slipped 3 % ──
  update public.port_goods set stock = stock where port_id = v_p and good_id = v_ga;
  update public.port_goods set drift = drift - 0.03 where port_id = v_p and good_id = v_gb;
  v_r := public.week_turn(v_week + interval '7 days 1 minute');
  if (v_r ->> 'turned')::boolean is not true then
    raise exception 'NA_JUDGED: the next week was not turned: %', v_r;
  end if;
  select count(*) filter (where n.kind = 'WEEK_RUMOUR_HELD' and n.good_id = v_ga), count(*) filter (where n.kind = 'WEEK_RUMOUR_FAILED' and n.good_id = v_gb)
    into v_n1, v_n2 from public.world_news n where n.kind like 'WEEK_RUMOUR_%';
  if v_n1 <> 1 or v_n2 <> 1
     or (select n.detail #>> '{words,p}' from public.world_news n where n.kind = 'WEEK_RUMOUR_HELD') <> '+30%'
     or (select (n.detail ->> 'pct')::numeric from public.world_news n where n.kind = 'WEEK_RUMOUR_FAILED') >= 10 then
    raise exception 'NA_JUDGED: the turn did not judge them (held %, failed %): %', v_n1, v_n2,
      (select jsonb_agg(jsonb_build_object('kind', n.kind, 'detail', n.detail)) from public.world_news n where n.kind like 'WEEK_RUMOUR_%');
  end if;
  -- the read: the results while they are fresh (the turn was written in 2099: fresh), nothing once they are 48 hours old
  v_d := world.week_news();
  if jsonb_array_length(v_d -> 'rumours') <> 2
     or exists (select 1 from jsonb_array_elements(v_d -> 'rumours') e where e ->> 'kind' not in ('WEEK_RUMOUR_HELD', 'WEEK_RUMOUR_FAILED')) then
    raise exception 'NA_JUDGED: the read does not serve how the rumours turned out: %', v_d;
  end if;
  update public.price_weeks set turned_at = now() - interval '49 hours' where ended_at is null;
  if jsonb_array_length(world.week_news() -> 'rumours') <> 0 then
    raise exception 'NA_JUDGED: the results are still served 49 hours after the turn';
  end if;
  raise notice 'PASS: NA_JUDGED — at the next turn: "Rumour held: % %" and "Rumour failed: % %" (the weak one slipped 3 %% in the two days); the read serves them for 48 hours, then nothing',
    (select g.name from public.goods g where g.id = v_ga), (select n.detail #>> '{words,p}' from public.world_news n where n.kind = 'WEEK_RUMOUR_HELD'),
    (select g.name from public.goods g where g.id = v_gb), (select n.detail #>> '{words,p}' from public.world_news n where n.kind = 'WEEK_RUMOUR_FAILED');

  -- ── NA_DARK ──
  update public.world_config set value = 'false'::jsonb where key = 'week_rumour_enabled';
  select count(*) into v_n1 from public.world_news n where n.kind like 'WEEK_RUMOUR%';
  update public.port_goods set list_mid = list_mid / 1.30 where port_id = v_p and good_id = v_ga;
  if public.week_turn(v_week + interval '12 days 13 hours') is not null
     or (public.week_turn(v_week + interval '14 days 1 minute') ->> 'turned')::boolean is not true
     or (select count(*) from public.world_news n where n.kind like 'WEEK_RUMOUR%') <> v_n1
     or jsonb_array_length(world.week_news() -> 'rumours') <> 0 or (world.week_news() -> 'rumour_at') <> 'null'::jsonb then
    raise exception 'NA_DARK: with the rumour dark something was told, judged or served';
  end if;
  update public.world_config set value = 'false'::jsonb where key = 'world_events_enabled';
  if public.tick_world_events('2099-04-01 16:00:00+09') is not null or world.world_events() <> '{"on": false}'::jsonb
     or exists (select 1 from world.want_left(v_p, v_x)) then
    raise exception 'NA_DARK: with the events dark something was named, served or wanted';
  end if;
  raise notice 'PASS: NA_DARK — the rumour dark: a Saturday and a turn told and judged nothing, the read serves none; the events dark: none named, {"on": false}, no want';
end $p$;
