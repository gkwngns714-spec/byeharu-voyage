-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 300 - THE TIME IS FOR THE LOAD SHE CARRIES  (migration 0606; docs/dev-log/2026-12-27-honest-time.md)
--
--   A new company lying at Lisbon with an empty hold, the weather out of the scene. world.route_legs is asked as her client asks
--   it (cmd.assume_identity); the real door (cmd.do_sail) is what the answers are held against. Rolled back with proof.mjs's
--   transaction.
--
-- @pass HT_PLAIN   a leg asked with no load answers the old figure, to the digit: its miles at her speed as she lies; and every leg says its call's seconds
-- @pass HT_LOAD    the same leg asked with a full hold answers more days, nothing else of the leg moves, and a half hold lies between the two
-- @pass HT_SAILED  loaded to that hold and sent through the real door, the days the sail froze are the days answered (to a hundredth of a day)
-- @pass HT_EMPTY   asked with a load of nought, and sent empty through the real door: the days answered are the days the sail froze
-- @pass HT_WALK    two legs asked full then empty: the second is timed empty (the first's cargo is not carried on), and no slower than the first
-- @pass HT_SEA     a leg that begins at sea keeps the old figure whatever load is said
-- @pass HT_CALL    the call's seconds are port_prep_seconds while the economy is closed and 0 while it is open
-- @pass HT_OTHERS  a fleet that is not the caller's answers null, with or without a load; a merchant's speed is as it was
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0606-4000-8000-0000000003a1';
  c_b     constant uuid := '00000000-0606-4000-8000-0000000003b1';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_a     uuid; v_fa uuid; v_b uuid; v_fb uuid;
  v_to    uuid; v_code text; v_course jsonb; v_back jsonb;
  v_good  text; v_bulk numeric; v_units int; v_load numeric;
  v_old   numeric;
  v_plain jsonb; v_full jsonb; v_half jsonb; v_zero jsonb; v_two jsonb; v_sea jsonb;
  v_sail  jsonb;
  v_npc   uuid; v_nfl uuid; v_kn numeric;
  x       record;
  leg     jsonb;
begin
  -- ── THE SCENE ──
  update public.world_config set value = 'false'::jsonb where key in ('sea_choices_enabled', 'sea_conditions_bite', 'happenings_bite', 'map_squares_on');
  update public.world_config set value = 'true'::jsonb where key in ('economy_closed', 'city_treasury_enabled');
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000;
  v_a := public.new_house(c_a, 'Casa da Carga A 300', 'PRT');
  v_b := public.new_house(c_b, 'Casa da Carga B 300', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  select f.id into v_fb from public.fleets f where f.player_id = v_b;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null, ready_at = null where id in (v_fa, v_fb);
  update public.ships set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id in (v_fa, v_fb);
  perform cmd.assume_identity(c_a);
  for x in select r.port_id, p.code from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
            where r.nm between 100 and 420 and public.sea_course(v_lis, r.port_id) is not null and public.sea_course(r.port_id, v_lis) is not null
            order by r.nm desc, p.code limit 8 loop
    v_course := public.sea_course(v_lis, x.port_id);
    leg := world.route_legs(v_fa, jsonb_build_array(jsonb_build_object('from', 'LIS', 'to', x.code, 'course', v_course))) -> 'legs' -> 0;
    if (leg ->> 'shut') is null then
      v_to := x.port_id; v_code := x.code; v_plain := leg; v_back := public.sea_course(x.port_id, v_lis);
      exit;
    end if;
  end loop;
  if v_to is null then
    raise exception 'PROOF 300 FAIL: no harbour 100 to 420 miles from Lisbon is open to a new company''s ship';
  end if;

  -- ── HT_PLAIN ──
  v_old := round(voyage.course_nm(v_course) / greatest(voyage.fleet_speed(v_fa), 0.1) / 24, 2);
  if (v_plain ->> 'days')::numeric is distinct from v_old or (v_plain ->> 'stop_s')::numeric is distinct from world.trip_stop_seconds() then
    raise exception 'PROOF 300 FAIL: no load: % days against the old % (%)', v_plain ->> 'days', v_old, v_plain;
  end if;
  raise notice 'PASS: HT_PLAIN — Lisbon to %, % miles, no load said: % days, her miles at her speed as she lies; a call takes % s', v_code, v_plain ->> 'nm', v_old, v_plain ->> 'stop_s';

  -- ── HT_LOAD ──
  select g.code, g.bulk into v_good, v_bulk from public.goods g where g.bulk > 0 and g.bulk <= 1 order by g.bulk desc, g.code limit 1;
  v_units := floor(public.fleet_free_hold(v_fa) / v_bulk);
  v_load := v_units * v_bulk;
  v_full := world.route_legs(v_fa, jsonb_build_array(jsonb_build_object('from', 'LIS', 'to', v_code, 'course', v_course, 'load', v_load))) -> 'legs' -> 0;
  v_half := world.route_legs(v_fa, jsonb_build_array(jsonb_build_object('from', 'LIS', 'to', v_code, 'course', v_course, 'load', round(v_load / 2, 1)))) -> 'legs' -> 0;
  v_zero := world.route_legs(v_fa, jsonb_build_array(jsonb_build_object('from', 'LIS', 'to', v_code, 'course', v_course, 'load', 0))) -> 'legs' -> 0;
  if v_units < 10 or (v_full ->> 'days')::numeric < v_old * 1.2 or (v_full - 'days') is distinct from (v_plain - 'days')
     or not ((v_half ->> 'days')::numeric > (v_zero ->> 'days')::numeric and (v_half ->> 'days')::numeric < (v_full ->> 'days')::numeric) then
    raise exception 'PROOF 300 FAIL: the load: empty %, half %, full % (% tons); or something other than the days moved: %', v_zero ->> 'days', v_half ->> 'days', v_full ->> 'days', v_load, v_full;
  end if;
  raise notice 'PASS: HT_LOAD — with % tons aboard % days, with half of it %, with none %; nothing else of the leg moves', v_load, v_full ->> 'days', v_half ->> 'days', v_zero ->> 'days';

  -- ── HT_SAILED: company A is loaded to that hold and sent by the real door ──
  update public.ships s set cargo = jsonb_build_object(v_good, v_units), cargo_basis = jsonb_build_object(v_good, 1)
   where s.id = (select s2.id from public.ships s2 where s2.fleet_id = v_fa order by s2.id limit 1);
  v_sail := cmd.do_sail(v_fa, jsonb_build_object('dest', v_to, 'path', v_course));
  if abs((v_sail ->> 'voyage_days')::numeric - (v_full ->> 'days')::numeric) > 0.01 then
    raise exception 'PROOF 300 FAIL: a full hold: answered % days, the sail froze %', v_full ->> 'days', v_sail ->> 'voyage_days';
  end if;
  raise notice 'PASS: HT_SAILED — answered % days for % tons; cmd.do_sail, her hold so loaded, froze % days (the old figure said %)', v_full ->> 'days', v_load, v_sail ->> 'voyage_days', v_old;

  -- ── HT_EMPTY, HT_WALK, HT_SEA: company B, her hold empty ──
  perform cmd.assume_identity(c_b);
  v_zero := world.route_legs(v_fb, jsonb_build_array(jsonb_build_object('from', 'LIS', 'to', v_code, 'course', v_course, 'load', 0))) -> 'legs' -> 0;
  v_two := world.route_legs(v_fb, jsonb_build_array(
             jsonb_build_object('from', 'LIS', 'to', v_code, 'course', v_course, 'load', v_load),
             jsonb_build_object('from', v_code, 'to', 'LIS', 'course', v_back, 'load', 0))) -> 'legs';
  v_sea := world.route_legs(v_fb, jsonb_build_array(jsonb_build_object('from', null, 'to', v_code, 'course', v_course, 'load', v_load))) -> 'legs' -> 0;
  -- her own full hold, one leg (each company's ship has her own speed: the two are never held against each other)
  v_full := world.route_legs(v_fb, jsonb_build_array(jsonb_build_object('from', 'LIS', 'to', v_code, 'course', v_course, 'load', v_load))) -> 'legs' -> 0;
  v_old := round(voyage.course_nm(v_course) / greatest(voyage.fleet_speed(v_fb), 0.1) / 24, 2);
  v_sail := cmd.do_sail(v_fb, jsonb_build_object('dest', v_to, 'path', v_course));
  if abs((v_sail ->> 'voyage_days')::numeric - (v_zero ->> 'days')::numeric) > 0.01 then
    raise exception 'PROOF 300 FAIL: an empty hold: answered % days, the sail froze %', v_zero ->> 'days', v_sail ->> 'voyage_days';
  end if;
  raise notice 'PASS: HT_EMPTY — an empty hold: answered % days, cmd.do_sail froze %', v_zero ->> 'days', v_sail ->> 'voyage_days';
  if (v_two -> 0 ->> 'days')::numeric is distinct from (v_full ->> 'days')::numeric
     or (v_two -> 1 ->> 'days')::numeric >= (v_two -> 0 ->> 'days')::numeric * 0.9
     or (v_two -> 1 ->> 'days')::numeric > round(voyage.course_nm(v_back) / voyage.course_nm(v_course) * (v_zero ->> 'days')::numeric * 1.05, 2) then
    raise exception 'PROOF 300 FAIL: two legs, full then empty: % and % days (one leg full %, empty %)', v_two -> 0 ->> 'days', v_two -> 1 ->> 'days', v_full ->> 'days', v_zero ->> 'days';
  end if;
  raise notice 'PASS: HT_WALK — out with % tons % days, back empty % days', v_load, v_two -> 0 ->> 'days', v_two -> 1 ->> 'days';
  if (v_sea ->> 'days')::numeric is distinct from v_old then
    raise exception 'PROOF 300 FAIL: a leg from the open sea with a load said: % days against the old %', v_sea ->> 'days', v_old;
  end if;
  raise notice 'PASS: HT_SEA — a leg that begins at sea, % tons said: % days, the old figure', v_load, v_sea ->> 'days';

  -- ── HT_CALL ──
  if (v_zero ->> 'stop_s')::numeric is distinct from greatest(coalesce(public.wc_num('port_prep_seconds'), 0), 0) then
    raise exception 'PROOF 300 FAIL: the economy closed: a call of % s against port_prep_seconds %', v_zero ->> 'stop_s', public.wc_num('port_prep_seconds');
  end if;
  update public.world_config set value = 'false'::jsonb where key = 'economy_closed';
  leg := world.route_legs(v_fb, jsonb_build_array(jsonb_build_object('from', 'LIS', 'to', v_code, 'course', v_course))) -> 'legs' -> 0;
  if (leg ->> 'stop_s')::numeric <> 0 then
    raise exception 'PROOF 300 FAIL: the economy open: a call of % s', leg ->> 'stop_s';
  end if;
  update public.world_config set value = 'true'::jsonb where key = 'economy_closed';
  raise notice 'PASS: HT_CALL — a call takes % s while the economy is closed and 0 while it is open', v_zero ->> 'stop_s';

  -- ── HT_OTHERS ──
  if world.route_legs(v_fa, jsonb_build_array(jsonb_build_object('from', 'LIS', 'to', v_code, 'course', v_course, 'load', v_load))) is not null
     or world.route_legs(v_fa, jsonb_build_array(jsonb_build_object('from', 'LIS', 'to', v_code, 'course', v_course))) is not null then
    raise exception 'PROOF 300 FAIL: another company''s fleet was answered';
  end if;
  v_npc := public.new_house(null, 'Mercador da Carga 300', 'PRT', 'LIS', 'Mercador 300', 'barca', 'Mercador 300', 40000, true);
  select f.id into v_nfl from public.fleets f where f.player_id = v_npc;
  v_kn := voyage.fleet_speed(v_nfl);
  if v_kn is null or v_kn <= 0 or v_kn is distinct from voyage.fleet_speed_of(voyage.fleet_speed_parts(v_nfl), null, null) then
    raise exception 'PROOF 300 FAIL: a merchant''s speed: %', v_kn;
  end if;
  raise notice 'PASS: HT_OTHERS — a fleet that is not the caller''s answers null with or without a load; a merchant sails at % knots, her one speed rule', v_kn;
end
$p$;
