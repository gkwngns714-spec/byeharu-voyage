-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 284 - A COMPANY OPENS THE NEXT SQUARE  (migration 0591; owner 2026-12-21, remaster plan R3)
--
--   ON A NOISY WORLD: ten companies of people at Lisbon, the squares lit. The odd ones open the Canaries' square, three of them a
--   second and a third square outward; the even ones open nothing. Each reads her own chart and nobody else's; the world's squares,
--   a merchant and the even companies are as they were. Its own companies; rolled back by proof.mjs.
--
-- @pass SQ_PORT_OPEN      with the seas AS THEY STAND (no level put out): every square her chart marks for sale is of use to a new company.
--                         One with harbours has a harbour the DOOR (public.sea_gate) lets her into once the square is hers, by a level
--                         she has not; an empty one is a step beside such a square (since 0604 only where it is NEEDED: the empty square east of the Canaries,
--                         which led to a square she could already open, is refused like a dead end). A square whose sea no hull sold to her can enter
--                         (Longyearbyen's), an all-land square and a dead end are refused E_SQUARE_NO_PORT before her purse is read;
--                         so are the Red Sea's and Basra's squares (ports, and no ship of hers could sail to one: public.square_reach 0),
--                         with a full purse, and they are not marked for sale; every square of ports that is marked has a way in
-- @pass SQ_SAILS_REAL     THE REAL DOORS, the seas as they stand: before she pays, SAIL to Tenerife is refused; she pays for the Canaries'
--                         square and sails Lisbon - Tenerife - Las Palmas by cmd.issue, sells and buys at Las Palmas, and sails home;
--                         a company that did not pay is still refused; another harbour of the same sea, in a square she did not pay
--                         for, still refuses her by her level; a Repeat job (cmd.set_fleet_job, public.tick_fleet_jobs) Lisbon to
--                         Tenerife buys, sails and sells. Lisbon to Las Palmas direct crosses a square still shut to her: the door
--                         says "A map square on the way to Las Palmas". FLORES (a harbour public.harbour_nearest skips): another
--                         company pays for its square, the job's judge prices the round trip, she sails there and home by
--                         cmd.issue and a Repeat job Lisbon to Flores sails. A LEG'S START IS THE SERVER'S: a course whose first
--                         point is Flores' roads while she lies at Lisbon is refused E_OFF_COURSE, and the same water from where
--                         she lies is refused by her level
-- @pass SQ_BOARD_IS_DOOR  THE BOARD SAYS WHAT THE DOOR SAYS (public.sea_leg_squares, the kept squares of every stored course). The
--                         Canaries' square hers: her board (voyage.reach_passage) reaches Las Palmas and Saint-Louis by a harbour between,
--                         not direct (the direct course crosses a square still shut to her: the door refuses it), and each leg of that
--                         passage passes the door. Of every passage the board offers from Lisbon, to her and to a company that opened
--                         nothing, no leg crosses a square the door would refuse, by the door's own walk (public.course_squares). A
--                         Repeat job Lisbon to Las Palmas sails by the harbour between and is not paused. The step east of the Canaries
--                         hers too: Las Palmas is direct on the board and at the door. With the world's squares alone no stored course
--                         between two harbours of open squares crosses a shut one. 600 kept rows are what the walk answers
--                         (public.leg_squares_walked) and a row of stored courses written again re-walks its kept squares
-- @pass SQ_PER_COMPANY    each of the ten reads her own chart: the square she opened is open to her alone; the world's test and the
--                         world's served squares are unmoved; a merchant is never refused; a company that opened nothing reads the
--                         world's squares
-- @pass SQ_LADDER_PAID    the Nth square a company opens costs the Nth figure of world_config square_prices, paid once: her purse, one
--                         ledger row of kind SQUARE, one event and one row a square; past the ladder's end the last figure; with the
--                         city purses lit the same coin is one treasury flow into her home city (moved, none made or lost)
-- @pass SQ_TOUCH          a square is sold only when it shares a side with one open to her: a far square and a corner square are
--                         refused; each opening puts the next square outward on sale, for her alone
-- @pass SQ_REFUSALS       a short purse, an open square, a square opened already, no such square and a caller with no company are
--                         refused by their own words and take nothing; dark, nothing is sold
-- @pass SQ_SAILS          a company that opened the Canaries' square is not refused there by it (the door, a route's tag, a trade's
--                         harbour, an HQ); a company that did not is, as before
-- @pass SQ_DOORS          authenticated executes cmd.open_square, world.my_squares and world.square_offer; anon and service_role do
--                         not (production's default grant planted first); the rule and the two tables are for no client; the writers law zero
-- ═══════════════════════════════════════════════════════════════════════════════
-- One leg by the real door: provision, SAIL (a course proposed as a client proposes it), bring her in. Raises when the door refuses.
create function pg_temp.leg_284(p_fleet uuid, p_dest text, out nm numeric)
language plpgsql
as $f$
declare
  v_r   jsonb;
  v_voy uuid;
begin
  v_r := cmd.issue(p_fleet, 'PROVISION DAYS 10');
  v_r := proof.sail(p_fleet, p_dest);
  if not (v_r ->> 'ok')::boolean then raise exception 'PROOF 284 FAIL: SAIL TO % was refused: % % %', p_dest, v_r ->> 'error_code', v_r ->> 'error_message', v_r -> 'figures'; end if;
  select v.id, round(v.total_nm) into v_voy, nm from public.voyages v where v.fleet_id = p_fleet and v.status = 'SAILING';
  if v_voy is null then raise exception 'PROOF 284 FAIL: no voyage to % was opened', p_dest; end if;
  update public.voyages set departed_at = departed_at - (eta - now()) - interval '1 minute', eta = now() - interval '1 minute' where id = v_voy;
  perform world.fleets();
  if not exists (select 1 from public.fleets f join public.ports p on p.id = f.port_id where f.id = p_fleet and f.status = 'DOCKED' and p.code = p_dest) then
    raise exception 'PROOF 284 FAIL: she did not make %', p_dest;
  end if;
end $f$;

do $p$
declare
  c_n constant int := 10;
  v_ladder jsonb := public.wc('square_prices');
  v_u uuid[] := '{}'; v_p uuid[] := '{}'; v_f uuid[] := '{}';
  v_uid uuid; v_npc uuid; v_r jsonb; v_w jsonb; i int; k int; v_purse bigint; v_sum bigint;
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_ten uuid := (select p.id from public.ports p where p.code = 'TEN' and p.kind = 'HARBOUR');
  v_sq text; v_world text; v_served text; v_t timestamptz; v_ms numeric;
  sq record; v_sold int := 0; v_ports int := 0; v_steps int := 0; v_ok boolean; v_names text := '';
  v_g text; v_g2 text; v_mac text; v_j record; v_txt text; v_plan text; v_lpa uuid := (select p.id from public.ports p where p.code = 'LPA' and p.kind = 'HARBOUR');
  v_flo uuid := (select p.id from public.ports p where p.code = 'FLO' and p.kind = 'HARBOUR'); v_fnc uuid := (select p.id from public.ports p where p.code = 'FNC' and p.kind = 'HARBOUR');
  v_g3 text; v_way jsonb; v_nosale text := '';
  c_chain constant text[] := array['N15W030', 'N00W030', 'N00W015'];   -- south, then east: each touches her map only once the one before is hers (the third was S15W030, an empty square that leads to no port: not sold since a step must lead to one)
begin
  if to_regprocedure('cmd.open_square(text)') is null or to_regclass('public.company_squares') is null then
    raise exception 'PROOF 284: 0591 is not in this world';
  end if;
  update public.world_config set value = 'true'::jsonb where key in ('map_squares_on', 'sea_courses_enabled', 'hq_cities_enabled');
  v_sq := public.harbour_square(v_ten);
  if v_sq <> c_chain[1] or jsonb_array_length(v_ladder) < 3 then
    raise exception 'PROOF 284: Tenerife is not in % or the ladder is shorter than three', c_chain[1];
  end if;
  select md5(string_agg(s.id || ':' || s.open::text || ':' || public.square_shut(s.id)::text, ',' order by s.id)) into v_world from public.map_squares s;
  v_served := md5(public.map_squares_served()::text);

  -- THE NOISE: ten companies; the odd ones open the Canaries; 1, 3 and 5 go on outward (two, three, three squares)
  for i in 1 .. c_n loop
    v_uid := ('00000000-0591-4000-8000-0000000284' || lpad(i::text, 2, '0'))::uuid;
    v_u := v_u || v_uid;
    v_p := v_p || public.new_house(v_uid, 'Casa Prova 284 ' || i, 'PRT');
    v_f := v_f || (select f.id from public.fleets f where f.player_id = v_p[i]);
    update public.players set ducats = 5000000 + i where id = v_p[i];
  end loop;
  v_npc := public.new_house(null, 'Mercador 284', 'PRT', 'LIS', 'Mercante 284', 'barca', 'Mercante 284', 1000, true);

  -- SQ_PORT_OPEN (the seas as they stand: company 10, new, at Lisbon, 5,000,010 coins)
  perform cmd.assume_identity(v_u[10]);
  v_w := world.my_squares();
  for sq in select e ->> 'id' as id, e ->> 'name' as name, (e ->> 'harbours')::int as n, e ->> 'use' as use
              from jsonb_array_elements(v_w -> 'squares') e where (e ->> 'for_sale')::boolean order by (e ->> 'harbours')::int desc, 1 loop
    v_sold := v_sold + 1;
    if world.square_offer(sq.id) -> 'refusal' <> 'null'::jsonb then
      raise exception 'PROOF 284 FAIL: % is marked for sale and the offer refuses it: %', sq.id, world.square_offer(sq.id);
    end if;
    v_names := v_names || format('%s %s [%s] %s reach %s; ', sq.id, sq.name, sq.use,
      coalesce((select string_agg(t.name, ', ' order by t.name) from public.ports t where t.kind = 'HARBOUR' and public.harbour_square(t.id) = sq.id), 'no ports'),
      world.square_offer(sq.id) ->> 'reach');
    if sq.n = 0 then
      v_steps := v_steps + 1;
      -- a step LEADS TO A PORT: no harbour, not all land, and a stored course from a harbour of a square open to her to a harbour of a square
      -- still shut to her crosses it and no other shut square, by the door's own walk (the kept rows only find the candidates)
      if sq.use <> 'step' or sq.name = 'Land'
         or not exists (select 1
                          from (select k.from_port, k.to_port from public.sea_leg_squares k
                                 where k.squares @> array[sq.id]
                                   and not public.square_shut_for(v_p[10], public.harbour_square(k.from_port))
                                   and public.square_shut_for(v_p[10], public.harbour_square(k.to_port))
                                   and (select count(*) from unnest(k.squares) u(s) where public.square_shut_for(v_p[10], u.s)) = 2
                                 order by k.from_port, k.to_port limit 3) c
                         where (select count(*) from unnest(public.course_squares(public.sea_course(c.from_port, c.to_port), c.to_port)) u(s)
                                 where public.square_shut_for(v_p[10], u.s) and u.s in (sq.id, public.harbour_square(c.to_port))) = 2
                           and not exists (select 1 from unnest(public.course_squares(public.sea_course(c.from_port, c.to_port), c.to_port)) u(s)
                                            where public.square_shut_for(v_p[10], u.s) and u.s not in (sq.id, public.harbour_square(c.to_port)))) then
        raise exception 'PROOF 284 FAIL: the empty square % is for sale and no course to a port crosses it alone', sq.id;
      end if;
      continue;
    end if;
    v_ports := v_ports + 1;
    -- THE DOOR ITSELF, the square hers (rolled back): one of its harbours must not be refused by its square or its sea
    v_ok := false;
    begin
      insert into public.company_squares (player_id, square_id, price) values (v_p[10], sq.id, 1);
      v_ok := exists (select 1 from public.ports t where t.kind = 'HARBOUR' and public.harbour_square(t.id) = sq.id and public.sea_gate(v_p[10], v_f[10], t.id, null) is null);
      raise exception using errcode = 'ZX284', message = 'DOOR_ROLLBACK_284';
    exception when sqlstate 'ZX284' then
      null;
    end;
    if sq.use <> 'ports' or not v_ok then
      raise exception 'PROOF 284 FAIL: % is sold to a new company and the door refuses her at every harbour in it', sq.id;
    end if;
    -- and a ship of hers could sail to one of its harbours at once (the offer's own figure, public.square_reach)
    if (world.square_offer(sq.id) ->> 'reach')::int < 1 or public.square_reach(v_p[10], sq.id) < 1 then
      raise exception 'PROOF 284 FAIL: % is marked for sale and no ship of hers could sail to a port in it: %', sq.id, world.square_offer(sq.id);
    end if;
  end loop;
  -- A SQUARE OF PORTS WITH NO WAY IN IS NOT SOLD: the Red Sea's and Basra's squares touch her map and hold harbours her hulls could enter
  for sq in select x.id from unnest(array['N15E030', 'N30E045']) x(id) loop
    if (select u.use from public.squares_use(v_p[10]) u where u.id = sq.id) is distinct from 'ports' or not public.square_touches_open(v_p[10], sq.id)
       or public.square_reach(v_p[10], sq.id) <> 0 then
      raise exception 'PROOF 284: the premise is gone: % is no longer a square of ports beside her map that no course reaches', sq.id;
    end if;
    v_r := cmd.open_square(sq.id);
    if v_r ->> 'error_code' is distinct from 'E_SQUARE_NO_PORT' or world.square_offer(sq.id) #>> '{refusal,code}' is distinct from 'E_SQUARE_NO_PORT'
       or (world.square_offer(sq.id) ->> 'reach')::int <> 0
       or exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where e ->> 'id' = sq.id and e ? 'for_sale') then
      raise exception 'PROOF 284 FAIL: % (ports, no way in) is sold or marked for sale: % / %', sq.id, v_r, world.square_offer(sq.id);
    end if;
    v_nosale := v_nosale || format('%s "%s"; ', sq.id, v_r ->> 'error_message');
  end loop;
  select p.ducats into v_purse from public.players p where p.id = v_p[10];
  -- 0604: no empty square is a needed step for a new company in today's world (proof 298 makes one): none is for sale, and the empty
  -- square east of the Canaries, sold until 0604 for her cheapest price, is refused before her purse like a dead end
  if v_sold < 2 or v_ports < 2 or v_steps <> 0
     or cmd.open_square('N15W015') ->> 'error_code' is distinct from 'E_SQUARE_NO_PORT'
     or exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where e ->> 'id' = 'N15W015' and e ? 'for_sale')
     or public.title_level(v_p[10]) >= (select z.title_min from public.sea_zones z where z.code = public.harbour_zone(v_ten))   -- the premise: the Canaries' sea asks a level she has not
     or not exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where e ->> 'id' = v_sq and (e ->> 'for_sale')::boolean and e ->> 'use' = 'ports')
     or cmd.open_square('N75E015') ->> 'error_code' is distinct from 'E_SQUARE_NO_PORT'     -- Longyearbyen: no hull sold to her enters the Arctic
     or cmd.open_square('N15E000') ->> 'error_code' is distinct from 'E_SQUARE_NO_PORT'     -- all land
     or cmd.open_square('N75W030') ->> 'error_code' is distinct from 'E_SQUARE_NO_PORT'     -- a dead end
     -- N45W045 lies beside Flores' square and was sold as a step: no course to a port crosses it. Not sold, refused before her purse is read.
     or not public.square_touches_open(v_p[10], 'N45W045') or (select u.harbours from public.squares_use(v_p[10]) u where u.id = 'N45W045') <> 0
     or (select u.use from public.squares_use(v_p[10]) u where u.id = 'N45W045') <> 'none'
     or cmd.open_square('N45W045') ->> 'error_code' is distinct from 'E_SQUARE_NO_PORT'
     or exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where e ->> 'id' = 'N45W045' and e ? 'for_sale')
     or exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where e ->> 'id' in ('N75E015', 'N15E000', 'N75W030') and e ? 'for_sale')
     or exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where (e ->> 'for_sale')::boolean and e ->> 'name' = 'Land')
     or (select p.ducats from public.players p where p.id = v_p[10]) <> v_purse or exists (select 1 from public.company_squares c where c.player_id = v_p[10]) then
    raise exception 'PROOF 284 FAIL: the seas as they stand: the Canaries'' square is not for sale, or a square of no use is: sold %, with harbours %, steps %: %', v_sold, v_ports, v_steps, v_names;
  end if;
  raise notice 'PASS: SQ_PORT_OPEN - the seas as they stand: % squares are for sale to a new company at Lisbon, % with harbours and % steps: %the door lets her into a harbour of each square of ports once it is hers and a ship of hers could sail to one at once; Longyearbyen''s square, an all-land square and a dead end are refused E_SQUARE_NO_PORT and take nothing; so are the squares of ports with no way in, her purse full: %',
    v_sold, v_ports, v_steps, v_names, v_nosale;

  -- SQ_SAILS_REAL (the seas as they stand; company 9 pays, company 10 does not; rolled back so that the noise below starts clean)
  v_ok := false;
  begin
    update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
    update public.world_config set value = to_jsonb(600000) where key = 'fleet_jobs_budget_ms';
    update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled');
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id in (v_f[9], v_f[10]);
    update public.ports p set crew_pool = greatest(p.crew_pool, 200) where p.id = v_lis;
    select g.code into v_g from public.goods g
     where public.port_offers(v_lis, g.id) and exists (select 1 from public.port_goods pg where pg.port_id = v_lpa and pg.good_id = g.id)
       and exists (select 1 from public.port_goods pg where pg.port_id = v_ten and pg.good_id = g.id)
       and not public.culture_refuses((select p.culture from public.ports p where p.id = v_lpa), g.culture_mask)
       and not public.culture_refuses((select p.culture from public.ports p where p.id = v_ten), g.culture_mask)
     order by g.code limit 1;
    select g.code into v_g2 from public.goods g where public.port_offers(v_lpa, g.id) order by g.code limit 1;
    select p.code into v_mac from public.ports p
     where p.kind = 'HARBOUR' and public.harbour_zone(p.id) = public.harbour_zone(v_ten) and not public.square_shut(public.harbour_square(p.id)) order by p.code limit 1;
    if v_g is null or v_g2 is null or v_mac is null then
      raise exception 'PROOF 284 FAIL: no good to carry, none sold at Las Palmas, or no harbour of the Canaries'' sea in an open square (% / % / %)', v_g, v_g2, v_mac;
    end if;
    perform cmd.assume_identity(v_u[9]);
    -- before she pays: the door refuses, by the square
    v_r := proof.sail(v_f[9], 'TEN');
    if v_r ->> 'error_code' is distinct from 'E_SEA_CLOSED' or v_r #>> '{figures,square}' is distinct from v_sq then
      raise exception 'PROOF 284 FAIL: before she pays, SAIL TEN is not refused by the square: %', v_r;
    end if;
    v_r := cmd.open_square(v_sq);
    if (v_r ->> 'ok')::boolean is not true then
      raise exception 'PROOF 284 FAIL: she could not open the Canaries'' square: %', v_r - 'squares';
    end if;
    v_r := cmd.issue(v_f[9], format('BUY %s 2', v_g));
    if (v_r ->> 'ok')::boolean is not true then raise exception 'PROOF 284 FAIL: BUY % at Lisbon: %', v_g, v_r; end if;
    -- another harbour of the same sea, in a square she did not pay for: still her level
    v_r := proof.sail(v_f[9], v_mac);
    if v_r ->> 'error_code' is distinct from 'E_SEA_CLOSED' or v_r #>> '{figures,short_title}' is distinct from 'true' then
      raise exception 'PROOF 284 FAIL: SAIL % (the same sea, a square she did not pay for) is not refused by her level: %', v_mac, v_r;
    end if;
    -- Lisbon to Las Palmas direct: the course crosses the empty square east of the Canaries', still shut to her. The door says where.
    v_r := proof.sail(v_f[9], 'LPA');
    if v_r ->> 'error_code' is distinct from 'E_SEA_CLOSED' or v_r #>> '{figures,square}' is distinct from 'N15W015' or v_r #>> '{figures,on_way}' is distinct from 'true'
       or v_r #>> '{figures,zone_name}' is distinct from 'A map square on the way to Las Palmas' then
      raise exception 'PROOF 284 FAIL: SAIL LPA from Lisbon is not refused by the square on the way, in plain words: %', v_r - 'queue';
    end if;
    -- LISBON - TENERIFE - LAS PALMAS by the real door
    v_txt := format('LIS>TEN %s nm', pg_temp.leg_284(v_f[9], 'TEN'));
    v_txt := v_txt || format(', TEN>LPA %s nm', pg_temp.leg_284(v_f[9], 'LPA'));
    v_r := cmd.issue(v_f[9], format('SELL %s 1', v_g));
    if (v_r ->> 'ok')::boolean is not true then raise exception 'PROOF 284 FAIL: SELL % at Las Palmas: %', v_g, v_r; end if;
    v_r := cmd.issue(v_f[9], format('BUY %s 1', v_g2));
    if (v_r ->> 'ok')::boolean is not true then raise exception 'PROOF 284 FAIL: BUY % at Las Palmas: %', v_g2, v_r; end if;
    if not exists (select 1 from public.ledger l where l.player_id = v_p[9] and l.kind = 'SELL' and l.ducats_delta > 0)
       or public.fleet_cargo_qty(v_f[9], v_g2) < 1 then
      raise exception 'PROOF 284 FAIL: the sale or the purchase at Las Palmas left no trace';
    end if;
    -- and home
    v_txt := v_txt || format(', LPA>TEN %s nm', pg_temp.leg_284(v_f[9], 'TEN'));
    v_txt := v_txt || format(', TEN>LIS %s nm', pg_temp.leg_284(v_f[9], 'LIS'));
    -- the company that did not pay is still refused
    perform cmd.assume_identity(v_u[10]);
    v_r := proof.sail(v_f[10], 'TEN');
    if v_r ->> 'error_code' is distinct from 'E_SEA_CLOSED' or v_r #>> '{figures,square}' is distinct from v_sq then
      raise exception 'PROOF 284 FAIL: a company that did not pay is not refused at the door: %', v_r;
    end if;
    -- A REPEAT JOB Lisbon to Tenerife: the tick buys, sails and, come in, sells
    perform cmd.assume_identity(v_u[9]);
    v_r := cmd.set_fleet_job(v_f[9], 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', 'TEN'));
    if (v_r ->> 'ok')::boolean is not true then raise exception 'PROOF 284 FAIL: the Repeat job was not set: %', v_r; end if;
    call public.tick_fleet_jobs(false);
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_f[9];
    if not exists (select 1 from public.voyages v where v.fleet_id = v_f[9] and v.status = 'SAILING') then
      update public.fleet_jobs set next_at = null where fleet_id = v_f[9];
      call public.tick_fleet_jobs(false);
      select * into v_j from public.fleet_jobs j where j.fleet_id = v_f[9];
    end if;
    select string_agg(split_part(o.raw_text, ' ', 1) || ' ' || coalesce(split_part(o.raw_text, ' ', 2), ''), ' / ' order by o.seq) into v_names
      from public.orders o where o.fleet_id = v_f[9] and o.plan_id = v_j.last_plan;
    if not exists (select 1 from public.voyages v where v.fleet_id = v_f[9] and v.status = 'SAILING' and v.dest_port_id = v_ten)
       or v_j.paused_reason is not null or v_names not like '%SAIL%SELL%' then
      raise exception 'PROOF 284 FAIL: the Repeat job to Tenerife did not sail: % / %', v_names, to_jsonb(v_j);
    end if;
    v_plan := v_j.last_plan::text;
    update public.voyages set departed_at = departed_at - (eta - now()) - interval '1 minute', eta = now() - interval '1 minute' where fleet_id = v_f[9] and status = 'SAILING';
    perform world.fleets();
    update public.fleet_jobs set next_at = null where fleet_id = v_f[9];
    call public.tick_fleet_jobs(false);
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_f[9];
    if not exists (select 1 from public.orders o where o.fleet_id = v_f[9] and o.plan_id::text = v_plan and o.raw_text like 'SELL%' and o.status = 'done')
       or v_j.paused_reason is not null
       or not exists (select 1 from public.fleets f where f.id = v_f[9] and (f.port_id = v_ten or f.status = 'SAILING')) then
      raise exception 'PROOF 284 FAIL: the Repeat job did not sell at Tenerife: % / %',
        (select string_agg(o.raw_text || ':' || o.status, ' / ' order by o.seq) from public.orders o where o.fleet_id = v_f[9] and o.plan_id::text = v_plan), to_jsonb(v_j);
    end if;
    v_txt := v_txt || format('; Repeat LIS>TEN: %s', v_names);

    -- FLORES (public.harbour_nearest skips it: the pirates hold it). Company 10 pays for its square and lies at Lisbon.
    perform cmd.assume_identity(v_u[10]);
    v_r := cmd.open_square('N30W045');
    if (v_r ->> 'ok')::boolean is not true or public.harbour_square(v_flo) <> 'N30W045' then
      raise exception 'PROOF 284 FAIL: she could not open Flores'' square: %', v_r - 'squares';
    end if;
    if public.harbour_nearest((public.sea_course(v_flo, v_lis) -> 0 ->> 0)::float8, (public.sea_course(v_flo, v_lis) -> 0 ->> 1)::float8) is not distinct from v_flo then
      raise notice 'PROOF 284: public.harbour_nearest now answers Flores for its own roads (the premise of this step is gone; the step still holds)';
    end if;
    -- the leg home, judged from Lisbon as a job judges it: hers by coin; the round trip is priced, not shut
    if public.leg_title(v_p[10], v_f[10], v_lis, public.sea_course(v_flo, v_lis)) <= public.title_level(v_p[10])
       or public.sea_gate(v_p[10], v_f[10], v_lis, public.sea_course(v_flo, v_lis)) is not null
       or public.job_trip(v_f[10], v_lis, array['FLO', 'LIS'], true) ? 'shut' or (public.job_trip(v_f[10], v_lis, array['FLO', 'LIS'], true) ->> 'legs')::int <> 2 then
      raise exception 'PROOF 284 FAIL: the run Lisbon - Flores - Lisbon is shut to the company that paid for Flores'' square: % / %',
        public.sea_gate(v_p[10], v_f[10], v_lis, public.sea_course(v_flo, v_lis)), public.job_trip(v_f[10], v_lis, array['FLO', 'LIS'], true);
    end if;
    -- A LEG'S START IS THE SERVER'S. The water west of Lisbon through the Azores' sea (a level she has not) to Funchal, whose own sea asks
    -- nothing of her: from where she lies it is refused by her level; the same course with Flores' roads put first is refused E_OFF_COURSE
    -- (the door reads where she lies, never a client's first point); and such a first point judged as a plan's later leg opens no harbour.
    select jsonb_build_array(jsonb_build_array(a.roadstead_lat, a.roadstead_lon), jsonb_build_array(37.0, -24.0), jsonb_build_array(b.roadstead_lat, b.roadstead_lon)) into v_way
      from public.sea_reaches a, public.sea_reaches b where a.port_id = v_lis and b.port_id = v_fnc;
    v_r := cmd.issue(v_f[10], 'PROVISION DAYS 30');
    v_r := cmd.issue(v_f[10], 'SAIL TO FNC', null, v_way);
    if v_r ->> 'error_code' is distinct from 'E_SEA_CLOSED' or v_r #>> '{figures,short_title}' is distinct from 'true' then
      raise exception 'PROOF 284 FAIL: a course from Lisbon through a sea that asks a level she has not is not refused by her level: %', v_r - 'queue';
    end if;
    v_r := cmd.issue(v_f[10], 'SAIL TO FNC', null, (select jsonb_build_array(jsonb_build_array(a.roadstead_lat, a.roadstead_lon)) from public.sea_reaches a where a.port_id = v_flo) || v_way);
    if v_r ->> 'error_code' is distinct from 'E_OFF_COURSE' then
      raise exception 'PROOF 284 FAIL: a course whose first point is Flores'' roads, sent from Lisbon, is not refused E_OFF_COURSE: %', v_r - 'queue';
    end if;
    if public.leg_title(v_p[10], v_f[10], v_fnc, v_way) <> public.title_level(v_p[10])
       or public.leg_title(v_p[10], v_f[10], v_fnc, jsonb_build_array(jsonb_build_array(20, -25)) || v_way) <> public.title_level(v_p[10])
       or exists (select 1 from public.voyages v where v.fleet_id = v_f[10]) then
      raise exception 'PROOF 284 FAIL: a first point that joins no roadstead opened her level, or a refused SAIL left a voyage';
    end if;
    -- she sails there and home by the real door
    v_txt := v_txt || format('; company 10, Flores'' square hers: LIS>FLO %s nm', pg_temp.leg_284(v_f[10], 'FLO'));
    v_txt := v_txt || format(', FLO>LIS %s nm', pg_temp.leg_284(v_f[10], 'LIS'));
    -- and a Repeat job Lisbon to Flores sails
    select g.code into v_g3 from public.goods g
     where public.port_offers(v_lis, g.id) and exists (select 1 from public.port_goods pg where pg.port_id = v_flo and pg.good_id = g.id)
       and not public.culture_refuses((select p.culture from public.ports p where p.id = v_flo), g.culture_mask)
     order by g.code limit 1;
    v_r := cmd.set_fleet_job(v_f[10], 'fixed', jsonb_build_object('good', v_g3, 'buy', 'LIS', 'sell', 'FLO'));
    if v_g3 is null or (v_r ->> 'ok')::boolean is not true then raise exception 'PROOF 284 FAIL: the Repeat job to Flores was not set (%): %', v_g3, v_r; end if;
    update public.fleet_jobs set next_at = null where fleet_id = v_f[10];
    call public.tick_fleet_jobs(false);
    if not exists (select 1 from public.voyages v where v.fleet_id = v_f[10] and v.status = 'SAILING') then
      update public.fleet_jobs set next_at = null where fleet_id = v_f[10];
      call public.tick_fleet_jobs(false);
    end if;
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_f[10];
    if not exists (select 1 from public.voyages v where v.fleet_id = v_f[10] and v.status = 'SAILING' and v.dest_port_id = v_flo) or v_j.paused_reason is not null then
      raise exception 'PROOF 284 FAIL: the Repeat job to Flores did not sail: % / %',
        (select string_agg(o.raw_text || ':' || o.status, ' / ' order by o.seq) from public.orders o where o.fleet_id = v_f[10] and o.plan_id = v_j.last_plan), to_jsonb(v_j);
    end if;
    v_txt := v_txt || format('; Repeat LIS>FLO (%s) sails', v_g3);
    v_ok := true;
    raise exception using errcode = 'ZX284', message = 'SAILS_ROLLBACK_284';
  exception when sqlstate 'ZX284' then
    null;
  end;
  if not v_ok or exists (select 1 from public.company_squares c where c.player_id in (v_p[9], v_p[10])) then
    raise exception 'PROOF 284 FAIL: the real doors were not walked to the end';
  end if;
  raise notice 'PASS: SQ_SAILS_REAL - the seas as they stand, by cmd.issue: refused before she pays; the Canaries'' square hers, she sails % (sold % and bought % at Las Palmas); the company that did not pay is refused; % (the same sea, a square she did not pay for) still refuses her by her level',
    v_txt, v_g, v_g2, v_mac;
  v_names := '';

  -- SQ_BOARD_IS_DOOR (the seas as they stand; company 7 pays for the Canaries' square, company 8 opens nothing; rolled back)
  v_ok := false;
  begin
    update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
    update public.world_config set value = to_jsonb(600000) where key = 'fleet_jobs_budget_ms';
    update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled');
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id in (v_f[7], v_f[8]);
    update public.ports p set crew_pool = greatest(p.crew_pool, 200) where p.id = v_lis;
    perform cmd.assume_identity(v_u[7]);
    v_r := cmd.open_square(v_sq);
    if (v_r ->> 'ok')::boolean is not true then raise exception 'PROOF 284 FAIL: company 7 could not open the Canaries'' square: %', v_r - 'squares'; end if;
    -- her board: Las Palmas and Saint-Louis by a harbour between; the direct course is the door's to refuse; each leg of the passage passes the door
    for v_j in select r.code, r.port_id, r.nm, r.direct_nm, r.stops from voyage.reach_passage(v_p[7], v_f[7], v_lis) r where r.code in ('LPA', 'SAI') loop
      if v_j.nm is null or cardinality(v_j.stops) < 1 or v_j.nm <= v_j.direct_nm
         or public.sea_gate(v_p[7], v_f[7], v_j.port_id, public.sea_course(v_lis, v_j.port_id)) #>> '{figures,on_way}' is distinct from 'true'
         or exists (select 1
                      from unnest(array['LIS'] || v_j.stops || v_j.code) with ordinality s(code, i)
                      join unnest(array['LIS'] || v_j.stops || v_j.code) with ordinality e(code, i) on e.i = s.i + 1
                      join public.ports pa on pa.code = s.code and pa.kind = 'HARBOUR'
                      join public.ports pb on pb.code = e.code and pb.kind = 'HARBOUR'
                     where public.sea_gate(v_p[7], v_f[7], pb.id, public.sea_course(pa.id, pb.id)) is not null) then
        raise exception 'PROOF 284 FAIL: her board does not reach % by a harbour between with every leg open at the door: % (direct at the door: %)',
          v_j.code, to_jsonb(v_j), public.sea_gate(v_p[7], v_f[7], v_j.port_id, public.sea_course(v_lis, v_j.port_id));
      end if;
      v_names := v_names || format('%s by %s (%s nm, direct %s); ', v_j.code, array_to_string(v_j.stops, ', '), v_j.nm, v_j.direct_nm);
    end loop;
    if v_names not like '%LPA by%SAI by%' or exists (select 1 from voyage.reach_passage(v_p[8], v_f[8], v_lis) r where r.code in ('LPA', 'SAI', 'TEN') and r.nm is not null) then
      raise exception 'PROOF 284 FAIL: Las Palmas and Saint-Louis are not both reached by her board, or a company that opened nothing reaches the Canaries: %', v_names;
    end if;
    -- every passage the board offers from Lisbon, to her and to the company that opened nothing: no leg crosses a square the door would refuse
    with leg as materialized (
      select distinct pl.p, s.code as a, e.code as b
        from (values (v_p[7], v_f[7]), (v_p[8], v_f[8])) pl(p, f)
       cross join lateral voyage.reach_passage(pl.p, pl.f, v_lis) r
       cross join lateral unnest(array['LIS'] || r.stops || r.code) with ordinality s(code, i)
        join lateral unnest(array['LIS'] || r.stops || r.code) with ordinality e(code, i) on e.i = s.i + 1
       where r.nm is not null),
    walked as materialized (
      select d.a, d.b, public.course_squares(public.sea_course(pa.id, pb.id), pb.id) as squares
        from (select distinct l.a, l.b from leg l) d
        join public.ports pa on pa.code = d.a and pa.kind = 'HARBOUR'
        join public.ports pb on pb.code = d.b and pb.kind = 'HARBOUR')
    select count(*) filter (where public.square_refusal(l.p, w.squares) is not null), count(*) into i, k
      from leg l join walked w on w.a = l.a and w.b = l.b;
    if i <> 0 or k < 40 then
      raise exception 'PROOF 284 FAIL: % of the % legs the boards offer from Lisbon cross a square the door would refuse', i, k;
    end if;
    -- THE WORLD'S SQUARES ALONE CUT NO LEG BETWEEN TWO HARBOURS OF OPEN SQUARES, over every stored course. This is why the boards read the kept
    -- squares only for a company that holds a square of her own (voyage.reach_passage, 0591's hunk 7): for any other there is nothing to
    -- find. The day this fails (the owner's hand shut a square between two open harbours), that condition must go.
    with h as materialized (select p.id, public.square_shut(public.harbour_square(p.id)) as shut from public.ports p where p.kind = 'HARBOUR'),
    w as materialized (select coalesce(array_agg(s.id), '{}'::text[]) as shut from public.map_squares s where public.square_shut(s.id))
    select count(*), count(*) filter (where q.squares && w.shut) into k, i
      from public.sea_leg_squares q
      join h a on a.id = q.from_port and not a.shut
      join h b on b.id = q.to_port and not b.shut
     cross join w;
    if i <> 0 or k < 1000 then
      raise exception 'PROOF 284 FAIL: % of the % stored courses between two harbours of open squares cross a shut square: the boards must read the kept squares for every company (voyage.reach_passage, the condition on v_paid)', i, k;
    end if;
    v_names := v_names || format('none of the %s stored courses between harbours of the world''s open squares crosses a shut one; ', k);
    -- A REPEAT JOB Lisbon to Las Palmas: it sails by the harbour between and is not paused (it paused: the board said direct, the door refused)
    select g.code into v_g from public.goods g
     where public.port_offers(v_lis, g.id) and exists (select 1 from public.port_goods pg where pg.port_id = v_lpa and pg.good_id = g.id)
       and not public.culture_refuses((select p.culture from public.ports p where p.id = v_lpa), g.culture_mask)
     order by g.code limit 1;
    v_r := cmd.set_fleet_job(v_f[7], 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', 'LPA'));
    if v_g is null or (v_r ->> 'ok')::boolean is not true then raise exception 'PROOF 284 FAIL: the Repeat job to Las Palmas was not set (%): %', v_g, v_r; end if;
    update public.fleet_jobs set next_at = null where fleet_id = v_f[7];
    call public.tick_fleet_jobs(false);
    if not exists (select 1 from public.voyages v where v.fleet_id = v_f[7] and v.status = 'SAILING') then
      update public.fleet_jobs set next_at = null where fleet_id = v_f[7];
      call public.tick_fleet_jobs(false);
    end if;
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_f[7];
    select string_agg(o.raw_text, ' / ' order by o.seq) into v_txt from public.orders o where o.fleet_id = v_f[7] and o.plan_id = v_j.last_plan;
    if v_j.paused_reason is not null
       or not exists (select 1 from public.voyages v join public.ports d on d.id = v.dest_port_id
                       where v.fleet_id = v_f[7] and v.status = 'SAILING' and d.code <> 'LPA' and public.harbour_square(d.id) = v_sq)
       or v_txt not like '%SAIL%SAIL%LPA%SELL%' then
      raise exception 'PROOF 284 FAIL: the Repeat job Lisbon to Las Palmas did not sail by the harbour between: % / %', v_txt, to_jsonb(v_j);
    end if;
    v_names := v_names || format('Repeat LIS>LPA sails %s; ', (select d.code from public.voyages v join public.ports d on d.id = v.dest_port_id where v.fleet_id = v_f[7] and v.status = 'SAILING'));
    -- the empty square east of the Canaries hers too (a company that bought it before 0604 keeps it: the door no longer sells it, so
    -- the row cmd.open_square wrote then is written here): Las Palmas is direct, on the board and at the door
    update public.players set ducats = 5000000 where id = v_p[7];
    v_r := cmd.open_square('N15W015');
    if v_r ->> 'error_code' is distinct from 'E_SQUARE_NO_PORT' then
      raise exception 'PROOF 284 FAIL: the empty square east of the Canaries is still sold: %', v_r - 'squares';
    end if;
    insert into public.company_squares (player_id, square_id, price) values (v_p[7], 'N15W015', 1);
    v_r := jsonb_build_object('ok', true);
    if (v_r ->> 'ok')::boolean is not true
       or not exists (select 1 from voyage.reach_passage(v_p[7], v_f[7], v_lis) r where r.code = 'LPA' and r.nm = r.direct_nm and cardinality(r.stops) = 0)
       or public.square_refusal(v_p[7], public.course_squares(public.sea_course(v_lis, v_lpa), v_lpa)) is not null then
      raise exception 'PROOF 284 FAIL: with the step hers Las Palmas is not direct on her board, or the door still refuses the course: % / %',
        v_r - 'squares', (select to_jsonb(r) from voyage.reach_passage(v_p[7], v_f[7], v_lis) r where r.code = 'LPA');
    end if;
    -- THE KEPT ROWS ARE THE WALK'S ANSWER (600 of them), and a row of stored courses written again re-walks its own
    select count(*), count(*) filter (where q.squares is distinct from public.leg_squares_walked(q.from_port, q.to_port)) into k, i
      from (select s.* from public.sea_leg_squares s order by md5(s.from_port::text || s.to_port::text) limit 600) q;
    if k <> 600 or i <> 0 or (select count(*) from public.sea_leg_squares) <> 2 * (select sum(cardinality(c.tos)) from public.sea_courses c) then
      raise exception 'PROOF 284 FAIL: % of % kept rows are not what the walk answers, or the table is not one row a stored course each way', i, k;
    end if;
    select c.port_id into v_uid from public.sea_courses c order by cardinality(c.tos), c.port_id limit 1;
    update public.sea_leg_squares set squares = array['S90W180'] where from_port = v_uid;
    select count(*) into k from public.sea_leg_squares s where s.from_port = v_uid and s.squares = array['S90W180'];
    update public.sea_courses set tos = tos where port_id = v_uid;
    if k < 1 or (select count(*) from public.sea_leg_squares s join public.ports hb on hb.id = s.to_port
                  where s.from_port = v_uid and hb.code = any ((select c.tos from public.sea_courses c where c.port_id = v_uid)::text[])
                    and s.squares is not distinct from public.leg_squares_walked(s.from_port, s.to_port))
                 <> (select cardinality(c.tos) from public.sea_courses c where c.port_id = v_uid) then
      raise exception 'PROOF 284 FAIL: a row of stored courses written again did not re-walk its kept squares';
    end if;
    v_ok := true;
    raise exception using errcode = 'ZX284', message = 'BOARD_ROLLBACK_284';
  exception when sqlstate 'ZX284' then
    null;
  end;
  if not v_ok or exists (select 1 from public.company_squares c where c.player_id in (v_p[7], v_p[8])) then
    raise exception 'PROOF 284 FAIL: the board was not read to the end';
  end if;
  raise notice 'PASS: SQ_BOARD_IS_DOOR - the Canaries'' square hers, her board reaches %no leg the boards offer from Lisbon crosses a square the door would refuse (two companies); with the step hers Las Palmas is direct; 600 kept rows are the walk''s answer and a row written again is re-walked',
    v_names;
  v_names := '';

  -- THE REST READS THE SQUARES ALONE: the seas' own levels and hulls are put out (they are not 0591's; SQ_PORT_OPEN above read them as they stand)
  update public.sea_zones set title_min = 1, wave_min = 0;
  for i in 1 .. c_n loop
    continue when i % 2 = 0;
    perform cmd.assume_identity(v_u[i]);
    for k in 1 .. (case when i = 1 then 2 when i in (3, 5) then 3 else 1 end) loop
      select p.ducats into v_purse from public.players p where p.id = v_p[i];
      v_r := cmd.open_square(c_chain[k]);
      if (v_r ->> 'ok')::boolean is not true or (v_r ->> 'price')::bigint <> (v_ladder ->> (k - 1))::bigint or (v_r ->> 'step')::int <> k
         or (v_r ->> 'purse')::bigint <> v_purse - (v_ladder ->> (k - 1))::bigint
         or (select p.ducats from public.players p where p.id = v_p[i]) <> v_purse - (v_ladder ->> (k - 1))::bigint then
        raise exception 'PROOF 284 FAIL: company % square % (%): %', i, k, c_chain[k], v_r - 'squares';
      end if;
    end loop;
  end loop;

  -- SQ_PER_COMPANY
  for i in 1 .. c_n loop
    perform cmd.assume_identity(v_u[i]);
    k := case when i % 2 = 0 then 0 when i = 1 then 2 when i in (3, 5) then 3 else 1 end;
    v_t := clock_timestamp();
    v_w := world.my_squares();
    v_ms := greatest(coalesce(v_ms, 0), extract(epoch from clock_timestamp() - v_t) * 1000);
    if jsonb_array_length(v_w -> 'squares') <> 288 or (v_w ->> 'company')::boolean is not true
       or (select count(*) from jsonb_array_elements(v_w -> 'squares') e where (e ->> 'open')::boolean) <> (select count(*) from public.map_squares s where s.open) + k
       or (select count(*) from jsonb_array_elements(v_w -> 'squares') e where (e ->> 'open')::boolean and e ->> 'id' = any (c_chain[1:k])) <> k
       or (v_w ->> 'price')::bigint <> (v_ladder ->> least(k, jsonb_array_length(v_ladder) - 1))::bigint
       or public.square_shut_for(v_p[i], v_sq) is distinct from (k = 0)
       or (select count(*) from public.company_squares c where c.player_id = v_p[i]) <> k then
      raise exception 'PROOF 284 FAIL: company % (opened %) reads a chart that is not hers: %', i, k, v_w - 'squares';
    end if;
  end loop;
  if (select md5(string_agg(s.id || ':' || s.open::text || ':' || public.square_shut(s.id)::text, ',' order by s.id)) from public.map_squares s) <> v_world
     or md5(public.map_squares_served()::text) <> v_served
     or public.port_square_refusal(v_npc, v_ten) is not null or not public.square_shut_for(v_npc, v_sq) or not public.square_shut_for(null, v_sq) then
    raise exception 'PROOF 284 FAIL: the world''s squares moved, or a merchant is refused';
  end if;
  raise notice 'PASS: SQ_PER_COMPANY - ten companies, five opened the Canaries (three went on outward): each reads her own chart of 288 squares (slowest read % ms), the square open to her alone; the world''s test and served squares unmoved; a merchant never refused', round(v_ms);

  -- SQ_LADDER_PAID
  select sum((v_ladder ->> (g - 1))::bigint) into v_sum from generate_series(1, 3) g;
  if (select count(*) from public.ledger l where l.player_id = v_p[3] and l.kind = 'SQUARE') <> 3
     or (select -sum(l.ducats_delta) from public.ledger l where l.player_id = v_p[3] and l.kind = 'SQUARE') <> v_sum
     or (select count(*) from public.events e where e.player_id = v_p[3] and e.kind = 'SQUARE_OPENED') <> 3
     or (select string_agg(c.square_id || ':' || c.price, ',' order by c.price) from public.company_squares c where c.player_id = v_p[3])
        <> c_chain[1] || ':' || (v_ladder ->> 0) || ',' || c_chain[2] || ':' || (v_ladder ->> 1) || ',' || c_chain[3] || ':' || (v_ladder ->> 2)
     or exists (select 1 from public.ledger l where l.player_id = any (v_p) and l.kind = 'SQUARE' and l.player_id in (v_p[2], v_p[4], v_p[6], v_p[8], v_p[10]))
     or (select p.ducats from public.players p where p.id = v_p[3]) <> 5000003 - v_sum then
    raise exception 'PROOF 284 FAIL: company 3 did not pay the first three figures of the ladder once each';
  end if;
  update public.world_config set value = '[11, 22]'::jsonb where key = 'square_prices';
  if public.square_price_for(v_p[3]) <> 22 or public.square_price_for(v_p[7]) <> 22 or public.square_price_for(v_p[2]) <> 11 then
    raise exception 'PROOF 284 FAIL: past the ladder''s end the price is not its last figure';
  end if;
  update public.world_config set value = v_ladder where key = 'square_prices';
  -- the city purses lit (rolled back): the coin of one opening is one flow into her home city, the same figure her ledger lost
  v_ok := false;
  begin
    update public.world_config set value = 'true'::jsonb where key = 'city_treasury_enabled';
    perform cmd.assume_identity(v_u[2]);
    v_r := cmd.open_square(c_chain[1]);
    v_ok := public.city_treasury_on() and (v_r ->> 'ok')::boolean is true
        and (select count(*) from public.treasury_flows t where t.player_id = v_p[2] and t.kind = 'SQUARE') = 1
        and (select t.ducats from public.treasury_flows t where t.player_id = v_p[2] and t.kind = 'SQUARE' and t.port_id = public.home_port_of(v_p[2])) = (v_ladder ->> 0)::bigint
        and (select -sum(l.ducats_delta) from public.ledger l where l.player_id = v_p[2] and l.kind = 'SQUARE') = (v_ladder ->> 0)::bigint;
    raise exception using errcode = 'ZX284', message = 'PURSE_ROLLBACK_284';
  exception when sqlstate 'ZX284' then
    null;
  end;
  if not v_ok or exists (select 1 from public.company_squares c where c.player_id = v_p[2]) then
    raise exception 'PROOF 284 FAIL: with the city purses lit an opening is not one flow of the price into her home city: %', v_r - 'squares';
  end if;
  raise notice 'PASS: SQ_LADDER_PAID - company 3 paid % + % + % (%) for three squares: purse, three SQUARE ledger rows, three events, three rows; the companies that opened nothing paid nothing; past the end the last figure; the city purses lit, one opening is one flow of its price into her home city',
    v_ladder ->> 0, v_ladder ->> 1, v_ladder ->> 2, v_sum;

  -- SQ_TOUCH
  perform cmd.assume_identity(v_u[2]);
  if cmd.open_square('S45E090') ->> 'error_code' is distinct from 'E_SQUARE_FAR'          -- touches nothing open
     or cmd.open_square('N15W045') ->> 'error_code' is distinct from 'E_SQUARE_FAR'       -- a corner of N30W030 only
     or cmd.open_square(c_chain[2]) ->> 'error_code' is distinct from 'E_SQUARE_FAR'      -- south of the Canaries: not hers yet
     or not public.square_touches_open(v_p[2], c_chain[1]) or public.square_touches_open(v_p[2], c_chain[2])
     or not public.square_touches_open(v_p[7], c_chain[2]) or public.square_touches_open(v_p[7], c_chain[3])
     or not public.square_touches_open(v_p[1], c_chain[3])
     or not public.square_touches_open(v_p[2], 'N30W045') or public.square_touches_open(v_p[2], 'N15W045')
     or not public.square_touches_open(v_p[7], 'N15W045')
     or exists (select 1 from public.company_squares c where c.player_id = v_p[2]) then
    raise exception 'PROOF 284 FAIL: a square that shares no side with her map is sold, or one that does is not';
  end if;
  v_w := world.my_squares();
  if not exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where e ->> 'id' = c_chain[1] and (e ->> 'for_sale')::boolean and (e ->> 'harbours')::int = 3)
     or exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where e ? 'for_sale' and ((e ->> 'open')::boolean or not public.square_touches_open(v_p[2], e ->> 'id'))) then
    raise exception 'PROOF 284 FAIL: her chart marks for sale a square that is open or does not touch her map';
  end if;
  raise notice 'PASS: SQ_TOUCH - a far square, a corner square and the square past one she has not opened are refused E_SQUARE_FAR; each opening puts the next square outward on sale for her alone; the chart marks for sale only shut squares that share a side with her map';

  -- SQ_REFUSALS
  select p.ducats into v_purse from public.players p where p.id = v_p[2];
  update public.players set ducats = 10 where id = v_p[4];
  perform cmd.assume_identity(v_u[4]);
  v_r := cmd.open_square(c_chain[1]);
  if v_r ->> 'error_code' is distinct from 'E_INSUFFICIENT_FUNDS' or (select p.ducats from public.players p where p.id = v_p[4]) <> 10
     or world.square_offer(c_chain[1]) #>> '{refusal,code}' is distinct from 'E_INSUFFICIENT_FUNDS' then
    raise exception 'PROOF 284 FAIL: a short purse is not refused, or paid: %', v_r;
  end if;
  perform cmd.assume_identity(v_u[1]);
  if cmd.open_square(c_chain[1]) ->> 'error_code' is distinct from 'E_SQUARE_OPEN' or cmd.open_square('N30W015') ->> 'error_code' is distinct from 'E_SQUARE_OPEN'
     or cmd.open_square('N99W999') ->> 'error_code' is distinct from 'E_NO_SUCH_SQUARE' or (select count(*) from public.company_squares c where c.player_id = v_p[1]) <> 2 then
    raise exception 'PROOF 284 FAIL: an open square, a square opened already or no such square is not refused by its own word';
  end if;
  perform cmd.assume_identity('00000000-0591-4000-8000-000000028499'::uuid);
  if cmd.open_square(c_chain[1]) ->> 'error_code' is distinct from 'E_NO_HOUSE' or (world.my_squares() ->> 'company')::boolean is not false then
    raise exception 'PROOF 284 FAIL: a caller with no company is sold a square';
  end if;
  perform cmd.assume_identity(v_u[6]);
  update public.world_config set value = 'false'::jsonb where key = 'map_squares_on';
  if cmd.open_square(c_chain[1]) ->> 'error_code' is distinct from 'E_NOT_IN_USE' or world.my_squares() is not null or public.square_shut_for(v_p[6], v_sq) then
    raise exception 'PROOF 284 FAIL: dark, a square is sold or shut';
  end if;
  update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
  raise notice 'PASS: SQ_REFUSALS - a short purse (E_INSUFFICIENT_FUNDS, on the offer too), an open square and one opened already (E_SQUARE_OPEN), no such square, no company (E_NO_HOUSE) and the squares dark (E_NOT_IN_USE) are refused and take nothing';

  -- SQ_SAILS (the squares alone: the seas' own levels and hulls were put out above)
  update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = any (v_f);
  if public.sea_gate(v_p[7], v_f[7], v_ten, public.sea_course(v_lis, v_ten)) #>> '{figures,square}' is not distinct from v_sq
     or public.sea_gate(v_p[8], v_f[8], v_ten, public.sea_course(v_lis, v_ten)) -> 'figures' ->> 'square' is null
     or public.sea_routes(v_f[7], public.title_level(v_p[7]), public.fleet_wave(v_f[7]), '[["LIS", "TEN"]]'::jsonb) #>> '{0,refusal,figures,square}' is not distinct from v_sq
     or public.sea_routes(v_f[8], public.title_level(v_p[8]), public.fleet_wave(v_f[8]), '[["LIS", "TEN"]]'::jsonb) #>> '{0,refusal,figures,square}' is distinct from v_sq
     or public.port_square_refusal(v_p[7], v_ten) is not null or public.port_square_refusal(v_p[8], v_ten) #>> '{figures,square}' is distinct from v_sq
     or public.hq_open_refusal(v_p[7], v_ten) -> 'figures' ? 'square' or public.hq_open_refusal(v_p[8], v_ten) #>> '{figures,square}' is distinct from v_sq
     or not exists (select 1 from voyage.reach_passage(v_p[7], v_f[7], v_lis) r where r.code = 'TEN' and r.nm is not null)
     or exists (select 1 from voyage.reach_passage(v_p[8], v_f[8], v_lis) r where r.code = 'TEN' and r.nm is not null) then
    raise exception 'PROOF 284 FAIL: the company that opened the Canaries is still refused there by the square, or the one that did not is not';
  end if;
  raise notice 'PASS: SQ_SAILS - company 7 (opened the Canaries) is not refused by the square at the door, on a route''s tag, at Tenerife''s market or for an HQ, and has a passage to Tenerife; company 8 (did not) is refused by it at each and has none';

  -- SQ_DOORS
  grant execute on function public.square_shut_for(uuid, text), public.square_touches_open(uuid, text), public.square_price_for(uuid), public.square_reach(uuid, text),
                            public.company_seas_shut(uuid), public.company_seas_closed(uuid), public.squares_use(uuid), public.square_paid(uuid, uuid), public.leg_title(uuid, uuid, uuid, jsonb), public.sea_closed_hull(uuid, uuid, text[]), public.square_open_refusal(uuid, text), public.leg_squares(uuid, uuid, uuid), public.leg_squares_walked(uuid, uuid), public.sea_leg_squares_keep() to service_role;   -- production's default grant on a new public function
  revoke all on function public.square_shut_for(uuid, text), public.square_touches_open(uuid, text), public.square_price_for(uuid), public.square_reach(uuid, text),
                         public.company_seas_shut(uuid), public.company_seas_closed(uuid), public.squares_use(uuid), public.square_paid(uuid, uuid), public.leg_title(uuid, uuid, uuid, jsonb), public.sea_closed_hull(uuid, uuid, text[]), public.square_open_refusal(uuid, text), public.leg_squares(uuid, uuid, uuid), public.leg_squares_walked(uuid, uuid), public.sea_leg_squares_keep() from public, anon, authenticated, service_role;   -- the migration's own line
  if exists (select 1 from unnest(array['cmd.open_square(text)', 'world.my_squares()', 'world.square_offer(text)']) q
              where not has_function_privilege('authenticated', q, 'execute') or has_function_privilege('anon', q, 'execute') or has_function_privilege('service_role', q, 'execute'))
     or exists (select 1 from unnest(array['public.square_shut_for(uuid,text)', 'public.square_touches_open(uuid,text)', 'public.square_price_for(uuid)', 'public.square_reach(uuid,text)',
                                            'public.company_seas_shut(uuid)', 'public.company_seas_closed(uuid)', 'public.squares_use(uuid)', 'public.square_paid(uuid,uuid)', 'public.leg_title(uuid,uuid,uuid,jsonb)', 'public.sea_closed_hull(uuid,uuid,text[])', 'public.square_open_refusal(uuid,text)', 'public.leg_squares(uuid,uuid,uuid)', 'public.leg_squares_walked(uuid,uuid)', 'public.sea_leg_squares_keep()']) q, unnest(array['anon', 'authenticated', 'service_role']) r
                 where has_function_privilege(r, q, 'execute'))
     or has_table_privilege('anon', 'public.company_squares', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.company_squares', 'select,insert,update,delete')
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.company_squares'::regclass)
     or has_table_privilege('anon', 'public.sea_leg_squares', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.sea_leg_squares', 'select,insert,update,delete')
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.sea_leg_squares'::regclass)
     or to_regprocedure('public.leg_squares(uuid,uuid)') is not null
     or (select count(*) from public.client_rpc_entry_points() e where e.fn is not null and e.function_name in ('open_square', 'my_squares', 'square_offer')) <> 3
     or (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception 'PROOF 284 FAIL: a door is open to the wrong role, the rule or the table is open to a client, or the writers law is broken';
  end if;
  raise notice 'PASS: SQ_DOORS - authenticated executes cmd.open_square, world.my_squares and world.square_offer, anon and service_role do not; the rule and the two tables are for no client role and not service_role; three declared entry points; the writers law reads zero';
end $p$;
