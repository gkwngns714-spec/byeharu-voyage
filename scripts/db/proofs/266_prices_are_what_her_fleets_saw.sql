-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 266 - PRICES ARE WHAT HER FLEETS SAW  (migration 0563; owner row 406, the convenience plan's Leg 3 "Prices"; his decision 2:
--             "known prices = SEEN PRICES: live for cities in her fleets' light and round her HQ; elsewhere the last price a fleet of
--             hers saw, with its age")
--
--   Before 0563 nothing kept what a company had seen: a price was served for every harbour or for none. This proof plays the lit
--   world through the real arms: a departure (voyage.depart) and an arrival (voyage.settle) each note the harbour she calls at; the
--   read serves a harbour in her light at the market's price now and a harbour she has left at the price she saw, with its age; her HQ
--   keeps its circle live; with the fog dark every harbour is live; the pin; and the dark world, which is the world before.
--
-- @pass GP_DARK     dark: a departure and an arrival note nothing, the two reads are {"on": false}, the pin door refuses E_NOT_IN_USE
-- @pass GP_DEPART   lit: her departure through voyage.depart notes the harbour she leaves at world.price's own figures at the departure's instant: its sold goods with an ask, her cargo's good with a bid and no ask, and at most seen_price_cities harbours, all within her sight
-- @pass GP_ARRIVE   lit: her arrival through voyage.settle notes the harbour she made at the arrival's instant, and the row of a harbour noted at both calls is overwritten in place (one row a company a harbour a good)
-- @pass GP_READ     the read: where she lies is live at the market's price, the harbour she left (out of her light, its market moved since) is served at the price she SAW with its age; the time away is the stored miles over her speed in real seconds; the profit is her units at the listed price less what she paid; near is soonest first
-- @pass GP_HQ       her HQ's circle is light: a harbour within chart_hq_nm of her HQ city is live though her fleet is far away, and with the fog dark every priced harbour is live
-- @pass GP_PIN      a pinned good is listed, said by the read and noted at her next call at a harbour that does not sell it; the cap refuses the pin over it; an unpinned good is no longer noted
-- @pass GP_DOORS    the three doors are authenticated alone and registered; the four cores and both tables are no client's; the reads are STABLE
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0563-4000-8000-0000000002a1';
  v_day   timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_to    uuid;
  v_far   uuid;
  v_good  uuid;
  v_code  text;
  v_pin   uuid;
  v_a     uuid;
  v_fa    uuid;
  v_vy    uuid;
  v_dep   timestamptz;
  v_eta   timestamptz;
  v_st    text;
  v_p     record;
  v_s     record;
  v_r     jsonb;
  v_row   jsonb;
  v_nm    numeric;
  v_speed numeric;
  v_n     int;
  v_ports int;
begin
  update public.world_config set value = 'false'::jsonb where key in ('economy_closed', 'city_treasury_enabled');
  -- THE SEA IS CALMED (hazard_p_max 0, as proofs 200, 201, 210, 254): a hazard's delay day moves her ETA, and the scene settles her once at it
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
  v_a := public.new_house(c_a, 'Casa dos Precos 266', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  update public.world_config set value = 'true'::jsonb where key = 'chart_fog_enabled';
  delete from public.company_hqs h where h.player_id = v_a;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null, busy_until = null, ready_at = null where id = v_fa;
  -- her cargo: a good Lisbon pays for and does not sell; her pin: another
  select g.id, g.code into v_good, v_code from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
   where g.bulk > 0 and not public.port_offers(v_lis, g.id) and (public.price_shown(v_lis, g.id)).bid > 0 order by g.bulk, g.code limit 1;
  select g.id into v_pin from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
   where not public.port_offers(v_lis, g.id) and g.id <> v_good and (public.price_shown(v_lis, g.id)).bid > 0 order by g.code limit 1;
  -- the harbour she sails to: the nearest with a stored course at least 150 miles off; and one far out of every light of Lisbon
  select r.port_id into v_to from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where r.nm >= 150 and public.sea_course(v_lis, r.port_id) is not null order by r.nm, r.code limit 1;
  select r.port_id, r.nm into v_far, v_nm from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where r.nm >= 1500 and (public.price_shown(r.port_id, v_good)).bid > 0 order by r.nm, r.code limit 1;
  if v_good is null or v_pin is null or v_to is null or v_far is null then
    raise exception 'the world lacks a good Lisbon pays for without selling, a harbour with a stored course, or one 1,500 nm off';
  end if;
  update public.ships set water_t = 500, food_t = 500, cargo = jsonb_build_object(v_code, 10), cargo_basis = jsonb_build_object(v_code, 5) where fleet_id = v_fa;
  perform cmd.assume_identity(c_a);

  -- GP_DARK
  update public.world_config set value = 'false'::jsonb where key = 'seen_prices_enabled';
  v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
  select v.eta into v_eta from public.voyages v where v.id = v_vy;
  perform voyage.settle(v_fa, v_eta + interval '1 second');
  select v.status into v_st from public.voyages v where v.id = v_vy;
  if v_st is distinct from 'ARRIVED' then
    raise exception 'GP_DARK: the probe voyage did not arrive (%): the scene cannot be played', v_st;
  end if;
  if exists (select 1 from public.seen_prices s where s.player_id = v_a)
     or world.good_prices(v_good, null, 'profit') is distinct from '{"on": false}'::jsonb or world.pins() is distinct from '{"on": false}'::jsonb
     or cmd.pin_good(v_pin, true)->>'error_code' is distinct from 'E_NOT_IN_USE' or exists (select 1 from public.company_pins k where k.player_id = v_a) then
    raise exception 'GP_DARK: dark, a call noted a price, a read is not {"on": false}, or the pin door did not refuse';
  end if;
  raise notice 'PASS: GP_DARK — a departure and an arrival noted nothing; both reads {"on": false}; cmd.pin_good E_NOT_IN_USE';

  -- GP_DEPART
  update public.world_config set value = 'true'::jsonb where key = 'seen_prices_enabled';
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null, busy_until = null, ready_at = null where id = v_fa;
  select pr.ask, pr.bid into v_p from world.price(v_lis, v_good) pr;
  v_dep := v_day + interval '2 hours';
  v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_dep);
  select count(*), count(distinct s.port_id) into v_n, v_ports from public.seen_prices s where s.player_id = v_a;
  select s.ask, s.bid, s.seen_at into v_s from public.seen_prices s where s.player_id = v_a and s.port_id = v_lis and s.good_id = v_good;
  if v_s.bid is distinct from v_p.bid or v_s.ask is not null or v_s.seen_at is distinct from v_dep
     or v_ports not between 1 and public.wc_int('seen_price_cities')
     or exists (select 1 from public.port_offered_goods(v_lis) o cross join lateral world.price(v_lis, o.good_id) pr
                 where not exists (select 1 from public.seen_prices s where s.player_id = v_a and s.port_id = v_lis and s.good_id = o.good_id
                                                                         and s.ask = pr.ask and s.bid = pr.bid))
     or exists (select 1 from public.seen_prices s join public.ports p on p.id = s.port_id
                 cross join (select o.lat, o.lon from public.ports o where o.id = v_lis) o
                 where s.player_id = v_a and (p.kind <> 'HARBOUR' or s.seen_at <> v_dep
                        or voyage.gc_distance_nm(o.lat::float8, o.lon::float8, p.lat::float8, p.lon::float8) > public.chart_sight_nm(v_a))) then
    raise exception 'GP_DEPART: her departure did not note Lisbon at the market''s own figures and only harbours in her sight: % rows at % harbours, her cargo''s row % against bid %', v_n, v_ports, to_jsonb(v_s), v_p.bid;
  end if;
  raise notice 'PASS: GP_DEPART — % row(s) at % harbour(s) noted at the departure''s instant; Lisbon''s sold goods at world.price''s ask and bid, her cargo''s good at its bid % with no ask', v_n, v_ports, v_s.bid;

  -- GP_ARRIVE
  select v.eta into v_eta from public.voyages v where v.id = v_vy;
  perform voyage.settle(v_fa, v_eta + interval '1 second');
  select v.status into v_st from public.voyages v where v.id = v_vy;
  if v_st is distinct from 'ARRIVED' then
    raise exception 'GP_ARRIVE: the probe voyage did not arrive (%)', v_st;
  end if;
  if not exists (select 1 from public.seen_prices s where s.player_id = v_a and s.port_id = v_to and s.seen_at = v_eta)
     or exists (select 1 from public.port_offered_goods(v_to) o
                 where not exists (select 1 from public.seen_prices s where s.player_id = v_a and s.port_id = v_to and s.good_id = o.good_id and s.ask is not null and s.seen_at = v_eta))
     or (select count(*) from public.seen_prices s where s.player_id = v_a)
          <> (select count(*) from (select distinct s.port_id, s.good_id from public.seen_prices s where s.player_id = v_a) q)
     or exists (select 1 from public.seen_prices s where s.player_id = v_a and s.seen_at not in (v_dep, v_eta)) then
    raise exception 'GP_ARRIVE: her arrival did not note the harbour she made at its instant, or a pair holds two rows';
  end if;
  raise notice 'PASS: GP_ARRIVE — the harbour she made is noted at her arrival''s instant with every good it sells; % row(s), one a harbour a good', (select count(*) from public.seen_prices s where s.player_id = v_a);

  -- GP_READ: she lies far away; Lisbon's market has moved since she left
  select s.ask, s.bid, s.seen_at into v_s from public.seen_prices s where s.player_id = v_a and s.port_id = v_lis and s.good_id = v_good;
  update public.seen_prices s set seen_at = now() - interval '3 hours' where s.player_id = v_a and s.port_id = v_lis and s.good_id = v_good;
  update public.fleets set status = 'DOCKED', port_id = v_far, lat = null, lon = null, busy_until = null, ready_at = null where id = v_fa;
  update public.port_goods set stock = stock * 3 + 50 where port_id = v_lis and good_id = v_good;
  v_speed := voyage.fleet_speed(v_fa);
  v_r := world.good_prices(v_good, null, 'near');
  select e.r into v_row from jsonb_array_elements(v_r->'rows') e(r) where e.r->>'port' = 'LIS';
  select pr.ask, pr.bid into v_p from world.price(v_far, v_good) pr;
  if (select pr.bid from world.price(v_lis, v_good) pr) is not distinct from v_s.bid then
    raise exception 'GP_READ: the scene did not move Lisbon''s market';
  end if;
  if v_row is null or (v_row->>'live')::boolean or (v_row->>'sell')::numeric is distinct from v_s.bid or v_row->>'buy' is not null
     or (v_row->>'age_s')::numeric not between 10799 and 10860
     or (v_row->>'nm')::numeric is distinct from round(v_nm)
     or abs((v_row->>'seconds')::numeric - round(v_nm / v_speed * 3600 / public.wc_num('time_compression'))) > 1
     or (v_row->>'units')::numeric <> 10 or (v_row->>'paid')::numeric <> 5 or (v_row->>'profit')::numeric is distinct from round(10 * (v_s.bid - 5))
     or (v_row->>'fleet')::uuid is distinct from v_fa
     or v_r #>> '{rows,0,port_id}' is distinct from v_far::text or (v_r #>> '{rows,0,live}')::boolean is not true
     or (v_r #>> '{rows,0,sell}')::numeric is distinct from v_p.bid or (v_r #>> '{rows,0,seconds}')::numeric <> 0
     or exists (select 1 from (select (e.r->>'seconds')::numeric as s, lag((e.r->>'seconds')::numeric) over (order by e.i) as prev
                                 from jsonb_array_elements(v_r->'rows') with ordinality e(r, i)) q where q.s < q.prev) then
    raise exception 'GP_READ: the harbour she left is not served at the price she saw with its age, miles and time, or where she lies is not live and first: Lisbon %, first %', v_row, v_r #> '{rows,0}';
  end if;
  raise notice 'PASS: GP_READ — where she lies live at % and first; Lisbon served at the seen % (the market now %), 3 hours old, % nm = % s at % kn; profit % on 10 units paid 5',
    v_p.bid, v_s.bid, (select pr.bid from world.price(v_lis, v_good) pr), v_row->>'nm', v_row->>'seconds', v_speed, v_row->>'profit';

  -- GP_HQ
  insert into public.company_hqs (player_id, slot, port_id) values (v_a, 1, v_lis);
  v_r := world.good_prices(v_good, null, 'near');
  select e.r into v_row from jsonb_array_elements(v_r->'rows') e(r) where e.r->>'port' = 'LIS';
  if v_row is null or (v_row->>'live')::boolean is not true or (v_row->>'sell')::numeric is distinct from (select pr.bid from world.price(v_lis, v_good) pr)
     or exists (select 1 from jsonb_array_elements(v_r->'rows') e(r) join public.ports p on p.id = (e.r->>'port_id')::uuid
                 cross join (select o.lat, o.lon from public.ports o where o.id = v_lis) o
                 cross join (select o.lat, o.lon from public.ports o where o.id = v_far) f
                 where (e.r->>'live')::boolean
                   and voyage.gc_distance_nm(o.lat::float8, o.lon::float8, p.lat::float8, p.lon::float8) > public.wc_num('chart_hq_nm')
                   and voyage.gc_distance_nm(f.lat::float8, f.lon::float8, p.lat::float8, p.lon::float8) > public.chart_sight_nm(v_a)) then
    raise exception 'GP_HQ: her HQ city is not live at the market''s price, or a harbour out of both lights is live: %', v_row;
  end if;
  v_n := (select count(*) from jsonb_array_elements(v_r->'rows') e(r) where (e.r->>'live')::boolean);
  update public.world_config set value = 'false'::jsonb where key = 'chart_fog_enabled';
  v_r := world.good_prices(v_good, null, 'profit');
  if (v_r->>'fog')::boolean or exists (select 1 from jsonb_array_elements(v_r->'rows') e(r) where (e.r->>'live')::boolean is not true)
     or jsonb_array_length(v_r->'rows') <> (select count(*) from public.ports p where p.kind = 'HARBOUR' and (public.price_shown(p.id, v_good)).bid is not null) then
    raise exception 'GP_HQ: with the fog dark not every priced harbour is live';
  end if;
  update public.world_config set value = 'true'::jsonb where key = 'chart_fog_enabled';
  raise notice 'PASS: GP_HQ — with her HQ at Lisbon % harbour(s) live though her fleet lies % nm away; the fog dark, all % priced harbours live', v_n, round(v_nm), jsonb_array_length(v_r->'rows');

  -- GP_PIN
  v_r := cmd.pin_good(v_pin, true);
  if (v_r->>'ok')::boolean is not true or (v_r->>'pins')::int <> 1 then
    raise exception 'GP_PIN: the pin was not kept: %', v_r;
  end if;
  v_r := world.pins();
  if v_r #>> '{goods,0,good_id}' is distinct from v_pin::text or jsonb_array_length(v_r->'goods') <> 1
     or (world.good_prices(v_pin, null, 'price')->>'pinned')::boolean is not true or world.good_prices(v_pin, null, 'price')->>'sorted_by' <> 'buy' then
    raise exception 'GP_PIN: the pin is not listed or not said by the read: %', v_r;
  end if;
  perform public.seen_prices_mark(v_a, v_lis, now());
  if not exists (select 1 from public.seen_prices s where s.player_id = v_a and s.port_id = v_lis and s.good_id = v_pin and s.ask is null and s.bid > 0) then
    raise exception 'GP_PIN: her call did not note the pinned good at a harbour that does not sell it';
  end if;
  update public.world_config set value = to_jsonb(1) where key = 'pin_cap';
  v_r := cmd.pin_good(v_good, true);
  if v_r->>'error_code' is distinct from 'E_PIN_FULL' or (v_r #>> '{figures,cap}')::int <> 1 then
    raise exception 'GP_PIN: the cap did not refuse: %', v_r;
  end if;
  v_r := cmd.pin_good(v_pin, false);
  delete from public.seen_prices s where s.player_id = v_a and s.good_id = v_pin;
  perform public.seen_prices_mark(v_a, v_lis, now());
  if (v_r->>'pins')::int <> 0 or exists (select 1 from public.seen_prices s where s.player_id = v_a and s.good_id = v_pin and s.port_id = v_lis) then
    raise exception 'GP_PIN: an unpinned good is still held or still noted';
  end if;
  raise notice 'PASS: GP_PIN — listed, said by the read, noted at Lisbon (which does not sell it) with a bid and no ask; E_PIN_FULL at the cap; unpinned, no longer noted';

  -- GP_DOORS
  if has_function_privilege('anon', 'world.good_prices(uuid,uuid,text)', 'execute') or not has_function_privilege('authenticated', 'world.good_prices(uuid,uuid,text)', 'execute')
     or has_function_privilege('anon', 'world.pins()', 'execute') or not has_function_privilege('authenticated', 'world.pins()', 'execute')
     or has_function_privilege('anon', 'cmd.pin_good(uuid,boolean)', 'execute') or not has_function_privilege('authenticated', 'cmd.pin_good(uuid,boolean)', 'execute')
     or exists (select 1 from (values ('public.seen_prices_on()'), ('public.price_shown(uuid,uuid)'), ('public.price_light(uuid)'), ('public.seen_prices_mark(uuid,uuid,timestamp with time zone)')) f(fn)
                 where has_function_privilege('authenticated', f.fn::regprocedure, 'execute') or has_function_privilege('anon', f.fn::regprocedure, 'execute')
                    or has_function_privilege('service_role', f.fn::regprocedure, 'execute'))
     or has_table_privilege('authenticated', 'public.seen_prices', 'select,insert,update,delete') or has_table_privilege('anon', 'public.seen_prices', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.company_pins', 'select,insert,update,delete') or has_table_privilege('anon', 'public.company_pins', 'select,insert,update,delete')
     or (select count(*) from public.client_rpc_entry_points() e
          where (e.schema_name, e.function_name) in (('world', 'good_prices'), ('world', 'pins'), ('cmd', 'pin_good')) and e.fn is not null) <> 3
     or (select count(*) from pg_proc p where p.oid in ('world.good_prices(uuid,uuid,text)'::regprocedure, 'world.pins()'::regprocedure) and p.provolatile = 's') <> 2 then
    raise exception 'GP_DOORS: a door is not authenticated alone and registered, a read is not STABLE, or a core or a table is a client''s';
  end if;
  raise notice 'PASS: GP_DOORS — world.good_prices, world.pins and cmd.pin_good authenticated alone and registered, the reads STABLE; four cores and two tables no client''s';
end
$p$;
