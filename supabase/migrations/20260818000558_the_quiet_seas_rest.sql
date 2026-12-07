-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (dark: no fleet rests until the owner lights quiet_seas_enabled; the 14 companies closed here were never a player's)
-- 0558 - THE QUIET SEAS REST, AND THE TEST COMPANIES ARE CLOSED  (the resting DARK: quiet_seas_enabled false; the closing LIVE, once, here)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-07 (docs/OWNER_REQUESTS.md row 403): "Quiet seas = Rest them" (houses outside Europe stop sailing, their ports'
--   prices drift by a table, wake when those seas open); "Test companies = Retire" the 14 "Casa" fixtures as a Restart retires a company
--   (coin back to city purses). The audit: docs/design/gameplay-2026-12-07/systems-audit.md 2.1 and 3, change 10 (1,447 NPC companies for
--   one player who cannot leave Europe; the beat's p95 2.2 s; the database at two thirds of its budget).
-- WHAT SAYS THE OPPOSITE TODAY, NAMED: nothing reads the boundary (world_config seas_open_rung, 0541) for a merchant, a cargo ship, a pirate
--   or a navy ship: public.npc_tend_route plans and resumes every merchant, public.npc_waiting_queue asks every laid-up one, public.cargo_ships_load
--   loads every idle cargo ship, public.tick_pirates and public.tick_navy step every ship. They sail the 165 harbours no company can reach.
-- THE RULE, ONE PLACE (lit; dark every body answers as before this file):
--   public.quiet_seas_on()    THE SWITCH, read once: world_config quiet_seas_enabled.
--   public.quiet_ports()      THE QUIET HARBOURS: every harbour whose own sea (its self row in public.sea_leg_asks, the first zone's
--                             public.sea_zones.title_min: the rung 0541 judges by) is above the highest rung open to a company
--                             (public.sea_open_rung()). Dark, or no boundary (the knob at the top rung): none. Raising the knob opens them.
--   public.quiet_houses()     the merchant houses whose home harbour (public.npc_houses.home_port_id) is quiet.
--   public.port_quiet(port)   is this harbour quiet.
--   public.fleet_home(fleet)  an NPC fleet's home: a merchant's house's home harbour; a navy ship's station; a
--                             pirate's home; a cargo ship's home. A company's fleet: null.
--   public.fleet_rests(fleet) THE ONE ANSWER: her home is quiet. A company's fleet never rests. A merchant of an OPEN home whose route calls
--                             at a quiet harbour does NOT rest (decided by default: Europe's far traders keep bringing far goods to Europe).
-- WHO RESTS, AND HOW (one hunk each):
--   public.npc_tend_route     a resting merchant is laid up (the route's own pause 'laid_up': public.fleet_census reads her laid_up, as every
--                             face does); at sea she finishes her leg and lies in port. Nothing is planned, started, resumed, towed or cleared.
--   public.npc_waiting_queue  a resting merchant is not in the line of the laid-up merchants to be asked (no plan a minute for her).
--   public.tick_reconcile     a resting merchant already laid up is not walked by the hourly upkeep (no quay, no transaction).
--   public.cargo_ships_load   a resting cargo ship takes no load. public.cargo_ship_step: idle at home she is not sent to a new home.
--                             A cargo ship away with funds aboard finishes her circuit and comes home first (no coin is left at sea).
--   public.tick_pirates, public.tick_navy   a resting ship in harbour takes no step (no cruise, no patrol, no hunt, no raid from her).
--   WAKING: nothing is stored about the rest but the merchant's ordinary 'laid_up' pause. When seas_open_rung rises (or the switch goes
--   off) public.quiet_ports() no longer names her home: she is in the waiting line again and is asked as any laid-up merchant; a cargo,
--   pirate or navy ship takes her next step.
-- THE PRICES OF A QUIET HARBOUR: moved by the table already in place, public.tick_market_drift (the drift job): the price's own drift
--   eases to 0 (drift_theta, drift_sigma, drift_clamp), stock regenerates to its target at the harbour's rate (public.restock_rate,
--   stock_regen_fraction), a glut halves (glut_half_life_hours). No trade is needed for any of it and this file changes none of it
--   (proof 261 plays a quiet harbour nobody trades at).
-- THE TEST COMPANIES (run once, here, on real rows): the 14 "Casa ..." probe houses on prod, by id, each checked again by the rule before
--   it is touched: not an NPC, not closed, named "Casa ...", made 2026-08-30..2026-10-25, and NO ACCOUNT behind it (no auth.users row for
--   its auth_uid: nobody can sign in as it; the one active company and the four sign-ups all have one). Closed by public.company_retire
--   (0509, THE one way a company closes: what a Restart does): purse to her capital's purse (Lisbon), fleets and ships off the seas,
--   players / ledger / events / company_retirements kept. PROD BEFORE (read 2026-12-07, scripts/ops/harness/quiet-seas/companies.sql):
--     Casa do Cais 50,855; Casa Obra 37,500; Casa Ferro 40,000; Casa Registro 39,625; Casa Almacen 144,775; Casa Estaleiro 235,000;
--     Casa Estalagem 232,750; Casa Velame 40,000; Casa Canhao 40,000; Casa da Conta 39,985; Casa do Azeite 40,000; Casa dos Livros 40,255;
--     Casa do Manifesto 39,505; Casa do Segundo 0224 44,725. 14 companies, 14 fleets (all in port), 17 ships, 1,064,975 coin, no escrow,
--     no shares, no debt, no contract, no refusal; heir Lisbon for all.
--   EXPECTED WRITES ON PROD: 14 players rows closed, 14 fleets and 17 ships deleted with their own rows, 14 COMPANY_CLOSED events, 14
--   ledger rows, 14 treasury_flows rows, 14 company_retirements rows. In a world without those ids (the chain from zero, a browser's
--   world: their probe houses have other ids and are kept, the proofs use them) nothing is closed.
-- NOT CHANGED: any knob but the new switch; seas_open_rung; any price rule; a company's fleet; a merchant of an open home; the fight.
-- NOT DONE (later slices of change 10): raids nobody can see fought in one step; the houses' hourly investment and gifts while resting.
-- ROWS: one world_config row. 0 new rows a minute. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOAD (lit, prod 2026-12-07, scripts/ops/harness/quiet-seas/load.sql): 481 of 885 merchants (474 of 869 houses), 53 of 100 cargo ships,
--   116 of 119 pirates and 67 of 84 navy ships have a quiet home: 717 of 1,188 NPC fleets, 578 of the 951 at sea, stop sailing. The line
--   of laid-up merchants asked every minute loses 56 of its 108. Added: one anti-join in the waiting line (474 houses, hashed), one
--   function call a pirate, navy ship (a minute) and merchant (an hour).
-- LOCKS: one INSERT (world_config); CREATE FUNCTION x6; CREATE OR REPLACE x7 by hunks; the 14 companies' rows and their fleets (never the
--   quay). No big update: nothing to batch. TIME: about a second. BUDGET: statement_timeout 60 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward, owner only): QUICK, quiet_seas_enabled false: every fleet is asked again at once. FULL:
--   scripts/ops/harness/quiet-seas/rollback-0558.md (the draft). A closed company is not re-opened.
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the hunked bodies' grants and meta unmoved; six new functions STABLE,
--   server only; one knob added, no other moved. THE PROBE (rolled back by a raised sentinel; its own company): dark nothing is quiet and
--   nobody rests; lit the quiet harbours are exactly those above the knob (Lisbon open, Acapulco quiet), the resting merchants exactly
--   those of a quiet house, the waiting line exactly itself less the resting, a company's fleet never; the knob at the top rung, nothing
--   is quiet; a company closed by public.company_retire leaves her purse in her capital to the coin, the world's total unmoved, her row
--   kept. THE CLOSING: every company found by id passes the rule or the file refuses; the coin that left them is the coin the cities
--   booked; the world's total is unmoved.
-- AFTER: scripts/ops/harness/quiet-seas/after-check.sql. Lighting the switch alters live play: its own 30-minute window.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.npc_tend_route(timestamp with time zone,uuid,uuid,bigint)', 'public.npc_waiting_queue(timestamp with time zone)',
                                    'public.tick_reconcile(boolean)', 'public.cargo_ships_load(jsonb)', 'public.cargo_ship_step(uuid,timestamp with time zone)',
                                    'public.tick_pirates(timestamp with time zone)', 'public.tick_navy(timestamp with time zone,uuid)'];
  c_new    constant text[] := array['public.quiet_seas_on()', 'public.quiet_ports()', 'public.quiet_houses()', 'public.port_quiet(uuid)',
                                    'public.fleet_home(uuid)', 'public.fleet_rests(uuid)'];
  c_uid    constant uuid := '00000000-0558-4000-8000-000000000001';
  -- THE 14 TEST COMPANIES, by their id on prod (read 2026-12-07). No other world has these ids.
  c_fixtures constant uuid[] := array[
    '064b8bfd-f819-45b0-a7fd-7569f5bdbd71',   -- Casa do Cais
    '5319b578-1e92-49a1-9831-956f16aabde8',   -- Casa Obra
    '09af2440-e2d4-4b3d-8caa-dc93b1eb0831',   -- Casa Ferro
    '3197ed35-4528-49ff-944e-eedec65fb3b1',   -- Casa Registro
    '6528481e-9f84-42bc-bbe4-b1fad0141617',   -- Casa Almacen
    'b6c78654-78fa-49cd-97bc-210d97e523d2',   -- Casa Estaleiro
    'cbf85db2-72b6-49f8-8636-5224015ba774',   -- Casa Estalagem
    'db25f3f1-513a-41d0-8df8-e3042fc3a677',   -- Casa Velame
    '4ae0e132-d895-41de-8c76-23a62fe05038',   -- Casa Canhao
    'f193d316-9771-44bd-9e51-423ef733aea2',   -- Casa da Conta
    '8d20db47-f220-4f21-9122-3250b3935fb7',   -- Casa do Azeite
    '92a81254-965a-4036-a70f-948ff8d29ebd',   -- Casa dos Livros
    '8a231934-395f-4f8c-a508-3cc1ec0b079f',   -- Casa do Manifesto
    'e97b40c0-1e5c-4c3a-b814-4945fb3dd2e1'    -- Casa do Segundo 0224
  ]::uuid[];
  v_t0         timestamptz := clock_timestamp();
  x            record;
  r            record;
  v_def        text;
  v_pre        text;
  v_old        text;
  v_new        text;
  v_n          int;
  v_fn_before  text;
  v_meta       text;
  v_cfg_before text;
  v_lived      boolean := false;
  v_top        int;
  v_lis        uuid := (select p.id from public.ports p where p.code = 'LIS');
  v_aca        uuid := (select p.id from public.ports p where p.code = 'ACA');
  v_q0         int;
  v_quiet      int;
  v_rest       int;
  v_laid       int;
  v_me         uuid;
  v_fl         uuid;
  v_heir       uuid;
  v_purse      bigint;
  v_tot0       bigint;
  v_city0      bigint;
  v_res        jsonb;
  v_fx_n       int;
  v_fx_coin    bigint := 0;
  v_fx_paid    bigint := 0;
  v_fx_flow0   bigint := 0;
  v_fx_fleets  int := 0;
  v_fx_ships   int := 0;
  v_note       text := '';
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from public.world_config where key = 'quiet_seas_enabled')
     or exists (select 1 from unnest(c_new) u(q) where to_regprocedure(u.q) is not null) then
    raise exception '0558 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_hunked) u(q) where to_regprocedure(u.q) is null)
     or to_regprocedure('public.sea_open_rung(boolean)') is null or to_regprocedure('public.company_retire(uuid,timestamp with time zone)') is null
     or to_regprocedure('public.company_heir(uuid)') is null
     or to_regprocedure('world.stats_now()') is null or to_regprocedure('public.treasury_balance(uuid)') is null then
    raise exception '0558 refuses: the boundary (0541), the closing of a company (0509) or a body it cuts is not in this world';
  end if;
  select max(z.title_min) into v_top from public.sea_zones z;
  if v_lis is null or v_aca is null or v_top is null
     or (select z.title_min from public.sea_leg_asks a join public.sea_zones z on z.code = a.zones[1] where a.from_port = v_lis and a.to_port = v_lis) <> 1
     or (select z.title_min from public.sea_leg_asks a join public.sea_zones z on z.code = a.zones[1] where a.from_port = v_aca and a.to_port = v_aca) <= 1 then
    raise exception '0558 refuses: the seas are not the rungs this file was written on (Lisbon on the first, Acapulco above it)';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0558 (fn text primary key, def text) on commit drop;
  insert into pre_0558 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE KNOB ──
  insert into public.world_config (key, value, description) values
    ('quiet_seas_enabled', 'false'::jsonb,
     '0558: THE SWITCH (the owner''s). true: an NPC fleet whose home harbour lies in a sea above seas_open_rung rests (public.fleet_rests): a merchant is laid up and not asked, a cargo ship takes no load, a pirate or navy ship takes no step. Their harbours'' prices move by the drift job alone. They wake when seas_open_rung rises or this goes false. false: every fleet as before 0558.');

  -- ── 3. THE NEW BODIES ──
  execute $f$
create function public.quiet_seas_on()
returns boolean
language sql
stable
as $body$
  -- 0558: THE SWITCH, read once: world_config quiet_seas_enabled. Plain SQL (no definer, no SET): inlined into its callers, as 0542's readers are.
  select coalesce((select c.value = 'true'::jsonb from public.world_config c where c.key = 'quiet_seas_enabled'), false)
$body$
  $f$;

  execute $f$
create function public.quiet_ports()
returns table (port_id uuid)
language sql
stable
as $body$
  -- 0558: THE QUIET HARBOURS, the one list: every harbour whose own sea (its self row in public.sea_leg_asks; the first zone's rung, the reading
  -- 0541 judges by) is above the highest rung open to a company (public.sea_open_rung(): null when there is no boundary, and then none is quiet).
  -- Dark (public.quiet_seas_on): none. Plain SQL, inlined: its callers join it as a set.
  select a.from_port
    from public.sea_leg_asks a
    join public.sea_zones z on z.code = a.zones[1]
   where a.from_port = a.to_port
     and public.quiet_seas_on()
     and z.title_min > public.sea_open_rung()
$body$
  $f$;

  execute $f$
create function public.quiet_houses()
returns table (player_id uuid)
language sql
stable
as $body$
  -- 0558: THE MERCHANT HOUSES THAT REST: their home harbour is quiet (public.quiet_ports). Plain SQL, inlined: public.npc_waiting_queue and
  -- public.tick_reconcile join it as a set (one hashed read of the houses, not a call a merchant).
  select h.player_id from public.npc_houses h join public.quiet_ports() q on q.port_id = h.home_port_id
$body$
  $f$;

  execute $f$
create function public.port_quiet(p_port uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0558: is this harbour quiet (public.quiet_ports, the one list). Null or unknown: false.
  select exists (select 1 from public.quiet_ports() q where q.port_id = p_port)
$body$
  $f$;

  execute $f$
create function public.fleet_home(p_fleet uuid)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0558: AN NPC FLEET'S HOME HARBOUR, by her kind (public.fleet_census's order): a merchant's house's home; a navy ship's station;
  -- a pirate's home; a cargo ship's home. A company's fleet, or no such fleet: null.
  select coalesce(
    (select h.home_port_id from public.npc_fleets nf join public.npc_houses h on h.player_id = nf.player_id where nf.fleet_id = p_fleet),
    (select n.station_port from public.navy_ships n where n.fleet_id = p_fleet),
    (select p.home_port from public.pirate_ships p where p.fleet_id = p_fleet),
    (select c.home_port_id from public.cargo_ships c where c.fleet_id = p_fleet))
$body$
  $f$;

  execute $f$
create function public.fleet_rests(p_fleet uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0558: THE ONE ANSWER TO "DOES THIS FLEET REST": her home (public.fleet_home) is a quiet harbour (public.port_quiet). Dark: false, and
  -- her home is not read. A company's fleet has no such home and never rests.
  select case when public.quiet_seas_on() then public.port_quiet(public.fleet_home(p_fleet)) else false end
$body$
  $f$;

  for x in select u.q from unnest(c_new) u(q) loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', x.q);
  end loop;
  comment on function public.quiet_seas_on() is '0558: THE SWITCH, read once: world_config quiet_seas_enabled.';
  comment on function public.quiet_ports() is '0558: the quiet harbours, the one list: a harbour whose own sea is above seas_open_rung, while quiet_seas_enabled. Dark or no boundary: none.';
  comment on function public.quiet_houses() is '0558: the merchant houses whose home harbour is quiet (public.quiet_ports).';
  comment on function public.port_quiet(uuid) is '0558: is this harbour quiet (public.quiet_ports).';
  comment on function public.fleet_home(uuid) is '0558: an NPC fleet''s home harbour by her kind (merchant, navy, pirate, cargo); a company''s fleet: null.';
  comment on function public.fleet_rests(uuid) is
    '0558: THE one answer to whether an NPC fleet rests: her home is a quiet harbour. Read by the merchants'' upkeep, the cargo load and step, and the pirate and navy jobs. A company''s fleet never rests.';

  -- ── 4. THE HUNKS ──
  create temp table hunks_0558 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0558 values
  ('public.npc_tend_route(timestamp with time zone,uuid,uuid,bigint)', 1,
$h$      -- 0152: A WRECK IN PORT IS TOWED (owner default, 2026-10-17) through public.tow_for — THE tow,
$h$,
$h$      -- 0558 (quiet_seas_enabled): HER HOME LIES IN A SEA NO COMPANY MAY SAIL (public.fleet_rests): SHE RESTS. A route that runs is laid up
      -- ('laid_up', the pause every face reads through public.fleet_census; at sea she finishes her leg and lies in port). Nothing is planned,
      -- started, resumed, towed or cleared, and public.npc_waiting_queue does not ask her. When her sea opens she is in that line again.
      if public.fleet_rests(r.fleet_id) then
        if v_plan_pass or v_clear_pass then continue; end if;
        if sr.fleet_id is not null and sr.paused_reason is null then
          perform cmd.standing_route_pause_for(sr.player_id, sr.id, true, 'laid_up', 'Her seas are quiet.');
        end if;
        continue;
      end if;

      -- 0152: A WRECK IN PORT IS TOWED (owner default, 2026-10-17) through public.tow_for — THE tow,
$h$),
  ('public.npc_waiting_queue(timestamp with time zone)', 1,
$h$   where sr.paused_reason = 'laid_up'
$h$,
$h$   where sr.paused_reason = 'laid_up'
     -- 0558 (quiet_seas_enabled): a merchant whose house rests (public.quiet_houses) is not in the line: nobody asks her until her sea opens
     and not exists (select 1 from public.quiet_houses() qh where qh.player_id = sr.player_id)
$h$),
  ('public.tick_reconcile(boolean)', 1,
$h$    v_wait := array(select q.route_id from public.npc_waiting_queue(v_now) q where not q.overdue);   -- 0182
$h$,
$h$    v_wait := array(select q.route_id from public.npc_waiting_queue(v_now) q where not q.overdue);   -- 0182
    -- 0558 (quiet_seas_enabled): a resting merchant already laid up is not walked either (no quay, no transaction): counted waiting, as they are
    v_wait := v_wait || array(select sr.id from public.standing_routes sr join public.quiet_houses() qh on qh.player_id = sr.player_id
                               where sr.paused_reason = 'laid_up');
$h$),
  ('public.cargo_ships_load(jsonb)', 1,
$h$       and not exists (select 1 from public.cargo_ship_aboard(c.fleet_id))
       and exists (select 1 from public.cargo_circuit_legs l
$h$,
$h$       and not exists (select 1 from public.cargo_ship_aboard(c.fleet_id))
       and not public.fleet_rests(c.fleet_id)   -- 0558 (quiet_seas_enabled): a ship whose home is quiet takes no load
       and exists (select 1 from public.cargo_circuit_legs l
$h$),
  ('public.cargo_ship_step(uuid,timestamp with time zone)', 1,
$h$        return 'IDLE';   -- 0437: a surplus ship idle at home waits for the retire; she is never sent off to a new home first
      end if;
$h$,
$h$        return 'IDLE';   -- 0437: a surplus ship idle at home waits for the retire; she is never sent off to a new home first
      end if;
      if public.fleet_rests(p_fleet) then
        return 'IDLE';   -- 0558 (quiet_seas_enabled): idle at a quiet home she rests there: no new home, and no load is given her (public.cargo_ships_load)
      end if;
$h$),
  ('public.tick_pirates(timestamp with time zone)', 1,
$h$            where f.status <> 'SAILING' and (f.ready_at is null or f.ready_at <= p_now)
            order by (n.ord + v_turn) % greatest(1, v_max), n.ord loop
$h$,
$h$            where f.status <> 'SAILING' and (f.ready_at is null or f.ready_at <= p_now)
              and not public.fleet_rests(n.fleet_id)   -- 0558 (quiet_seas_enabled): a ship whose home is quiet takes no step: she lies in harbour
            order by (n.ord + v_turn) % greatest(1, v_max), n.ord loop
$h$),
  ('public.tick_navy(timestamp with time zone,uuid)', 1,
$h$            where f.status <> 'SAILING' and (f.ready_at is null or f.ready_at <= p_now) and (p_only_nation is null or n.nation_id = p_only_nation)
$h$,
$h$            where f.status <> 'SAILING' and (f.ready_at is null or f.ready_at <= p_now) and (p_only_nation is null or n.nation_id = p_only_nation)
              and not public.fleet_rests(n.fleet_id)   -- 0558 (quiet_seas_enabled): a ship whose station is quiet takes no step: she lies in harbour
$h$);

  for x in select distinct h.fn from hunks_0558 h loop
    v_pre := (select p.def from pre_0558 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0558 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0558 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0558 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0558 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0558 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the knob ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_new) u(q)))) <> v_fn_before then
    raise exception '0558 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0558 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if exists (select 1 from unnest(c_new) u(q)
              where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                 or has_function_privilege('service_role', u.q::regprocedure, 'execute'))
     or (select count(*) from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_new) u(q))) and p.provolatile = 's') <> 6
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0558 self-assert FAIL: a new function is reachable by a client or service_role, or is not STABLE';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
        from public.world_config c where c.key <> 'quiet_seas_enabled') <> v_cfg_before
     or public.wc('quiet_seas_enabled') is distinct from 'false'::jsonb or public.quiet_seas_on() then
    raise exception '0558 self-assert FAIL: a knob other than the new one moved, or the switch is not false';
  end if;

  -- ── 6. THE PROBE, rolled back by a raised sentinel (its own company; every other row only read) ──
  begin
    -- (a) DARK: nothing is quiet, nobody rests, the waiting line is what it is
    if exists (select 1 from public.quiet_ports()) or exists (select 1 from public.quiet_houses())
       or public.port_quiet(v_aca) or exists (select 1 from public.npc_fleets nf where public.fleet_rests(nf.fleet_id)) then
      raise exception '0558 self-assert FAIL: dark, a harbour is quiet or a fleet rests';
    end if;
    select count(*) into v_q0 from public.npc_waiting_queue(now());

    -- (b) LIT, the boundary at the first rung: the quiet harbours are exactly those above it
    update public.world_config set value = 'true'::jsonb where key = 'quiet_seas_enabled';
    update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
    select count(*) into v_quiet from public.quiet_ports();
    if v_quiet = 0
       or v_quiet <> (select count(*) from public.sea_leg_asks a join public.sea_zones z on z.code = a.zones[1] where a.from_port = a.to_port and z.title_min > 1)
       or public.port_quiet(v_lis) or not public.port_quiet(v_aca) or public.port_quiet(null) then
      raise exception '0558 self-assert FAIL: lit, the quiet harbours are not those above the first rung (% quiet; Lisbon %, Acapulco %)',
        v_quiet, public.port_quiet(v_lis), public.port_quiet(v_aca);
    end if;
    -- the resting merchants are exactly those of a quiet house; the line is itself less the resting
    select count(*) into v_rest from public.npc_fleets nf where public.fleet_rests(nf.fleet_id);
    if v_rest <> (select count(*) from public.npc_fleets nf join public.npc_houses h on h.player_id = nf.player_id
                    join public.sea_leg_asks a on a.from_port = h.home_port_id and a.to_port = a.from_port
                    join public.sea_zones z on z.code = a.zones[1] where z.title_min > 1)
       or v_rest <> (select count(*) from public.npc_fleets nf join public.quiet_houses() q on q.player_id = nf.player_id) then
      raise exception '0558 self-assert FAIL: lit, the resting merchants are not those of a quiet house (% rest)', v_rest;
    end if;
    select count(*) into v_laid
      from public.npc_tend_roster() ro join public.standing_routes sr on sr.id = ro.route_id join public.quiet_houses() q on q.player_id = sr.player_id
     where sr.paused_reason = 'laid_up';
    if (select count(*) from public.npc_waiting_queue(now())) <> v_q0 - v_laid
       or exists (select 1 from public.npc_waiting_queue(now()) w where public.fleet_rests(w.fleet_id)) then
      raise exception '0558 self-assert FAIL: lit, the waiting line is not itself less the resting (% dark, % resting laid up, % lit)',
        v_q0, v_laid, (select count(*) from public.npc_waiting_queue(now()));
    end if;
    -- a company's fleet never rests, wherever she is from
    v_me := public.new_house(c_uid, 'Casa da Prova 0558', 'PRT');
    select f.id into v_fl from public.fleets f where f.player_id = v_me;
    if v_fl is null or public.fleet_home(v_fl) is not null or public.fleet_rests(v_fl) then
      raise exception '0558 self-assert FAIL: a company''s fleet has a home to rest at';
    end if;
    -- (c) LIT, NO BOUNDARY (the knob at the top rung): nothing is quiet, the line is whole: they wake by the knob alone
    update public.world_config set value = to_jsonb(v_top) where key = 'seas_open_rung';
    if exists (select 1 from public.quiet_ports()) or exists (select 1 from public.npc_fleets nf where public.fleet_rests(nf.fleet_id))
       or (select count(*) from public.npc_waiting_queue(now())) <> v_q0 then
      raise exception '0558 self-assert FAIL: with no boundary a harbour is still quiet';
    end if;
    -- (d) LIT, the boundary at the second rung: fewer harbours are quiet than at the first, and Lisbon is still open
    update public.world_config set value = '2'::jsonb where key = 'seas_open_rung';
    if (select count(*) from public.quiet_ports()) >= v_quiet or public.port_quiet(v_lis) then
      raise exception '0558 self-assert FAIL: raising the boundary opened no harbour';
    end if;

    -- (e) A COMPANY CLOSED AS A RESTART CLOSES ONE (public.company_retire): her purse in her capital to the coin, the world's total unmoved, her row kept
    perform public.credit(v_me, 'PREMIUM', 1234);
    v_heir := public.company_heir(v_me);
    v_purse := (select p.ducats from public.players p where p.id = v_me);
    v_tot0 := (world.stats_now()->>'total')::bigint;
    v_city0 := coalesce((select sum(f.ducats) from public.treasury_flows f where f.player_id = v_me and f.kind = 'COMPANY_CLOSED'), 0);
    v_res := public.company_retire(v_me, now());
    if v_heir is null or v_purse <= 0 or (v_res->>'ducats')::bigint <> v_purse or (v_res->>'fleets')::int <> 1
       or (select p.ducats from public.players p where p.id = v_me) <> 0
       or not exists (select 1 from public.players p where p.id = v_me and p.retired_at is not null and p.auth_uid is null)
       or exists (select 1 from public.fleets f where f.player_id = v_me) or exists (select 1 from public.ships s where s.player_id = v_me)
       or not exists (select 1 from public.company_retirements c where c.player_id = v_me and c.company_name = 'Casa da Prova 0558')
       or coalesce((select sum(f.ducats) from public.treasury_flows f where f.player_id = v_me and f.kind = 'COMPANY_CLOSED' and f.port_id = v_heir), 0) - v_city0 <> v_purse
       or (world.stats_now()->>'total')::bigint <> v_tot0 then
      raise exception '0558 self-assert FAIL: a closed company''s coin is not in her capital, or the world''s total moved (purse %, receipt %, total % -> %)',
        v_purse, v_res, v_tot0, world.stats_now()->>'total';
    end if;
    v_note := format('probe: %s harbours quiet at the first rung, %s merchants rest, the line %s less %s; a company of %s closed into her capital, the total unmoved', v_quiet, v_rest, v_q0, v_laid, v_purse);
    raise exception using errcode = 'ZX558', message = 'PROBE_ROLLBACK_0558';
  exception when sqlstate 'ZX558' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0558 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name = 'Casa da Prova 0558' or p.auth_uid = c_uid)
     or public.wc('quiet_seas_enabled') is distinct from 'false'::jsonb
     or (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
           from public.world_config c where c.key <> 'quiet_seas_enabled') <> v_cfg_before then
    raise exception '0558 self-assert FAIL: the probe left something behind';
  end if;

  -- ── 7. THE TEST COMPANIES ARE CLOSED (once, here; only in the world that holds these ids) ──
  select count(*) into v_fx_n from public.players p where p.id = any (c_fixtures);
  if v_fx_n > 0 then
    -- THE RULE, row by row, before anything is touched: all 14, none an NPC, none closed, each named "Casa ...", made in the window, and
    -- no account behind it (nobody can sign in as it). One that fails refuses the whole file.
    if v_fx_n <> cardinality(c_fixtures)
       or exists (select 1 from public.players p
                   where p.id = any (c_fixtures)
                     and not (not p.is_npc and p.retired_at is null and p.company_name like 'Casa %'
                              and p.created_at >= '2026-08-30'::timestamptz and p.created_at < '2026-10-26'::timestamptz
                              and not exists (select 1 from auth.users u where u.id = p.auth_uid))) then
      raise exception '0558 refuses: a test company is not what it was when this file was written (% of % found): %', v_fx_n, cardinality(c_fixtures),
        (select string_agg(p.company_name, ', ' order by p.created_at) from public.players p
          where p.id = any (c_fixtures)
            and not (not p.is_npc and p.retired_at is null and p.company_name like 'Casa %'
                     and p.created_at >= '2026-08-30'::timestamptz and p.created_at < '2026-10-26'::timestamptz
                     and not exists (select 1 from auth.users u where u.id = p.auth_uid)));
    end if;
    select coalesce(sum(p.ducats), 0) into v_fx_coin from public.players p where p.id = any (c_fixtures);
    select count(*) into v_fx_fleets from public.fleets f where f.player_id = any (c_fixtures);
    select count(*) into v_fx_ships from public.ships s where s.player_id = any (c_fixtures);
    v_fx_flow0 := coalesce((select sum(f.ducats) from public.treasury_flows f where f.player_id = any (c_fixtures) and f.kind = 'COMPANY_CLOSED'), 0);
    v_tot0 := (world.stats_now()->>'total')::bigint;
    for r in select p.id, p.company_name from public.players p where p.id = any (c_fixtures) order by p.created_at, p.id loop
      v_res := public.company_retire(r.id, now());   -- a company in battle or busy raises, and the whole file with it
      -- what left her: her purse at the close; what joined it first (set-aside dividends, a request's escrow) and what it paid (debts) are in her receipt
      v_fx_paid := v_fx_paid + (v_res->>'ducats')::bigint;
      v_fx_coin := v_fx_coin + coalesce((v_res->>'dividends')::bigint, 0) + coalesce((v_res->>'requests')::bigint, 0) - coalesce((v_res->>'debts_paid')::bigint, 0);
    end loop;
    if v_fx_paid <> v_fx_coin
       or coalesce((select sum(f.ducats) from public.treasury_flows f where f.player_id = any (c_fixtures) and f.kind = 'COMPANY_CLOSED'), 0) - v_fx_flow0 <> v_fx_paid
       or exists (select 1 from public.players p where p.id = any (c_fixtures) and (p.ducats <> 0 or p.retired_at is null or p.auth_uid is not null))
       or exists (select 1 from public.fleets f where f.player_id = any (c_fixtures)) or exists (select 1 from public.ships s where s.player_id = any (c_fixtures))
       or (select count(*) from public.company_retirements c where c.player_id = any (c_fixtures)) <> cardinality(c_fixtures)
       or (select count(*) from public.players p where p.id = any (c_fixtures)) <> cardinality(c_fixtures) then
      raise exception '0558 self-assert FAIL: the test companies'' coin is not in the cities to the coin (% held, % booked), or a row was left or lost', v_fx_coin, v_fx_paid;
    end if;
    if (world.stats_now()->>'total')::bigint <> v_tot0 then
      raise exception '0558 self-assert FAIL: the world''s coin moved while the test companies closed: % before, % after', v_tot0, world.stats_now()->>'total';
    end if;
  end if;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0558 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0558 self-assert ok: THE QUIET SEAS REST (dark). Seven hunks once and reversing; six new functions STABLE and server only; no other function or knob moved; %. TEST COMPANIES CLOSED: % (% fleets, % ships, % coin into the cities, the world''s total unmoved). % ms.',
    v_note, v_fx_n, v_fx_fleets, v_fx_ships, v_fx_paid, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0558;
  drop table pre_0558;
end $m$;
