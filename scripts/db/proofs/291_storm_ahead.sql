-- ═══════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 291 - STORM AHEAD  (migration 0597; docs/design/worthy-2026-12-27.md slice 1; docs/dev-log/2026-12-27-storm-ahead.md)
--
--   The migration's own probe sails one storm from the sheet to the sale. This proof holds the rest: the odds and coin the Send sheet
--   shows are the storm's own at every harbour she can sail for from Lisbon and at several cargoes, and no departure goes another way
--   (so a fleet on Repeat or on a job meets the same storm); the ends drawn match the odds shown; her standing answer is the default,
--   a press at sea changes it, and none is taken once she has landed; a company in her first sales meets none; the poorest company
--   (one ship, every coin in the cargo) loses nothing she does not have and sells her whole cargo; a loss is in her sale's trip figure
--   and in the week's profit, and the coin she lost is the coin the city got. Rolled back by proof.mjs.
--   THE DAY: every sailing scene starts at 01:00 UTC of the day it runs, so none straddles a UTC midnight.
--
-- @pass ST_SHOWN_IS_SETTLED  at the nearest harbours of each water level with a stored course from Lisbon (up to 14, of two levels or more) and three cargoes, the sheet's storm options and level are the event's own, to the byte; voyage.depart is the one door a voyage is made by and the one caller of the plan
-- @pass ST_ODDS              over 2,000 voyages Push on holds within 0.04 of the odds shown at each of the five levels, and a trip meets a storm within 0.03 of the knob
-- @pass ST_DEFAULT           her standing answer (none kept: Shelter) answers the storm at her departure and settles it by 'order'; served open, a press at sea changes it by 'you'; at her arrival or after, a press is refused E_TOO_LATE
-- @pass ST_FIRST_SALES       with five sales she is shown no storm and meets none; with six she is shown one and meets it
-- @pass ST_POOREST           one ship, every coin in the cargo, Push on lost: nothing is taken (the full loss stays on the record), her cargo is whole, and her sale leaves her coin to trade again
-- @pass ST_TRIP_AND_WEEK     a storm's loss is paid by her purse to the harbour she made (her coin less, the city's more, by the same figure), is told in her next sale's trip_net (profit - tax - wages - dock fee - sea) and so in public.week_profit
-- @pass ST_ONE_KIND          with sea_choices_storm_only, 40 departures meet 40 storms and nothing else
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0597-4000-8000-0000000002a1';
  v_day   timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_to    uuid;
  v_good  text;
  v_gid   uuid;
  v_a     uuid;
  v_fa    uuid;
  v_vy    uuid;
  v_eta   timestamptz;
  v_c     public.sea_choices%rowtype;
  v_opt   jsonb;
  v_res   jsonb;
  v_r     jsonb;
  v_read  jsonb;
  v_ev    jsonb;
  h       record;
  v_n     int := 0;
  v_lvls  int[] := '{}';
  v_basis int;
  v_bad   text;
  v_p     numeric;
  v_good_n int;
  v_rate  numeric;
  v_l     int;
  v_note  text := '';
  v_purse bigint;
  v_city  bigint;
  v_loss  bigint;
  v_stock bigint;
  v_tries int;
  v_found boolean;
  v_week  bigint;
  v_storms int;
begin
  if v_lis is null then
    raise exception 'ST: there is no Lisbon in this world';
  end if;
  update public.world_config set value = 'true'::jsonb where key in ('sea_choices_enabled', 'sea_orders_enabled', 'city_treasury_enabled');   -- the cities keep their purses, as on production
  update public.world_config set value = to_jsonb(1) where key = 'sea_choices_chance';
  update public.world_config set value = to_jsonb(0) where key in ('sea_choices_trip_min_s', 'sea_choices_after_sales');
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000;
  v_a := public.new_house(c_a, 'Casa da Borrasca 291', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  select g.code, g.id into v_good, v_gid from public.goods g where g.bulk > 0 order by g.bulk, g.code limit 1;
  update public.players p set ducats = 500000 where p.id = v_a;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  update public.ships set water_t = 500, food_t = 500, cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500) where fleet_id = v_fa;
  perform cmd.assume_identity(c_a);

  -- ── ST_SHOWN_IS_SETTLED ──
  for h in
    select q.id, q.code, q.lvl
      from (select b.id, b.code, public.storm_level(v_lis, b.id) as lvl,
                   row_number() over (partition by public.storm_level(v_lis, b.id) order by r.nm, b.code) as nth
              from voyage.reach_from(v_lis) r join public.ports b on b.id = r.port_id and b.kind = 'HARBOUR' and b.id <> v_lis
             where public.sea_course(v_lis, b.id) is not null) q
     where q.nth <= 5
     order by q.lvl, q.nth limit 14
  loop
    foreach v_basis in array array[40, 500, 9000] loop
      begin
        update public.ships set cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, v_basis) where fleet_id = v_fa;
        v_read := world.sea_orders(v_fa, 0, h.code);
        v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, h.id)), v_lis, h.id, v_day + interval '1 hour');
        select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
        if v_c.voyage_id is null or v_c.kind <> 'storm' or v_c.options is distinct from (v_read #> '{kinds,0,options}')
           or v_c.danger is distinct from (v_read->>'level')::numeric or v_c.stake is distinct from (v_read->>'stake')::bigint
           or v_c.danger <> h.lvl or v_c.stake <> least(100000, round(100 * v_basis * 0.20)) then
          v_bad := format('LIS-%s at basis %s: sheet %s / event %s', h.code, v_basis, v_read, to_jsonb(v_c));
        end if;
        raise exception using errcode = 'ZP291';
      exception when sqlstate 'ZP291' then null;
      end;
      if v_bad is not null then
        raise exception 'ST: the storm met is not the storm the sheet showed: %', v_bad;
      end if;
    end loop;
    v_n := v_n + 1;
    if not (h.lvl::int = any (v_lvls)) then v_lvls := v_lvls || h.lvl::int; end if;
  end loop;
  if v_n < 3 or array_length(v_lvls, 1) < 2 then
    raise exception 'ST: too few harbours (%) or water levels (%) from Lisbon to hold the sheet against', v_n, v_lvls;
  end if;
  -- no other door makes a voyage, and no other caller plans an event: a fleet on Repeat, on a job or sent by hand sails through the same two
  select string_agg(p.oid::regprocedure::text, ', ') into v_bad
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and ((p.prosrc ~* 'insert\s+into\s+public\.voyages\M' and p.oid <> 'voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)'::regprocedure)
          or (p.prosrc ~ 'sea_choice_plan\(' and p.oid not in ('voyage.depart(uuid,jsonb,uuid,uuid,timestamp with time zone)'::regprocedure,
                                                                'public.sea_choice_plan(uuid,timestamp with time zone)'::regprocedure)));
  if v_bad is not null then
    raise exception 'ST: a voyage is made, or an event planned, outside voyage.depart: %', v_bad;
  end if;
  raise notice 'PASS: ST_SHOWN_IS_SETTLED — % harbours from Lisbon (water levels %), three cargoes each: the sheet''s options, level and stake are the event''s; voyage.depart alone makes a voyage and plans its event', v_n, v_lvls;

  -- ── ST_ODDS ──
  for v_l in 1 .. 5 loop
    v_opt := public.sea_choice_options('storm', 1000, v_l, 0)->1;
    v_p := (v_opt->>'p')::numeric;
    select count(*) filter (where (public.sea_choice_result(u.v, v_opt)->>'good')::boolean) into v_good_n
      from (select md5('291:' || v_l || ':' || g)::uuid as v from generate_series(1, 2000) g) u;
    if abs(v_good_n / 2000.0 - v_p) > 0.04 then
      raise exception 'ST: Push on at level % is shown % and held % of 2,000', v_l, v_p, v_good_n;
    end if;
    v_note := v_note || format('L%s %s/%s ', v_l, v_p, round(v_good_n / 2000.0, 3));
  end loop;
  update public.world_config set value = to_jsonb(0.15) where key = 'sea_choices_chance';
  select count(*) filter (where voyage.rng(u.v, 0, 'sea_choice') < public.wc_num('sea_choices_chance')) / 4000.0 into v_rate
    from (select md5('291k:' || g)::uuid as v from generate_series(1, 4000) g) u;
  if abs(v_rate - 0.15) > 0.03 then
    raise exception 'ST: a trip meets a storm % of the time, not 0.15', v_rate;
  end if;
  update public.world_config set value = to_jsonb(1) where key = 'sea_choices_chance';
  raise notice 'PASS: ST_ODDS — Push on shown/held over 2,000 voyages: %; met % of 4,000 (0.15)', v_note, round(v_rate, 3);

  -- ── ST_DEFAULT ──
  select r.port_id into v_to from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where r.nm >= 150 and public.sea_course(v_lis, r.port_id) is not null order by r.nm, r.code limit 1;
  update public.ships set cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500) where fleet_id = v_fa;
  begin
    -- none kept: Shelter, by 'order', settled so
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
    select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    if v_c.chosen is distinct from 'shelter' or v_c.decided_by is distinct from 'order' or v_c.appears_at <> v_day + interval '1 hour' then
      raise exception 'ST: with none kept the storm did not take Shelter by order at her departure: %', to_jsonb(v_c);
    end if;
    perform voyage.settle(v_fa, v_eta + interval '1 second');
    select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
    if v_c.state <> 'settled' or v_c.outcome->>'by' <> 'order' or v_c.outcome->>'option' <> 'shelter' or (v_c.outcome->>'amount')::bigint <> -2000 then
      raise exception 'ST: left alone, the storm was not settled by her standing answer: %', to_jsonb(v_c);
    end if;
    raise exception using errcode = 'ZP291';
  exception when sqlstate 'ZP291' then null;
  end;
  begin
    -- served open while she sails; a press changes it by 'you'; at her arrival a press is refused
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, now() - interval '1 minute');
    select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
    select v.eta into v_eta from public.voyages v where v.id = v_vy;
    v_read := world.sea_choices();
    if v_eta <= now() or jsonb_array_length(v_read->'open') <> 1 or v_read #>> '{open,0,chosen}' <> 'shelter' or v_read #>> '{open,0,by}' <> 'order'
       or (v_read #>> '{open,0,deadline}')::timestamptz <> v_eta or (v_read #> '{open,0}') ? 'best' then
      raise exception 'ST: the storm her standing answer took is not served open until her arrival: % (eta %)', left(v_read::text, 500), v_eta;
    end if;
    v_r := cmd.sea_choose(v_vy, 'push');
    select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
    if (v_r->>'ok')::boolean is not true or v_c.chosen <> 'push' or v_c.decided_by <> 'you' or world.sea_choices() #>> '{open,0,chosen}' <> 'push' then
      raise exception 'ST: her press at sea did not change the answer: % / %', v_r, to_jsonb(v_c);
    end if;
    if public.sea_choice_pick(v_a, v_vy, 'shelter', v_eta)->>'ok' is not null then
      raise exception 'ST: a press at her arrival was taken';
    end if;
    raise exception 'ST: a press at her arrival was not refused';
  exception
    when sqlstate 'ZP291' then null;
    when others then
      if sqlerrm !~ '^E_TOO_LATE' then raise; end if;
  end;
  raise notice 'PASS: ST_DEFAULT — none kept: Shelter by order, settled -2,000 of a 10,000 stake; served open to her arrival; a press at sea: by you; at her arrival: E_TOO_LATE';

  -- ── ST_FIRST_SALES ──
  update public.world_config set value = to_jsonb(6) where key = 'sea_choices_after_sales';
  begin
    for v_n in 1 .. 5 loop
      perform public.emit_event(v_a, 'SOLD', jsonb_build_object('proof', 291));
    end loop;
    v_read := world.sea_orders(v_fa, 0, (select p.code from public.ports p where p.id = v_to));
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
    if v_read is distinct from '{"on": false}'::jsonb or exists (select 1 from public.sea_choices c where c.voyage_id = v_vy) then
      raise exception 'ST: with five sales she was shown a storm, or met one: %', v_read;
    end if;
    update public.voyages set status = 'ARRIVED' where id = v_vy;
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
    perform public.emit_event(v_a, 'SOLD', jsonb_build_object('proof', 291));
    v_read := world.sea_orders(v_fa, 0, (select p.code from public.ports p where p.id = v_to));
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '2 hours');
    if (v_read->>'on')::boolean is not true or not exists (select 1 from public.sea_choices c where c.voyage_id = v_vy and c.kind = 'storm') then
      raise exception 'ST: with six sales she was shown no storm, or met none: %', v_read;
    end if;
    raise exception using errcode = 'ZP291';
  exception when sqlstate 'ZP291' then null;
  end;
  update public.world_config set value = to_jsonb(0) where key = 'sea_choices_after_sales';
  raise notice 'PASS: ST_FIRST_SALES — five sales: the sheet {"on": false} and no storm; the sixth: shown and met';

  -- ── ST_POOREST and ST_TRIP_AND_WEEK: Push on, lost. The voyage is the seed, so departures are tried until one loses (3 in 4 hold) ──
  perform cmd.sea_order(v_fa, 'storm', 'push');
  v_found := false;
  for v_tries in 1 .. 80 loop
    begin
      v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
      select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
      if (public.sea_choice_result(v_vy, v_c.options->1)->>'good')::boolean then
        raise exception using errcode = 'ZP291';
      end if;
      v_found := true;
      select v.eta into v_eta from public.voyages v where v.id = v_vy;
      -- THE POOREST: her purse is empty when she lands
      begin
        update public.players set ducats = 0 where id = v_a;
        v_stock := public.fleet_stock_at_cost(v_fa);
        perform voyage.settle(v_fa, v_eta + interval '1 second');
        select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
        if v_c.state <> 'settled' or (v_c.outcome->>'good')::boolean or (v_c.outcome->>'amount')::bigint <> 0 or (v_c.outcome->>'full')::bigint <> -8000
           or (select f.call_sea from public.fleets f where f.id = v_fa) is not null
           or exists (select 1 from public.ledger l where l.player_id = v_a and l.kind = 'SEA_LOSS') then
          raise exception 'ST: an empty purse was charged for the storm: %', to_jsonb(v_c);
        end if;
        if (select f.status from public.fleets f where f.id = v_fa) <> 'DOCKED' or public.fleet_stock_at_cost(v_fa) <> v_stock or v_stock <> 50000 then
          raise exception 'ST: the poorest company did not land with her whole cargo: stock % (was %)', public.fleet_stock_at_cost(v_fa), v_stock;
        end if;
        v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid));
        select p.ducats into v_purse from public.players p where p.id = v_a;
        if (v_r->>'sea')::bigint <> 0 or v_purse <= 0 or (v_r->>'total')::bigint <= 0 then
          raise exception 'ST: the poorest company could not sell her cargo, or was left with nothing: % (purse %)', v_r, v_purse;
        end if;
        v_note := format('purse 0 at her arrival, Push on lost: taken 0 of 8,000; she sold her 100 %s for %s and holds %s', v_good, v_r->>'total', v_purse);
        raise exception using errcode = 'ZQ291';
      exception when sqlstate 'ZQ291' then null;
      end;
      raise notice 'PASS: ST_POOREST — % (departure % of the tries)', v_note, v_tries;
      -- THE SAME STORM WITH COIN IN HER PURSE: the loss is hers, the city's gain, and in her sale's trip figure and the week's profit
      select p.ducats into v_purse from public.players p where p.id = v_a;
      select t.ducats into v_city from public.port_treasury t where t.port_id = v_to;
      perform voyage.settle(v_fa, v_eta + interval '1 second');
      select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
      v_loss := -(v_c.outcome->>'amount')::bigint;
      if v_loss <> 8000 or (select coalesce(sum(l.ducats_delta), 0) from public.ledger l where l.player_id = v_a and l.kind = 'SEA_LOSS') <> -8000
         or (select f.call_sea from public.fleets f where f.id = v_fa) is distinct from 8000::bigint then
        raise exception 'ST: Push on lost and the loss is not 0.80 of the stake on her ledger and her fleet: %', to_jsonb(v_c);
      end if;
      -- the arrival also charges the dock fee and its like to the same city; the storm's own coin is told by its two rows
      if not exists (select 1 from public.treasury_flows t where t.port_id = v_to and t.kind = 'SEA_LOSS' and t.ducats = 8000 and t.player_id = v_a) then
        raise exception 'ST: the harbour she made was not paid the storm''s coin';
      end if;
      v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid));
      select e.payload into v_ev from public.events e where e.player_id = v_a and e.kind = 'SOLD' and e.payload ? 'trip_net' order by e.created_at desc, e.id desc limit 1;
      select coalesce(sum(w.n), 0) into v_week from public.week_profit(v_a, now() - interval '1 minute', now() + interval '1 minute') w;
      if (v_ev->>'sea')::bigint <> 8000
         or (v_ev->>'trip_net')::bigint <> (v_ev->>'profit')::bigint - (v_ev->>'tax')::bigint - (v_ev->>'wages')::bigint - (v_ev->>'dock_fee')::bigint - 8000
         or v_week <> (v_ev->>'trip_net')::bigint or (select f.call_sea from public.fleets f where f.id = v_fa) is not null then
        raise exception 'ST: the storm''s loss is not in her sale''s trip figure or the week''s profit: % / week %', v_ev, v_week;
      end if;
      raise notice 'PASS: ST_TRIP_AND_WEEK — Push on lost 8,000 of a 10,000 stake: her ledger -8,000, the city''s +8,000; her sale: profit % - tax % - wages % - dock % - sea 8,000 = trip_net %; week_profit %',
        v_ev->>'profit', v_ev->>'tax', v_ev->>'wages', v_ev->>'dock_fee', v_ev->>'trip_net', v_week;
      raise exception using errcode = 'ZP291';
    exception when sqlstate 'ZP291' then null;
    end;
    exit when v_found;
  end loop;
  if not v_found then
    raise exception 'ST: 80 departures and Push on never lost (it holds 3 in 4)';
  end if;

  -- ── ST_ONE_KIND ──
  v_storms := 0;
  for v_tries in 1 .. 40 loop
    begin
      v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
      if (select c.kind from public.sea_choices c where c.voyage_id = v_vy) = 'storm' then
        raise exception using errcode = 'ZS291';
      end if;
      raise exception using errcode = 'ZP291';
    exception
      when sqlstate 'ZS291' then v_storms := v_storms + 1;
      when sqlstate 'ZP291' then null;
    end;
  end loop;
  if v_storms <> 40 then
    raise exception 'ST: 40 departures met % storms', v_storms;
  end if;
  raise notice 'PASS: ST_ONE_KIND — 40 departures, 40 storms, no wreck and no strange sail';
end
$p$;
