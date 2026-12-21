-- ═══════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 280 - PIRATES PASS A COMPANY BY, AND HER COIN IS HERS TO READ  (migration 0586; the owner, 2026-12-21, launch decisions 6 and 7)
--
--   Two new companies of people at Lisbon, a probe pirate, and one of the world's merchants. With raids_softened_enabled lit in the
--   scene (as on production) and the knob as the chain leaves it. Its own companies; rolled back by proof.mjs.
--
-- @pass SAFE_PICK    a named pirate beside a company's ship at anchor does not choose her; with the knob at 0 he does (the knob is what
--                    spares her); with a merchant's ship beside them he takes the merchant (NPC against NPC stays)
-- @pass SAFE_DAYS    on a real voyage with PIRATES days in it, no day is a PIRATES day for her and no other day moves; with the knob
--                    at 0 every one of them finds her again
-- @pass FEED_OWN     world.money_feed serves each company her own ledger rows and never the other's, the cities' rows to both, and no
--                    ledger row to a caller with no company; it is for authenticated and not anon
-- @pass DOOR_ONE     the attack door refuses, to the letter alike, an id that is no fleet, another company's fleet, her own fleet and a
--                    merchant's fleet (the core, the press and the dry run); E_NOT_FOUND is not in the core; public.battle_open's wall stands
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_a   constant uuid := '00000000-0586-4000-8000-000000028001';
  c_b   constant uuid := '00000000-0586-4000-8000-000000028002';
  c_no  constant text := 'E_NOT_A_TARGET: that ship cannot be attacked';
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_set uuid := (select p.id from public.ports p where p.code = 'SET' and p.kind = 'HARBOUR');
  v_la  record;
  v_sa  record;
  v_a uuid; v_b uuid; v_fa uuid; v_fb uuid; v_pirp uuid; v_pir uuid; v_m uuid;
  v_t1 uuid; v_t0 uuid; v_t2 uuid;
  v_voy uuid; v_days int; v_dark int; v_lit int; v_bad int; v_back int;
  v_ra jsonb; v_rb jsonb; v_rn jsonb; v_na int; v_nb int; v_city int;
  v_tg uuid; v_err text; v_env jsonb; v_env0 jsonb; v_n int := 0;
begin
  if public.wc_num('raid_company_pass') is distinct from 1 then
    raise exception 'PROOF 280: 0586 is not in this world (raid_company_pass is %)', public.wc('raid_company_pass');
  end if;
  -- the third door (0477's early sighting, which does not ask public.raid_spares) is left dark by 0586: no departure is set, the step opens nothing
  if public.wc('early_sighting_enabled') is distinct from 'false'::jsonb or public.early_sighting_step(now()) is distinct from '{}'::jsonb
     or (select c.description from public.world_config c where c.key = 'early_sighting_enabled') not like '0586:%' then
    raise exception 'PROOF 280 FAIL: 0586 did not leave the early sighting dark (early_sighting_enabled is %)', public.wc('early_sighting_enabled');
  end if;
  select a.roadstead_lat as lat, a.roadstead_lon as lon into v_la from public.sea_reaches a where a.port_id = v_lis;
  select a.roadstead_lat as lat, a.roadstead_lon as lon into v_sa from public.sea_reaches a where a.port_id = v_set;
  if v_la.lat is null or v_sa.lat is null then
    raise exception 'PROOF 280 FAIL: Lisbon or Setubal has no roadstead in this world: the scene proves nothing';
  end if;
  v_a := public.new_house(c_a, 'Casa Guardada 280', 'PRT');
  v_b := public.new_house(c_b, 'Casa Vizinha 280', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  select f.id into v_fb from public.fleets f where f.player_id = v_b;
  select nf.fleet_id into v_m from public.npc_fleets nf
   where exists (select 1 from public.ships s where s.fleet_id = nf.fleet_id and s.durability > 0)
     and (select pl.nation_id from public.fleets f join public.players pl on pl.id = f.player_id where f.id = nf.fleet_id) is distinct from public.pirate_nation()
   order by nf.fleet_id limit 1;
  if v_m is null then
    raise exception 'PROOF 280 FAIL: no merchant with a hull in this world: NPC against NPC cannot be shown';
  end if;
  update public.world_config set value = 'true'::jsonb where key = 'raids_softened_enabled';   -- as on production (the owner's switch)
  update public.players pl set created_at = now() - interval '7 hours' where pl.id in (v_a, v_b);   -- past 0565's first hours: only the knob can spare her

  -- ── SAFE_PICK: a probe pirate and the company's ship at one point far out in the South Pacific ──
  insert into public.players (auth_uid, company_name, nation_id, ducats, is_npc) values (null, 'Lobos 280', public.pirate_nation(), 0, true) returning id into v_pirp;
  v_pir := public.form_fleet(v_pirp, 'Lobos 280', v_lis);
  perform public.commission_ship(v_pirp, v_pir, 'xebec', 'Lobos 280', true, true);
  update public.ships s set durability = (select b.durability from public.ship_base(s.id) b) where s.fleet_id in (v_fa, v_pir);
  update public.fleets f set status = 'ANCHORED', port_id = null, lat = -50.0, lon = -140.0, busy_until = null, ready_at = null where f.id in (v_fa, v_pir);
  v_t1 := public.raid_target(v_pir, now());
  update public.world_config set value = '0'::jsonb where key = 'raid_company_pass';
  v_t0 := public.raid_target(v_pir, now());
  update public.world_config set value = '1'::jsonb where key = 'raid_company_pass';
  if v_t1 is not null or v_t0 is distinct from v_fa then
    raise exception 'PROOF 280 FAIL: beside a company''s ship the pirate chose % with the knob at 1 (wanted nobody) and % at 0 (wanted her, %)', v_t1, v_t0, v_fa;
  end if;
  update public.fleets f set status = 'ANCHORED', port_id = null, lat = -50.0, lon = -140.0, busy_until = null, ready_at = null where f.id = v_m;
  v_t2 := public.raid_target(v_pir, now());
  if v_t2 is distinct from v_m or public.fleet_kind(v_m) <> 'MERCHANT' or public.raid_spares_fleet(v_m, v_pir, now()) then
    raise exception 'PROOF 280 FAIL: with a merchant beside them the pirate chose % (wanted the merchant %): NPC against NPC must stay', v_t2, v_m;
  end if;
  raise notice 'PASS: SAFE_PICK — the knob at 1: the pirate beside her chooses nobody; at 0 he chooses her; with a merchant''s ship there he takes the merchant';

  -- ── SAFE_DAYS: a real voyage out of Lisbon, the sea at its most hazardous so there are PIRATES days to read ──
  update public.world_config set value = 'false'::jsonb where key = 'raids_softened_enabled';
  update public.world_config set value = to_jsonb(1) where key = 'hazard_p_max';
  update public.seas set hazard_base = 0.05, danger_level = 5;
  update public.fleets f set status = 'DOCKED', port_id = v_lis, lat = null, lon = null, busy_until = null, ready_at = null where f.id = v_fa;
  v_voy := voyage.depart(v_fa, voyage.segments_from_course(jsonb_build_array(jsonb_build_array(v_la.lat, v_la.lon), jsonb_build_array(v_sa.lat, v_sa.lon))), v_lis, v_set, now());
  update public.voyages v set total_nm = v.total_nm * 6000,
         path = (select jsonb_agg(e || jsonb_build_object('hazard_mult', 5, 'nm', (e->>'nm')::numeric * 6000) order by i) from jsonb_array_elements(v.path) with ordinality x(e, i))
   where v.id = v_voy;
  perform voyage.recompute_eta(v_voy);
  v_days := voyage.total_days(v_voy);
  create temp table days_280 on commit drop as
    select g.d, h.occurred, h.kind from generate_series(1, v_days) g(d) cross join lateral voyage.hazard_roll(v_voy, g.d) h;
  select count(*) filter (where t.kind = 'PIRATES') into v_dark from days_280 t;
  if v_days < 3 or v_dark < 3 then
    raise exception 'PROOF 280 FAIL: the scene has no PIRATES days to spare (% days, % PIRATES)', v_days, v_dark;
  end if;
  update public.world_config set value = 'true'::jsonb where key = 'raids_softened_enabled';
  select count(*) filter (where h.kind = 'PIRATES'),
         count(*) filter (where (t.kind = 'PIRATES') is not true and (h.occurred is distinct from t.occurred or h.kind is distinct from t.kind))
    into v_lit, v_bad
    from days_280 t cross join lateral voyage.hazard_roll(v_voy, t.d) h;
  update public.world_config set value = '0'::jsonb where key = 'raid_company_pass';
  select count(*) filter (where h.kind = 'PIRATES') into v_back from days_280 t cross join lateral voyage.hazard_roll(v_voy, t.d) h;
  update public.world_config set value = '1'::jsonb where key = 'raid_company_pass';
  if v_lit <> 0 or v_bad <> 0 or v_back <> v_dark then
    raise exception 'PROOF 280 FAIL: of % PIRATES days % still find her with the knob at 1; % other day(s) moved; with the knob at 0 % find her (wanted all %)', v_dark, v_lit, v_bad, v_back, v_dark;
  end if;
  raise notice 'PASS: SAFE_DAYS — a voyage of % days with % PIRATES days: the knob at 1, none finds her and no other day moves; at 0, all % do', v_days, v_dark, v_back;

  -- ── FEED_OWN: each company pays Lisbon a coin of her own; the city's purse is lit and posts a row ──
  update public.world_config set value = 'true'::jsonb where key = 'city_treasury_enabled';
  perform public.treasury_post(v_lis, 'BUY', 1000, null, null);
  update public.players pl set ducats = greatest(pl.ducats, 1000) where pl.id in (v_a, v_b);
  perform public.pay_city(v_a, v_lis, 'TAX', 7, null);
  perform public.pay_city(v_b, v_lis, 'TAX', 9, null);
  select count(*) into v_na from public.ledger l where l.player_id = v_a and l.ducats_delta <> 0 and l.kind <> 'NPC_CARRIED';
  select count(*) into v_nb from public.ledger l where l.player_id = v_b and l.ducats_delta <> 0 and l.kind <> 'NPC_CARRIED';
  perform cmd.assume_identity(c_a);
  v_ra := world.money_feed(null, 200);
  perform cmd.assume_identity(c_b);
  v_rb := world.money_feed(null, 200);
  perform cmd.assume_identity(null);
  v_rn := world.money_feed(null, 200);
  select count(*) into v_city from jsonb_array_elements(v_ra -> 'moves') e where e ->> 'holder' = 'city' and e ->> 'key' like 'F%';
  if v_na < 2 or v_nb < 2 or v_na > 100 or v_nb > 100
     or (select count(*) from jsonb_array_elements(v_ra -> 'moves') e where e ->> 'key' like 'L%') <> v_na
     or (select count(*) from jsonb_array_elements(v_rb -> 'moves') e where e ->> 'key' like 'L%') <> v_nb
     or exists (select 1 from jsonb_array_elements(v_ra -> 'moves') e where e ->> 'key' like 'L%'
                 and ((e ->> 'own')::boolean is not true or e ->> 'who' <> 'Casa Guardada 280' or e ->> 'holder' <> 'company'))
     or exists (select 1 from jsonb_array_elements(v_rb -> 'moves') e where e ->> 'key' like 'L%'
                 and ((e ->> 'own')::boolean is not true or e ->> 'who' <> 'Casa Vizinha 280'))
     or not exists (select 1 from jsonb_array_elements(v_ra -> 'moves') e where e ->> 'kind' = 'TAX' and (e ->> 'delta')::bigint = -7 and (e ->> 'own')::boolean)
     or exists (select 1 from jsonb_array_elements(v_ra -> 'moves') e where (e ->> 'delta')::bigint = -9 and e ->> 'kind' = 'TAX')
     or v_ra::text like '%Casa Vizinha 280%' or v_rb::text like '%Casa Guardada 280%' or v_rn::text like '%Casa % 280%'
     or exists (select 1 from jsonb_array_elements(v_rn -> 'moves') e where e ->> 'key' like 'L%')
     or exists (select 1 from jsonb_array_elements(v_ra -> 'moves' || (v_rb -> 'moves') || (v_rn -> 'moves')) e where e ->> 'key' not like 'L%' and e ->> 'holder' <> 'city')
     or v_city < 1
     or not exists (select 1 from jsonb_array_elements(v_rn -> 'moves') e where e ->> 'holder' = 'city') then
    raise exception 'PROOF 280 FAIL: the feed is not each company''s own rows and the cities'': hers % of %, the other''s % of %, city rows %: %',
      (select count(*) from jsonb_array_elements(v_ra -> 'moves') e where e ->> 'key' like 'L%'), v_na,
      (select count(*) from jsonb_array_elements(v_rb -> 'moves') e where e ->> 'key' like 'L%'), v_nb, v_city, left(v_ra::text, 500);
  end if;
  if not has_function_privilege('authenticated', 'world.money_feed(timestamp with time zone,integer)', 'execute')
     or has_function_privilege('anon', 'world.money_feed(timestamp with time zone,integer)', 'execute')
     or (select p.provolatile from pg_proc p where p.oid = 'world.money_feed(timestamp with time zone,integer)'::regprocedure) <> 's' then
    raise exception 'PROOF 280 FAIL: the feed is not a STABLE read for authenticated alone';
  end if;
  raise notice 'PASS: FEED_OWN — the first company is served her % ledger row(s) and the second her %, neither the other''s name or coin; % city row(s) to each; a caller with no company gets the cities'' alone', v_na, v_nb, v_city;

  -- ── DOOR_ONE ──
  update public.world_config set value = 'true'::jsonb where key = 'attack_enabled';
  perform cmd.assume_identity(c_b);
  foreach v_tg in array array[gen_random_uuid(), v_fa, v_fb, v_m] loop
    v_err := null;
    begin
      perform public.attack_for(v_b, v_fb, v_tg, null, now());
    exception when others then
      v_err := sqlerrm;
    end;
    v_env := jsonb_build_array(cmd.attack(v_fb, v_tg), cmd.preview_attack(v_fb, v_tg));
    v_env0 := coalesce(v_env0, v_env);
    if v_err is distinct from c_no or v_env is distinct from v_env0 or v_env -> 0 ->> 'error_code' is distinct from 'E_NOT_A_TARGET'
       or v_env -> 1 ->> 'error_code' is distinct from 'E_NOT_A_TARGET' then
      raise exception 'PROOF 280 FAIL: target % of the four (no fleet, another company''s, her own, a merchant''s) is not refused as the first: % / %', v_n + 1, v_err, v_env;
    end if;
    v_n := v_n + 1;
  end loop;
  perform cmd.assume_identity(null);
  v_err := null;
  begin
    perform public.battle_open('ATTACK', v_fb, v_fa, now());
  exception when others then
    v_err := sqlerrm;
  end;
  if v_err is null or v_err not like 'E_HUMAN_TARGET:%'
     or (select p.prosrc from pg_proc p where p.oid = 'public.attack_for(uuid,uuid,uuid,integer,timestamp with time zone)'::regprocedure) like '%E_NOT_FOUND%'
     or exists (select 1 from public.battle_sides bs where bs.fleet_id in (v_fa, v_fb))
     or exists (select 1 from unnest(array['anon', 'authenticated']) r where has_function_privilege(r, 'public.attack_for(uuid,uuid,uuid,integer,timestamp with time zone)', 'execute')) then
    raise exception 'PROOF 280 FAIL: the last wall did not hold (battle_open: %), E_NOT_FOUND is still in the core, a battle opened, or a client can call the core', v_err;
  end if;
  raise notice 'PASS: DOOR_ONE — % targets, one refusal to the letter (%); the core no longer says E_NOT_FOUND; public.battle_open still refuses a company''s fleet E_HUMAN_TARGET', v_n, c_no;
end
$p$;
