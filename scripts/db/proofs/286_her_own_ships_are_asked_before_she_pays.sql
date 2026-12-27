-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 286 - HER OWN SHIPS ARE ASKED BEFORE SHE PAYS  (migration 0592; the review of 0591, 2026-12-24)
--
--   The seas AS THEY STAND, only the squares lit. Three companies of people at Lisbon with full purses: one whose every ship is the
--   weakest hull sold (LOW), one the same who then gets a better ship (GROWS), one with the strongest hull sold (BEST). Its own
--   companies; rolled back by proof.mjs.
--
-- @pass HULL_TOLD         LOW reads the Canaries' square: still for sale, the offer open (refusal null), and `hull` names her wave and
--                         the ask; the empty square east of it is not offered at all (0604: it led to a square she can open without it). She pays all the same, and
--                         THE DOOR (public.sea_gate) refuses her at Tenerife by her hull with the same two figures the offer told her
-- @pass HULL_THEN_SHIP    GROWS reads the same `hull`; with a ship of the wave the offer asked for, `hull` is null, she pays, and the
--                         door at Tenerife lets her in. The offer's ask is the least that does: one wave under it and `hull` is back
-- @pass HULL_EVERY_SALE   every square LOW's chart marks for sale: `hull` null, or an ask above her wave and no higher than the best
--                         hull she is sold; `hull` null on a square of ports means a harbour there whose sea asks no more than her
--                         wave (read from public.sea_zones)
-- @pass HULL_UNMOVED      BEST is told nothing on any square for sale; for all three the one-argument judgement is the two-argument
--                         one with no wave given, row for row, and LOW's and BEST's charts mark the same squares for sale (what is
--                         sold does not turn on the ships she owns)
-- @pass HULL_DOORS        the four new functions are for no client role and not service_role; the offer is authenticated's; the
--                         writers law zero
-- ═══════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_sq   constant text := 'N15W030';
  c_step constant text := 'N15W015';
  v_u uuid[] := array['00000000-0592-4000-8000-000000028601', '00000000-0592-4000-8000-000000028602', '00000000-0592-4000-8000-000000028603']::uuid[];
  v_p uuid[] := '{}'; v_f uuid[] := '{}';
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_ten uuid := (select p.id from public.ports p where p.code = 'TEN' and p.kind = 'HARBOUR');
  v_low record; v_top record; v_fit record;
  v_r jsonb; v_s jsonb; v_g jsonb; v_w jsonb; v_wb jsonb;
  v_own numeric; v_need numeric; i int; sq record; v_n int := 0; v_told int := 0; v_txt text := '';
begin
  if to_regprocedure('public.square_hull_short(uuid,text)') is null then
    raise exception 'PROOF 286: 0592 is not in this world';
  end if;
  update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
  -- the weakest and the strongest hull a company is sold
  select c.id, c.code, c.wave into v_low from public.ship_classes c where public.hull_shut(null, c.code) is null order by c.wave, c.code limit 1;
  select c.id, c.code, c.wave into v_top from public.ship_classes c where public.hull_shut(null, c.code) is null order by c.wave desc, c.code limit 1;
  for i in 1 .. 3 loop
    v_p := v_p || public.new_house(v_u[i], 'Casa Prova 286 ' || i, 'PRT');
    v_f := v_f || (select f.id from public.fleets f where f.player_id = v_p[i]);
    update public.players set ducats = 5000000 where id = v_p[i];
    update public.ships s set class_id = case when i = 3 then v_top.id else v_low.id end where s.fleet_id = v_f[i];
  end loop;
  v_own := public.company_wave(v_p[1]);
  if public.harbour_square(v_ten) <> c_sq or v_own is null or v_own <> public.fleet_wave(v_f[1]) or public.company_wave(v_p[3]) <= v_own then
    raise exception 'PROOF 286: Tenerife is not in %, or the probe ships are not the weakest (%) and the strongest (%) hull sold', c_sq, v_own, public.company_wave(v_p[3]);
  end if;

  -- HULL_TOLD
  perform cmd.assume_identity(v_u[1]);
  v_w := world.my_squares();
  v_r := world.square_offer(c_sq);
  v_need := (v_r #>> '{hull,needs_wave}')::numeric;
  if v_r -> 'refusal' <> 'null'::jsonb or (v_r #>> '{hull,wave}')::numeric is distinct from v_own or v_need is null or v_need <= v_own or v_need > v_top.wave
     or not exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where e ->> 'id' = c_sq and (e ->> 'for_sale')::boolean) then
    raise exception 'PROOF 286 FAIL: a company whose every ship is wave % is not told so on the Canaries'' square, or the square is not for sale: %', v_own, v_r;
  end if;
  -- 0604: the empty square east of it was sold as a step to the Canaries' ports, which she can open without it: it is not offered,
  -- so its offer says nothing of her hull (the door refuses it before that is asked)
  v_s := world.square_offer(c_step);
  if v_s ->> 'use' is distinct from 'none' or v_s #>> '{refusal,code}' is distinct from 'E_SQUARE_NO_PORT' or v_s -> 'hull' <> 'null'::jsonb
     or exists (select 1 from jsonb_array_elements(v_w -> 'squares') e where e ->> 'id' = c_step and e ? 'for_sale') then
    raise exception 'PROOF 286 FAIL: the empty square east of the Canaries is still offered: %', v_s;
  end if;
  v_s := cmd.open_square(c_sq);
  v_g := public.sea_gate(v_p[1], v_f[1], v_ten, public.sea_course(v_lis, v_ten));
  if (v_s ->> 'ok')::boolean is not true or v_g #>> '{figures,short_wave}' is distinct from 'true'
     or (v_g #>> '{figures,wave}')::numeric is distinct from v_own or (v_g #>> '{figures,needs_wave}')::numeric is distinct from v_need then
    raise exception 'PROOF 286 FAIL: she paid (%) and the door at Tenerife does not refuse her hull by the figures the offer told (% / %): %', v_s - 'squares', v_own, v_need, v_g;
  end if;
  raise notice 'PASS: HULL_TOLD - every ship wave %: the Canaries'' square is for sale and its offer says wave % of % before she pays (the empty square east of it is not offered); she pays, and the door at Tenerife refuses her hull by the same two figures', v_own, v_own, v_need;

  -- HULL_THEN_SHIP
  perform cmd.assume_identity(v_u[2]);
  select c.id, c.code, c.wave into v_fit from public.ship_classes c where public.hull_shut(null, c.code) is null and c.wave >= v_need order by c.wave, c.code limit 1;
  if world.square_offer(c_sq) -> 'hull' is distinct from v_r -> 'hull' or v_fit.id is null then
    raise exception 'PROOF 286 FAIL: the second company does not read the same hull, or no hull sold reaches wave %', v_need;
  end if;
  update public.ships s set class_id = v_fit.id where s.fleet_id = v_f[2];
  v_s := world.square_offer(c_sq);
  if v_s -> 'hull' <> 'null'::jsonb or not (v_s ? 'hull') or (v_s ->> 'reach')::int < 1 or v_s -> 'refusal' <> 'null'::jsonb then
    raise exception 'PROOF 286 FAIL: with a % (wave %) the offer still says her hull is short, or is refused: %', v_fit.code, v_fit.wave, v_s;
  end if;
  -- the ask named is the least that does: the Canaries' seas made to ask one more than her new wave, and she is short again by that ask
  begin
    update public.sea_zones z set wave_min = public.company_wave(v_p[2]) + 1
     where z.code in (select public.harbour_zone(p.id) from public.ports p where p.kind = 'HARBOUR' and public.harbour_square(p.id) = c_sq);
    if world.square_offer(c_sq) -> 'hull' is distinct from jsonb_build_object('wave', public.company_wave(v_p[2]), 'needs_wave', public.company_wave(v_p[2]) + 1)
       and public.company_wave(v_p[2]) + 1 <= v_top.wave then
      raise exception 'PROOF 286 FAIL: the seas ask one more than her wave and the offer reads %', world.square_offer(c_sq);
    end if;
    raise exception using errcode = 'ZX286', message = 'ROLLBACK_286';
  exception when sqlstate 'ZX286' then
    null;
  end;
  v_s := cmd.open_square(c_sq);
  v_g := public.sea_gate(v_p[2], v_f[2], v_ten, public.sea_course(v_lis, v_ten));
  if (v_s ->> 'ok')::boolean is not true or v_g is not null then
    raise exception 'PROOF 286 FAIL: with a hull of the wave asked she paid (%) and the door at Tenerife refuses her: %', v_s - 'squares', v_g;
  end if;
  raise notice 'PASS: HULL_THEN_SHIP - the same offer to a second company; with a % (wave %) the offer says nothing of her hull, she pays, and the door at Tenerife is open; one wave under the ask and she is told again', v_fit.code, v_fit.wave;

  -- HULL_EVERY_SALE (LOW's chart as it stood before she paid)
  perform cmd.assume_identity(v_u[1]);
  for sq in select e ->> 'id' as id, e ->> 'use' as use from jsonb_array_elements(v_w -> 'squares') e where (e ->> 'for_sale')::boolean and e ->> 'id' <> c_sq order by 1 loop
    v_n := v_n + 1;
    v_s := world.square_offer(sq.id);
    if not (v_s ? 'hull') then
      raise exception 'PROOF 286 FAIL: the offer of % carries no hull key: %', sq.id, v_s;
    end if;
    if v_s -> 'hull' <> 'null'::jsonb then
      v_told := v_told + 1;
      v_txt := v_txt || sq.id || ' (' || sq.use || ') ' || (v_s #>> '{hull,needs_wave}') || '; ';
      if (v_s #>> '{hull,wave}')::numeric is distinct from v_own or (v_s #>> '{hull,needs_wave}')::numeric <= v_own or (v_s #>> '{hull,needs_wave}')::numeric > v_top.wave then
        raise exception 'PROOF 286 FAIL: the hull told on % is not her wave against an ask above it and within the best hull sold: %', sq.id, v_s;
      end if;
    elsif sq.use = 'ports' and not exists (select 1 from public.ports p join public.sea_zones z on z.code = public.harbour_zone(p.id)
                                            where p.kind = 'HARBOUR' and public.harbour_square(p.id) = sq.id and z.wave_min <= v_own) then
      raise exception 'PROOF 286 FAIL: % is offered with no word of her hull and every sea of its harbours asks more than her wave %', sq.id, v_own;
    end if;
  end loop;
  raise notice 'PASS: HULL_EVERY_SALE - of the % other squares for sale to a company of wave %, % say her hull is short (%), each by an ask above her wave and within the best hull sold; each square of ports that says nothing has a harbour whose sea asks no more than her wave', v_n, v_own, v_told, v_txt;

  -- HULL_UNMOVED
  perform cmd.assume_identity(v_u[3]);
  v_wb := world.my_squares();
  for sq in select e ->> 'id' as id from jsonb_array_elements(v_wb -> 'squares') e where (e ->> 'for_sale')::boolean order by 1 loop
    if world.square_offer(sq.id) -> 'hull' <> 'null'::jsonb then
      raise exception 'PROOF 286 FAIL: a company with the strongest hull sold is told her hull is short on %: %', sq.id, world.square_offer(sq.id);
    end if;
  end loop;
  for i in 1 .. 3 loop
    if exists (select 1 from public.squares_use(v_p[i]) a full join public.squares_use(v_p[i], null) b on b.id = a.id
                where a.id is null or b.id is null or (a.harbours, a.use, a.reach) is distinct from (b.harbours, b.use, b.reach))
       or public.company_seas_shut(v_p[i]) is distinct from public.company_seas_shut(v_p[i], null) then
      raise exception 'PROOF 286 FAIL: the one-argument judgement is not the two-argument one with no wave, for company %', i;
    end if;
  end loop;
  if (select array_agg(e ->> 'id' order by e ->> 'id') from jsonb_array_elements(v_w -> 'squares') e where (e ->> 'for_sale')::boolean)
     is distinct from (select array_agg(e ->> 'id' order by e ->> 'id') from jsonb_array_elements(v_wb -> 'squares') e where (e ->> 'for_sale')::boolean) then
    raise exception 'PROOF 286 FAIL: the squares for sale turn on the ships she owns';
  end if;
  raise notice 'PASS: HULL_UNMOVED - a company with the strongest hull sold (wave %) is told nothing on any square for sale; the judgement with no wave given is 0591''s for all three; the weakest and the strongest read the same squares for sale', v_top.wave;

  -- HULL_DOORS
  if exists (select 1 from unnest(array['public.company_wave(uuid)', 'public.company_seas_shut(uuid,numeric)', 'public.squares_use(uuid,numeric)', 'public.square_hull_short(uuid,text)']) q,
                           unnest(array['anon', 'authenticated', 'service_role']) r where has_function_privilege(r, q, 'execute'))
     or not has_function_privilege('authenticated', 'world.square_offer(text)', 'execute')
     or has_function_privilege('anon', 'world.square_offer(text)', 'execute') or has_function_privilege('service_role', 'world.square_offer(text)', 'execute')
     or (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception 'PROOF 286 FAIL: a new function is open to a client role or service_role, the offer is not authenticated''s alone, or the writers law is broken';
  end if;
  raise notice 'PASS: HULL_DOORS - the four new functions are for no client role and not service_role; world.square_offer is authenticated''s alone; the writers law reads zero';
end $p$;
