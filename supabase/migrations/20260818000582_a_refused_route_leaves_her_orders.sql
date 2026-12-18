-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none
-- 0582 - A REFUSED ROUTE LEAVES HER ORDERS  (one door; no table, no switch, no knob, no cron job)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE DEFECT (UX B3, found 2026-12-15, to fix before the launch of 22 Dec): the Map's Sail cleared her waiting orders (cmd.clear, or
--   cmd.divert under way) in one call and queued the new route (cmd.issue_lines) in a second. A route the server refused in the second
--   call left her with neither: the old orders were gone and the new ones never came. No door replaced a queue in one step.
-- WHAT:
--   cmd.replace_lines(p_fleet, p_lines, p_expected_version, p_turn)  THE DOOR, authenticated only. It asks whose fleet she is and the
--     version she was read at, then, inside ONE sub-transaction: cmd.clear (her pending and failed orders), or with p_turn cmd.divert
--     ({dest: a port id} or {point: {lat, lon}}, the proposed course in path); then cmd.issue_lines with the lines. A refusal of any of
--     the three, or a line of the new plan that ran at once and was refused (a SAIL the sea refuses), raises inside the block: the clear,
--     the turn and the lines are all taken back, and the refusal is answered as it was said, with the queue that stands. No lines: only
--     the clear or the turn. NO RULE OF ITS OWN: every judgement is the three doors', called, not copied.
--   public.client_rpc_entry_points()  names the door (one hunk), so the writers law (public.client_executable_writers) still reads zero.
-- NOT CHANGED: cmd.clear, cmd.divert, cmd.issue_lines, any other function, knob, table or grant. The client stops calling the pair.
-- LOAD: a press of a person; the same statements her two calls ran, in one call. NEVER ON THE BEAT.
-- budget: no table, no index, no cron job, no autovacuum or fillfactor setting; no reader added to any tick.
-- LOCKS: CREATE FUNCTION, CREATE OR REPLACE x1 by a hunk; lock_timeout 5 s. TIME: a second (the probe). BUDGET: statement_timeout 60 s;
--   fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED (a client that asks a world without the door is answered E_NO_SUCH_RPC).
-- ROLLBACK (forward): a migration reversing the hunk and dropping the door, and the client back to its two calls.
-- SELF-ASSERT: the hunk once and reversing; no other function moved; the door a volatile definer, executable by authenticated and by
--   neither anon nor service_role; a declared entry point; client_executable_writers() empty; no knob moved. THE PROBE (rolled back), a
--   new house under way with one order waiting: a refused plan, and a refused plan with a turn, leave her waiting order, her voyage and
--   her version as they were; a stale version is refused; a good plan cancels the waiting order and queues the new line; a good turn
--   turns her and queues the line behind it; a stranger is refused. Only the probe's own rows are read.
-- VERSION: 0582 (0581 is the chain matching the game; this file leans on nothing of it).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.client_rpc_entry_points()'];
  c_new    constant text[] := array['cmd.replace_lines(uuid,jsonb,integer,jsonb)'];
  c_door   constant text := 'cmd.replace_lines(uuid,jsonb,integer,jsonb)';
  c_a      constant uuid := '00000000-0582-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0582-4000-8000-0000000000b1';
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
  v_p          uuid;
  v_f          uuid;
  v_here       uuid;
  v_to         uuid[];
  v_code       text[];
  v_voy        uuid;
  v_ver        int;
  v_wait       uuid;
  v_r          jsonb;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('public.client_rpc_entry_points()') is null or to_regprocedure('public.client_executable_writers()') is null
     or to_regprocedure('cmd.clear(uuid,boolean)') is null or to_regprocedure('cmd.divert(uuid,uuid,jsonb,jsonb)') is null
     or to_regprocedure('cmd.issue_lines(uuid,jsonb,integer)') is null or to_regprocedure('cmd.queue(uuid)') is null
     or to_regprocedure('cmd.fixes(text,uuid)') is null or to_regprocedure('cmd.assume_identity(uuid)') is null
     or to_regprocedure('public.current_player_id()') is null or to_regprocedure('public.sea_course(uuid,uuid)') is null then
    raise exception '0582 refuses: the registry, the writers law, one of the three doors or the founding is not in this world';
  end if;
  if to_regprocedure(c_door) is not null then
    raise exception '0582 refuses: its door is already here';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0582 (fn text primary key, def text) on commit drop;
  insert into pre_0582 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE DOOR ──
  execute $f$
create function cmd.replace_lines(p_fleet uuid, p_lines jsonb, p_expected_version integer default null, p_turn jsonb default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0582: HER NEW ROUTE IN PLACE OF WHAT SHE WAS DOING, OR NOTHING (the Map's Sail). One act: her waiting orders are cancelled by cmd.clear
-- (in port, at anchor, or under way and keeping her course) or she is turned by cmd.divert (`p_turn`: {dest: a port's id} or
-- {point: {lat, lon}}, with the proposed course in `path`), and the lines are queued by cmd.issue_lines. No rule of its own: the three
-- doors judge as they always do. A refusal of any of them, or a line of the new plan refused as it ran at once, takes the WHOLE act back
-- (one sub-transaction): her old orders stand, she keeps her course, her version is as it was, and the refusal is answered as it was said.
-- No lines: only the clear or the turn.
declare
  v_player uuid := public.current_player_id();
  f        public.fleets%rowtype;
  v_lines  boolean := p_lines is not null and jsonb_typeof(p_lines) = 'array' and jsonb_array_length(p_lines) > 0;
  v_turn   jsonb;
  v_res    jsonb;
  v_ref    jsonb;
begin
  select * into f from public.fleets where id = p_fleet;
  if f.id is null or v_player is null or f.player_id <> v_player then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_SUCH_FLEET',
                              'error_message', 'That fleet is not yours.', 'fixes', '[]'::jsonb);
  end if;
  -- the version she was read at is asked HERE: the clear and the turn below move it before cmd.issue_lines could ask
  if p_expected_version is not null and p_expected_version <> f.version then
    return jsonb_build_object('ok', false, 'error_code', 'E_STALE',
      'error_message', format('This fleet has moved on since you looked (you have version %s, it is at %s).',
                              p_expected_version, f.version),
      'fixes', cmd.fixes('E_STALE', p_fleet), 'queue', cmd.queue(p_fleet));
  end if;

  begin
    if p_turn is not null and jsonb_typeof(p_turn) = 'object' then
      v_turn := cmd.divert(p_fleet, nullif(p_turn->>'dest', '')::uuid,
                           nullif(p_turn->'point', 'null'::jsonb), nullif(p_turn->'path', 'null'::jsonb));
      v_res := v_turn;
    else
      v_res := cmd.clear(p_fleet);
    end if;
    if coalesce((v_res->>'ok')::boolean, false) and v_lines then
      v_res := cmd.issue_lines(p_fleet, p_lines, null);
    end if;
    if not coalesce((v_res->>'ok')::boolean, false) then
      v_ref := v_res;
      raise exception using errcode = 'ZQ582', message = 'the new route was refused';
    end if;
    if v_lines then
      -- QUEUED IS NOT GONE: a line of the new plan that ran at once and was refused (a SAIL the sea refuses) is a refusal of the route
      select jsonb_build_object('error_code', o.error_code, 'error_message', o.error_message, 'figures', o.error_figures, 'line', q.n,
                                'fixes', cmd.fixes(o.error_code, p_fleet))
        into v_ref
        from jsonb_array_elements(v_res->'orders') with ordinality q(o, n)
        join public.orders o on o.id = (q.o->>'id')::uuid
       where o.status = 'failed'
       order by q.n limit 1;
      if v_ref is not null then
        raise exception using errcode = 'ZQ582', message = 'the new route was refused';
      end if;
    end if;
  exception when sqlstate 'ZQ582' then
    -- taken back whole; the queue answered is the one that stands
    return v_ref || jsonb_build_object('ok', false, 'queue', cmd.queue(p_fleet));
  end;

  return v_res || jsonb_build_object('ok', true, 'queue', cmd.queue(p_fleet),
                                     'version', (select version from public.fleets where id = p_fleet))
               || case when v_turn is null then '{}'::jsonb else jsonb_build_object('turn', v_turn - 'queue') end;
end
$body$
  $f$;

  execute format('revoke all on function %s from public, anon, authenticated, service_role', c_door::regprocedure);
  execute format('grant execute on function %s to authenticated', c_door::regprocedure);
  comment on function cmd.replace_lines(uuid, jsonb, integer, jsonb) is
    '0582: her new route in place of what she was doing, or nothing (the Map''s Sail). cmd.clear, or cmd.divert with p_turn ({dest} or {point}, path), then cmd.issue_lines, in one sub-transaction: a refusal, or a line refused as it ran at once, takes all of it back and is answered as said. No rule of its own.';

  -- ── 3. THE HUNK ──
  create temp table hunks_0582 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0582 values
  ('public.client_rpc_entry_points()', 1,
$h$      ('cmd',         'issue_lines',           'uuid, jsonb, int'),$h$,
$h$      ('cmd',         'issue_lines',           'uuid, jsonb, int'),
      -- 0582: her new route in place of what she was doing, or nothing (the Map's Sail)
      ('cmd',         'replace_lines',         'uuid, jsonb, int, jsonb'),$h$);

  for x in select distinct h.fn from hunks_0582 h loop
    v_pre := (select p.def from pre_0582 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0582 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0582 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0582 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0582 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0582 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 4. THE PROBE (rolled back): a new house under way with one order waiting ──
  begin
    v_p := public.new_house(c_a, 'Casa Rumo 0582', 'PRT');
    select f.id, f.port_id into v_f, v_here from public.fleets f where f.player_id = v_p;
    perform cmd.assume_identity(c_a);
    -- her three nearest harbours that a course is drawn to: [1] where she sails, [2] the order that waits, [3] the new route
    select array_agg(q.port_id order by q.nm), array_agg(q.code order by q.nm) into v_to, v_code
      from (select r.port_id, p.code, r.nm from voyage.reach_from(v_here) r join public.ports p on p.id = r.port_id
             where r.port_id <> v_here and public.sea_course(v_here, r.port_id) is not null
             order by r.nm limit 3) q;
    if coalesce(cardinality(v_to), 0) < 3 or public.sea_course(v_to[1], v_to[2]) is null or public.sea_course(v_to[1], v_to[3]) is null
       or public.sea_course(v_to[3], v_to[2]) is null then
      raise exception '0582 self-assert FAIL: the probe has no three harbours with drawn courses near her (%)', v_code;
    end if;
    v_r := cmd.issue_lines(v_f, jsonb_build_array(
             jsonb_build_object('text', 'SAIL ' || v_code[1], 'path', public.sea_course(v_here, v_to[1])),
             jsonb_build_object('text', 'SAIL ' || v_code[2], 'path', public.sea_course(v_to[1], v_to[2]))), null);
    select v.id into v_voy from public.voyages v where v.fleet_id = v_f and v.status = 'SAILING';
    select o.id into v_wait from public.orders o where o.fleet_id = v_f and o.status = 'pending';
    select f.version into v_ver from public.fleets f where f.id = v_f;
    if (v_r ->> 'ok')::boolean is not true or v_voy is null or v_wait is null
       or (select count(*) from public.orders o where o.fleet_id = v_f and o.status in ('pending', 'failed')) <> 1 then
      raise exception '0582 self-assert FAIL: the probe''s scene did not stand (under way with one order waiting): %', v_r - 'queue';
    end if;

    -- a refused plan: nothing of hers moves
    v_r := cmd.replace_lines(v_f, jsonb_build_array(jsonb_build_object('text', 'SAIL NOWHERE0582')), v_ver, null);
    if (v_r ->> 'ok')::boolean is not false or v_r ->> 'error_code' is null or (v_r ->> 'line')::int is distinct from 1
       or (v_r -> 'queue' -> 0 ->> 'id')::uuid is distinct from v_wait
       or (select o.status from public.orders o where o.id = v_wait) <> 'pending'
       or (select f.version from public.fleets f where f.id = v_f) <> v_ver
       or (select count(*) from public.voyages v where v.id = v_voy and v.status = 'SAILING' and v.dest_port_id = v_to[1]) <> 1 then
      raise exception '0582 self-assert FAIL: a refused plan did not leave her order, her voyage and her version as they were: %', v_r;
    end if;
    -- a refused plan with a turn: the turn is taken back with it
    v_r := cmd.replace_lines(v_f, jsonb_build_array(jsonb_build_object('text', 'SAIL NOWHERE0582')), v_ver,
             jsonb_build_object('dest', v_to[3], 'path', public.sea_course(v_here, v_to[3])));
    if (v_r ->> 'ok')::boolean is not false or v_r ->> 'error_code' is null
       or (select o.status from public.orders o where o.id = v_wait) <> 'pending'
       or (select f.version from public.fleets f where f.id = v_f) <> v_ver
       or (select f.status from public.fleets f where f.id = v_f) <> 'SAILING'
       or (select count(*) from public.voyages v where v.fleet_id = v_f and v.status = 'SAILING') <> 1
       or (select count(*) from public.voyages v where v.id = v_voy and v.status = 'SAILING' and v.dest_port_id = v_to[1]) <> 1 then
      raise exception '0582 self-assert FAIL: a refused plan with a turn did not leave her order, her voyage and her version as they were: %', v_r;
    end if;
    -- a stale version, and a stranger
    v_r := cmd.replace_lines(v_f, jsonb_build_array(jsonb_build_object('text', 'SAIL ' || v_code[3], 'path', public.sea_course(v_to[1], v_to[3]))), v_ver - 1, null);
    if v_r ->> 'error_code' is distinct from 'E_STALE' or (select o.status from public.orders o where o.id = v_wait) <> 'pending' then
      raise exception '0582 self-assert FAIL: a stale version is not refused, or it moved her orders: %', v_r;
    end if;
    perform public.new_house(c_b, 'Casa Alheia 0582', 'PRT');
    perform cmd.assume_identity(c_b);
    v_r := cmd.replace_lines(v_f, '[]'::jsonb, null, null);
    if v_r ->> 'error_code' is distinct from 'E_NO_SUCH_FLEET' or (select o.status from public.orders o where o.id = v_wait) <> 'pending' then
      raise exception '0582 self-assert FAIL: a stranger is not refused, or she moved the orders: %', v_r;
    end if;
    perform cmd.assume_identity(c_a);

    -- a good plan: the waiting order is cancelled, the new line waits, she keeps her course
    v_r := cmd.replace_lines(v_f, jsonb_build_array(jsonb_build_object('text', 'SAIL ' || v_code[3], 'path', public.sea_course(v_to[1], v_to[3]))), v_ver, null);
    if (v_r ->> 'ok')::boolean is not true
       or (select o.status from public.orders o where o.id = v_wait) <> 'cancelled'
       or (select string_agg(o.raw_text, '|' order by o.seq) from public.orders o where o.fleet_id = v_f and o.status = 'pending') is distinct from 'SAIL ' || v_code[3]
       or (v_r ->> 'version')::int is distinct from (select f.version from public.fleets f where f.id = v_f) or (v_r ->> 'version')::int = v_ver
       or (select count(*) from public.voyages v where v.id = v_voy and v.status = 'SAILING' and v.dest_port_id = v_to[1]) <> 1 then
      raise exception '0582 self-assert FAIL: a good plan did not replace her waiting order and keep her course: %', v_r;
    end if;
    -- a good turn: she makes for the new harbour, and the line waits behind the turn
    v_r := cmd.replace_lines(v_f, jsonb_build_array(jsonb_build_object('text', 'SAIL ' || v_code[2], 'path', public.sea_course(v_to[3], v_to[2]))),
             (v_r ->> 'version')::int, jsonb_build_object('dest', v_to[3], 'path', public.sea_course(v_here, v_to[3])));
    if (v_r ->> 'ok')::boolean is not true or v_r -> 'turn' ->> 'dest' is distinct from v_code[3]
       or (select string_agg(o.raw_text, '|' order by o.seq) from public.orders o where o.fleet_id = v_f and o.status = 'pending') is distinct from 'SAIL ' || v_code[2]
       or (select count(*) from public.voyages v where v.fleet_id = v_f and v.status = 'SAILING' and v.dest_port_id = v_to[3]) <> 1
       or (select count(*) from public.voyages v where v.id = v_voy and v.status = 'SAILING') <> 0 then
      raise exception '0582 self-assert FAIL: a good turn did not turn her and queue the line behind it: %', v_r;
    end if;
    raise exception using errcode = 'ZX582', message = 'PROBE_ROLLBACK_0582';
  exception when sqlstate 'ZX582' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Rumo 0582', 'Casa Alheia 0582')) then
    raise exception '0582 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the law, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0582 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0582 self-assert FAIL: the grants, volatility, definer, search path or owner of the cut body moved';
  end if;
  if not has_function_privilege('authenticated', c_door, 'execute') or has_function_privilege('anon', c_door, 'execute')
     or has_function_privilege('service_role', c_door, 'execute') then
    raise exception '0582 self-assert FAIL: the door is not executable by authenticated alone';
  end if;
  if (select p.provolatile from pg_proc p where p.oid = c_door::regprocedure) <> 'v' or not (select p.prosecdef from pg_proc p where p.oid = c_door::regprocedure)
     or (select p.proconfig::text from pg_proc p where p.oid = c_door::regprocedure)
        is distinct from (select p.proconfig::text from pg_proc p where p.oid = 'cmd.issue_lines(uuid,jsonb,integer)'::regprocedure) then
    raise exception '0582 self-assert FAIL: the door is not a volatile definer with the plan door''s search path';
  end if;
  if (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception '0582 self-assert FAIL: a client role can execute a writer that is not a declared entry point';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e where e.schema_name = 'cmd' and e.function_name = 'replace_lines' and e.fn is not null) <> 1 then
    raise exception '0582 self-assert FAIL: the door is not a client entry point';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0582 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0582 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0582 self-assert ok: A REFUSED ROUTE LEAVES HER ORDERS. One hunk once and reversing (client_rpc_entry_points); one door new (cmd.replace_lines); a refused plan and a refused turn left her order, voyage and version; no other function, grant or knob moved. % ms.',
    round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0582;
  drop table pre_0582;
end $m$;
