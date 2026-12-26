-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (the quest line says it)
-- 0595 - THE SECOND FLEET COMES RIGHT AFTER HER FIRST ROUTE  (one function re-cut, two hunks; no switch, no knob, no table, no cron job, no column, no write)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-27: "make this game a game". A play-tester with one ship sat through 9 minutes with nothing to press. A second
--   fleet is sold for 25,000 (0556, starter_fleet_price) and she is founded with 40,000, but the quest line offered it only as step 8
--   of 9, behind Store goods and Repeat. With one ship at sea there was nothing the line could ask of her.
-- WHAT THIS DOES: "Second fleet" moves from place 8 to place 6, right after "Plan two stops". Store goods and Repeat follow it, at 7
--   and 8. Week's end stays last (0587).
-- WHAT SAYS THE OPPOSITE, NAMED: public.quest_chain() (0571, re-cut by 0574, 0581, 0587) lists (6, cargo) (7, repeat_route) (8, fleet2).
--   This file supersedes that order; 0587's body is re-cut by two hunks. world.quests() is NOT touched: it reads the chain's order.
-- THE CHAIN NOW (9 steps, the same nine ids, each with the fact it had):
--   1 found  2 sail  3 prices  4 buy  5 plan_route  6 fleet2 (goal)  7 cargo  8 repeat_route  9 week_end
-- NOTHING IS STORED, SO NOTHING IS MOVED. A company's progress is not kept anywhere: world.quests() answers each step's done from what
--   she did (her events, voyages, fleets, orders). No fact changes here, so every step that read done reads done, and every step that
--   read not done reads not done. Only the ORDER of three rows changes. Who stands where (the first step not done):
--   at sail, prices, buy or plan_route                                   -> the same step, the same place
--   at Store goods (her route planned), one fleet                        -> Second fleet, place 6 (was Store goods, place 6)
--   at Store goods, a second fleet already                               -> Store goods, place 7 (was place 6)
--   at Repeat (goods stored), one fleet                                  -> Second fleet (was Repeat, place 7); Store goods stays done
--   at Repeat, a second fleet already                                    -> Repeat, place 8 (was place 7)
--   at Second fleet (Repeat done)                                        -> Second fleet, as before: her 7 steps done stay 7 done
--   at Week's end, or the chain over                                     -> as before
--   The line's number is the steps she has done and one (src/domain/quests currentQuest), so it is the same number before and after
--   for every company: a step shown later in the list takes no done step from her.
-- THE LOOK STEP (prices) is done once the next step that is not a look is done: that step is buy, before and after. Not moved.
-- A COMPANY THAT CANNOT BUY YET (under 25,000 coins, or no build yard at her HQ city) reads "Second fleet" until she can, as she did at
--   place 8. Store goods and Repeat are still done by doing them, whatever the line shows; the line then steps past them.
-- REWARDS: the quest chain pays nothing and writes nothing (world.quests is STABLE: a read). No coin, no item and no ledger row hangs
--   on a step, before or after, so none can be skipped or paid twice.
-- THE CLIENT: shows the ids in the served order, so the old client shows the new order at once. Either may go live first.
-- NOT CHANGED: world.quests(), any other function, knob, grant, table or column. No row is written at rest.
-- LOAD: none (the same read, the same rows). NEVER ON THE BEAT.
-- ROWS: none. budget: none (no table, no job, no cron, no index, no fillfactor or autovacuum setting). retention: none.
-- LOCKS: CREATE OR REPLACE x1 (lock_timeout 5 s). TIME: a second (the probe). BUDGET: statement_timeout 60 s; fails above 45 s.
-- ROLLBACK (forward): a migration reversing the two hunks. Nothing else depends on them.
-- SELF-ASSERT: the hunks once and reversing; no other function or knob moved; the grants, volatility and owner of the body unchanged.
--   THE PROBE (rolled back, run TWICE on the same walk: once on the body as it was, once on the new body): one company walked through
--   every place of the chain, with a second fleet bought early at three of them. At each place the steps read done are the same under
--   both bodies, and she stands where the table above says. Only the probe's own rows are read.
-- VERSION: 0595 (0593 is the head on main; 0594 is another builder's; this file leans on nothing of either).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.quest_chain()'];
  c_was    constant text[] := array['found', 'sail', 'prices', 'buy', 'plan_route', 'cargo', 'repeat_route', 'fleet2', 'week_end'];
  c_ids    constant text[] := array['found', 'sail', 'prices', 'buy', 'plan_route', 'fleet2', 'cargo', 'repeat_route', 'week_end'];
  -- the walk: each place of the chain, in the order she comes to it; an f2@ place is a side road (a second fleet bought at the place
  -- before it, read, then taken back)
  c_walk   constant text[] := array['new', 'sailed', 'bought', 'planned', 'f2@planned', 'stored', 'f2@stored', 'repeated', 'f2@repeated', 'turned', 'second'];
  -- where she stands at each place: the first step not done, as it WAS and as it IS ('' = the chain is over)
  c_stood  constant text[] := array['sail', 'prices', 'plan_route', 'cargo',  'cargo', 'repeat_route', 'repeat_route', 'fleet2', 'week_end', 'fleet2', ''];
  c_stands constant text[] := array['sail', 'prices', 'plan_route', 'fleet2', 'cargo', 'fleet2',       'repeat_route', 'fleet2', 'week_end', 'fleet2', ''];
  -- how many steps read done at each place (the same under both bodies)
  c_done   constant int[]  := array[1, 2, 4, 5, 6, 6, 7, 7, 8, 8, 9];
  c_a      constant uuid := '00000000-0595-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0595-4000-8000-0000000000b1';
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
  v_lived      int := 0;
  v_pass       int;
  v_i          int;
  v_at         text;
  v_seen       jsonb := '{}'::jsonb;
  v_w          jsonb;
  v_i_done     text[];
  v_w_done     text[];
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_else  uuid;
  v_third uuid;
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_f2    uuid;
  v_r     jsonb;
  v_p1    uuid := gen_random_uuid();
  v_p2    uuid := gen_random_uuid();
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('world.quests()') is null or to_regprocedure('public.quest_chain()') is null
     or to_regprocedure('public.week_start(timestamp with time zone)') is null
     or to_regclass('public.orders') is null
     or to_regprocedure('cmd.assume_identity(uuid)') is null
     or v_lis is null then
    raise exception '0595 refuses: the quest chain (0571), the week (0572), the orders or Lisbon is not in this world';
  end if;
  if (select array_agg(q.id order by q.ord) from public.quest_chain() q) <> c_was then
    raise exception '0595 refuses: the chain is not the nine steps of 0587 in their order (another slice moved it)';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0595 (fn text primary key, def text) on commit drop;
  insert into pre_0595 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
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
  create temp table hunks_0595 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0595 values
  ('public.quest_chain()', 1,
$h$turns, so nothing waits behind it. ord is the step's place (0581,$h$,
$h$turns, so nothing waits behind it. The goal stands right after her first route (0595): it is what she can do while her
-- only ship sails. ord is the step's place (0581,$h$),
  ('public.quest_chain()', 2,
$h$    (6,  'cargo',     'act'),
    (7,  'repeat_route', 'act'),
    (8,  'fleet2',    'goal'),$h$,
$h$    (6,  'fleet2',    'goal'),
    (7,  'cargo',     'act'),
    (8,  'repeat_route', 'act'),$h$);

  for x in select distinct h.fn from hunks_0595 h loop
    v_pre := (select p.def from pre_0595 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0595 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0595 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0595 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0595 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0595 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  comment on function public.quest_chain() is
    '0571, 0574, 0581, 0587, 0595: the guided first week in order (ord, id, kind: act | look | goal), 9 steps, Second fleet right after her first route, Week''s end last. The one list; a slice that adds a step adds its row here and its fact in world.quests. Server only.';

  -- ── 3. THE PROBE (rolled back), TWICE ON THE SAME WALK: pass 1 on the body as it was, pass 2 on the new body ──
  select p.id into v_else from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis order by p.code limit 1;
  select p.id into v_third from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis and p.id <> v_else order by p.code limit 1;
  if v_else is null or v_third is null then
    raise exception '0595 self-assert FAIL: there are not three harbours';
  end if;
  for v_pass in 1..2 loop
    begin
      if v_pass = 1 then
        execute (select p.def from pre_0595 p where p.fn = 'public.quest_chain()');
      end if;
      if (select array_agg(q.id order by q.ord) from public.quest_chain() q) <> (case v_pass when 1 then c_was else c_ids end) then
        raise exception '0595 self-assert FAIL: pass % does not read the chain it is meant to', v_pass;
      end if;
      v_a := public.new_house(c_a, 'Casa Frota 0595', 'PRT');
      v_b := public.new_house(c_b, 'Casa Alheia 0595', 'PRT');
      select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.created_at limit 1;
      -- what a lit founding leaves (0569): the record, and the one buy that is not hers
      update public.players p set first_cargo = jsonb_build_object('good', 'probe', 'sell_at', 'LIS', 'at', now()) where p.id = v_a;
      perform public.emit_event(v_a, 'BOUGHT', '{"probe": "0595"}'::jsonb);
      perform cmd.assume_identity(c_a);

      for v_i in 1..cardinality(c_walk) loop
        v_at := c_walk[v_i];
        if v_at like 'f2@%' then
          -- the side road: a second fleet at the place before, read, then back
          begin
            v_f2 := public.form_fleet(v_a, 'Frota Dois', v_lis);
            insert into public.ships (fleet_id, player_id, name, class_id, durability, is_flagship)
            select v_f2, v_a, 'Frota Dois', s.class_id, s.durability, true from public.ships s where s.fleet_id = v_fa order by s.is_flagship desc limit 1;
            v_seen := v_seen || jsonb_build_object(v_pass || ':' || v_at, world.quests()->'steps');
            raise exception using errcode = 'ZX596', message = 'BACK';
          exception when sqlstate 'ZX596' then null;
          end;
          continue;
        end if;
        case v_at
          when 'new' then null;
          when 'sailed' then
            insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
            values (v_fa, v_a, '[]'::jsonb, 100, '{}'::jsonb, now() - interval '2 hours', now() - interval '1 hour', 'ARRIVED', v_lis, v_else);
          when 'bought' then
            perform public.emit_event(v_a, 'BOUGHT', '{"probe": "0595"}'::jsonb);
          when 'planned' then
            insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at) values
              (v_fa, v_a, 901, 'SAIL a', 'SAIL', jsonb_build_object('dest', v_else), 'done', v_p1, now()),
              (v_fa, v_a, 902, 'SAIL b', 'SAIL', jsonb_build_object('dest', v_third), 'done', v_p1, now());
          when 'stored' then
            perform public.emit_event(v_a, 'CARGO_MOVED', '{"probe": "0595"}'::jsonb);
          when 'repeated' then
            insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at) values
              (v_fa, v_a, 903, 'SAIL a', 'SAIL', jsonb_build_object('dest', v_else), 'done', v_p2, now()),
              (v_fa, v_a, 904, 'SAIL b', 'SAIL', jsonb_build_object('dest', v_third), 'done', v_p2, now());
          when 'turned' then
            update public.orders o set issued_at = now() - interval '8 days' where o.fleet_id = v_fa and o.plan_id in (v_p1, v_p2);
          when 'second' then
            v_f2 := public.form_fleet(v_a, 'Frota Dois', v_lis);
            insert into public.ships (fleet_id, player_id, name, class_id, durability, is_flagship)
            select v_f2, v_a, 'Frota Dois', s.class_id, s.durability, true from public.ships s where s.fleet_id = v_fa order by s.is_flagship desc limit 1;
        end case;
        v_seen := v_seen || jsonb_build_object(v_pass || ':' || v_at, world.quests()->'steps');
      end loop;

      -- a stranger reads none of hers, under either body
      perform cmd.assume_identity(c_b);
      v_r := world.quests();
      if jsonb_array_length(v_r->'steps') <> 9
         or exists (select 1 from jsonb_array_elements(v_r->'steps') s where (s->>'done')::boolean and s->>'id' not in ('found')) then
        raise exception '0595 self-assert FAIL: pass %: a stranger reads this company''s steps: %', v_pass, v_r;
      end if;
      raise exception using errcode = 'ZX595', message = 'PROBE_ROLLBACK_0595';
    exception when sqlstate 'ZX595' then
      v_lived := v_lived + 1;
    end;
  end loop;
  if v_lived <> 2 or exists (select 1 from public.players p where p.company_name in ('Casa Frota 0595', 'Casa Alheia 0595')) then
    raise exception '0595 self-assert FAIL: the probe did not run both passes to their end, or left something behind';
  end if;

  -- the two passes, place by place: the same steps done; she stands where the header says; the served ids and places
  for v_i in 1..cardinality(c_walk) loop
    v_at := c_walk[v_i];
    v_w := v_seen->('1:' || v_at);
    v_r := v_seen->('2:' || v_at);
    if v_w is null or v_r is null then
      raise exception '0595 self-assert FAIL: the walk did not read the place % in both passes', v_at;
    end if;
    select array_agg(s->>'id' order by s->>'id') filter (where (s->>'done')::boolean) into v_w_done from jsonb_array_elements(v_w) s;
    select array_agg(s->>'id' order by s->>'id') filter (where (s->>'done')::boolean) into v_i_done from jsonb_array_elements(v_r) s;
    if v_w_done is distinct from v_i_done or coalesce(cardinality(v_i_done), 0) <> c_done[v_i] then
      raise exception '0595 self-assert FAIL: at % the steps done are not the same (was %, is %; % expected)', v_at, v_w_done, v_i_done, c_done[v_i];
    end if;
    if coalesce((select s->>'id' from jsonb_array_elements(v_w) s where not (s->>'done')::boolean order by (s->>'ord')::int limit 1), '') <> c_stood[v_i]
       or coalesce((select s->>'id' from jsonb_array_elements(v_r) s where not (s->>'done')::boolean order by (s->>'ord')::int limit 1), '') <> c_stands[v_i] then
      raise exception '0595 self-assert FAIL: at % she does not stand at % (was %): was %, is %', v_at, c_stands[v_i], c_stood[v_i], v_w, v_r;
    end if;
    if (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_r) s) <> c_ids
       or (select array_agg((s->>'ord')::int order by (s->>'ord')::int) from jsonb_array_elements(v_r) s) <> array[1, 2, 3, 4, 5, 6, 7, 8, 9] then
      raise exception '0595 self-assert FAIL: at % the new chain is not the nine steps in order, 1 to 9: %', v_at, v_r;
    end if;
  end loop;

  -- ── 4. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select array_agg(q.id order by q.ord) from public.quest_chain() q) <> c_ids
     or (select array_agg(q.kind order by q.ord) from public.quest_chain() q) <> array['act', 'act', 'look', 'act', 'act', 'goal', 'act', 'act', 'act'] then
    raise exception '0595 self-assert FAIL: after the probe the chain is not the new nine steps';
  end if;
  if replace(pg_get_functiondef('public.quest_chain()'::regprocedure), E'\r', '') = (select p.def from pre_0595 p where p.fn = 'public.quest_chain()') then
    raise exception '0595 self-assert FAIL: the probe left the old body standing';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_fn_before then
    raise exception '0595 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0595 self-assert FAIL: the grants, volatility, definer, search path or owner of the cut body moved';
  end if;
  if (select p.provolatile from pg_proc p where p.oid = 'world.quests()'::regprocedure) <> 's' then
    raise exception '0595 self-assert FAIL: world.quests is not a read (STABLE): a step could write or pay';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0595 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0595 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0595 self-assert ok: THE SECOND FLEET COMES RIGHT AFTER HER FIRST ROUTE. Two hunks once and reversing (public.quest_chain); no other function, grant or knob moved; world.quests is a read. Probe: one company walked through % places under the old body and the new: the same steps done at each; with one fleet and her route planned she stands at Second fleet (was Store goods or Repeat), with two fleets where she stood; a stranger none. % ms.',
    cardinality(c_walk), round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0595;
  drop table pre_0595;
end $m$;
