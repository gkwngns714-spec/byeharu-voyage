-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 275 - THE ROUTE IS IN THE QUEST CHAIN  (migration 0574; owner rows 412 slice 5 and 413 R1b/R2: steps 5, 11 and 12)
--
--   world.quests() reads the three route steps from her orders. This proof founds a company at the real door, sends a plan of two
--   sailings through the real plan door (cmd.issue_lines, the one the My route card sends), and shows plan_route ticks for it, a lone
--   sailing ticks nothing, the same plan sent again ticks repeat_route (that second plan is written as the first one's lines again: a
--   real second lap needs the voyage to end), and a plan a week old ticks week_end. A stranger reads none of it.
--
-- @pass QR_ORDER   the chain is 13 steps in the plan's order (found, look_port, prices, buy, plan_route, sail, sell, new_city, cargo, trading2, repeat_route, week_end, fleet2)
-- @pass QR_PLAN    a plan of two sailings through cmd.issue_lines ticks plan_route and nothing of repeat_route or week_end; one sailing ticks none
-- @pass QR_REPEAT  the same plan again (the same lines at the same harbours) ticks repeat_route; a plan to other harbours does not
-- @pass QR_WEEK    the first route plan made before this week's Monday 00:00 Korean time ticks week_end (public.week_start)
-- @pass QR_OTHER   a stranger reads none of her route steps; a hidden chain reads none
-- ════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a    constant uuid := '00000000-0574-4000-8000-0000000002a1';
  c_b    constant uuid := '00000000-0574-4000-8000-0000000002b1';
  v_lis  uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_to   uuid;
  v_far  uuid;
  v_toc  text;
  v_farc text;
  v_a    uuid;
  v_fa   uuid;
  v_r    jsonb;
  v_q    jsonb;
  v_p    uuid;
  v_done text[];
begin
  if to_regprocedure('public.week_start(timestamp with time zone)') is null or (select count(*) from public.quest_chain()) <> 13 then
    raise exception 'PROOF 275: 0574 is not in this world';
  end if;
  -- two harbours with a stored course from Lisbon, and a stored course between them
  select r1.port_id, r2.port_id into v_to, v_far
    from voyage.reach_from(v_lis) r1 join public.ports p1 on p1.id = r1.port_id and p1.kind = 'HARBOUR'
    join lateral voyage.reach_from(r1.port_id) r2 on r2.port_id <> v_lis and r2.port_id <> r1.port_id
    join public.ports p2 on p2.id = r2.port_id and p2.kind = 'HARBOUR'
   where r1.nm between 150 and 1200 and r2.nm between 150 and 1200
     and public.sea_course(v_lis, r1.port_id) is not null and public.sea_course(r1.port_id, r2.port_id) is not null
   order by r1.nm, p1.code, p2.code limit 1;
  if v_to is null then
    raise exception 'PROOF 275 FAIL: the world has no two harbours chained by stored courses from Lisbon';
  end if;
  select p.code into v_toc from public.ports p where p.id = v_to;
  select p.code into v_farc from public.ports p where p.id = v_far;

  perform cmd.assume_identity(c_a);
  v_r := cmd.found_house('Casa Rota Proof', 'PRT');
  v_a := (v_r ->> 'player_id')::uuid;
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  update public.ships set water_t = 500, food_t = 500 where fleet_id = v_fa;

  -- ── ORDER ──
  v_q := world.quests();
  if (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_q->'steps') s)
       <> array['found', 'look_port', 'prices', 'buy', 'plan_route', 'sail', 'sell', 'new_city', 'cargo', 'trading2', 'repeat_route', 'week_end', 'fleet2'] then
    raise exception 'QR_ORDER: %', v_q;
  end if;
  raise notice 'PASS: QR_ORDER — 13 steps, plan_route 5th, repeat_route and week_end before the goal';

  -- ── PLAN: one sailing through the plan door ticks nothing; two ticks plan_route ──
  v_r := cmd.issue_lines(v_fa, jsonb_build_array(jsonb_build_object('text', 'SAIL ' || v_toc, 'path', public.sea_course(v_lis, v_to))), null);
  if (v_r->>'ok')::boolean is not true then raise exception 'QR_PLAN: one sailing refused: %', v_r; end if;
  select array_agg(s->>'id' order by (s->>'ord')::int) filter (where (s->>'done')::boolean) into v_done from jsonb_array_elements(world.quests()->'steps') s;
  if 'plan_route' = any (v_done) or 'repeat_route' = any (v_done) or 'week_end' = any (v_done) then
    raise exception 'QR_PLAN: one sailing ticked a route step: %', v_done;
  end if;
  -- the first sailing is the fleet's now; send the two-sailing plan on a docked fleet again
  delete from public.orders where fleet_id = v_fa;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
  v_r := cmd.issue_lines(v_fa, jsonb_build_array(jsonb_build_object('text', 'SAIL ' || v_toc, 'path', public.sea_course(v_lis, v_to)),
                                                 jsonb_build_object('text', 'SAIL ' || v_farc, 'path', public.sea_course(v_to, v_far))), null);
  if (v_r->>'ok')::boolean is not true then raise exception 'QR_PLAN: the two-sailing plan was refused: %', v_r; end if;
  select array_agg(s->>'id' order by (s->>'ord')::int) filter (where (s->>'done')::boolean) into v_done from jsonb_array_elements(world.quests()->'steps') s;
  if not ('plan_route' = any (v_done)) or 'repeat_route' = any (v_done) or 'week_end' = any (v_done) then
    raise exception 'QR_PLAN: a plan of two sailings: %', v_done;
  end if;
  raise notice 'PASS: QR_PLAN — one sailing ticks none; the plan of two sailings (% then %) ticks plan_route alone', v_toc, v_farc;

  -- ── REPEAT: another plan of the same lines; one to other harbours is no repeat ──
  v_p := gen_random_uuid();
  if exists (select 1 from jsonb_array_elements(world.quests()->'steps') s where s->>'id' = 'repeat_route' and (s->>'done')::boolean) then
    raise exception 'QR_REPEAT: ticked with one plan';
  end if;
  insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at)
  values (v_fa, v_a, 600, 'SAIL other', 'SAIL', jsonb_build_object('dest', v_lis), 'done', v_p, now()),
         (v_fa, v_a, 601, 'SAIL other', 'SAIL', jsonb_build_object('dest', v_to), 'done', v_p, now());
  if exists (select 1 from jsonb_array_elements(world.quests()->'steps') s where s->>'id' = 'repeat_route' and (s->>'done')::boolean) then
    raise exception 'QR_REPEAT: a plan to other harbours ticked repeat_route';
  end if;
  v_p := gen_random_uuid();
  insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at)
  select o.fleet_id, o.player_id, 700 + row_number() over (order by o.seq), o.raw_text, o.verb, o.args, 'done', v_p, now()
    from public.orders o
   where o.fleet_id = v_fa and o.verb = 'SAIL' and o.plan_id = (select o2.plan_id from public.orders o2 where o2.fleet_id = v_fa and o2.seq < 500 and o2.plan_id is not null order by o2.seq limit 1);
  if not exists (select 1 from jsonb_array_elements(world.quests()->'steps') s where s->>'id' = 'repeat_route' and (s->>'done')::boolean) then
    raise exception 'QR_REPEAT: the same plan sent again did not tick repeat_route';
  end if;
  raise notice 'PASS: QR_REPEAT — a plan to other harbours is no repeat; the same two sailings again ticks repeat_route';

  -- ── WEEK ──
  if exists (select 1 from jsonb_array_elements(world.quests()->'steps') s where s->>'id' = 'week_end' and (s->>'done')::boolean) then
    raise exception 'QR_WEEK: the week turned the moment she planned';
  end if;
  update public.orders set issued_at = now() - interval '8 days' where fleet_id = v_fa and plan_id is not null;
  if not exists (select 1 from jsonb_array_elements(world.quests()->'steps') s where s->>'id' = 'week_end' and (s->>'done')::boolean) then
    raise exception 'QR_WEEK: a plan from last week did not tick week_end';
  end if;
  raise notice 'PASS: QR_WEEK — planned now: no; planned 8 days ago (the week turned): week_end';

  -- ── OTHER ──
  perform cmd.hide_quests(true);
  if jsonb_array_length(world.quests()->'steps') <> 0 then raise exception 'QR_OTHER: hidden reads steps'; end if;
  perform cmd.hide_quests(false);
  perform cmd.assume_identity(c_b);
  v_r := cmd.found_house('Casa Outra Rota', 'PRT');
  v_q := world.quests();
  if exists (select 1 from jsonb_array_elements(v_q->'steps') s where (s->>'done')::boolean and s->>'id' in ('plan_route', 'repeat_route', 'week_end')) then
    raise exception 'QR_OTHER: a stranger reads her route steps: %', v_q;
  end if;
  raise notice 'PASS: QR_OTHER — hidden reads none; a stranger reads none of her route steps';
end
$p$;
