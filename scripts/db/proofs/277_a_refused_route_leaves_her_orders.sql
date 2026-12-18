-- ═══════════════════════════════════════════════════════════════════════════════
-- PROOF 277 - A REFUSED ROUTE LEAVES HER ORDERS  (migration 0582; UX B3's open defect: the Map's Sail cleared, then queued)
--
--   A new house at her quay, as a player presses Sail on the Map: cmd.replace_lines, as her. The migration's own probe proves the door
--   under way (a refused plan, a refused turn, a good plan, a good turn). This proof is the quay: an order that stands REFUSED in her
--   queue (the halt), a new route whose first line is queued and then refused as it runs, a good route, and a send with no lines.
--   Its own company; rolled back by proof.mjs.
--
-- @pass RL_QUAY_REFUSED  a new route whose SAIL is queued and refused as it runs at once is a refusal of the door (not ok, the line's own
--                        code, line 1): her old order stands as it was, no order of the new route is kept, her version is as it was
-- @pass RL_QUAY_GOOD     a good route at the quay cancels the old order and she sails for the new harbour, in one call
-- @pass RL_NO_LINES      no lines: only the clear; the order that waited is cancelled and she keeps her course
-- @pass RL_DOOR          authenticated executes the door; anon and service_role do not; it is a declared client entry point and the
--                        writers law reads zero
-- ═══════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_uid constant uuid := '00000000-0582-4000-8000-0000000002a1';
  c_door constant text := 'cmd.replace_lines(uuid,jsonb,integer,jsonb)';
  v_p uuid; v_f uuid; v_here uuid; v_to uuid[]; v_code text[]; v_r jsonb; v_old uuid; v_ver int; v_n int;
begin
  if to_regprocedure(c_door) is null then
    raise exception 'PROOF 277: 0582 is not in this world';
  end if;
  v_p := public.new_house(c_uid, 'Casa Rumo 277', 'PRT');
  select f.id, f.port_id into v_f, v_here from public.fleets f where f.player_id = v_p;
  perform cmd.assume_identity(c_uid);
  select array_agg(q.port_id order by q.nm), array_agg(q.code order by q.nm) into v_to, v_code
    from (select r.port_id, p.code, r.nm from voyage.reach_from(v_here) r join public.ports p on p.id = r.port_id
           where r.port_id <> v_here and public.sea_course(v_here, r.port_id) is not null
           order by r.nm limit 2) q;
  if coalesce(cardinality(v_to), 0) < 2 or public.sea_course(v_to[1], v_to[2]) is null then
    raise exception 'PROOF 277 FAIL: the scene has no two harbours with drawn courses near her (%)', v_code;
  end if;

  -- THE SCENE: an order that stands refused in her queue. A SAIL with no course is queued, runs at once and is refused (the plan door
  -- answers ok: queued is not done); the fleet is halted on it until it is cleared.
  v_r := cmd.issue_lines(v_f, jsonb_build_array(jsonb_build_object('text', 'SAIL ' || v_code[1])), null);
  select o.id into v_old from public.orders o where o.fleet_id = v_f and o.status = 'failed';
  select f.version into v_ver from public.fleets f where f.id = v_f;
  select count(*) into v_n from public.orders o where o.fleet_id = v_f;
  if (v_r ->> 'ok')::boolean is not true or v_old is null or (select f.status from public.fleets f where f.id = v_f) <> 'DOCKED' then
    raise exception 'PROOF 277 FAIL: the scene did not stand (a refused order in her queue at the quay): %', v_r;
  end if;

  -- ── A NEW ROUTE REFUSED AS IT RUNS ──
  v_r := cmd.replace_lines(v_f, jsonb_build_array(jsonb_build_object('text', 'SAIL ' || v_code[2])), v_ver, null);
  if (v_r ->> 'ok')::boolean is not false or v_r ->> 'error_code' is null or (v_r ->> 'line')::int is distinct from 1
     or v_r ->> 'error_code' is distinct from (select o.error_code from public.orders o where o.id = v_old)
     or (select o.status from public.orders o where o.id = v_old) <> 'failed'
     or (v_r -> 'queue' -> 0 ->> 'id')::uuid is distinct from v_old or jsonb_array_length(v_r -> 'queue') <> 1
     or (select count(*) from public.orders o where o.fleet_id = v_f) <> v_n
     or (select f.version from public.fleets f where f.id = v_f) <> v_ver then
    raise exception 'PROOF 277 FAIL: a route refused as it ran did not leave her order, her queue and her version as they were: %', v_r;
  end if;
  raise notice 'PASS: RL_QUAY_REFUSED - SAIL % was queued and refused as it ran (%): the door answered not ok, line 1; her old order stands refused, % order rows as before, version % as before',
    v_code[2], v_r ->> 'error_code', v_n, v_ver;

  -- ── A GOOD ROUTE ──
  v_r := cmd.replace_lines(v_f, jsonb_build_array(jsonb_build_object('text', 'SAIL ' || v_code[2], 'path', public.sea_course(v_here, v_to[2]))), v_ver, null);
  if (v_r ->> 'ok')::boolean is not true or (select o.status from public.orders o where o.id = v_old) <> 'cancelled'
     or (select count(*) from public.voyages v where v.fleet_id = v_f and v.status = 'SAILING' and v.dest_port_id = v_to[2]) <> 1
     or (v_r ->> 'version')::int is distinct from (select f.version from public.fleets f where f.id = v_f) then
    raise exception 'PROOF 277 FAIL: a good route did not cancel the old order and send her: %', v_r;
  end if;
  raise notice 'PASS: RL_QUAY_GOOD - one call cancelled the refused order and she sails for %', v_code[2];

  -- ── NO LINES: ONLY THE CLEAR ──
  v_r := cmd.issue_lines(v_f, jsonb_build_array(jsonb_build_object('text', 'SAIL ' || v_code[1], 'path', public.sea_course(v_to[2], v_to[1]))), null);
  if (v_r ->> 'ok')::boolean is not true or (select count(*) from public.orders o where o.fleet_id = v_f and o.status = 'pending') <> 1 then
    raise exception 'PROOF 277 FAIL: an order did not wait behind her voyage: %', v_r;
  end if;
  v_r := cmd.replace_lines(v_f, '[]'::jsonb, null, null);
  if (v_r ->> 'ok')::boolean is not true or (v_r ->> 'cancelled')::int is distinct from 1
     or (select count(*) from public.orders o where o.fleet_id = v_f and o.status = 'pending') <> 0
     or (select count(*) from public.voyages v where v.fleet_id = v_f and v.status = 'SAILING' and v.dest_port_id = v_to[2]) <> 1 then
    raise exception 'PROOF 277 FAIL: a send with no lines did not only clear: %', v_r;
  end if;
  raise notice 'PASS: RL_NO_LINES - no lines: the order that waited is cancelled, she still sails for %', v_code[2];

  -- ── THE DOOR ──
  if not has_function_privilege('authenticated', c_door, 'execute') or has_function_privilege('anon', c_door, 'execute')
     or has_function_privilege('service_role', c_door, 'execute')
     or (select count(*) from public.client_rpc_entry_points() e where e.schema_name = 'cmd' and e.function_name = 'replace_lines' and e.fn is not null) <> 1
     or (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception 'PROOF 277 FAIL: the door is not authenticated-only, not a declared entry point, or the writers law is broken';
  end if;
  raise notice 'PASS: RL_DOOR - authenticated executes cmd.replace_lines, anon and service_role do not; a declared entry point; the writers law reads zero';
end $p$;
