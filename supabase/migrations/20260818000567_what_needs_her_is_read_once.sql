-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (the badges and the While away card say it)
-- 0567 - WHAT NEEDS HER IS READ ONCE  (a new read and one knob; no switch, no table, no cron job, no write)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-07 (row 406, the convenience plan, Leg 5 "Needs you"; docs/design/ux-convenience-2026-12-07/PLAN.md): "Nothing calls
--   the player: no tab badges, no live alert on arrival or a halted job." The plan's one home for the concept: "Needs me = ONE server
--   read; badges and the While away card both read it" (it replaces each screen working it out for itself).
-- WHAT WAS THERE (head 0559): what waits for her is spread over four reads, each asked by one screen: world.workers (HQ's rows: a job
--   stopped or waiting, an idle fleet; it also measures every job's runs from her ledger), world.away_report (her jobs' tallies, with a
--   ledger sum a job), world.land (the party), world.sea_choices (a choice at sea). No screen but HQ knows, and none of the four is
--   cheap enough to be asked from every tab.
-- WHAT:
--   world.needs_me()  (a READ, STABLE, no argument, no player id; the caller's own company). {company, at, ask_s, items}. One item for
--     each thing she can act on NOW, and nothing else:
--       stopped   her fleet's standing job is stopped (fleet_jobs.paused_reason): `code` the reason, `sentence` its last word
--       waiting   her job is not stopped but waits on a fault of her fleet (fleet_jobs.last.wait is an E_ code: her crew, her flagship,
--                 her hull) and is not asked again yet: `code`, `sentence`.
--       stale     her job is not stopped but has waited on prices (fleet_jobs.last.wait low or range) for needs_stale_wait_minutes or
--                 more, and it is not the Best run itself (kind best with no `within`): `code` the wait, `sentence` its word, `since`
--                 when it began. Her mend is a new job: the Best run (the client's press, world.actions' sea:best job) or Change.
--                 WHEN IT BEGAN, decided by default (nothing stores the first wait; `last.at` is only the latest ask, rewritten every
--                 job_wait_s): the last time her fleet did anything, the latest of her job's `since`, her last order's time and her
--                 last voyage's arrival (its eta, voyages_fleet_ended_0249). A job that waits does neither, so this is when the wait
--                 began, to within one ask. A shorter wait on prices, and a Best run that finds nothing paying, are no item (no press
--                 of hers mends them).
--                 THE CASE (prod 2026-12-07): the owner's fleets Gaivota and Andorinha, fixed jobs set by Repeat, waited `prices low`
--                 from 14:40 UTC for seven hours, docked and earning nothing, and nothing told him.
--       wrecked   her fleet cannot sail and lies in a port with a ship (public.fleet_state: wrecked)
--       route     her fleet's standing route was paused by the game (reserve, losing, off_route, error), not by her: `code`
--       cargo     her fleet lies docked with cargo aboard after a voyage (her last order is the SAIL that brought her), with no job,
--                 no route and nothing queued: `n` the goods aboard. Cargo she is still loading (her last order is a BUY) is no item.
--       idle      her fleet lies docked with an empty hold, no job, no route and nothing queued
--       choice    a choice at sea is shown, open and unanswered on a voyage still under way: `what` its kind, `until` her arrival
--       collect   her land party stands until she collects: `code` cap (the away cap) or done (its last trip is home)
--       shed      a haul of her land party waits for room in Storage: `code` E_SHED_FULL
--       storage   a city's Storage of hers is full: `port`, `n` used, `cap`
--     A fleet has ONE item at most (the first of stopped, waiting, stale, wrecked, route, cargo, idle that is true). An item names its
--     `fleet` and `name`, and the `port` (code) she lies in. Signed out or a merchant: {company: false, items: []}.
--     ONE AUTHORITY EACH: a fleet's state is public.fleet_state (public.fleet_state_of, THE one rule); a job's stop and wait are
--     fleet_jobs' own columns as public.fleet_job_note writes them (the words public.workers_for serves HQ); a choice is open as
--     world.sea_choices lists it; the party's stand is public.land_progress (as public.away_parties_for reads it); a Storage's cap
--     and use are public.storage_cap and public.storage_used. It decides no fix: the press that mends a code is the client's one
--     table (src/domain/fleet fixOf), as HQ's rows use it.
--     It settles no voyage and writes nothing: a fleet whose arrival is due reads at sea until the next world.fleets.
-- KNOB (new, the owner's): needs_stale_wait_minutes = 60, the minutes a job waits on prices before it needs her.
-- NOT CHANGED: world.workers, world.away_report, world.land, world.sea_choices, any door, other knob, grant or other function.
-- LOAD: one statement over her own rows by key: her fleets (fleets_player_name_unique), each one's job and route (by fleet), her last
--   order and whether one is pending (orders_seq_unique backwards, one row; orders_fleet_pending), her ships' cargo, public.fleet_state
--   a fleet; for a job waiting on prices alone, her last arrival (voyages_fleet_ended_0249, one row) and the knob; her open choices (sea_choices_player); her Storage ports (player_storage_pkey). Lit, the land party's row and one
--   public.land_progress. NO LEDGER ROW IS READ, no quote asked, no run measured. Asked by the client when the game opens, when one
--   of her fleets acts (a new version) and after a press of hers, no sooner than ask_s (60 s) otherwise; NEVER ON THE BEAT.
-- THE HUNK (1: public.client_rpc_entry_points, one row; once in the live body, reverses). NEW: world.needs_me (authenticated).
-- ROWS: one world_config row (the knob). budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: CREATE FUNCTION x1, CREATE OR REPLACE x1. TIME: a second or two (the probe). BUDGET: statement_timeout 60 s, lock_timeout 5 s;
--   fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED: the badges and the While away card ask it (a client that asks a world without it
--   is answered E_NO_SUCH_RPC, and draws no badge).
-- ROLLBACK (forward): a migration dropping the function and reversing the hunk (scripts/ops/harness/ux-needs/rollback-0567.md).
-- SELF-ASSERT: the hunk once and reversing; no other function or knob moved; the read authenticated alone and STABLE; THE PROBE
--   (rolled back): a new company at Lisbon: her empty docked fleet is idle; cargo she is loading is no item; cargo after a voyage is
--   cargo; an order queued is no item; a stopped job says its code and sentence; a job waiting on her crew says so; a job waiting on
--   prices is no item until it has waited the knob's minutes, then it is stale with its since (a Best run waiting is none; the knob
--   raised, none); at sea she has no item; an open choice on a voyage under way is a choice, answered it is none; a full Storage
--   is storage; a haul waiting for room is shed (the land lit inside the probe); a stranger reads none of it; only the probe's own
--   rows are counted.
-- VERSION: 0567 (0560 to 0566 are other open slices; this file leans on none of them and its hunk is anchored on a row of 0481).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.client_rpc_entry_points()'];
  c_new    constant text[] := array['world.needs_me()'];
  c_a      constant uuid := '00000000-0567-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0567-4000-8000-0000000000b1';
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
  v_cul   text := (select p.culture from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_else  uuid;
  v_gx    public.goods%rowtype;
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_voy   uuid;
  v_r     jsonb;
  v_it    jsonb;
  v_cap   numeric;
  v_ms    numeric;
  v_t1    timestamptz;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('public.fleet_state(uuid)') is null or to_regclass('public.fleet_jobs') is null
     or to_regclass('public.sea_choices') is null or to_regclass('public.land_parties') is null
     or to_regprocedure('public.land_on()') is null or to_regprocedure('public.land_progress(uuid,timestamp with time zone)') is null
     or to_regprocedure('public.storage_cap(uuid)') is null or to_regprocedure('public.storage_used(uuid,uuid)') is null
     or to_regprocedure('public.client_rpc_entry_points()') is null or to_regprocedure('cmd.assume_identity(uuid)') is null
     or v_lis is null then
    raise exception '0567 refuses: the fleet''s state, the jobs, the choices, the land, the Storage or Lisbon is not in this world';
  end if;
  if to_regprocedure('world.needs_me()') is not null or exists (select 1 from public.world_config c where c.key = 'needs_stale_wait_minutes') then
    raise exception '0567 refuses: its function or its knob is already here';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0567 (fn text primary key, def text) on commit drop;
  insert into pre_0567 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE KNOB AND THE NEW BODY ──
  insert into public.world_config (key, value, description) values ('needs_stale_wait_minutes', '60'::jsonb,
    '0567: the minutes a standing job (not the Best run itself) waits on prices (last.wait low or range) before world.needs_me names it stale: the badge on Fleets and a line on While away, with Best run and Change. Counted from the last time her fleet did anything (the latest of the job''s since, her last order, her last arrival).');
  execute $f$
create function world.needs_me()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0567: WHAT NEEDS HER NOW (the one read the tab badges and the While away card stand on; the caller's own company, no argument). One
-- item for each thing she can act on now: a fleet's job stopped (its code and sentence) or waiting on a fault of hers, or waiting on
-- prices for needs_stale_wait_minutes (stale: since the last time her fleet did anything); a fleet that
-- cannot sail, in a port; a route the game paused; cargo landed by a voyage and not sold; a fleet idle in port; a choice at sea open
-- and unanswered; the land party standing until she collects, or its haul waiting for room; a full Storage. One item a fleet at most.
-- Her fleet's state is public.fleet_state (THE one rule); a job's stop and wait are fleet_jobs' own columns; a choice is open as
-- world.sea_choices lists it; the party's stand is public.land_progress; a Storage's cap and use are public.storage_cap and
-- public.storage_used. It decides no fix (the client's one table does), reads no ledger row, asks no quote, settles no voyage and
-- writes nothing. ask_s: the least seconds between two asks by one client when nothing of hers moved.
declare
  v_me    uuid := public.current_player_id();
  v_items jsonb;
  v_land  jsonb := '[]'::jsonb;
  lp      public.land_parties%rowtype;
  v_pr    jsonb;
  v_stale interval;
begin
  if v_me is null or coalesce((select pl.is_npc from public.players pl where pl.id = v_me), true) then
    return jsonb_build_object('company', false, 'items', '[]'::jsonb);
  end if;
  v_stale := make_interval(mins => greatest(1, public.wc_num('needs_stale_wait_minutes'))::int);
  with
  fl as materialized (
    select f.id, f.name, f.status, f.created_at, pt.code as port, st.s as state,
           j.fleet_id is not null as has_job, j.paused_reason, j.last, j.next_at, j.since as job_since,
           j.kind = 'best' and not coalesce(j.params ? 'within', false) as best_run,
           r.id is not null as routed, r.paused_reason as route_paused,
           lo.verb as last_verb, lo.at as last_order_at,
           coalesce(lo.status in ('pending', 'active'), false)
             or exists (select 1 from public.orders o where o.fleet_id = f.id and o.status = 'pending') as queued,
           exists (select 1 from public.ships s where s.fleet_id = f.id) as hulled,
           (select count(distinct e.key) from public.ships s cross join lateral jsonb_each(s.cargo) e
             where s.fleet_id = f.id and jsonb_typeof(e.value) = 'number' and (e.value)::text::numeric > 0) as goods
      from public.fleets f
      left join public.ports pt on pt.id = f.port_id
      left join public.fleet_jobs j on j.fleet_id = f.id
      left join public.standing_routes r on r.fleet_id = f.id
      left join lateral (select o.verb, o.status, coalesce(o.executed_at, o.issued_at) as at
                           from public.orders o where o.fleet_id = f.id order by o.seq desc limit 1) lo on true
     cross join lateral (select public.fleet_state(f.id) as s) st
     where f.player_id = v_me),
  fw as (
    -- a job waiting on prices: since the last time her fleet did anything (its job set, her last order, her last arrival)
    select fl.*,
           case when fl.has_job and fl.paused_reason is null and fl.last->>'wait' in ('low', 'range') and not fl.best_run then
             greatest(fl.job_since, fl.last_order_at,
                      (select max(v.eta) from public.voyages v where v.fleet_id = fl.id and v.status <> 'SAILING' and v.eta <= now()))
           end as wait_since
      from fl),
  fk as (
    select fw.*,
           case when fw.has_job and fw.paused_reason is not null then 'stopped'
                when fw.has_job and fw.last->>'wait' like 'E\_%' and fw.next_at > now() then 'waiting'
                when fw.wait_since <= now() - v_stale then 'stale'
                -- the need is named by her state's own word, read from public.fleet_state (no second rule: proof 150 ONE_RULE)
                when fw.state = 'wrecked' and fw.port is not null and fw.hulled then fw.state
                when fw.routed and fw.route_paused in ('reserve', 'losing', 'off_route', 'error') then 'route'
                when not fw.has_job and not fw.routed and fw.state = 'port' and fw.status = 'DOCKED' and fw.hulled and not fw.queued then
                  case when fw.goods = 0 then 'idle' when fw.last_verb = 'SAIL' then 'cargo' end
           end as kind
      from fw),
  it as (
    select case fk.kind when 'stopped' then 1 when 'waiting' then 2 when 'stale' then 2 when 'wrecked' then 3 when 'route' then 4 when 'cargo' then 6 else 9 end as ord,
           fk.created_at as at, fk.name as nm,
           jsonb_strip_nulls(jsonb_build_object(
             'kind', fk.kind, 'fleet', fk.id, 'name', fk.name, 'port', fk.port,
             'code', case fk.kind when 'stopped' then fk.paused_reason when 'waiting' then fk.last->>'wait' when 'stale' then fk.last->>'wait'
                                  when 'route' then fk.route_paused end,
             'sentence', case when fk.kind in ('stopped', 'waiting', 'stale') then fk.last->>'sentence' end,
             'since', case when fk.kind = 'stale' then fk.wait_since end,
             'n', case when fk.kind = 'cargo' then fk.goods end)) as item
      from fk where fk.kind is not null
    union all
    -- a choice at sea: shown, open (as world.sea_choices lists it) and not answered, her voyage still under way
    select 5, c.appears_at, f.name,
           jsonb_build_object('kind', 'choice', 'fleet', c.fleet_id, 'name', f.name, 'choice', c.voyage_id, 'what', c.kind, 'until', v.eta)
      from public.sea_choices c
      join public.voyages v on v.id = c.voyage_id and v.status = 'SAILING' and v.eta > now()
      join public.fleets f on f.id = c.fleet_id
     where c.player_id = v_me and c.state = 'open' and c.chosen is null and c.appears_at <= now()
    union all
    -- a full Storage: the city's cap against what she keeps there
    select 8, null::timestamptz, p.name,
           jsonb_build_object('kind', 'storage', 'port', p.code, 'n', u.used, 'cap', u.cap)
      from (select distinct ps.port_id from public.player_storage ps where ps.player_id = v_me and ps.qty > 0) d
      join public.ports p on p.id = d.port_id
     cross join lateral (select public.storage_used(v_me, d.port_id) as used, public.storage_cap(d.port_id) as cap) u
     where u.cap > 0 and u.used >= u.cap)
  select coalesce(jsonb_agg(it.item order by it.ord, it.at, it.nm), '[]'::jsonb) into v_items from it;

  -- THE LAND PARTY (lit): a haul that waits for room, or a party that stands until she collects (the away cap, or its last trip home)
  if public.land_on() then
    for lp in select * from public.land_parties y where y.player_id = v_me order by y.ord loop
      if lp.waiting > 0 or lp.found_waiting <> '{}'::jsonb then
        v_land := v_land || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
          'kind', 'shed', 'party', 'party:' || lp.ord, 'code', 'E_SHED_FULL', 'n', lp.waiting,
          'port', (select p.code from public.ports p where p.id = lp.port_id))));
      elsif lp.action is not null then
        v_pr := public.land_progress(lp.id, now());
        if coalesce((v_pr->>'stopped')::boolean, false) or coalesce((v_pr->>'done')::boolean, false) then
          v_land := v_land || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
            'kind', 'collect', 'party', 'party:' || lp.ord,
            'code', case when coalesce((v_pr->>'stopped')::boolean, false) then 'cap' else 'done' end,
            'n', coalesce((v_pr->>'new')::int, 0),
            'port', (select p.code from public.ports p where p.id = lp.port_id))));
        end if;
      end if;
    end loop;
  end if;

  return jsonb_build_object('company', true, 'at', now(), 'ask_s', 60, 'items', v_items || v_land);
end
$body$
  $f$;

  execute 'revoke all on function world.needs_me() from public, anon';
  execute 'grant execute on function world.needs_me() to authenticated';
  comment on function world.needs_me() is
    '0567: what needs the caller''s company now, one item each: a job stopped or waiting on a fault of her fleet, a job waiting on prices for needs_stale_wait_minutes, a wreck in port, a route the game paused, cargo landed and not sold, an idle fleet, an open choice at sea, the land party to collect, a full Storage. A read; no ledger row, no quote. Client read: when the game opens, when a fleet of hers acts, after a press; never on the beat.';

  -- ── 3. THE HUNK ──
  create temp table hunks_0567 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0567 values
  ('public.client_rpc_entry_points()', 1,
$h$      ('world',       'away_report',           ''),$h$,
$h$      ('world',       'away_report',           ''),
      -- 0567: what needs her now, one item each (a read; the tab badges and the While away card)
      ('world',       'needs_me',              ''),$h$);

  for x in select distinct h.fn from hunks_0567 h loop
    v_pre := (select p.def from pre_0567 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0567 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0567 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0567 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0567 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0567 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 4. THE PROBE (rolled back): a new company at Lisbon, walked through each thing that can need her ──
  begin
    select g.* into v_gx from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
     where not public.culture_refuses(v_cul, g.culture_mask) order by (g.code = 'coal') desc, g.code limit 1;
    select p.id into v_else from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis order by p.code limit 1;
    if v_gx.id is null or v_else is null then
      raise exception '0567 self-assert FAIL: Lisbon trades no good the probe can hold, or there is no second harbour';
    end if;
    v_a := public.new_house(c_a, 'Casa Aviso 0567', 'PRT');
    v_b := public.new_house(c_b, 'Casa Alheia 0567', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    -- the probe's own two fleets start with no order, no job and no route (whatever a lit world hands a new company)
    delete from public.orders o where o.player_id in (v_a, v_b);
    delete from public.fleet_jobs j where j.player_id in (v_a, v_b);
    delete from public.standing_routes r where r.player_id in (v_a, v_b);
    perform cmd.assume_identity(c_a);

    -- (a) an empty fleet docked with no job and nothing queued: idle, and the only item
    v_t1 := clock_timestamp();
    v_r := world.needs_me();
    v_ms := round(extract(epoch from clock_timestamp() - v_t1) * 1000);
    v_it := v_r #> '{items,0}';
    if (v_r->>'company')::boolean is not true or jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'idle'
       or (v_it->>'fleet')::uuid <> v_fa or v_it->>'port' <> 'LIS' or v_it->>'name' <> (select f.name from public.fleets f where f.id = v_fa)
       or (v_r->>'ask_s')::int <> 60 or public.fleet_state(v_fa) <> 'port' then
      raise exception '0567 self-assert FAIL: an empty docked fleet with no job is not her one idle item: %', v_r;
    end if;

    -- (b) cargo she is loading (no voyage brought it) is no item; cargo after a voyage is cargo; an order queued is no item
    if public.fleet_load(v_fa, v_gx.code, 5, 7) <> 5 then
      raise exception '0567 self-assert FAIL: the probe''s hold did not take 5';
    end if;
    v_r := world.needs_me();
    if jsonb_array_length(v_r->'items') <> 0 then
      raise exception '0567 self-assert FAIL: cargo she is loading is an item: %', v_r;
    end if;
    insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, executed_at)
    values (v_fa, v_a, 1, 'SAIL LIS', 'SAIL', '{}'::jsonb, 'done', now());
    v_r := world.needs_me();
    v_it := v_r #> '{items,0}';
    if jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'cargo' or (v_it->>'n')::int <> 1 or (v_it->>'fleet')::uuid <> v_fa then
      raise exception '0567 self-assert FAIL: cargo landed by a voyage is not her cargo item: %', v_r;
    end if;
    insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status)
    values (v_fa, v_a, 2, 'SELL ALL', 'SELL', '{}'::jsonb, 'pending');
    v_r := world.needs_me();
    if jsonb_array_length(v_r->'items') <> 0 then
      raise exception '0567 self-assert FAIL: a fleet with an order queued is an item: %', v_r;
    end if;
    delete from public.orders o where o.fleet_id = v_fa;
    perform public.fleet_unload(v_fa, v_gx.code, 5);

    -- (c) a stopped job says its code and its sentence; a job waiting on her crew says so; a job waiting on prices is no item
    insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at, paused_reason, last)
    values (v_fa, v_a, 'best', '{}'::jsonb, now(), now(), 'E_CREW_SHORT',
            jsonb_build_object('at', now(), 'ok', false, 'code', 'E_CREW_SHORT', 'sentence', 'Crew 7 / 8'));
    v_r := world.needs_me();
    v_it := v_r #> '{items,0}';
    if jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'stopped' or v_it->>'code' <> 'E_CREW_SHORT'
       or v_it->>'sentence' <> 'Crew 7 / 8' or (v_it->>'fleet')::uuid <> v_fa then
      raise exception '0567 self-assert FAIL: a stopped job is not her stopped item with its code and sentence: %', v_r;
    end if;
    update public.fleet_jobs set paused_reason = null, next_at = now() + interval '10 minutes',
           last = jsonb_build_object('at', now(), 'wait', 'E_FLAGSHIP_DISABLED', 'sentence', 'her flagship has no hull')
     where fleet_id = v_fa;
    v_r := world.needs_me();
    v_it := v_r #> '{items,0}';
    if jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'waiting' or v_it->>'code' <> 'E_FLAGSHIP_DISABLED'
       or v_it->>'sentence' <> 'her flagship has no hull' then
      raise exception '0567 self-assert FAIL: a job waiting on her flagship is not her waiting item: %', v_r;
    end if;
    -- a wait on prices: none while it is short; stale once her fleet has done nothing for the knob's minutes; a Best run's wait is none
    update public.fleet_jobs set last = jsonb_build_object('at', now(), 'wait', 'low', 'sentence', 'prices low', 'net', -969) where fleet_id = v_fa;
    v_r := world.needs_me();
    if jsonb_array_length(v_r->'items') <> 0 then
      raise exception '0567 self-assert FAIL: a job waiting on prices for a moment is an item: %', v_r;
    end if;
    update public.fleet_jobs set since = now() - interval '7 hours' where fleet_id = v_fa;
    if jsonb_array_length(world.needs_me()->'items') <> 0 then
      raise exception '0567 self-assert FAIL: the Best run waiting on prices (no press of hers mends it) is an item: %', world.needs_me();
    end if;
    update public.fleet_jobs set kind = 'fixed' where fleet_id = v_fa;
    v_r := world.needs_me();
    v_it := v_r #> '{items,0}';
    if jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'stale' or v_it->>'code' <> 'low' or v_it->>'sentence' <> 'prices low'
       or (v_it->>'fleet')::uuid <> v_fa or (v_it->>'since')::timestamptz <> (select j.since from public.fleet_jobs j where j.fleet_id = v_fa) then
      raise exception '0567 self-assert FAIL: a fixed job waiting on prices for 7 hours is not her stale item since its job was set: %', v_r;
    end if;
    -- her last order and her last arrival are later: the wait began then (the arrival stays: an ended voyage is no item later on)
    insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, issued_at, executed_at)
    values (v_fa, v_a, 1, 'SAIL LIS', 'SAIL', '{}'::jsonb, 'done', now() - interval '3 hours', now() - interval '3 hours');
    insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
    values (v_fa, v_a, '[]'::jsonb, 100, '{}'::jsonb, now() - interval '3 hours', now() - interval '2 hours', 'ARRIVED', v_else, v_lis);
    v_r := world.needs_me();
    if v_r #>> '{items,0,kind}' <> 'stale' or (v_r #>> '{items,0,since}')::timestamptz <> now() - interval '2 hours' then
      raise exception '0567 self-assert FAIL: a stale wait is not counted from her last arrival: %', v_r;
    end if;
    update public.world_config set value = '180'::jsonb where key = 'needs_stale_wait_minutes';
    if jsonb_array_length(world.needs_me()->'items') <> 0 then
      raise exception '0567 self-assert FAIL: a wait under the knob''s minutes is an item: %', world.needs_me();
    end if;
    update public.world_config set value = '60'::jsonb where key = 'needs_stale_wait_minutes';
    delete from public.orders o where o.fleet_id = v_fa;
    delete from public.fleet_jobs where fleet_id = v_fa;

    -- (d) at sea she has no item of her own; a choice shown, open and unanswered on that voyage is one; answered, it is none
    update public.fleets f set status = 'SAILING', port_id = null where f.id = v_fa;
    insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
    values (v_fa, v_a, '[]'::jsonb, 100, '{}'::jsonb, now() - interval '10 minutes', now() + interval '1 hour', 'SAILING', v_lis, v_else)
    returning id into v_voy;
    v_r := world.needs_me();
    if jsonb_array_length(v_r->'items') <> 0 or public.fleet_state(v_fa) <> 'sea' then
      raise exception '0567 self-assert FAIL: a fleet at sea is an item: %', v_r;
    end if;
    insert into public.sea_choices (voyage_id, player_id, fleet_id, kind, stake, danger, guns, options, appears_at, created_at, state)
    values (v_voy, v_a, v_fa, 'storm', 200, 1, 0, '[]'::jsonb, now() - interval '1 minute', now() - interval '10 minutes', 'open');
    v_r := world.needs_me();
    v_it := v_r #> '{items,0}';
    if jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'choice' or v_it->>'what' <> 'storm' or (v_it->>'choice')::uuid <> v_voy
       or (v_it->>'fleet')::uuid <> v_fa or (v_it->>'until')::timestamptz <= now() then
      raise exception '0567 self-assert FAIL: an open choice at sea is not her choice item: %', v_r;
    end if;
    update public.sea_choices set chosen = 'shelter', chosen_at = now(), decided_by = 'you' where voyage_id = v_voy;
    v_r := world.needs_me();
    if jsonb_array_length(v_r->'items') <> 0 then
      raise exception '0567 self-assert FAIL: a choice she answered is still an item: %', v_r;
    end if;

    -- (e) a full Storage is storage (the city's own cap); under the cap it is none
    v_cap := public.storage_cap(v_lis);
    if v_cap > 0 then
      perform public.storage_put(v_a, v_lis, v_gx.id, 1, 1);
      if jsonb_array_length(world.needs_me()->'items') <> 0 then
        raise exception '0567 self-assert FAIL: a Storage under its cap is an item: %', world.needs_me();
      end if;
      update public.player_storage ps set qty = ps.qty * (v_cap / nullif(public.storage_used(v_a, v_lis), 0)) * 1.01
       where ps.player_id = v_a and ps.port_id = v_lis;
      v_r := world.needs_me();
      v_it := v_r #> '{items,0}';
      if public.storage_used(v_a, v_lis) < v_cap or jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'storage'
         or v_it->>'port' <> 'LIS' or (v_it->>'cap')::numeric <> v_cap or (v_it->>'n')::numeric < v_cap then
        raise exception '0567 self-assert FAIL: a full Storage is not her storage item: % (cap %, used %)', v_r, v_cap, public.storage_used(v_a, v_lis);
      end if;
      delete from public.player_storage ps where ps.player_id = v_a;
    end if;

    -- (f) the land, lit inside the probe: a haul waiting for room is shed; dark, the party is not read
    insert into public.land_parties (player_id, ord, port_id, waiting, waiting_good)
    values (v_a, 1, v_lis, 4, v_gx.id)
    on conflict (player_id, ord) do update set waiting = 4, waiting_good = excluded.waiting_good, action = null;
    update public.world_config set value = 'true'::jsonb where key = 'land_enabled';
    v_r := world.needs_me();
    v_it := v_r #> '{items,0}';
    if not public.land_on() or jsonb_array_length(v_r->'items') <> 1 or v_it->>'kind' <> 'shed' or v_it->>'code' <> 'E_SHED_FULL'
       or (v_it->>'n')::int <> 4 or v_it->>'party' <> 'party:1' then
      raise exception '0567 self-assert FAIL: a haul waiting for room is not her shed item: %', v_r;
    end if;
    update public.world_config set value = 'false'::jsonb where key = 'land_enabled';
    if jsonb_array_length(world.needs_me()->'items') <> 0 then
      raise exception '0567 self-assert FAIL: the land dark, its party is still an item: %', world.needs_me();
    end if;

    -- (g) a stranger reads her own company, and none of this one's
    update public.fleets f set status = 'DOCKED', port_id = v_lis where f.id = v_fa;
    update public.voyages v set status = 'ARRIVED' where v.id = v_voy;
    perform cmd.assume_identity(c_b);
    v_r := world.needs_me();
    if exists (select 1 from jsonb_array_elements(v_r->'items') e where (e->>'fleet')::uuid = v_fa)
       or not exists (select 1 from jsonb_array_elements(v_r->'items') e
                       where e->>'kind' = 'idle' and (e->>'fleet')::uuid = (select f.id from public.fleets f where f.player_id = v_b)) then
      raise exception '0567 self-assert FAIL: a stranger reads another company''s needs, or not her own idle fleet: %', v_r;
    end if;
    v_note := format('idle, cargo landed (loading and queued: none), stopped E_CREW_SHORT with its sentence, waiting on her flagship, prices low a moment none and 7 h stale (since her last arrival; the Best run and a raised knob none), at sea none, an open choice (answered: none), a full Storage of %s, a haul waiting (the land dark: none), a stranger none of it; the first read took %s ms',
                     v_cap, v_ms);
    raise exception using errcode = 'ZX567', message = 'PROBE_ROLLBACK_0567';
  exception when sqlstate 'ZX567' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Aviso 0567', 'Casa Alheia 0567')) then
    raise exception '0567 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0567 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0567 self-assert FAIL: the grants, volatility, definer, search path or owner of the cut body moved';
  end if;
  if has_function_privilege('anon', 'world.needs_me()', 'execute')
     or not has_function_privilege('authenticated', 'world.needs_me()', 'execute') then
    raise exception '0567 self-assert FAIL: the read is not authenticated alone';
  end if;
  if (select p.provolatile from pg_proc p where p.oid = 'world.needs_me()'::regprocedure) <> 's' then
    raise exception '0567 self-assert FAIL: world.needs_me is not STABLE';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e
       where (e.schema_name, e.function_name) = ('world', 'needs_me') and e.fn is not null) <> 1 then
    raise exception '0567 self-assert FAIL: the read is not among the client''s entry points';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c
       where c.key <> 'needs_stale_wait_minutes') <> v_cfg_before then
    raise exception '0567 self-assert FAIL: a knob moved';
  end if;
  if (select c.value from public.world_config c where c.key = 'needs_stale_wait_minutes') is distinct from '60'::jsonb then
    raise exception '0567 self-assert FAIL: the knob needs_stale_wait_minutes is not 60';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0567 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0567 self-assert ok: WHAT NEEDS HER IS READ ONCE. One hunk once and reversing (public.client_rpc_entry_points); one function and one knob new; no other function, grant or knob moved. Probe: %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0567;
  drop table pre_0567;
end $m$;
