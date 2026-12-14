-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 275 - THE SQUARES ARE THE ONE RULE  (migration 0573 over 0570; owner row 413; docs/dev-log/2026-12-11-squares-one-rule.md)
--
--   A company where a new house founds (Lisbon), manned, signed in; the switches as prod has them (the levels lit, the rung 1, the quiet harbours
--   lit, the HQs in use); the squares lit (map_squares_on), then dark again. Its own company; rolled back by proof.mjs.
--
-- @pass SQ_SAIL      lit, a SAIL to Tenerife and a course to Cadiz through 29N are refused by their squares; Lisbon to Cadiz on its stored course is not
-- @pass SQ_TRADE     lit, a buy, a sale, a storage sale and an HQ at Tenerife are refused by its square; a merchant there is not
-- @pass SQ_PLAN      lit, the route planner's leg, the goods board's sea tag and the passages refuse Tenerife by its square; Cadiz stays open
-- @pass SQ_RUNG      lit, the rung answers nothing; every country a company may found under has its capital in an open square
-- @pass SQ_DARK      dark, no square refuses a sail, a trade, an HQ or a plan, and the rung judges again
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_uid constant uuid := '00000000-0573-4000-8000-0000000275a1';
  v_a uuid; v_fa uuid; v_m uuid; v_fm uuid; v_r jsonb; v_msg text; v_good uuid; v_t0 timestamptz; v_dark_ms numeric; v_lit_ms numeric; v_bd_ms numeric; v_bl_ms numeric;
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_ten uuid := (select p.id from public.ports p where p.code = 'TEN' and p.kind = 'HARBOUR');
  v_cad uuid := (select p.id from public.ports p where p.code = 'CAD' and p.kind = 'HARBOUR');
  v_routes jsonb := (select jsonb_agg(jsonb_build_array('LIS', p.code) order by p.code) from public.ports p where p.kind = 'HARBOUR');
begin
  update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'fleet_jobs_enabled', 'quiet_seas_enabled', 'hq_cities_enabled');
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  v_a := public.new_house(c_uid, 'Casa Regra 275', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
  perform cmd.assume_identity(c_uid);
  select pg.good_id into v_good from public.port_goods pg where pg.port_id = v_ten and public.port_offers(v_ten, pg.good_id) order by pg.good_id limit 1;

  -- the board's tags, timed dark (a route from Lisbon to every harbour)
  v_t0 := clock_timestamp();
  perform public.sea_routes(v_fa, public.title_level(v_a), public.fleet_wave(v_fa), v_routes);
  v_dark_ms := round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  perform world.good_board(v_good, v_fa, null, null);
  v_t0 := clock_timestamp();
  perform world.good_board(v_good, v_fa, null, null);
  v_bd_ms := round(extract(epoch from clock_timestamp() - v_t0) * 1000);

  update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';

  -- ── SAIL ──
  v_r := voyage.sail_refusal(v_fa, v_ten, null, 700, jsonb_build_array(jsonb_build_array(38.7, -9.4), jsonb_build_array(28.5, -16.2)));
  if v_r #>> '{figures,square}' is distinct from 'N15W030' or v_r ->> 'code' is distinct from 'E_SEA_CLOSED' then
    raise exception 'SQ_SAIL: Tenerife %', v_r;
  end if;
  v_msg := v_r ->> 'sentence';
  v_r := voyage.sail_refusal(v_fa, v_cad, null, 900, '[[38.7, -9.4], [29.0, -12.0], [36.4, -6.4]]'::jsonb);
  if v_r #>> '{figures,square}' is distinct from 'N15W015' then
    raise exception 'SQ_SAIL: a course through 29N %', v_r;
  end if;
  v_r := voyage.sail_refusal(v_fa, v_cad, null, 150, public.sea_course(v_lis, v_cad));
  if v_r -> 'figures' ? 'square' or public.sea_course(v_lis, v_cad) is null then
    raise exception 'SQ_SAIL: Lisbon to Cadiz on its stored course refused by a square %', v_r;
  end if;
  raise notice 'PASS: SQ_SAIL - Tenerife: "%"; a course through 29N refused by N15W015; Lisbon to Cadiz: %', v_msg, coalesce(v_r ->> 'code', 'open');

  -- ── TRADE ── (her fleet docked at Tenerife)
  update public.fleets set port_id = v_ten, lat = null, lon = null, status = 'DOCKED' where id = v_fa;
  v_msg := null;
  begin perform cmd.do_buy(v_fa, jsonb_build_object('good', v_good, 'qty', 1)); exception when others then v_msg := sqlerrm; end;
  if v_msg is null or v_msg not like 'E_SEA_CLOSED:%' then raise exception 'SQ_TRADE: buy %', v_msg; end if;
  v_msg := null;
  begin perform cmd.do_sell(v_fa, jsonb_build_object('good', v_good, 'qty', 1)); exception when others then v_msg := sqlerrm; end;
  if v_msg is null or v_msg not like 'E_SEA_CLOSED:%' then raise exception 'SQ_TRADE: sell %', v_msg; end if;
  v_r := cmd.sell_stored(v_ten, v_good, null, true);
  if v_r ->> 'error_code' is distinct from 'E_SEA_CLOSED' then raise exception 'SQ_TRADE: storage sale %', v_r; end if;
  v_r := public.hq_open_refusal(v_a, v_ten);
  if v_r #>> '{figures,square}' is distinct from 'N15W030' then raise exception 'SQ_TRADE: HQ %', v_r; end if;
  -- a merchant at Tenerife is never asked
  select pl.id, f.id into v_m, v_fm from public.players pl join public.fleets f on f.player_id = pl.id where pl.is_npc order by f.id limit 1;
  if v_fm is not null then
    update public.fleets set port_id = v_ten, lat = null, lon = null, status = 'DOCKED' where id = v_fm;
    v_msg := null;
    begin perform cmd.do_buy(v_fm, jsonb_build_object('good', v_good, 'qty', 1)); exception when others then v_msg := sqlerrm; end;
    if v_msg like 'E_SEA_CLOSED:%' then raise exception 'SQ_TRADE: a merchant refused by a square'; end if;
  end if;
  raise notice 'PASS: SQ_TRADE - at Tenerife a buy, a sale, a storage sale and an HQ refused by N15W030; a merchant: %', coalesce(v_msg, 'bought');
  update public.fleets set port_id = v_lis, lat = null, lon = null, status = 'DOCKED' where id = v_fa;

  -- ── PLAN ──
  v_r := world.route_legs(v_fa, '[{"from": "LIS", "to": "TEN"}, {"from": "LIS", "to": "CAD"}]'::jsonb);
  if v_r #>> '{legs,0,shut,figures,square}' is distinct from 'N15W030' or v_r #> '{legs,1,shut,figures}' ? 'square' then
    raise exception 'SQ_PLAN: route legs %', v_r;
  end if;
  perform world.good_board(v_good, v_fa, null, null);
  v_t0 := clock_timestamp();
  v_r := world.good_board(v_good, v_fa, null, null);
  v_bl_ms := round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  if (select e #>> '{sea,refusal,figures,square}' from jsonb_array_elements(v_r -> 'buy') e where e ->> 'port' = 'TEN') is distinct from 'N15W030'
     or exists (select 1 from jsonb_array_elements(v_r -> 'buy') e where e ->> 'port' = 'TEN' and jsonb_typeof(e -> 'miles') = 'number') then
    raise exception 'SQ_PLAN: the board''s Tenerife row %', (select e from jsonb_array_elements(v_r -> 'buy') e where e ->> 'port' = 'TEN');
  end if;
  if exists (select 1 from voyage.reach_passage(v_a, v_fa, v_lis, null) r where r.nm is not null and r.code = 'TEN')
     or not exists (select 1 from voyage.reach_passage(v_a, v_fa, v_lis, null) r where r.nm is not null and r.code = 'CAD') then
    raise exception 'SQ_PLAN: the passages';
  end if;
  v_t0 := clock_timestamp();
  v_r := public.sea_routes(v_fa, public.title_level(v_a), public.fleet_wave(v_fa), v_routes);
  v_lit_ms := round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  raise notice 'PASS: SQ_PLAN - a leg to Tenerife and the board''s Tenerife row refused by N15W030, no passage reaches it; routes from Lisbon to every harbour: % shut by a square, tags read in % ms dark and % ms lit; a goods board % ms dark, % ms lit',
    (select count(*) from jsonb_array_elements(v_r) e where e #> '{refusal,figures}' ? 'square'), v_dark_ms, v_lit_ms, v_bd_ms, v_bl_ms;

  -- ── RUNG ──
  if public.sea_open_rung() is not null or public.sea_open_rung(true) is not null then
    raise exception 'SQ_RUNG: lit, the rung is read';
  end if;
  if exists (select 1 from public.nations n join public.ports p on p.code = n.capital_port_code and p.kind = 'HARBOUR'
              where public.nation_joinable(n.id) and public.nation_in_europe(n.id) and public.square_shut(public.harbour_square(p.id))) then
    raise exception 'SQ_RUNG: a company may be founded with her capital in a shut square';
  end if;
  raise notice 'PASS: SQ_RUNG - lit, the rung answers nothing; every capital a company may found at is in an open square';

  -- ── DARK ──
  update public.world_config set value = 'false'::jsonb where key = 'map_squares_on';
  update public.fleets set port_id = v_ten, lat = null, lon = null, status = 'DOCKED' where id = v_fa;
  v_msg := null;
  begin perform cmd.do_buy(v_fa, jsonb_build_object('good', v_good, 'qty', 1)); exception when others then v_msg := sqlerrm; end;
  if v_msg like 'E_SEA_CLOSED:%' or public.hq_open_refusal(v_a, v_ten) -> 'figures' ? 'square'
     or voyage.sail_refusal(v_fa, v_cad, null, 900, '[[28.5, -16.2], [29.0, -12.0], [36.4, -6.4]]'::jsonb) -> 'figures' ? 'square'
     or public.sea_routes(v_fa, public.title_level(v_a), public.fleet_wave(v_fa), '[["LIS", "TEN"]]'::jsonb) #> '{0,refusal,figures}' ? 'square'
     or public.sea_open_rung() is distinct from 1 then
    raise exception 'SQ_DARK: a square refuses dark, or the rung is not read (%)', v_msg;
  end if;
  raise notice 'PASS: SQ_DARK - no square refuses; the rung is 1; a buy at Tenerife: %', coalesce(v_msg, 'bought');
end $p$;
