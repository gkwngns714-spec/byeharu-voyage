-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 299 - DELIVER IS A CHOICE ON THE ROUTE  (migration 0605; docs/dev-log/2026-12-27-worth-opening.md)
--
--   A new company lying at Lisbon, the hold jobs and the week's fall lit, purses dark; this proof's own hold jobs for goods Lisbon
--   buys and does not sell. The queued order is run by the door every arrival runs it by (cmd.execute_order). Rolled back with
--   proof.mjs's transaction.
--
-- @pass DL_WORD      the parser: `SELL <good> ALL DELIVER` carries deliver; the word on a BUY is refused as before; a line without it parses as before
-- @pass DL_PLAIN     with no word nothing changes: a queued SELL ALL at a harbour with an open job for its good sells plain, pays no bonus, leaves the job open
-- @pass DL_PLAN      world.sale_totals, asked a sale with `deliver`: the job's bonus, the units it takes, and a net with the bonus in it by public.trip_net_of; without `deliver` the same sale answers no bonus
-- @pass DL_DELIVER   the queued `SELL <good> ALL DELIVER` runs: the job's units are delivered, the bonus is paid once (one PREMIUM row), the rest stays on board, the route's next order is still queued
-- @pass DL_EARNED    Planned is what Earned is: the plan's net for that sale is the delivery's own trip_net, to the coin
-- @pass DL_GONE      the job run out before she lands: the plan answered no bonus for that hour, the line sells plain, its SOLD event says job_missed, and the order is done, not failed
-- @pass DL_TAKEN     another company took the job first: she sells plain, the event says why, no bonus is paid twice
-- @pass DL_MERCHANT  a merchant's line with the word is a plain sale; a hold job is never a merchant's
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

-- a hold job of this proof's own at a harbour, as public.hold_request_post writes a row
create function pg_temp.job_299(p_port uuid, p_good uuid, p_units int, p_seq int, p_days int) returns uuid language plpgsql as $f$
declare v_mid numeric; v_id uuid;
begin
  select round(q.mid, 2) into v_mid from world.price(p_port, p_good) q;
  insert into public.trade_contracts (port_id, good_id, posted_day, seq, qty, premium_pct, mid_at_post, premium_per_unit, premium_ducats, expires_day, status, escrow, size)
  values (p_port, p_good, world.game_day() - 1, p_seq, p_units, 0.15, v_mid, round(v_mid * 0.15, 2), ceil(round(v_mid * 0.15, 2) * p_units), world.game_day() + p_days, 'open', 0, 'hold')
  returning id into v_id;
  return v_id;
end $f$;

-- queue one line for her fleet and run it as an arrival does; the order's row after
create function pg_temp.run_299(p_player uuid, p_fleet uuid, p_text text) returns public.orders language plpgsql as $f$
declare v_p jsonb; o public.orders%rowtype; v_id uuid;
begin
  v_p := cmd.parse(p_player, p_fleet, p_text);
  insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status)
  values (p_fleet, p_player, coalesce((select max(x.seq) from public.orders x where x.fleet_id = p_fleet), 0) + 1, p_text, v_p ->> 'verb', v_p -> 'args', 'pending')
  returning id into v_id;
  perform cmd.execute_order(v_id);
  select * into o from public.orders x where x.id = v_id;
  return o;
end $f$;

do $p$
declare
  c_a    constant uuid := '00000000-0605-4000-8000-0000000002a1';
  c_b    constant uuid := '00000000-0605-4000-8000-0000000002b1';
  v_port uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_a    uuid; v_fa uuid; v_b uuid; v_fb uuid;
  v_g    uuid[]; v_c text[];
  v_mid  numeric;
  v_job  uuid;
  o      public.orders%rowtype;
  v_r    jsonb;
  v_s    jsonb;
  v_plain jsonb;
  v_ev   jsonb;
  v_cost numeric;
  v_p0   bigint; v_p1 bigint;
  v_npc  uuid; v_nfl uuid;
  v_later uuid;
begin
  -- ── THE SCENE ──
  update public.world_config set value = 'false'::jsonb where key in ('city_treasury_enabled', 'economy_closed');
  update public.world_config set value = 'true'::jsonb where key in ('hold_requests_enabled', 'price_fall_enabled', 'seen_prices_enabled');
  v_a := public.new_house(c_a, 'Casa da Entrega A 299', 'PRT');
  v_b := public.new_house(c_b, 'Casa da Entrega B 299', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  select f.id into v_fb from public.fleets f where f.player_id = v_b;
  -- four goods Lisbon buys and does not sell, its deepest markets (the day's allowance takes the scenes' lots)
  select array_agg(x.id order by x.rk), array_agg(x.code order by x.rk) into v_g, v_c
    from (select g.id, g.code, row_number() over (order by pg.stock_target desc, g.code) as rk
            from public.port_goods pg join public.goods g on g.id = pg.good_id join public.ports p on p.id = pg.port_id
           where pg.port_id = v_port and not public.port_offers(v_port, g.id) and not public.culture_refuses(p.culture, g.culture_mask) and g.bulk > 0 and g.bulk <= 1
             and world.daily_cap_remaining(v_a, v_port, g.id) >= 60) x
   where x.rk <= 4;
  if v_port is null or cardinality(v_g) < 4 or (select f.port_id from public.fleets f where f.id = v_fa) is distinct from v_port then
    raise exception 'PROOF 299 FAIL: the scene needs Lisbon and four goods it buys and does not sell';
  end if;
  delete from public.trade_contracts t where t.port_id = v_port and t.good_id = any (v_g);
  perform cmd.assume_identity(c_a);

  -- ── DL_WORD ──
  if cmd.parse(v_a, v_fa, format('SELL %s ALL DELIVER', v_c[1])) -> 'args' is distinct from jsonb_build_object('good', v_g[1], 'qty_mode', 'ALL', 'deliver', true)
     or cmd.parse(v_a, v_fa, format('SELL %s ALL', v_c[1])) -> 'args' is distinct from jsonb_build_object('good', v_g[1], 'qty_mode', 'ALL')
     or cmd.parse(v_a, v_fa, format('SELL %s 12 DELIVER', v_c[1])) -> 'args' is distinct from jsonb_build_object('good', v_g[1], 'qty', 12, 'deliver', true) then
    raise exception 'PROOF 299 FAIL: the parser: %', cmd.parse(v_a, v_fa, format('SELL %s ALL DELIVER', v_c[1]));
  end if;
  begin
    perform cmd.parse(v_a, v_fa, format('BUY %s 5 DELIVER', v_c[1]));
    raise exception 'PROOF 299 FAIL: BUY ... DELIVER was parsed';
  exception when others then
    if sqlerrm not like 'E_PARSE:%' then raise; end if;
  end;
  raise notice 'PASS: DL_WORD — "SELL % ALL DELIVER" carries deliver true; without the word the args are as before; on a BUY the word is refused (E_PARSE)', v_c[1];

  -- ── DL_PLAIN: good 1, an open job for 20, 30 on board, the line as every client writes it today ──
  v_job := pg_temp.job_299(v_port, v_g[1], 20, 191, 2);
  update public.ships s set cargo = jsonb_build_object(v_c[1], 30), cargo_basis = jsonb_build_object(v_c[1], 1) where s.fleet_id = v_fa;
  o := pg_temp.run_299(v_a, v_fa, format('SELL %s ALL', v_c[1]));
  if o.status <> 'done' or o.result ? 'bonus' or o.result ? 'delivered' or o.result ? 'job_missed' or (o.result ->> 'qty')::numeric <> 30
     or exists (select 1 from public.ledger l where l.player_id = v_a and l.kind = 'PREMIUM')
     or exists (select 1 from public.events e where e.player_id = v_a and e.kind = 'SOLD' and (e.payload ? 'bonus' or e.payload ? 'job_missed'))
     or (select t.status || ':' || t.premium_ducats from public.trade_contracts t where t.id = v_job) <> 'open:' || ceil((select t.premium_per_unit from public.trade_contracts t where t.id = v_job) * 20)::text then
    raise exception 'PROOF 299 FAIL: a line without the word changed: % / %', to_jsonb(o), (select to_jsonb(t) from public.trade_contracts t where t.id = v_job);
  end if;
  raise notice 'PASS: DL_PLAIN — "SELL % ALL" beside an open job for it: 30 sold plain for %, no bonus, no word on the event, the job still open with its whole budget', v_c[1], o.result ->> 'total';

  -- ── DL_PLAN: good 2, a job for 20, 30 on board bought at half the mid; the plan asked with and without the word ──
  v_job := pg_temp.job_299(v_port, v_g[2], 20, 192, 2);
  select round(q.mid, 2) into v_mid from world.price(v_port, v_g[2]) q;
  v_cost := round(v_mid * 0.5, 2);
  update public.ships s set cargo = jsonb_build_object(v_c[2], 30), cargo_basis = jsonb_build_object(v_c[2], v_cost) where s.fleet_id = v_fa;
  v_s := world.sale_totals(v_fa, jsonb_build_array(jsonb_build_object('port', 'LIS', 'good', v_c[2], 'units', 30, 'deliver', true,
                                                                       'cost', v_cost * 30, 'stop', 0, 'hold', 0, 'legs', '[]'::jsonb))) -> 'sales' -> 0;
  v_plain := world.sale_totals(v_fa, jsonb_build_array(jsonb_build_object('port', 'LIS', 'good', v_c[2], 'units', 30,
                                                                           'cost', v_cost * 30, 'stop', 0, 'hold', 0, 'legs', '[]'::jsonb))) -> 'sales' -> 0;
  if (v_s ->> 'bonus')::bigint is distinct from (select t.premium_ducats from public.trade_contracts t where t.id = v_job)
     or (v_s ->> 'delivers')::numeric is distinct from 20 or jsonb_typeof(v_s -> 'net') <> 'number'
     or v_plain ? 'bonus' or v_plain ? 'delivers' or jsonb_typeof(v_plain -> 'net') <> 'number' or (v_plain ->> 'total')::numeric <= (v_s ->> 'total')::numeric then
    raise exception 'PROOF 299 FAIL: the plan: with the word %, without %', v_s, v_plain;
  end if;
  raise notice 'PASS: DL_PLAN — 30 % at Lisbon, a job for 20: with the word the plan counts 20 delivered for %, bonus %, net %; without it 30 sold for %, no bonus, net %',
    v_c[2], v_s ->> 'total', v_s ->> 'bonus', v_s ->> 'net', v_plain ->> 'total', v_plain ->> 'net';

  -- ── DL_DELIVER, DL_EARNED: the route's line runs; a later order of the route waits its turn ──
  insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status)
  values (v_fa, v_a, 90, 'PROVISION FULL', 'PROVISION', '{"mode": "FULL"}'::jsonb, 'pending') returning id into v_later;
  select pl.ducats into v_p0 from public.players pl where pl.id = v_a;
  o := pg_temp.run_299(v_a, v_fa, format('SELL %s ALL DELIVER', v_c[2]));
  select pl.ducats into v_p1 from public.players pl where pl.id = v_a;
  select ev.payload into v_ev from public.ledger l join public.events ev on ev.id = l.ref_event_id and ev.kind = 'SOLD'
   where l.player_id = v_a and l.kind = 'SELL' and ev.payload ->> 'good' = (select g.name from public.goods g where g.id = v_g[2]);
  if o.status <> 'done' or (o.result ->> 'delivered')::boolean is distinct from true or (o.result ->> 'qty')::numeric <> 20
     or (o.result ->> 'bonus')::bigint is distinct from (v_s ->> 'bonus')::bigint
     or (select count(*) from public.ledger l where l.player_id = v_a and l.kind = 'PREMIUM') <> 1
     or (select l.ducats_delta from public.ledger l where l.player_id = v_a and l.kind = 'PREMIUM') <> (v_s ->> 'bonus')::bigint
     or public.fleet_cargo_qty(v_fa, v_c[2]) <> 10
     or (select t.status from public.trade_contracts t where t.id = v_job) <> 'spent'
     or (select x.status from public.orders x where x.id = v_later) <> 'pending'
     or (v_ev ->> 'bonus')::bigint is distinct from (v_s ->> 'bonus')::bigint then
    raise exception 'PROOF 299 FAIL: the delivering line: order %, event %, % on board', to_jsonb(o), v_ev, public.fleet_cargo_qty(v_fa, v_c[2]);
  end if;
  raise notice 'PASS: DL_DELIVER — "SELL % ALL DELIVER": 20 of 30 delivered for % and a bonus of % (one PREMIUM row), her purse % -> %, 10 stay on board, the job spent, the route''s next order still pending',
    v_c[2], o.result ->> 'total', o.result ->> 'bonus', v_p0, v_p1;
  if (v_ev ->> 'trip_net')::bigint is distinct from (v_s ->> 'net')::bigint or (o.result ->> 'trip_net')::bigint is distinct from (v_s ->> 'net')::bigint
     or (o.result ->> 'total')::bigint is distinct from (v_s ->> 'total')::bigint then
    raise exception 'PROOF 299 FAIL: Planned % is not Earned %: the plan %, the event %', v_s ->> 'net', v_ev ->> 'trip_net', v_s, v_ev;
  end if;
  raise notice 'PASS: DL_EARNED — the plan said net % for that sale (total %, bonus %); the delivery''s SOLD event says trip_net % (profit % - tax % - wages % - dock fee % + bonus %)',
    v_s ->> 'net', v_s ->> 'total', v_s ->> 'bonus', v_ev ->> 'trip_net', v_ev ->> 'profit', v_ev ->> 'tax', v_ev ->> 'wages', v_ev ->> 'dock_fee', v_ev ->> 'bonus';

  -- ── DL_GONE: good 3, a job whose clock runs out at the next turn of the game day; she lands after it ──
  v_job := pg_temp.job_299(v_port, v_g[3], 20, 193, 1);
  update public.ships s set cargo = jsonb_build_object(v_c[3], 20), cargo_basis = jsonb_build_object(v_c[3], 1) where s.fleet_id = v_fa;
  v_s := world.sale_totals(v_fa, jsonb_build_array(
           jsonb_build_object('port', 'LIS', 'good', v_c[3], 'units', 20, 'deliver', true, 'in_s', 0),
           jsonb_build_object('port', 'LIS', 'good', v_c[3], 'units', 20, 'deliver', true, 'in_s', 2 * public.wc_num('game_day_seconds')))) -> 'sales';
  if not (v_s -> 0) ? 'bonus' or (v_s -> 1) ? 'bonus' then
    raise exception 'PROOF 299 FAIL: the plan does not read the job at the hour she arrives: %', v_s;
  end if;
  update public.trade_contracts t set expires_day = world.game_day() where t.id = v_job;   -- the clock has run out (the row's own deadline is what is judged)
  o := pg_temp.run_299(v_a, v_fa, format('SELL %s ALL DELIVER', v_c[3]));
  select ev.payload into v_ev from public.ledger l join public.events ev on ev.id = l.ref_event_id and ev.kind = 'SOLD'
   where l.player_id = v_a and l.kind = 'SELL' and ev.payload ->> 'good' = (select g.name from public.goods g where g.id = v_g[3]);
  if o.status <> 'done' or o.result ->> 'job_missed' is distinct from 'E_NO_JOB' or o.result ? 'bonus' or (o.result ->> 'qty')::numeric <> 20
     or v_ev ->> 'job_missed' is distinct from 'E_NO_JOB' or v_ev ? 'bonus' or public.fleet_cargo_qty(v_fa, v_c[3]) <> 0
     or (select count(*) from public.ledger l where l.player_id = v_a and l.kind = 'PREMIUM') <> 1 then
    raise exception 'PROOF 299 FAIL: the job run out: order %, event %', to_jsonb(o), v_ev;
  end if;
  raise notice 'PASS: DL_GONE — a job that runs out before she lands: the plan answers its bonus for now (%) and none for two game days on; landed late, the line is DONE: 20 % sold plain for %, its event says job_missed %',
    v_s -> 0 ->> 'bonus', v_c[3], o.result ->> 'total', v_ev ->> 'job_missed';

  -- ── DL_TAKEN: good 4, a job for 20; company B delivers it whole by Trade's press; then A's line runs ──
  v_job := pg_temp.job_299(v_port, v_g[4], 20, 194, 2);
  update public.ships s set cargo = jsonb_build_object(v_c[4], 20), cargo_basis = jsonb_build_object(v_c[4], 1) where s.fleet_id = v_fb;
  update public.ships s set cargo = jsonb_build_object(v_c[4], 20), cargo_basis = jsonb_build_object(v_c[4], 1) where s.fleet_id = v_fa;
  perform cmd.assume_identity(c_b);
  v_r := cmd.fulfil(v_fb, v_job, null);
  if v_r ? 'error_code' or (select t.status from public.trade_contracts t where t.id = v_job) <> 'spent' then
    raise exception 'PROOF 299 FAIL: company B did not take the job: %', v_r;
  end if;
  perform cmd.assume_identity(c_a);
  o := pg_temp.run_299(v_a, v_fa, format('SELL %s ALL DELIVER', v_c[4]));
  if o.status <> 'done' or o.result ->> 'job_missed' is null or o.result ? 'bonus' or (o.result ->> 'qty')::numeric < 1
     or (select count(*) from public.ledger l where l.kind = 'PREMIUM' and l.player_id in (v_a, v_b)) <> 2
     or (select count(*) from public.ledger l where l.kind = 'PREMIUM' and l.player_id = v_b) <> 1 then
    raise exception 'PROOF 299 FAIL: the job taken by another: order %', to_jsonb(o);
  end if;
  raise notice 'PASS: DL_TAKEN — company B delivered the job first; A''s line is DONE: % % sold plain, job_missed %, and the job''s bonus was paid once, to B', o.result ->> 'qty', v_c[4], o.result ->> 'job_missed';

  -- ── DL_MERCHANT ──
  select f.player_id, f.id into v_npc, v_nfl from public.fleets f join public.players p on p.id = f.player_id where p.is_npc order by f.id limit 1;
  v_job := pg_temp.job_299(v_port, v_g[1], 20, 195, 2);
  update public.fleets f set status = 'DOCKED', port_id = v_port, lat = null, lon = null, busy_until = null, ready_at = null where f.id = v_nfl;
  update public.ships s set cargo = jsonb_build_object(v_c[1], 10), cargo_basis = jsonb_build_object(v_c[1], 1) where s.fleet_id = v_nfl;
  v_r := cmd.do_sell_answering(v_nfl, jsonb_build_object('good', v_g[1], 'qty_mode', 'ALL', 'deliver', true), null);
  if v_r ? 'bonus' or v_r ? 'delivered' or v_r ? 'job_missed' or (select t.status from public.trade_contracts t where t.id = v_job) <> 'open'
     or exists (select 1 from public.contract_asks(v_port) a where a.id = v_job) then
    raise exception 'PROOF 299 FAIL: a merchant''s line delivered a hold job: %', v_r;
  end if;
  raise notice 'PASS: DL_MERCHANT — a merchant''s line with the word sold % plain; the hold job is untouched and is not among the asks merchants answer', v_r ->> 'qty';
end
$p$;
