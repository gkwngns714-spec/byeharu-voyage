-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 281 - A COMPANY OPENS THE NEXT SQUARE  (migration 0587; owner 2026-12-21, remaster plan R3)
--
--   ON A NOISY WORLD: ten companies of people at Lisbon, the squares lit. The odd ones open the Canaries' square, three of them a
--   second and a third square outward; the even ones open nothing. Each reads her own chart and nobody else's; the world's squares,
--   a merchant and the even companies are as they were. Its own companies; rolled back by proof.mjs.
--
-- @pass SQ_PORT_OPEN      with the seas' levels AS THEY STAND (nothing put out): no square is sold to a new company that she could not then
--                         use. Every square her chart marks for sale that holds harbours has one the DOOR (public.sea_gate) lets her into
--                         once the square is hers; the Canaries' square (its sea asks a level she has not) is refused E_SQUARE_NO_PORT
--                         before her purse is read, takes nothing and is not marked for sale; a square with no harbour is sold as a step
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
--                         not (production's default grant planted first); the rule and the table are for no client; the writers law zero
-- ═══════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_n constant int := 10;
  v_ladder jsonb := public.wc('square_prices');
  v_u uuid[] := '{}'; v_p uuid[] := '{}'; v_f uuid[] := '{}';
  v_uid uuid; v_npc uuid; v_r jsonb; v_w jsonb; i int; k int; v_purse bigint; v_sum bigint;
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_ten uuid := (select p.id from public.ports p where p.code = 'TEN' and p.kind = 'HARBOUR');
  v_sq text; v_world text; v_served text; v_t timestamptz; v_ms numeric;
  sq record; v_sold int := 0; v_ports int := 0; v_ok boolean; v_names text := '';
  c_chain constant text[] := array['N15W030', 'N00W030', 'S15W030'];
begin
  if to_regprocedure('cmd.open_square(text)') is null or to_regclass('public.company_squares') is null then
    raise exception 'PROOF 281: 0587 is not in this world';
  end if;
  update public.world_config set value = 'true'::jsonb where key in ('map_squares_on', 'sea_courses_enabled', 'hq_cities_enabled');
  v_sq := public.harbour_square(v_ten);
  if v_sq <> c_chain[1] or jsonb_array_length(v_ladder) < 3 then
    raise exception 'PROOF 281: Tenerife is not in % or the ladder is shorter than three', c_chain[1];
  end if;
  select md5(string_agg(s.id || ':' || s.open::text || ':' || public.square_shut(s.id)::text, ',' order by s.id)) into v_world from public.map_squares s;
  v_served := md5(public.map_squares_served()::text);

  -- THE NOISE: ten companies; the odd ones open the Canaries; 1, 3 and 5 go on outward (two, three, three squares)
  for i in 1 .. c_n loop
    v_uid := ('00000000-0587-4000-8000-0000000281' || lpad(i::text, 2, '0'))::uuid;
    v_u := v_u || v_uid;
    v_p := v_p || public.new_house(v_uid, 'Casa Prova 281 ' || i, 'PRT');
    v_f := v_f || (select f.id from public.fleets f where f.player_id = v_p[i]);
    update public.players set ducats = 5000000 + i where id = v_p[i];
  end loop;
  v_npc := public.new_house(null, 'Mercador 281', 'PRT', 'LIS', 'Mercante 281', 'barca', 'Mercante 281', 1000, true);

  -- SQ_PORT_OPEN (the seas as they stand: company 10, new, at Lisbon, 5,000,010 coins)
  perform cmd.assume_identity(v_u[10]);
  v_w := world.my_squares();
  for sq in select e ->> 'id' as id, (e ->> 'harbours')::int as n from jsonb_array_elements(v_w -> 'squares') e where (e ->> 'for_sale')::boolean order by 1 loop
    v_sold := v_sold + 1;
    if world.square_offer(sq.id) -> 'refusal' <> 'null'::jsonb then
      raise exception 'PROOF 281 FAIL: % is marked for sale and the offer refuses it: %', sq.id, world.square_offer(sq.id);
    end if;
    continue when sq.n = 0;
    v_ports := v_ports + 1;
    v_names := v_names || sq.id || ' ';
    -- THE DOOR ITSELF, the square hers (rolled back): one of its harbours must not be refused by its square or its sea
    v_ok := false;
    begin
      insert into public.company_squares (player_id, square_id, price) values (v_p[10], sq.id, 1);
      v_ok := exists (select 1 from public.ports t where t.kind = 'HARBOUR' and public.harbour_square(t.id) = sq.id and public.sea_gate(v_p[10], v_f[10], t.id, null) is null);
      raise exception using errcode = 'ZX281', message = 'DOOR_ROLLBACK_281';
    exception when sqlstate 'ZX281' then
      null;
    end;
    if not v_ok then
      raise exception 'PROOF 281 FAIL: % is sold to a new company and the door refuses her at every harbour in it', sq.id;
    end if;
  end loop;
  select p.ducats into v_purse from public.players p where p.id = v_p[10];
  if v_sold < 2 or v_ports < 1
     or public.sea_gate(v_p[10], v_f[10], v_ten, null) #>> '{figures,square}' is distinct from v_sq        -- before: the square refuses
     or not public.square_barred(v_p[10], v_sq)
     or exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where e ->> 'id' = v_sq and e ? 'for_sale')
     or cmd.open_square(v_sq) ->> 'error_code' is distinct from 'E_SQUARE_NO_PORT'
     or world.square_offer(v_sq) #>> '{refusal,code}' is distinct from 'E_SQUARE_NO_PORT' or (world.square_offer(v_sq) ->> 'reach')::int <> 0
     or (select p.ducats from public.players p where p.id = v_p[10]) <> v_purse or exists (select 1 from public.company_squares c where c.player_id = v_p[10])
     or not exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where (e ->> 'for_sale')::boolean and (e ->> 'harbours')::int = 0) then
    raise exception 'PROOF 281 FAIL: the Canaries'' square (a sea whose level a new company has not) is sold or marked for sale, or nothing is for sale: sold %, with harbours %', v_sold, v_ports;
  end if;
  -- and the door WOULD refuse her there by the sea, were the square hers: that is why it is not sold
  begin
    insert into public.company_squares (player_id, square_id, price) values (v_p[10], v_sq, 1);
    if public.sea_gate(v_p[10], v_f[10], v_ten, null) #>> '{figures,zone}' is distinct from public.harbour_zone(v_ten) then
      raise exception 'PROOF 281 FAIL: the seas as they stand do not refuse a new company at Tenerife: this proof''s premise is gone (%)', public.sea_gate(v_p[10], v_f[10], v_ten, null);
    end if;
    raise exception using errcode = 'ZX281', message = 'DOOR_ROLLBACK_281';
  exception when sqlstate 'ZX281' then
    null;
  end;
  raise notice 'PASS: SQ_PORT_OPEN - the seas as they stand: % squares are for sale to a new company at Lisbon, % of them with harbours (%): the door lets her into a harbour of each once it is hers; the Canaries'' square is refused E_SQUARE_NO_PORT before the purse, takes nothing and is not marked for sale; the squares with no harbour are sold as steps',
    v_sold, v_ports, btrim(v_names);

  -- THE REST READS THE SQUARES ALONE: the seas' own levels and hulls are put out (they are not 0587's; SQ_PORT_OPEN above read them as they stand)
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
        raise exception 'PROOF 281 FAIL: company % square % (%): %', i, k, c_chain[k], v_r - 'squares';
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
      raise exception 'PROOF 281 FAIL: company % (opened %) reads a chart that is not hers: %', i, k, v_w - 'squares';
    end if;
  end loop;
  if (select md5(string_agg(s.id || ':' || s.open::text || ':' || public.square_shut(s.id)::text, ',' order by s.id)) from public.map_squares s) <> v_world
     or md5(public.map_squares_served()::text) <> v_served
     or public.port_square_refusal(v_npc, v_ten) is not null or not public.square_shut_for(v_npc, v_sq) or not public.square_shut_for(null, v_sq) then
    raise exception 'PROOF 281 FAIL: the world''s squares moved, or a merchant is refused';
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
    raise exception 'PROOF 281 FAIL: company 3 did not pay the first three figures of the ladder once each';
  end if;
  update public.world_config set value = '[11, 22]'::jsonb where key = 'square_prices';
  if public.square_price_for(v_p[3]) <> 22 or public.square_price_for(v_p[7]) <> 22 or public.square_price_for(v_p[2]) <> 11 then
    raise exception 'PROOF 281 FAIL: past the ladder''s end the price is not its last figure';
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
    raise exception using errcode = 'ZX281', message = 'PURSE_ROLLBACK_281';
  exception when sqlstate 'ZX281' then
    null;
  end;
  if not v_ok or exists (select 1 from public.company_squares c where c.player_id = v_p[2]) then
    raise exception 'PROOF 281 FAIL: with the city purses lit an opening is not one flow of the price into her home city: %', v_r - 'squares';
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
    raise exception 'PROOF 281 FAIL: a square that shares no side with her map is sold, or one that does is not';
  end if;
  v_w := world.my_squares();
  if not exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where e ->> 'id' = c_chain[1] and (e ->> 'for_sale')::boolean and (e ->> 'harbours')::int = 3)
     or exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where e ? 'for_sale' and ((e ->> 'open')::boolean or not public.square_touches_open(v_p[2], e ->> 'id'))) then
    raise exception 'PROOF 281 FAIL: her chart marks for sale a square that is open or does not touch her map';
  end if;
  raise notice 'PASS: SQ_TOUCH - a far square, a corner square and the square past one she has not opened are refused E_SQUARE_FAR; each opening puts the next square outward on sale for her alone; the chart marks for sale exactly the shut squares that share a side with her map';

  -- SQ_REFUSALS
  select p.ducats into v_purse from public.players p where p.id = v_p[2];
  update public.players set ducats = 10 where id = v_p[4];
  perform cmd.assume_identity(v_u[4]);
  v_r := cmd.open_square(c_chain[1]);
  if v_r ->> 'error_code' is distinct from 'E_INSUFFICIENT_FUNDS' or (select p.ducats from public.players p where p.id = v_p[4]) <> 10
     or world.square_offer(c_chain[1]) #>> '{refusal,code}' is distinct from 'E_INSUFFICIENT_FUNDS' then
    raise exception 'PROOF 281 FAIL: a short purse is not refused, or paid: %', v_r;
  end if;
  perform cmd.assume_identity(v_u[1]);
  if cmd.open_square(c_chain[1]) ->> 'error_code' is distinct from 'E_SQUARE_OPEN' or cmd.open_square('N30W015') ->> 'error_code' is distinct from 'E_SQUARE_OPEN'
     or cmd.open_square('N99W999') ->> 'error_code' is distinct from 'E_NO_SUCH_SQUARE' or (select count(*) from public.company_squares c where c.player_id = v_p[1]) <> 2 then
    raise exception 'PROOF 281 FAIL: an open square, a square opened already or no such square is not refused by its own word';
  end if;
  perform cmd.assume_identity('00000000-0587-4000-8000-000000028199'::uuid);
  if cmd.open_square(c_chain[1]) ->> 'error_code' is distinct from 'E_NO_HOUSE' or (world.my_squares() ->> 'company')::boolean is not false then
    raise exception 'PROOF 281 FAIL: a caller with no company is sold a square';
  end if;
  perform cmd.assume_identity(v_u[6]);
  update public.world_config set value = 'false'::jsonb where key = 'map_squares_on';
  if cmd.open_square(c_chain[1]) ->> 'error_code' is distinct from 'E_NOT_IN_USE' or world.my_squares() is not null or public.square_shut_for(v_p[6], v_sq) then
    raise exception 'PROOF 281 FAIL: dark, a square is sold or shut';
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
    raise exception 'PROOF 281 FAIL: the company that opened the Canaries is still refused there by the square, or the one that did not is not';
  end if;
  raise notice 'PASS: SQ_SAILS - company 7 (opened the Canaries) is not refused by the square at the door, on a route''s tag, at Tenerife''s market or for an HQ, and has a passage to Tenerife; company 8 (did not) is refused by it at each and has none';

  -- SQ_DOORS
  grant execute on function public.square_shut_for(uuid, text), public.square_touches_open(uuid, text), public.square_price_for(uuid), public.square_reach(uuid, text),
                            public.company_seas_shut(uuid), public.square_barred(uuid, text, text[]), public.square_open_refusal(uuid, text), public.leg_squares(uuid, uuid, uuid) to service_role;   -- production's default grant on a new public function
  revoke all on function public.square_shut_for(uuid, text), public.square_touches_open(uuid, text), public.square_price_for(uuid), public.square_reach(uuid, text),
                         public.company_seas_shut(uuid), public.square_barred(uuid, text, text[]), public.square_open_refusal(uuid, text), public.leg_squares(uuid, uuid, uuid) from public, anon, authenticated, service_role;   -- the migration's own line
  if exists (select 1 from unnest(array['cmd.open_square(text)', 'world.my_squares()', 'world.square_offer(text)']) q
              where not has_function_privilege('authenticated', q, 'execute') or has_function_privilege('anon', q, 'execute') or has_function_privilege('service_role', q, 'execute'))
     or exists (select 1 from unnest(array['public.square_shut_for(uuid,text)', 'public.square_touches_open(uuid,text)', 'public.square_price_for(uuid)', 'public.square_reach(uuid,text)',
                                            'public.company_seas_shut(uuid)', 'public.square_barred(uuid,text,text[])', 'public.square_open_refusal(uuid,text)', 'public.leg_squares(uuid,uuid,uuid)']) q, unnest(array['anon', 'authenticated', 'service_role']) r
                 where has_function_privilege(r, q, 'execute'))
     or has_table_privilege('anon', 'public.company_squares', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.company_squares', 'select,insert,update,delete')
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.company_squares'::regclass)
     or to_regprocedure('public.leg_squares(uuid,uuid)') is not null
     or (select count(*) from public.client_rpc_entry_points() e where e.fn is not null and e.function_name in ('open_square', 'my_squares', 'square_offer')) <> 3
     or (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception 'PROOF 281 FAIL: a door is open to the wrong role, the rule or the table is open to a client, or the writers law is broken';
  end if;
  raise notice 'PASS: SQ_DOORS - authenticated executes cmd.open_square, world.my_squares and world.square_offer, anon and service_role do not; the rule and the table are for no client role and not service_role; three declared entry points; the writers law reads zero';
end $p$;
