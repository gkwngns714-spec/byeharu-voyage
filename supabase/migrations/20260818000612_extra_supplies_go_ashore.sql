-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (one press of hers; no price, no speed and no rule of trade moves)
-- 0612 - EXTRA SUPPLIES GO ASHORE  (cmd.land_stores, a client door: the stores a fleet in port holds over the days she needs are put
--        ashore, for nothing. One function new, one hunk; no table, no knob, no job, no beat step)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- WHY: until 0609 Make ready filled a ship to the full mark, 0.45 of her hold, and production keeps stores IN the hold (0508). 0609
--   stopped that, and cannot mend the ships already filled: nothing in the game takes stores off a ship. A live company's two ships
--   hold 161 and 298 days, 79 of 180 and 83 of 186 tons: near half of each hold gone for months.
-- WHAT: cmd.land_stores(fleet, dry). For a fleet of hers lying in port (status DOCKED and public.fleet_state = 'port'):
--   keep    the days she keeps: make_ready_days (0609: the days Make ready tops her up to), and never under what her standing job
--           needs for its longest leg (public.fleet_trip_stores, the measure the job itself provisions to: the way out and the way back).
--   landed  hull by hull, her water down to keep days of water and her food down to keep days of food, each alone (never raised).
--   DUE only where that frees at least a twentieth of her hold (5 %: 9 tons of 180; a ton or two is not worth a press), and only
--   where stores are IN the hold (public.ship_stores_separate false: in their own space they take no cargo room).
--   NOT OFFERED, nothing landed: a fleet with an order waiting in her queue and no Repeat to measure it by (her plan's legs are not
--   read here: she presses before she sends, or when she lands); a standing job that is not a Repeat (`fixed`) and is not stopped; a
--   Repeat whose way the world cannot measure.
--   NO COIN IS PAID: a refund would invite buying stores cheap and selling them dear, and a full hold of them cost under 1,000.
--   One event, STORES_LANDED {fleet, water_t, food_t, tons, days, keep}: one History line, no ledger row.
--   p_fleet null: every fleet of hers in port, DRY ONLY (the bill's lines): the press names one fleet, always. It is her own press:
--   nothing calls it (asserted), not Make ready's one press, not a job.
--   dry: the same figures, nothing moved. Answers {ok, dry, keep_days, lines: [{fleet_id, fleet, days, keep, tons, hold, water_t, food_t}]}.
-- LOAD: a press of hers, and its dry run where Make ready's bill is drawn: her hulls read once a fleet in port.
-- ROWS: one event a press.   -- budget: none (no table, no cron job, no index, no knob).   -- retention: none.
-- LOCKS: CREATE FUNCTION x1, CREATE OR REPLACE x1 by one hunk (lock_timeout 5 s). TIME: under a second.
-- ROLLBACK (forward): the hunk reversed, the function dropped; the client's line is not drawn without the door. Stores put ashore
--   are gone: she buys what a leg needs at its SAIL, as always.
-- SELF-ASSERT: the hunk once and reversing; no other function or knob moved; the door authenticated alone, among the entry points,
--   called by no function. THE PROBE (its own company, rolled back; every figure it leans on is set inside it): 100 days aboard:
--   the dry run answers the tons over 7 days and moves nothing; pressed, she holds 7 days, her purse and her ledger as they were,
--   one event; again nothing is due; under the mark nothing is due; an order waiting: nothing; stores in their own space: nothing;
--   no fleet named: refused; a stranger's fleet: refused.
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

do $g$
begin
  if to_regprocedure('cmd.land_stores(uuid,boolean)') is not null then
    raise exception '0612 refuses: it has been applied once';
  end if;
  if to_regprocedure('world.away_done(timestamptz,timestamptz)') is null or not exists (select 1 from public.world_config c where c.key = 'make_ready_days')
     or to_regprocedure('public.fleet_trip_stores(uuid,uuid,text[])') is null or to_regprocedure('public.ship_stores_separate()') is null
     or to_regprocedure('public.fleet_state(uuid)') is null or to_regprocedure('voyage.settle(uuid,timestamptz)') is null then
    raise exception '0612 refuses: 0609, 0508 or the fleet''s state is not in this world';
  end if;
end
$g$;

create function cmd.land_stores(p_fleet uuid default null, p_dry boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0612: THE STORES SHE HOLDS OVER THE DAYS SHE NEEDS GO ASHORE, FOR NOTHING (her own press on Make ready's bill). One fleet of hers in
-- port, or (p_fleet null, dry only) every fleet of hers in port. keep: world_config make_ready_days, never under her Repeat's longest
-- leg (public.fleet_trip_stores, out and back). Hull by hull her water and her food each come down to keep days (never raised). Due
-- only where that frees a twentieth of her hold, stores are in the hold, and nothing waits that this cannot measure (an order with no
-- Repeat, a job that is not a Repeat). No coin moves. One STORES_LANDED event. p_dry: the figures, nothing moved.
declare
  c_share  constant numeric := 0.05;
  v_player uuid := public.current_player_id();
  v_dry    boolean := coalesce(p_dry, false);
  v_knob   numeric := greatest(coalesce(public.wc_num('make_ready_days'), 7), 1);
  v_w      numeric := public.wc_num('water_per_crew_day');
  v_f      numeric := public.wc_num('food_per_crew_day');
  r        record;
  j        public.fleet_jobs%rowtype;
  v_keep   numeric;
  v_a      numeric;
  v_b      numeric;
  v_rev    text[];
  v_water  numeric;
  v_food   numeric;
  v_hold   numeric;
  v_days   numeric;
  v_lines  jsonb := '[]'::jsonb;
begin
  if v_player is null then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_PLAYER', 'error_message', 'There is no house signed in.', 'fixes', '[]'::jsonb);
  end if;
  if p_fleet is null and not v_dry then
    return jsonb_build_object('ok', false, 'error_code', 'E_PARSE', 'error_message', 'Name the fleet whose supplies go ashore.', 'fixes', '[]'::jsonb);
  end if;
  if p_fleet is not null and not exists (select 1 from public.fleets fl where fl.id = p_fleet and fl.player_id = v_player) then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_SUCH_FLEET', 'error_message', 'That fleet is not yours.', 'fixes', '[]'::jsonb);
  end if;
  if public.ship_stores_separate() then   -- in their own space they take no cargo room: nothing to free
    return jsonb_build_object('ok', true, 'dry', v_dry, 'keep_days', v_knob, 'lines', v_lines);
  end if;
  if not v_dry then
    perform voyage.settle(p_fleet);   -- judged as she is now (as cmd.issue does)
  end if;
  for r in select fl.id, fl.name, fl.port_id from public.fleets fl
            where fl.player_id = v_player and (p_fleet is null or fl.id = p_fleet)
              and fl.status = 'DOCKED' and fl.port_id is not null and public.fleet_state(fl.id) = 'port'
            order by fl.name, fl.id loop
    select * into j from public.fleet_jobs x where x.fleet_id = r.id;
    v_keep := v_knob;
    if j.fleet_id is not null and j.paused_reason is null then
      continue when j.kind <> 'fixed';   -- a job this cannot measure: nothing is landed
      v_rev := array(select u.c from unnest(array(select jsonb_array_elements_text(coalesce(j.params->'stops', '[]'::jsonb)))) with ordinality u(c, i) order by u.i desc);
      v_a := (public.fleet_trip_stores(r.id, (select p.id from public.ports p where p.code = j.params->>'buy'),
                array(select jsonb_array_elements_text(coalesce(j.params->'stops', '[]'::jsonb))) || (j.params->>'sell'))->>'days')::numeric;
      v_b := (public.fleet_trip_stores(r.id, (select p.id from public.ports p where p.code = j.params->>'sell'), v_rev || (j.params->>'buy'))->>'days')::numeric;
      continue when v_a is null or v_b is null;   -- a way the world cannot measure
      v_keep := greatest(v_keep, v_a, v_b);
    elsif exists (select 1 from public.orders o where o.fleet_id = r.id and o.status in ('pending', 'active')) then
      continue;   -- her plan's legs are not read here: she presses before she sends, or when she lands
    end if;
    select coalesce(sum(greatest(s.water_t - s.crew * v_w * v_keep, 0)) filter (where s.crew > 0), 0),
           coalesce(sum(greatest(s.food_t - s.crew * v_f * v_keep, 0)) filter (where s.crew > 0), 0),
           coalesce(sum(public.ship_hold_capacity(s.id)), 0),
           min(least(s.water_t / (s.crew * v_w), s.food_t / (s.crew * v_f))) filter (where s.crew > 0)
      into v_water, v_food, v_hold, v_days
      from public.ships s where s.fleet_id = r.id;
    v_water := round(v_water, 3);
    v_food := round(v_food, 3);
    continue when v_hold <= 0 or v_water + v_food < v_hold * c_share;
    if not v_dry then
      update public.ships s
         set water_t = least(s.water_t, round(s.crew * v_w * v_keep, 3)),
             food_t  = least(s.food_t, round(s.crew * v_f * v_keep, 3))
       where s.fleet_id = r.id and s.crew > 0;
      perform public.emit_event(v_player, 'STORES_LANDED', jsonb_build_object(
        'fleet', r.name, 'water_t', v_water, 'food_t', v_food, 'tons', v_water + v_food, 'days', round(v_days, 1), 'keep', v_keep));
      update public.fleets set version = version + 1 where id = r.id;   -- her fleet moved on (E_STALE for a screen holding the old one)
    end if;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'fleet_id', r.id, 'fleet', r.name, 'days', round(v_days, 1), 'keep', v_keep, 'tons', v_water + v_food, 'hold', v_hold,
      'water_t', v_water, 'food_t', v_food));
  end loop;
  return jsonb_build_object('ok', true, 'dry', v_dry, 'keep_days', v_knob, 'lines', v_lines);
end
$body$;
revoke all on function cmd.land_stores(uuid, boolean) from public, anon;
grant execute on function cmd.land_stores(uuid, boolean) to authenticated;

do $m$
declare
  c_fn    constant text := 'public.client_rpc_entry_points()';
  c_new   constant text := 'cmd.land_stores(uuid,boolean)';
  c_uid   constant uuid := '00000000-0612-4000-8000-0000000000a1';
  c_uid2  constant uuid := '00000000-0612-4000-8000-0000000000a2';
  c_name  constant text := 'Casa Leve 0612';
  c_old   constant text := $h$      ('world',       'away_done',             'timestamptz, timestamptz'),$h$;
  c_add   constant text := $h$      ('world',       'away_done',             'timestamptz, timestamptz'),
      -- 0612: the stores a fleet in port holds over the days she needs go ashore, for nothing (Make ready's bill; its dry run: p_dry)
      ('cmd',         'land_stores',           'uuid, boolean'),$h$;
  v_t0    timestamptz := clock_timestamp();
  v_pre   text;
  v_def   text;
  v_fns   text;
  v_meta  text;
  v_cfg   text;
  v_lived boolean := false;
  v_note  text := '';
  v_p uuid; v_f uuid; v_q uuid; v_fq uuid; v_here uuid;
  v_rate  numeric; v_hold numeric;
  v_d jsonb; v_r jsonb; v_s0 text; v_s1 text;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fns from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> c_fn::regprocedure;
  select md5(coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text)
    into v_meta from pg_proc q where q.oid = c_fn::regprocedure;
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg from public.world_config c;

  -- ── THE HUNK ──
  v_pre := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  if (length(v_pre) - length(replace(v_pre, c_old, ''))) / length(c_old) <> 1 then
    raise exception '0612 self-assert FAIL: the hunk of % occurs % time(s), not once: the deployed body is not what this file was written against', c_fn,
      (length(v_pre) - length(replace(v_pre, c_old, ''))) / length(c_old);
  end if;
  execute replace(v_pre, c_old, c_add);
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  if (length(v_def) - length(replace(v_def, c_add, ''))) / length(c_add) <> 1 or replace(v_def, c_add, c_old) <> v_pre then
    raise exception '0612 self-assert FAIL: % does not reverse to its pre-image', c_fn;
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> c_fn::regprocedure) is distinct from v_fns
     or (select md5(coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text)
           from pg_proc q where q.oid = c_fn::regprocedure) is distinct from v_meta
     or (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) is distinct from v_cfg then
    raise exception '0612 self-assert FAIL: another function or a knob moved, or the grants, volatility, definer, search path or owner of the hunked body did';
  end if;
  if has_function_privilege('anon', c_new, 'execute') or not has_function_privilege('authenticated', c_new, 'execute')
     or (select count(*) from public.client_rpc_entry_points() e where e.fn = c_new::regprocedure) <> 1
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> c_new::regprocedure and p.prosrc ~ 'land_stores\s*\(') then
    raise exception '0612 self-assert FAIL: the door is not authenticated alone, not among the entry points, or a function calls it';
  end if;

  -- ── THE PROBE (rolled back). Every figure it leans on is set here ──
  begin
    update public.world_config set value = 'false'::jsonb where key in ('ship_stores_separate', 'first_cargo_enabled');
    update public.world_config set value = '7'::jsonb where key = 'make_ready_days';
    insert into public.port_treasury (port_id)
    select cp.id from public.nations n join public.ports cp on cp.code = n.capital_port_code and cp.kind = 'HARBOUR' where n.code = 'PRT'
    on conflict (port_id) do nothing;
    update public.port_treasury t set ducats = greatest(t.ducats, 10000000)
     where t.port_id in (select cp.id from public.nations n join public.ports cp on cp.code = n.capital_port_code where n.code = 'PRT');
    v_p := public.new_house(c_uid, c_name, 'PRT');
    v_q := public.new_house(c_uid2, c_name || ' B', 'PRT');
    select f.id into v_f from public.fleets f where f.player_id = v_p;
    select f.id into v_fq from public.fleets f where f.player_id = v_q;
    select p.id into v_here from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    update public.fleets set status = 'DOCKED', port_id = v_here, lat = null, lon = null, ready_at = null where id in (v_f, v_fq);
    perform cmd.assume_identity(c_uid);
    update public.ships s set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb, hold_grace_until = null,
                              water_t = round(s.crew * public.wc_num('water_per_crew_day') * 100, 3), food_t = round(s.crew * public.wc_num('food_per_crew_day') * 100, 3)
     where s.fleet_id = v_f;
    select sum(public.ship_hold_capacity(s.id)), sum(s.crew * (public.wc_num('water_per_crew_day') + public.wc_num('food_per_crew_day')))
      into v_hold, v_rate from public.ships s where s.fleet_id = v_f;
    if coalesce(v_rate, 0) <= 0 or v_rate * 93 < v_hold * 0.05 then
      raise exception '0612 self-assert FAIL: the probe''s 100 days of stores are not a twentieth of her hold (a day eats % tons, hold %)', v_rate, v_hold;
    end if;
    -- (a) THE DRY RUN: the tons over 7 days, and nothing moved
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p),
                     (select string_agg(concat_ws(':', s.water_t, s.food_t), ',' order by s.id) from public.ships s where s.fleet_id = v_f),
                     (select f.version from public.fleets f where f.id = v_f),
                     (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p)) into v_s0;
    v_d := cmd.land_stores(null, true);
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p),
                     (select string_agg(concat_ws(':', s.water_t, s.food_t), ',' order by s.id) from public.ships s where s.fleet_id = v_f),
                     (select f.version from public.fleets f where f.id = v_f),
                     (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p)) into v_s1;
    if jsonb_array_length(v_d->'lines') <> 1 or (v_d #>> '{lines,0,fleet_id}')::uuid <> v_f or (v_d #>> '{lines,0,keep}')::numeric <> 7
       or abs((v_d #>> '{lines,0,tons}')::numeric - v_rate * 93) > 0.01 or abs((v_d #>> '{lines,0,days}')::numeric - 100) > 0.1
       or (v_d #>> '{lines,0,hold}')::numeric <> v_hold or v_s1 is distinct from v_s0 then
      raise exception '0612 self-assert FAIL: the dry run did not answer the tons over 7 days (% a day), or moved something: % (% / %)', v_rate, v_d, v_s0, v_s1;
    end if;
    -- (b) PRESSED: 7 days aboard, the purse and the ledger as they were, one event; again nothing is due
    v_r := cmd.land_stores(v_f, false);
    if (v_r #>> '{lines,0,tons}')::numeric <> (v_d #>> '{lines,0,tons}')::numeric
       or abs((select sum(s.water_t + s.food_t) from public.ships s where s.fleet_id = v_f) - v_rate * 7) > 0.01
       or (select p.ducats from public.players p where p.id = v_p) <> split_part(v_s0, '|', 1)::bigint
       or (select count(*) from public.ledger l where l.player_id = v_p) <> split_part(v_s0, '|', 5)::bigint
       or (select count(*) from public.events e where e.player_id = v_p and e.kind = 'STORES_LANDED') <> 1
       or jsonb_array_length(cmd.land_stores(v_f, false)->'lines') <> 0 then
      raise exception '0612 self-assert FAIL: the press did not leave 7 days for no coin and one event, or pressed again something was due: %', v_r;
    end if;
    v_note := format('100 days aboard, hold %s tons: %s tons ashore, 7 days kept, no coin', v_hold, v_d #>> '{lines,0,tons}');
    -- (c) UNDER THE MARK: nothing
    update public.ships s set water_t = round(s.crew * public.wc_num('water_per_crew_day') * (7 + v_hold * 0.04 / v_rate), 3),
                              food_t = round(s.crew * public.wc_num('food_per_crew_day') * (7 + v_hold * 0.04 / v_rate), 3) where s.fleet_id = v_f;
    if jsonb_array_length(cmd.land_stores(v_f, true)->'lines') <> 0 then
      raise exception '0612 self-assert FAIL: stores under a twentieth of her hold were offered';
    end if;
    -- (d) AN ORDER WAITING, NO REPEAT: nothing. STORES IN THEIR OWN SPACE: nothing
    update public.ships s set water_t = round(s.crew * public.wc_num('water_per_crew_day') * 100, 3), food_t = round(s.crew * public.wc_num('food_per_crew_day') * 100, 3) where s.fleet_id = v_f;
    insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status)
    values (v_f, v_p, coalesce((select max(o.seq) from public.orders o where o.fleet_id = v_f), 0) + 1, 'HIRE 1', 'HIRE', '{"count": 1}'::jsonb, 'pending');
    if jsonb_array_length(cmd.land_stores(v_f, true)->'lines') <> 0 then
      raise exception '0612 self-assert FAIL: a fleet with an order waiting was offered';
    end if;
    delete from public.orders o where o.fleet_id = v_f and o.status = 'pending';
    update public.world_config set value = 'true'::jsonb where key = 'ship_stores_separate';
    if jsonb_array_length(cmd.land_stores(v_f, true)->'lines') <> 0 then
      raise exception '0612 self-assert FAIL: stores in their own space were offered';
    end if;
    update public.world_config set value = 'false'::jsonb where key = 'ship_stores_separate';
    -- (e) REFUSED WHOLE: no fleet named for a press; a stranger's fleet
    if (cmd.land_stores(null, false)->>'error_code') is distinct from 'E_PARSE' or (cmd.land_stores(v_fq, false)->>'error_code') is distinct from 'E_NO_SUCH_FLEET'
       or abs((select sum(s.water_t + s.food_t) from public.ships s where s.fleet_id = v_f) - v_rate * 100) > 0.01 then
      raise exception '0612 self-assert FAIL: a press with no fleet, or on a stranger''s fleet, was not refused whole';
    end if;
    raise exception using errcode = 'ZX612', message = 'PROBE_ROLLBACK_0612';
  exception when sqlstate 'ZX612' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0612 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name like c_name || '%' or p.auth_uid in (c_uid, c_uid2)) then
    raise exception '0612 self-assert FAIL: the probe left something behind';
  end if;
  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0612 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0612 self-assert ok: EXTRA SUPPLIES GO ASHORE. One hunk once and reversing; one function new (cmd.land_stores), called by nothing; no other function or knob moved. Probe (rolled back): %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
