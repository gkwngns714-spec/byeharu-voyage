-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 260 - RARER PIRATES, REAL UPKEEP, AND A TAX BY CITY  (migration 0565; owner row 403: "home waters safe for a new company's first
--             hours; raid odds halved; a ransom never more than one trip's profit; wages and stores x3" and "5-25% of profit set by each
--             city, bigger/foreign higher, halved at HQ and home nation, shown on the bill before selling")
--
--   Played through the doors: a dry run and a real sale at her HQ city (cmd.preview, cmd.issue_lines 'SELL'), the days of a real voyage
--   (voyage.depart, voyage.hazard_roll), a named pirate's pick (public.raid_spares_fleet), the Pay price and a paid ransom.
--
-- @pass CT_TAX      lit, the dry run says the tax before the press and the sale pays exactly it: round(profit x half her HQ city's own rate), a TAX row to the city; a good that cost nothing is taxed on the whole sale
-- @pass CT_CITIES   lit, a bigger city asks more, a foreign city + 10 points and never above 25 %, her own country half; a merchant house and the dark world are as before
-- @pass CT_UPKEEP   lit, her daily wage and her stores price are x3; a merchant's are not
-- @pass CT_SAFE     every PIRATES day of a voyage that sailed in her first six hours passes her by in her home sea; dark none does
-- @pass CT_HALF     past her first hours a PIRATES day passes her by exactly when the day's fourth stream is under 0.5, and about half of 200 named pirates pass her over, each the same at every look
-- @pass CT_RANSOM   on a voyage, Pay and a paid ransom are no more than her trip's profit; dark it is ransom_share of the cargo at cost
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0565-4000-8000-0000000002a1';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_set   uuid := (select p.id from public.ports p where p.code = 'SET' and p.kind = 'HARBOUR');
  v_la    record;
  v_sa    record;
  v_a     uuid;
  v_f     uuid;
  v_nat   uuid;
  v_npc   uuid;
  v_nf    uuid;
  v_g     record;
  v_g0    record;
  v_own   numeric;
  v_rate  numeric;
  v_r0    numeric;
  v_n0    numeric;
  v_d     jsonb;
  v_r     jsonb;
  v_ev    jsonb;
  v_port  uuid;
  v_big   record;
  v_w0    numeric;
  v_s0    bigint;
  v_nw0   numeric;
  v_ns0   bigint;
  v_voy   uuid;
  v_days  int;
  v_dark  int;
  v_home  uuid;
  v_n     int;
  v_m     int;
  v_bad   int;
  v_bid   numeric;
  v_tp    bigint;
  v_p     bigint;
  v_pd    bigint;
  v_paid  bigint;
begin
  select a.roadstead_lat as lat, a.roadstead_lon as lon into v_la from public.sea_reaches a where a.port_id = v_lis;
  select a.roadstead_lat as lat, a.roadstead_lon as lon into v_sa from public.sea_reaches a where a.port_id = v_set;
  if v_la.lat is null or v_sa.lat is null then
    raise exception 'PROOF 260 FAIL: Lisbon or Setubal has no roadstead in this world: the scene proves nothing';
  end if;
  v_a := public.new_house(c_a, 'Casa do Custo 260', 'PRT');
  select f.id into v_f from public.fleets f where f.player_id = v_a;
  select pl.nation_id into v_nat from public.players pl where pl.id = v_a;
  select x.id into v_npc from public.players x where x.is_npc order by x.id limit 1;
  select n.fleet_id into v_nf from public.npc_fleets n order by n.fleet_id limit 1;
  update public.world_config set value = 'true'::jsonb where key = 'city_treasury_enabled';
  update public.world_config set value = 'false'::jsonb where key = 'influence_enabled';   -- no mayor in the scene: a city's rate is its size's
  perform public.treasury_post(v_lis, 'BUY', 10000000, null, null);   -- the city can pay for the scene's sales
  -- two goods Lisbon buys: one she paid for, one that cost her nothing
  select g.id, g.code, (select pr.bid from world.price(v_lis, g.id) pr) as bid into v_g
    from public.port_goods pg join public.goods g on g.id = pg.good_id
   where pg.port_id = v_lis and not public.culture_refuses((select p.culture from public.ports p where p.id = v_lis), g.culture_mask)
     and (select pr.bid from world.price(v_lis, g.id) pr) >= 20
   order by g.code limit 1;
  select g.id, g.code into v_g0
    from public.port_goods pg join public.goods g on g.id = pg.good_id
   where pg.port_id = v_lis and g.id <> v_g.id and not public.culture_refuses((select p.culture from public.ports p where p.id = v_lis), g.culture_mask)
     and (select pr.bid from world.price(v_lis, g.id) pr) >= 20
   order by g.code limit 1;
  if v_g.id is null or v_g0.id is null then
    raise exception 'PROOF 260 FAIL: Lisbon buys no two goods at 20 or more';
  end if;
  update public.ships s set cargo = jsonb_build_object(v_g.code, 4, v_g0.code, 4), cargo_basis = jsonb_build_object(v_g.code, floor(v_g.bid / 2), v_g0.code, 0)
   where s.fleet_id = v_f and s.is_flagship;
  perform cmd.assume_identity(c_a);
  v_r0 := world.tax_rate(v_lis, v_a);
  v_n0 := case when v_npc is not null then world.tax_rate(v_lis, v_npc) end;

  -- ── CT_TAX ──
  update public.world_config set value = 'true'::jsonb where key = 'city_tax_by_profit_enabled';
  v_own := 0.05 + ((select p.size_tier from public.ports p where p.id = v_lis) - 1) * 0.025;
  v_rate := world.tax_rate(v_lis, v_a);
  if world.tax_rate(v_lis) <> v_own or v_rate <> public.trade_tax_cut(v_a, v_own / 2) or v_rate <= 0 then
    raise exception 'PROOF 260 FAIL: her HQ city does not ask half its own rate: own %, posted %, hers %', v_own, world.tax_rate(v_lis), v_rate;
  end if;
  v_d := cmd.preview(v_f, format('SELL %s 4', v_g.code));
  if (v_d->>'ok')::boolean is not true or (v_d #>> '{estimate,profit}')::numeric <= 0
     or (v_d #>> '{estimate,tax}')::numeric <> round((v_d #>> '{estimate,profit}')::numeric * v_rate)
     or (v_d #>> '{estimate,profit}')::numeric <> (v_d #>> '{estimate,total}')::numeric - (v_d #>> '{estimate,cost}')::numeric then
    raise exception 'PROOF 260 FAIL: the dry run does not say the tax on the profit at her rate (%): %', v_rate, v_d;
  end if;
  v_r := cmd.issue_lines(v_f, jsonb_build_array(jsonb_build_object('text', format('SELL %s 4', v_g.code))), null);
  select e.payload into v_ev from public.events e where e.player_id = v_a and e.kind = 'SOLD' and e.payload->>'good' = (select g.name from public.goods g where g.id = v_g.id);
  if v_ev is null or (v_ev->>'tax')::numeric <> (v_d #>> '{estimate,tax}')::numeric or (v_ev->>'tax')::numeric <> round((v_ev->>'profit')::numeric * v_rate)
     or (select coalesce(sum(l.ducats_delta), 0) from public.ledger l where l.player_id = v_a and l.kind = 'TAX') <> -(v_ev->>'tax')::numeric then
    raise exception 'PROOF 260 FAIL: the sale did not pay the tax the dry run said: % / % / %', left(v_r::text, 300), v_ev, v_d -> 'estimate';
  end if;
  v_p := (v_ev->>'tax')::bigint;
  v_r := cmd.issue_lines(v_f, jsonb_build_array(jsonb_build_object('text', format('SELL %s 4', v_g0.code))), null);
  select e.payload into v_ev from public.events e where e.player_id = v_a and e.kind = 'SOLD' and e.payload->>'good' = (select g.name from public.goods g where g.id = v_g0.id);
  if v_ev is null or (v_ev->>'cost')::numeric <> 0 or (v_ev->>'profit')::numeric <> (v_ev->>'total')::numeric
     or (v_ev->>'tax')::numeric <> round((v_ev->>'total')::numeric * v_rate) or (v_ev->>'tax')::numeric <= 0 then
    raise exception 'PROOF 260 FAIL: a good that cost nothing is not taxed on the whole sale: % / %', left(v_r::text, 300), v_ev;
  end if;
  raise notice 'PASS: CT_TAX — Lisbon''s own rate % %%, hers (HQ) % %% (before % %%): the dry run and the sale both tax % on a bought good; a free good pays % on a sale of %',
    round(v_own * 100, 2), round(v_rate * 100, 2), round(v_r0 * 100, 2), v_p, v_ev->>'tax', v_ev->>'total';

  -- ── CT_CITIES ──
  select min(public.city_tax_own(p.id)) as lo, max(public.city_tax_own(p.id)) as hi,
         bool_and(public.city_tax_own(p.id) = 0.05 + (p.size_tier - 1) * 0.025) as by_size, count(distinct p.size_tier) as tiers
    into v_big from public.ports p where p.kind = 'HARBOUR';
  if not v_big.by_size or v_big.lo < 0.05 or v_big.hi > 0.15 or (v_big.tiers > 1 and v_big.hi <= v_big.lo) then
    raise exception 'PROOF 260 FAIL: a city''s own rate is not 5 %% + 2.5 points a size tier: %', to_jsonb(v_big);
  end if;
  select count(*), count(*) filter (where world.tax_rate(p.id, v_a) <> public.trade_tax_cut(v_a, least(0.25, public.city_tax_own(p.id) + 0.10))
                                       or world.tax_rate(p.id, v_a) > 0.25 or world.tax_rate(p.id, v_a) <= public.city_tax_own(p.id))
    into v_n, v_bad
    from (select q.id from public.ports q where q.kind = 'HARBOUR' and not public.port_is_free(q.id) and public.port_nation(q.id) is not null
             and public.port_nation(q.id) is distinct from v_nat order by q.code limit 25) p;
  select count(*), count(*) filter (where world.tax_rate(p.id, v_a) <> public.trade_tax_cut(v_a, public.city_tax_own(p.id) / 2))
    into v_m, v_days
    from (select q.id from public.ports q where q.kind = 'HARBOUR' and not public.port_is_free(q.id) and public.port_nation(q.id) is not distinct from v_nat order by q.code limit 25) p;
  if v_n = 0 or v_bad <> 0 or v_days <> 0 then
    raise exception 'PROOF 260 FAIL: of % foreign cities % do not ask their rate + 10 points; of % of her own country % do not ask half', v_n, v_bad, v_m, v_days;
  end if;
  if v_npc is not null and (public.city_tax(v_lis, v_npc) is not null or world.tax_rate(v_lis, v_npc) <> v_n0) then
    raise exception 'PROOF 260 FAIL: lit, a merchant house does not pay as before';
  end if;
  update public.world_config set value = 'false'::jsonb where key = 'city_tax_by_profit_enabled';
  if world.tax_rate(v_lis, v_a) <> v_r0 or public.city_tax(v_lis, v_a) is not null then
    raise exception 'PROOF 260 FAIL: dark, her rate is not what it was';
  end if;
  raise notice 'PASS: CT_CITIES — own rates % to % %% by size; % foreign cities ask + 10 points (25 %% at most), % of her own country half; a merchant house and the dark world as before',
    round(v_big.lo * 100, 2), round(v_big.hi * 100, 2), v_n, v_m;

  -- ── CT_UPKEEP ──
  v_w0 := public.fleet_wage(v_f, false);
  v_s0 := public.stores_cost(v_a, 30, 20);
  v_nw0 := case when v_nf is not null then public.fleet_wage(v_nf, false) end;
  v_ns0 := case when v_npc is not null then public.stores_cost(v_npc, 30, 20) end;
  update public.world_config set value = 'true'::jsonb where key = 'upkeep_real_enabled';
  if v_w0 <= 0 or v_s0 <= 0 or abs(public.fleet_wage(v_f, false) - 3 * v_w0) > 0.001 or abs(public.stores_cost(v_a, 30, 20) - 3 * v_s0) > 2
     or abs(public.fleet_wage(v_f, true) / nullif(public.fleet_wage(v_f, false), 0) - public.wc_num('short_rations_wage_mult')) > 0.001
     or (v_nf is not null and public.fleet_wage(v_nf, false) <> v_nw0) or (v_npc is not null and public.stores_cost(v_npc, 30, 20) <> v_ns0) then
    raise exception 'PROOF 260 FAIL: lit, her upkeep is not x3 or a merchant''s moved: wage % from %, stores % from %', public.fleet_wage(v_f, false), v_w0, public.stores_cost(v_a, 30, 20), v_s0;
  end if;
  raise notice 'PASS: CT_UPKEEP — her wage a day % from %, 30 t water + 20 t food % from %; a merchant''s wage % and stores % unmoved',
    public.fleet_wage(v_f, false), v_w0, public.stores_cost(v_a, 30, 20), v_s0, v_nw0, v_ns0;
  update public.world_config set value = 'false'::jsonb where key = 'upkeep_real_enabled';

  -- ── CT_SAFE: a real voyage out of her home port, with the sea at its most hazardous so there are PIRATES days to read ──
  update public.world_config set value = to_jsonb(1) where key = 'hazard_p_max';
  update public.world_config set value = '0.5'::jsonb where key = 'raid_company_pass';   -- 0586 set the knob to 1 (every raid passes her by); this proof proves 0565's rule at 0565's own figure
  update public.seas set hazard_base = 0.05, danger_level = 5;
  update public.fleets f set status = 'DOCKED', port_id = v_lis, lat = null, lon = null, busy_until = null, ready_at = null where f.id = v_f;
  v_voy := voyage.depart(v_f, voyage.segments_from_course(jsonb_build_array(jsonb_build_array(v_la.lat, v_la.lon), jsonb_build_array(v_sa.lat, v_sa.lon))), v_lis, v_set, now());
  -- a long way to go, so the voyage has days to roll: her frozen legs made 6000 times as long and as hazardous as a leg can be
  update public.voyages v set total_nm = v.total_nm * 6000,
         path = (select jsonb_agg(e || jsonb_build_object('hazard_mult', 5, 'nm', (e->>'nm')::numeric * 6000) order by i) from jsonb_array_elements(v.path) with ordinality x(e, i))
   where v.id = v_voy;
  perform voyage.recompute_eta(v_voy);
  v_days := voyage.total_days(v_voy);
  select p.sea_id into v_home from public.ports p where p.id = public.home_port_of(v_a);
  create temp table days_260 on commit drop as
    select g.d, h.occurred, h.kind, (voyage.leg_at_day(v_voy, g.d)->>'sea_id')::uuid as sea, voyage.rng(v_voy, g.d, 'spare') as coin
      from generate_series(1, v_days) g(d) cross join lateral voyage.hazard_roll(v_voy, g.d) h;
  select count(*) filter (where t.kind = 'PIRATES'), count(*) filter (where t.kind = 'PIRATES' and t.sea = v_home) into v_dark, v_n from days_260 t;
  if v_days < 3 or v_dark < 3 or v_n < 1 then
    raise exception 'PROOF 260 FAIL: the scene has no PIRATES days to spare (% days, % PIRATES, % in her home sea)', v_days, v_dark, v_n;
  end if;
  update public.world_config set value = 'true'::jsonb where key = 'raids_softened_enabled';
  select count(*) filter (where h.kind = 'PIRATES' and t.sea = v_home),
         count(*) filter (where (t.kind = 'PIRATES') is not true and (h.occurred is distinct from t.occurred or h.kind is distinct from t.kind))
    into v_m, v_bad
    from days_260 t cross join lateral voyage.hazard_roll(v_voy, t.d) h;
  if v_m <> 0 or v_bad <> 0 then
    raise exception 'PROOF 260 FAIL: in her first hours % PIRATES day(s) still find her in her home sea; % other day(s) moved', v_m, v_bad;
  end if;
  raise notice 'PASS: CT_SAFE — a voyage of % days out of Lisbon: dark % PIRATES days (% in her home sea); lit, in her first six hours, none in her home sea; no other day moved', v_days, v_dark, v_n;

  -- ── CT_HALF ──
  update public.players pl set created_at = now() - interval '7 hours' where pl.id = v_a;
  select count(*) filter (where h.kind = 'PIRATES'), count(*) filter (where coalesce(h.kind = 'PIRATES', false) <> coalesce(t.kind = 'PIRATES' and t.coin >= 0.5, false))
    into v_m, v_bad
    from days_260 t cross join lateral voyage.hazard_roll(v_voy, t.d) h;
  if v_bad <> 0 or v_m <> (select count(*) from days_260 t where t.kind = 'PIRATES' and t.coin >= 0.5) then
    raise exception 'PROOF 260 FAIL: past her first hours, % day(s) are not spared exactly by the day''s fourth stream', v_bad;
  end if;
  select count(*) filter (where public.raid_spares_fleet(v_f, md5('p260:' || i)::uuid, now())),
         count(*) filter (where public.raid_spares_fleet(v_f, md5('p260:' || i)::uuid, now()) is distinct from public.raid_spares_fleet(v_f, md5('p260:' || i)::uuid, now() + interval '3 minutes'))
    into v_n, v_bad from generate_series(1, 200) i;
  if v_n < 70 or v_n > 130 or v_bad <> 0 or (v_nf is not null and public.raid_spares_fleet(v_nf, md5('p260:1')::uuid, now())) then
    raise exception 'PROOF 260 FAIL: % of 200 named pirates pass her over (about half is the rule); % change their mind at a second look', v_n, v_bad;
  end if;
  raise notice 'PASS: CT_HALF — past her first hours % of % PIRATES days still find her, each spared day by the fourth stream under 0.5; % of 200 named pirates pass her over, each the same at every look',
    v_m, v_dark, v_n;

  -- ── CT_RANSOM: on that voyage, a cargo with little profit in it at her destination ──
  select g.id, g.code, (select pr.bid from world.price(v_set, g.id) pr) as bid into v_g
    from public.port_goods pg join public.goods g on g.id = pg.good_id
   where pg.port_id = v_set and (select pr.bid from world.price(v_set, g.id) pr) >= 20 order by g.code limit 1;
  if v_g.id is null or public.wc_num('ransom_share') <= 0 then
    raise exception 'PROOF 260 FAIL: Setubal buys nothing at 20 or more, or there is no ransom share';
  end if;
  update public.ships s set cargo = jsonb_build_object(v_g.code, 100), cargo_basis = jsonb_build_object(v_g.code, round(v_g.bid * 0.98, 2)) where s.fleet_id = v_f and s.is_flagship;
  v_pd := public.ransom_take(public.fleet_stock_at_cost(v_f));
  v_tp := public.trip_profit(v_f, v_set);
  v_p := public.raid_price(v_f);
  if v_tp <> round(100 * (v_g.bid - round(v_g.bid * 0.98, 2))) or v_p > greatest(v_tp, 1) or v_p < 1 or v_p >= v_pd then
    raise exception 'PROOF 260 FAIL: Pay (%) is not held to her trip''s profit (%); the cargo at cost asks %', v_p, v_tp, v_pd;
  end if;
  update public.players pl set ducats = 1000000 where pl.id = v_a;
  v_paid := public.raid_ransom(null, v_a, public.ransom_basis(v_f));
  if v_paid > greatest(v_tp, 1) or (public.raid_payee(null) is not null and v_paid <> v_p)
     or (select coalesce(sum(l.ducats_delta), 0) from public.ledger l where l.player_id = v_a and l.kind = 'RANSOM') <> -v_paid then
    raise exception 'PROOF 260 FAIL: the ransom paid (%) is not the Pay price (%) or is more than her trip''s profit (%)', v_paid, v_p, v_tp;
  end if;
  update public.world_config set value = 'false'::jsonb where key = 'raids_softened_enabled';
  if public.raid_price(v_f) <> v_pd or (select count(*) from days_260 t cross join lateral voyage.hazard_roll(v_voy, t.d) h where h.kind is distinct from t.kind) <> 0 then
    raise exception 'PROOF 260 FAIL: dark, Pay is not ransom_share of the cargo at cost, or a day''s roll is not what it was';
  end if;
  raise notice 'PASS: CT_RANSOM — a cargo that cost % with % of profit in it at Setubal: Pay % and paid % (lit), % dark', public.fleet_stock_at_cost(v_f), v_tp, v_p, v_paid, v_pd;
end
$p$;
