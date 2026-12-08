-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (the server half of the one Send sheet's Make ready; its screens ship in the same PR and call it)
-- 0566 - ONE PRESS MAKES HER READY, AND A TRIP SAYS ITS DANGER  (a new door, a new read; no switch, no knob, no table, no cron job)
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-07 (row 406, docs/design/ux-convenience-2026-12-07/PLAN.md, Leg 4 "One Send, Make ready"): "Make ready: crew,
--   supplies, repair for one fleet or all in port, one press, one bill (server: one door over the three existing fixes)." The Send sheet
--   shows "time, cost, supplies days against days needed, hold, danger, each shortfall with its one-press fix".
-- WHAT WAS THERE (read on the head world, 0559, from the live bodies):
--   the three fixes   HIRE n, PROVISION FULL and REPAIR 100 are three orders through cmd.issue (cmd.do_hire, cmd.do_provision,
--                     cmd.do_repair), each asked in its own fold of HQ with its own dry run (cmd.preview): about five presses each.
--                     Nothing runs the three together, for one fleet or for every fleet in port, and nothing adds their prices up.
--   the danger        public.hq_course_risk(codes) (0480) reads a passage's danger from the harbours it calls at (the highest level of
--                     their waters, the richest standing bounty there). It is server only: only the HQ board's cards carry it.
-- WHAT:
--   cmd.make_ready(fleet, fixes, dry)   NEW, a client door. One fleet of hers, or (fleet null) every fleet of hers in port (status DOCKED
--                     and public.fleet_state = 'port', the one rule), by name. For each, the fixes asked (null: all three), in this order:
--                       crew      cmd.do_hire  {count: public.fleet_crew_shortfall}     not due when she is short of no hands
--                       supplies  cmd.do_provision {mode: FULL}                          not due when the casks are full (E_HOLD_FULL)
--                       repair    cmd.do_repair {to_pct: 100}                            not due when public.fleet_repair_due finds nothing
--                     (repair last: she lies REPAIRING after it). Each fix is its own sub-transaction: a fix refused (the purse, no
--                     yard, no hands to be had, a wreck: public.wreck_order_refusal, as cmd.issue asks it) is that line's answer and the
--                     rest go on. A fix that is not due is no line. Answers {ok, dry, fleets, lines, total, purse}: a line that went
--                     through is the verb's own answer (its cost first) with fleet_id, fleet, fix, ok true; a refused one carries
--                     error_code, error_message, figures, fixes. `dry` true runs it and rolls it back: the bill before the press.
--                     Nothing went through: nothing stands. Refused WHOLE: no house (E_NO_PLAYER), a fleet not hers (E_NO_SUCH_FLEET),
--                     a named fleet not at a quay (E_NOT_DOCKED), a fix word it does not know or none (E_PARSE).
--                     NO RULE OF THE THREE IS WRITTEN HERE: what is due, its price, the refusals, the events and the ledger rows are
--                     the three verbs' own. The door only asks them in order and adds their answers up.
--   world.course_risk(codes)            NEW, a client read: public.hq_course_risk for the harbours of a trip she is about to send
--                     ({danger, bounty, pirate}). 16 codes at most (E_PARSE); no house: E_NO_PLAYER. Reads what the HQ board reads.
--   public.client_rpc_entry_points      one hunk: the two rows.
-- NOT CHANGED: cmd.do_hire, cmd.do_provision, cmd.do_repair, cmd.issue, cmd.preview, public.hq_course_risk, public.fleet_crew_shortfall,
--   public.fleet_repair_due; any price, knob, grant or other function. The three folds of HQ still work as they did.
-- LOAD: cmd.make_ready is a press of hers, and its dry run when the Send sheet or Fleets' Make ready opens (once a fleet in hand, again
--   after a fix). A fleet costs what her three orders cost today, less the queue (no order row is written): three small reads to see
--   what is due and at most three verbs. "All in port" is that a fleet in port; a company holds a handful of fleets.
--   world.course_risk: one read of the harbours named (16 at most) and the standing bounties, when the Send sheet shows a trip.
-- THE HUNK (1, once in its live body, reverses): public.client_rpc_entry_points (the two rows, after world.trip_cost's).
-- ROWS: none new. A press writes what its verbs write (HIRED / PROVISIONED / REPAIRING events and their ledger rows).
-- budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: CREATE FUNCTION x2, CREATE OR REPLACE x1 by one hunk. TIME: a second or two (the probe). BUDGET: statement_timeout 60 s,
--   lock_timeout 5 s; fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED (the Send sheet and Fleets' Make ready call the door).
-- ROLLBACK (forward): scripts/ops/harness/ux-send/rollback-0566.md (the hunk reversed, the two functions dropped).
-- SELF-ASSERT: the hunk once and reversing; no other function or knob moved; the cut body's grants, volatility, definer, search path and
--   owner kept; both functions authenticated alone and among the client's entry points; THE PROBE (its own company where a new house
--   founds, a hull short of hands, her casks drawn down, a hull damaged; rolled back): a dry run answers the three lines with their
--   prices and moves nothing (purse, ships, events, ledger, her version, the quay's hands); a purse that covers only the hands signs
--   them on and keeps the other two with E_INSUFFICIENT_FUNDS; crew and supplies pressed cost what the dry run said, to the coin, one
--   HIRED and one PROVISIONED event; pressed again nothing is due and nothing moves; ['supplies'] alone runs only that; fleet null
--   covers her fleet in port and repairs her (one REPAIRING event, the dry run's price, she lies REPAIRING); then she is no fleet in
--   port (named: E_NOT_DOCKED; null: none); a stranger's fleet and an unknown fix word are refused whole; world.course_risk of two
--   harbours is public.hq_course_risk's answer, 17 codes are refused.
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.client_rpc_entry_points()'];
  c_new    constant text[] := array['cmd.make_ready(uuid,text[],boolean)', 'world.course_risk(text[])'];
  c_door   constant text := 'cmd.make_ready(uuid,text[],boolean)';
  c_risk   constant text := 'world.course_risk(text[])';
  c_uid    constant uuid := '00000000-0566-4000-8000-0000000000a1';
  c_name   constant text := 'Casa Pronta 0566';
  v_t0         timestamptz := clock_timestamp();
  x            record;
  v_def        text;
  v_pre        text;
  v_old        text;
  v_new        text;
  v_n          int;
  v_fn_before  text;
  v_meta       text;
  v_cfg_before text;
  v_lived      boolean := false;
  v_took       boolean := false;
  v_note       text := '';
  v_p      uuid;
  v_f      uuid;
  v_here   uuid;
  v_ship   uuid;
  v_d      jsonb;
  v_r      jsonb;
  v_b      jsonb;
  v_s0     text;
  v_s1     text;
  v_ver    int;
  v_purse  bigint;
  v_c1     bigint;
  v_c2     bigint;
  v_c3     bigint;
  v_codes  text[];
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('cmd.do_hire(uuid,jsonb)') is null or to_regprocedure('cmd.do_provision(uuid,jsonb)') is null
     or to_regprocedure('cmd.do_repair(uuid,jsonb)') is null or to_regprocedure('public.fleet_crew_shortfall(uuid)') is null
     or to_regprocedure('public.fleet_repair_due(uuid,numeric)') is null or to_regprocedure('public.fleet_state(uuid)') is null
     or to_regprocedure('public.wreck_order_refusal(uuid,text)') is null or to_regprocedure('cmd.refusal_caught(text,text)') is null
     or to_regprocedure('cmd.fixes(text,uuid)') is null or to_regprocedure('voyage.settle(uuid,timestamptz)') is null
     or to_regprocedure('public.hq_course_risk(text[])') is null or to_regprocedure('public.client_rpc_entry_points()') is null then
    raise exception '0566 refuses: the three fixes, the fleet''s state, the course risk or the entry points are not in this world';
  end if;
  if to_regprocedure(c_door) is not null or to_regprocedure(c_risk) is not null then
    raise exception '0566 refuses: its functions are already here';
  end if;
  if exists (select 1 from public.players p where p.company_name = c_name) then
    raise exception '0566 refuses: the probe''s company name is taken';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0566 (fn text primary key, def text) on commit drop;
  insert into pre_0566 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE NEW BODIES ──
  execute $f$
create function world.course_risk(p_codes text[])
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0566: THE DANGER OF A TRIP SHE IS ABOUT TO SEND (owner row 406, Leg 4: the Send sheet says danger). A thin door over
-- public.hq_course_risk (0480), the reading the HQ board's cards carry: danger, the highest level of the waters of the harbours named
-- (1 with none known); bounty and pirate, the richest standing bounty there (null with none). Nothing is worked out here.
begin
  if public.current_player_id() is null then
    raise exception 'E_NO_PLAYER: there is no house signed in' using errcode = 'P0001';
  end if;
  if coalesce(cardinality(p_codes), 0) > 16 then
    raise exception 'E_PARSE: a trip is read for 16 harbours at most' using errcode = 'P0001';
  end if;
  return public.hq_course_risk(coalesce(p_codes, array[]::text[]));
end
$body$
  $f$;

  execute $f$
create function cmd.make_ready(p_fleet uuid default null, p_fixes text[] default null, p_dry boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0566: ONE PRESS MAKES HER READY (owner row 406, Leg 4: "crew, supplies, repair for one fleet or all in port, one press, one bill").
-- ONE DOOR OVER THE THREE EXISTING FIXES: cmd.do_hire (the hands she is short of, public.fleet_crew_shortfall), cmd.do_provision (FULL)
-- and cmd.do_repair (to 100 %), in that order (she lies REPAIRING after the last). What is due, what it costs, why it is refused, the
-- events and the ledger rows are the verbs' own: nothing of them is written a second time. p_fleet: one fleet of hers at a quay, or
-- null for every fleet of hers in port (status DOCKED and public.fleet_state = 'port'), by name. p_fixes: the fixes asked, null for all
-- three. Each fix is its own sub-transaction: a refusal is that line's answer and the rest go on; a fix not due is no line.
-- p_dry: run and roll back (the bill before the press). Nothing went through: nothing stands. No order row is written (as
-- cmd.trade_each): the answer carries each line's reason.
declare
  c_all    constant text[] := array['crew', 'supplies', 'repair'];
  v_player uuid := public.current_player_id();
  v_dry    boolean := coalesce(p_dry, false);
  v_fixes  text[] := coalesce(p_fixes, c_all);
  r        record;
  v_fix    text;
  v_verb   text;
  v_args   jsonb;
  v_lines  jsonb := '[]'::jsonb;
  v_res    jsonb;
  v_ref    jsonb;
  v_total  bigint := 0;
  v_done   int := 0;
  v_went   boolean;
  v_n      int := 0;
  v_before bigint;
  v_out    jsonb;
  v_det    text;
  v_status text;
  v_name   text;
begin
  if v_player is null then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_PLAYER', 'error_message', 'There is no house signed in.', 'fixes', '[]'::jsonb);
  end if;
  if coalesce(cardinality(v_fixes), 0) = 0 or exists (select 1 from unnest(v_fixes) q(w) where q.w is null or q.w <> all (c_all)) then
    return jsonb_build_object('ok', false, 'error_code', 'E_PARSE',
                              'error_message', 'Make ready takes crew, supplies and repair, and nothing else.', 'fixes', '[]'::jsonb);
  end if;
  if p_fleet is not null and not exists (select 1 from public.fleets fl where fl.id = p_fleet and fl.player_id = v_player) then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_SUCH_FLEET', 'error_message', 'That fleet is not yours.', 'fixes', '[]'::jsonb);
  end if;

  -- Bring her fleet(s) up to date BEFORE judging them (as cmd.issue does for the fleet it is handed).
  for r in select fl.id from public.fleets fl where fl.player_id = v_player and (p_fleet is null or fl.id = p_fleet) order by fl.id loop
    perform voyage.settle(r.id);
  end loop;
  if p_fleet is not null then
    select fl.status, fl.name into v_status, v_name from public.fleets fl where fl.id = p_fleet;
    if v_status <> 'DOCKED' or public.fleet_state(p_fleet) <> 'port' then
      return jsonb_build_object('ok', false, 'error_code', 'E_NOT_DOCKED',
                                'error_message', format('%s is not at a quay: she is made ready in port.', v_name), 'fixes', '[]'::jsonb);
    end if;
  end if;
  select p.ducats into v_before from public.players p where p.id = v_player;

  begin
    for r in select fl.id, fl.name from public.fleets fl
              where fl.player_id = v_player and (p_fleet is null or fl.id = p_fleet)
                and fl.status = 'DOCKED' and public.fleet_state(fl.id) = 'port'
              order by fl.name, fl.id loop
      v_n := v_n + 1;
      v_went := false;
      foreach v_fix in array c_all loop
        continue when v_fix <> all (v_fixes);
        -- WHAT IS DUE is each verb's own reading: the hands short, the casks (the verb says E_HOLD_FULL), the yard's due
        if v_fix = 'crew' then
          v_verb := 'HIRE';
          v_args := jsonb_build_object('count', public.fleet_crew_shortfall(r.id));
          continue when (v_args->>'count')::int <= 0;
        elsif v_fix = 'supplies' then
          v_verb := 'PROVISION';
          v_args := jsonb_build_object('mode', 'FULL');
        else
          v_verb := 'REPAIR';
          v_args := jsonb_build_object('to_pct', 100);
          continue when not exists (select 1 from public.fleet_repair_due(r.id, 100) d where d.points > 0 or d.gear is not null);
        end if;
        v_res := null;
        v_ref := public.wreck_order_refusal(r.id, v_verb);   -- 0497: a wreck's order that cannot run is refused, as cmd.issue refuses it
        if v_ref is null then
          begin
            v_res := case v_verb when 'HIRE'      then cmd.do_hire(r.id, v_args)
                                 when 'PROVISION' then cmd.do_provision(r.id, v_args)
                                 else                  cmd.do_repair(r.id, v_args) end;
          exception when others then
            get stacked diagnostics v_det = pg_exception_detail;
            v_ref := cmd.refusal_caught(sqlerrm, v_det);
          end;
        end if;
        if v_ref is null then
          v_lines := v_lines || jsonb_build_array(v_res || jsonb_build_object('fleet_id', r.id, 'fleet', r.name, 'fix', v_fix, 'ok', true));
          v_total := v_total + coalesce((v_res->>'cost')::bigint, 0);
          v_done := v_done + 1;
          v_went := true;
        elsif v_fix = 'supplies' and v_ref->>'code' = 'E_HOLD_FULL' then
          null;   -- the casks are full: not due, no line
        else
          v_lines := v_lines || jsonb_build_array(jsonb_build_object(
            'fleet_id', r.id, 'fleet', r.name, 'fix', v_fix, 'ok', false,
            'error_code', v_ref->>'code', 'error_message', v_ref->>'sentence', 'figures', v_ref->'figures',
            'fixes', cmd.fixes(v_ref->>'code', r.id)));
        end if;
      end loop;
      if v_went then   -- her fleet moved on: a screen holding the old version is told so (E_STALE), as after any order of hers
        update public.fleets set version = version + 1 where id = r.id;
      end if;
    end loop;

    v_out := jsonb_build_object('ok', true, 'dry', v_dry, 'fleets', v_n, 'lines', v_lines, 'total', v_total,
               'purse', jsonb_build_object('before', v_before, 'after', (select p.ducats from public.players p where p.id = v_player)));
    if v_dry or v_done = 0 then   -- a dry run, or nothing went through: nothing stands
      raise exception using errcode = 'ZT566', message = 'TAKEN_BACK_0566';
    end if;
  exception when sqlstate 'ZT566' then null;
  end;

  return v_out;
end
$body$
  $f$;

  execute format('revoke all on function %s from public, anon', c_risk);
  execute format('grant execute on function %s to authenticated', c_risk);
  execute format('revoke all on function %s from public, anon', c_door);
  execute format('grant execute on function %s to authenticated', c_door);
  execute format('comment on function %s is %L', c_risk,
    '0566: the danger of a trip she is about to send: public.hq_course_risk for the harbours named (16 at most). {danger, bounty, pirate}. Client read.');
  execute format('comment on function %s is %L', c_door,
    '0566: one press makes her ready: cmd.do_hire (the hands short), cmd.do_provision (FULL), cmd.do_repair (100 %), for one fleet or every fleet of hers in port; each fix answers on its own; p_dry runs and rolls back. {ok, dry, fleets, lines, total, purse}. Client door.');

  -- ── 3. THE HUNK ──
  create temp table hunks_0566 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0566 values
  ('public.client_rpc_entry_points()', 1,
$h$      ('world',       'trip_cost',             'uuid, jsonb'),$h$,
$h$      ('world',       'trip_cost',             'uuid, jsonb'),
      -- 0566: one press makes her ready (crew, supplies, repair; its dry run: p_dry), and the danger of a trip she is about to send
      ('cmd',         'make_ready',            'uuid, text[], boolean'),
      ('world',       'course_risk',           'text[]'),$h$);

  for x in select distinct h.fn from hunks_0566 h loop
    v_pre := (select p.def from pre_0566 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0566 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0566 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0566 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0566 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0566 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 4. THE PROBE (her own company where a new house founds; rolled back) ──
  begin
    v_p := public.new_house(c_uid, c_name, 'PRT');
    select f.id, f.port_id into v_f, v_here from public.fleets f where f.player_id = v_p;
    update public.players set ducats = 500000 where id = v_p;
    perform cmd.assume_identity(c_uid);
    -- a hull two hands short of what she needs to sail, her casks at a third, her hull at seven tenths
    select s.id into v_ship from public.ships s join public.ship_classes c on c.id = s.class_id
     where s.fleet_id = v_f and c.crew_required >= 3 order by s.is_flagship desc, s.id limit 1;
    update public.ships s set crew = c.crew_required - 2, water_t = s.water_t / 3, food_t = s.food_t / 3,
                              durability = (select b.durability from public.ship_base(s.id) b) * 0.7
      from public.ship_classes c where c.id = s.class_id and s.id = v_ship;
    if v_f is null or v_ship is null or (select f.status from public.fleets f where f.id = v_f) <> 'DOCKED'
       or public.fleet_crew_shortfall(v_f) <> 2 or not public.port_has_shipyard(v_here) then
      raise exception '0566 self-assert FAIL: the probe has no docked fleet short of two hands at a quay with a yard (fleet %, ship %, short %)',
        v_f, v_ship, public.fleet_crew_shortfall(v_f);
    end if;

    -- (a) THE DRY RUN: three lines with their prices, and nothing moved
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p),
                     (select string_agg(concat_ws(':', s.crew, s.water_t, s.food_t, s.durability), ',' order by s.id) from public.ships s where s.fleet_id = v_f),
                     (select concat_ws(':', f.version, f.status) from public.fleets f where f.id = v_f),
                     (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p),
                     (select count(*) from public.orders o where o.fleet_id = v_f),
                     (select pr.crew_pool from public.ports pr where pr.id = v_here))
      into v_s0;
    v_d := cmd.make_ready(v_f, null, true);
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p),
                     (select string_agg(concat_ws(':', s.crew, s.water_t, s.food_t, s.durability), ',' order by s.id) from public.ships s where s.fleet_id = v_f),
                     (select concat_ws(':', f.version, f.status) from public.fleets f where f.id = v_f),
                     (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p),
                     (select count(*) from public.orders o where o.fleet_id = v_f),
                     (select pr.crew_pool from public.ports pr where pr.id = v_here))
      into v_s1;
    v_c1 := (v_d #>> '{lines,0,cost}')::bigint;
    v_c2 := (v_d #>> '{lines,1,cost}')::bigint;
    v_c3 := (v_d #>> '{lines,2,cost}')::bigint;
    if (v_d->>'ok')::boolean is not true or (v_d->>'dry')::boolean is not true or (v_d->>'fleets')::int <> 1
       or jsonb_array_length(v_d->'lines') <> 3
       or v_d #>> '{lines,0,fix}' <> 'crew' or v_d #>> '{lines,1,fix}' <> 'supplies' or v_d #>> '{lines,2,fix}' <> 'repair'
       or exists (select 1 from jsonb_array_elements(v_d->'lines') l(e)
                   where (l.e->>'ok')::boolean is not true or (l.e->>'fleet_id')::uuid <> v_f or coalesce(l.e->>'fleet', '') = ''
                      or jsonb_typeof(l.e->'cost') <> 'number' or (l.e->>'cost')::bigint <= 0)
       or (v_d #>> '{lines,0,hired}')::int <> 2 or jsonb_typeof(v_d #> '{lines,1,endurance_days}') <> 'number'
       or jsonb_typeof(v_d #> '{lines,2,sim_hours}') <> 'number'
       or (v_d->>'total')::bigint <> v_c1 + v_c2 + v_c3
       or (v_d #>> '{purse,before}')::bigint <> 500000 or (v_d #>> '{purse,after}')::bigint <> 500000 - (v_d->>'total')::bigint then
      raise exception '0566 self-assert FAIL: the dry run did not answer the three lines with their prices: %', left(v_d::text, 900);
    end if;
    if v_s1 is distinct from v_s0 or v_s0 is null then
      raise exception '0566 self-assert FAIL: the dry run moved something: before % / after %', v_s0, v_s1;
    end if;

    -- (b) A PURSE THAT COVERS ONLY THE HANDS: they are signed on, the other two stay with their reason (its own sub-transaction)
    begin
      update public.players set ducats = v_c1 where id = v_p;
      v_r := cmd.make_ready(v_f, null, false);
      if (v_r->>'ok')::boolean is not true or jsonb_array_length(v_r->'lines') <> 3
         or (v_r #>> '{lines,0,ok}')::boolean is not true or (v_r #>> '{lines,0,cost}')::bigint <> v_c1
         or (v_r #>> '{lines,1,ok}')::boolean is not false or v_r #>> '{lines,1,error_code}' <> 'E_INSUFFICIENT_FUNDS'
         or (v_r #>> '{lines,2,ok}')::boolean is not false or v_r #>> '{lines,2,error_code}' <> 'E_INSUFFICIENT_FUNDS'
         or coalesce(v_r #>> '{lines,1,error_message}', '') = '' or jsonb_typeof(v_r #> '{lines,1,figures,need}') <> 'number'
         or jsonb_typeof(v_r #> '{lines,2,fixes}') <> 'array'
         or (v_r->>'total')::bigint <> v_c1 or (select p.ducats from public.players p where p.id = v_p) <> 0
         or public.fleet_crew_shortfall(v_f) <> 0 or (select f.status from public.fleets f where f.id = v_f) <> 'DOCKED'
         or (select count(*) from public.events e where e.player_id = v_p and e.kind in ('PROVISIONED', 'REPAIRING')) <> 0
         or (select count(*) from public.events e where e.player_id = v_p and e.kind = 'HIRED') <> 1 then
        raise exception '0566 self-assert FAIL: a purse that covers only the hands did not sign them on and keep the rest with its reason: %', left(v_r::text, 900);
      end if;
      raise exception using errcode = 'ZY566', message = 'SHORT_PURSE_BACK_0566';
    exception when sqlstate 'ZY566' then
      v_took := true;
    end;
    if not v_took or public.fleet_crew_shortfall(v_f) <> 2 or (select p.ducats from public.players p where p.id = v_p) <> 500000 then
      raise exception '0566 self-assert FAIL: the short purse''s probe did not run to its end or was not taken back';
    end if;

    -- (c) CREW AND SUPPLIES PRESSED: what the dry run said, to the coin; her version moved; she is still at the quay
    select f.version into v_ver from public.fleets f where f.id = v_f;
    v_r := cmd.make_ready(v_f, array['supplies', 'crew'], false);
    if (v_r->>'ok')::boolean is not true or (v_r->>'dry')::boolean is not false or jsonb_array_length(v_r->'lines') <> 2
       or v_r #>> '{lines,0,fix}' <> 'crew' or (v_r #>> '{lines,0,cost}')::bigint <> v_c1
       or v_r #>> '{lines,1,fix}' <> 'supplies' or (v_r #>> '{lines,1,cost}')::bigint <> v_c2
       or (v_r->>'total')::bigint <> v_c1 + v_c2
       or (select p.ducats from public.players p where p.id = v_p) <> 500000 - v_c1 - v_c2
       or (v_r #>> '{purse,after}')::bigint <> 500000 - v_c1 - v_c2
       or public.fleet_crew_shortfall(v_f) <> 0
       or (select count(*) from public.events e where e.player_id = v_p and e.kind = 'HIRED') <> 1
       or (select count(*) from public.events e where e.player_id = v_p and e.kind = 'PROVISIONED') <> 1
       or (select count(*) from public.events e where e.player_id = v_p and e.kind = 'REPAIRING') <> 0
       or (select f.version from public.fleets f where f.id = v_f) <= v_ver
       or (select f.status from public.fleets f where f.id = v_f) <> 'DOCKED' then
      raise exception '0566 self-assert FAIL: crew and supplies pressed did not do what the dry run said: % / dry %', left(v_r::text, 700), left(v_d::text, 500);
    end if;

    -- (d) PRESSED AGAIN: nothing is due, nothing moved (her version too); ['supplies'] alone asks only that
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p),
                     (select concat_ws(':', f.version, f.status) from public.fleets f where f.id = v_f),
                     (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p))
      into v_s0;
    v_r := cmd.make_ready(v_f, array['crew', 'supplies'], false);
    v_b := cmd.make_ready(v_f, array['supplies'], true);
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p),
                     (select concat_ws(':', f.version, f.status) from public.fleets f where f.id = v_f),
                     (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p))
      into v_s1;
    if (v_r->>'ok')::boolean is not true or jsonb_array_length(v_r->'lines') <> 0 or (v_r->>'total')::bigint <> 0 or (v_r->>'fleets')::int <> 1
       or (v_b->>'ok')::boolean is not true or jsonb_array_length(v_b->'lines') <> 0
       or v_s1 is distinct from v_s0 or v_s0 is null then
      raise exception '0566 self-assert FAIL: pressed again, something was still due or moved: % (before % / after %)', left(v_r::text, 500), v_s0, v_s1;
    end if;
    update public.ships set water_t = water_t / 2 where id = v_ship;
    v_b := cmd.make_ready(v_f, array['supplies'], true);
    if jsonb_array_length(v_b->'lines') <> 1 or v_b #>> '{lines,0,fix}' <> 'supplies' or (v_b #>> '{lines,0,ok}')::boolean is not true then
      raise exception '0566 self-assert FAIL: [supplies] alone did not ask only the casks (the hull is still damaged): %', left(v_b::text, 500);
    end if;
    update public.ships set water_t = water_t * 2 where id = v_ship;

    -- (e) ALL IN PORT (fleet null): her fleet is repaired at the dry run's price and lies REPAIRING; then she is no fleet in port
    v_r := cmd.make_ready(null, null, false);
    if (v_r->>'ok')::boolean is not true or (v_r->>'fleets')::int <> 1 or jsonb_array_length(v_r->'lines') <> 1
       or v_r #>> '{lines,0,fix}' <> 'repair' or (v_r #>> '{lines,0,ok}')::boolean is not true or (v_r #>> '{lines,0,cost}')::bigint <> v_c3
       or (v_r #>> '{lines,0,fleet_id}')::uuid <> v_f
       or (select p.ducats from public.players p where p.id = v_p) <> 500000 - v_c1 - v_c2 - v_c3
       or (select count(*) from public.events e where e.player_id = v_p and e.kind = 'REPAIRING') <> 1
       or (select f.status from public.fleets f where f.id = v_f) <> 'REPAIRING'
       or exists (select 1 from public.fleet_repair_due(v_f, 100) d where d.points > 0) then
      raise exception '0566 self-assert FAIL: all in port did not repair her at the dry run''s price: % / dry %', left(v_r::text, 700), v_d #> '{lines,2}';
    end if;
    v_r := cmd.make_ready(null, null, false);
    v_b := cmd.make_ready(v_f, null, true);
    if (v_r->>'ok')::boolean is not true or (v_r->>'fleets')::int <> 0 or jsonb_array_length(v_r->'lines') <> 0
       or (v_b->>'ok')::boolean is not false or v_b->>'error_code' <> 'E_NOT_DOCKED' or coalesce(v_b->>'error_message', '') = '' then
      raise exception '0566 self-assert FAIL: a fleet in the yard is still made ready: all % / named %', left(v_r::text, 300), left(v_b::text, 300);
    end if;

    -- (f) REFUSED WHOLE: a fleet not hers, a fix word it does not know, no fix
    v_r := cmd.make_ready(gen_random_uuid(), null, false);
    if (v_r->>'ok')::boolean is not false or v_r->>'error_code' <> 'E_NO_SUCH_FLEET' then
      raise exception '0566 self-assert FAIL: a fleet not hers was not refused: %', v_r;
    end if;
    v_r := cmd.make_ready(v_f, array['crew', 'cannon'], false);
    v_b := cmd.make_ready(v_f, array[]::text[], false);
    if (v_r->>'ok')::boolean is not false or v_r->>'error_code' <> 'E_PARSE' or (v_b->>'ok')::boolean is not false or v_b->>'error_code' <> 'E_PARSE' then
      raise exception '0566 self-assert FAIL: an unknown fix word or no fix was not refused: % / %', v_r, v_b;
    end if;

    -- (g) THE DANGER OF A TRIP: public.hq_course_risk's own answer; 17 harbours refused
    select array_agg(q.code order by q.code) into v_codes
      from (select p.code from public.ports p where p.kind = 'HARBOUR' order by p.code limit 2) q;
    v_r := world.course_risk(v_codes);
    if v_r is distinct from public.hq_course_risk(v_codes) or jsonb_typeof(v_r->'danger') <> 'number' or not (v_r ? 'bounty') or not (v_r ? 'pirate') then
      raise exception '0566 self-assert FAIL: world.course_risk is not public.hq_course_risk''s answer: % / %', v_r, public.hq_course_risk(v_codes);
    end if;
    begin
      perform world.course_risk((select array_agg('X' || g) from generate_series(1, 17) g));
      raise exception '0566 self-assert FAIL: 17 harbours were read';
    exception when others then
      if sqlerrm not like 'E_PARSE:%' then raise; end if;
    end;
    v_note := format('dry: crew 2 hands %s, supplies %s, repair %s = %s, nothing moved; a purse of %s signs the hands on and keeps the two with E_INSUFFICIENT_FUNDS; crew + supplies pressed to the coin; again: nothing due; all in port repairs her for %s, she lies REPAIRING, then no fleet in port (named: E_NOT_DOCKED); a stranger and a bad word refused; course_risk %s = hq_course_risk',
                     v_c1, v_c2, v_c3, v_d->>'total', v_c1, v_c3, v_r);

    raise exception using errcode = 'ZX566', message = 'PROBE_ROLLBACK_0566';
  exception when sqlstate 'ZX566' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = c_name) then
    raise exception '0566 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0566 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0566 self-assert FAIL: the grants, volatility, definer, search path or owner of the cut body moved';
  end if;
  if has_function_privilege('anon', c_door, 'execute') or not has_function_privilege('authenticated', c_door, 'execute')
     or has_function_privilege('anon', c_risk, 'execute') or not has_function_privilege('authenticated', c_risk, 'execute') then
    raise exception '0566 self-assert FAIL: the door or the read is not authenticated alone';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e
       where ((e.schema_name = 'cmd' and e.function_name = 'make_ready') or (e.schema_name = 'world' and e.function_name = 'course_risk'))
         and e.fn is not null) <> 2 then
    raise exception '0566 self-assert FAIL: the door and the read are not both among the client''s entry points';
  end if;
  if (select p.provolatile from pg_proc p where p.oid = c_risk::regprocedure) <> 's' then
    raise exception '0566 self-assert FAIL: world.course_risk is not stable';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0566 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0566 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0566 self-assert ok: ONE PRESS MAKES HER READY, AND A TRIP SAYS ITS DANGER. One hunk, once and reversing (public.client_rpc_entry_points); two functions new (cmd.make_ready, world.course_risk); no other function, grant or knob moved. Probe: %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0566;
  drop table pre_0566;
end $m$;
