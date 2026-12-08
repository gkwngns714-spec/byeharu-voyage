-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 265 - CARGO IS READ ONCE, AND MOVES BETWEEN TWO FLEETS IN ONE PORT  (migration 0562; owner row 406, the convenience plan, Leg 2:
--             Cargo is its own tab; cargo from fleet to fleet is same port, free, at once)
--
--   Before 0562 no read listed what a company holds or what it is worth, and cargo passed between two fleets only through a city's
--   Storage. This proof plays the read (world.cargo) against the authorities it stands on, and the door (cmd.move_cargo) through
--   every refusal.
--
-- @pass CG_READ     each fleet reads where she is, her hold (cap, cargo, stores, free: the authorities' figures) and each good aboard (units, paid each, cost); each city's Storage reads its cap, use and lines; the read writes nothing
-- @pass CG_VALUE    a line's bid is world.price's bid to the digit and its value units x that bid; a good the city does not trade is valued at what it cost; with no known cost, at 0
-- @pass CG_WORTH    Worth = coin + cargo + storage + ships: her purse, the sum of her holds' values, of her Storages' values, and her hulls' worth (their build prices; from 0568 what each would sell for, public.ship_sale_value)
-- @pass CG_SEA      a fleet at sea reads her voyage (from, to, arrival), is not alongside, and her cargo is valued at the port she sails for
-- @pass CG_MOVE     a move carries the units and what they cost: units conserved, the taker's cost blended as a TAKE blends it, no coin moved, one CARGO_MOVED event; no count moves all
-- @pass CG_FITS     the taker's hold cap is enforced: she takes what fits and the rest stays; with no room E_HOLD_FULL and nothing moves; no hull is filled over its cap
-- @pass CG_REFUSE   nothing moves on a refusal: E_SAME_FLEET, E_NO_CARGO, E_NO_QTY, E_NO_SUCH_GOOD, E_NOT_DOCKED (either fleet at sea), E_NOT_SAME_PORT, each in a plain sentence
-- @pass CG_DOORS    another company's fleet is E_NO_SUCH_FLEET and her read holds only her own; anon cannot call the read or the door and nobody the body; the read is STABLE
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0562-4000-8000-0000000002a1';
  c_b     constant uuid := '00000000-0562-4000-8000-0000000002b1';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_cul   text := (select p.culture from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_else  uuid;
  v_gx    public.goods%rowtype;
  v_gy    public.goods%rowtype;
  v_gn    public.goods%rowtype;   -- a good Lisbon does not trade (here)
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_fb    uuid;
  v_fs    uuid;
  v_c     jsonb;
  v_c2    jsonb;
  v_r     jsonb;
  v_fl    jsonb;
  v_st    jsonb;
  v_l     jsonb;
  v_bx    numeric;
  v_by    numeric;
  v_be    numeric;
  v_sum   bigint;
  v_ships numeric;
  v_free  numeric;
  v_fit   numeric;
  v_ev0   bigint;
  v_n     int;
  v_code  text;
  v_snap  text;
begin
  select g.* into v_gx from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
   where not public.culture_refuses(v_cul, g.culture_mask) order by (g.code = 'coal') desc, g.code limit 1;
  select g.* into v_gy from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
   where g.id <> v_gx.id and not public.culture_refuses(v_cul, g.culture_mask) order by g.code limit 1;
  -- a good Lisbon does not trade: one it trades none of in this world is taken off its market for the proof (rolled back with it)
  select g.* into v_gn from public.goods g
   where g.id not in (v_gx.id, v_gy.id) order by (not exists (select 1 from public.port_goods pg where pg.port_id = v_lis and pg.good_id = g.id)) desc, g.code limit 1;
  delete from public.port_goods pg where pg.port_id = v_lis and pg.good_id = v_gn.id;
  -- a second harbour that trades the first good and does not refuse it
  select p.id into v_else from public.ports p join public.port_goods pg on pg.port_id = p.id and pg.good_id = v_gx.id
   where p.kind = 'HARBOUR' and p.id <> v_lis and not public.culture_refuses(p.culture, v_gx.culture_mask) order by p.code limit 1;
  if v_gx.id is null or v_gy.id is null or v_gn.id is null or v_else is null then
    raise exception 'CG_READ: the world holds no goods or second harbour for the proof';
  end if;
  v_a := public.new_house(c_a, 'Casa Carga 265', 'PRT');
  v_b := public.new_house(c_b, 'Casa Alheia 265', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  select f.id into v_fs from public.fleets f where f.player_id = v_b;
  insert into public.fleets
  select (jsonb_populate_record(null::public.fleets, to_jsonb(f) || jsonb_build_object('id', gen_random_uuid(), 'name', 'Segunda 265', 'version', 1))).*
    from public.fleets f where f.id = v_fa;
  select f.id into v_fb from public.fleets f where f.player_id = v_a and f.name = 'Segunda 265';
  insert into public.ships
  select (jsonb_populate_record(null::public.ships, to_jsonb(s) || jsonb_build_object('id', gen_random_uuid(), 'name', 'Nau 265', 'fleet_id', v_fb))).*
    from public.ships s where s.fleet_id = v_fa;
  if public.fleet_load(v_fa, v_gx.code, 20, 7) <> 20 or public.fleet_load(v_fa, v_gn.code, 3, 11) <> 3
     or public.fleet_load(v_fb, v_gx.code, 10, 4) <> 10 then
    raise exception 'CG_READ: the proof''s holds did not take their cargo';
  end if;
  perform public.storage_put(v_a, v_lis, v_gy.id, 5, 9);
  perform public.storage_put(v_a, v_lis, v_gx.id, 30, 0);          -- a Land haul: cost 0
  insert into public.player_storage (player_id, port_id, good_id, qty, basis) values (v_a, v_lis, v_gn.id, 2, null);   -- not traded here, cost unknown
  perform cmd.assume_identity(c_a);
  select b.bid into v_bx from world.price(v_lis, v_gx.id) b;
  select b.bid into v_by from world.price(v_lis, v_gy.id) b;

  -- CG_READ
  select count(*) into v_ev0 from public.events e where e.player_id = v_a;
  select md5(string_agg(to_jsonb(s)::text, ',' order by s.id)) into v_snap from public.ships s where s.player_id = v_a;
  v_c := world.cargo();
  select e into v_fl from jsonb_array_elements(v_c->'fleets') e where e->>'id' = v_fa::text;
  select e into v_l from jsonb_array_elements(v_fl->'goods') e where e->>'good' = v_gx.code;
  if jsonb_array_length(v_c->'fleets') <> 2 or jsonb_array_length(v_fl->'goods') <> 2
     or v_fl->>'name' <> (select f.name from public.fleets f where f.id = v_fa) or v_fl->>'status' <> 'DOCKED'
     or v_fl->>'state' is distinct from public.fleet_state(v_fa) or (v_fl->>'alongside')::boolean is not true
     or v_fl #>> '{port,code}' <> 'LIS' or (v_fl #>> '{port,id}')::uuid <> v_lis or v_fl->'voyage' <> 'null'::jsonb
     or (v_fl #>> '{hold,cap}')::numeric <> (select sum(public.ship_hold_capacity(s.id)) from public.ships s where s.fleet_id = v_fa)
     or (v_fl #>> '{hold,cargo}')::numeric <> (select sum(public.ship_cargo_tuns(s.id)) from public.ships s where s.fleet_id = v_fa)
     or (v_fl #>> '{hold,stores}')::numeric <> (select sum(public.stores_in_hold(s.water_t + s.food_t)) from public.ships s where s.fleet_id = v_fa)
     or (v_fl #>> '{hold,free}')::numeric <> public.fleet_free_hold(v_fa)
     or (v_fl->>'ships')::int <> 1
     or (v_l->>'good_id')::uuid <> v_gx.id or v_l->>'name' <> v_gx.name
     or (v_l->>'qty')::numeric <> public.fleet_cargo_qty(v_fa, v_gx.code) or (v_l->>'qty')::numeric <> 20
     or (v_l->>'paid')::numeric <> 7 or (v_l->>'cost')::numeric <> 140 or (v_l->>'tuns')::numeric <> round(20 * v_gx.bulk, 2) then
    raise exception 'CG_READ: her hold does not read as its authorities say: %', v_fl;
  end if;
  select e into v_st from jsonb_array_elements(v_c->'storage') e where e->>'port' = 'LIS';
  select e into v_l from jsonb_array_elements(v_st->'goods') e where e->>'good' = v_gy.code;
  if jsonb_array_length(v_c->'storage') <> 1 or jsonb_array_length(v_st->'goods') <> 3 or (v_st->>'port_id')::uuid <> v_lis
     or (v_st->>'cap')::numeric <> public.storage_cap(v_lis) or (v_st->>'used')::numeric <> public.storage_used(v_a, v_lis)
     or (v_l->>'qty')::numeric <> 5 or (v_l->>'paid')::numeric <> 9 or (v_l->>'cost')::numeric <> 45
     or (v_st->>'cost')::numeric <> 45 then
    raise exception 'CG_READ: her Storage does not read as its authorities say: %', v_st;
  end if;
  if (select count(*) from public.events e where e.player_id = v_a) <> v_ev0
     or (select md5(string_agg(to_jsonb(s)::text, ',' order by s.id)) from public.ships s where s.player_id = v_a) <> v_snap
     or (select p.provolatile from pg_proc p where p.oid = 'world.cargo()'::regprocedure) <> 's' then
    raise exception 'CG_READ: the read wrote something, or is not STABLE';
  end if;
  raise notice 'PASS: CG_READ — two fleets and Lisbon''s Storage: hold cap % free %, 20 aboard at 7 (cost 140), Storage % of % used, 3 lines; nothing written',
    v_fl #>> '{hold,cap}', v_fl #>> '{hold,free}', v_st->>'used', v_st->>'cap';

  -- CG_VALUE
  select e into v_l from jsonb_array_elements(v_fl->'goods') e where e->>'good' = v_gx.code;
  if (v_l->>'bid')::numeric is distinct from v_bx or (v_l->>'value')::numeric <> round(20 * v_bx) or v_l->>'value_by' <> 'bid' then
    raise exception 'CG_VALUE: a hold''s line is not valued at Lisbon''s bid %: %', v_bx, v_l;
  end if;
  select e into v_l from jsonb_array_elements(v_fl->'goods') e where e->>'good' = v_gn.code;
  if v_l->'bid' <> 'null'::jsonb or (v_l->>'value')::numeric <> 33 or v_l->>'value_by' <> 'paid' then
    raise exception 'CG_VALUE: a good Lisbon does not trade is not valued at what it cost (3 x 11): %', v_l;
  end if;
  select e into v_l from jsonb_array_elements(v_st->'goods') e where e->>'good' = v_gy.code;
  if (v_l->>'bid')::numeric is distinct from v_by or (v_l->>'value')::numeric <> round(5 * v_by) or v_l->>'value_by' <> 'bid' then
    raise exception 'CG_VALUE: a stored line is not valued at Lisbon''s bid %: %', v_by, v_l;
  end if;
  select e into v_l from jsonb_array_elements(v_st->'goods') e where e->>'good' = v_gx.code;
  if (v_l->>'paid')::numeric <> 0 or (v_l->>'cost')::numeric <> 0 or (v_l->>'value')::numeric <> round(30 * v_bx) then
    raise exception 'CG_VALUE: a Land line (cost 0) is not valued at the bid: %', v_l;
  end if;
  select e into v_l from jsonb_array_elements(v_st->'goods') e where e->>'good' = v_gn.code;
  if v_l->'bid' <> 'null'::jsonb or v_l->'paid' <> 'null'::jsonb or v_l->'cost' <> 'null'::jsonb
     or (v_l->>'value')::numeric <> 0 or v_l->>'value_by' <> 'none' then
    raise exception 'CG_VALUE: a line with no bid and no known cost is not valued at 0: %', v_l;
  end if;
  raise notice 'PASS: CG_VALUE — bid % x 20 = % aboard and bid % x 5 = % stored, world.price''s bids to the digit; a good Lisbon does not trade at its cost (33); no bid and no cost: 0',
    v_bx, round(20 * v_bx), v_by, round(5 * v_by);

  -- CG_WORTH
  select sum((e->>'value')::bigint) into v_sum from jsonb_array_elements(v_c->'fleets') e;
  -- her hulls' worth: their build prices (0562); from 0568 the one sale price of a hull, public.ship_sale_value (half the build price,
  -- less wear). Asked through execute so this proof reads the same on a chain before 0568.
  if to_regprocedure('public.ship_sale_value(uuid)') is not null then
    execute 'select sum(public.ship_sale_value(s.id)) from public.ships s where s.player_id = $1' into v_ships using v_a;
  else
    select sum(k.build_cost) into v_ships from public.ships s join public.ship_classes k on k.id = s.class_id where s.player_id = v_a;
  end if;
  if (v_c #>> '{worth,coin}')::bigint <> (select pl.ducats from public.players pl where pl.id = v_a)
     or (v_c #>> '{worth,cargo}')::bigint <> v_sum
     or v_sum <> round(20 * v_bx) + 33 + round(10 * v_bx)
     or (v_c #>> '{worth,storage}')::bigint <> round(5 * v_by) + round(30 * v_bx)
     or (v_c #>> '{worth,storage}')::bigint <> (v_st->>'value')::bigint
     or (v_c #>> '{worth,ships}')::numeric <> v_ships
     or (v_c #>> '{worth,ships}')::bigint <> (select sum((e->>'ships_worth')::bigint) from jsonb_array_elements(v_c->'fleets') e)
     or (v_c #>> '{worth,total}')::bigint <> (v_c #>> '{worth,coin}')::bigint + (v_c #>> '{worth,cargo}')::bigint
                                             + (v_c #>> '{worth,storage}')::bigint + (v_c #>> '{worth,ships}')::bigint then
    raise exception 'CG_WORTH: Worth is not coin + cargo + storage + ships: % (holds %)', v_c->'worth', v_sum;
  end if;
  raise notice 'PASS: CG_WORTH — coin % + cargo % + storage % + ships % = %', v_c #>> '{worth,coin}', v_c #>> '{worth,cargo}',
    v_c #>> '{worth,storage}', v_c #>> '{worth,ships}', v_c #>> '{worth,total}';

  -- CG_SEA (a rolled-back block: the second fleet put to sea for the other harbour)
  begin
    update public.fleets f set status = 'SAILING', port_id = null where f.id = v_fb;
    insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
    values (v_fb, v_a, '[]'::jsonb, 100, '{}'::jsonb, now() - interval '1 minute', now() + interval '1 hour', 'SAILING', v_lis, v_else);
    select b.bid into v_be from world.price(v_else, v_gx.id) b;
    select e into v_fl from jsonb_array_elements(world.cargo()->'fleets') e where e->>'id' = v_fb::text;
    select e into v_l from jsonb_array_elements(v_fl->'goods') e where e->>'good' = v_gx.code;
    if v_fl->'port' <> 'null'::jsonb or v_fl->>'status' <> 'SAILING' or v_fl->>'state' is distinct from public.fleet_state(v_fb)
       or (v_fl->>'alongside')::boolean is not false
       or v_fl #>> '{voyage,from,code}' <> 'LIS' or (v_fl #>> '{voyage,to,id}')::uuid <> v_else
       or (v_fl #>> '{voyage,eta}')::timestamptz <> (select v.eta from public.voyages v where v.fleet_id = v_fb and v.status = 'SAILING')
       or v_fl->>'valued_at' <> (select p.code from public.ports p where p.id = v_else)
       or (v_l->>'bid')::numeric is distinct from v_be or (v_l->>'value')::numeric <> round(10 * v_be) then
      raise exception 'CG_SEA: a fleet at sea does not read her voyage, or is not valued where she sails for (bid %): %', v_be, v_fl;
    end if;
    v_code := v_fl #>> '{voyage,to,name}';
    raise exception using errcode = 'ZX265', message = 'BACK';
  exception when sqlstate 'ZX265' then
    null;
  end;
  raise notice 'PASS: CG_SEA — at sea from Lisbon for %: her voyage and arrival read, not alongside, 10 aboard valued at that port''s bid %', v_code, v_be;

  -- CG_MOVE: 8 of the 20 at 7 join the 10 at 4 in the second fleet: 18 at (10 x 4 + 8 x 7) / 18
  v_r := cmd.move_cargo(v_fa, v_fb, v_gx.id, 8);
  select count(*) into v_n from public.events e where e.player_id = v_a and e.kind = 'CARGO_MOVED';
  if (v_r->>'ok')::boolean is not true or (v_r #>> '{result,qty}')::numeric <> 8 or (v_r #>> '{result,asked}')::numeric <> 8
     or (v_r #>> '{result,left}')::numeric <> 12 or (v_r #>> '{result,aboard}')::numeric <> 18 or (v_r #>> '{result,basis}')::numeric <> 7
     or public.fleet_cargo_qty(v_fa, v_gx.code) <> 12 or public.fleet_cargo_qty(v_fb, v_gx.code) <> 18
     or public.fleet_cargo_basis(v_fa, v_gx.code) <> 7
     or round(public.fleet_cargo_basis(v_fb, v_gx.code), 6) <> round(96 / 18.0, 6)
     or (v_r #>> '{result,to_free}')::numeric <> public.fleet_free_hold(v_fb) or (v_r #>> '{result,from_free}')::numeric <> public.fleet_free_hold(v_fa)
     or v_n <> 1
     or (select e.payload->>'qty' from public.events e where e.player_id = v_a and e.kind = 'CARGO_MOVED') <> '8'
     or (select pl.ducats from public.players pl where pl.id = v_a) <> (v_c #>> '{worth,coin}')::bigint
     or exists (select 1 from public.ledger l where l.player_id = v_a and l.created_at >= now() and l.kind not in (select l0.kind from public.ledger l0 where l0.player_id = v_b)) then
    raise exception 'CG_MOVE: a move of 8 did not carry the units and their cost: % (events %)', v_r, v_n;
  end if;
  v_c2 := world.cargo();
  if abs((v_c2 #>> '{worth,cargo}')::bigint - (v_c #>> '{worth,cargo}')::bigint) > 1
     or (v_c2 #>> '{worth,coin}') <> (v_c #>> '{worth,coin}') or (v_c2 #>> '{worth,ships}') <> (v_c #>> '{worth,ships}') then
    raise exception 'CG_MOVE: a move changed her Worth: % -> %', v_c->'worth', v_c2->'worth';
  end if;
  v_r := cmd.move_cargo(v_fa, v_fb, v_gx.id, null);
  if (v_r->>'ok')::boolean is not true or (v_r #>> '{result,qty}')::numeric <> 12
     or public.fleet_cargo_qty(v_fa, v_gx.code) <> 0 or public.fleet_cargo_qty(v_fb, v_gx.code) <> 30
     or round(public.fleet_cargo_basis(v_fb, v_gx.code), 6) <> round(180 / 30.0, 6)
     or exists (select 1 from public.ships s where s.fleet_id = v_fa and (s.cargo ? v_gx.code or s.cargo_basis ? v_gx.code))
     or public.fleet_cargo_qty(v_fa, v_gn.code) <> 3 then
    raise exception 'CG_MOVE: all of it did not move, or another good moved: %', v_r;
  end if;
  raise notice 'PASS: CG_MOVE — 8 of 20 at 7 joined 10 at 4: 18 at 5.33, 12 left at 7, no coin, one event; then no count moved the 12: 30 at 6 (30 x 6 = 10 x 4 + 20 x 7)';

  -- CG_FITS: the first fleet's hold is filled but for a little, then 30 are asked back
  perform public.fleet_load(v_fa, v_gy.code, 1000000, 1);
  perform public.fleet_unload(v_fa, v_gy.code, 2);
  v_free := public.fleet_free_hold(v_fa);
  v_fit  := floor(v_free / v_gx.bulk);
  if v_fit < 1 or v_fit >= 30 then
    raise exception 'CG_FITS: the proof''s hold has room for % (wanted 1 to 29)', v_fit;
  end if;
  v_r := cmd.move_cargo(v_fb, v_fa, v_gx.id, 30);
  if (v_r->>'ok')::boolean is not true or (v_r #>> '{result,qty}')::numeric <> v_fit or (v_r #>> '{result,asked}')::numeric <> 30
     or public.fleet_cargo_qty(v_fa, v_gx.code) <> v_fit or public.fleet_cargo_qty(v_fb, v_gx.code) <> 30 - v_fit then
    raise exception 'CG_FITS: a hold with room for % did not take exactly that: %', v_fit, v_r;
  end if;
  perform public.fleet_load(v_fa, v_gy.code, 1000000, 1);   -- and what little is left is filled
  select count(*) into v_n from public.events e where e.player_id = v_a and e.kind = 'CARGO_MOVED';
  v_r := cmd.move_cargo(v_fb, v_fa, v_gx.id, 5);
  if public.fleet_free_hold(v_fa) >= v_gx.bulk then
    raise exception 'CG_FITS: the proof''s hold is not full (free %, a unit takes %)', public.fleet_free_hold(v_fa), v_gx.bulk;
  end if;
  if (v_r->>'ok')::boolean is not false or v_r->>'error_code' <> 'E_HOLD_FULL' or v_r #>> '{figures,unit}' <> 't'
     or public.fleet_cargo_qty(v_fa, v_gx.code) <> v_fit or public.fleet_cargo_qty(v_fb, v_gx.code) <> 30 - v_fit
     or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'CARGO_MOVED') <> v_n
     or exists (select 1 from public.ships s where s.player_id = v_a
                 and public.ship_cargo_tuns(s.id) + public.stores_in_hold(s.water_t + s.food_t) > public.ship_hold_capacity(s.id)) then
    raise exception 'CG_FITS: a full hold was not refused E_HOLD_FULL, something moved, or a hull is over its cap: %', v_r;
  end if;
  raise notice 'PASS: CG_FITS — room for %: 30 asked, % moved and % stayed; full: E_HOLD_FULL ("%"), nothing moved, no hull over its cap',
    v_fit, v_fit, 30 - v_fit, v_r->>'error_message';

  -- CG_REFUSE
  select md5(string_agg(to_jsonb(s)::text, ',' order by s.id)) into v_snap from public.ships s where s.player_id = v_a;
  v_r := cmd.move_cargo(v_fb, v_fb, v_gx.id, 1);
  if v_r->>'error_code' is distinct from 'E_SAME_FLEET' then raise exception 'CG_REFUSE: a fleet to herself: %', v_r; end if;
  v_r := cmd.move_cargo(v_fb, v_fa, v_gn.id, 1);
  if v_r->>'error_code' is distinct from 'E_NO_CARGO' then raise exception 'CG_REFUSE: a good she does not carry: %', v_r; end if;
  v_r := cmd.move_cargo(v_fb, v_fa, v_gx.id, 0);
  if v_r->>'error_code' is distinct from 'E_NO_QTY' then raise exception 'CG_REFUSE: no units: %', v_r; end if;
  v_r := cmd.move_cargo(v_fb, v_fa, gen_random_uuid(), 1);
  if v_r->>'error_code' is distinct from 'E_NO_SUCH_GOOD' then raise exception 'CG_REFUSE: an unknown good: %', v_r; end if;
  begin
    update public.fleets f set status = 'SAILING', port_id = null where f.id = v_fb;   -- no voyage row: nothing for the door's settle to land
    v_r := cmd.move_cargo(v_fb, v_fa, v_gx.id, 1);
    if v_r->>'error_code' is distinct from 'E_NOT_DOCKED' or v_r->>'error_message' not like 'Segunda 265 is not in port%' then
      raise exception 'CG_REFUSE: the giver at sea: %', v_r;
    end if;
    v_r := cmd.move_cargo(v_fa, v_fb, v_gn.id, 1);
    if v_r->>'error_code' is distinct from 'E_NOT_DOCKED' or v_r->>'error_message' not like 'Segunda 265 is not in port%' then
      raise exception 'CG_REFUSE: the taker at sea: %', v_r;
    end if;
    update public.fleets f set status = 'DOCKED', port_id = v_else where f.id = v_fb;
    v_r := cmd.move_cargo(v_fb, v_fa, v_gx.id, 1);
    if v_r->>'error_code' is distinct from 'E_NOT_SAME_PORT' or v_r->>'error_message' not like '%Lisbon%' then
      raise exception 'CG_REFUSE: two ports: %', v_r;
    end if;
    v_code := v_r->>'error_message';
    if (select md5(string_agg(to_jsonb(s)::text, ',' order by s.id)) from public.ships s where s.player_id = v_a) <> v_snap then
      raise exception 'CG_REFUSE: a refusal moved cargo';
    end if;
    raise exception using errcode = 'ZX265', message = 'BACK';
  exception when sqlstate 'ZX265' then
    null;
  end;
  if (select md5(string_agg(to_jsonb(s)::text, ',' order by s.id)) from public.ships s where s.player_id = v_a) <> v_snap then
    raise exception 'CG_REFUSE: a refusal moved cargo';
  end if;
  raise notice 'PASS: CG_REFUSE — herself E_SAME_FLEET, not carried E_NO_CARGO, zero E_NO_QTY, unknown good E_NO_SUCH_GOOD, either at sea E_NOT_DOCKED, two ports E_NOT_SAME_PORT ("%"); no hull''s cargo moved', v_code;

  -- CG_DOORS
  v_r := cmd.move_cargo(v_fb, v_fs, v_gx.id, 1);
  if v_r->>'error_code' is distinct from 'E_NO_SUCH_FLEET' then raise exception 'CG_DOORS: cargo into another company''s fleet: %', v_r; end if;
  perform cmd.assume_identity(c_b);
  v_r := cmd.move_cargo(v_fb, v_fs, v_gx.id, 1);
  if v_r->>'error_code' is distinct from 'E_NO_SUCH_FLEET' then raise exception 'CG_DOORS: cargo out of another company''s fleet: %', v_r; end if;
  v_r := cmd.move_cargo(v_fb, v_fa, v_gx.id, 1);
  if v_r->>'error_code' is distinct from 'E_NO_SUCH_FLEET'
     or (select md5(string_agg(to_jsonb(s)::text, ',' order by s.id)) from public.ships s where s.player_id = v_a) <> v_snap then
    raise exception 'CG_DOORS: a stranger moved cargo between another company''s fleets: %', v_r;
  end if;
  v_c := world.cargo();
  if jsonb_array_length(v_c->'fleets') <> 1 or v_c #>> '{fleets,0,id}' <> v_fs::text or jsonb_array_length(v_c->'storage') <> 0
     or (v_c #>> '{worth,cargo}')::bigint <> 0 or (v_c #>> '{worth,storage}')::bigint <> 0
     or (v_c #>> '{worth,coin}')::bigint <> (select pl.ducats from public.players pl where pl.id = v_b) then
    raise exception 'CG_DOORS: a company''s read holds another''s: %', v_c;
  end if;
  select count(*) into v_n from (values ('anon'), ('authenticated'), ('service_role')) r(role)
   where has_function_privilege(r.role, 'public.cargo_move_for(uuid,uuid,uuid,uuid,numeric)', 'execute');
  if v_n <> 0 or has_function_privilege('anon', 'cmd.move_cargo(uuid,uuid,uuid,numeric)', 'execute')
     or not has_function_privilege('authenticated', 'cmd.move_cargo(uuid,uuid,uuid,numeric)', 'execute')
     or has_function_privilege('anon', 'world.cargo()', 'execute')
     or not has_function_privilege('authenticated', 'world.cargo()', 'execute') then
    raise exception 'CG_DOORS: the read and the door are not authenticated alone, or the body is not server only';
  end if;
  raise notice 'PASS: CG_DOORS — into, out of and between another company''s fleets E_NO_SUCH_FLEET, nothing moved; her read holds her one fleet and no Storage; the read and the door authenticated alone, the body server only';
end
$p$;
