-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 247 - ONLY EUROPE FOR NOW  (migration 0541; docs/dev-log/2026-12-02-europe-only.md)
--
--   The boundary (world_config seas_open_rung = 1) as a company meets it, lit and dark, and the move home. Companies of its own; nothing asks a price, a die or the
--   world's age. Rolled back by proof.mjs.
--
-- @pass EO_KNOB      the knob reads 1, the seas are judged (lit or dark), the top rung is her home rank's
-- @pass EO_ANY_LEVEL lit and dark, a level-1 barca is refused Accra and Acapulco "closed for now"; the rule itself at level 11 with the strongest hull, lying in
--                    Africa's rank, is refused Africa and not Biscay
-- @pass EO_EUROPE    lit, every European harbour is open or shut from Lisbon exactly as at the knob 8, and the pathfinder reaches the same harbours of Europe
-- @pass EO_HOME      lit and dark, a barca at Acapulco may sail home to Lisbon and not to Manila
-- @pass EO_MERCHANT  the merchants' floors and the rule for a merchant answer the same at the knob 1 and 8
-- @pass EO_KNOB8     at the knob 8 there is no boundary: the gate is the switch alone, and Accra is answered as the switch answers it
-- @pass EO_MOVE      company_bring_home: a fleet in port and one at sea come home whole, one in battle stays, twice is once
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  v_a uuid; v_fa uuid; v_voy uuid; v_r jsonb; v_lit boolean; v_bad text; v_n int; v_cargo numeric; v_purse bigint; v_m1 text; v_m8 text;
  v_lis uuid := (select id from public.ports where code = 'LIS'); v_aca uuid := (select id from public.ports where code = 'ACA');
  v_acc uuid := (select id from public.ports where code = 'ACC'); v_mnl uuid := (select id from public.ports where code = 'MNL');
begin
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  v_a := public.new_house('00000000-0541-4000-8000-0000000002a1', 'Casa Europa 247', 'PRT');
  select id into v_fa from public.fleets where player_id = v_a;
  update public.ships s set crew = c.crew_required, water_t = 1000, food_t = 1000 from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;

  -- ── EO_KNOB ──
  update public.world_config set value = 'false'::jsonb where key = 'sea_conditions_bite';
  if public.sea_open_rung() <> 1 or public.sea_open_rung(true) <> 8 or not public.seas_judged() then
    raise exception 'PROOF 247 FAIL: the knob: % % %', public.sea_open_rung(), public.sea_open_rung(true), public.seas_judged();
  end if;
  raise notice 'PASS: EO_KNOB - seas_open_rung 1, the seas judged with the switch dark, home rank exempt (8)';

  -- ── EO_ANY_LEVEL, EO_HOME (lit and dark) ──
  for v_lit in select unnest(array[true, false]) loop
    update public.world_config set value = to_jsonb(v_lit) where key = 'sea_conditions_bite';
    update public.fleets set port_id = v_lis where id = v_fa;
    for v_r in select public.passage_gate(v_a, v_fa, null, d, public.sea_course(v_lis, d)) from unnest(array[v_acc, v_aca]) d loop
      if v_r is null or v_r->>'code' <> 'E_SEA_CLOSED' or (v_r->'figures'->>'open_rung')::int <> 1 or v_r->>'sentence' not like '% closed for now.' then
        raise exception 'PROOF 247 FAIL: (lit %) beyond Europe: %', v_lit, v_r;
      end if;
    end loop;
    if public.sea_judge(11, 999, array['NOR-MAC'], 2, 999, 1, 999) is null or public.sea_judge(11, 999, array['BAY'], 2, 999, 1, 999) is not null then
      raise exception 'PROOF 247 FAIL: (lit %) the rule at level 11', v_lit;
    end if;
    update public.fleets set port_id = v_aca where id = v_fa;
    if public.passage_gate(v_a, v_fa, null, v_lis, public.sea_course(v_aca, v_lis)) is not null or public.passage_gate(v_a, v_fa, null, v_mnl, null) is null then
      raise exception 'PROOF 247 FAIL: (lit %) from Acapulco: home %, Manila %', v_lit, public.passage_gate(v_a, v_fa, null, v_lis, public.sea_course(v_aca, v_lis)),
        public.passage_gate(v_a, v_fa, null, v_mnl, null);
    end if;
  end loop;
  raise notice 'PASS: EO_ANY_LEVEL - lit and dark, Accra and Acapulco closed for now to level 1; the rule at level 11 lying in Africa: Africa closed, Biscay open';
  raise notice 'PASS: EO_HOME - lit and dark, from Acapulco Lisbon is open and Manila shut';

  -- ── EO_EUROPE (lit) ──
  update public.world_config set value = 'true'::jsonb where key = 'sea_conditions_bite';
  update public.fleets set port_id = v_lis where id = v_fa;
  create temp table eu247 (code text, knob int, shut boolean, beyond boolean, nm numeric) on commit drop;
  foreach v_n in array array[1, 8] loop
    update public.world_config set value = to_jsonb(v_n) where key = 'seas_open_rung';
    insert into eu247
    select p.code, v_n, g.r is not null, coalesce(g.r->'figures' ? 'open_rung', false), q.nm
      from public.ports p
      join public.sea_leg_asks a on a.from_port = p.id and a.to_port = p.id join public.sea_zones z on z.code = a.zones[1] and z.title_min = 1
      cross join lateral (select public.passage_gate(v_a, v_fa, null, p.id, public.sea_course(v_lis, p.id)) as r) g
      left join voyage.reach_passage(v_a, v_fa, v_lis, null) q on q.port_id = p.id
     where p.kind = 'HARBOUR' and p.id <> v_lis;
  end loop;
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  select string_agg(o.code, ' ') into v_bad from eu247 o join eu247 e on e.code = o.code and e.knob = 8
   where o.knob = 1 and (o.shut is distinct from e.shut or (o.nm is null) is distinct from (e.nm is null));
  if v_bad is not null then
    raise exception 'PROOF 247 FAIL: European harbours answered otherwise under the boundary: %', v_bad;
  end if;
  raise notice 'PASS: EO_EUROPE - % European harbours: % shut at the knob 1 and at 8 (% by a sea beyond Europe on the stored course), % reached by the pathfinder at both',
    (select count(*) from eu247 where knob = 1), (select count(*) from eu247 where knob = 1 and shut), (select count(*) from eu247 where knob = 1 and beyond),
    (select count(*) from eu247 where knob = 1 and nm is not null);

  -- ── EO_MERCHANT ──
  foreach v_n in array array[1, 8] loop
    update public.world_config set value = to_jsonb(v_n) where key = 'seas_open_rung';
    select md5(string_agg(q.fleet_id::text || ':' || to_jsonb(w)::text || ':' || coalesce(public.sea_judge(null, 12, (select array_agg(z.code) from public.sea_zones z), w.lie_title, w.lie_wave, w.home_title, w.home_wave)::text, '-'), ',' order by q.fleet_id))
      into v_bad
      from (select nf.fleet_id from public.npc_fleets nf order by nf.fleet_id limit 200) q cross join lateral public.npc_sea_floor(q.fleet_id) w;
    if v_n = 1 then v_m1 := v_bad; else v_m8 := v_bad; end if;
  end loop;
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  if v_m1 is distinct from v_m8 or v_m1 is null then
    raise exception 'PROOF 247 FAIL: a merchant is answered otherwise under the boundary';
  end if;
  raise notice 'PASS: EO_MERCHANT - 200 merchants'' floors and the rule for a merchant over every sea: the same at the knob 1 and 8';

  -- ── EO_KNOB8 ──
  update public.world_config set value = '8'::jsonb where key = 'seas_open_rung';
  update public.world_config set value = 'false'::jsonb where key = 'sea_conditions_bite';
  update public.fleets set port_id = v_lis where id = v_fa;
  if public.sea_open_rung() is not null or public.seas_judged() or public.passage_gate(v_a, v_fa, null, v_acc, null) is not null then
    raise exception 'PROOF 247 FAIL: at the knob 8, dark, a sea still refuses';
  end if;
  update public.world_config set value = 'true'::jsonb where key = 'sea_conditions_bite';
  v_r := public.passage_gate(v_a, v_fa, null, v_acc, null);
  if v_r is null or v_r->'figures' ? 'open_rung' or (v_r->'figures'->>'short_title')::boolean is not true then
    raise exception 'PROOF 247 FAIL: at the knob 8, lit, Accra is not refused by its level alone: %', v_r;
  end if;
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  raise notice 'PASS: EO_KNOB8 - no boundary at 8: dark nothing refuses, lit Accra asks level 2 as before (%)', v_r->>'sentence';

  -- ── EO_MOVE ──
  update public.fleets set port_id = v_aca where id = v_fa;
  v_voy := voyage.depart(v_fa, jsonb_build_array(jsonb_build_object('a', '[16.6,-100.2]'::jsonb, 'b', '[16.7,-99.95]'::jsonb, 'nm', voyage.fleet_speed(v_fa) * 1000, 'hazard_mult', 0,
             'sea_id', (select sea_id from public.ports where id = v_aca))), v_aca, (select id from public.ports where code = 'MZT'), now());
  v_cargo := public.fleet_stock_at_cost(v_fa);
  v_purse := (select ducats from public.players where id = v_a);
  v_r := public.company_bring_home(v_a);
  if (select port_id from public.fleets where id = v_fa) <> v_lis or (select status from public.fleets where id = v_fa) <> 'DOCKED'
     or (select status from public.voyages where id = v_voy) <> 'ABORTED' or public.fleet_stock_at_cost(v_fa) is distinct from v_cargo
     or (select ducats from public.players where id = v_a) <> v_purse or v_r->'fleets'->0->>'state' <> 'sea'
     or (select count(*) from public.events where player_id = v_a and kind = 'BROUGHT_HOME') <> 1 then
    raise exception 'PROOF 247 FAIL: at sea, brought home: %', v_r;
  end if;
  v_r := public.company_bring_home(v_a);
  if jsonb_array_length(v_r->'fleets') <> 0 or (select count(*) from public.events where player_id = v_a and kind = 'BROUGHT_HOME') <> 1 then
    raise exception 'PROOF 247 FAIL: twice is not once: %', v_r;
  end if;
  update public.fleets set port_id = v_aca, status = 'IN_BATTLE' where id = v_fa;
  v_r := public.company_bring_home(v_a);
  if (select port_id from public.fleets where id = v_fa) <> v_aca or v_r->'fleets'->0->>'state' <> 'battle' then
    raise exception 'PROOF 247 FAIL: a fleet in battle was moved: %', v_r;
  end if;
  raise notice 'PASS: EO_MOVE - at sea: her voyage ended, home at Lisbon, hold and purse unmoved, one event; again: nothing; in battle: left where she fights';
end $p$;
