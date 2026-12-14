-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (the quest bar says it)
-- 0574 - THE ROUTE IS IN THE QUEST CHAIN  (three steps added to the guided first week; no switch, no knob, no table, no cron job, no column)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-14: "build the missing quest steps 5, 11 and 12 of the guided first week and get them live." They were held back
--   (0571) until R2 (0572 weekly prices, the My route card #984) was live; it is. docs/design/open-world-start-2026-12-08/PLAN.md §7,
--   owner rows 412 slice 5 and 413 R1b/R2.
-- WHAT THE THREE STEPS ARE (the plan's table; each ticks from what she wrote, nothing is kept a second time):
--   5   plan_route    "Plan this week's route"  the My route card: tap cities, Buy/Sell per stop.  DONE WHEN she has sent a plan of two
--                     sailings or more (cmd.issue_lines: the lines of one plan share orders.plan_id, 0186; one plan with two or more SAIL).
--   11  repeat_route  "Repeat the route"        Repeat on.  DONE WHEN one of her fleets has been sent the SAME plan twice (two plans of
--                     one fleet whose lines are the same verbs at the same harbours / goods in the same order, any quantity). Repeat's
--                     standing job (0481) sends the same plan again each lap, so a Repeat that has run its second lap is the fact; a plan
--                     she sends by hand twice is the same fact. Read from her orders, which persist (a fleet job row is deleted when she
--                     clears it, and its run counter is reset when she reads the away report: neither could hold the tick).
--   12  week_end      "Week's end"              the result card (last week's Planned against Earned).  DONE WHEN the first week turned
--                     on her plan: public.week_start(now()) is later than public.week_start() of her first route plan's time (Monday 00:00
--                     Korean time, 0572's one authority for the week; true lit or dark).
-- DECIDED BY DEFAULT (the owner may reverse): "a plan with 2+ stops" is two sailings in one plan (a route, not one hop: a plain Send is
--   one sailing and does not tick it); a step 11 repeat is read from the orders, not the job; step 12 ticks at the first Monday turn
--   after her first route plan, so a company that planned on a Sunday sees it the next day; the chain keeps the plan's order, so the goal
--   (a second fleet) comes after Week's end and the bar waits there for the turn (Skip passes it on this device). The words are the plan's.
-- WHAT:
--   public.quest_chain()  +3 rows: (5, plan_route, act), (11, repeat_route, act), (12, week_end, act). Now 13 steps.
--   world.quests()        +3 facts, one read of her orders (by her fleets' keys) for the three. Nothing else changes.
-- NOT CHANGED: any other function, knob, grant, table or column. cmd.hide_quests, players.quests_off_at: as they were.
-- LOAD: one more statement over her own orders by (fleet_id, seq) via her fleets (a few hundred rows for a human company; NPC orders
--   are not read). Asked by the client when the game opens, when one of her fleets acts and after a press; NEVER ON THE BEAT.
-- THE HUNKS (public.quest_chain 3, world.quests 3; each once in the live body, each reverses to its pre-image).
-- ROWS: none written at rest. budget: none (no table, no job, no cron, no index, no fillfactor or autovacuum setting). retention: none.
-- LOCKS: CREATE OR REPLACE x2 (lock_timeout 5 s). TIME: a second (the probe). BUDGET: statement_timeout 60 s; fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED: the client's step table names the three ids; an old server serves ten steps and
--   the client shows those, and a new server with an old client leaves the three out of the bar (the table is the client's own filter).
-- ROLLBACK (forward): a migration reversing the six hunks. Nothing else depends on them.
-- SELF-ASSERT: the hunks once and reversing; no other function or knob moved; the grants, volatility and owner of both bodies
--   unchanged. THE PROBE (rolled back): a new company reads 13 steps in order with only found done; one sailing alone ticks nothing; a
--   plan of two sailings ticks plan_route and not repeat_route nor week_end; the same plan again ticks repeat_route (a plan to other
--   harbours does not); that plan made last week ticks week_end; a stranger reads none of it; only the probe's own rows are counted.
-- VERSION: 0574 (0573 is the squares as one rule; this file leans on nothing of it).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.quest_chain()', 'world.quests()'];
  c_ids    constant text[] := array['found', 'look_port', 'prices', 'buy', 'plan_route', 'sail', 'sell', 'new_city', 'cargo', 'trading2', 'repeat_route', 'week_end', 'fleet2'];
  c_a      constant uuid := '00000000-0574-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0574-4000-8000-0000000000b1';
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
  v_note       text := '';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_else  uuid;
  v_third uuid;
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_r     jsonb;
  v_ms    numeric;
  v_t1    timestamptz;
  v_p1    uuid := gen_random_uuid();
  v_p2    uuid := gen_random_uuid();
  v_p3    uuid := gen_random_uuid();
  v_p4    uuid := gen_random_uuid();
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('world.quests()') is null or to_regprocedure('public.quest_chain()') is null
     or to_regprocedure('public.week_start(timestamp with time zone)') is null
     or to_regclass('public.orders') is null
     or not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'orders' and c.column_name = 'plan_id')
     or to_regprocedure('cmd.assume_identity(uuid)') is null
     or v_lis is null then
    raise exception '0574 refuses: the quest chain (0571), the week (0572), the orders'' plan_id or Lisbon is not in this world';
  end if;
  if (select count(*) from public.quest_chain()) <> 10 or exists (select 1 from public.quest_chain() q where q.id in ('plan_route', 'repeat_route', 'week_end')) then
    raise exception '0574 refuses: the chain is not the ten steps of 0571 (the three are already here, or another slice moved it)';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0574 (fn text primary key, def text) on commit drop;
  insert into pre_0574 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE HUNKS ──
  create temp table hunks_0574 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0574 values
  ('public.quest_chain()', 1,
$h$-- slice brings (5 Plan this week's route, 11 Repeat the route, 12 Week's end: slice R2) adds its row here and its fact in world.quests.$h$,
$h$-- slice brings adds its row here and its fact in world.quests (5 Plan this week's route, 11 Repeat the route and 12 Week's end came with 0574).$h$),
  ('public.quest_chain()', 2,
$h$    (4,  'buy',       'act'),$h$,
$h$    (4,  'buy',       'act'),
    (5,  'plan_route', 'act'),$h$),
  ('public.quest_chain()', 3,
$h$    (10, 'trading2',  'act'),$h$,
$h$    (10, 'trading2',  'act'),
    (11, 'repeat_route', 'act'),
    (12, 'week_end',  'act'),$h$),
  ('world.quests()', 1,
$h$  v_given int;$h$,
$h$  v_given int;
  v_plan  timestamptz;
  v_repeat boolean;$h$),
  ('world.quests()', 2,
$h$  v_done := jsonb_build_object(
    'found',    true,$h$,
$h$  -- 0574: HER ROUTE PLANS, read from her orders (they persist; the lines of one plan share plan_id, cmd.issue_lines). plan_route: a plan
  -- of two sailings or more. repeat_route: two plans of one fleet that are the same lines (verbs at the same harbours and goods, in order).
  -- week_end: public.week_start (0572) has turned since her first route plan. By her fleets' keys; NPC orders are never read.
  with pl as (
    select o.fleet_id, o.plan_id, min(o.issued_at) as first_at, count(*) filter (where o.verb = 'SAIL') as sails,
           string_agg(o.verb || ':' || coalesce(o.args->>'dest', o.args->>'good', ''), '>' order by o.seq) as lines
      from public.orders o
     where o.fleet_id in (select f.id from public.fleets f where f.player_id = v_me) and o.plan_id is not null
     group by o.fleet_id, o.plan_id)
  select (select min(p.first_at) from pl p where p.sails >= 2),
         exists (select 1 from pl a join pl b on b.fleet_id = a.fleet_id and b.plan_id <> a.plan_id and b.lines = a.lines where a.sails >= 1)
    into v_plan, v_repeat;
  v_done := jsonb_build_object(
    'found',    true,
    'plan_route',   v_plan is not null,
    'repeat_route', v_repeat,
    'week_end',     v_plan is not null and public.week_start(now()) > public.week_start(v_plan),$h$),
  ('world.quests()', 3,
$h$coalesce((select n.fact from c n where n.ord > c.ord and n.kind <> 'look' order by n.ord limit 1), false)$h$,
$h$coalesce((select bool_or(n.fact) from c n where n.ord > c.ord and n.kind <> 'look'), false)$h$);

  for x in select distinct h.fn from hunks_0574 h loop
    v_pre := (select p.def from pre_0574 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0574 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0574 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0574 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0574 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0574 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  comment on function public.quest_chain() is
    '0571, 0574: the guided first week in order (ord, id, kind: act | look | goal), 13 steps. The one list; a slice that adds a step adds its row here and its fact in world.quests. Server only.';
  comment on function world.quests() is
    '0571, 0574: the guided first week for the caller''s company: each step of public.quest_chain() with done, read from what she did (events, voyages, Trading mark, fleets, her route plans in orders). Hidden: no step. A read; writes and pays nothing. Client read: when the game opens, when a fleet of hers acts, after a press; never on the beat.';

  -- ── 3. THE PROBE (rolled back): a new company at Lisbon, walked through the three steps ──
  begin
    select p.id into v_else from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis order by p.code limit 1;
    select p.id into v_third from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis and p.id <> v_else order by p.code limit 1;
    if v_else is null or v_third is null then
      raise exception '0574 self-assert FAIL: there are not three harbours';
    end if;
    v_a := public.new_house(c_a, 'Casa Rota 0574', 'PRT');
    v_b := public.new_house(c_b, 'Casa Alheia 0574', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.created_at limit 1;
    perform cmd.assume_identity(c_a);

    -- (a) a new company: 13 steps in the plan's order, only found done
    v_t1 := clock_timestamp();
    v_r := world.quests();
    v_ms := round(extract(epoch from clock_timestamp() - v_t1) * 1000);
    if (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s) <> c_ids
       or (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s where (s->>'done')::boolean) <> array['found']
       or (select array_agg((s->>'ord')::int order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s) <> array[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 99] then
      raise exception '0574 self-assert FAIL: a new company does not read the 13 steps in order with only found done: %', v_r;
    end if;

    -- (b) one sailing alone is no route: nothing of the three ticks
    insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at)
    values (v_fa, v_a, 900, 'SAIL x', 'SAIL', jsonb_build_object('dest', v_else), 'done', v_p1, now());
    v_r := world.quests();
    if (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s where (s->>'done')::boolean) <> array['found'] then
      raise exception '0574 self-assert FAIL: one sailing ticks a route step: %', v_r;
    end if;

    -- (c) a plan of two sailings (with a buy and a sell between): plan_route; not yet repeat_route nor week_end
    insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at) values
      (v_fa, v_a, 901, 'BUY', 'BUY', jsonb_build_object('good', 'probe', 'qty', 5), 'done', v_p2, now()),
      (v_fa, v_a, 902, 'SAIL a', 'SAIL', jsonb_build_object('dest', v_else), 'done', v_p2, now()),
      (v_fa, v_a, 903, 'SAIL b', 'SAIL', jsonb_build_object('dest', v_third), 'done', v_p2, now());
    v_r := world.quests();
    if not (select (s->>'done')::boolean from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'plan_route')
       or (select (s->>'done')::boolean from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'repeat_route')
       or (select (s->>'done')::boolean from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'week_end') then
      raise exception '0574 self-assert FAIL: a plan of two sailings does not tick plan_route alone: %', v_r;
    end if;

    -- (d) a plan of other harbours is no repeat; the same lines again (another quantity) is
    insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at) values
      (v_fa, v_a, 904, 'SAIL c', 'SAIL', jsonb_build_object('dest', v_third), 'done', v_p3, now()),
      (v_fa, v_a, 905, 'SAIL d', 'SAIL', jsonb_build_object('dest', v_lis), 'done', v_p3, now());
    if (select (s->>'done')::boolean from jsonb_array_elements(world.quests()->'steps') s where s->>'id' = 'repeat_route') then
      raise exception '0574 self-assert FAIL: two different plans tick repeat_route';
    end if;
    insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at) values
      (v_fa, v_a, 906, 'BUY', 'BUY', jsonb_build_object('good', 'probe', 'qty', 9), 'done', v_p4, now()),
      (v_fa, v_a, 907, 'SAIL a', 'SAIL', jsonb_build_object('dest', v_else), 'done', v_p4, now()),
      (v_fa, v_a, 908, 'SAIL b', 'SAIL', jsonb_build_object('dest', v_third), 'done', v_p4, now());
    v_r := world.quests();
    if not (select (s->>'done')::boolean from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'repeat_route')
       or (select (s->>'done')::boolean from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'week_end') then
      raise exception '0574 self-assert FAIL: the same plan sent twice does not tick repeat_route (or ticks the week): %', v_r;
    end if;

    -- (e) the week turned on her first route plan: week_end
    update public.orders o set issued_at = now() - interval '8 days' where o.fleet_id = v_fa and o.plan_id in (v_p2, v_p3, v_p4);
    v_r := world.quests();
    if not (select (s->>'done')::boolean from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'week_end') then
      raise exception '0574 self-assert FAIL: a route plan made a week ago does not tick week_end: %', v_r;
    end if;

    -- (e2) a look step is done once ANY later act step is: a sale with no buy of her own ticks both look steps, not buy
    perform public.emit_event(v_a, 'SOLD', '{"probe": "0574"}'::jsonb);
    v_r := world.quests();
    if not (select bool_and((s->>'done')::boolean) from jsonb_array_elements(v_r->'steps') s where s->>'id' in ('look_port', 'prices'))
       or (select (s->>'done')::boolean from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'buy') then
      raise exception '0574 self-assert FAIL: a sale does not tick the look steps (or ticks buy): %', v_r;
    end if;

    -- (f) hidden reads no step; a stranger reads none of hers
    perform cmd.hide_quests(true);
    if jsonb_array_length(world.quests()->'steps') <> 0 then
      raise exception '0574 self-assert FAIL: a hidden chain reads steps';
    end if;
    perform cmd.assume_identity(c_b);
    v_r := world.quests();
    if exists (select 1 from jsonb_array_elements(v_r->'steps') s where (s->>'done')::boolean and s->>'id' <> 'found') then
      raise exception '0574 self-assert FAIL: a stranger reads this company''s route steps: %', v_r;
    end if;
    v_note := format('a new company reads 13 steps in order with found done; one sailing ticks nothing; a plan of two sailings ticks plan_route; other harbours are no repeat, the same lines again tick repeat_route; the plan made 8 days ago ticks week_end; hidden none; a stranger none; the first read took %s ms', v_ms);
    raise exception using errcode = 'ZX574', message = 'PROBE_ROLLBACK_0574';
  exception when sqlstate 'ZX574' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Rota 0574', 'Casa Alheia 0574')) then
    raise exception '0574 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 4. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_fn_before then
    raise exception '0574 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0574 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if (select count(*) from public.quest_chain()) <> 13 then
    raise exception '0574 self-assert FAIL: the chain is not 13 steps';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0574 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0574 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0574 self-assert ok: THE ROUTE IS IN THE QUEST CHAIN. Six hunks once and reversing (public.quest_chain 3, world.quests 3); no other function, grant or knob moved. Probe: %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0574;
  drop table pre_0574;
end $m$;
