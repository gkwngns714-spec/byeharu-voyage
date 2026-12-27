-- ════════════════════════════════════════════════════════════════════════
-- PROOF 306 - EXTRA SUPPLIES GO ASHORE  (migration 0612; docs/dev-log/2026-12-28-extra-stores.md)
--
--   One new company at Lisbon with stores in the hold as production keeps them, her ship filled as the old Make ready filled it
--   (to the full mark, 0.45 of her hold). The door is asked as her client asks it. Rolled back with proof.mjs's transaction.
--
-- @pass LS_BILL     the dry run answers her days, the days kept (7) and the tons that go ashore, for every fleet of hers in port, and moves nothing
-- @pass LS_LANDS    pressed: water and food each come down to 7 days; her free hold rises by exactly the tons answered; pressed again nothing is due
-- @pass LS_FREE     no coin moves and no ledger row is written; one STORES_LANDED event, listed by world.ledger with no money beside it
-- @pass LS_REPEAT   under a Repeat she keeps what its leg's own provisioning asks (public.fleet_trip_stores) where that is more than the knob's days
-- @pass LS_NOT      nothing is offered: under a twentieth of her hold; with an order waiting and no Repeat; under a job that is not a Repeat; at sea; stores in their own space
-- @pass LS_REFUSED  a press with no fleet named and a press on a stranger's fleet are refused whole
-- ════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a   constant uuid := '00000000-0612-4000-8000-0000000003a1';
  c_b   constant uuid := '00000000-0612-4000-8000-0000000003b1';
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_a uuid; v_f uuid; v_b uuid; v_fb uuid;
  v_hold numeric; v_rate numeric; v_free0 numeric; v_days numeric; v_need numeric;
  v_d jsonb; v_r jsonb; v_s0 text; v_s1 text;
  v_far record;
  fill constant text := $q$update public.ships s set water_t = round(public.ship_hold_capacity(s.id) * 0.45 * w.w / (w.w + w.f), 3), food_t = round(public.ship_hold_capacity(s.id) * 0.45 * w.f / (w.w + w.f), 3)
                            from (select public.wc_num('water_per_crew_day') as w, public.wc_num('food_per_crew_day') as f) w where s.fleet_id = $1$q$;
begin
  update public.world_config set value = 'false'::jsonb where key in ('ship_stores_separate', 'first_cargo_enabled', 'sea_choices_enabled', 'sea_conditions_bite', 'happenings_bite');
  update public.world_config set value = 'true'::jsonb where key in ('economy_closed', 'city_treasury_enabled', 'fleet_jobs_enabled');
  update public.world_config set value = '7'::jsonb where key = 'make_ready_days';
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000;
  v_a := public.new_house(c_a, 'Casa Leve A 306', 'PRT');
  v_b := public.new_house(c_b, 'Casa Leve B 306', 'PRT');
  select f.id into v_f from public.fleets f where f.player_id = v_a;
  select f.id into v_fb from public.fleets f where f.player_id = v_b;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null, ready_at = null where id in (v_f, v_fb);
  update public.ships set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb, hold_grace_until = null where fleet_id in (v_f, v_fb);
  execute fill using v_f;
  select sum(public.ship_hold_capacity(s.id)), sum(s.crew * (public.wc_num('water_per_crew_day') + public.wc_num('food_per_crew_day'))),
         min(s.water_t / (s.crew * public.wc_num('water_per_crew_day')))
    into v_hold, v_rate, v_days from public.ships s where s.fleet_id = v_f;
  perform cmd.assume_identity(c_a);
  v_free0 := public.fleet_free_hold(v_f);

  -- ── LS_BILL ──
  select concat_ws('|', (select p.ducats from public.players p where p.id = v_a), (select string_agg(concat_ws(':', s.water_t, s.food_t), ',' order by s.id) from public.ships s where s.fleet_id = v_f),
                   (select f.version from public.fleets f where f.id = v_f), (select count(*) from public.events e where e.player_id = v_a), (select count(*) from public.ledger l where l.player_id = v_a)) into v_s0;
  v_d := cmd.land_stores(null, true);
  select concat_ws('|', (select p.ducats from public.players p where p.id = v_a), (select string_agg(concat_ws(':', s.water_t, s.food_t), ',' order by s.id) from public.ships s where s.fleet_id = v_f),
                   (select f.version from public.fleets f where f.id = v_f), (select count(*) from public.events e where e.player_id = v_a), (select count(*) from public.ledger l where l.player_id = v_a)) into v_s1;
  if jsonb_array_length(v_d->'lines') <> 1 or (v_d #>> '{lines,0,fleet_id}')::uuid <> v_f or (v_d #>> '{lines,0,keep}')::numeric <> 7
     or abs((v_d #>> '{lines,0,days}')::numeric - v_days) > 0.1 or abs((v_d #>> '{lines,0,tons}')::numeric - (v_hold * 0.45 - v_rate * 7)) > 0.02
     or (v_d #>> '{lines,0,hold}')::numeric <> v_hold or v_s0 is distinct from v_s1 then
    raise exception 'PROOF 306 FAIL: the bill is not her days, 7 kept and the tons over them, or it moved something: % (% / %)', v_d, v_s0, v_s1;
  end if;
  raise notice 'PASS: LS_BILL - % days aboard, % of % tons of hold: % tons would go ashore, 7 days kept', v_d #>> '{lines,0,days}', round(v_hold * 0.45, 1), v_hold, v_d #>> '{lines,0,tons}';

  -- ── LS_LANDS ──
  v_r := cmd.land_stores(v_f, false);
  if (v_r #>> '{lines,0,tons}')::numeric <> (v_d #>> '{lines,0,tons}')::numeric
     or exists (select 1 from public.ships s where s.fleet_id = v_f and (abs(s.water_t - s.crew * public.wc_num('water_per_crew_day') * 7) > 0.002 or abs(s.food_t - s.crew * public.wc_num('food_per_crew_day') * 7) > 0.002))
     or abs(public.fleet_free_hold(v_f) - v_free0 - (v_d #>> '{lines,0,tons}')::numeric) > 0.02
     or jsonb_array_length(cmd.land_stores(v_f, false)->'lines') <> 0 then
    raise exception 'PROOF 306 FAIL: the press did not leave 7 days of each and free the tons answered (free hold % then %): %', v_free0, public.fleet_free_hold(v_f), v_r;
  end if;
  raise notice 'PASS: LS_LANDS - free hold % -> % tons; 7 days of water and of food aboard; pressed again: nothing', v_free0, public.fleet_free_hold(v_f);

  -- ── LS_FREE ──
  if (select p.ducats from public.players p where p.id = v_a) <> split_part(v_s0, '|', 1)::bigint
     or (select count(*) from public.ledger l where l.player_id = v_a) <> split_part(v_s0, '|', 5)::bigint
     or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'STORES_LANDED') <> 1
     or not exists (select 1 from jsonb_array_elements(world.ledger(null, 50)->'events') e where e->>'kind' = 'STORES_LANDED' and e->'ducats_delta' = 'null'::jsonb
                                                                                            and (e #>> '{payload,tons}')::numeric = (v_d #>> '{lines,0,tons}')::numeric) then
    raise exception 'PROOF 306 FAIL: coin moved, a ledger row was written, or the one event is not listed without money';
  end if;
  raise notice 'PASS: LS_FREE - purse and ledger as they were; one STORES_LANDED line, no money beside it';

  -- ── LS_REPEAT ── (the knob at 1 day here, so a near Repeat's own provisioning, two days or more, is the larger of the two)
  update public.world_config set value = '1'::jsonb where key = 'make_ready_days';
  execute fill using v_f;
  select p.code, (public.fleet_trip_stores(v_f, v_lis, array[p.code])->>'days')::numeric as days into v_far
    from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where public.sea_course(v_lis, r.port_id) is not null and public.sea_course(r.port_id, v_lis) is not null
     and (public.fleet_trip_stores(v_f, v_lis, array[p.code])->>'days')::numeric > 1
   order by r.nm limit 1;
  if v_far.code is null then
    raise exception 'PROOF 306 FAIL: no harbour from Lisbon asks more than a day of stores';
  end if;
  insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at)
  values (v_f, v_a, 'fixed', jsonb_build_object('good', 'cork', 'buy', 'LIS', 'sell', v_far.code, 'stops', '[]'::jsonb), now(), now());
  v_r := cmd.land_stores(v_f, false);
  v_need := (v_r #>> '{lines,0,keep}')::numeric;
  if v_need is null or v_need < v_far.days or v_need <= 1
     or exists (select 1 from public.ships s where s.fleet_id = v_f and s.water_t < s.crew * public.wc_num('water_per_crew_day') * v_far.days - 0.002) then
    raise exception 'PROOF 306 FAIL: under a Repeat to % (% days of stores) she kept only %: %', v_far.code, v_far.days, v_need, v_r;
  end if;
  raise notice 'PASS: LS_REPEAT - a Repeat to % provisions % days: she kept % days, not the knob''s 1', v_far.code, v_far.days, v_need;
  update public.world_config set value = '7'::jsonb where key = 'make_ready_days';

  -- ── LS_NOT ──
  delete from public.fleet_jobs where fleet_id = v_f;
  update public.ships s set water_t = round(s.crew * public.wc_num('water_per_crew_day') * (7 + v_hold * 0.04 / v_rate), 3),
                            food_t = round(s.crew * public.wc_num('food_per_crew_day') * (7 + v_hold * 0.04 / v_rate), 3) where s.fleet_id = v_f;
  if jsonb_array_length(cmd.land_stores(v_f, true)->'lines') <> 0 then raise exception 'PROOF 306 FAIL: offered under a twentieth of her hold'; end if;
  execute fill using v_f;
  insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status)
  values (v_f, v_a, coalesce((select max(o.seq) from public.orders o where o.fleet_id = v_f), 0) + 1, 'HIRE 1', 'HIRE', '{"count": 1}'::jsonb, 'pending');
  if jsonb_array_length(cmd.land_stores(v_f, true)->'lines') <> 0 then raise exception 'PROOF 306 FAIL: offered with an order waiting and no Repeat'; end if;
  delete from public.orders o where o.fleet_id = v_f and o.status = 'pending';
  insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at) values (v_f, v_a, 'best', '{}'::jsonb, now(), now());
  if jsonb_array_length(cmd.land_stores(v_f, true)->'lines') <> 0 then raise exception 'PROOF 306 FAIL: offered under a job that is not a Repeat'; end if;
  delete from public.fleet_jobs where fleet_id = v_f;
  update public.world_config set value = 'true'::jsonb where key = 'ship_stores_separate';
  if jsonb_array_length(cmd.land_stores(v_f, true)->'lines') <> 0 then raise exception 'PROOF 306 FAIL: offered with stores in their own space'; end if;
  update public.world_config set value = 'false'::jsonb where key = 'ship_stores_separate';
  update public.fleets set status = 'SAILING', port_id = null where id = v_f;
  if jsonb_array_length(cmd.land_stores(v_f, true)->'lines') <> 0 or jsonb_array_length(cmd.land_stores(null, true)->'lines') <> 0 then raise exception 'PROOF 306 FAIL: offered at sea'; end if;
  update public.fleets set status = 'DOCKED', port_id = v_lis where id = v_f;
  if jsonb_array_length(cmd.land_stores(v_f, true)->'lines') <> 1 then raise exception 'PROOF 306 FAIL: back in port with a full mark of stores, nothing was offered'; end if;
  raise notice 'PASS: LS_NOT - under the mark, an order waiting, a job that is not a Repeat, stores in their own space, at sea: nothing offered';

  -- ── LS_REFUSED ──
  select string_agg(concat_ws(':', s.water_t, s.food_t), ',' order by s.id) into v_s0 from public.ships s where s.fleet_id in (v_f, v_fb);
  if (cmd.land_stores(null, false)->>'error_code') is distinct from 'E_PARSE' or (cmd.land_stores(v_fb, false)->>'error_code') is distinct from 'E_NO_SUCH_FLEET'
     or (cmd.land_stores(v_fb, true)->>'error_code') is distinct from 'E_NO_SUCH_FLEET'
     or (select string_agg(concat_ws(':', s.water_t, s.food_t), ',' order by s.id) from public.ships s where s.fleet_id in (v_f, v_fb)) is distinct from v_s0 then
    raise exception 'PROOF 306 FAIL: a press with no fleet, or on a stranger''s fleet, was not refused whole';
  end if;
  raise notice 'PASS: LS_REFUSED - no fleet named: E_PARSE; a stranger''s fleet: E_NO_SUCH_FLEET; nothing moved';
end
$p$;
