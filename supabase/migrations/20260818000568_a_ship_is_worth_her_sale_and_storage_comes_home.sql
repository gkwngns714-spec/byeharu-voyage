-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (the Cargo tab says both when it lands; bring home is dark until the owner lights bring_home_enabled)
-- 0568 - A SHIP IS WORTH WHAT SHE WOULD SELL FOR, AND A STORAGE COMES HOME AT ONE PRESS
--        (the worth: a figure of the read world.cargo, no switch. Bring home: dark, the owner's switch bring_home_enabled, false)
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-08 (row 408, choosing among options): "Ship worth = what she would sell for (half build price less wear)" and
--   "Extras = Bring home from any city (one-press job fetching Storage goods to HQ)".
-- WHAT WAS THERE (head 0562): world.cargo() counts each hull at her class's build price (public.ship_classes.build_cost), new or worn.
--   No door in the game sells a hull, so no sale price of a ship existed. Goods in a Storage away from home come home only by hand:
--   SAIL there, TAKE each good, SAIL home, STORE each good. The standing jobs (0481) carry a bought good home (0492, `fixed` ending
--   `store`) and the Land's output to a yard (`land`), never what already lies in a Storage.
-- WHAT:
--   1. THE WORTH. public.ship_sale_value(ship) is THE ONE PRICE A HULL WOULD SELL FOR: half her class's build price, times her hull
--      (ships.durability over her own rolled full hull, public.ship_base, the full mark a repair mends to: public.fleet_repair_due),
--      held to 0..1, rounded to the coin. A new barca reads 30,000; at half her hull 15,000; a wreck 0. world.cargo() reads it once a
--      hull (four hunks): `worth.ships`, each fleet's `ships_worth` and `worth.total` follow. Nothing else of the read moves. No door
--      sells a hull yet; one that does asks this function.
--   2. BRING HOME (dark). A new kind of THE STANDING FLEET JOB of 0481 (public.fleet_jobs, its one writer public.fleet_job_set_for,
--      its one plan public.fleet_job_plan, its one tick, its one open): `fetch`, settings {from, to, end: store, times: 1, left: 1}.
--      No second job system, no new table, no cron job, no new order verb. Her fleet SAILS to `from` (a city where she keeps Storage),
--      TAKES what fits of what is stored there (the dearest a tun first; whole units; no more than her hold beside the stores of the
--      way, and no more than her home Storage has room for), SAILS to `to` (her home harbour, public.home_port_of: her HQ city when
--      HQ cities are lit, else where she was founded), STORES each good there (cmd.do_store, the one storage door), and the job
--      clears itself (0492's count: `left` 1 -> 0 at the loaded run, then `wait: done`). One trip a press.
--        cmd.bring_home(storage_port, fleet default null)  the client door (no player id). No fleet named: THE NEAREST FREE FLEET
--          (public.bring_home_fleet: lying in a harbour, in port by public.fleet_state, fit to sail, with no job, no orders, no route
--          and room in her hold, that the world remembers a way for; nearest by the sea miles of that way, public.lines_nm). The job
--          is set by public.fleet_job_set_for and started at once by public.fleet_job_start_now (0544), so she sails at the press.
--          Refused in plain sentences, nothing set: E_NOT_IN_USE, E_NO_SUCH_PORT, E_NO_HOME, E_NO_WAREHOUSE, E_SAME_DEST,
--          E_NONE_STORED, E_SHED_FULL (home is full), E_NO_FLEET (none can go), E_NO_SUCH_FLEET, E_FLEET_BUSY (the named fleet has a
--          job), and the job door's own (E_FLAGSHIP_DISABLED, E_CREW_SHORT, E_ROUTE_TAKEN, E_NO_COURSE, E_LEG_TOO_FAR ...). A first
--          run the server stops at once (her hold is full, home is full) takes the job away again and answers that stop.
--        public.bring_home_param   the settings, judged once at the door (the job door's `fetch` branch).
--        public.bring_home_plan    what the job does now (the plan's `fetch` branch): {lines, note, version} | {wait} | {pause}.
--      DARK (bring_home_enabled false): cmd.bring_home answers E_NOT_IN_USE; cmd.set_fleet_job refuses `fetch` (E_NOT_IN_USE); a job
--      row carrying it stops at its next turn (E_NOT_IN_USE). Every other job, door and read is as it was.
--      It also needs the standing jobs lit (fleet_jobs_enabled): the job door says so itself.
-- NOT CHANGED: any price, any other knob, cmd.do_take, cmd.do_store, public.storage_put, the tick, the open, the note, world.away_report,
--   public.workers_for (a `fetch` job reads there as a haul to `to` ending in a store, with `left`).
-- THE HUNKS (each once in the live body, each reverses): world.cargo x4 (the ships CTE; the fleet's sum; Worth's sum; the note),
--   public.fleet_job_plan x1 (the `fetch` branch), public.fleet_job_set_for x1 (the `fetch` branch), public.client_rpc_entry_points x1.
-- THE CONSTRAINT: public.fleet_jobs_kind_check gains 'fetch' (dropped and added in one statement, as 0519 added 'round').
-- ROWS: dark, none. Lit: one fleet_jobs row a press (deleted when the trip is done), her orders, the TAKEN and STORED events a trip.
-- budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOAD: the worth is one STABLE call a hull inside a read asked when the Cargo tab opens. A press is one job set and one start (what
--   cmd.set_fleet_job and cmd.start_fleet_job do today); choosing the fleet reads her own fleets (a handful) and a remembered way each.
--   The tick plans a `fetch` job as it plans a haul. Nothing on the beat.
-- LOCKS: ALTER TABLE public.fleet_jobs (a small table; the check is re-read once), CREATE OR REPLACE x4 by hunks, CREATE FUNCTION x6, one
--   knob. TIME: a few seconds (the probe). BUDGET: statement_timeout 60 s, lock_timeout 5 s; fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED (the wrappers are in src/lib/rpc; the Cargo tab's press is wired by its own PR).
-- ROLLBACK (forward, owner only): QUICK, bring_home_enabled false. Full: scripts/ops/harness/worth-home/rollback-0568.md.
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the hunked bodies' grants, volatility, definer, search path and
--   owner unmoved; one knob, false; the five server-only functions closed, the door authenticated alone; the constraint. THE PROBE
--   (rolled back): a new company: her hull reads half her build price, a quarter at half her hull, 0 as a wreck, and world.cargo's
--   Worth follows to the coin. DARK: the door, the job door and a job row are refused E_NOT_IN_USE. LIT: the refusals set nothing; a
--   press with no fleet named chooses her free fleet, sets the job and sends her to the Storage's city; there the plan TAKEs the dearest
--   good whole and what fits of the next, SAILs home and STOREs each; a home with room for 3 units takes 3; a full home stops the job;
--   the trip done, the next turn clears the job. Only the probe's own rows are counted.
-- VERSION: 0568 (0563 to 0567 belong to other open PRs; this file cuts no body and no row of theirs).
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['world.cargo()', 'public.fleet_job_plan(uuid)', 'public.fleet_job_set_for(uuid,uuid,text,jsonb)',
                                    'public.client_rpc_entry_points()'];
  c_server constant text[] := array['public.ship_sale_value(uuid)', 'public.bring_home_on()', 'public.bring_home_param(uuid,uuid,jsonb)',
                                    'public.bring_home_plan(uuid)', 'public.bring_home_fleet(uuid,uuid,uuid)'];
  c_door   constant text := 'cmd.bring_home(uuid,uuid)';
  c_a      constant uuid := '00000000-0568-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0568-4000-8000-0000000000b1';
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
  v_home  uuid;
  v_hc    text;
  v_x     uuid;
  v_xc    text;
  v_y     uuid;
  v_g1    public.goods%rowtype;
  v_g2    public.goods%rowtype;
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_ship  uuid;
  v_build numeric;
  v_full  numeric;
  v_c     jsonb;
  v_r     jsonb;
  v_p     jsonb;
  v_texts text;
  v_free  numeric;
  v_n2    numeric;
  v_room  numeric;
  v_orders bigint;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from public.world_config where key = 'bring_home_enabled') or to_regprocedure('public.ship_sale_value(uuid)') is not null
     or to_regprocedure('cmd.bring_home(uuid,uuid)') is not null then
    raise exception '0568 refuses: it has been applied once';
  end if;
  if to_regprocedure('world.cargo()') is null or to_regclass('public.fleet_jobs') is null or to_regprocedure('public.fleet_job_plan(uuid)') is null
     or to_regprocedure('public.fleet_job_start_now(uuid)') is null or to_regprocedure('public.fleet_job_sails(uuid,uuid,text[])') is null
     or to_regprocedure('public.fleet_trip_stores(uuid,uuid,text[])') is null or to_regprocedure('public.lines_nm(jsonb)') is null
     or to_regprocedure('public.run_need(uuid,uuid,uuid,jsonb)') is null or to_regprocedure('public.home_port_of(uuid)') is null
     or to_regprocedure('public.ship_base(uuid)') is null or to_regprocedure('public.fleet_unfit(uuid)') is null
     or to_regprocedure('public.fleet_state(uuid)') is null or to_regprocedure('public.client_rpc_entry_points()') is null then
    raise exception '0568 refuses: 0562 (the cargo read), 0481 / 0544 (the standing jobs and their start), 0508, 0499, 0502, 0288 or 0276 is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0568 (fn text primary key, def text) on commit drop;
  insert into pre_0568 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE KNOB AND THE CONSTRAINT ──
  insert into public.world_config (key, value, description) values
    ('bring_home_enabled', 'false'::jsonb,
     '0568: THE SWITCH (the owner''s). true: cmd.bring_home(storage city, fleet) sends one of her fleets to a city where she keeps Storage, takes what fits of what is stored there and brings it to her home Storage (a standing job of kind ''fetch'': one trip, then it clears itself; it also needs fleet_jobs_enabled). false: the door and the job kind are refused (E_NOT_IN_USE) and a job carrying the kind stops at its next turn.');

  alter table public.fleet_jobs drop constraint fleet_jobs_kind_check,
    add constraint fleet_jobs_kind_check check (kind in ('best', 'fixed', 'land', 'round', 'fetch'));

  -- ── 3. THE NEW BODIES ──
  execute $f$
create function public.ship_sale_value(p_ship uuid)
returns bigint
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0568 (the owner, 2026-12-08: "half build price less wear"): THE ONE PRICE A HULL WOULD SELL FOR. Half her class's build price
  -- (public.ship_classes.build_cost), times her hull: ships.durability over her own rolled full hull (public.ship_base, the mark a
  -- repair mends to), held to 0..1; rounded to the coin. A wreck (hull 0) sells for 0. No such ship: null. Read by world.cargo (her
  -- ships' worth); no door sells a hull yet, and one that does asks this. Writes nothing.
  select coalesce(round(c.build_cost * 0.5
                        * least(1, greatest(0, s.durability / nullif((select sb.durability from public.ship_base(s.id) sb), 0)))), 0)::bigint
    from public.ships s join public.ship_classes c on c.id = s.class_id
   where s.id = p_ship
$body$
  $f$;

  execute $f$
create function public.bring_home_on()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0568: THE SWITCH, read once: world_config bring_home_enabled.
  select public.wc('bring_home_enabled') = 'true'::jsonb
$body$
  $f$;

  execute $f$
create function public.bring_home_param(p_player uuid, p_fleet uuid, p_params jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0568: A BRING-HOME JOB'S SETTINGS, judged once where it is set (public.fleet_job_set_for's `fetch` branch; cmd.bring_home is the
-- press). Sent: {from: <the code of a harbour where she keeps Storage>}. Kept: {from, to: <her home harbour, public.home_port_of>,
-- end: store, times: 1, left: 1}: one trip, counted down by public.fleet_job_open and cleared by public.fleet_job_note as 0492's count.
-- Refusals raise 'E_CODE: sentence' (the door makes the envelope): dark E_NOT_IN_USE; no such harbour E_NO_SUCH_PORT; no home
-- E_NO_HOME; a home with no warehouse E_NO_WAREHOUSE; `from` is home E_SAME_DEST; nothing kept there E_NONE_STORED; home with no room
-- for a tun E_SHED_FULL; no way the world remembers (to the city from where she lies, or home from it) the leg judge's own code.
declare
  f       public.fleets%rowtype;
  v_from  uuid;
  v_fc    text;
  v_fname text;
  v_home  uuid;
  v_hc    text;
  v_s     jsonb;
begin
  if not public.bring_home_on() then
    perform cmd.refuse('E_NOT_IN_USE', 'bring home is not open yet');
  end if;
  select p.id, p.code, p.name into v_from, v_fc, v_fname from public.ports p where p.code = p_params->>'from' and p.kind = 'HARBOUR';
  if v_from is null then
    perform cmd.refuse('E_NO_SUCH_PORT', 'name the city whose Storage she is to bring home');
  end if;
  v_home := public.home_port_of(p_player);
  v_hc := (select p.code from public.ports p where p.id = v_home and p.kind = 'HARBOUR');
  if v_hc is null then
    perform cmd.refuse('E_NO_HOME', 'your company has no home harbour');
  end if;
  if public.storage_cap(v_home) <= 0 then
    perform cmd.refuse('E_NO_WAREHOUSE', format('%s keeps no warehouse', v_hc));
  end if;
  if v_from = v_home then
    perform cmd.refuse('E_SAME_DEST', 'those goods are home already');
  end if;
  if not exists (select 1 from public.player_storage ps where ps.player_id = p_player and ps.port_id = v_from and ps.qty >= 1) then
    perform cmd.refuse('E_NONE_STORED', format('you keep nothing in %s', v_fname));
  end if;
  if public.storage_cap(v_home) - public.storage_used(p_player, v_home) <= 0 then
    perform cmd.refuse('E_SHED_FULL', format('the warehouse at %s is full', v_hc));
  end if;
  select * into f from public.fleets z where z.id = p_fleet;
  -- from the city home, and her first sail from where she lies now: each through harbours she can sail (public.fleet_job_sails)
  v_s := public.fleet_job_sails(p_fleet, v_from, array[v_hc]);
  if not (v_s ? 'missing') and f.status = 'DOCKED' and f.port_id is distinct from v_from
     and exists (select 1 from public.ports p where p.id = f.port_id and p.kind = 'HARBOUR') then
    v_s := public.fleet_job_sails(p_fleet, f.port_id, array[v_fc]);
  end if;
  if v_s ? 'missing' then
    perform cmd.refuse(coalesce(v_s->>'pause', 'E_NO_COURSE'), coalesce(v_s->>'sentence', format('no course the world remembers reaches %s', coalesce(v_s->>'missing', v_fc))));
  end if;
  return jsonb_build_object('from', v_fc, 'to', v_hc, 'end', 'store', 'times', 1, 'left', 1);
end
$body$
  $f$;

  execute $f$
create function public.bring_home_plan(p_fleet uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0568: WHAT A BRING-HOME JOB DOES NOW (public.fleet_job_plan's `fetch` branch reads this after its own checks: she is docked with
-- nothing queued, fit to sail, and the plan before did not fail). {lines, version, note} as every plan; or {wait: done} (the trip is
-- made, or nothing is left there: public.fleet_job_note clears the job); or {pause: code, sentence}.
--   Dark: {pause: E_NOT_IN_USE}. `left` spent: {wait: done}.
--   Not at `from`: the SAIL lines there (public.fleet_job_sails).
--   At `from`: [PROVISION DAYS <the way's stores, public.fleet_trip_stores>] / TAKE <good> <units> for each stored good that fits, the
--     dearest a tun first / the SAIL lines home / STORE <good> ALL for each good taken. Units are whole and no more than her hold has
--     room for beside those stores (public.fleet_free_hold) nor than the home Storage has room for (public.storage_cap -
--     public.storage_used). Nothing stored: {wait: done}. Home full: {pause: E_SHED_FULL}. No room in her hold: {pause: E_HOLD_FULL}.
--     0502 (run_guard_enabled): a purse or a hull that cannot bear the way waits (public.run_need), as a haul waits.
--   note.leg 'out' on the loaded run: public.fleet_job_open counts `left` down on it (0492's count).
declare
  j       public.fleet_jobs%rowtype;
  f       public.fleets%rowtype;
  v_at    text;
  v_fc    text;
  v_tc    text;
  v_from  uuid;
  v_to    uuid;
  v_s     jsonb;
  v_ts    jsonb;
  v_free  numeric;
  v_room  numeric;
  v_n     numeric;
  v_take  jsonb := '[]'::jsonb;
  v_store jsonb := '[]'::jsonb;
  v_units numeric := 0;
  v_any   boolean := false;
  v_lines jsonb;
  v_need  jsonb;
  s       record;
begin
  select * into j from public.fleet_jobs z where z.fleet_id = p_fleet;
  select * into f from public.fleets z where z.id = p_fleet;
  if j.fleet_id is null or f.id is null then
    return jsonb_build_object('wait', 'gone');
  end if;
  if not public.bring_home_on() then
    return jsonb_build_object('pause', 'E_NOT_IN_USE', 'sentence', 'bring home is not open now');
  end if;
  if coalesce((j.params->>'left')::int, 0) <= 0 then
    return jsonb_build_object('wait', 'done');
  end if;
  v_fc := j.params->>'from'; v_tc := j.params->>'to';
  v_from := (select p.id from public.ports p where p.code = v_fc and p.kind = 'HARBOUR');
  v_to := (select p.id from public.ports p where p.code = v_tc and p.kind = 'HARBOUR');
  v_at := (select p.code from public.ports p where p.id = f.port_id);
  if v_from is null or v_to is null then
    return jsonb_build_object('pause', 'E_NO_SUCH_PORT', 'sentence', 'the city of this job is not on the chart');
  end if;

  if f.port_id is distinct from v_from then
    v_s := public.fleet_job_sails(f.id, f.port_id, array[v_fc]);
    if v_s ? 'missing' then
      return jsonb_build_object('pause', coalesce(v_s->>'pause', 'E_NO_COURSE'),
                                'sentence', coalesce(v_s->>'sentence', format('no course the world remembers reaches %s', coalesce(v_s->>'missing', v_fc))));
    end if;
    return jsonb_build_object('lines', coalesce(v_s->'lines', '[]'::jsonb), 'version', f.version,
                              'note', jsonb_build_object('kind', 'fetch', 'from', v_at, 'to', v_fc, 'leg', 'way', 'left', j.params->'left'));
  end if;

  -- AT THE STORAGE'S CITY
  if public.storage_cap(v_to) <= 0 then
    return jsonb_build_object('pause', 'E_NO_WAREHOUSE', 'sentence', format('%s keeps no warehouse', v_tc));
  end if;
  v_s := public.fleet_job_sails(f.id, f.port_id, array[v_tc]);
  if v_s ? 'missing' then
    return jsonb_build_object('pause', coalesce(v_s->>'pause', 'E_NO_COURSE'),
                              'sentence', coalesce(v_s->>'sentence', format('no course the world remembers reaches %s', coalesce(v_s->>'missing', v_tc))));
  end if;
  v_ts := public.fleet_trip_stores(f.id, f.port_id, array[v_tc]);   -- 0508: the stores of the way are taken on first
  v_free := public.fleet_free_hold(p_fleet) - coalesce((v_ts->>'tons')::numeric, 0);
  v_room := greatest(public.storage_cap(v_to) - public.storage_used(j.player_id, v_to), 0);
  for s in
    select g.code, g.bulk, ps.qty
      from public.player_storage ps join public.goods g on g.id = ps.good_id
     where ps.player_id = j.player_id and ps.port_id = v_from and ps.qty >= 1 and g.bulk > 0
     order by coalesce(ps.basis, 0) / g.bulk desc, g.code
  loop
    v_any := true;
    v_n := floor(least(s.qty, greatest(v_free, 0) / s.bulk, v_room / s.bulk));
    continue when v_n < 1;
    v_take := v_take || jsonb_build_array(jsonb_build_object('text', format('TAKE %s %s', s.code, trim_scale(v_n))));
    v_store := v_store || jsonb_build_array(jsonb_build_object('text', format('STORE %s ALL', s.code)));
    v_free := v_free - v_n * s.bulk;
    v_room := v_room - v_n * s.bulk;
    v_units := v_units + v_n;
  end loop;
  if not v_any then
    return jsonb_build_object('wait', 'done');   -- nothing is left there to bring
  end if;
  if jsonb_array_length(v_take) = 0 then
    if public.storage_cap(v_to) - public.storage_used(j.player_id, v_to) < v_free then
      return jsonb_build_object('pause', 'E_SHED_FULL', 'sentence', format('the warehouse at %s is full', v_tc));
    end if;
    return jsonb_build_object('pause', 'E_HOLD_FULL', 'sentence', format('%s has no room in her hold', f.name));
  end if;
  v_lines := case when coalesce((v_ts->>'tons')::numeric, 0) > 0
                  then jsonb_build_array(jsonb_build_object('text', format('PROVISION DAYS %s', v_ts->>'days'))) else '[]'::jsonb end
             || v_take || coalesce(v_s->'lines', '[]'::jsonb) || v_store;
  if public.run_guard_on() then   -- 0502: the same guard a haul leaves under
    v_need := public.run_need(j.player_id, f.id, f.port_id, v_lines);
    if v_need ? 'wait' then
      return v_need;
    end if;
  end if;
  return jsonb_build_object('lines', v_lines, 'version', f.version,
                            'note', jsonb_build_object('kind', 'fetch', 'from', v_fc, 'to', v_tc, 'leg', 'out', 'left', j.params->'left',
                                                       'goods', jsonb_array_length(v_take), 'units', v_units));
end
$body$
  $f$;

  execute $f$
create function public.bring_home_fleet(p_player uuid, p_from uuid, p_to uuid)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0568: THE FLEET A BRING-HOME PRESS SENDS WHEN NONE IS NAMED: the nearest of her FREE fleets. Free: lying DOCKED in a harbour and in
  -- port by the one rule (public.fleet_state), fit to sail (public.fleet_unfit), with no standing job, no orders waiting, no standing
  -- route and room in her hold; and the world remembers a way for her to the Storage's city p_from (public.fleet_job_sails; none is
  -- asked of a fleet that lies there) and from it to p_to. Nearest: the sea miles of that way (public.lines_nm), then her founding.
  -- None: null. Her own fleets by key (a handful). Writes nothing.
  select c.id
    from (select f.id, f.created_at, f.port_id,
                 case when f.port_id = p_from then '{"lines": []}'::jsonb
                      else public.fleet_job_sails(f.id, f.port_id, array[(select p.code from public.ports p where p.id = p_from)]) end as way
            from public.fleets f
           where f.player_id = p_player and f.status = 'DOCKED'
             and exists (select 1 from public.ports h where h.id = f.port_id and h.kind = 'HARBOUR')
             and public.fleet_state(f.id) = 'port'
             and not exists (select 1 from public.fleet_jobs j where j.fleet_id = f.id)
             and not exists (select 1 from public.orders o where o.fleet_id = f.id and o.status in ('pending', 'active'))
             and not exists (select 1 from public.standing_routes r where r.fleet_id = f.id)
             and public.fleet_unfit(f.id) is null
             and public.fleet_free_hold(f.id) > 0
           offset 0) c
   where not (c.way ? 'missing')
     and not (public.fleet_job_sails(c.id, p_from, array[(select p.code from public.ports p where p.id = p_to)]) ? 'missing')
   order by case when c.port_id = p_from then 0 else public.lines_nm(c.way->'lines') end, c.created_at, c.id
   limit 1
$body$
  $f$;

  execute $f$
create function cmd.bring_home(p_port uuid, p_fleet uuid default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0568: BRING A CITY'S STORAGE HOME, AT ONE PRESS (a client door; her own company, no player id taken). p_port: a city where she keeps
-- Storage. p_fleet: the fleet to send; null: the nearest free one (public.bring_home_fleet). The job is the standing job of kind
-- `fetch` (public.fleet_job_set_for, the one writer; public.bring_home_param judges it) and is started at once
-- (public.fleet_job_start_now, 0544): she sails there, takes what fits, brings it to her home Storage, and the job clears itself.
-- Sent: {ok, fleet, fleet_name, from, to, started, params}: started 1 = she is under way (or loading, if she lay there); 0 or less =
-- the job is set and the tick starts it (a named fleet still at sea starts when she lands). Refused ({ok false, error_code,
-- error_message, figures, fixes}; nothing set): dark E_NOT_IN_USE; E_NO_SUCH_PORT; E_NO_HOME; E_NO_WAREHOUSE; E_SAME_DEST;
-- E_NONE_STORED; E_SHED_FULL; none free E_NO_FLEET; not hers E_NO_SUCH_FLEET; the named fleet has a job E_FLEET_BUSY; the job door's
-- own. A first run the server stops at once (no room in her hold, home full) takes the job away again and answers that stop.
declare
  v_player uuid := public.current_player_id();
  v_from   public.ports%rowtype;
  v_home   uuid;
  v_fleet  uuid;
  v_name   text;
  v_r      jsonb;
  v_go     int;
  v_stop   record;
  v_det    text;
begin
  if v_player is null or coalesce((select p.is_npc from public.players p where p.id = v_player), true) then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_HOUSE', 'error_message', 'Found a house first.', 'fixes', '[]'::jsonb);
  end if;
  if not public.bring_home_on() then
    return jsonb_build_object('ok', false, 'error_code', 'E_NOT_IN_USE', 'error_message', 'Bring home is not open yet.', 'fixes', '[]'::jsonb);
  end if;
  select * into v_from from public.ports p where p.id = p_port and p.kind = 'HARBOUR';
  if v_from.id is null then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_SUCH_PORT', 'error_message', 'No such city.', 'fixes', '[]'::jsonb);
  end if;
  begin
    if p_fleet is null then
      -- the settings are judged before a fleet is looked for, so "nothing kept there" is said before "no fleet can go"
      v_home := public.home_port_of(v_player);
      if v_home is not null and v_home <> v_from.id
         and exists (select 1 from public.player_storage ps where ps.player_id = v_player and ps.port_id = v_from.id and ps.qty >= 1) then
        v_fleet := public.bring_home_fleet(v_player, v_from.id, v_home);
        if v_fleet is null then
          perform cmd.refuse('E_NO_FLEET', format('no fleet of yours is free to go to %s: one lying in port with no job, no orders and room in her hold', v_from.name));
        end if;
      else
        -- the settings' own refusal (no home, home itself, nothing kept): asked of her first fleet, which is never set a job by it
        perform public.bring_home_param(v_player, (select f.id from public.fleets f where f.player_id = v_player order by f.created_at, f.id limit 1),
                                        jsonb_build_object('from', v_from.code));
        perform cmd.refuse('E_NO_FLEET', format('no fleet of yours is free to go to %s', v_from.name));
      end if;
    else
      select f.id, f.name into v_fleet, v_name from public.fleets f where f.id = p_fleet and f.player_id = v_player;
      if v_fleet is null then
        perform cmd.refuse('E_NO_SUCH_FLEET', 'that fleet is not yours');
      end if;
      perform voyage.settle(v_fleet);
      if exists (select 1 from public.fleet_jobs j where j.fleet_id = v_fleet) then
        perform cmd.refuse('E_FLEET_BUSY', format('%s has a job: stop it first', v_name));
      end if;
    end if;
    v_r := public.fleet_job_set_for(v_player, v_fleet, 'fetch', jsonb_build_object('from', v_from.code));
  exception when others then
    if sqlerrm !~ '^E_[A-Z0-9_]+:' then raise; end if;
    get stacked diagnostics v_det = pg_exception_detail;
    return cmd.refused_envelope(sqlerrm, v_det);
  end;
  v_name := (select f.name from public.fleets f where f.id = v_fleet);
  v_go := public.fleet_job_start_now(v_fleet);
  if v_go = 2 then
    -- her first run was stopped where she lies (no room in her hold, home full, a refused line): the press set nothing
    select j.paused_reason as code, j.last->>'sentence' as sentence into v_stop from public.fleet_jobs j where j.fleet_id = v_fleet;
    delete from public.fleet_jobs j where j.fleet_id = v_fleet and j.player_id = v_player and j.kind = 'fetch';
    return jsonb_build_object('ok', false, 'error_code', coalesce(v_stop.code, 'E_REFUSED'),
                              'error_message', coalesce(v_stop.sentence, format('%s cannot go now', v_name)), 'fixes', '[]'::jsonb);
  end if;
  return jsonb_build_object('ok', true, 'fleet', v_fleet, 'fleet_name', v_name, 'from', v_from.code, 'to', v_r #>> '{params,to}',
                            'started', v_go, 'params', v_r->'params');
end
$body$
  $f$;

  foreach v_def in array c_server loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_def::regprocedure);
  end loop;
  execute 'revoke all on function cmd.bring_home(uuid,uuid) from public, anon';
  execute 'grant execute on function cmd.bring_home(uuid,uuid) to authenticated';
  comment on function public.ship_sale_value(uuid) is
    '0568: the one price a hull would sell for: half her class''s build price, less her wear (her hull over her own full hull). Server only; world.cargo reads it.';
  comment on function public.bring_home_param(uuid,uuid,jsonb) is
    '0568: a bring-home (fetch) job''s settings, judged once at the job door. Server only.';
  comment on function public.bring_home_plan(uuid) is
    '0568: what a bring-home (fetch) job does now: sail to the Storage''s city, TAKE what fits, sail home, STORE. Server only; public.fleet_job_plan reads it.';
  comment on function public.bring_home_fleet(uuid,uuid,uuid) is
    '0568: the nearest free fleet of a company for a bring-home press. Server only.';
  comment on function cmd.bring_home(uuid,uuid) is
    '0568: bring a city''s Storage home at one press (fleet null = the nearest free one). Client door; dark behind bring_home_enabled.';

  -- ── 4. THE HUNKS (each OLD text once in the live body; each reverses) ──
  create temp table hunks_0568 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0568 values
  ('world.cargo()', 1,
$h$-- the board's bid: no slide of a lot, no day's allowance, no tax, no captain's share. A ship's worth is her class's build price.$h$,
$h$-- the board's bid: no slide of a lot, no day's allowance, no tax, no captain's share. A ship's worth is what she would sell for
-- (0568: public.ship_sale_value: half her class's build price, less her wear).$h$),
  ('world.cargo()', 2,
$h$    select s.id, s.fleet_id, s.cargo, c.build_cost, h.cap,
           public.ship_cargo_tuns(s.id) as cargo_t, public.stores_in_hold(s.water_t + s.food_t) as stores_t
      from public.ships s
      join public.ship_classes c on c.id = s.class_id
$h$,
$h$    select s.id, s.fleet_id, s.cargo, public.ship_sale_value(s.id) as worth, h.cap,   -- 0568: what she would sell for, once a hull
           public.ship_cargo_tuns(s.id) as cargo_t, public.stores_in_hold(s.water_t + s.food_t) as stores_t
      from public.ships s
$h$),
  ('world.cargo()', 3,
$h$coalesce(sum(sh.build_cost), 0) as ships_worth,$h$,
$h$coalesce(sum(sh.worth), 0) as ships_worth,$h$),
  ('world.cargo()', 4,
$h$round(coalesce((select sum(sh.build_cost) from sh), 0))::bigint as ships)$h$,
$h$round(coalesce((select sum(sh.worth) from sh), 0))::bigint as ships)$h$),
  ('public.fleet_job_plan(uuid)', 1,
$h$  elsif j.kind = 'round' then
    return public.round_plan(p_fleet);   -- 0519: a job of rounds
$h$,
$h$  elsif j.kind = 'round' then
    return public.round_plan(p_fleet);   -- 0519: a job of rounds

  elsif j.kind = 'fetch' then
    return public.bring_home_plan(p_fleet);   -- 0568: a city's Storage brought home
$h$),
  ('public.fleet_job_set_for(uuid,uuid,text,jsonb)', 1,
$h$  else
    perform cmd.refuse('E_BAD_ORDER', 'a job is best, fixed or land');$h$,
$h$  elsif p_kind = 'fetch' then
    v_p := public.bring_home_param(p_player, p_fleet, p_params);   -- 0568: a city's Storage brought home (one trip)
  else
    perform cmd.refuse('E_BAD_ORDER', 'a job is best, fixed or land');$h$),
  ('public.client_rpc_entry_points()', 1,
$h$      ('cmd',         'move_cargo',            'uuid, uuid, uuid, numeric'),$h$,
$h$      ('cmd',         'move_cargo',            'uuid, uuid, uuid, numeric'),
      -- 0568: a city's Storage brought home at one press (dark: E_NOT_IN_USE)
      ('cmd',         'bring_home',            'uuid, uuid'),$h$);

  for x in select distinct h.fn from hunks_0568 h loop
    v_pre := (select p.def from pre_0568 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0568 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0568 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0568 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0568 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0568 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the knob, the constraint ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_server || c_door) u(q)))) <> v_fn_before then
    raise exception '0568 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0568 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
        from public.world_config c where c.key <> 'bring_home_enabled') <> v_cfg_before
     or public.wc('bring_home_enabled') is distinct from 'false'::jsonb then
    raise exception '0568 self-assert FAIL: a knob other than bring_home_enabled moved, or the switch is not false';
  end if;
  if exists (select 1 from unnest(c_server) u(q)
              where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                 or has_function_privilege('service_role', u.q::regprocedure, 'execute'))
     or (select count(*) from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_server) u(q))) and p.provolatile = 's') <> 5
     or has_function_privilege('anon', c_door::regprocedure, 'execute') or not has_function_privilege('authenticated', c_door::regprocedure, 'execute')
     or (select p.provolatile from pg_proc p where p.oid = 'world.cargo()'::regprocedure) <> 's'
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0568 self-assert FAIL: a server-only function is reachable or not STABLE, the door is not authenticated alone, or world.cargo is not STABLE';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e
       where (e.schema_name, e.function_name) in (('cmd', 'bring_home'), ('world', 'cargo'), ('cmd', 'move_cargo')) and e.fn is not null) <> 3 then
    raise exception '0568 self-assert FAIL: the door is not among the client''s entry points, or 0562''s two left them';
  end if;
  if (select pg_get_constraintdef(c.oid) from pg_constraint c where c.conrelid = 'public.fleet_jobs'::regclass and c.conname = 'fleet_jobs_kind_check')
       not like '%''fetch''%' then
    raise exception '0568 self-assert FAIL: public.fleet_jobs does not take the kind fetch';
  end if;

  -- ── 6. THE PROBE (rolled back): a company at her home, a Storage in the next harbour ──
  begin
    v_a := public.new_house(c_a, 'Casa Lar 0568', 'PRT');
    v_b := public.new_house(c_b, 'Casa Alheia 0568', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    select s.id into v_ship from public.ships s where s.fleet_id = v_fa;
    update public.players p set ducats = 2000000 where p.id = v_a;
    v_home := public.home_port_of(v_a);
    v_hc := (select p.code from public.ports p where p.id = v_home and p.kind = 'HARBOUR');
    if v_hc is null or public.storage_cap(v_home) <= 0 or (select f.port_id from public.fleets f where f.id = v_fa) is distinct from v_home then
      raise exception '0568 self-assert FAIL: a new house has no home harbour with a warehouse, or does not lie there';
    end if;
    -- the Storage's city: her home's nearest remembered harbour with a warehouse, a way both ways; another harbour where she keeps nothing
    select k.to_port, k.code into v_x, v_xc from public.npc_known_legs(v_home) k join public.ports p on p.id = k.to_port
     where p.kind = 'HARBOUR' and public.storage_cap(k.to_port) > 0
       and public.fleet_job_course(v_fa, k.to_port, v_home) is not null and public.fleet_job_course(v_fa, v_home, k.to_port) is not null
     order by k.nm, k.code limit 1;
    select p.id into v_y from public.ports p where p.kind = 'HARBOUR' and p.id not in (v_home, v_x) order by p.code limit 1;
    -- two goods: a dear small lot, and a cheap one that overfills her hold
    select g.* into v_g1 from public.goods g where g.bulk > 0 order by g.bulk, g.code limit 1;
    select g.* into v_g2 from public.goods g where g.bulk > 0 and g.id <> v_g1.id order by g.bulk desc, g.code limit 1;
    if v_x is null or v_y is null or v_g1.id is null or v_g2.id is null then
      raise exception '0568 self-assert FAIL: no harbour with a warehouse and a remembered way lies next to her home, or the world has no two goods';
    end if;

    -- (a) THE WORTH: half her build price; a quarter at half her hull; 0 as a wreck; never over half; world.cargo follows to the coin
    perform cmd.assume_identity(c_a);
    select k.build_cost, (select sb.durability from public.ship_base(v_ship) sb) into v_build, v_full
      from public.ships s join public.ship_classes k on k.id = s.class_id where s.id = v_ship;
    update public.ships set durability = v_full where id = v_ship;
    v_c := world.cargo();
    if public.ship_sale_value(v_ship) <> round(v_build * 0.5) or (v_c #>> '{worth,ships}')::bigint <> round(v_build * 0.5)
       or (v_c #>> '{fleets,0,ships_worth}')::bigint <> round(v_build * 0.5)
       or (v_c #>> '{worth,total}')::bigint <> (v_c #>> '{worth,coin}')::bigint + (v_c #>> '{worth,cargo}')::bigint
                                               + (v_c #>> '{worth,storage}')::bigint + (v_c #>> '{worth,ships}')::bigint then
      raise exception '0568 self-assert FAIL: a sound hull is not worth half her build price % : % / %', v_build, public.ship_sale_value(v_ship), v_c->'worth';
    end if;
    update public.ships set durability = v_full / 2 where id = v_ship;
    v_c := world.cargo();
    if public.ship_sale_value(v_ship) <> round(v_build * 0.25) or (v_c #>> '{worth,ships}')::bigint <> round(v_build * 0.25) then
      raise exception '0568 self-assert FAIL: at half her hull she is not worth a quarter of her build price: % / %', public.ship_sale_value(v_ship), v_c->'worth';
    end if;
    update public.ships set durability = 0 where id = v_ship;
    if public.ship_sale_value(v_ship) <> 0 or (world.cargo() #>> '{worth,ships}')::bigint <> 0 then
      raise exception '0568 self-assert FAIL: a wreck is worth %', public.ship_sale_value(v_ship);
    end if;
    update public.ships set durability = v_full * 2 where id = v_ship;
    if public.ship_sale_value(v_ship) <> round(v_build * 0.5) or public.ship_sale_value(gen_random_uuid()) is not null then
      raise exception '0568 self-assert FAIL: a hull over her full mark is worth more than half her build price, or no ship has a price';
    end if;
    update public.ships set durability = v_full where id = v_ship;
    v_note := format('a sound %s-coin hull reads %s, %s at half her hull, 0 as a wreck', round(v_build), round(v_build * 0.5), round(v_build * 0.25));

    -- her Storage in the next harbour: 5 units of the dear good, and more of the cheap one than her hold takes
    v_free := public.fleet_free_hold(v_fa);
    v_n2 := least(floor(v_free / v_g2.bulk) + 3, floor((public.storage_cap(v_x) - 5 * v_g1.bulk) / v_g2.bulk));
    if v_free < 5 * v_g1.bulk + v_g2.bulk or v_n2 < 1 then
      raise exception '0568 self-assert FAIL: her hold (% t) or the warehouse at % is too small for the scene', v_free, v_xc;
    end if;
    perform public.storage_put(v_a, v_x, v_g1.id, 5, 1000 * v_g1.bulk);
    perform public.storage_put(v_a, v_x, v_g2.id, v_n2, 1);
    update public.world_config set value = 'true'::jsonb where key = 'fleet_jobs_enabled';

    -- (b) DARK: the door, the job door and a job row carrying the kind
    v_r := cmd.bring_home(v_x);
    if v_r->>'error_code' is distinct from 'E_NOT_IN_USE'
       or cmd.set_fleet_job(v_fa, 'fetch', jsonb_build_object('from', v_xc))->>'error_code' is distinct from 'E_NOT_IN_USE'
       or exists (select 1 from public.fleet_jobs j where j.fleet_id = v_fa) then
      raise exception '0568 self-assert FAIL: dark, the door or the job door took a bring home: %', v_r;
    end if;
    insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at)
    values (v_fa, v_a, 'fetch', jsonb_build_object('from', v_xc, 'to', v_hc, 'end', 'store', 'times', 1, 'left', 1), now(), now());
    call public.tick_fleet_jobs(false);
    if (select j.paused_reason from public.fleet_jobs j where j.fleet_id = v_fa) is distinct from 'E_NOT_IN_USE'
       or exists (select 1 from public.orders o where o.fleet_id = v_fa) then
      raise exception '0568 self-assert FAIL: dark, a bring-home job did not stop E_NOT_IN_USE, or sent lines';
    end if;
    delete from public.fleet_jobs where fleet_id = v_fa;

    -- (c) LIT: the refusals set nothing
    update public.world_config set value = 'true'::jsonb where key = 'bring_home_enabled';
    if cmd.bring_home(v_home)->>'error_code' is distinct from 'E_SAME_DEST'
       or cmd.bring_home(v_y)->>'error_code' is distinct from 'E_NONE_STORED'
       or cmd.bring_home(gen_random_uuid())->>'error_code' is distinct from 'E_NO_SUCH_PORT'
       or cmd.bring_home(v_x, (select f.id from public.fleets f where f.player_id = v_b))->>'error_code' is distinct from 'E_NO_SUCH_FLEET'
       or exists (select 1 from public.fleet_jobs j where j.player_id in (v_a, v_b)) then
      raise exception '0568 self-assert FAIL: lit, a wrong bring home was not refused by its own code, or a job was set: % / % / %',
        cmd.bring_home(v_home), cmd.bring_home(v_y), cmd.bring_home(v_x, (select f.id from public.fleets f where f.player_id = v_b));
    end if;
    perform cmd.assume_identity(c_b);
    v_r := cmd.bring_home(v_x);
    if v_r->>'error_code' is distinct from 'E_NONE_STORED' or exists (select 1 from public.fleet_jobs j where j.player_id in (v_a, v_b))
       or public.storage_used(v_a, v_x) <> 5 * v_g1.bulk + v_n2 * v_g2.bulk then
      raise exception '0568 self-assert FAIL: a stranger brought her Storage home: %', v_r;
    end if;
    perform cmd.assume_identity(c_a);
    -- her only fleet has a job: none is free; named, she is busy
    insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at, paused_reason)
    values (v_fa, v_a, 'best', '{}'::jsonb, now(), now(), 'E_PROBE');
    if cmd.bring_home(v_x)->>'error_code' is distinct from 'E_NO_FLEET' or cmd.bring_home(v_x, v_fa)->>'error_code' is distinct from 'E_FLEET_BUSY'
       or (select j.kind from public.fleet_jobs j where j.fleet_id = v_fa) <> 'best' then
      raise exception '0568 self-assert FAIL: a fleet with a job was sent: % / %', cmd.bring_home(v_x), cmd.bring_home(v_x, v_fa);
    end if;
    delete from public.fleet_jobs where fleet_id = v_fa;

    -- (d) THE PRESS: no fleet named: her free fleet is chosen, the job set, and she sails for the Storage's city at once
    if public.bring_home_fleet(v_a, v_x, v_home) is distinct from v_fa then
      raise exception '0568 self-assert FAIL: her free fleet was not chosen: %', public.bring_home_fleet(v_a, v_x, v_home);
    end if;
    v_r := cmd.bring_home(v_x);
    select string_agg(o.raw_text, ' / ' order by o.seq) into v_texts
      from public.orders o where o.fleet_id = v_fa and o.plan_id = (select j.last_plan from public.fleet_jobs j where j.fleet_id = v_fa);
    if (v_r->>'ok')::boolean is not true or (v_r->>'fleet')::uuid <> v_fa or v_r->>'from' <> v_xc or v_r->>'to' <> v_hc or (v_r->>'started')::int <> 1
       or v_r->'params' is distinct from jsonb_build_object('from', v_xc, 'to', v_hc, 'end', 'store', 'times', 1, 'left', 1)
       or (select j.kind from public.fleet_jobs j where j.fleet_id = v_fa) is distinct from 'fetch'
       or (select j.params->>'left' from public.fleet_jobs j where j.fleet_id = v_fa) is distinct from '1'
       or v_texts is null or v_texts not like 'SAIL %' or v_texts like '%TAKE%'
       or not exists (select 1 from public.voyages v where v.fleet_id = v_fa and v.status = 'SAILING')
       or (world.away_report() #>> '{jobs,0,kind}') is distinct from 'fetch' then
      raise exception '0568 self-assert FAIL: the press did not set the job and send her: % (%)', v_r, v_texts;
    end if;
    v_note := v_note || format('; lit: one press sent her %s for %s (%s)', v_hc, v_xc, v_texts);

    -- (e) AT THE STORAGE'S CITY (she is put there; her orders and voyage ended): the home with room for 3 units takes 3; a full home stops
    update public.orders set status = 'cancelled' where fleet_id = v_fa and status in ('pending', 'active');
    update public.voyages set status = 'ARRIVED' where fleet_id = v_fa and status = 'SAILING';
    update public.fleets set status = 'DOCKED', port_id = v_x, lat = null, lon = null where id = v_fa;
    update public.fleet_jobs set last_plan = null where fleet_id = v_fa;
    v_room := floor((public.storage_cap(v_home) - public.storage_used(v_a, v_home)) / v_g1.bulk);
    if v_room <= 3 then
      raise exception '0568 self-assert FAIL: the home warehouse (% units) is too small for the scene', v_room;
    end if;
    perform public.storage_put(v_a, v_home, v_g1.id, v_room - 3, 1);
    v_p := public.fleet_job_plan(v_fa);
    select string_agg(e->>'text', ' / ' order by o) into v_texts from jsonb_array_elements(v_p->'lines') with ordinality q(e, o)
     where e->>'text' like 'TAKE %' or e->>'text' like 'STORE %';
    if v_texts is distinct from format('TAKE %s 3 / STORE %s ALL', v_g1.code, v_g1.code) then
      raise exception '0568 self-assert FAIL: a home with room for 3 units did not make the TAKE 3: %', v_p;
    end if;
    perform public.storage_put(v_a, v_home, v_g1.id, 3, 1);
    v_p := public.fleet_job_plan(v_fa);
    if v_p->>'pause' is distinct from 'E_SHED_FULL' or v_p->>'sentence' is distinct from format('the warehouse at %s is full', v_hc) then
      raise exception '0568 self-assert FAIL: a full home did not stop the job E_SHED_FULL: %', v_p;
    end if;
    perform public.storage_take(v_a, v_home, v_g1.id, v_room);

    -- (f) THE LOADED RUN: the dear good whole, what fits of the next, the way home, a STORE each; `left` 1 -> 0; what did not fit stays
    v_orders := (select count(*) from public.orders o where o.fleet_id = v_fa);
    call public.tick_fleet_jobs(false);
    select string_agg(o.raw_text, ' / ' order by o.seq) into v_texts
      from public.orders o where o.fleet_id = v_fa and o.plan_id = (select j.last_plan from public.fleet_jobs j where j.fleet_id = v_fa);
    v_n := public.fleet_cargo_qty(v_fa, v_g2.code);
    if v_texts is null or v_texts not like format('%%TAKE %s 5 / TAKE %s %s / SAIL %%', v_g1.code, v_g2.code, v_n)
       or v_texts not like format('%% / STORE %s ALL / STORE %s ALL', v_g1.code, v_g2.code)
       or public.fleet_cargo_qty(v_fa, v_g1.code) <> 5 or v_n < 1 or v_n >= v_n2
       or (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_x and ps.good_id = v_g2.id) <> v_n2 - v_n
       or exists (select 1 from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_x and ps.good_id = v_g1.id and ps.qty > 0)
       or public.fleet_cargo_basis(v_fa, v_g1.code) <> 1000 * v_g1.bulk
       or exists (select 1 from public.ships s where s.fleet_id = v_fa and public.ship_cargo_tuns(s.id) + public.stores_in_hold(s.water_t + s.food_t) > public.ship_hold_capacity(s.id))
       or (select j.params->>'left' from public.fleet_jobs j where j.fleet_id = v_fa) is distinct from '0'
       or (select j.last->>'leg' from public.fleet_jobs j where j.fleet_id = v_fa) is distinct from 'out'
       or not exists (select 1 from public.voyages v where v.fleet_id = v_fa and v.status = 'SAILING') then
      raise exception '0568 self-assert FAIL: the loaded run did not TAKE what fits, SAIL home with a STORE each and count down: % (%; %; job %)', v_texts,
        (select jsonb_agg(jsonb_build_object('t', o.raw_text, 's', o.status, 'e', o.error_code, 'm', o.error_message) order by o.seq) from public.orders o where o.fleet_id = v_fa),
        (select r.receipt from public.fleet_job_runs r order by r.at desc limit 1), (select to_jsonb(j) from public.fleet_jobs j where j.fleet_id = v_fa);
    end if;
    v_note := v_note || format('; there: %s (%s of %s units of the second fitted)', v_texts, v_n, v_n2);

    -- (g) HOME (she is put there; her STOREs are played by the proof): the trip made, the next turn clears the job
    update public.orders set status = 'cancelled' where fleet_id = v_fa and status in ('pending', 'active');
    update public.voyages set status = 'ARRIVED' where fleet_id = v_fa and status = 'SAILING';
    update public.fleets set status = 'DOCKED', port_id = v_home, lat = null, lon = null where id = v_fa;
    update public.fleet_jobs set last_plan = null where fleet_id = v_fa;
    v_orders := (select count(*) from public.orders o where o.fleet_id = v_fa);
    call public.tick_fleet_jobs(false);
    if exists (select 1 from public.fleet_jobs j where j.fleet_id = v_fa)
       or (select r.receipt #>> '{steps,0,wait}' from public.fleet_job_runs r order by r.at desc limit 1) is distinct from 'done'
       or (select count(*) from public.orders o where o.fleet_id = v_fa) <> v_orders then
      raise exception '0568 self-assert FAIL: the trip made, the job was not cleared: %', (select r.receipt from public.fleet_job_runs r order by r.at desc limit 1);
    end if;
    v_note := v_note || '; home: the job cleared itself';
    raise exception using errcode = 'ZX568', message = 'PROBE_ROLLBACK_0568';
  exception when sqlstate 'ZX568' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Lar 0568', 'Casa Alheia 0568') or p.auth_uid in (c_a, c_b))
     or public.wc('bring_home_enabled') is distinct from 'false'::jsonb then
    raise exception '0568 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);

  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0568 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0568 self-assert ok: A SHIP IS WORTH WHAT SHE WOULD SELL FOR, AND A STORAGE COMES HOME AT ONE PRESS (bring home dark). % hunks once and reversing; six functions new (five server only, one door); one knob (bring_home_enabled false); fleet_jobs takes the kind fetch; no other function, grant or knob moved. Probe (rolled back): %. % ms.',
    (select count(*) from hunks_0568), v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0568;
  drop table pre_0568;
end $m$;
