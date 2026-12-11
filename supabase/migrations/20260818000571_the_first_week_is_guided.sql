-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (the quest bar says it)
-- 0571 - THE FIRST WEEK IS GUIDED  (one read, one door, one column; no switch, no knob, no table, no cron job)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-08 (row 412, slice 5; docs/design/open-world-start-2026-12-08/PLAN.md §7): "퀘스트 식으로 모든거 demo? 약간 알려주는
--   느낌으로" - a quest chain that shows every part of the game, one quest at a time, pointing at the real button and ticking itself when
--   she really does it. 2026-12-11 (row 413, the remaster, slice R1; docs/design/remaster-2026-12-11/PLAN.md) approved with its defaults:
--   row 311 ("no quests yet") is lifted for this chain only, and a quest pays NO COIN (the closed economy makes no money from nothing).
-- WHAT WAS THERE (head 0570): nothing. Each fact the chain needs is already written somewhere: her BOUGHT / SOLD / STORED / TAKEN /
--   CARGO_MOVED events, her voyages, her Trading mark (public.house_level_marks), her fleets and ships, players.first_cargo (0569).
-- WHAT:
--   public.quest_chain()  THE CHAIN AS DATA (IMMUTABLE, server only): (ord, id, kind) in order. kind: 'act' (done by a fact she wrote),
--     'look' (a screen to look at: nothing is written when she looks, so it is done once the next act step is done; the client may let
--     her pass it on the screen itself), 'goal' (the chain's end goal). The one list: a slice that adds a step (R2's "Plan this week's
--     route" and "Week's end", and "Repeat the route", which R2's My route carries) adds its row here and its fact in world.quests.
--     TODAY: found 1, look_port 2, prices 3, buy 4, sail 6, sell 7, new_city 8, cargo 9, trading2 10, fleet2 (goal).
--   world.quests()  (a READ, STABLE, no argument, no player id; the caller's own company). {company, hidden, at, steps: [{id, ord, kind,
--     done}]}. Signed out or a merchant: {company: false, steps: []}. Hidden by her: {company: true, hidden: true, steps: []} (no fact is
--     read). Each step's fact, ONE AUTHORITY EACH, nothing kept a second time:
--       found     her company exists (always done for a company)
--       buy       a BOUGHT event of hers beyond her first cargo's (players.first_cargo.good: the game's one buy at her founding is not hers;
--                 two of her BOUGHT events are looked at, no more)
--       sail      a fleet of hers at sea, or a voyage of hers ended
--       sell      a SOLD event of hers
--       new_city  a voyage of hers ARRIVED at a harbour other than the one it left
--       cargo     a STORED, TAKEN or CARGO_MOVED event of hers
--       trading2  her Trading mark (public.house_level_marks, settled at her arrival and by cmd.level_up) at 2 or more
--       fleet2    two fleets of hers with a ship each
--     It writes nothing, settles nothing and pays nothing.
--   cmd.hide_quests(p_hidden boolean)  THE ONE FLAG: she hides the chain (Menu) or brings it back. {ok, hidden}; E_NO_HOUSE.
--   public.players.quests_off_at timestamptz (null = shown): when she hid it.
-- DECIDED BY DEFAULT (the owner may reverse): no Trading experience is paid either (a read pays nothing; a pay would need a guard row
--   a step, which is the progress table the plan forbids). The reward is the next thing opened: the next quest.
-- NOT CHANGED: any other function, knob, grant or table.
-- LOAD: one statement over her own rows by key (events_player_created, fleets by player, voyages_fleet_ended_0249, house_level_marks
--   pkey, ships by fleet). Asked by the client when the game opens, when one of her fleets acts and after a press of hers; NEVER ON
--   THE BEAT.
-- THE HUNK (1: public.client_rpc_entry_points, beside 0567's needs_me row; once in the live body, reverses).
-- ROWS: none at rest; one players update a hide or show press.
-- budget: none (no table, no job, no cron, no index, no fillfactor or autovacuum setting; no reader added to any tick).
-- retention: none (no table; one nullable column on public.players).
-- LOCKS: ALTER TABLE public.players ADD COLUMN, nullable with no default (no rewrite; ACCESS EXCLUSIVE for an instant; lock_timeout 5 s);
--   CREATE FUNCTION x3, CREATE OR REPLACE x1 by the hunk. TIME: a second (the probe). BUDGET: statement_timeout 60 s; fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED: the quest bar asks world.quests (a client that asks a world without it is answered
--   E_NO_SUCH_RPC and draws no bar).
-- ROLLBACK (forward): a migration dropping the three functions and the column and reversing the hunk. Nothing else depends on them.
-- SELF-ASSERT: the hunk once and reversing; no other function or knob moved; the read authenticated alone and STABLE, the door
--   authenticated alone, both registered; the chain server only and IMMUTABLE. THE PROBE (rolled back): a new company at Lisbon walked
--   through every step; the first cargo's buy is not hers; a voyage back to the harbour it left is no new city; hidden reads no step;
--   a stranger reads none of hers; only the probe's own rows are counted.
-- VERSION: 0571 (0570 is the map in squares; this file leans on nothing of it).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.client_rpc_entry_points()'];
  c_new    constant text[] := array['public.quest_chain()', 'world.quests()', 'cmd.hide_quests(boolean)'];
  c_a      constant uuid := '00000000-0571-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0571-4000-8000-0000000000b1';
  c_ids    constant text[] := array['found', 'look_port', 'prices', 'buy', 'sail', 'sell', 'new_city', 'cargo', 'trading2', 'fleet2'];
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
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_f2    uuid;
  v_r     jsonb;
  v_ms    numeric;
  v_t1    timestamptz;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regclass('public.house_level_marks') is null or to_regclass('public.events') is null or to_regclass('public.voyages') is null
     or not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'players' and c.column_name = 'first_cargo')
     or to_regprocedure('public.client_rpc_entry_points()') is null or to_regprocedure('cmd.assume_identity(uuid)') is null
     or to_regprocedure('public.emit_event(uuid,text,jsonb)') is null or to_regprocedure('public.form_fleet(uuid,text,uuid)') is null
     or v_lis is null then
    raise exception '0571 refuses: the marks, the events, the voyages, the first cargo, the registry or Lisbon is not in this world';
  end if;
  if to_regprocedure('world.quests()') is not null or to_regprocedure('public.quest_chain()') is not null
     or to_regprocedure('cmd.hide_quests(boolean)') is not null
     or exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'players' and c.column_name = 'quests_off_at') then
    raise exception '0571 refuses: its functions or its column are already here';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0571 (fn text primary key, def text) on commit drop;
  insert into pre_0571 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE COLUMN AND THE NEW BODIES ──
  alter table public.players add column quests_off_at timestamptz;
  comment on column public.players.quests_off_at is
    '0571: when she hid the guided first week (cmd.hide_quests); null = shown. The chain''s one flag: her progress is never kept, world.quests reads it from what she did.';

  execute $f$
create function public.quest_chain()
returns table (ord int, id text, kind text)
language sql
immutable
set search_path = public, pg_temp
as $body$
-- 0571: THE GUIDED FIRST WEEK, IN ORDER (the one list). kind: act (done by a fact she wrote), look (a screen to look at: done once the next
-- act step is done), goal (the chain's end). ord is the plan's number (docs/design/open-world-start-2026-12-08/PLAN.md §7); a step a later
-- slice brings (5 Plan this week's route, 11 Repeat the route, 12 Week's end: slice R2) adds its row here and its fact in world.quests.
  select * from (values
    (1,  'found',     'act'),
    (2,  'look_port', 'look'),
    (3,  'prices',    'look'),
    (4,  'buy',       'act'),
    (6,  'sail',      'act'),
    (7,  'sell',      'act'),
    (8,  'new_city',  'act'),
    (9,  'cargo',     'act'),
    (10, 'trading2',  'act'),
    (99, 'fleet2',    'goal')
  ) as c(ord, id, kind)
$body$
  $f$;

  execute $f$
create function world.quests()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0571: THE GUIDED FIRST WEEK, READ FROM WHAT SHE DID (the quest bar's one read; the caller's own company, no argument). Each step of
-- public.quest_chain() with done: a fact she already wrote (her events, voyages, Trading mark, fleets), never a copy of her progress.
-- A look step is done once the next act step is. Hidden by her (players.quests_off_at): no step is read. Writes nothing, pays nothing.
declare
  v_me   uuid := public.current_player_id();
  pl     public.players%rowtype;
  v_given int;
  v_done jsonb;
  v_out  jsonb;
begin
  if v_me is not null then
    select * into pl from public.players p where p.id = v_me;
  end if;
  if pl.id is null or coalesce(pl.is_npc, true) then
    return jsonb_build_object('company', false, 'steps', '[]'::jsonb);
  end if;
  if pl.quests_off_at is not null then
    return jsonb_build_object('company', true, 'hidden', true, 'at', now(), 'steps', '[]'::jsonb);
  end if;
  -- the game's own buy at her founding (0569, first_cargo: one BOUGHT when it bought a good) is not hers: her first buy is the BOUGHT after it
  v_given := case when pl.first_cargo->>'good' is not null then 1 else 0 end;
  v_done := jsonb_build_object(
    'found',    true,
    'buy',      (select count(*) from (select 1 from public.events e where e.player_id = v_me and e.kind = 'BOUGHT' limit 2) b) >= v_given + 1,
    'sail',     exists (select 1 from public.fleets f where f.player_id = v_me
                          and (f.status = 'SAILING' or exists (select 1 from public.voyages v where v.fleet_id = f.id and v.status <> 'SAILING'))),
    'sell',     exists (select 1 from public.events e where e.player_id = v_me and e.kind = 'SOLD'),
    'new_city', exists (select 1 from public.fleets f join public.voyages v on v.fleet_id = f.id and v.status <> 'SAILING'
                         where f.player_id = v_me and v.status = 'ARRIVED' and v.dest_port_id is distinct from v.origin_port_id),
    'cargo',    exists (select 1 from public.events e where e.player_id = v_me and e.kind in ('STORED', 'TAKEN', 'CARGO_MOVED')),
    'trading2', coalesce((select m.level from public.house_level_marks m where m.player_id = v_me and m.track = 'trading'), 1) >= 2,
    'fleet2',   (select count(*) from public.fleets f where f.player_id = v_me
                  and exists (select 1 from public.ships s where s.fleet_id = f.id)) >= 2);
  with c as (
    select q.ord, q.id, q.kind, coalesce((v_done->>q.id)::boolean, false) as fact from public.quest_chain() q),
  d as (
    select c.ord, c.id, c.kind,
           case when c.kind = 'look'
                then coalesce((select n.fact from c n where n.ord > c.ord and n.kind <> 'look' order by n.ord limit 1), false)
                else c.fact end as done
      from c)
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'ord', d.ord, 'kind', d.kind, 'done', d.done) order by d.ord), '[]'::jsonb)
    into v_out from d;
  return jsonb_build_object('company', true, 'hidden', false, 'at', now(), 'steps', v_out);
end
$body$
  $f$;

  execute $f$
create function cmd.hide_quests(p_hidden boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0571: SHE HIDES THE GUIDED FIRST WEEK, OR BRINGS IT BACK (Menu). The chain's one flag, players.quests_off_at. {ok, hidden} or E_NO_HOUSE.
-- Her progress is not touched: it is never kept (world.quests reads it from what she did).
declare
  v_me uuid := public.current_player_id();
begin
  if v_me is null or not exists (select 1 from public.players p where p.id = v_me and not p.is_npc) then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_HOUSE', 'error_message', 'Found a house first.', 'fixes', '[]'::jsonb);
  end if;
  update public.players p
     set quests_off_at = case when coalesce(p_hidden, true) then coalesce(p.quests_off_at, now()) end
   where p.id = v_me;
  return jsonb_build_object('ok', true, 'hidden', coalesce(p_hidden, true));
end
$body$
  $f$;

  execute 'revoke all on function public.quest_chain() from public, anon, authenticated, service_role';
  execute 'revoke all on function world.quests() from public, anon, service_role';
  execute 'grant execute on function world.quests() to authenticated';
  execute 'revoke all on function cmd.hide_quests(boolean) from public, anon, service_role';
  execute 'grant execute on function cmd.hide_quests(boolean) to authenticated';
  comment on function public.quest_chain() is
    '0571: the guided first week in order (ord, id, kind: act | look | goal). The one list; a slice that adds a step adds its row here and its fact in world.quests. Server only.';
  comment on function world.quests() is
    '0571: the guided first week for the caller''s company: each step of public.quest_chain() with done, read from what she did (events, voyages, Trading mark, fleets). Hidden: no step. A read; writes and pays nothing. Client read: when the game opens, when a fleet of hers acts, after a press; never on the beat.';
  comment on function cmd.hide_quests(boolean) is
    '0571: she hides the guided first week (true) or brings it back (false): players.quests_off_at. {ok, hidden} or E_NO_HOUSE.';

  -- ── 3. THE HUNK ──
  create temp table hunks_0571 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0571 values
  ('public.client_rpc_entry_points()', 1,
$h$      ('world',       'needs_me',              ''),$h$,
$h$      ('world',       'needs_me',              ''),
      -- 0571: the guided first week, read from what she did, and her one flag (hide it or bring it back)
      ('world',       'quests',                ''),
      ('cmd',         'hide_quests',           'boolean'),$h$);

  for x in select distinct h.fn from hunks_0571 h loop
    v_pre := (select p.def from pre_0571 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0571 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0571 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0571 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0571 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0571 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 4. THE PROBE (rolled back): a new company at Lisbon, walked through every step ──
  begin
    select p.id into v_else from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis order by p.code limit 1;
    if v_else is null then
      raise exception '0571 self-assert FAIL: there is no second harbour';
    end if;
    v_a := public.new_house(c_a, 'Casa Guia 0571', 'PRT');
    v_b := public.new_house(c_b, 'Casa Alheia 0571', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.created_at limit 1;
    perform cmd.assume_identity(c_a);

    -- (a) a new company: the chain in order, found done, nothing else (whatever a lit world handed her at her founding is not hers)
    update public.players p set first_cargo = jsonb_build_object('good', 'probe', 'at', now()) where p.id = v_a;
    v_t1 := clock_timestamp();
    v_r := world.quests();
    v_ms := round(extract(epoch from clock_timestamp() - v_t1) * 1000);
    if (v_r->>'company')::boolean is not true or (v_r->>'hidden')::boolean is not false
       or (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s) <> c_ids
       or (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s where (s->>'done')::boolean) <> array['found']
       or (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s where s->>'kind' = 'look') <> array['look_port', 'prices']
       or (select s->>'kind' from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'fleet2') <> 'goal' then
      raise exception '0571 self-assert FAIL: a new company does not read the chain in order with only found done: %', v_r;
    end if;

    -- (b) the first cargo's buy is not hers; a buy after it is, and the two look steps before it are done with it
    perform public.emit_event(v_a, 'BOUGHT', '{"probe": "0571"}'::jsonb);
    if (select (s->>'done')::boolean from jsonb_array_elements(world.quests()->'steps') s where s->>'id' = 'buy') then
      raise exception '0571 self-assert FAIL: the buy at her founding (the first cargo) is read as hers';
    end if;
    perform public.emit_event(v_a, 'BOUGHT', '{"probe": "0571"}'::jsonb);
    v_r := world.quests();
    if (select array_agg(s->>'id' order by (s->>'ord')::int) from jsonb_array_elements(v_r->'steps') s where (s->>'done')::boolean)
       <> array['found', 'look_port', 'prices', 'buy'] then
      raise exception '0571 self-assert FAIL: her own buy does not tick buy and the look steps before it: %', v_r;
    end if;

    -- (c) at sea she has sailed; a voyage back to the harbour it left is no new city; one to another harbour is
    update public.fleets f set status = 'SAILING', port_id = null where f.id = v_fa;
    if not (select (s->>'done')::boolean from jsonb_array_elements(world.quests()->'steps') s where s->>'id' = 'sail') then
      raise exception '0571 self-assert FAIL: a fleet at sea does not tick sail';
    end if;
    update public.fleets f set status = 'DOCKED', port_id = v_lis where f.id = v_fa;
    insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
    values (v_fa, v_a, '[]'::jsonb, 10, '{}'::jsonb, now() - interval '3 hours', now() - interval '2 hours', 'ARRIVED', v_lis, v_lis);
    v_r := world.quests();
    if not (select (s->>'done')::boolean from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'sail')
       or (select (s->>'done')::boolean from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'new_city') then
      raise exception '0571 self-assert FAIL: an ended voyage does not tick sail, or one back to its own harbour ticks new_city: %', v_r;
    end if;
    insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
    values (v_fa, v_a, '[]'::jsonb, 100, '{}'::jsonb, now() - interval '2 hours', now() - interval '1 hour', 'ARRIVED', v_lis, v_else);
    if not (select (s->>'done')::boolean from jsonb_array_elements(world.quests()->'steps') s where s->>'id' = 'new_city') then
      raise exception '0571 self-assert FAIL: an arrival at another harbour does not tick new_city';
    end if;

    -- (d) a sale, a store, Trading 2 and a second fleet with a ship tick the rest
    perform public.emit_event(v_a, 'SOLD', '{"probe": "0571"}'::jsonb);
    perform public.emit_event(v_a, 'CARGO_MOVED', '{"probe": "0571"}'::jsonb);
    insert into public.house_level_marks (player_id, track, level) values (v_a, 'trading', 2)
    on conflict (player_id, track) do update set level = 2;
    v_f2 := public.form_fleet(v_a, 'Guia Dois', v_lis);
    v_r := world.quests();
    if (select (s->>'done')::boolean from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'fleet2') then
      raise exception '0571 self-assert FAIL: a second fleet with no ship ticks the goal: %', v_r;
    end if;
    insert into public.ships (fleet_id, player_id, name, class_id, durability, is_flagship)
    select v_f2, v_a, 'Guia Dois', s.class_id, s.durability, true from public.ships s where s.fleet_id = v_fa order by s.is_flagship desc limit 1;
    v_r := world.quests();
    if exists (select 1 from jsonb_array_elements(v_r->'steps') s where not (s->>'done')::boolean) then
      raise exception '0571 self-assert FAIL: every fact written, a step is still not done: %', v_r;
    end if;

    -- (e) hidden: no step is read; shown again: the same steps
    if (cmd.hide_quests(true)->>'hidden')::boolean is not true then
      raise exception '0571 self-assert FAIL: the hide door does not answer hidden';
    end if;
    v_r := world.quests();
    if (v_r->>'hidden')::boolean is not true or jsonb_array_length(v_r->'steps') <> 0
       or (select p.quests_off_at from public.players p where p.id = v_a) is null then
      raise exception '0571 self-assert FAIL: a hidden chain reads steps: %', v_r;
    end if;
    perform cmd.hide_quests(false);
    v_r := world.quests();
    if (v_r->>'hidden')::boolean is not false or jsonb_array_length(v_r->'steps') <> array_length(c_ids, 1) then
      raise exception '0571 self-assert FAIL: shown again, the chain does not read its steps: %', v_r;
    end if;

    -- (f) a stranger reads her own company and none of this one's
    perform cmd.assume_identity(c_b);
    v_r := world.quests();
    if (select (s->>'done')::boolean from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'sell')
       or (select (s->>'done')::boolean from jsonb_array_elements(v_r->'steps') s where s->>'id' = 'new_city') then
      raise exception '0571 self-assert FAIL: a stranger reads this company''s sale or arrival: %', v_r;
    end if;
    v_note := format('a new company reads 10 steps in order with found done; the founding''s buy is not hers, her own buy ticks buy and both look steps; at sea sail; back to its own harbour no new city, elsewhere new_city; a sale, a cargo move, Trading 2 and a second fleet (with a ship) tick the rest; hidden no step, shown again 10; a stranger none of it; the first read took %s ms', v_ms);
    raise exception using errcode = 'ZX571', message = 'PROBE_ROLLBACK_0571';
  exception when sqlstate 'ZX571' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Guia 0571', 'Casa Alheia 0571')) then
    raise exception '0571 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0571 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0571 self-assert FAIL: the grants, volatility, definer, search path or owner of the cut body moved';
  end if;
  if has_function_privilege('anon', 'world.quests()', 'execute') or not has_function_privilege('authenticated', 'world.quests()', 'execute')
     or has_function_privilege('anon', 'cmd.hide_quests(boolean)', 'execute') or not has_function_privilege('authenticated', 'cmd.hide_quests(boolean)', 'execute')
     or has_function_privilege('authenticated', 'public.quest_chain()', 'execute') or has_function_privilege('anon', 'public.quest_chain()', 'execute')
     or has_function_privilege('service_role', 'public.quest_chain()', 'execute') then
    raise exception '0571 self-assert FAIL: the read or the door is not authenticated alone, or the chain is reachable by a client';
  end if;
  if (select p.provolatile from pg_proc p where p.oid = 'world.quests()'::regprocedure) <> 's'
     or (select p.provolatile from pg_proc p where p.oid = 'public.quest_chain()'::regprocedure) <> 'i' then
    raise exception '0571 self-assert FAIL: world.quests is not STABLE or the chain is not IMMUTABLE';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e
       where (e.schema_name, e.function_name) in (('world', 'quests'), ('cmd', 'hide_quests')) and e.fn is not null) <> 2 then
    raise exception '0571 self-assert FAIL: the read and the door are not among the client''s entry points';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0571 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0571 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0571 self-assert ok: THE FIRST WEEK IS GUIDED. One hunk once and reversing (public.client_rpc_entry_points); three functions and players.quests_off_at new; no other function, grant or knob moved. Probe: %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0571;
  drop table pre_0571;
end $m$;
