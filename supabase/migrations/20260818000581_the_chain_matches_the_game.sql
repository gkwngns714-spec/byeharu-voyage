-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (the quest line says it)
-- 0581 - THE CHAIN MATCHES THE GAME  (the guided first week in its new order; no switch, no knob, no table, no cron job, no column)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-15: "do a thorough check on UX ... remove all unnecessary part, make every step simple", then "do all plan".
--   docs/design/ux-review-2026-12-15/PLAN.md §4 "One guide: the quest line", slice B2.
-- WHY: the chain's fourth step was "Buy your first cargo" while a new company already stands with her first cargo aboard (0569), so the
--   line and the screen gave two instructions; steps pointed at parts that are going (the port's plates, the bill's Prices, the goal card).
-- THE CHAIN NOW (9 steps, was 13; the ids kept are the ids 0571 and 0574 gave them, each with the fact it had, so nothing she did is lost):
--   1 found  2 sail  3 prices  4 buy  5 plan_route  6 cargo  7 repeat_route  8 week_end  99 fleet2 (goal)
--   sail goes before prices and buy: her first cargo is aboard. Gone: look_port, sell, new_city, trading2.
-- THE FACTS ARE THE SERVER'S, NOT A BUTTON'S: sail = a fleet of hers at sea or a voyage ended; plan_route = one plan of two sailings or
--   more; repeat_route = the same plan sent twice. Any press that sends her ticks them, today's and the Send tray's after it.
-- THE ONE FREE ANSWER: while she has not sailed, the sail step carries `city`, the harbour code her first cargo was bought to sell at
--   (players.first_cargo.sell_at, written once at her founding, 0569). No cargo bought for her: no city.
-- WHO IS PART-WAY (nothing is stored, so nothing is moved: the read answers the new chain from the same facts). The first step not done:
--   before, at look_port / prices / buy, never sailed          -> sail (her cargo is aboard), then prices, buy
--   before, at buy, sailed (her first cargo sold, none bought) -> prices, then buy
--   before, at plan_route or sail, bought but never sailed     -> sail, then plan_route
--   before, at plan_route, sailed                              -> plan_route
--   before, at sell, new_city, cargo                           -> cargo (or the first of buy, plan_route she has not done)
--   before, at trading2                                        -> repeat_route
--   before, at repeat_route, week_end, fleet2                  -> the same step
--   A step she has done stays done: no id kept changed its fact.
-- WHAT:
--   public.quest_chain()  its rows (one hunk) and its comment (one hunk).
--   world.quests()        the facts sell, new_city and trading2 leave (one hunk); `city` on the sail step (one hunk).
-- NOT CHANGED: any other function, knob, grant, table or column. cmd.hide_quests, players.quests_off_at: as they were.
-- LOAD: less than before (three facts fewer; nothing new is read: her players row is already read). NEVER ON THE BEAT.
-- ROWS: none written at rest. budget: none (no table, no job, no cron, no index, no fillfactor or autovacuum setting). retention: none.
-- LOCKS: CREATE OR REPLACE x2 (lock_timeout 5 s). TIME: a second (the probe). BUDGET: statement_timeout 60 s; fails above 45 s.
-- THE OLD CLIENT meanwhile knows every id served here and shows them in this order; `city` is a key it does not read.
-- ROLLBACK (forward): a migration reversing the four hunks. Nothing else depends on them.
-- SELF-ASSERT: the hunks once and reversing; no other function or knob moved; the grants, volatility and owner of both bodies
--   unchanged. THE PROBE (rolled back): one company walked through every place of the old chain, the step she stands at read at each.
-- VERSION: 0581 (0580 is the HQ board gone; this file leans on nothing of it).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.quest_chain()', 'world.quests()'];
  c_ids    constant text[] := array['found', 'sail', 'prices', 'buy', 'plan_route', 'cargo', 'repeat_route', 'week_end', 'fleet2'];
  c_a      constant uuid := '00000000-0581-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0581-4000-8000-0000000000b1';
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
  v_f2    uuid;
  v_code  text;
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
    raise exception '0581 refuses: the quest chain (0571), the week (0572), the orders'' plan_id or Lisbon is not in this world';
  end if;
  if (select array_agg(q.id order by q.ord) from public.quest_chain() q)
     <> array['found', 'look_port', 'prices', 'buy', 'plan_route', 'sail', 'sell', 'new_city', 'cargo', 'trading2', 'repeat_route', 'week_end', 'fleet2'] then
    raise exception '0581 refuses: the chain is not the thirteen steps of 0574 (another slice moved it)';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0581 (fn text primary key, def text) on commit drop;
  insert into pre_0581 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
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
  create temp table hunks_0581 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0581 values
  ('public.quest_chain()', 1,
$h$ord is the plan's number (docs/design/open-world-start-2026-12-08/PLAN.md §7); a step a later
-- slice brings adds its row here and its fact in world.quests (5 Plan this week's route, 11 Repeat the route and 12 Week's end came with 0574).$h$,
$h$ord is the step's place (0581,
-- docs/design/ux-review-2026-12-15/PLAN.md §4); a step a later slice brings adds its row here and its fact in world.quests.$h$),
  ('public.quest_chain()', 2,
$h$    (2,  'look_port', 'look'),
    (3,  'prices',    'look'),
    (4,  'buy',       'act'),
    (5,  'plan_route', 'act'),
    (6,  'sail',      'act'),
    (7,  'sell',      'act'),
    (8,  'new_city',  'act'),
    (9,  'cargo',     'act'),
    (10, 'trading2',  'act'),
    (11, 'repeat_route', 'act'),
    (12, 'week_end',  'act'),$h$,
$h$    (2,  'sail',      'act'),
    (3,  'prices',    'look'),
    (4,  'buy',       'act'),
    (5,  'plan_route', 'act'),
    (6,  'cargo',     'act'),
    (7,  'repeat_route', 'act'),
    (8,  'week_end',  'act'),$h$),
  ('world.quests()', 1,
$h$    'sell',     exists (select 1 from public.events e where e.player_id = v_me and e.kind = 'SOLD'),
    'new_city', exists (select 1 from public.fleets f join public.voyages v on v.fleet_id = f.id and v.status <> 'SAILING'
                         where f.player_id = v_me and v.status = 'ARRIVED' and v.dest_port_id is distinct from v.origin_port_id),
    'cargo',    exists (select 1 from public.events e where e.player_id = v_me and e.kind in ('STORED', 'TAKEN', 'CARGO_MOVED')),
    'trading2', coalesce((select m.level from public.house_level_marks m where m.player_id = v_me and m.track = 'trading'), 1) >= 2,
$h$,
$h$    'cargo',    exists (select 1 from public.events e where e.player_id = v_me and e.kind in ('STORED', 'TAKEN', 'CARGO_MOVED')),
$h$),
  ('world.quests()', 2,
$h$jsonb_build_object('id', d.id, 'ord', d.ord, 'kind', d.kind, 'done', d.done) order by d.ord)$h$,
$h$jsonb_build_object('id', d.id, 'ord', d.ord, 'kind', d.kind, 'done', d.done)
           -- 0581: the one free answer: the city her first cargo sells at (her founding's record, 0569), until she has sailed
           || case when d.id = 'sail' and not d.done and pl.first_cargo->>'sell_at' is not null
                   then jsonb_build_object('city', pl.first_cargo->>'sell_at') else '{}'::jsonb end order by d.ord)$h$);

  for x in select distinct h.fn from hunks_0581 h loop
    v_pre := (select p.def from pre_0581 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0581 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0581 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0581 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0581 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0581 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  comment on function public.quest_chain() is
    '0571, 0574, 0581: the guided first week in order (ord, id, kind: act | look | goal), 9 steps. The one list; a slice that adds a step adds its row here and its fact in world.quests. Server only.';
  comment on function world.quests() is
    '0571, 0574, 0581: the guided first week for the caller''s company: each step of public.quest_chain() with done, read from what she did (events, voyages, fleets, her route plans in orders); the sail step carries city, where her first cargo sells, until she has sailed. Hidden: no step. A read; writes and pays nothing. Client read: when the game opens, when a fleet of hers acts, after a press; never on the beat.';

  -- ── 3. THE PROBE (rolled back): a new company at Lisbon, walked through every place of the old chain ──
  begin
    select p.id, p.code into v_else, v_code from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis order by p.code limit 1;
    select p.id into v_third from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis and p.id <> v_else order by p.code limit 1;
    if v_else is null or v_third is null then
      raise exception '0581 self-assert FAIL: there are not three harbours';
    end if;
    v_a := public.new_house(c_a, 'Casa Ordem 0581', 'PRT');
    v_b := public.new_house(c_b, 'Casa Alheia 0581', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.created_at limit 1;
    -- what a lit founding leaves (0569): the record, and the one buy that is not hers
    update public.players p set first_cargo = jsonb_build_object('good', 'probe', 'sell_at', v_code, 'at', now()) where p.id = v_a;
    update public.players p set first_cargo = null where p.id = v_b;
    perform public.emit_event(v_a, 'BOUGHT', '{"probe": "0581"}'::jsonb);
    perform cmd.assume_identity(c_a);

    -- (a) a new company: 9 steps in order, only found done; she stands at sail, and that step alone names the city
    v_t1 := clock_timestamp();
    v_r := world.quests();
    v_ms := round(extract(epoch from clock_timestamp() - v_t1) * 1000);
    if (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s) <> c_ids
       or (select array_agg((s->>'ord')::int order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s) <> array[1, 2, 3, 4, 5, 6, 7, 8, 99]
       or (select array_agg(s->>'id') from jsonb_array_elements(v_r->'steps') s where (s->>'done')::boolean) <> array['found']
       or (select array_agg(s->>'id' || ':' || (s->>'city')) from jsonb_array_elements(v_r->'steps') s where s ? 'city') is distinct from array['sail:' || v_code] then
      raise exception '0581 self-assert FAIL: a new company does not read the 9 steps in order, found done, sail naming %: %', v_code, v_r;
    end if;

    -- (b) she stood past buy in the old chain and never sailed: buy and prices stay done, she stands at sail
    begin
      perform public.emit_event(v_a, 'BOUGHT', '{"probe": "0581"}'::jsonb);
      v_r := world.quests();
      if (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s where (s->>'done')::boolean) <> array['found', 'prices', 'buy'] then
        raise exception '0581 self-assert FAIL: bought, never sailed: %', v_r;
      end if;
      raise exception using errcode = 'ZX582', message = 'BACK';
    exception when sqlstate 'ZX582' then null;
    end;

    -- (c) she stood at buy having sailed and sold her first cargo: sail done (no city now), she stands at prices, then buy
    insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
    values (v_fa, v_a, '[]'::jsonb, 100, '{}'::jsonb, now() - interval '2 hours', now() - interval '1 hour', 'ARRIVED', v_lis, v_else);
    perform public.emit_event(v_a, 'SOLD', '{"probe": "0581"}'::jsonb);
    v_r := world.quests();
    if (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s where (s->>'done')::boolean) <> array['found', 'sail']
       or exists (select 1 from jsonb_array_elements(v_r->'steps') s where s ? 'city') then
      raise exception '0581 self-assert FAIL: sailed and sold: %', v_r;
    end if;

    -- (d) she stood at plan_route: the same step
    perform public.emit_event(v_a, 'BOUGHT', '{"probe": "0581"}'::jsonb);
    v_r := world.quests();
    if (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s where (s->>'done')::boolean) <> array['found', 'sail', 'prices', 'buy'] then
      raise exception '0581 self-assert FAIL: sailed and bought: %', v_r;
    end if;

    -- (e) one sailing sent alone is no route; a plan of two is: she stood at sell, new_city or cargo, she stands at cargo
    insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at)
    values (v_fa, v_a, 900, 'SAIL x', 'SAIL', jsonb_build_object('dest', v_third), 'done', gen_random_uuid(), now());
    if (select (s->>'done')::boolean from jsonb_array_elements(world.quests()->'steps') s where s->>'id' = 'plan_route') then
      raise exception '0581 self-assert FAIL: one sailing ticks plan_route';
    end if;
    insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at) values
      (v_fa, v_a, 901, 'SAIL a', 'SAIL', jsonb_build_object('dest', v_else), 'done', v_p1, now()),
      (v_fa, v_a, 902, 'SAIL b', 'SAIL', jsonb_build_object('dest', v_third), 'done', v_p1, now());
    v_r := world.quests();
    if (select s->>'id' from jsonb_array_elements(v_r->'steps') s where not (s->>'done')::boolean order by (s->>'ord')::int limit 1) <> 'cargo' then
      raise exception '0581 self-assert FAIL: a route planned, she does not stand at cargo: %', v_r;
    end if;

    -- (f) she stood at trading2 (goods stored, Trading 1): repeat_route
    perform public.emit_event(v_a, 'CARGO_MOVED', '{"probe": "0581"}'::jsonb);
    v_r := world.quests();
    if (select s->>'id' from jsonb_array_elements(v_r->'steps') s where not (s->>'done')::boolean order by (s->>'ord')::int limit 1) <> 'repeat_route' then
      raise exception '0581 self-assert FAIL: goods stored, she does not stand at repeat_route: %', v_r;
    end if;

    -- (g) repeat_route, week_end and fleet2: each the same step as before, and the chain ends
    insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at) values
      (v_fa, v_a, 903, 'SAIL a', 'SAIL', jsonb_build_object('dest', v_else), 'done', v_p2, now()),
      (v_fa, v_a, 904, 'SAIL b', 'SAIL', jsonb_build_object('dest', v_third), 'done', v_p2, now());
    v_r := world.quests();
    if (select s->>'id' from jsonb_array_elements(v_r->'steps') s where not (s->>'done')::boolean order by (s->>'ord')::int limit 1) <> 'week_end' then
      raise exception '0581 self-assert FAIL: the same plan twice, she does not stand at week_end: %', v_r;
    end if;
    update public.orders o set issued_at = now() - interval '8 days' where o.fleet_id = v_fa and o.plan_id in (v_p1, v_p2);
    v_r := world.quests();
    if (select array_agg(s->>'id') from jsonb_array_elements(v_r->'steps') s where not (s->>'done')::boolean) <> array['fleet2'] then
      raise exception '0581 self-assert FAIL: the week turned, fleet2 is not the one step left: %', v_r;
    end if;
    v_f2 := public.form_fleet(v_a, 'Ordem Dois', v_lis);
    insert into public.ships (fleet_id, player_id, name, class_id, durability, is_flagship)
    select v_f2, v_a, 'Ordem Dois', s.class_id, s.durability, true from public.ships s where s.fleet_id = v_fa order by s.is_flagship desc limit 1;
    v_r := world.quests();
    if exists (select 1 from jsonb_array_elements(v_r->'steps') s where not (s->>'done')::boolean) then
      raise exception '0581 self-assert FAIL: every fact written, a step is still not done: %', v_r;
    end if;

    -- (h) hidden reads no step; a stranger with no first cargo reads none of hers and no city
    perform cmd.hide_quests(true);
    if jsonb_array_length(world.quests()->'steps') <> 0 then
      raise exception '0581 self-assert FAIL: a hidden chain reads steps';
    end if;
    perform cmd.assume_identity(c_b);
    v_r := world.quests();
    if exists (select 1 from jsonb_array_elements(v_r->'steps') s where ((s->>'done')::boolean and s->>'id' <> 'found') or s ? 'city') then
      raise exception '0581 self-assert FAIL: a stranger reads this company''s steps or her city: %', v_r;
    end if;
    v_note := format('a new company reads 9 steps in order, found done, sail naming %s; each place of the old chain stands where the header says; hidden none; a stranger none; the first read took %s ms', v_code, v_ms);
    raise exception using errcode = 'ZX581', message = 'PROBE_ROLLBACK_0581';
  exception when sqlstate 'ZX581' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Ordem 0581', 'Casa Alheia 0581')) then
    raise exception '0581 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 4. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_fn_before then
    raise exception '0581 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0581 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if (select count(*) from public.quest_chain()) <> 9 then
    raise exception '0581 self-assert FAIL: the chain is not 9 steps';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0581 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0581 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0581 self-assert ok: THE CHAIN MATCHES THE GAME. Four hunks once and reversing (public.quest_chain 2, world.quests 2); no other function, grant or knob moved. Probe: %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0581;
  drop table pre_0581;
end $m$;
