-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 261 - THE QUIET SEAS REST  (migration 0558; owner row 403: "Quiet seas = Rest them", "Test companies = Retire")
--
--   Played through the merchants' own upkeep (public.npc_tend_route), the waiting line (public.npc_waiting_queue), the drift job's step
--   (public.tick_market_drift) and the one way a company closes (public.company_retire), on the chain's own merchants.
--
-- @pass QS_DARK    dark, a running merchant of a far home is tended as before: her route runs on, nothing is quiet, nobody rests
-- @pass QS_REST    lit, the same tend lays her up ('laid_up', one ROUTE_PAUSED saying "Her seas are quiet."), public.fleet_census reads her laid_up, she is not in the waiting line, and a second tend writes nothing
-- @pass QS_OPEN    lit, a laid-up merchant of a home in Europe is in the waiting line as before, and does not rest
-- @pass QS_WAKE    the boundary raised to the top rung: the resting merchant is in the waiting line again and no fleet rests
-- @pass QS_KINDS   a cargo ship, a pirate and a navy ship rest by their home, pirate home or station; a company's own fleet never does
-- @pass QS_PRICES  a quiet harbour nobody trades at: the drift job's step alone brings a short stock up toward its target and dates the row
-- @pass QS_RETIRE  a company closed as a Restart closes one: her purse in her capital's purse to the coin, the world's total unmoved, her fleets gone, her row and record kept
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a    constant uuid := '00000000-0558-4000-8000-0000000002a1';
  c_b    constant uuid := '00000000-0558-4000-8000-0000000002b1';
  v_top  int := (select max(z.title_min) from public.sea_zones z);
  v_aca  uuid := (select p.id from public.ports p where p.code = 'ACA');
  v_lis  uuid := (select p.id from public.ports p where p.code = 'LIS');
  m      record;   -- a merchant of a far home
  o      record;   -- a merchant of a home in Europe
  v_res  jsonb;
  v_upd  timestamptz;
  v_ev   bigint;
  v_me   uuid;
  v_fl   uuid;
  v_co   uuid;
  v_fc   uuid;
  v_nat  uuid;
  v_pg   record;
  v_after numeric;
  v_purse bigint;
  v_tot  bigint;
  v_city bigint;
  v_heir uuid;
  v_kinds text := '';
begin
  if to_regprocedure('public.fleet_rests(uuid)') is null then
    raise exception 'PROOF 261 FAILED: 0558 is not in this world';
  end if;
  update public.world_config set value = 'true'::jsonb where key in ('npc_traders_enabled', 'standing_routes_enabled');
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
  update public.world_config set value = '1000000'::jsonb where key = 'npc_fleet_max';

  select nf.fleet_id, nf.route_id, nf.player_id, f.port_id into m
    from public.npc_fleets nf join public.npc_houses h on h.player_id = nf.player_id join public.fleets f on f.id = nf.fleet_id
    join public.sea_leg_asks a on a.from_port = h.home_port_id and a.to_port = a.from_port join public.sea_zones z on z.code = a.zones[1]
   where z.title_min > 1 and nf.route_id is not null and f.status = 'DOCKED'
     and not exists (select 1 from public.orders q where q.fleet_id = nf.fleet_id and q.status in ('pending', 'failed'))
   order by nf.roster_ord limit 1;
  select nf.fleet_id, nf.route_id, nf.player_id into o
    from public.npc_fleets nf join public.npc_houses h on h.player_id = nf.player_id join public.fleets f on f.id = nf.fleet_id
    join public.sea_leg_asks a on a.from_port = h.home_port_id and a.to_port = a.from_port join public.sea_zones z on z.code = a.zones[1]
   where z.title_min = 1 and nf.route_id is not null and f.status = 'DOCKED'
   order by nf.roster_ord limit 1;
  if m.fleet_id is null or o.fleet_id is null then
    raise exception 'PROOF 261 FAILED: the world has no merchant of a far home, or none of a home in Europe';
  end if;
  -- her route RUNS (held to a far hour, so no lap starts under the proof), as a merchant between laps
  update public.standing_routes set fleet_id = m.fleet_id, paused_reason = null, hold_until = now() + interval '1 day' where id = m.route_id;

  -- ── DARK ──
  v_res := public.npc_tend_route(now(), m.fleet_id, m.route_id, 1);
  if (select sr.paused_reason from public.standing_routes sr where sr.id = m.route_id) is not null or (v_res->>'failed')::int <> 0
     or public.fleet_rests(m.fleet_id) or exists (select 1 from public.quiet_ports()) then
    raise exception 'PROOF 261 FAILED: dark, the tend moved her or something rests: %', v_res;
  end if;
  raise notice 'PASS: QS_DARK — dark a running merchant of a far home runs on (%)', v_res - 'notes';

  -- ── LIT: she is laid up, read laid_up, not asked; a second tend writes nothing ──
  update public.world_config set value = 'true'::jsonb where key = 'quiet_seas_enabled';
  if not public.fleet_rests(m.fleet_id) or public.fleet_rests(o.fleet_id) then
    raise exception 'PROOF 261 FAILED: lit, the far merchant does not rest or the one of Europe does';
  end if;
  select count(*) into v_ev from public.events e where e.player_id = m.player_id and e.kind = 'ROUTE_PAUSED' and e.payload->>'sentence' = 'Her seas are quiet.';
  v_res := public.npc_tend_route(now(), m.fleet_id, m.route_id, 1);
  if (select sr.paused_reason from public.standing_routes sr where sr.id = m.route_id) is distinct from 'laid_up'
     or (select c.state from public.fleet_census(m.fleet_id) c) is distinct from 'laid_up'
     or exists (select 1 from public.npc_waiting_queue(now() + interval '2 days') q where q.fleet_id = m.fleet_id)
     or (select count(*) from public.events e where e.player_id = m.player_id and e.kind = 'ROUTE_PAUSED'
                                                  and e.payload->>'sentence' = 'Her seas are quiet.') <> v_ev + 1 then
    raise exception 'PROOF 261 FAILED: lit, she is not laid up, not read laid_up, still in the line, or the pause is not written once: % / % / %',
      v_res, (select sr.paused_reason from public.standing_routes sr where sr.id = m.route_id), (select c.state from public.fleet_census(m.fleet_id) c);
  end if;
  select sr.updated_at into v_upd from public.standing_routes sr where sr.id = m.route_id;
  select count(*) into v_ev from public.events e where e.player_id = m.player_id;
  v_res := public.npc_tend_route(now(), m.fleet_id, m.route_id, 1);
  if (select sr.updated_at from public.standing_routes sr where sr.id = m.route_id) <> v_upd or (select count(*) from public.events e where e.player_id = m.player_id) <> v_ev
     or (select sr.paused_reason from public.standing_routes sr where sr.id = m.route_id) is distinct from 'laid_up' then
    raise exception 'PROOF 261 FAILED: a second tend of a resting merchant wrote something: %', v_res;
  end if;
  raise notice 'PASS: QS_REST — lit she is laid up with her sentence, read laid_up, out of the waiting line; the next tend writes nothing';

  -- ── LIT: a merchant of Europe, laid up, is asked as before ──
  update public.standing_routes set fleet_id = o.fleet_id, paused_reason = 'laid_up' where id = o.route_id;
  if not exists (select 1 from public.npc_waiting_queue(now()) q where q.fleet_id = o.fleet_id) then
    raise exception 'PROOF 261 FAILED: lit, a laid-up merchant of Europe is not in the waiting line';
  end if;
  raise notice 'PASS: QS_OPEN — a laid-up merchant of a home in Europe stays in the waiting line and does not rest';

  -- ── THE BOUNDARY RAISED: she is in the line again ──
  update public.world_config set value = to_jsonb(v_top) where key = 'seas_open_rung';
  if public.fleet_rests(m.fleet_id) or not exists (select 1 from public.npc_waiting_queue(now()) q where q.fleet_id = m.fleet_id)
     or exists (select 1 from public.npc_fleets nf where public.fleet_rests(nf.fleet_id)) then
    raise exception 'PROOF 261 FAILED: with the seas open she still rests, or is not in the waiting line';
  end if;
  raise notice 'PASS: QS_WAKE — the boundary at the top rung: she is in the waiting line again, no fleet rests';
  update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';

  -- ── THE OTHER KINDS, by their home (their own rows on a probe company's fleet); a company's fleet never ──
  v_me := public.new_house(c_a, 'Casa Quieta 261', 'PRT');
  select f.id into v_fl from public.fleets f where f.player_id = v_me;
  select n.id into v_nat from public.nations n where n.code = 'PRT';
  if public.fleet_home(v_fl) is not null or public.fleet_rests(v_fl) then
    raise exception 'PROOF 261 FAILED: a company''s fleet rests';
  end if;
  insert into public.cargo_ships (fleet_id, player_id, nation_id, home_port_id, ord) values (v_fl, v_me, v_nat, v_aca, 9001);
  if public.fleet_home(v_fl) is distinct from v_aca or not public.fleet_rests(v_fl) then
    raise exception 'PROOF 261 FAILED: a cargo ship of a quiet home does not rest';
  end if;
  update public.cargo_ships set home_port_id = v_lis where fleet_id = v_fl;
  if public.fleet_rests(v_fl) then
    raise exception 'PROOF 261 FAILED: a cargo ship of Lisbon rests';
  end if;
  delete from public.cargo_ships where fleet_id = v_fl;
  insert into public.pirate_ships (fleet_id, player_id, ord, home_port, last_port) values (v_fl, v_me, 9001, v_aca, v_aca);
  if not public.fleet_rests(v_fl) then
    raise exception 'PROOF 261 FAILED: a pirate of a quiet home does not rest';
  end if;
  delete from public.pirate_ships where fleet_id = v_fl;
  insert into public.navy_ships (fleet_id, player_id, nation_id, ord, station_port, last_port) values (v_fl, v_me, v_nat, 9001, v_aca, v_aca);
  if not public.fleet_rests(v_fl) then
    raise exception 'PROOF 261 FAILED: a navy ship of a quiet station does not rest';
  end if;
  update public.navy_ships set station_port = v_lis where fleet_id = v_fl;
  if public.fleet_rests(v_fl) then
    raise exception 'PROOF 261 FAILED: a navy ship stationed at Lisbon rests';
  end if;
  delete from public.navy_ships where fleet_id = v_fl;
  raise notice 'PASS: QS_KINDS — a cargo ship, a pirate and a navy ship rest by home, home and station; a company''s fleet never';

  -- ── THE PRICES OF A QUIET HARBOUR: the drift job's step alone ──
  select pg.port_id, pg.good_id, pg.stock_target into v_pg
    from public.port_goods pg join public.quiet_ports() q on q.port_id = pg.port_id
   where pg.stock_target > 10 order by pg.port_id, pg.good_id limit 1;
  if v_pg.port_id is null then
    raise exception 'PROOF 261 FAILED: no quiet harbour stocks a good';
  end if;
  update public.port_goods pg set stock = 0, last_regen_day = world.game_day(now()) - 3, drift_slot = public.drift_slot_of(now()) - 5
   where pg.port_id = v_pg.port_id and pg.good_id = v_pg.good_id;
  v_res := public.tick_market_drift(now(), v_pg.port_id);
  select pg.stock into v_after from public.port_goods pg where pg.port_id = v_pg.port_id and pg.good_id = v_pg.good_id;
  if not v_after > 0 or (v_res->>'regenerated')::int < 1 or (v_res->>'drifted')::int < 1
     or (select pg.drift_slot from public.port_goods pg where pg.port_id = v_pg.port_id and pg.good_id = v_pg.good_id) <> public.drift_slot_of(now()) then
    raise exception 'PROOF 261 FAILED: the drift step did not move a quiet harbour''s row: stock %, %', v_after, v_res;
  end if;
  raise notice 'PASS: QS_PRICES — nobody trading, the drift step brought an empty stock to % of a target of % and dated the row', v_after, v_pg.stock_target;

  -- ── A COMPANY CLOSED AS A RESTART CLOSES ONE ──
  v_co := public.new_house(c_b, 'Casa Fechada 261', 'PRT');
  select f.id into v_fc from public.fleets f where f.player_id = v_co;
  perform public.credit(v_co, 'PREMIUM', 4321);
  v_heir := public.company_heir(v_co);
  v_purse := (select p.ducats from public.players p where p.id = v_co);
  v_tot := (world.stats_now()->>'total')::bigint;
  v_city := coalesce((select sum(f.ducats) from public.treasury_flows f where f.port_id = v_heir and f.player_id = v_co), 0);
  v_res := public.company_retire(v_co, now());
  if (v_res->>'ducats')::bigint <> v_purse or v_purse <= 4321
     or coalesce((select sum(f.ducats) from public.treasury_flows f where f.port_id = v_heir and f.player_id = v_co and f.kind = 'COMPANY_CLOSED'), 0) <> v_purse
     or (world.stats_now()->>'total')::bigint <> v_tot
     or exists (select 1 from public.fleets f where f.player_id = v_co) or exists (select 1 from public.ships s where s.player_id = v_co)
     or not exists (select 1 from public.players p where p.id = v_co and p.ducats = 0 and p.retired_at is not null and p.auth_uid is null)
     or not exists (select 1 from public.company_retirements c where c.player_id = v_co and c.company_name = 'Casa Fechada 261' and c.auth_uid = c_b)
     or (select sum(l.ducats_delta) from public.ledger l where l.player_id = v_co) <> 0 then
    raise exception 'PROOF 261 FAILED: the closed company''s coin is not in her capital, the total moved, or a row is wrong: purse %, %, total % -> %',
      v_purse, v_res, v_tot, world.stats_now()->>'total';
  end if;
  raise notice 'PASS: QS_RETIRE — % coin into her capital''s purse, the world''s total % unmoved, 1 fleet gone, her row and record kept', v_purse, v_tot;
end $p$;
