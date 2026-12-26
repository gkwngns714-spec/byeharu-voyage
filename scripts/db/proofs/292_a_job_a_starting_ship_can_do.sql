-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 292 - A JOB A STARTING SHIP CAN DO  (migration 0598; docs/design/worthy-2026-12-27.md slice 2; docs/dev-log/2026-12-27-ship-jobs.md)
--
--   Lit as production runs it where it matters here (the hold jobs, the map squares, the week's fall), purses dark, through
--   public.hold_request_post, public.tick_contract_wind, world.contracts and cmd.fulfil, rolled back with proof.mjs's transaction.
--   The scene: the harbours of the squares open to the world, each asked for its two jobs; a new company (the starter hull) that
--   delivers one whole, one in part and one too late. No dice is asked to fall one way: a scene needs "a job", and takes one that posted.
--
-- @pass JB_NEAR     every job's good is sold at its source, no farther than hold_request_source_max_s of a Barca's sailing, in a square open to the world and a sea a new company in the starting hull may enter
-- @pass JB_CLOCK    a job posted a minute before the game day turns stands a game day more: no job opens with under hold_request_left_min_s
-- @pass JB_WORTH    every lot is worth hold_request_value_min at the listed price (to a round lot's five units), its bonus the knobs' share of the mid
-- @pass JB_FALL     the week's fall lit at half share 0.2: every lot is at most hold_request_fall_share of the units at which the city pays half, and a good the city was sold much of this week is not asked for
-- @pass JB_TOTAL    the board's total is what the delivery pays: a company delivers a whole lot and her purse moves by the read's total
-- @pass JB_PART     part of a lot: she is paid for what she brings (the sale and the bonus a unit) and the job stays open for the rest
-- @pass JB_LATE     past its clock the job refuses (E_CONTRACT_EXPIRED): her goods stay on board and her purse does not move
-- @pass JB_WIND     the wind job posts no hold job at a harbour of a square shut to the world, and one at a harbour of an open square
-- @pass JB_COURIER  the courier contracts: none open, the switch off, their run answers {"on": false}
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  v_uid    uuid := '00000000-0598-4000-8000-000000000292';
  v_hp     uuid;
  v_f      uuid;
  v_day    int := world.game_day();
  v_edge   timestamptz := public.clock_start('game_day', world.game_day());
  v_now    timestamptz;
  v_ports  uuid[];
  v_p      uuid;
  v_ids0   uuid[];
  c        public.trade_contracts%rowtype;
  c2       public.trade_contracts%rowtype;
  v_n      int := 0;
  v_far    numeric := 0;
  v_s      numeric;
  v_left   numeric;
  v_min    numeric;
  v_code   text;
  v_a      jsonb;
  v_b      jsonb;
  v_p0     bigint;
  v_p1     bigint;
  v_half   numeric;
  v_big    numeric := 0;
  v_good   uuid;
  v_shut   uuid;
  v_open   uuid;
  v_r      jsonb;
  v_lo     numeric;
  v_hi     numeric;
  v_qty    numeric;
begin
  -- ── THE SCENE ──
  update public.world_config set value = 'false'::jsonb where key in ('city_treasury_enabled', 'economy_closed');   -- purses dark; a founding is refused on a closed economy
  update public.world_config set value = 'true'::jsonb where key in ('hold_requests_enabled', 'map_squares_on');
  delete from public.trade_contracts t where t.size = 'hold';   -- the scene's own room (rolled back)
  v_ports := array(select p.id from public.ports p where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id)) order by p.code);
  if cardinality(v_ports) < 10 or not exists (select 1 from public.ports p where p.kind = 'HARBOUR' and public.square_shut(public.harbour_square(p.id))) then
    raise exception 'PROOF 292 FAIL: the scene needs open and shut squares (% open harbours)', cardinality(v_ports);
  end if;
  v_ids0 := array(select t.id from public.trade_contracts t);

  -- ── JB_NEAR, JB_WORTH: five minutes into the game day, the week's fall dark ──
  v_now := v_edge + interval '5 minutes';
  foreach v_p in array v_ports loop
    perform public.hold_request_post(v_p, v_now) + public.hold_request_post(v_p, v_now);
  end loop;
  v_lo := public.wc_num('hold_request_premium_pct_min');
  v_hi := public.wc_num('hold_request_premium_pct_max');
  for c in select * from public.trade_contracts t where t.size = 'hold' and t.id <> all (v_ids0) loop
    v_n := v_n + 1;
    v_s := (select r.nm from voyage.reach_from(c.port_id) r where r.port_id = c.source_port_id)
           / public.wc_num('hold_request_speed_kn') * 3600 / public.wc_num('time_compression');
    v_far := greatest(v_far, coalesce(v_s, 0));
    if c.source_port_id is null or v_s is null or v_s > public.wc_num('hold_request_source_max_s') + 0.5
       or not exists (select 1 from public.port_specialties s where s.port_id = c.source_port_id and s.good_id = c.good_id)
       or public.square_shut(public.harbour_square(c.source_port_id))
       or public.sea_refusal(1, (select sc.wave from public.ship_classes sc where sc.code = 'barca'), array[public.harbour_zone(c.source_port_id)]) is not null then
      raise exception 'PROOF 292 FAIL: a job''s source is not a seller near by, in an open square and a sea a new company may enter: % (% s)', to_jsonb(c), v_s;
    end if;
    v_qty := floor(c.premium_ducats / c.premium_per_unit);
    if (v_qty + 5) * c.mid_at_post < public.wc_num('hold_request_value_min')
       or c.premium_per_unit < v_lo * c.mid_at_post - 0.01 or c.premium_per_unit > v_hi * c.mid_at_post + 0.01
       or v_qty * c.mid_at_post > public.wc_num('hold_request_value_max') + c.mid_at_post then
      raise exception 'PROOF 292 FAIL: a lot is not worth carrying, or its bonus is out of the knobs: %', to_jsonb(c);
    end if;
  end loop;
  if v_n < cardinality(v_ports) then
    raise exception 'PROOF 292 FAIL: % jobs at % harbours of the open squares: under one a harbour', v_n, cardinality(v_ports);
  end if;
  raise notice 'PASS: JB_NEAR — % jobs at the % harbours of the open squares (two asked of each), each sold at its source in an open square and a sea open to a new company; the farthest source % min of a Barca''s sailing (the knob: % min)',
    v_n, cardinality(v_ports), round(v_far / 60, 1), round(public.wc_num('hold_request_source_max_s') / 60, 1);
  raise notice 'PASS: JB_WORTH — every lot worth % or more at the listed price (smallest %, largest %), the bonus % to % of the mid (smallest budget %, largest %)',
    public.wc('hold_request_value_min'),
    (select round(min(floor(t.premium_ducats / t.premium_per_unit) * t.mid_at_post)) from public.trade_contracts t where t.size = 'hold' and t.id <> all (v_ids0)),
    (select round(max(floor(t.premium_ducats / t.premium_per_unit) * t.mid_at_post)) from public.trade_contracts t where t.size = 'hold' and t.id <> all (v_ids0)),
    v_lo, v_hi,
    (select min(t.premium_ducats) from public.trade_contracts t where t.size = 'hold' and t.id <> all (v_ids0)),
    (select max(t.premium_ducats) from public.trade_contracts t where t.size = 'hold' and t.id <> all (v_ids0));

  -- ── JB_TOTAL: a new company delivers one whole lot; her purse moves by the read's total ──
  v_hp := public.new_house(v_uid, 'Casa da Encomenda 292', 'PRT');
  select f.id into v_f from public.fleets f where f.player_id = v_hp;
  select * into c from public.trade_contracts t where t.size = 'hold' and t.id <> all (v_ids0)
   order by (floor(t.premium_ducats / t.premium_per_unit) * (select g.bulk from public.goods g where g.id = t.good_id)) limit 1;   -- the lightest lot: it fits the starter hull whatever she carries
  select g.code into v_code from public.goods g where g.id = c.good_id;
  v_qty := floor(c.premium_ducats / c.premium_per_unit);
  update public.fleets f set status = 'DOCKED', port_id = c.port_id, lat = null, lon = null, busy_until = null, ready_at = null where f.id = v_f;
  update public.ships s set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where s.fleet_id = v_f;
  if public.fleet_load(v_f, v_code, v_qty) <> v_qty then
    raise exception 'PROOF 292 FAIL: the starter hull did not take the lot (% %)', v_qty, v_code;
  end if;
  perform cmd.assume_identity(v_uid);
  v_a := (select e from jsonb_array_elements(world.contracts(c.port_id) -> 'contracts') e where e ->> 'id' = c.id::text);
  select pl.ducats into v_p0 from public.players pl where pl.id = v_hp;
  v_b := cmd.fulfil(v_f, c.id, null);
  select pl.ducats into v_p1 from public.players pl where pl.id = v_hp;
  if v_b ? 'error_code' or (v_b #>> '{lines,0,qty}')::numeric <> v_qty or (v_b #>> '{totals,premium}')::bigint <> c.premium_ducats
     or (select t.status from public.trade_contracts t where t.id = c.id) <> 'spent' then
    raise exception 'PROOF 292 FAIL: the whole lot was not delivered: %', v_b;
  end if;
  -- what she is paid is the sale's total and the bonus; the dock fee and wages of a visit are the visit's, not the job's (the receipt names them apart)
  if (v_a ->> 'total')::bigint <> (v_b #>> '{lines,0,total}')::bigint + (v_b #>> '{totals,premium}')::bigint then
    raise exception 'PROOF 292 FAIL: the board said % and the delivery paid % for the goods and % bonus (purse % -> %)',
      v_a ->> 'total', v_b #>> '{lines,0,total}', v_b #>> '{totals,premium}', v_p0, v_p1;
  end if;
  raise notice 'PASS: JB_TOTAL — % x %: the board said %, the delivery paid % for the goods and % bonus (her purse % -> %)',
    v_qty, v_code, v_a ->> 'total', v_b #>> '{lines,0,total}', v_b #>> '{totals,premium}', v_p0, v_p1;

  -- ── JB_PART: another job, half its lot ──
  select * into c from public.trade_contracts t where t.size = 'hold' and t.status = 'open' and t.id <> all (v_ids0) and floor(t.premium_ducats / t.premium_per_unit) >= 10
   order by (floor(t.premium_ducats / t.premium_per_unit) * (select g.bulk from public.goods g where g.id = t.good_id)) limit 1;
  select g.code into v_code from public.goods g where g.id = c.good_id;
  v_qty := floor(floor(c.premium_ducats / c.premium_per_unit) / 2);
  update public.fleets f set status = 'DOCKED', port_id = c.port_id, lat = null, lon = null, busy_until = null, ready_at = null where f.id = v_f;
  update public.ships s set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where s.fleet_id = v_f;
  perform public.fleet_load(v_f, v_code, v_qty);
  v_b := cmd.fulfil(v_f, c.id, null);
  select * into c2 from public.trade_contracts t where t.id = c.id;
  if v_b ? 'error_code' or (v_b #>> '{lines,0,qty}')::numeric <> v_qty or (v_b #>> '{totals,premium}')::bigint <> ceil(c.premium_per_unit * v_qty)::bigint
     or c2.status <> 'open' or c2.premium_ducats <> c.premium_ducats - ceil(c.premium_per_unit * v_qty)::bigint
     or floor(c2.premium_ducats / c2.premium_per_unit) < floor(c.premium_ducats / c.premium_per_unit) - v_qty - 1 then
    raise exception 'PROOF 292 FAIL: part of a lot: % / the row after: %', v_b, to_jsonb(c2);
  end if;
  raise notice 'PASS: JB_PART — % of % %: paid the sale and % bonus (% a unit); the job stays open for % more',
    v_qty, floor(c.premium_ducats / c.premium_per_unit), v_code, v_b #>> '{totals,premium}', c.premium_per_unit, floor(c2.premium_ducats / c2.premium_per_unit);

  -- ── JB_LATE: the same job, its clock run (the row's own deadline is what the delivery judges) ──
  update public.trade_contracts t set posted_day = world.game_day() - 1, expires_day = world.game_day() where t.id = c.id;   -- posted yesterday, due at today's first second
  perform public.fleet_load(v_f, v_code, 5);
  select pl.ducats into v_p0 from public.players pl where pl.id = v_hp;
  v_b := cmd.fulfil(v_f, c.id, null);
  select pl.ducats into v_p1 from public.players pl where pl.id = v_hp;
  if v_b ->> 'error_code' is distinct from 'E_CONTRACT_EXPIRED' or v_p1 <> v_p0 or public.fleet_cargo_qty(v_f, v_code) < 5 then
    raise exception 'PROOF 292 FAIL: late: % (purse % -> %, % on board)', v_b, v_p0, v_p1, public.fleet_cargo_qty(v_f, v_code);
  end if;
  raise notice 'PASS: JB_LATE — past its clock: % ("%"); her % % stay on board, her purse unmoved', v_b ->> 'error_code', v_b ->> 'error_message', public.fleet_cargo_qty(v_f, v_code), v_code;

  -- ── JB_CLOCK: a minute before the game day turns ──
  delete from public.trade_contracts t where t.size = 'hold';
  v_now := v_edge + make_interval(secs => public.wc_num('game_day_seconds')) - interval '1 minute';
  v_n := 0;
  v_min := null;
  foreach v_p in array v_ports loop
    perform public.hold_request_post(v_p, v_now);
  end loop;
  for c in select * from public.trade_contracts t where t.size = 'hold' and t.id <> all (v_ids0) loop
    v_n := v_n + 1;
    v_left := extract(epoch from public.clock_start('game_day', c.expires_day) - v_now);
    v_min := least(coalesce(v_min, v_left), v_left);
    if v_left < public.wc_num('hold_request_left_min_s') then
      raise exception 'PROOF 292 FAIL: a job opened with % s on its clock: %', v_left, to_jsonb(c);
    end if;
  end loop;
  if v_n < 10 then
    raise exception 'PROOF 292 FAIL: a minute before the turn only % jobs posted', v_n;
  end if;
  raise notice 'PASS: JB_CLOCK — a minute before the turn % jobs posted, the shortest clock % min (the knob: % min)', v_n, round(v_min / 60), round(public.wc_num('hold_request_left_min_s') / 60);

  -- ── JB_FALL: the week's fall lit at half share 0.2 (the economy pass's figure); a market row the city was sold much of this week ──
  delete from public.trade_contracts t where t.size = 'hold';
  update public.world_config set value = 'true'::jsonb where key = 'price_fall_enabled';
  update public.world_config set value = to_jsonb(0.2) where key = 'price_fall_half_share';
  v_now := v_edge + interval '5 minutes';
  v_p := v_ports[1];
  -- the good the first harbour would ask for, flooded: this week's count on its row is the whole depth
  perform public.hold_request_post(v_p, v_now);
  select t.good_id into v_good from public.trade_contracts t where t.port_id = v_p and t.size = 'hold' limit 1;
  delete from public.trade_contracts t where t.size = 'hold';
  if v_good is not null then
    update public.port_goods pg set week_sold = pg.stock_target, week_sold_from = public.week_start(now()) where pg.port_id = v_p and pg.good_id = v_good;
  end if;
  v_n := 0;
  foreach v_p in array v_ports loop
    perform public.hold_request_post(v_p, v_now) + public.hold_request_post(v_p, v_now);
  end loop;
  for c in select * from public.trade_contracts t where t.size = 'hold' and t.id <> all (v_ids0) loop
    v_n := v_n + 1;
    select ft.f_half into v_half from public.port_goods pg cross join lateral public.price_fall_terms(pg.week_sold, pg.week_sold_from, pg.stock_target) ft
     where pg.port_id = c.port_id and pg.good_id = c.good_id;
    v_qty := floor(c.premium_ducats / c.premium_per_unit);
    v_big := greatest(v_big, v_qty / v_half);
    if v_half is null or v_qty > public.wc_num('hold_request_fall_share') * v_half + 0.001 then
      raise exception 'PROOF 292 FAIL: the fall lit, a lot of % is over % of the half % : %', v_qty, public.wc('hold_request_fall_share'), v_half, to_jsonb(c);
    end if;
    -- sold whole, the lot is paid nearly the list: the walk's total against the same units at the next unit's price
    if (select q.total from world.quote(c.port_id, c.good_id, v_qty, 'sell') q) < 0.95 * v_qty * (select q.bid from world.price(c.port_id, c.good_id) q) then
      raise exception 'PROOF 292 FAIL: the fall lit, a lot is paid under 95 %% of its listed price: %', to_jsonb(c);
    end if;
  end loop;
  if v_n < 10 or (v_good is not null and exists (select 1 from public.trade_contracts t where t.port_id = v_ports[1] and t.good_id = v_good and t.size = 'hold')) then
    raise exception 'PROOF 292 FAIL: the fall lit: % jobs, or the flooded good was asked for again', v_n;
  end if;
  raise notice 'PASS: JB_FALL — half share 0.2: % jobs, the largest lot % of its row''s half (the knob: %), each paid 95 %% or more of the listed price sold whole; the good the first harbour was flooded with is not asked for',
    v_n, round(v_big, 3), public.wc('hold_request_fall_share');
  update public.world_config set value = 'false'::jsonb where key = 'price_fall_enabled';

  -- ── JB_WIND: one pass of the wind job at a harbour of a shut square, and at one of an open square ──
  delete from public.trade_contracts t where t.size = 'hold';
  -- the wind leaves a harbour under its floor alone (0343): every harbour's purse is put well above it
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 5000000, reserve = 0;
  select p.id into v_shut from public.ports p where p.kind = 'HARBOUR' and public.square_shut(public.harbour_square(p.id)) order by p.code limit 1;
  call public.tick_contract_wind(false, v_shut);
  v_r := (select w.receipt from public.contract_wind_runs w order by w.at desc limit 1);
  if (v_r ->> 'hold')::int <> 0 or exists (select 1 from public.trade_contracts t where t.port_id = v_shut and t.size = 'hold') then
    raise exception 'PROOF 292 FAIL: the wind job posted a hold job in a shut square: %', v_r;
  end if;
  v_n := 0;
  foreach v_p in array v_ports[1:8] loop
    call public.tick_contract_wind(false, v_p);
    v_r := (select w.receipt from public.contract_wind_runs w order by w.at desc limit 1);
    v_n := v_n + (v_r ->> 'hold')::int;
    v_open := v_p;
    exit when v_n > 0;
  end loop;
  if v_n < 1 then
    raise exception 'PROOF 292 FAIL: the wind job posted no hold job at 8 harbours of the open squares: %', v_r;
  end if;
  raise notice 'PASS: JB_WIND — the wind job: none at % (a shut square), one at % (an open square)',
    (select p.code from public.ports p where p.id = v_shut), (select p.code from public.ports p where p.id = v_open);

  -- ── JB_COURIER ──
  if exists (select 1 from public.courier_contracts cc where cc.status = 'open') or public.wc('contracts_enabled') is distinct from 'false'::jsonb
     or public.tick_courier_contracts(now()) is distinct from '{"on": false}'::jsonb
     or exists (select 1 from public.courier_contracts cc where cc.status = 'open') then
    raise exception 'PROOF 292 FAIL: the courier contracts are not off: switch %, run %', public.wc('contracts_enabled'), public.tick_courier_contracts(now());
  end if;
  raise notice 'PASS: JB_COURIER — no courier contract open, the switch off, the run answers {"on": false}';
end
$p$;
