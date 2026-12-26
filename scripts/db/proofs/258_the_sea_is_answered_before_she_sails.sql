-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 258 - THE SEA IS ANSWERED BEFORE SHE SAILS  (migration 0554; owner row 402, the plan's Leg 1: "Answer sea choices before leaving.
--             One standing answer per fleet per kind (as the raid order is), shown on the Go sheet with its cost; the card on arrival
--             says what happened.")
--
--   Before 0554 a choice at sea waited on HQ's card from a quarter of the trip, and 17 of 17 on prod were left to the safe default; a
--   fleet that never chose an order against raiders fought, guns or none. This proof plays the lit world: an event answered at its
--   departure by the fleet's standing answer (the safe one when none is kept), never asked, settled at her arrival by 'order'; the order
--   against raiders nobody chose; the Go sheet's read; and the dark world, which is the world before.
--
-- @pass SO_DARK     dark: an event is set unanswered and served as open; the door refuses E_NOT_IN_USE; the read is {"on": false}; a fleet with no order fights and a pressed FIGHT keeps no row
-- @pass SO_DEFAULT  lit, no answer kept: her departure's event is answered at once with the kind's SAFE option, by 'order' (0597: and still served as open, hers to change until she lands), and her arrival settles the safe end to the ducat
-- @pass SO_KEPT     lit, an answer kept for every kind: the next event takes her kept answer for its kind, and her arrival settles that option's own end (public.sea_choice_result) to the ducat, by 'order'
-- @pass SO_RAID     lit: a company's fleet with no order and no hull that can fire is PAY in the read, the frozen segments and a battle's opening stance; a pressed FIGHT is kept and fights; a merchant's fleet still fights
-- @pass SO_READ     the Go sheet's read: the stake is her cargo aboard plus the plan's cargo at sea_choices_stake_pct, each kind's options are the one table's at that stake (0597: a storm's at the level of her harbours' waters, worked out by the server from the harbour named); another company's fleet and choices-at-sea dark are {"on": false}
-- @pass SO_DOORS    the two doors are authenticated alone and registered; every core and the table are no client's
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0554-4000-8000-0000000002a1';
  c_b     constant uuid := '00000000-0554-4000-8000-0000000002b1';
  v_day   timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_to    uuid;
  v_good  text;
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_fb    uuid;
  v_vy    uuid;
  v_eta   timestamptz;
  v_c     public.sea_choices%rowtype;
  v_opt   jsonb;
  v_res   jsonb;
  v_r     jsonb;
  v_read  jsonb;
  v_led0  bigint;
  v_led   bigint;
  v_fire  boolean;
  v_want  text;
  v_mine  text;
  v_guns  numeric;
  v_segs  jsonb := '[{"sea": "proof"}, {"sea": "proof"}]'::jsonb;
  v_n     int;
begin
  v_a := public.new_house(c_a, 'Casa da Ordem 258', 'PRT');
  v_b := public.new_house(c_b, 'Casa Alheia 258', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  select f.id into v_fb from public.fleets f where f.player_id = v_b;
  update public.players p set ducats = 200000 where p.id = v_a;
  -- no hazard on the scene's short voyages: a storm or calm day delays her arrival past the eta the scene settles at, and her choice then
  -- stays open (seen on PR #947's run, 2026-12-07: SO_DEFAULT, state open, outcome null). The sea choice is not the day's hazard.
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  select g.code into v_good from public.goods g where g.bulk > 0 order by g.bulk, g.code limit 1;
  update public.ships set water_t = 500, food_t = 500, cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500) where fleet_id = v_fa;
  select r.port_id into v_to from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where r.nm >= 150 and public.sea_course(v_lis, r.port_id) is not null order by r.nm, r.code limit 1;
  update public.world_config set value = 'true'::jsonb where key in ('raid_orders_enabled', 'sea_choices_enabled');
  update public.world_config set value = 'false'::jsonb where key = 'sea_orders_enabled';
  update public.world_config set value = to_jsonb(1) where key = 'sea_choices_chance';
  update public.world_config set value = to_jsonb(0) where key = 'sea_choices_trip_min_s';
  -- 0597: this proof holds 0554's law for every kind, so the three kinds are drawn as 0486 wrote them and her first sales are not asked
  update public.world_config set value = 'false'::jsonb where key = 'sea_choices_storm_only';
  update public.world_config set value = to_jsonb(0) where key in ('sea_choices_after_sales', 'sea_choices_full_s');   -- and every trip at the full chance
  perform cmd.assume_identity(c_a);
  v_fire := public.hulls_can_fire(voyage.fleet_hulls(v_fa));
  v_want := case when v_fire then 'FIGHT' else 'PAY' end;
  v_guns := round(coalesce(voyage.escort_score(v_fa), 0), 2);

  -- SO_DARK
  v_r := cmd.raid_order(v_fa, 'FIGHT');
  v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
  update public.sea_choices set appears_at = now() - interval '1 second' where voyage_id = v_vy;
  select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
  if v_c.voyage_id is null or v_c.chosen is not null or v_c.decided_by is not null or jsonb_array_length(world.sea_choices()->'open') <> 1 then
    raise exception 'SO_DARK: dark, the event was answered or is not served as open: %', to_jsonb(v_c);
  end if;
  if cmd.sea_order(v_fa, 'storm', 'push')->>'error_code' is distinct from 'E_NOT_IN_USE' or world.sea_orders(v_fa, 0, null) is distinct from '{"on": false}'::jsonb
     or public.raid_order_of(v_fa) <> 'FIGHT' or world.raid_read(v_fa)->>'order' <> 'FIGHT' or public.battle_opening_stance(v_fa) <> 'FIGHT'
     or voyage.freeze_order(v_segs, v_fa) is distinct from v_segs or exists (select 1 from public.fleet_raid_orders o where o.fleet_id = v_fa) then
    raise exception 'SO_DARK: dark, the door opened, the read answered, a fleet with no order does not fight, or a pressed FIGHT kept a row';
  end if;
  raise notice 'PASS: SO_DARK — dark an event is set unanswered and asked on HQ; the door E_NOT_IN_USE, the read {"on": false}; no order is FIGHT and FIGHT keeps no row';
  -- that voyage ends without her arrival (placed by hand), so its choice lapses at her next departure
  update public.voyages set status = 'ARRIVED' where id = v_vy;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  update public.world_config set value = 'true'::jsonb where key = 'sea_orders_enabled';

  -- SO_DEFAULT
  select coalesce(sum(l.ducats_delta), 0) into v_led0 from public.ledger l where l.player_id = v_a and l.kind in ('SEA_FIND', 'SEA_LOSS');
  v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '2 hours');
  update public.sea_choices set appears_at = now() - interval '1 second' where voyage_id = v_vy;
  select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
  select v.eta into v_eta from public.voyages v where v.id = v_vy;
  select o.e into v_opt from jsonb_array_elements(v_c.options) o(e) where (o.e->>'safe')::boolean;
  if v_c.voyage_id is null or v_c.state <> 'open' or v_c.chosen is distinct from v_opt->>'key' or v_c.decided_by is distinct from 'order'
     or jsonb_array_length(world.sea_choices()->'open') <> 1 or world.sea_choices() #>> '{open,0,chosen}' <> v_opt->>'key' then
    raise exception 'SO_DEFAULT: the event was not answered at once with the safe option, or it is not served open with that answer (0597): %', to_jsonb(v_c);
  end if;
  perform voyage.settle(v_fa, v_eta + interval '1 second');
  select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
  select coalesce(sum(l.ducats_delta), 0) into v_led from public.ledger l where l.player_id = v_a and l.kind in ('SEA_FIND', 'SEA_LOSS');
  if v_c.state <> 'settled' or v_c.decided_by <> 'order' or v_c.outcome->>'by' <> 'order' or v_c.outcome->>'option' <> v_opt->>'key'
     or (v_c.outcome->>'amount')::bigint <> (v_opt->>'win')::bigint or v_led - v_led0 <> (v_opt->>'win')::bigint
     or world.sea_choices() #>> '{recent,0,by}' <> 'order' then
    raise exception 'SO_DEFAULT: her arrival did not settle the safe end by her order: % / ledger %', to_jsonb(v_c), v_led - v_led0;
  end if;
  raise notice 'PASS: SO_DEFAULT — no answer kept: % answered % at her departure, served open with that answer, settled % at her arrival by order', v_c.kind, v_opt->>'key', v_c.outcome->>'amount';

  -- SO_KEPT
  v_r := cmd.sea_order(v_fa, 'storm', 'push');
  v_r := cmd.sea_order(v_fa, 'wreck', 'dive');
  v_r := cmd.sea_order(v_fa, 'sail', 'hail');
  if (v_r->>'ok')::boolean is not true or (select count(*) from public.fleet_sea_orders o where o.fleet_id = v_fa) <> 3 then
    raise exception 'SO_KEPT: the door did not keep her three answers: %', v_r;
  end if;
  v_led0 := v_led;
  v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_to, v_lis)), v_to, v_lis, v_eta + interval '10 minutes');
  select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
  select v.eta into v_eta from public.voyages v where v.id = v_vy;
  v_mine := case v_c.kind when 'storm' then 'push' when 'wreck' then 'dive' else 'hail' end;
  select o.e into v_opt from jsonb_array_elements(v_c.options) o(e) where o.e->>'key' = v_mine;
  v_res := public.sea_choice_result(v_vy, v_opt);
  if v_c.chosen is distinct from v_mine or v_c.decided_by is distinct from 'order' then
    raise exception 'SO_KEPT: the event did not take her kept answer: %', to_jsonb(v_c);
  end if;
  perform voyage.settle(v_fa, v_eta + interval '1 second');
  select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
  select coalesce(sum(l.ducats_delta), 0) into v_led from public.ledger l where l.player_id = v_a and l.kind in ('SEA_FIND', 'SEA_LOSS');
  if v_c.state <> 'settled' or v_c.outcome->>'by' <> 'order' or v_c.outcome->>'option' <> v_mine or (v_c.outcome->'good') <> (v_res->'good')
     or (v_c.outcome->>'full')::bigint <> (v_res->>'amount')::bigint or v_led - v_led0 <> (v_c.outcome->>'amount')::bigint
     or not exists (select 1 from public.events e where e.player_id = v_a and e.kind = 'SEA_CHOICE' and e.payload->>'voyage_id' = v_vy::text and e.payload->>'by' = 'order') then
    raise exception 'SO_KEPT: her arrival did not settle her kept answer''s own end: % / ledger %', to_jsonb(v_c), v_led - v_led0;
  end if;
  raise notice 'PASS: SO_KEPT — kept answers: % took % at her departure and settled % (good end: %) by order', v_c.kind, v_mine, v_c.outcome->>'amount', v_c.outcome->>'good';

  -- SO_RAID
  if public.raid_order_of(v_fa) <> v_want or world.raid_read(v_fa)->>'order' <> v_want or public.battle_opening_stance(v_fa) <> v_want
     or voyage.leg_order(voyage.freeze_order(v_segs, v_fa)->1) is distinct from nullif(v_want, 'FIGHT')
     or (world.raid_read(v_fa)->>'guns')::boolean is distinct from v_fire then
    raise exception 'SO_RAID: a fleet with no order (can fire: %) is not %', v_fire, v_want;
  end if;
  if public.hulls_can_fire('[{"attack": 0, "accuracy": 60, "hull": 400}]'::jsonb) or not public.hulls_can_fire('[{"attack": 9, "accuracy": 60, "hull": 400}]'::jsonb) then
    raise exception 'SO_RAID: the gun test is not attack, accuracy and hull left';
  end if;
  v_r := cmd.raid_order(v_fa, 'FIGHT');
  if (select o.raid_order from public.fleet_raid_orders o where o.fleet_id = v_fa) is distinct from 'FIGHT' or public.raid_order_of(v_fa) <> 'FIGHT'
     or public.battle_opening_stance(v_fa) <> 'FIGHT' or voyage.freeze_order(v_segs, v_fa) is distinct from v_segs or world.raid_read(v_fa)->>'order' <> 'FIGHT' then
    raise exception 'SO_RAID: a pressed FIGHT was not kept, or does not fight';
  end if;
  v_r := cmd.raid_order(v_fa, 'PAY');
  if public.raid_order_of(v_fa) <> 'PAY' or voyage.leg_order(voyage.freeze_order(v_segs, v_fa)->0) is distinct from 'PAY' then
    raise exception 'SO_RAID: a pressed PAY was not kept and frozen';
  end if;
  select count(*) into v_n from (select f.id from public.fleets f join public.players p on p.id = f.player_id where p.is_npc order by f.id limit 20) m
   where public.raid_order_of(m.id) <> 'FIGHT' or voyage.freeze_order(v_segs, m.id) is distinct from v_segs;
  if v_n <> 0 then
    raise exception 'SO_RAID: % merchant fleet(s) with no order do not fight', v_n;
  end if;
  raise notice 'PASS: SO_RAID — no order and can fire % is % in the read, the frozen segments and the opening stance; a pressed FIGHT is kept; merchants fight', v_fire, v_want;

  -- SO_READ
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  update public.ships set cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500) where fleet_id = v_fa;
  v_read := world.sea_orders(v_fa, 0, null);
  if (v_read->>'on')::boolean is not true or (v_read->>'stake')::bigint <> 10000 or (v_read->>'chance')::numeric <> 0.40 or jsonb_array_length(v_read->'kinds') <> 3
     or v_read #>> '{kinds,0,order}' <> 'push' or v_read #>> '{kinds,1,order}' <> 'dive' or v_read #>> '{kinds,2,order}' <> 'hail'
     or v_read #> '{kinds,0,options}' <> public.sea_choice_options('storm', 10000, public.storm_level(v_lis, v_lis), v_guns)
     or v_read #> '{kinds,2,options}' <> public.sea_choice_options('sail', 10000, 1, v_guns) then
    raise exception 'SO_READ: the read is not her answers at her cargo''s stake: %', left(v_read::text, 500);
  end if;
  v_read := world.sea_orders(v_fa, 30000, (select p.code from public.ports p where p.id = v_to));
  if (v_read->>'stake')::bigint <> 16000 or v_read #> '{kinds,0,options}' <> public.sea_choice_options('storm', 16000, public.storm_level(v_lis, v_to), v_guns)
     or (world.sea_orders(v_fa, 100000000, null)->>'stake')::bigint <> public.wc_int('sea_choices_stake_max') then
    raise exception 'SO_READ: the plan''s cargo or the danger is not in the read: %', left(v_read::text, 500);
  end if;
  if world.sea_orders(v_fb, 0, null) is distinct from '{"on": false}'::jsonb then
    raise exception 'SO_READ: another company''s fleet was read';
  end if;
  update public.world_config set value = 'false'::jsonb where key = 'sea_choices_enabled';
  if world.sea_orders(v_fa, 0, null) is distinct from '{"on": false}'::jsonb then
    raise exception 'SO_READ: with choices at sea dark the read is not {"on": false}';
  end if;
  raise notice 'PASS: SO_READ — stake 10,000 from her cargo, 16,000 with a 30,000 plan, held to the ceiling; options the one table''s; a stranger''s fleet and choices dark {"on": false}';

  -- SO_DOORS
  select count(*) into v_n from (values ('anon'), ('authenticated'), ('service_role')) r(role),
         (values ('public.sea_orders_on()'), ('public.hulls_can_fire(jsonb)'), ('public.raid_order_of(uuid)'), ('public.sea_order_of(uuid,text)')) f(fn)
   where has_function_privilege(r.role, f.fn::regprocedure, 'execute');
  if v_n <> 0 or has_function_privilege('anon', 'cmd.sea_order(uuid,text,text)', 'execute') or not has_function_privilege('authenticated', 'cmd.sea_order(uuid,text,text)', 'execute')
     or has_function_privilege('anon', 'world.sea_orders(uuid,bigint,text,text)', 'execute') or not has_function_privilege('authenticated', 'world.sea_orders(uuid,bigint,text,text)', 'execute')
     or has_table_privilege('authenticated', 'public.fleet_sea_orders', 'select,insert,update,delete') or has_table_privilege('anon', 'public.fleet_sea_orders', 'select,insert,update,delete')
     or (select count(*) from public.client_rpc_entry_points() e where (e.schema_name, e.function_name) in (('cmd', 'sea_order'), ('world', 'sea_orders')) and e.fn is not null) <> 2 then
    raise exception 'SO_DOORS: a door is not authenticated alone and registered, or a core or the table is a client''s';
  end if;
  raise notice 'PASS: SO_DOORS — cmd.sea_order and world.sea_orders authenticated alone and registered; four cores and the table no client''s';
end
$p$;
