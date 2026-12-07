-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 259 - GROWTH IS A FAST START  (migration 0556; owner row 403, 2026-12-07: "Growth = Fast start": second fleet room 20,000; a
--             starter Barca for coin alone, about 25,000, launched with crew; room steps 20k -> 150k -> 600k; share dividends halved)
--
--   Played through the doors a player presses (cmd.buy_room, cmd.buy_starter_fleet), the reads her screens ask (world.house_room,
--   world.starter_fleet) and the city's own coupon (public.city_coupons).
--
-- @pass GF_STEPS    the room read serves 20,000 / 150,000 / 600,000 past the free two; a company under Trading 3 buys all three, then E_ROOM_BY_LEVEL
-- @pass GF_TOP      with both Trading rungs reached two steps reach the top of six: the third press is refused E_ROOM_TOP and takes nothing
-- @pass GF_COUPON   a real day on, Lisbon credits a share row half what the old rate (0.018) credits it, to the coin; the tray quotes the same
-- @pass GF_DARK     dark: the read is {on: false}, the door refuses E_NOT_IN_USE, nothing is written
-- @pass GF_OFFER    lit: open at 25,000 at a yard for a company with one fleet; shut with its reason at a harbour with no yard, and for a merchant
-- @pass GF_SHORT    lit, one coin short: E_INSUFFICIENT_FUNDS with have 24,999 and need 25,000; nothing moves
-- @pass GF_BUY      lit, the founding purse (40,000): exactly 25,000 leaves it into Lisbon's purse (one BUILD row; no coin made); she keeps a
--                   SECOND fleet docked there, one Barca, its flagship, with the crew to sail and stores aboard, fit to sail; her first fleet is as it was
--                   and not a ship slower (it holds the ships it held)
-- @pass GF_ONCE     sold once: the offer shuts E_STARTER_TAKEN and the next press takes nothing; with the second fleet gone it stays shut
-- @pass GF_NAMES    the names are the first free of the list: a company that keeps an "Andorinha" gets the next one
-- ═══════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a    constant uuid := '00000000-0556-4000-8000-0000000002a1';
  c_b    constant uuid := '00000000-0556-4000-8000-0000000002b1';
  c_c    constant uuid := '00000000-0556-4000-8000-0000000002c1';
  v_lis  uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_bare uuid := (select p.id from public.ports p where p.kind = 'HARBOUR'
                     and not exists (select 1 from public.port_buildings b where b.port_id = p.id and b.kind = 'building_yard') order by p.code limit 1);
  v_a    uuid;
  v_b    uuid;
  v_c    uuid;
  v_fa   uuid;
  v_f2   uuid;
  v_r    jsonb;
  v_card jsonb;
  v_n    int;
  v_i    int;
  v_city bigint;
  v_all  bigint;
  v_half bigint;
  v_full bigint;
  v_a0   bigint;
  v_mult numeric;
  v_s    record;
begin
  if v_lis is null or v_bare is null then
    raise exception 'PROOF 259: Lisbon, or a harbour with no build yard, is not in this world';
  end if;
  if public.wc('fleet_room_prices') <> '[20000, 150000, 600000]'::jsonb or public.wc_num('works_coupon_day') <> 0.009
     or public.wc('starter_fleet_enabled') <> 'false'::jsonb then
    raise exception 'PROOF 259: the knobs are not as 0556 left them: % / % / %', public.wc('fleet_room_prices'), public.wc('works_coupon_day'), public.wc('starter_fleet_enabled');
  end if;
  -- the room lit and the city purses lit, as on prod (the chain's own world keeps the purses dark)
  update public.world_config set value = 'true'::jsonb where key in ('fleet_room_bite', 'city_treasury_enabled');
  v_a := public.new_house(c_a, 'Casa Rapida 259', 'PRT');
  v_b := public.new_house(c_b, 'Casa Segunda 259', 'PRT');
  v_c := public.new_house(c_c, 'Casa Nomes 259', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;

  -- GF_STEPS
  perform cmd.assume_identity(c_a);
  update public.players set ducats = 770000 where id = v_a;
  v_r := world.house_room();
  if (v_r -> 'fleets' ->> 'price')::bigint is distinct from 20000 or (v_r -> 'fleets' ->> 'have')::int <> 2
     or (select string_agg(s.value ->> 'price', ',' order by s.ord) from jsonb_array_elements(v_r -> 'fleets' -> 'steps') with ordinality s(value, ord)
          where s.value ->> 'how' = 'gold') is distinct from '20000,150000,600000' then
    raise exception 'GF_STEPS: the room read: %', v_r -> 'fleets';
  end if;
  for v_i in 1 .. 3 loop
    v_r := cmd.buy_room('FLEET');
    if (v_r ->> 'ok')::boolean is not true or (v_r ->> 'price')::bigint <> (array[20000, 150000, 600000])[v_i] or (v_r ->> 'fleet_max')::int <> 2 + v_i then
      raise exception 'GF_STEPS: step %: %', v_i, v_r;
    end if;
  end loop;
  v_r := cmd.buy_room('FLEET');
  if v_r ->> 'error_code' is distinct from 'E_ROOM_BY_LEVEL' or (select p.ducats from public.players p where p.id = v_a) <> 0
     or (select count(*) from public.ledger l where l.player_id = v_a and l.kind = 'SLOT') <> 3 then
    raise exception 'GF_STEPS: past the three prices: %', v_r;
  end if;
  raise notice 'PASS: GF_STEPS — past the free two: 20,000, 150,000, 600,000 (770,000 in three SLOT rows, room for five fleets); the next press E_ROOM_BY_LEVEL';

  -- GF_TOP (the rungs set to 1 for this proof only: the company is at Trading 1)
  delete from public.house_room where player_id = v_a;
  update public.world_config set value = '[1, 1]'::jsonb where key = 'fleet_room_levels';
  update public.players set ducats = 770000 where id = v_a;
  if not (cmd.buy_room('FLEET') ->> 'ok')::boolean or not (cmd.buy_room('FLEET') ->> 'ok')::boolean then
    raise exception 'GF_TOP: with both rungs she could not buy the two steps to the top';
  end if;
  v_r := cmd.buy_room('FLEET');
  if v_r ->> 'error_code' is distinct from 'E_ROOM_TOP' or (public.earned_caps(v_a) ->> 'fleet_max')::int <> 6
     or (select p.ducats from public.players p where p.id = v_a) <> 600000 then
    raise exception 'GF_TOP: at six fleets the third press: % (caps %)', v_r, public.earned_caps(v_a);
  end if;
  update public.world_config set value = '[3, 6]'::jsonb where key = 'fleet_room_levels';
  delete from public.house_room where player_id = v_a;
  raise notice 'PASS: GF_TOP — both rungs and two steps (20,000 + 150,000) are six fleets; the third press E_ROOM_TOP, 600,000 kept';

  -- GF_COUPON: one share row of hers at Lisbon, stamped long ago; the city's last coupon a real day back, profit and purse ample
  v_mult := public.influence_coupon_mult(v_lis, v_a);
  insert into public.city_shares (port_id, kind, player_id, shares, paid, accrued, accrued_day)
  values (v_lis, 'docks', v_a, 1, 1000000, 0, world.game_day(now()) - 1000);
  v_mult := public.influence_coupon_mult(v_lis, v_a);
  perform public.treasury_post(v_lis, 'GRANT', 1000000000000, null, null);
  begin
    update public.world_config set value = to_jsonb(0.018) where key = 'works_coupon_day';
    update public.port_treasury t set coupon_day = public.real_day(now()) - 1, profit = 1000000000000 where t.port_id = v_lis;
    perform public.city_coupons(v_lis, now());
    select s.accrued into v_full from public.city_shares s where s.port_id = v_lis and s.kind = 'docks' and s.player_id = v_a;
    raise exception sqlstate 'PF259';
  exception when sqlstate 'PF259' then null;
  end;
  update public.port_treasury t set coupon_day = public.real_day(now()) - 1, profit = 1000000000000 where t.port_id = v_lis;
  perform public.city_coupons(v_lis, now());
  select s.accrued into v_half from public.city_shares s where s.port_id = v_lis and s.kind = 'docks' and s.player_id = v_a;
  if coalesce(v_full, 0) <> round(1000000 * 0.018 * v_mult) or v_half <> round(1000000 * 0.009 * v_mult) or abs(v_half * 2 - v_full) > 1
     or round(public.coupon_day_of(v_lis, v_a, 1000000)) <> v_half then
    raise exception 'GF_COUPON: a day on 1,000,000 paid (x %) was credited % at 0.018 and % now; the tray quotes %', v_mult, v_full, v_half, public.coupon_day_of(v_lis, v_a, 1000000);
  end if;
  delete from public.city_shares s where s.port_id = v_lis and s.kind = 'docks' and s.player_id = v_a;
  raise notice 'PASS: GF_COUPON — a real day on 1,000,000 paid (her multiplier %): % at the old 0.018, % now; the tray quotes the same', v_mult, v_full, v_half;

  -- GF_DARK
  update public.players set ducats = 40000 where id = v_a;
  select count(*) into v_n from public.events e where e.player_id = v_a;
  v_r := cmd.buy_starter_fleet(v_lis);
  if world.starter_fleet(v_lis) <> '{"on": false}'::jsonb or v_r ->> 'error_code' is distinct from 'E_NOT_IN_USE'
     or (select count(*) from public.fleets f where f.player_id = v_a) <> 1 or (select p.ducats from public.players p where p.id = v_a) <> 40000
     or (select count(*) from public.events e where e.player_id = v_a) <> v_n then
    raise exception 'GF_DARK: % / %', world.starter_fleet(v_lis), v_r;
  end if;
  raise notice 'PASS: GF_DARK — dark: the read {on: false}, the door E_NOT_IN_USE, nothing written';

  -- GF_OFFER
  update public.world_config set value = 'true'::jsonb where key = 'starter_fleet_enabled';
  v_card := world.starter_fleet(v_lis);
  if (v_card ->> 'on')::boolean is not true or (v_card ->> 'open')::boolean is not true or (v_card ->> 'price')::bigint <> 25000
     or v_card ->> 'class' <> 'barca' or (v_card ->> 'crew')::int <> (select c.crew_required from public.ship_classes c where c.code = 'barca')
     or (world.starter_fleet(v_bare) ->> 'open')::boolean is not false or world.starter_fleet(v_bare) ->> 'why' <> 'E_NO_BUILDING_YARD'
     or cmd.buy_starter_fleet(v_bare) ->> 'error_code' is distinct from 'E_NO_BUILDING_YARD'
     or public.starter_fleet_card((select p.id from public.players p where p.is_npc order by p.id limit 1), v_lis) ->> 'why' is distinct from 'E_NO_HOUSE' then
    raise exception 'GF_OFFER: at Lisbon %, at a harbour with no yard %', v_card, world.starter_fleet(v_bare);
  end if;
  raise notice 'PASS: GF_OFFER — lit: open at Lisbon, % for a % with % crew; E_NO_BUILDING_YARD where no yard is; a merchant E_NO_HOUSE', v_card ->> 'price', v_card ->> 'name', v_card ->> 'crew';

  -- GF_SHORT
  update public.players set ducats = 24999 where id = v_a;
  v_r := cmd.buy_starter_fleet(v_lis);
  if v_r ->> 'error_code' is distinct from 'E_INSUFFICIENT_FUNDS' or (v_r -> 'figures' ->> 'have')::numeric <> 24999 or (v_r -> 'figures' ->> 'need')::numeric <> 25000
     or v_r -> 'figures' ->> 'unit' <> 'ducats' or (select count(*) from public.fleets f where f.player_id = v_a) <> 1
     or (select p.ducats from public.players p where p.id = v_a) <> 24999 or (select p.starter_fleet_at from public.players p where p.id = v_a) is not null then
    raise exception 'GF_SHORT: %', v_r;
  end if;
  raise notice 'PASS: GF_SHORT — one coin short: E_INSUFFICIENT_FUNDS, have 24,999, need 25,000; nothing moved';

  -- GF_BUY
  update public.players set ducats = 40000 where id = v_a;
  select coalesce(sum(p.ducats), 0) into v_all from public.players p where p.id <> v_a;
  select count(*) into v_n from public.ships s where s.fleet_id = v_fa;
  select coalesce(sum(t.ducats), 0) into v_city from public.treasury_flows t where t.port_id = v_lis and t.player_id = v_a and t.kind = 'BUILD';
  v_r := cmd.buy_starter_fleet(v_lis);
  v_f2 := (v_r ->> 'fleet_id')::uuid;
  select s.id, s.name, s.crew, s.is_flagship, s.water_t, s.food_t, s.durability, c.code, c.crew_required into v_s
    from public.ships s join public.ship_classes c on c.id = s.class_id where s.fleet_id = v_f2;
  if (v_r ->> 'ok')::boolean is not true or (v_r ->> 'price')::bigint <> 25000 or (v_r ->> 'purse')::bigint <> 15000
     or (select p.ducats from public.players p where p.id = v_a) <> 15000
     or (select coalesce(sum(p.ducats), 0) from public.players p where p.id <> v_a) <> v_all
     or (select count(*) from public.ledger l where l.player_id = v_a and l.kind = 'BUILD' and l.ducats_delta = -25000) <> 1
     or (public.city_treasury_on() and (select coalesce(sum(t.ducats), 0) from public.treasury_flows t where t.port_id = v_lis and t.player_id = v_a and t.kind = 'BUILD') - v_city <> 25000)
     or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'FLEET_BOUGHT' and e.payload ->> 'fleet' = v_r ->> 'fleet' and (e.payload ->> 'ducats')::bigint = 25000) <> 1 then
    raise exception 'GF_BUY: the coin: %', v_r;
  end if;
  if (select count(*) from public.fleets f where f.player_id = v_a) <> 2
     or not exists (select 1 from public.fleets f where f.id = v_f2 and f.status = 'DOCKED' and f.port_id = v_lis and f.name = v_r ->> 'fleet')
     or (select count(*) from public.ships s where s.fleet_id = v_f2) <> 1 or v_s.code <> 'barca' or not v_s.is_flagship
     or v_s.crew <> v_s.crew_required or v_s.water_t <= 0 or v_s.food_t <= 0 or v_s.durability <= 0
     or public.fleet_unfit(v_f2) is not null or public.fleet_crew_shortfall(v_f2) <> 0
     or (select count(*) from public.ships s where s.fleet_id = v_fa) <> v_n or public.fleet_unfit(v_fa) is not null then
    raise exception 'GF_BUY: the fleet: % / ship %', v_r, to_jsonb(v_s);
  end if;
  raise notice 'PASS: GF_BUY — 40,000: 25,000 to Lisbon (one BUILD row, no other purse moved); a second fleet "%" docked at Lisbon: a % with % of % crew, stores aboard, fit to sail; the first fleet keeps its % ship(s)',
    v_r ->> 'fleet', v_s.code, v_s.crew, v_s.crew_required, v_n;

  -- GF_ONCE
  v_card := world.starter_fleet(v_lis);
  v_r := cmd.buy_starter_fleet(v_lis);
  if (v_card ->> 'open')::boolean is not false or v_card ->> 'why' <> 'E_STARTER_TAKEN' or v_r ->> 'error_code' is distinct from 'E_STARTER_TAKEN'
     or (select p.ducats from public.players p where p.id = v_a) <> 15000 or (select count(*) from public.fleets f where f.player_id = v_a) <> 2 then
    raise exception 'GF_ONCE: % / %', v_card, v_r;
  end if;
  delete from public.fleets f where f.id = v_f2;
  if world.starter_fleet(v_lis) ->> 'why' <> 'E_STARTER_TAKEN' then
    raise exception 'GF_ONCE: with her second fleet gone the offer opened again: %', world.starter_fleet(v_lis);
  end if;
  raise notice 'PASS: GF_ONCE — sold once: E_STARTER_TAKEN, nothing taken; still shut with the second fleet gone';

  -- GF_NAMES (company C keeps a ship called Andorinha; company B a second fleet already)
  perform cmd.assume_identity(c_c);
  update public.ships s set name = 'andorinha' where s.player_id = v_c;
  v_r := cmd.buy_starter_fleet(v_lis);
  if (v_r ->> 'ok')::boolean is not true or v_r ->> 'fleet' <> 'Cotovia'
     or (select s.name from public.ships s where s.id = (v_r ->> 'ship')::uuid) <> 'Cotovia' then
    raise exception 'GF_NAMES: %', v_r;
  end if;
  perform cmd.assume_identity(c_b);
  perform public.form_fleet(v_b, 'Segunda 259', v_lis);
  if world.starter_fleet(v_lis) ->> 'why' <> 'E_NOT_FIRST' or cmd.buy_starter_fleet(v_lis) ->> 'error_code' is distinct from 'E_NOT_FIRST' then
    raise exception 'GF_NAMES: a company with two fleets was offered it: %', world.starter_fleet(v_lis);
  end if;
  raise notice 'PASS: GF_NAMES — a company with an "andorinha" got "Cotovia"; a company with two fleets is refused E_NOT_FIRST';
end
$p$;
