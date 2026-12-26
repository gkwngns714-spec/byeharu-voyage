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
-- @pass ST_OWED              one ship, every coin in the cargo, Push on lost: the loss is owed whole and her cargo is whole; a sale pays it out of HALF of its own profit and no more (a thin sale, a great debt, a Storage sale; a losing sale nothing) and always leaves her the cargo's cost and the other half
-- @pass ST_TURN              a leg turned back in its first mile (ABORTED, back at the quay) keeps its storm on her next leg from that harbour, played for the greater stake (a small cargo's storm does not cover a great cargo); a calm aborted leg draws afresh, by the new leg alone; the same from anchor
-- @pass ST_BY_LENGTH         a trip shorter than sea_choices_full_s meets a storm in proportion to its length: met exactly when the trip's draw is under chance x seconds / full_s
-- @pass ST_LOCK_ORDER        the sale, the Storage sale and the settle take the company's row before her dues
-- @pass ST_DUES              the coin a storm took is the company's to tell: cargo put ashore and a sale with no cost on record leave it; another fleet's counted sale tells it, once
-- @pass ST_TRIP_AND_WEEK     a storm's loss is paid by her purse to the harbour she made (her coin less, the city's more, by the same figure), is told in her next sale's trip_net (profit - tax - wages - dock fee - sea) and so in public.week_profit, and the Report has no second line for it
-- @pass ST_OPEN_SEA          a trip by way of a point of open sea is one trip: judged when she sails for the harbour, from her last harbour, by one draw; a stop set again keeps the answer and the storm; a point of open sea settles nothing
-- @pass ST_EACH_FLEET        another fleet's open storm shields nobody: 10 of 10 departures meet their own, and both are served open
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
  v_fb    uuid;
  v_vy2   uuid;
begin
  if v_lis is null then
    raise exception 'ST: there is no Lisbon in this world';
  end if;
  update public.world_config set value = 'true'::jsonb where key in ('sea_choices_enabled', 'sea_orders_enabled', 'city_treasury_enabled');   -- the cities keep their purses, as on production
  update public.world_config set value = to_jsonb(1) where key = 'sea_choices_chance';
  -- every trip is asked at the full chance here (sea_choices_full_s 0); ST_BY_LENGTH holds the scaling
  update public.world_config set value = to_jsonb(0) where key in ('sea_choices_trip_min_s', 'sea_choices_after_sales', 'sea_choices_full_s');
  -- no day's hazard on these voyages (as proof 258): a gale or a calm would delay her past the eta the scenes settle at
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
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

  -- ── ST_OWED and ST_TRIP_AND_WEEK: Push on, lost. The voyage is the seed, so departures are tried until one loses (3 in 4 hold) ──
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
      -- THE POOREST: her purse is empty when she lands. Nothing can be taken, so the whole loss is OWED; her cargo is whole
      begin
        update public.players set ducats = 0 where id = v_a;
        v_stock := public.fleet_stock_at_cost(v_fa);
        perform voyage.settle(v_fa, v_eta + interval '1 second');
        select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
        if v_c.state <> 'settled' or (v_c.outcome->>'good')::boolean or (v_c.outcome->>'amount')::bigint <> 0 or (v_c.outcome->>'full')::bigint <> -8000
           or (v_c.outcome->>'owed')::bigint <> 8000
           or (select d.owed from public.sea_dues d where d.player_id = v_a) is distinct from 8000::bigint
           or (select d.told from public.sea_dues d where d.player_id = v_a) <> 0
           or exists (select 1 from public.ledger l where l.player_id = v_a and l.kind = 'SEA_LOSS') then
          raise exception 'ST: an empty purse: the loss is not owed whole: % / %', to_jsonb(v_c), (select to_jsonb(d) from public.sea_dues d where d.player_id = v_a);
        end if;
        if (select f.status from public.fleets f where f.id = v_fa) <> 'DOCKED' or public.fleet_stock_at_cost(v_fa) <> v_stock or v_stock <> 50000 then
          raise exception 'ST: the poorest company did not land with her whole cargo: stock % (was %)', public.fleet_stock_at_cost(v_fa), v_stock;
        end if;
        -- (1) A SALE WITH NO COST ON RECORD takes nothing and clears nothing (it has no trip_net)
        begin
          update public.ships set cargo_basis = '{}'::jsonb where fleet_id = v_fa;
          v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid));
          if v_r->>'trip_net' is not null or coalesce((v_r->>'sea')::bigint, 0) <> 0
             or (select d.owed from public.sea_dues d where d.player_id = v_a) <> 8000 then
            raise exception 'ST: a sale with no cost on record told or paid the sea''s coin: %', v_r;
          end if;
          raise exception using errcode = 'ZQ291';
        exception when sqlstate 'ZQ291' then null;
        end;
        -- (2) A SALE THAT BARELY PAYS: the cargo's cost is set 1,000 under what the harbour gives, so the sale's own profit is about
        --     1,000: it pays HALF of that profit after tax, wages and the dock fee (sea_dues_share), the rest stays owed, and she keeps
        --     the cost and the other half
        begin
          select q.total into v_week from world.quote(v_to, v_gid, 100, 'sell', null, v_fa) q;
          update public.ships set cargo_basis = jsonb_build_object(v_good, (v_week - 1000) / 100.0) where fleet_id = v_fa;
          v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid));
          select p.ducats into v_purse from public.players p where p.id = v_a;
          v_loss := (v_r->>'sea')::bigint;
          v_stock := (v_r->>'profit')::bigint - (v_r->>'tax')::bigint - (v_r->>'wages')::bigint - (v_r->>'dock_fee')::bigint;   -- the sale's own profit
          if v_loss <= 0 or v_loss > 500 or v_loss <> floor(v_stock * 0.5)
             or (v_r->>'trip_net')::bigint <> v_stock - v_loss
             or (select d.owed from public.sea_dues d where d.player_id = v_a) <> 8000 - v_loss
             or (select coalesce(sum(l.ducats_delta), 0) from public.ledger l where l.player_id = v_a and l.kind = 'SEA_LOSS') <> -v_loss
             or v_purse < (v_r->>'cost')::bigint then
            raise exception 'ST: a sale that barely pays did not pay the sea out of its profit alone: % (purse %, owed %)', v_r, v_purse,
              (select d.owed from public.sea_dues d where d.player_id = v_a);
          end if;
          v_note := format('a sale that left %s after tax and wages paid half, %s, and left her %s (the cargo cost %s); %s still owed', v_stock, v_loss, v_purse, v_r->>'cost', 8000 - v_loss);
          raise exception using errcode = 'ZQ291';
        exception when sqlstate 'ZQ291' then null;
        end;
        -- (3) A LOSING SALE pays nothing
        begin
          update public.ships set cargo_basis = jsonb_build_object(v_good, 1000000) where fleet_id = v_fa;
          v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid));
          if (v_r->>'sea')::bigint <> 0 or (select d.owed from public.sea_dues d where d.player_id = v_a) <> 8000 then
            raise exception 'ST: a losing sale paid the sea: %', v_r;
          end if;
          raise exception using errcode = 'ZQ291';
        exception when sqlstate 'ZQ291' then null;
        end;
        -- (4) HER CARGO PUT ASHORE AND SOLD FROM STORAGE pays it too (the Storage sale's own door)
        begin
          perform public.sea_dues_collect(v_a, v_to, 3000);
          if (select d.owed from public.sea_dues d where d.player_id = v_a) <> 8000 then
            raise exception 'ST: an empty purse was asked for the owed coin';
          end if;
          update public.players set ducats = 2500 where id = v_a;
          v_loss := public.sea_dues_collect(v_a, v_to, 3000);   -- its own statement: an OR's terms are not evaluated in the order written
          if v_loss <> 1500 or (select d.owed from public.sea_dues d where d.player_id = v_a) <> 6500
             or (select p.ducats from public.players p where p.id = v_a) <> 1000 then
            raise exception 'ST: a Storage sale with a profit of 3,000 did not pay half of it (1,500) toward the owed coin: %', v_loss;
          end if;
          raise exception using errcode = 'ZQ291';
        exception when sqlstate 'ZQ291' then null;
        end;
        -- (5) A GREAT DEBT: she owes 500,000; a sale that pays well gives half of its own profit and no more
        begin
          update public.sea_dues set owed = 500000 where player_id = v_a;
          v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid));
          v_stock := (v_r->>'profit')::bigint - (v_r->>'tax')::bigint - (v_r->>'wages')::bigint - (v_r->>'dock_fee')::bigint;
          select p.ducats into v_purse from public.players p where p.id = v_a;
          if (v_r->>'sea')::bigint <> floor(v_stock * 0.5) or (v_r->>'trip_net')::bigint <> v_stock - floor(v_stock * 0.5)
             or (select d.owed from public.sea_dues d where d.player_id = v_a) <> 500000 - floor(v_stock * 0.5)
             or v_purse < (v_r->>'cost')::bigint + v_stock - floor(v_stock * 0.5) - 1 then
            raise exception 'ST: a sale gave more than half its profit to a great debt: % (purse %)', v_r, v_purse;
          end if;
          raise exception using errcode = 'ZQ291';
        exception when sqlstate 'ZQ291' then null;
        end;
        -- (6) A SALE THAT PAYS WELL pays it all, tells it, and she can load again
        v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid));
        select p.ducats into v_purse from public.players p where p.id = v_a;
        if (v_r->>'sea')::bigint <> 8000 or (select d.owed from public.sea_dues d where d.player_id = v_a) <> 0
           or (v_r->>'trip_net')::bigint <> (v_r->>'profit')::bigint - (v_r->>'tax')::bigint - (v_r->>'wages')::bigint - (v_r->>'dock_fee')::bigint - 8000
           or (select coalesce(sum(l.ducats_delta), 0) from public.ledger l where l.player_id = v_a and l.kind = 'SEA_LOSS') <> -8000
           or v_purse < (v_r->>'cost')::bigint then
          raise exception 'ST: the poorest company''s sale did not pay what she owed, or left her under the cargo''s cost: % (purse %)', v_r, v_purse;
        end if;
        v_note := format('purse 0 at her arrival, Push on lost: taken 0, owed 8,000; %s; her full sale paid the 8,000 out of a profit of %s and left her %s', v_note, v_r->>'profit', v_purse);
        raise exception using errcode = 'ZQ291';
      exception when sqlstate 'ZQ291' then null;
      end;
      raise notice 'PASS: ST_OWED — % (departure % of the tries)', v_note, v_tries;
      -- A PURSE THAT HOLDS PART: 3,000 taken now and told, 5,000 owed
      begin
        update public.players set ducats = 3000 where id = v_a;
        perform voyage.settle(v_fa, v_eta + interval '1 second');
        select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
        -- (the arrival's own fees may be charged first, so she pays what the purse still holds: at most 3,000)
        if (v_c.outcome->>'amount')::bigint not between -3000 and -1 or (v_c.outcome->>'owed')::bigint <> 8000 + (v_c.outcome->>'amount')::bigint
           or (select d.told from public.sea_dues d where d.player_id = v_a) <> -(v_c.outcome->>'amount')::bigint
           or (select d.owed from public.sea_dues d where d.player_id = v_a) <> (v_c.outcome->>'owed')::bigint
           or (select p.ducats from public.players p where p.id = v_a) <> 0 then
          raise exception 'ST: a purse of 3,000 did not pay what it held and owe the rest: %', to_jsonb(v_c);
        end if;
        v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid));
        if (v_r->>'sea')::bigint <> 8000 or (select d.told + d.owed from public.sea_dues d where d.player_id = v_a) <> 0 then
          raise exception 'ST: her sale did not tell the coin taken and pay the coin owed, once each: %', v_r;
        end if;
        raise exception using errcode = 'ZQ291';
      exception when sqlstate 'ZQ291' then null;
      end;
      -- THE SAME STORM WITH COIN IN HER PURSE: the loss is hers, the city's gain, and in her sale's trip figure and the week's profit
      select p.ducats into v_purse from public.players p where p.id = v_a;
      perform voyage.settle(v_fa, v_eta + interval '1 second');
      select * into v_c from public.sea_choices c where c.voyage_id = v_vy;
      v_loss := -(v_c.outcome->>'amount')::bigint;
      if v_loss <> 8000 or (v_c.outcome->>'owed')::bigint <> 0
         or (select coalesce(sum(l.ducats_delta), 0) from public.ledger l where l.player_id = v_a and l.kind = 'SEA_LOSS') <> -8000
         or (select d.told from public.sea_dues d where d.player_id = v_a) is distinct from 8000::bigint
         or (select d.owed from public.sea_dues d where d.player_id = v_a) <> 0 then
        raise exception 'ST: Push on lost and the loss is not 0.80 of the stake on her ledger and kept for her next sale: %', to_jsonb(v_c);
      end if;
      -- the arrival also charges the dock fee and its like to the same city; the storm's own coin is told by its two rows
      if not exists (select 1 from public.treasury_flows t where t.port_id = v_to and t.kind = 'SEA_LOSS' and t.ducats = 8000 and t.player_id = v_a) then
        raise exception 'ST: the harbour she made was not paid the storm''s coin';
      end if;
      -- ST_DUES: THE COIN IS THE COMPANY'S TO TELL, AND IS NEVER LOST. Her ship's cargo goes ashore (no sale of this fleet follows), a
      -- sale with no cost on record passes it by, and ANOTHER fleet's counted sale tells it
      begin
        update public.ships set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fa;
        v_fb := public.form_fleet(v_a, 'Segunda 291', v_to);
        perform public.commission_ship(v_a, v_fb, 'barca', 'Segunda 291', true, true);
        update public.ships set cargo = jsonb_build_object(v_good, 20) where fleet_id = v_fb;   -- no cost on record
        v_r := cmd.do_sell(v_fb, jsonb_build_object('good', v_gid));
        if v_r->>'trip_net' is not null or (select d.told from public.sea_dues d where d.player_id = v_a) <> 8000 then
          raise exception 'ST: a sale with no cost on record took the coin a storm cost her: %', v_r;
        end if;
        update public.ships set cargo = jsonb_build_object(v_good, 20), cargo_basis = jsonb_build_object(v_good, 500) where fleet_id = v_fb;
        v_r := cmd.do_sell(v_fb, jsonb_build_object('good', v_gid));
        select coalesce(sum(w.n), 0) into v_week from public.week_profit(v_a, now() - interval '1 minute', now() + interval '1 minute') w;
        if (v_r->>'sea')::bigint <> 8000 or (select d.told from public.sea_dues d where d.player_id = v_a) <> 0
           or (v_r->>'trip_net')::bigint <> (v_r->>'profit')::bigint - (v_r->>'tax')::bigint - (v_r->>'wages')::bigint - (v_r->>'dock_fee')::bigint - 8000
           or v_week <> (v_r->>'trip_net')::bigint then
          raise exception 'ST: another fleet''s counted sale did not tell the coin: % / week %', v_r, v_week;
        end if;
        raise exception using errcode = 'ZQ291';
      exception when sqlstate 'ZQ291' then null;
      end;
      raise notice 'PASS: ST_DUES — 8,000 taken from a fleet whose cargo then went ashore: a sale with no cost on record passed it by; another fleet''s sale told it (sea 8,000) and the week''s profit holds it';
      v_r := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid));
      select e.payload into v_ev from public.events e where e.player_id = v_a and e.kind = 'SOLD' and e.payload ? 'trip_net' order by e.created_at desc, e.id desc limit 1;
      select coalesce(sum(w.n), 0) into v_week from public.week_profit(v_a, now() - interval '1 minute', now() + interval '1 minute') w;
      if (v_ev->>'sea')::bigint <> 8000
         or (v_ev->>'trip_net')::bigint <> (v_ev->>'profit')::bigint - (v_ev->>'tax')::bigint - (v_ev->>'wages')::bigint - (v_ev->>'dock_fee')::bigint - 8000
         or v_week <> (v_ev->>'trip_net')::bigint or (select d.told from public.sea_dues d where d.player_id = v_a) <> 0 then
        raise exception 'ST: the storm''s loss is not in her sale''s trip figure or the week''s profit: % / week %', v_ev, v_week;
      end if;
      -- THE REPORT TELLS EACH COIN ONCE: the stop's lines and its sales' profit add up to what her purse moved there
      v_read := world.report_log();
      if (select count(*) from jsonb_array_elements(v_read->'stops') st, jsonb_array_elements(st->'money') m where m->>'kind' = 'SEA_LOSS') <> 0 then
        raise exception 'ST: the Report tells the storm''s loss beside the profit that already holds it: %', left((v_read->'stops'->0)::text, 900);
      end if;
      raise notice 'PASS: ST_TRIP_AND_WEEK — Push on lost 8,000 of a 10,000 stake: her ledger -8,000, the city''s +8,000; her sale: profit % - tax % - wages % - dock % - sea 8,000 = trip_net %; week_profit %; the Report has no second line for it',
        v_ev->>'profit', v_ev->>'tax', v_ev->>'wages', v_ev->>'dock_fee', v_ev->>'trip_net', v_week;
      raise exception using errcode = 'ZP291';
    exception when sqlstate 'ZP291' then null;
    end;
    exit when v_found;
  end loop;
  if not v_found then
    raise exception 'ST: 80 departures and Push on never lost (it holds 3 in 4)';
  end if;

  -- ── ST_OPEN_SEA: a trip by way of a point of open sea is one trip, drawn once, and a turn at sea sheds nothing ──
  update public.world_config set value = to_jsonb(0.5) where key = 'sea_choices_chance';
  v_n := 0;
  v_storms := 0;
  for v_tries in 1 .. 16 loop
    begin
      -- she leaves Lisbon for a point of open sea: nothing is asked yet
      v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, null, v_day + interval '1 hour');
      if exists (select 1 from public.sea_choices c where c.fleet_id = v_fa and c.state = 'open') then
        raise exception 'ST: a leg bound for open sea was asked';
      end if;
      v_found := voyage.rng(v_vy, 0, 'sea_choice') < 0.5;   -- the trip's one draw, by the leg that left the harbour
      update public.voyages set status = 'ARRIVED' where id = v_vy;
      -- from anchor she sails for the harbour: the trip is judged now, from Lisbon
      v_read := world.sea_orders(v_fa, 0, (select p.code from public.ports p where p.id = v_to));
      v_vy2 := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), null, v_to, v_day + interval '2 hours');
      select * into v_c from public.sea_choices c where c.voyage_id = v_vy2;
      if (v_c.voyage_id is not null) is distinct from v_found
         or (v_found and (v_c.danger <> public.storm_level(v_lis, v_to) or v_c.options is distinct from (v_read #> '{kinds,0,options}'))) then
        raise exception 'ST: a trip by open sea was not judged once, from her last harbour, as the sheet showed (drawn %): % / %', v_found, to_jsonb(v_c), v_read;
      end if;
      -- the stop is cancelled and set again (a turn at sea): the same answer, and a storm met goes on with her
      update public.voyages set status = 'ARRIVED' where id = v_vy2;
      v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), null, v_to, v_day + interval '3 hours');
      if (select count(*) from public.sea_choices c where c.fleet_id = v_fa and c.state = 'open' and c.voyage_id = v_vy) <> (case when v_found then 1 else 0 end)
         or exists (select 1 from public.sea_choices c where c.fleet_id = v_fa and c.state <> 'settled' and c.voyage_id <> v_vy) then
        raise exception 'ST: a stop set again shed her storm, or drew another (drawn %)', v_found;
      end if;
      if v_found then
        -- an arrival at a point of open sea settles nothing; the harbour she makes settles it
        update public.voyages set status = 'ARRIVED' where id = v_vy;
        v_vy2 := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), null, null, v_day + interval '4 hours');
        v_r := public.sea_choice_settle(v_vy2);
        if v_r is not null or (select c.state from public.sea_choices c where c.voyage_id = v_vy2) is distinct from 'open' then
          raise exception 'ST: a storm was settled at a point of open sea, or did not follow her there';
        end if;
        update public.voyages set status = 'ARRIVED' where id = v_vy2;
        v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), null, v_to, v_day + interval '5 hours');
        select v.eta into v_eta from public.voyages v where v.id = v_vy;
        perform voyage.settle(v_fa, v_eta + interval '1 day');
        if (select c.state from public.sea_choices c where c.voyage_id = v_vy) is distinct from 'settled' then
          raise exception 'ST: the storm she carried was not settled in the harbour she made: %', (select to_jsonb(c) from public.sea_choices c where c.fleet_id = v_fa);
        end if;
        raise exception using errcode = 'ZS291';
      end if;
      raise exception using errcode = 'ZP291';
    exception
      when sqlstate 'ZS291' then v_storms := v_storms + 1; v_n := v_n + 1;
      when sqlstate 'ZP291' then v_n := v_n + 1;
    end;
  end loop;
  if v_n <> 16 or v_storms = 0 or v_storms = 16 then
    raise exception 'ST: 16 trips by open sea at a chance of one half met % storms', v_storms;
  end if;
  update public.world_config set value = to_jsonb(1) where key = 'sea_choices_chance';
  raise notice 'PASS: ST_OPEN_SEA — 16 trips Lisbon, a point of open sea, a harbour at chance 0.5: % met a storm, each as the leg that left Lisbon drew; judged from Lisbon as the sheet showed; a stop set again kept it; settled in the harbour, not at the point', v_storms;

  -- ── ST_EACH_FLEET: one fleet's open storm shields no other fleet ──
  begin
    v_fb := public.form_fleet(v_a, 'Segunda 291', v_lis);
    perform public.commission_ship(v_a, v_fb, 'barca', 'Segunda 291', true, true);
    update public.ships set water_t = 500, food_t = 500, cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 10) where fleet_id = v_fb;   -- a decoy: 1,000 of cargo
    v_vy2 := voyage.depart(v_fb, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, now() - interval '30 seconds');
    if not exists (select 1 from public.sea_choices c where c.voyage_id = v_vy2 and c.state = 'open' and c.stake = 200) then
      raise exception 'ST: the decoy fleet met no storm';
    end if;
    v_storms := 0;
    for v_tries in 1 .. 10 loop
      begin
        v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, now() - interval '20 seconds');
        if exists (select 1 from public.sea_choices c where c.voyage_id = v_vy and c.state = 'open' and c.stake = 10000) then
          if v_tries = 1 and (jsonb_array_length(world.sea_choices()->'open') <> 2
                              or (select count(distinct o->>'fleet') from jsonb_array_elements(world.sea_choices()->'open') o) <> 2) then
            raise exception 'ST: two fleets'' storms are not both served open: %', left((world.sea_choices()->'open')::text, 600);
          end if;
          raise exception using errcode = 'ZS291';
        end if;
        raise exception using errcode = 'ZP291';
      exception
        when sqlstate 'ZS291' then v_storms := v_storms + 1;
        when sqlstate 'ZP291' then null;
      end;
    end loop;
    if v_storms <> 10 then
      raise exception 'ST: with another fleet''s storm open, 10 departures of a 50,000 cargo met % storms', v_storms;
    end if;
    raise exception using errcode = 'ZQ291';
  exception when sqlstate 'ZQ291' then null;
  end;
  raise notice 'PASS: ST_EACH_FLEET — a decoy fleet''s storm open (stake 200): 10 of 10 departures of the 50,000 cargo met their own (stake 10,000); both are served open, one a fleet';

  -- ── ST_TURN: a leg turned back in its first mile sheds nothing ──
  begin
    -- a small cargo meets a storm (stake 200) and is turned back at once: ABORTED, she lies at the quay she left
    update public.ships set cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 10) where fleet_id = v_fa;
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
    update public.voyages set status = 'ABORTED' where id = v_vy;
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
    -- she loads the great cargo and leaves again, for another harbour: the same storm, played for the great cargo
    update public.ships set cargo = jsonb_build_object(v_good, 100), cargo_basis = jsonb_build_object(v_good, 500) where fleet_id = v_fa;
    select r.port_id into v_to from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
     where r.nm >= 150 and public.sea_course(v_lis, r.port_id) is not null order by r.nm desc, r.code limit 1;
    v_vy2 := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '2 hours');
    select * into v_c from public.sea_choices c where c.fleet_id = v_fa and c.state = 'open';
    if v_c.voyage_id is distinct from v_vy2 or v_c.stake <> 10000 or v_c.danger < public.storm_level(v_lis, v_to)
       or v_c.options <> public.sea_choice_options('storm', 10000, v_c.danger, v_c.guns)
       or (select count(*) from public.sea_choices c where c.fleet_id = v_fa) <> 1 then
      raise exception 'ST: a storm met and turned back at the quay was shed, or still covers a great cargo at a small stake: %', to_jsonb(v_c);
    end if;
    -- turned back again, and again: still the one storm
    update public.voyages set status = 'ABORTED' where id = v_vy2;
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '3 hours');
    if (select count(*) from public.sea_choices c where c.fleet_id = v_fa and c.state = 'open' and c.voyage_id = v_vy) <> 1
       or (select count(*) from public.sea_choices c where c.fleet_id = v_fa) <> 1 then
      raise exception 'ST: the storm did not go on with her third leg from the quay';
    end if;
    -- the same from anchor: the leg from a point of open sea is turned back (ABORTED), and its storm goes on
    update public.voyages set status = 'ARRIVED' where id = v_vy;
    v_vy2 := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), null, null, v_day + interval '4 hours');
    update public.voyages set status = 'ABORTED' where id = v_vy2;
    v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), null, v_to, v_day + interval '5 hours');
    if (select count(*) from public.sea_choices c where c.fleet_id = v_fa and c.state = 'open' and c.voyage_id = v_vy) <> 1 then
      raise exception 'ST: a leg aborted at anchor shed her storm';
    end if;
    raise exception using errcode = 'ZQ291';
  exception when sqlstate 'ZQ291' then null;
  end;
  -- a CALM leg turned back draws afresh: the next leg is judged by its own draw alone (nothing of the aborted leg is kept to fish with)
  update public.world_config set value = to_jsonb(0.5) where key = 'sea_choices_chance';
  v_n := 0;
  v_storms := 0;
  for v_tries in 1 .. 24 loop
    begin
      v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
      if exists (select 1 from public.sea_choices c where c.voyage_id = v_vy) then
        raise exception using errcode = 'ZP291';   -- a storm: held above
      end if;
      update public.voyages set status = 'ABORTED' where id = v_vy;
      update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
      v_vy2 := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '2 hours');
      if exists (select 1 from public.sea_choices c where c.voyage_id = v_vy2) is distinct from (voyage.rng(v_vy2, 0, 'sea_choice') < 0.5) then
        raise exception 'ST: after a calm leg turned back, the next leg was not judged by its own draw';
      end if;
      if exists (select 1 from public.sea_choices c where c.voyage_id = v_vy2) then
        raise exception using errcode = 'ZS291';
      end if;
      raise exception using errcode = 'ZT291';
    exception
      when sqlstate 'ZP291' then null;
      when sqlstate 'ZS291' then v_n := v_n + 1; v_storms := v_storms + 1;
      when sqlstate 'ZT291' then v_n := v_n + 1;
    end;
  end loop;
  if v_n < 4 then
    raise exception 'ST: 24 departures at a chance of one half gave only % calm legs to turn back', v_n;
  end if;
  raise notice 'PASS: ST_TURN — a storm met with a 1,000 cargo and turned back at the quay went on with her next two legs, re-staked to 10,000 for the 50,000 cargo; the same from anchor; % calm legs turned back: each next leg judged by its own draw (% met one)', v_n, v_storms;

  -- ── ST_BY_LENGTH: a short trip meets a storm in proportion to its length ──
  update public.world_config set value = to_jsonb(1) where key = 'sea_choices_chance';
  v_storms := 0;
  -- the trip's own length, read off one departure (which is then taken back by hand)
  v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
  select extract(epoch from v.eta - v.departed_at) into v_p from public.voyages v where v.id = v_vy;
  update public.voyages set status = 'ABORTED' where fleet_id = v_fa and status = 'SAILING';
  delete from public.sea_choices c where c.fleet_id = v_fa;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  update public.world_config set value = to_jsonb(round(v_p * 2)) where key = 'sea_choices_full_s';
  for v_tries in 1 .. 30 loop
    begin
      v_vy := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
      if exists (select 1 from public.sea_choices c where c.voyage_id = v_vy) is distinct from (voyage.rng(v_vy, 0, 'sea_choice') < v_p / round(v_p * 2)) then
        raise exception 'ST: a trip of half the full length was not met by its draw under half the chance';
      end if;
      if exists (select 1 from public.sea_choices c where c.voyage_id = v_vy) then
        raise exception using errcode = 'ZS291';
      end if;
      raise exception using errcode = 'ZP291';
    exception
      when sqlstate 'ZS291' then v_storms := v_storms + 1;
      when sqlstate 'ZP291' then null;
    end;
  end loop;
  if v_storms < 6 or v_storms > 24 then
    raise exception 'ST: 30 trips of half the full length at chance 1 met % storms (about 15 are due)', v_storms;
  end if;
  update public.world_config set value = to_jsonb(0) where key = 'sea_choices_full_s';
  raise notice 'PASS: ST_BY_LENGTH — a trip of % s with sea_choices_full_s at twice that and the chance at 1: % of 30 met a storm, each exactly when its draw was under one half', round(v_p), v_storms;

  -- ── ST_LOCK_ORDER: the company's row is taken before her dues, in every body that takes both ──
  select string_agg(q.fn, ', ') into v_bad
    from (values ('cmd.do_sell(uuid,jsonb)', 'from public.players p where p.id = f.player_id for update', 'from public.sea_dues d'),
                 ('public.sea_dues_collect(uuid,uuid,bigint)', 'from public.players p where p.id = p_player for update', 'from public.sea_dues d'),
                 ('public.sea_choice_settle(uuid)', 'from public.players p where p.id = c.player_id for update', 'into public.sea_dues')) q(fn, first, then_)
   cross join lateral (select p.prosrc from pg_proc p where p.oid = q.fn::regprocedure) b
   where position(q.first in b.prosrc) = 0 or position(q.then_ in b.prosrc) = 0 or position(q.first in b.prosrc) > position(q.then_ in b.prosrc);
  if v_bad is not null then
    raise exception 'ST: the company''s row is not taken before her dues in: %', v_bad;
  end if;
  if (select p.prosrc from pg_proc p where p.oid = 'cmd.run_fulfil(uuid,uuid)'::regprocedure) ~ 'sea_dues'
     or (select p.prosrc from pg_proc p where p.oid = 'public.storage_sale_for(uuid,uuid,uuid,numeric)'::regprocedure) !~ 'sea_dues_collect' then
    raise exception 'ST: a job''s delivery takes the dues itself, or the Storage sale does not go through the one collector';
  end if;
  raise notice 'PASS: ST_LOCK_ORDER — cmd.do_sell, public.sea_dues_collect (the Storage sale''s) and public.sea_choice_settle each take the company''s row, then her dues; a job''s delivery sells through cmd.do_sell';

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
