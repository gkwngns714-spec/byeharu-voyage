-- ═══════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 296 - SHORT WEATHER  (migration 0602; docs/dev-log/2026-12-27-short-weather.md)
--
--   The migration's own probe holds the cut and the predicted arrival. This proof SETTLES, with the days rolled as hard as a sea may
--   roll them (hazard_base at its check's ceiling 0.05, each leg's factor at its ceiling 5: one day in four) and only storm and calm
--   in the mix, all set here and rolled back: 60 short trips and 40 long ones of a company each land within a quarter of their own
--   length, with no more sea-days than that allows, and several are delayed right up to the cap; what the game predicted is what it
--   settled; the knob at 1000 is the table's hours; a merchant's day is the table's under both; and a voyage whose first day was
--   settled under the old rule keeps those hours, gains none after the cap comes, and lands. Rolled back by proof.mjs.
--   (The old rule is held by its hours, not by settling at these odds for long: every delay breeds days that are rolled again.)
--
-- @pass SW_SHORT       60 of a company's nearest trips: each settled within a quarter of its length and in one sea-day; some met weather and were held at the cap
-- @pass SW_LONG        40 trips of several sea-days: each within a quarter of its length, with no more sea-days than ceil(1.25 x its own)
-- @pass SW_PREDICTED   on every one of the 100, voyage.arrival_at before the settle is the eta the settle reached
-- @pass SW_OLD_RULE    with the knob at 1000 a company's storm and calm days cost the table's hours; a merchant's cost them at 0.25 and at 1000
-- @pass SW_OTHER_TRIPS  an open-sea stop and a turn at sea are held to a quarter of their own length; a battle's hold is recorded whole and counts as hours already lost; a tow makes no voyage
-- @pass SW_UNDER_WAY   a voyage whose first day was settled under the old rule, with more hours than the cap, keeps them; the days settled under the cap add none; she lands
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0602-4000-8000-0000000002a1';
  c_b     constant uuid := '00000000-0602-4000-8000-0000000002b1';
  v_day   timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_dep   timestamptz;
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_near  uuid;
  v_far   uuid;
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_fb    uuid;
  v_vy    uuid;
  v_sim   numeric;
  v_cap   numeric;
  v_plan  interval;
  v_pred  timestamptz;
  v_eta   timestamptz;
  v_dly   numeric;
  v_sum   numeric;
  v_old   numeric;
  v_first numeric;
  v_days  int;
  v_md5   text;
  v_met   int;
  v_held  int;
  v_all   int := 0;
  v_found boolean;
  t       record;
  i       int;
begin
  v_dep := v_day + interval '1 hour';
  update public.world_config set value = to_jsonb(1) where key = 'hazard_p_max';
  update public.world_config set value = to_jsonb(0.25) where key = 'hazard_delay_max_share';
  update public.world_config set value = 'false'::jsonb where key in ('skills_bite', 'sea_choices_enabled', 'happenings_bite', 'economy_closed');
  update public.seas set hazard_base = 0.05;
  -- (storm and calm alone: no pirate, no navy, and no day that only gives time back)
  -- (a weight must stay above nought: the others go to the smallest a numeric(6,4) holds, as 0059's probe pins a kind; 4 days in 10,000)
  update public.voyage_event_kinds set mix_base = case when code in ('STORM', 'CALM') then 1 else 0.0001 end, mix_danger = 0, mix_raiders = 0 where in_sea_mix;
  select r.port_id into v_near from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where public.sea_course(v_lis, r.port_id) is not null order by r.nm, r.code limit 1;
  select r.port_id into v_far from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where r.nm between 700 and 1100 and public.sea_course(v_lis, r.port_id) is not null order by r.nm, r.code limit 1;
  if v_near is null or v_far is null then
    raise exception 'SW: the world has no near and far harbour with a stored course from Lisbon';
  end if;
  v_a := public.new_house(c_a, 'Casa do Tempo 296', 'PRT');
  v_b := public.new_house(null, 'Mercador do Tempo 296', 'PRT', 'LIS', 'Mercador 296', 'barca', 'Mercador 296', 40000, true);
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  select f.id into v_fb from public.fleets f where f.player_id = v_b;
  update public.ships set water_t = 5000, food_t = 5000, cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id in (v_fa, v_fb);

  -- ── SW_SHORT, SW_LONG, SW_PREDICTED ──
  for t in select * from (values ('SHORT', v_near, 60), ('LONG', v_far, 40)) x(name, port, n) loop
    v_met := 0;
    v_held := 0;
    for i in 1 .. t.n loop
      begin
        update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
        v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, t.port)), v_lis, t.port, v_dep);
        update public.voyages v set path = (select jsonb_agg(e.x || jsonb_build_object('hazard_mult', 5) order by e.n) from jsonb_array_elements(v.path) with ordinality e(x, n))
         where v.id = v_vy;
        v_sim := voyage.sim_hours(v_vy);
        v_cap := round(0.25 * v_sim, 2);
        select v.eta - v.departed_at into v_plan from public.voyages v where v.id = v_vy;
        v_pred := voyage.arrival_at(v_vy, v_dep + interval '900 days');
        perform voyage.settle(v_fa, v_dep + interval '900 days');
        select v.eta, v.delay_hours into v_eta, v_dly from public.voyages v where v.id = v_vy;
        select coalesce(sum((ve.payload->>'delay_hours')::numeric), 0) into v_sum from public.voyage_events ve where ve.voyage_id = v_vy;
        if (select v.status from public.voyages v where v.id = v_vy) <> 'ARRIVED' or v_dly > v_cap or v_dly < 0
           or v_eta > v_dep + v_plan * 1.25 + interval '1 second' or v_eta < v_dep + v_plan - interval '1 second'
           or v_sum <> v_dly or voyage.total_days(v_vy) > ceil(1.25 * v_sim / 24) or (t.name = 'SHORT' and voyage.total_days(v_vy) <> 1) then
          raise exception 'SW: % trip % (% sim-hours, planned %): delay % h (cap %), eta % after sailing, % sea-days, recorded %', t.name, i, round(v_sim, 2), v_plan,
            v_dly, v_cap, v_eta - v_dep, voyage.total_days(v_vy), v_sum;
        end if;
        if v_pred is distinct from v_eta then
          raise exception 'SW: % trip %: predicted % and settled %', t.name, i, v_pred - v_dep, v_eta - v_dep;
        end if;
        raise exception using errcode = case when v_dly >= v_cap then 'ZH296' when v_dly > 0 then 'ZM296' else 'ZP296' end;
      exception
        when sqlstate 'ZH296' then v_met := v_met + 1; v_held := v_held + 1;
        when sqlstate 'ZM296' then v_met := v_met + 1;
        when sqlstate 'ZP296' then null;
      end;
    end loop;
    if v_held = 0 then
      raise exception 'SW: % trips at one day in four met weather % times and none was held at the cap', t.n, v_met;
    end if;
    v_all := v_all + t.n;
    raise notice 'PASS: SW_% — % trips of % sim-hours (planned %, the cap % h): every one landed within a quarter of its length; % met weather, % were held at the cap',
      t.name, t.n, round(v_sim, 2), v_plan, v_cap, v_met, v_held;
  end loop;
  raise notice 'PASS: SW_PREDICTED — on all % trips the arrival read before the settle was the eta the settle reached', v_all;

  -- ── SW_OLD_RULE: the table's hours at 1000 for a company; for a merchant at 0.25 and at 1000 ──
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id in (v_fa, v_fb);
  begin
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_near)), v_lis, v_near, v_dep);
    v_first := voyage.day_delay_for(v_vy, 'STORM', 0.5, 0);
    update public.world_config set value = to_jsonb(1000) where key = 'hazard_delay_max_share';
    v_old := voyage.day_delay_for(v_vy, 'STORM', 0.5, 0) + voyage.day_delay_for(v_vy, 'CALM', 1, 500);
    if v_first >= 36 or v_old <> 132 then
      raise exception 'SW: a company''s storm day cost % h under the cap and storm + calm % h at 1000 (132)', v_first, v_old;
    end if;
    raise exception using errcode = 'ZP296';
  exception when sqlstate 'ZP296' then null;
  end;
  begin
    v_vy := voyage.depart(v_fb, voyage.segments_from_course(public.sea_course(v_lis, v_near)), v_lis, v_near, v_dep);
    v_old := voyage.day_delay_for(v_vy, 'STORM', 0.5, 0) + voyage.day_delay_for(v_vy, 'CALM', 1, 500);
    update public.world_config set value = to_jsonb(1000) where key = 'hazard_delay_max_share';
    v_sum := voyage.day_delay_for(v_vy, 'STORM', 0.5, 0) + voyage.day_delay_for(v_vy, 'CALM', 1, 500);
    if v_old <> 132 or v_sum <> 132 then
      raise exception 'SW: a merchant''s day is not the table''s under both knobs: % / %', v_old, v_sum;
    end if;
    raise exception using errcode = 'ZP296';
  exception when sqlstate 'ZP296' then null;
  end;
  raise notice 'PASS: SW_OLD_RULE — the knob at 1000: a storm day 36 h and a calm 24 to 96 h for a company, as before (under the cap the same storm day cost % h); a merchant''s day costs the table''s hours at 0.25 and at 1000', v_first;

  -- ── SW_UNDER_WAY: the first day settled under the old rule with weather on it, then the cap comes ──
  v_found := false;
  for i in 1 .. 60 loop
    begin
      update public.world_config set value = to_jsonb(1000) where key = 'hazard_delay_max_share';
      v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_far)), v_lis, v_far, v_dep);
      update public.voyages v set path = (select jsonb_agg(e.x || jsonb_build_object('hazard_mult', 5) order by e.n) from jsonb_array_elements(v.path) with ordinality e(x, n))
       where v.id = v_vy;
      v_sim := voyage.sim_hours(v_vy);
      v_cap := round(0.25 * v_sim, 2);
      perform voyage.settle(v_fa, voyage.day_ends_at(v_vy, 1) + interval '1 second');
      select v.delay_hours, v.eta, v.last_settled_day into v_first, v_eta, v_days from public.voyages v where v.id = v_vy;
      if v_first <= v_cap or v_days < 1 then
        raise exception using errcode = 'ZP296';   -- a quiet first day: another voyage
      end if;
      select md5(string_agg(ve.day_index || ':' || ve.kind || ':' || ve.payload::text, '|' order by ve.day_index)) into v_md5
        from public.voyage_events ve where ve.voyage_id = v_vy and ve.day_index <= v_days;
      update public.world_config set value = to_jsonb(0.25) where key = 'hazard_delay_max_share';
      perform voyage.settle(v_fa, v_dep + interval '900 days');
      if (select v.status from public.voyages v where v.id = v_vy) <> 'ARRIVED'
         or (select md5(string_agg(ve.day_index || ':' || ve.kind || ':' || ve.payload::text, '|' order by ve.day_index))
               from public.voyage_events ve where ve.voyage_id = v_vy and ve.day_index <= v_days) is distinct from v_md5
         or exists (select 1 from public.voyage_events ve where ve.voyage_id = v_vy and ve.day_index > v_days
                       and coalesce((ve.payload->>'delay_hours')::numeric, 0) > 0)
         or (select v.delay_hours from public.voyages v where v.id = v_vy) <> v_first
         or (select v.eta from public.voyages v where v.id = v_vy) <> v_eta then
        raise exception 'SW: a voyage under way when the cap came gained hours after it, lost a recorded day, moved her eta or did not land: first % h, now % h',
          v_first, (select v.delay_hours from public.voyages v where v.id = v_vy);
      end if;
      v_found := true;
      raise notice 'PASS: SW_UNDER_WAY — % sim-hours (the cap % h): her first day, settled under the old rule, recorded % h; the cap then added none over % more day(s), her recorded day is as it was, her eta did not move, and she landed (try %)',
        round(v_sim, 2), v_cap, v_first, voyage.total_days(v_vy) - v_days, i;
      raise exception using errcode = 'ZP296';
    exception when sqlstate 'ZP296' then null;
    end;
    exit when v_found;
  end loop;
  if not v_found then
    raise exception 'SW: 60 departures at one day in four and no first day met weather';
  end if;

  -- ── SW_OTHER_TRIPS: the trips a plain harbour-to-harbour sailing is not ──
  -- (1) AN OPEN-SEA STOP (no harbour at its end) and (2) A TURN AT SEA (a new leg that leaves from open water, as cmd.divert makes):
  --     each is a voyage of its own, held to a quarter of ITS OWN length; the turned leg starts with no hours of the leg it left
  for t in select * from (values ('an open-sea stop', v_lis, null::uuid), ('a turn at sea', null::uuid, v_far)) x(name, o, d) loop
    v_found := false;
    for i in 1 .. 60 loop
      begin
        update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
        v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_far)), t.o, t.d, v_dep);
        update public.voyages v set path = (select jsonb_agg(e.x || jsonb_build_object('hazard_mult', 5) order by e.n) from jsonb_array_elements(v.path) with ordinality e(x, n))
         where v.id = v_vy;
        v_sim := voyage.sim_hours(v_vy);
        v_cap := round(0.25 * v_sim, 2);
        select v.eta - v.departed_at into v_plan from public.voyages v where v.id = v_vy;
        v_pred := voyage.arrival_at(v_vy, v_dep + interval '900 days');
        perform voyage.settle(v_fa, v_dep + interval '900 days');
        select v.eta, v.delay_hours into v_eta, v_dly from public.voyages v where v.id = v_vy;
        if (select v.status from public.voyages v where v.id = v_vy) = 'SAILING' or v_dly > v_cap or v_dly < 0
           or v_eta > v_dep + v_plan * 1.25 + interval '1 second' or v_pred is distinct from v_eta then
          raise exception 'SW: %: delay % h (cap %), eta % after sailing (planned %), predicted %, status %', t.name, v_dly, v_cap, v_eta - v_dep, v_plan, v_pred - v_dep,
            (select v.status from public.voyages v where v.id = v_vy);
        end if;
        if v_dly = v_cap then
          v_found := true;
        end if;
        raise exception using errcode = 'ZP296';
      exception when sqlstate 'ZP296' then null;
      end;
      exit when v_found;
    end loop;
    if not v_found then
      raise exception 'SW: %: 60 sailings and none met weather', t.name;
    end if;
  end loop;
  -- (3) A BATTLE'S HOLD (voyage.hold) is not weather: it is recorded whole, and it counts as hours already lost. A hold longer than
  --     the cap leaves the weather no room; a short one leaves the rest
  for t in select * from (values ('a long hold', interval '30 minutes'), ('a short hold', interval '1 minute')) x(name, held) loop
    v_found := false;
    for i in 1 .. 60 loop
      begin
        update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
        v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_far)), v_lis, v_far, v_dep);
        update public.voyages v set path = (select jsonb_agg(e.x || jsonb_build_object('hazard_mult', 5) order by e.n) from jsonb_array_elements(v.path) with ordinality e(x, n))
         where v.id = v_vy;
        v_sim := voyage.sim_hours(v_vy);
        v_cap := round(0.25 * v_sim, 2);
        perform voyage.settle(v_fa, v_dep + interval '1 second');
        perform voyage.hold(v_fa, v_dep + interval '1 second' + t.held, v_dep + interval '1 second');
        select (ve.payload->>'delay_hours')::numeric into v_first from public.voyage_events ve where ve.voyage_id = v_vy and ve.kind = 'BATTLE';
        perform voyage.settle(v_fa, v_dep + interval '900 days');
        select v.delay_hours into v_dly from public.voyages v where v.id = v_vy;
        select coalesce(sum((ve.payload->>'delay_hours')::numeric), 0) into v_sum from public.voyage_events ve where ve.voyage_id = v_vy and ve.kind <> 'BATTLE';
        if (select v.status from public.voyages v where v.id = v_vy) <> 'ARRIVED' or v_first is null
           or (select (ve.payload->>'delay_hours')::numeric from public.voyage_events ve where ve.voyage_id = v_vy and ve.kind = 'BATTLE') <> v_first
           or v_dly <> v_first + v_sum or v_sum < 0 or v_sum > greatest(0, v_cap - v_first) then
          raise exception 'SW: %: held % h, weather added % h (cap %), the voyage carries % h', t.name, v_first, v_sum, v_cap, v_dly;
        end if;
        -- the scene is told once the weather was met: a long hold leaves it nothing, a short one the room under the cap
        if (v_first >= v_cap and exists (select 1 from public.voyage_events ve where ve.voyage_id = v_vy and ve.kind in ('STORM', 'CALM')))
           or (v_first < v_cap and v_sum = v_cap - v_first) then
          v_found := true;
          v_md5 := coalesce(v_md5, '') || format('%s: held %s h, weather added %s h of a cap of %s; ', t.name, v_first, v_sum, v_cap);
        end if;
        raise exception using errcode = 'ZP296';
      exception when sqlstate 'ZP296' then null;
      end;
      exit when v_found;
    end loop;
    if not v_found then
      raise exception 'SW: %: 60 sailings and none met weather', t.name;
    end if;
  end loop;
  -- (4) A TOW sails nothing: public.tow_for moves a wreck to a yard with no voyage, so no day of it is rolled and nothing is to cap
  if (select p.prosrc from pg_proc p where p.oid = 'public.tow_for(uuid,uuid)'::regprocedure) ~* 'voyage\.depart|insert\s+into\s+public\.voyages' then
    raise exception 'SW: a tow makes a voyage: its weather must be played';
  end if;
  raise notice 'PASS: SW_OTHER_TRIPS — an open-sea stop and a leg that leaves from open water (a turn at sea) are each held to a quarter of their own length; %a tow makes no voyage',
    substr(v_md5, 33);
end
$p$;
