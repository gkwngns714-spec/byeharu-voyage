-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (dark; lit, a new company finds it in her own hold and on her Trade page)
-- 0569 - A NEW COMPANY SAILS WITH HER FIRST CARGO  (dark: the owner's new switch first_cargo_enabled, false)
--   Lit, a company founded at cmd.found_house starts with one good of her founding city in her first ship's hold, bought there at the
--   city's own price out of her 40,000 (a normal buy: the coin goes to the city), and her Trade opens on that good's best sale.
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- WHY (the gameplay plan of 2026-12-07, row "First cargo, not a quest"; docs/design/gameplay-2026-12-07/systems-audit.md change 2 and
--   player-run.md problem 11):
--   * 4 of 4 real sign-ups left before their first trade (purses still the 40,000 start, no level gained).
--   * City requests: 3,124 expired, 1 ever taken; the first-voyage tutorial delivery pays the worst on screen (+2,000 for 41 minutes).
--   * The first trade the play test found was good: one press, one minute, +3,002. So the first profit should be that, made ready:
--     her ship already holds a good that sells at a gain a short hop away, and Trade opens on that sale. About three presses.
--
-- TODAY (the live bodies, read in the chain at head 0567): cmd.found_house (0512, the client's sign-up door) names the house and calls
--   public.new_house(uid, name, nation, her country's capital): the purse (0234: closed, the capital pays it), the first HQ, one fleet
--   with one Barca docked at the capital, two captains when lit. Her hold is empty. Nothing else is bought for her.
--
-- WHAT THIS FILE ADDS (dark: nothing moves until the owner lights first_cargo_enabled):
--   THE PICK    public.first_cargo_pick(fleet) (STABLE, server only): world.best_sales(fleet, her port), the ONE reading of "what sells
--               best from here" that Trade already prints (0348; with 0472's first-hour preference for a new company), cut to the goods
--               whose sale pays (`pays`), bought here (`basis` capacity) and lies within first_cargo_max_seconds (180) of real sailing.
--               Of those, the most profit for what she spends: the sale's profit scaled to her budget (profit x least(1, budget / cost)),
--               then the shorter trip, then the code. {good, port (the sale's), units (at the budget), profit, seconds} or null.
--   THE LOAD    public.first_cargo_load(player) (server only): once a company (players.first_cargo, null until it runs), for a company
--               that is not a merchant, holds ONE fleet, docked, and is the caller (world.best_sales reads the caller's own fleet).
--               Budget = floor(purse x first_cargo_purse_share (0.5)): half her 40,000. The buy is cmd.do_buy, THE one purchase every
--               Buy press runs (0017 on): the city's own price through world.quote (spread, tax, her purser, the stepped book), the
--               market's stock and press, the day's allowance, the BOUGHT event, and public.pay_city(BUY): her coin goes into the
--               city's purse, NONE IS MADE OR LOST (closed economy). In a savepoint: a refused buy (or no good that pays) leaves her
--               hold empty and her purse whole, and records why. Records {good, name, units, paid, port, sell_at, seconds, profit, fleet,
--               at} (or {good: null, why, at}) on players.first_cargo.
--   THE HOOK    cmd.found_house calls it after the founding (one hunk). Only the sign-up door: a merchant's founding, a restart and every
--               probe that calls public.new_house directly are untouched. The local world's boot (src/lib/db/localDb.ts) founds through
--               public.new_house and then calls the same load, as found_house does.
--   THE READ    world.first_cargo() (STABLE, authenticated): {on: false} dark; lit {on: true} and her record (good null: none). The client's
--               Trade opens ONCE on that good's best sale from her hold (world.best_sales' `on_board` row, the same read) while she
--               still carries it: a Sail & sell bill, the Prices press on it.
--   DECIDED BY DEFAULT (the owner may reverse):
--     1. A best sale, not a city request. A request is delivered only from the city's Requests face (cmd.fulfil), not from Trade's
--        Sell, so opening Trade on a request would lose its bonus or add presses; the best sale is the figure Trade already prints and
--        Sail & sell takes it in one press. Requests for the first cargo are the next slice if wanted.
--     2. Half her purse (first_cargo_purse_share 0.5), a trip of at most 3 real minutes (first_cargo_max_seconds 180): the first profit
--        is quick and she keeps working coin. Both are knobs.
--     3. No words: the hold, the bill and its figures say it (owner row 311: no guide text yet).
--   THREE KNOBS + THE SWITCH: first_cargo_enabled false, first_cargo_purse_share 0.5, first_cargo_max_seconds 180.
--   ONE COLUMN: public.players.first_cargo jsonb, null (no rewrite).
-- THE HUNKS (2, each once in its live body, each reversing): cmd.found_house (the call before its answer);
--   public.client_rpc_entry_points (the read, beside 0556's starter fleet rows).
-- NOT CHANGED: public.new_house, cmd.do_buy, world.best_sales, world.quote, public.pay_city, the request boards, the first voyages.
-- ROWS: none at rest. Lit, one sign-up: the buy's own rows (one ledger BUY, one treasury flow, one BOUGHT event, trade_daily, the market's
--   stock) + one players update. Sign-ups are a handful a month (0 in the 30 days to 2026-12-06).
-- budget: none (no table, no job, no cron, no index, no fillfactor or autovacuum setting; no reader added to any tick).
-- retention: none (no table; one nullable column on public.players).
-- LOCKS: ALTER TABLE public.players ADD COLUMN, nullable with no default (no rewrite; ACCESS EXCLUSIVE for an instant; lock_timeout 5 s);
--   CREATE FUNCTION x5; CREATE OR REPLACE x2 by hunks. TIME: a second or two (the probe). BUDGET: statement_timeout 60 s; fails above 45 s.
-- ALTERS LIVE PLAY only once lit: a 30-minute after-check (scripts/ops/harness/first-cargo/after-check-0569.sql; before: before-0569.sql).
-- ROLLBACK (forward, a draft): scripts/ops/harness/first-cargo/rollback-0569.md. QUICK: first_cargo_enabled false (a cargo bought stays hers).
-- SELF-ASSERT: the two hunks once and reversing, their grants and settings unmoved; no other function moved; no world_config row moved but
--   the four new; the cores server only, the read authenticated alone, registered and STABLE.
--   THE PROBE (rolled back): DARK a company founded at the door has an empty hold, her whole 40,000 and no record, and the read is {on:
--   false}. LIT a second company founded at the door holds ONE good, the units recorded, bought at Lisbon; her purse is her start less
--   exactly what she paid, at most half of it; her one BUY ledger row is that sum and, with the city purses lit, Lisbon's BUY flow from
--   her is the same sum (her own rows: the coin moved from her purse to the city, none made or lost); the read names the good and her
--   fleet; world.best_sales from her hold sells it at a gain; the load run again buys nothing more. Proof 272 plays the door and the read.
-- VERSION: 0569 (prod head 0567; 0568 is PR #971 and is deployed first. This file leans on nothing of 0568: its hunks are anchored on
--   rows of 0512 and 0556).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['cmd.found_house(text,text)', 'public.client_rpc_entry_points()'];
  c_new    constant text[] := array['public.first_cargo_on()', 'public.first_cargo_pick(uuid)', 'public.first_cargo_load(uuid)', 'world.first_cargo()'];
  c_knobs  constant text[] := array['first_cargo_enabled', 'first_cargo_purse_share', 'first_cargo_max_seconds'];
  c_dark   constant uuid := '00000000-0569-4000-8000-0000000000d1';
  c_lit    constant uuid := '00000000-0569-4000-8000-0000000000a1';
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
  v_start bigint;
  v_r     jsonb;
  v_rec   jsonb;
  v_pl    uuid;
  v_f     uuid;
  v_paid  bigint;
  v_flow  bigint;
  v_sale  jsonb;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from public.world_config c where c.key = any(c_knobs))
     or exists (select 1 from unnest(c_new) f where to_regprocedure(f) is not null)
     or exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'players' and c.column_name = 'first_cargo') then
    raise exception '0569 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_hunked || array['public.new_house(uuid,text,text,text,text,text,text,bigint,boolean)', 'world.best_sales(uuid,uuid)',
                                                    'cmd.do_buy(uuid,jsonb)', 'public.pay_city(uuid,uuid,text,bigint,uuid)', 'public.fleet_cargo_qty(uuid,text)',
                                                    'public.city_treasury_on()', 'public.current_player_id()', 'cmd.assume_identity(uuid)',
                                                    'world.starter_fleet(uuid)']) f
              where to_regprocedure(f) is null)
     or v_lis is null then
    raise exception '0569 refuses: the sign-up door (0512), the founding (0096), the best sales (0348), the one buy (0017), the city''s purse (0122), the starter fleet''s registry rows (0556) or Lisbon is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0569 (fn text primary key, def text) on commit drop;
  insert into pre_0569 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE SWITCH, TWO KNOBS, ONE COLUMN ──
  insert into public.world_config (key, value, description) values
    ('first_cargo_enabled', 'false'::jsonb,
     '0569: THE SWITCH (the owner''s). true: a company founded at cmd.found_house starts with one good of her founding city in her first ship''s hold, bought there at the city''s price out of her purse (cmd.do_buy: the coin goes to the city), the good whose best sale from there pays most for its cost within first_cargo_max_seconds (public.first_cargo_pick); world.first_cargo names it and her Trade opens once on its sale. false: nothing is bought and the read is {on: false}. false again is the rollback (a cargo bought stays hers).'),
    ('first_cargo_purse_share', '0.5'::jsonb,
     '0569: the share of her purse at founding the first cargo may cost (floor(purse x this)). 0.5: half of 40,000.'),
    ('first_cargo_max_seconds', '180'::jsonb,
     '0569: the longest trip, in real seconds, to the sale the first cargo is bought for (world.best_sales `seconds`). 180: three minutes.');
  alter table public.players add column first_cargo jsonb;
  comment on column public.players.first_cargo is
    '0569: her first cargo, once a company (public.first_cargo_load): {good, name, units, paid, port, sell_at, seconds, profit, fleet, at}, or {good: null, why, at} when none was bought. null: never run (dark, or founded before 0569, or not at the sign-up door).';

  -- ── 3. THE NEW FUNCTIONS ──
  execute $f$
create function public.first_cargo_on()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0569: THE SWITCH, read once: world_config first_cargo_enabled.
  select public.wc('first_cargo_enabled') = 'true'::jsonb
$body$
  $f$;

  execute $f$
create function public.first_cargo_pick(p_fleet uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0569: THE GOOD A NEW COMPANY'S FIRST CARGO IS. world.best_sales (0348, the one reading of "what sells best from here", for the CALLER's
-- fleet) at her port, cut to the sales that pay, of a good bought here, within first_cargo_max_seconds of real sailing; of those the
-- most profit for her budget (the sale's profit x least(1, budget / its cost)), then the shorter trip, then the code. {good, port (the
-- sale's), units (at the budget, whole), cost, profit (scaled), seconds}, or null when no sale pays. Writes nothing. Server only.
declare
  v_port   uuid;
  v_player uuid;
  v_budget numeric;
  v_pick   jsonb;
  v_scale  numeric;
begin
  select f.port_id, f.player_id into v_port, v_player from public.fleets f where f.id = p_fleet and f.status = 'DOCKED';
  if v_port is null then
    return null;
  end if;
  v_budget := floor((select p.ducats from public.players p where p.id = v_player) * public.wc_num('first_cargo_purse_share'));
  if v_budget is null or v_budget <= 0 then
    return null;
  end if;
  select s.value into v_pick
    from jsonb_array_elements(coalesce(world.best_sales(p_fleet, v_port) -> 'goods', '[]'::jsonb)) s
   where (s.value ->> 'pays')::boolean is true and s.value ->> 'basis' = 'capacity' and s.value ->> 'port' is not null
     and (s.value ->> 'units')::numeric >= 1 and (s.value ->> 'cost')::numeric > 0 and (s.value ->> 'profit')::numeric > 0
     and (s.value ->> 'seconds')::numeric <= public.wc_num('first_cargo_max_seconds')
     and floor((s.value ->> 'units')::numeric * least(1, v_budget / (s.value ->> 'cost')::numeric)) >= 1
   order by (s.value ->> 'profit')::numeric * least(1, v_budget / (s.value ->> 'cost')::numeric) desc,
            (s.value ->> 'seconds')::numeric, s.value ->> 'good'
   limit 1;
  if v_pick is null then
    return null;
  end if;
  v_scale := least(1, v_budget / (v_pick ->> 'cost')::numeric);
  return jsonb_build_object('good', v_pick ->> 'good', 'port', v_pick ->> 'port',
                            'units', floor((v_pick ->> 'units')::numeric * v_scale),
                            'cost', round((v_pick ->> 'cost')::numeric * v_scale),
                            'profit', round((v_pick ->> 'profit')::numeric * v_scale),
                            'seconds', (v_pick ->> 'seconds')::numeric);
end
$body$
  $f$;

  execute $f$
create function public.first_cargo_load(p_player uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0569: A NEW COMPANY'S FIRST CARGO, bought once. Dark: null, nothing written. Lit, for the CALLER's company (world.best_sales reads the
-- caller's own fleet) that is not a merchant and keeps ONE fleet, docked, and whose first cargo was never bought (players.first_cargo
-- null; her row is locked first): the good of public.first_cargo_pick, bought through cmd.do_buy, the one purchase every Buy press
-- runs: the city's price, its stock and press, the day's allowance, the BOUGHT event, and the coin paid INTO THE CITY'S PURSE
-- (public.pay_city, BUY: nothing is made or lost). In a savepoint: a refusal leaves her hold empty and her purse whole. Records what was
-- bought, or why nothing was, on players.first_cargo, and answers it. A second call answers the record and buys nothing. Server only:
-- cmd.found_house calls it after the founding; the local world's boot calls it after its own founding.
declare
  v_npc    boolean;
  v_has    jsonb;
  v_fleet  uuid;
  v_port   text;
  v_pick   jsonb;
  v_buy    jsonb;
  v_rec    jsonb;
begin
  if not public.first_cargo_on() then
    return null;
  end if;
  select p.is_npc, p.first_cargo into v_npc, v_has from public.players p where p.id = p_player for update;
  if not found or v_npc or v_has is not null then
    return v_has;
  end if;
  if public.current_player_id() is distinct from p_player
     or (select count(*) from public.fleets f where f.player_id = p_player) <> 1 then
    return null;
  end if;
  select f.id, pt.code into v_fleet, v_port
    from public.fleets f join public.ports pt on pt.id = f.port_id
   where f.player_id = p_player and f.status = 'DOCKED';
  if v_fleet is null then
    return null;
  end if;
  v_pick := public.first_cargo_pick(v_fleet);
  if v_pick is null then
    v_rec := jsonb_build_object('good', null, 'why', 'E_NO_GAIN', 'port', v_port, 'at', now());
  else
    begin
      v_buy := cmd.do_buy(v_fleet, jsonb_build_object('good', (select g.id from public.goods g where g.code = v_pick ->> 'good'),
                                                      'qty', (v_pick ->> 'units')::numeric));
      v_rec := jsonb_build_object('good', v_pick ->> 'good', 'name', (select g.name from public.goods g where g.code = v_pick ->> 'good'),
                                  'units', (v_buy ->> 'qty')::numeric, 'paid', round((v_buy ->> 'total')::numeric)::bigint,
                                  'port', v_port, 'sell_at', v_pick ->> 'port', 'seconds', (v_pick ->> 'seconds')::numeric,
                                  'profit', (v_pick ->> 'profit')::numeric, 'fleet', v_fleet, 'at', now());
    exception when others then
      v_rec := jsonb_build_object('good', null, 'why', coalesce(substring(sqlerrm from '^(E_[A-Z0-9_]+)'), 'E_REFUSED'), 'port', v_port, 'at', now());
    end;
  end if;
  update public.players set first_cargo = v_rec where id = p_player;
  return v_rec;
end
$body$
  $f$;

  execute $f$
create function world.first_cargo()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0569: the caller's first cargo. Dark: {on: false}. Lit: {on: true} and her record (public.first_cargo_load): {good, name, units, paid,
  -- port, sell_at, seconds, profit, fleet, at}; {good: null} when none was bought or she is not a company founded with it. What she
  -- still carries is her fleet's own (world.fleets); where it sells best now is world.best_sales'.
  select case when not public.first_cargo_on() then '{"on": false}'::jsonb
              else jsonb_build_object('on', true)
                   || coalesce((select p.first_cargo from public.players p where p.id = public.current_player_id()), '{"good": null}'::jsonb) end
$body$
  $f$;

  -- grants: the read to authenticated alone; the switch, the pick and the load server only (service_role too: the platform grants it
  -- execute on a new public function by default, 0459's first push)
  foreach v_def in array c_new loop
    if v_def like 'world.%' then
      execute format('revoke all on function %s from public, anon', v_def::regprocedure);
      execute format('grant execute on function %s to authenticated', v_def::regprocedure);
    else
      execute format('revoke all on function %s from public, anon, authenticated, service_role', v_def::regprocedure);
    end if;
  end loop;

  -- ── 4. THE HUNKS ──
  create temp table hunks_0569 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0569 values
  ('cmd.found_house(text,text)', 1,
$h$  return jsonb_build_object(
    'ok', true,
    'player_id', v_player,$h$,
$h$  -- 0569 (first_cargo_enabled; dark: nothing): her first ship sails loaded with one good of this city, bought at its price (public.first_cargo_load)
  perform public.first_cargo_load(v_player);

  return jsonb_build_object(
    'ok', true,
    'player_id', v_player,$h$),
  ('public.client_rpc_entry_points()', 1,
$h$      ('cmd',         'buy_starter_fleet',   'uuid'),$h$,
$h$      ('cmd',         'buy_starter_fleet',   'uuid'),
      -- 0569: a new company's first cargo (a read; {on: false} dark)
      ('world',       'first_cargo',         ''),$h$);

  for x in select distinct h.fn from hunks_0569 h loop
    v_pre := (select p.def from pre_0569 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0569 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0569 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0569 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0569 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0569 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 5. THE CATALOG ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0569 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0569 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if exists (select 1 from unnest(c_new) f
              where f like 'public.%' and (has_function_privilege('authenticated', f::regprocedure, 'execute') or has_function_privilege('anon', f::regprocedure, 'execute')
                                           or has_function_privilege('service_role', f::regprocedure, 'execute')))
     or has_function_privilege('anon', 'world.first_cargo()', 'execute') or not has_function_privilege('authenticated', 'world.first_cargo()', 'execute')
     or (select count(*) from public.client_rpc_entry_points() e
          where (e.schema_name, e.function_name) = ('world', 'first_cargo') and e.fn is not null) <> 1
     or (select p.provolatile from pg_proc p where p.oid = 'world.first_cargo()'::regprocedure) <> 's'
     or (select p.provolatile from pg_proc p where p.oid = 'public.first_cargo_pick(uuid)'::regprocedure) <> 's'
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0569 self-assert FAIL: a core is reachable by a client or service_role, the read is not authenticated alone and registered, or a read is not stable';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c
       where c.key <> all(c_knobs)) <> v_cfg_before
     or public.wc('first_cargo_enabled') <> 'false'::jsonb or public.first_cargo_on()
     or public.wc_num('first_cargo_purse_share') <> 0.5 or public.wc_num('first_cargo_max_seconds') <> 180 then
    raise exception '0569 self-assert FAIL: a world_config row this file does not name moved, or the switch is not dark at 0.5 and 180';
  end if;

  -- ── 6. THE PROBE: two companies of this file's own, founded at the sign-up door, rolled back ──
  begin
    -- (a) DARK: an empty hold, the whole purse, no record, the read {on: false}
    perform cmd.assume_identity(c_dark);
    v_r := cmd.found_house('Casa Vazia Seis', 'PRT');
    v_pl := (v_r ->> 'player_id')::uuid;
    select f.id into v_f from public.fleets f where f.player_id = v_pl;
    v_start := public.wc_int('starting_ducats');
    if (v_r ->> 'ok')::boolean is not true or v_f is null
       or exists (select 1 from public.ships s, jsonb_each(s.cargo) c where s.fleet_id = v_f and (c.value #>> '{}')::numeric > 0)
       or (select p.ducats from public.players p where p.id = v_pl) <> v_start
       or (select p.first_cargo from public.players p where p.id = v_pl) is not null
       or world.first_cargo() <> '{"on": false}'::jsonb
       or exists (select 1 from public.ledger l where l.player_id = v_pl and l.kind = 'BUY') then
      raise exception '0569 self-assert FAIL: dark, a company founded at the door was handed something: % / %', v_r, world.first_cargo();
    end if;

    -- (b) LIT: one good in her hold, bought at Lisbon at its price, paid into the city
    update public.world_config set value = 'true'::jsonb where key = 'first_cargo_enabled';
    perform cmd.assume_identity(c_lit);
    v_r := cmd.found_house('Casa Carga Seis', 'PRT');
    v_pl := (v_r ->> 'player_id')::uuid;
    select f.id into v_f from public.fleets f where f.player_id = v_pl;
    select p.first_cargo into v_rec from public.players p where p.id = v_pl;
    if (v_r ->> 'ok')::boolean is not true or v_f is null or v_rec is null then
      raise exception '0569 self-assert FAIL: lit, the door did not found her or wrote no record: % / %', v_r, v_rec;
    end if;
    if v_rec ->> 'good' is null then
      -- no sale from Lisbon paid within the knob's minutes in this world: nothing bought, the purse whole, the reason recorded
      if v_rec ->> 'why' is null or (select p.ducats from public.players p where p.id = v_pl) <> v_start
         or exists (select 1 from public.ledger l where l.player_id = v_pl and l.kind = 'BUY') then
        raise exception '0569 self-assert FAIL: lit with no cargo bought, the purse or the reason is wrong: %', v_rec;
      end if;
      v_note := format('lit at Lisbon nothing was bought (%s): her purse whole', v_rec ->> 'why');
    else
      v_paid := (v_rec ->> 'paid')::bigint;
      select coalesce(sum(t.ducats), 0) into v_flow from public.treasury_flows t where t.player_id = v_pl and t.port_id = v_lis and t.kind = 'BUY';
      v_sale := (select s.value from jsonb_array_elements(world.best_sales(v_f, v_lis) -> 'goods') s
                  where s.value ->> 'good' = v_rec ->> 'good' and s.value ->> 'basis' = 'on_board');
      if v_rec ->> 'port' <> 'LIS' or (v_rec ->> 'fleet')::uuid <> v_f or (v_rec ->> 'units')::numeric < 1 or v_paid <= 0
         or v_paid > floor(v_start * 0.5) + 1
         -- her hold: that good alone, the units recorded
         or public.fleet_cargo_qty(v_f, v_rec ->> 'good') <> (v_rec ->> 'units')::numeric
         or (select count(distinct c.key) from public.ships s, jsonb_each(s.cargo) c where s.fleet_id = v_f and (c.value #>> '{}')::numeric > 0) <> 1
         -- her purse: her start less exactly what she paid; one BUY row of that sum
         or (select p.ducats from public.players p where p.id = v_pl) <> v_start - v_paid
         or (select count(*) from public.ledger l where l.player_id = v_pl and l.kind = 'BUY') <> 1
         or (select l.ducats_delta from public.ledger l where l.player_id = v_pl and l.kind = 'BUY') <> -v_paid
         or (select count(*) from public.events e where e.player_id = v_pl and e.kind = 'BOUGHT') <> 1
         -- the city: lit purses, Lisbon's BUY flow from her is exactly what left her purse (her coin to the city, none made or lost); dark, none
         or v_flow <> (case when public.city_treasury_on() then v_paid else 0 end)
         -- the read, and the sale Trade opens on: from her hold it pays
         or world.first_cargo() ->> 'good' <> v_rec ->> 'good' or (world.first_cargo() ->> 'on')::boolean is not true
         or (world.first_cargo() ->> 'fleet')::uuid <> v_f
         or v_sale is null or (v_sale ->> 'pays')::boolean is not true or v_sale ->> 'port' is null then
        raise exception '0569 self-assert FAIL: lit, the first cargo is not one good bought at Lisbon at her coin''s cost into the city, or its sale does not pay: record % / sale % / flows %',
          v_rec, v_sale, v_flow;
      end if;
      -- once: the load again answers the record and buys nothing
      if public.first_cargo_load(v_pl) <> v_rec or (select count(*) from public.ledger l where l.player_id = v_pl and l.kind = 'BUY') <> 1 then
        raise exception '0569 self-assert FAIL: the load run again bought more';
      end if;
      v_note := format('lit at Lisbon: %s %s for %s of %s (her purse %s; the city %s), its best sale %s at %s in %s s for about +%s',
        v_rec ->> 'units', v_rec ->> 'good', v_paid, v_start, v_start - v_paid,
        case when public.city_treasury_on() then 'took it' else 'dark' end, v_rec ->> 'sell_at', v_sale ->> 'port', v_sale ->> 'seconds', v_sale ->> 'profit');
    end if;
    raise exception using errcode = 'ZX569', message = 'PROBE_ROLLBACK_0569';
  exception when sqlstate 'ZX569' then
    v_lived := true;
  end;
  if not v_lived or v_note not like 'lit at Lisbon%' then
    raise exception '0569 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.auth_uid in (c_dark, c_lit)) or exists (select 1 from public.players p where p.first_cargo is not null)
     or public.wc('first_cargo_enabled') <> 'false'::jsonb or public.current_player_id() is not null then
    raise exception '0569 self-assert FAIL: the probe left something behind';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0569 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0569 self-assert ok: A NEW COMPANY SAILS WITH HER FIRST CARGO (dark: first_cargo_enabled false, 0.5, 180). Two hunks once and reversing (cmd.found_house, public.client_rpc_entry_points); four functions, three knobs and players.first_cargo new; no other function, grant or knob moved. Probe (rolled back): dark nothing handed; %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0569;
  drop table pre_0569;
end $m$;
