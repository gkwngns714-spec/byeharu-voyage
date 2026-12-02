-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 0541 - ONLY EUROPE FOR NOW, AND EVERY FLEET BROUGHT HOME  (LIVE: this file lights the boundary and moves real fleets)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-02: "lets restrict the user access to only europe for now"; "make boudaries according to sea";
--   "and teleport all users to their home city capital. npc are okay". docs/dev-log/2026-12-02-europe-only.md.
-- news: this file posts its own UPDATE row (public.news_update('0541', ...)).
-- WHAT:
--   world_config seas_open_rung = 1   THE ONE KNOB: the highest rung (public.sea_zones.title_min, 0510: 1 Europe, 2 Africa, 3 North America, 4 South America,
--        5 India, 6 Asia, 7 the rest, 8 sealed) open to a COMPANY. A sea above it is closed to every company whatever her level or hull: the boundary is the
--        seas themselves (the 64 zones), no line and no list of harbours. 8 (or more, or no row) = no boundary: every answer as before this file, to the letter.
--   public.sea_open_rung(home)   the knob as the rule reads it: null when there is no boundary; the top rung for the seas of her capital's rank (home).
--   public.seas_judged()         are the seas judged at all: the switch (0215 sea_conditions_bite) OR the boundary. Every gatherer that stood dark on the
--        switch alone (public.sea_gate, public.passage_gate, voyage.reach_passage, public.sea_routes x4, public.sea_passes_lit, world.route_legs,
--        public.hq_open_refusal, world.sea_conditions' and world.good_board's `bite`) now asks this. One hunk each.
--   public.sea_refusal           SUPERSEDED (dropped and made with a fifth argument, p_open: the highest rung open to her, null when not asked): STILL THE ONLY
--        PLACE A SEA IS COMPARED. A sea above p_open refuses E_SEA_CLOSED "<sea> closed for now." (figure open_rung). With p_open null its answer is the one it
--        gave, to the letter. With p_open given and the switch DARK, the level, wave and 0525 asks are NOT compared: the boundary bites on its own.
--   public.sea_judge (3 hunks)   asks the rule with p_open: the knob for the seas of another rank and of the rank she lies in (the way home and the lie
--        floor do NOT open a sea beyond the boundary); the top rung (exempt) for the seas of her capital's rank. A merchant (no title): null, as before.
--   public.seas_kept (1)         a sea above the knob is never kept (decided by default: "only europe").
--   world.sea_conditions (2), public.hq_open_refusal (2)   ask the rule with p_open as public.sea_judge does.
--   public.sea_more (1)          dark with the boundary lit, the 0525 asks are not read.
--   public.sea_pass_from, public.sea_gate (1 more hunk)   a fleet beyond the boundary planning her way home harbour by harbour (a job's plan: cmd.issue_lines
--        asks every leg before she sails) has each leg's pass read from the stop it starts at, when that stop is no farther from home than where she lies.
--        Without it the gate read every leg's pass from where she lies, and the lie floor no longer opens the seas around her: a job home from Mozambique was
--        refused its fourth leg (proof 202).
--   public.sea_passes (3)        PASS HOME under the boundary: a fleet lying INSIDE it is never passed out of it (a level-3 company at Hamburg is not let to
--        Las Palmas because Las Palmas is nearer Lisbon); a fleet lying beyond it is passed home exactly as 0513 passes her.
--   cmd.refusal_line (1)         the wall says "<Sea> closed for now."
--   public.company_bring_home(player)   NEW, server only, idempotent: THE ONE MOVE of a company's fleets to her home capital's harbour (public.sea_home). By
--        state (public.fleet_census, the one reading of public.fleet_state_of):
--          port elsewhere   moved, DOCKED at home.
--          sea              what has landed lands first (voyage.settle, the arrive path); a voyage still under way ends ABORTED (the existing "ended early",
--                           as voyage.forced_home ends one) and she lies DOCKED at home; rounds are called in by 0518's own public.round_home_for first. Cargo,
--                           stores, crew, money: kept. Nothing sold, nothing lost, no hull hurt, no experience or passage reward written.
--          battle           NOT moved: no rule ends a battle early without deciding it, so she fights it out where she is; the boundary and pass home take
--                           her after (decided by default). Counted in the notice.
--          laid_up          cannot be a company's fleet (public.fleet_census lays up only merchants, navy, pirates and cargo ships).
--          wrecked          moved with her status kept (UNABLE_TO_SAIL / ADRIFT): the least that changes; a tow from home costs 0 miles (her capital has a yard).
--        Her orders are released as a tow's or a forced-home's are (cmd.clear_for); a standing job is STOPPED with its words, as the world stops one
--        (public.fleet_job_note: paused_reason E_BROUGHT_HOME), never deleted; a standing route is paused as the owner pauses one ('player'). One event,
--        BROUGHT_HOME, a fleet moved. Nothing is deleted. A company whose capital lies beyond the boundary is NOT moved (her home seas stay open: the
--        floor above); a merchant is not a company and is never read.
-- RUN ONCE, HERE, on real rows: every live company is brought home. PROD BEFORE (read 2026-12-02, scripts/ops/harness/europe-only/before.sql, detail.sql, orders.sql):
--   19 companies, 19 fleets, all DOCKED; 5 not at home: 3 at Acapulco (rung 8), 1 at Accra (rung 2), 1 at Trondheim (rung 1, a fixed job); 1 company of Japan
--   lies at her own capital Sakai (rung 6) and is NOT moved. EXPECTED WRITES ON PROD: 5 fleets moved, 1 job stopped, 5 BROUGHT_HOME events, 4 failed orders
--   cancelled (the release; orders.sql), 1 news row, 1 knob row. 0 voyages ended, 0 battles, 0 routes paused (the one route has no fleet). The notice prints
--   the real counts.
-- NOT CHANGED: any sea, ask, wave, level, course, harbour, raster cell, strait, the switch sea_conditions_bite (prod: true since 0514's step), any merchant
--   (title null: p_open null: the rule answers as before; npc_sea_floor unmoved, asserted), the readiness reads (public.sea_conditions_ready,
--   public.seas_relit_ready: while the boundary is lit and the switch dark they preview the boundary; at the knob 8 they read as before).
-- ROWS: 1 knob row, 1 news row, the move above. No table, no index, no cron. 0 new rows a minute.
-- budget: no table, no cron job, no autovacuum or fillfactor change. Tick: 0 (no beat reads the knob but through a sail or a board, one config read).
-- LOCKS: DROP + CREATE public.sea_refusal; CREATE FUNCTION x3; CREATE OR REPLACE x13 by hunks; row locks on the companies' fleets (lock_timeout 5 s).
--   TIME: a few seconds. BUDGET: statement_timeout 120 s, lock_timeout 5 s; fails above 90 s.
-- ROLLBACK (forward): QUICK, THE KNOB: update public.world_config set value = '8'::jsonb where key = 'seas_open_rung' (scripts/ops/harness/europe-only/
--   rollback-0541.sql): every sea is judged as before this file at once. Raising it to 2, 3, ... opens continent by continent. THE MOVE HOME IS NOT UNDONE
--   (the fleets stay at their capitals; a stopped job stays stopped until its owner sets it again). FULL: the hunks reversed (OLD texts below), sea_refusal as
--   0525 left it, the three functions and the knob dropped.
-- SELF-ASSERT: each hunk once and reversing; no other function or knob moved; server only; the rule's answers with p_open null unmoved (levels x waves x
--   seas); the merchants' floors unmoved; THE PROBE (rolled back; its own companies; lit AND dark): a level-1 company is refused Africa and America "closed
--   for now", and the rule itself at level 11 with the strongest hull lying in Africa's rank is refused Africa (a level cannot be given: Trading and
--   Exploration are records); from Lisbon every European harbour is refused only for a sea beyond Europe on its stored course (one: Torshavn, whose course
--   crosses Iceland's waters, refused lit today already) and the pathfinder reaches every one it reached at the knob 8; a fleet at Acapulco gets home and no
--   further; a company of Japan lying in Europe (her pass reads rung 6) is passed nowhere out of it; her home seas stay open; at the knob 8 the gate, the
--   pathfinder, the shut seas and the board's tags answer as before this file; company_bring_home moves a fleet in port, one at sea (her voyage ended, her cargo and purse unmoved), a wreck (status kept), not one in battle,
--   not a company of Japan, not a merchant, and twice is once.
-- AFTER: scripts/ops/harness/europe-only/after-check.sql at +1, +10 and +30 minutes.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)', 'public.seas_kept(uuid)', 'world.sea_conditions()',
                                    'public.hq_open_refusal(uuid,uuid)', 'public.sea_more(uuid,text[])', 'public.sea_passes(uuid,uuid)', 'cmd.refusal_line(text,jsonb)',
                                    'public.sea_gate(uuid,uuid,uuid,jsonb)', 'public.passage_gate(uuid,uuid,numeric,uuid,jsonb)', 'voyage.reach_passage(uuid,uuid,uuid,numeric)',
                                    'public.sea_routes(uuid,integer,numeric,jsonb)', 'public.sea_passes_lit(uuid,uuid)', 'world.route_legs(uuid,jsonb)',
                                    'world.good_board(uuid,uuid,uuid,numeric)']::text[];
  c_new    constant text[] := array['public.sea_refusal(integer,numeric,text[],jsonb,integer)', 'public.sea_open_rung(boolean)', 'public.seas_judged()',
                                    'public.company_bring_home(uuid)', 'public.sea_pass_from(uuid,uuid,jsonb)']::text[];
  c_gone   constant text[] := array['public.sea_refusal(integer,numeric,text[],jsonb)']::text[];   -- dropped and made again with more to answer
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  x           record;
  v_def       text;
  v_pre       text;
  v_n         int;
  v_fn_before text;
  v_meta      text;
  v_cfg_before text;
  v_lived     boolean := false;
  v_note      text := '';
  v_rule      text;
  v_npc       text;
  v_pre_print jsonb := '{}'::jsonb;
  v_print     jsonb;
  v_lis  uuid := (select p.id from public.ports p where p.code = 'LIS');
  v_aca  uuid := (select p.id from public.ports p where p.code = 'ACA');
  v_acc  uuid := (select p.id from public.ports p where p.code = 'ACC');
  v_ham  uuid := (select p.id from public.ports p where p.code = 'HAM');
  v_sak  uuid := (select p.id from public.ports p where p.code = 'SAK');
  v_a    uuid;
  v_j    uuid;
  v_fa   uuid;
  v_fj   uuid;
  v_r    jsonb;
  v_lit  boolean;
  v_bad  text;
  v_ev   bigint;
  v_purse bigint;
  v_cargo numeric;
  v_voy  uuid;
  v_all  jsonb := '[]'::jsonb;
  r      record;
begin
  perform set_config('statement_timeout', '120s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_new) u(q) where to_regprocedure(u.q) is not null and not (u.q = any (c_gone))) then
    raise exception '0541 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_hunked || c_gone) u(q) where to_regprocedure(u.q) is null) then
    raise exception '0541 refuses: a function it cuts is not in this world: %', (select string_agg(u.q, ' ') from unnest(c_hunked || c_gone) u(q) where to_regprocedure(u.q) is null);
  end if;
  if exists (select 1 from public.world_config c where c.key = 'seas_open_rung') then
    raise exception '0541 refuses: the knob seas_open_rung is there already';
  end if;
  if v_lis is null or v_aca is null or v_acc is null or v_ham is null or v_sak is null
     or (select max(z.title_min) from public.sea_zones z) <> 8
     or (select z.title_min from public.ports p join public.sea_leg_asks a on a.from_port = p.id and a.to_port = p.id join public.sea_zones z on z.code = a.zones[1] where p.id = v_lis) <> 1
     or (select z.title_min from public.ports p join public.sea_leg_asks a on a.from_port = p.id and a.to_port = p.id join public.sea_zones z on z.code = a.zones[1] where p.id = v_ham) <> 1 then
    raise exception '0541 refuses: the seas are not the rungs this file was written on (eight rungs; Lisbon and Hamburg on the first)';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_gone) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;
  select md5(string_agg(k.l || z.code || coalesce(public.sea_refusal(k.l, k.w, array[z.code])::text, '-') || coalesce(public.sea_refusal(k.l, k.w, array[z.code], '{"ice": 0, "current": 0, "light": 0}'::jsonb)::text, '-'), ',' order by k.l, k.w, z.code))
    into v_rule
    from public.sea_zones z cross join (values (1, 12::numeric), (3, 30), (6, null), (8, 50), (8, 75), (11, 0), (null, 12), (null, 75)) k(l, w);
  select md5(string_agg(q.fleet_id::text || ':' || to_jsonb(w)::text, ',' order by q.fleet_id)) into v_npc
    from (select nf.fleet_id from public.npc_fleets nf order by nf.fleet_id limit 200) q cross join lateral public.npc_sea_floor(q.fleet_id) w;

  -- THE PRE-PROBE (rolled back): what a level-1 barca of Portugal is answered at Lisbon and at Acapulco, lit and dark, before this file. Read again at the knob 8.
  begin
    v_a := public.new_house('00000000-0541-4000-8000-0000000000a1', 'Casa Europa 0541', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    for v_lit in select unnest(array[true, false]) loop
      update public.world_config set value = to_jsonb(v_lit) where key = 'sea_conditions_bite';
      for r in select p.id, p.code from public.ports p where p.id in (v_lis, v_aca) order by p.code loop
        update public.fleets set port_id = r.id where id = v_fa;
        v_pre_print := v_pre_print || jsonb_build_object(v_lit::text || r.code, jsonb_build_object(
          'closed', public.sea_closed(v_a, v_fa),
          'reach', (select md5(string_agg(q.code || ':' || coalesce(q.nm::text, '-') || ':' || coalesce(q.stops::text, '-') || ':' || coalesce(q.shut_leg_nm::text, '-'), ',' order by q.code))
                      from voyage.reach_passage(v_a, v_fa, r.id, null) q),
          'gate', (select md5(string_agg(p.code || ':' || coalesce(public.passage_gate(v_a, v_fa, null, p.id, public.sea_course(r.id, p.id))::text, '-'), ',' order by p.code))
                     from public.ports p where p.kind = 'HARBOUR'),
          'routes', public.sea_routes(v_fa, public.title_level(v_a), public.fleet_wave(v_fa),
                                      '[["LIS", "ACC"], ["LIS", "TRO"], ["ACA", "LIS"], ["LIS", "HAM", "ARK"], ["LIS", "BUS"]]'::jsonb)));
      end loop;
    end loop;
    raise exception using errcode = 'ZX541', message = 'PRE_PROBE_ROLLBACK_0541';
  exception when sqlstate 'ZX541' then
    null;
  end;
  if jsonb_typeof(v_pre_print) <> 'object' or (select count(*) from jsonb_object_keys(v_pre_print)) <> 4 then
    raise exception '0541 self-assert FAIL: the pre-probe did not read its four answers';
  end if;

  -- ── 2. THE RULES ──
  insert into public.world_config (key, value, description) values
    ('seas_open_rung', '1'::jsonb,
     '0541 (owner 2026-12-02: "restrict the user access to only europe for now"): the highest sea rung (sea_zones.title_min: 1 Europe, 2 Africa, 3 North America, 4 South America, 5 India, 6 Asia, 7 the rest, 8 sealed) open to a company; a sea above it is closed to every company, whatever her level or hull, but the seas of her own capital''s rank. 8 = no boundary. Merchants are never asked. Read by public.sea_open_rung alone.');

  execute $f$
create function public.sea_open_rung(p_home boolean default false)
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0541: THE BOUNDARY AS THE RULE READS IT (world_config seas_open_rung): null when there is none (the knob at the top rung or above, or no row); else the
  -- knob, or, for the seas of her capital's rank (p_home), the top rung: her home waters are never shut by it.
  select case when k.v is null or k.v >= t.top then null when p_home then t.top else k.v end
    from (select (select (c.value #>> '{}')::numeric::int from public.world_config c where c.key = 'seas_open_rung') as v) k
   cross join (select max(z.title_min) as top from public.sea_zones z) t
$body$
  $f$;
  revoke all on function public.sea_open_rung(boolean) from public, anon, authenticated, service_role;
  comment on function public.sea_open_rung(boolean) is
    '0541: the highest sea rung open to a company (world_config seas_open_rung), null when there is no boundary; the top rung for her home rank. Server only.';
  execute $f$
create function public.seas_judged()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0541: ARE THE SEAS JUDGED AT ALL: while the conditions bite (0215's switch), or while the boundary stands (public.sea_open_rung). Every gatherer reads this
  -- where it read the switch alone; public.sea_refusal compares the level and the hull only while the switch bites.
  select public.sea_conditions_on() or public.sea_open_rung() is not null
$body$
  $f$;
  revoke all on function public.seas_judged() from public, anon, authenticated, service_role;
  comment on function public.seas_judged() is
    '0541: whether a company''s passages are judged by the seas at all: the switch sea_conditions_bite, or the boundary seas_open_rung. Server only.';

  execute $f$
create function public.sea_pass_from(p_player uuid, p_fleet uuid, p_course jsonb)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0541: THE HARBOUR A PASS HOME IS READ FROM, for one leg: where she lies (public.sea_lies), as 0513 reads it; but, while the boundary stands and she lies BEYOND
  -- it, a leg of her plan that starts at another harbour (the course's first point: the harbour before it, as cmd.issue_lines plans a job harbour by harbour) is
  -- read from that harbour, when it is no farther from her home than where she lies (a stop on her way home; never one further out). Inside the boundary, and
  -- with no boundary: where she lies, as before.
  select coalesce((select h.id
                     from (select public.sea_lies(p_fleet) as lies, public.sea_home(p_player) as home, public.sea_open_rung() as open_rung offset 0) q
                     join public.sea_leg_asks la on la.from_port = q.lies and la.to_port = q.lies join public.sea_zones lz on lz.code = la.zones[1]
                    cross join lateral (select public.harbour_nearest((p_course -> 0 ->> 0)::float8, (p_course -> 0 ->> 1)::float8) as id) h
                     join public.ports hp on hp.id = h.id
                     join public.ports lp on lp.id = q.lies
                     join public.sea_reaches sr on sr.code = q.home
                    where q.open_rung is not null and lz.title_min > q.open_rung and h.id <> q.lies
                      and jsonb_typeof(p_course) = 'array' and jsonb_typeof(p_course -> 0) = 'array' and jsonb_array_length(p_course -> 0) = 2
                      and coalesce((sr.reaches ->> hp.code)::numeric, 0) <= coalesce((sr.reaches ->> lp.code)::numeric, 0)),
                  public.sea_lies(p_fleet))
$body$
  $f$;
  revoke all on function public.sea_pass_from(uuid, uuid, jsonb) from public, anon, authenticated, service_role;
  comment on function public.sea_pass_from(uuid, uuid, jsonb) is
    '0541: the harbour a leg''s pass home is read from (where she lies; beyond the boundary, the stop on her way home the leg starts at). Server only.';

  drop function public.sea_refusal(integer, numeric, text[], jsonb);
  execute $f$
create function public.sea_refusal(p_title integer, p_wave numeric, p_zones text[], p_sea jsonb default null, p_open integer default null)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0215: THE ONE RULE. Over the zones in requirement order, the first whose title_min is above her title (skipped
  -- when the title is null: a merchant) or whose wave_min is above her fleet's wave (skipped when null: a title-only
  -- ask) refuses E_SEA_CLOSED — a cmd.refusal with the four figures. Null when every zone is open to her.
  -- 0525: or whose ice, current or light ask is above her fleet's figure of it in p_sea ({ice, current, light}; null, or a figure not given: not asked).
  -- 0541: THE BOUNDARY. p_open, the highest rung open to her (public.sea_open_rung; null: not asked): a zone above it refuses "closed for now" whatever her
  -- figures (figure open_rung). Given, and the switch dark (public.sea_conditions_on), nothing else is compared. Null: the answer is 0525's, to the letter.
  select case when p_open is not null and z.title_min > p_open
              then cmd.refusal('E_SEA_CLOSED', format('%s is closed for now', z.name),
                     jsonb_build_object('zone', z.code, 'zone_name', z.name, 'needs_title', z.title_min, 'title', p_title,
                                        'needs_wave', z.wave_min, 'wave', p_wave, 'short_title', false, 'short_wave', false, 'open_rung', p_open))
              else cmd.refusal('E_SEA_CLOSED',
           format('%s asks title %s and wave resistance %s — %s', z.name, z.title_min, z.wave_min,
                  concat_ws(' and ',
                            case when p_title is not null then format('you are title %s', p_title) end,
                            case when p_wave is not null then format('your fleet holds %s', p_wave) end)),
           jsonb_build_object('zone', z.code, 'zone_name', z.name, 'needs_title', z.title_min, 'title', p_title,
                              'needs_wave', z.wave_min, 'wave', p_wave,
                              -- 0396: WHICH OF THE TWO IS SHORT, written here beside the rule and nowhere else (false when her figure is null)
                              'short_title', coalesce(z.title_min > p_title, false), 'short_wave', coalesce(z.wave_min > p_wave, false))
           -- 0525: the new asks she is short of, each with its two figures; none otherwise
           || case when z.ice_min > (p_sea->>'ice')::numeric then jsonb_build_object('needs_ice', z.ice_min, 'ice', p_sea->'ice') else '{}'::jsonb end
           || case when z.current_min > (p_sea->>'current')::numeric then jsonb_build_object('needs_current', z.current_min, 'current', p_sea->'current') else '{}'::jsonb end
           || case when z.light_min > (p_sea->>'light')::numeric then jsonb_build_object('needs_light', z.light_min, 'light', p_sea->'light') else '{}'::jsonb end) end
    from public.sea_zones z
   where z.code = any(coalesce(p_zones, '{}'::text[]))
     and ((p_open is not null and z.title_min > p_open)
          or ((p_open is null or public.sea_conditions_on())
              and ((p_title is not null and z.title_min > p_title) or (p_wave is not null and z.wave_min > p_wave)
                   or z.ice_min > (p_sea->>'ice')::numeric or z.current_min > (p_sea->>'current')::numeric or z.light_min > (p_sea->>'light')::numeric)))
   order by z.ord
   limit 1
$body$
  $f$;
  revoke all on function public.sea_refusal(integer, numeric, text[], jsonb, integer) from public, anon, authenticated, service_role;
  comment on function public.sea_refusal(integer, numeric, text[], jsonb, integer) is
    '0215, 0525, 0541: THE ONE RULE of what a sea asks: level, wave resistance, the 0525 asks when given, and the boundary (p_open) when given. Server only.';

  execute $f$
create function public.company_bring_home(p_player uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0541 (owner 2026-12-02: "teleport all users to their home city capital. npc are okay"): THE ONE MOVE OF A COMPANY'S FLEETS HOME, to her capital's harbour
-- (public.sea_home). Idempotent: a fleet lying at home is left as she is, and a second call moves nothing and writes nothing. By her state (public.fleet_census):
--   port: moved, DOCKED. sea: what has landed lands (voyage.settle); rounds are called in (public.round_home_for); a voyage still under way ends ABORTED
--   (the existing "ended early"); she lies DOCKED at home with her cargo, stores, crew and purse. battle: NOT moved (no rule ends a fight undecided). wrecked:
--   moved, her status kept (a tow from home is 0 miles). Her pending and failed orders are released (cmd.clear_for, as a tow's); her standing job is stopped
--   with its words (public.fleet_job_note, E_BROUGHT_HOME); a standing route on her is paused as its owner pauses one. One BROUGHT_HOME event a fleet moved.
-- A company whose capital lies beyond the boundary (public.sea_open_rung) is not moved; a merchant, a closed company or nobody: nothing. Server only.
declare
  v_code  text;
  v_home  uuid;
  v_rung  int;
  f       public.fleets%rowtype;
  r       record;
  q       record;
  v_state text;
  v_from  text;
  v_voy   int;
  v_job   boolean;
  v_route int;
  v_out   jsonb := '[]'::jsonb;
begin
  if p_player is null or not exists (select 1 from public.players pl where pl.id = p_player and not pl.is_npc and pl.retired_at is null) then
    return jsonb_build_object('company', false, 'fleets', '[]'::jsonb);
  end if;
  v_code := public.sea_home(p_player);
  select p.id, z.title_min into v_home, v_rung
    from public.ports p join public.sea_leg_asks a on a.from_port = p.id and a.to_port = p.id join public.sea_zones z on z.code = a.zones[1]
   where p.code = v_code and p.kind = 'HARBOUR';
  if v_home is null or v_rung > coalesce(public.sea_open_rung(), v_rung) then
    return jsonb_build_object('company', true, 'home', v_code, 'outside', true, 'fleets', '[]'::jsonb);
  end if;
  for r in select x.id from public.fleets x where x.player_id = p_player order by x.id loop
    perform voyage.settle(r.id);   -- what has landed lands first: the arrive path, as every verb takes it
    select x.* into f from public.fleets x where x.id = r.id for update;
    v_state := (select c.state from public.fleet_census(f.id) c);
    if v_state = 'battle' then
      v_out := v_out || jsonb_build_array(jsonb_build_object('fleet', f.id, 'state', v_state, 'moved', false));
      continue;
    end if;
    if f.port_id is not distinct from v_home and f.status not in ('SAILING', 'ROUNDS', 'ANCHORED') then
      continue;   -- home already
    end if;
    v_from := (select p.code from public.ports p where p.id = f.port_id);
    if f.status = 'ROUNDS' and exists (select 1 from public.round_runs rr where rr.fleet_id = f.id and rr.state = 'out') then
      perform public.round_home_for(p_player, f.id, now());   -- 0518: her rounds that have passed are booked
    end if;
    update public.voyages set status = 'ABORTED' where fleet_id = f.id and status = 'SAILING';
    get diagnostics v_voy = row_count;
    perform cmd.clear_for(p_player, f.id, false);
    v_job := exists (select 1 from public.fleet_jobs j where j.fleet_id = f.id and j.paused_reason is null);
    if v_job then
      perform public.fleet_job_note(f.id, jsonb_build_object('pause', 'E_BROUGHT_HOME', 'sentence', 'Brought home: only Europe is open for now.'));
    end if;
    v_route := 0;
    for q in select sr.id from public.standing_routes sr where sr.fleet_id = f.id and sr.paused_reason is null order by sr.id loop
      perform cmd.standing_route_pause_for(p_player, q.id, true, 'player');
      v_route := v_route + 1;
    end loop;
    update public.fleets
       set port_id = v_home, lat = null, lon = null,
           status = case when status in ('SAILING', 'ANCHORED', 'ROUNDS', 'DOCKED') then 'DOCKED' else status end,
           busy_until = case when status in ('SAILING', 'ROUNDS') then null else busy_until end,
           version = version + 1
     where id = f.id;
    perform public.emit_event(p_player, 'BROUGHT_HOME', jsonb_build_object('fleet', f.name, 'from', v_from, 'to', v_code, 'state', v_state,
              'voyage_ended', v_voy > 0, 'job_stopped', v_job, 'routes_paused', v_route));
    v_out := v_out || jsonb_build_array(jsonb_build_object('fleet', f.id, 'state', v_state, 'moved', true, 'from', v_from, 'voyage_ended', v_voy > 0,
                                                           'job_stopped', v_job, 'routes_paused', v_route));
  end loop;
  return jsonb_build_object('company', true, 'home', v_code, 'outside', false, 'fleets', v_out);
end
$body$
  $f$;
  revoke all on function public.company_bring_home(uuid) from public, anon, authenticated, service_role;
  comment on function public.company_bring_home(uuid) is
    '0541: every fleet of a company to her capital''s harbour, by her state (in battle: not moved); idempotent. Server only.';

  -- ── 3. THE HUNKS (each OLD text once in the live body; each reverses) ──
  create temp table hunks_0541 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0541 values
  -- the rule asked with the boundary: the knob for the seas of another rank and of the rank she lies in, exempt for her capital's rank
  ('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)', 1,
$h$is distinct from p_home_title)),$h$,
$h$is distinct from p_home_title), null, case when p_title is not null then public.sea_open_rung() end),   -- 0541: the boundary$h$),
  ('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)', 2,
$h$= p_lie_title)),$h$,
$h$= p_lie_title), null, case when p_title is not null then public.sea_open_rung(p_lie_title is not distinct from p_home_title) end),   -- 0541: the lie floor opens nothing beyond the boundary$h$),
  ('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)', 3,
$h$is distinct from p_lie_title))) as x) r$h$,
$h$is distinct from p_lie_title), null, case when p_title is not null then public.sea_open_rung(true) end)) as x) r   -- 0541: her home waters stay open$h$),
  ('public.seas_kept(uuid)', 1,
$h$array[z.code]) is null$h$,
$h$array[z.code], null, public.sea_open_rung()) is null   -- 0541: a sea beyond the boundary is never kept$h$),
  ('world.sea_conditions()', 1,
$h$'bite', public.sea_conditions_on(),$h$,
$h$'bite', public.seas_judged(),   -- 0541: the switch or the boundary$h$),
  ('world.sea_conditions()', 2,
$h$array[z.code])) as x) r$h$,
$h$array[z.code], null, case when z.title_min = w.home_title then public.sea_open_rung(true) else public.sea_open_rung() end)) as x) r   -- 0541$h$),
  ('public.hq_open_refusal(uuid,uuid)', 1,
$h$  if public.sea_conditions_on() then
    if to_regprocedure('public.fleet_sea_stats(uuid)') is null$h$,
$h$  if public.seas_judged() then   -- 0541: the switch or the boundary
    if to_regprocedure('public.fleet_sea_stats(uuid)') is null$h$),
  ('public.hq_open_refusal(uuid,uuid)', 2,
$h$array_remove(array[public.harbour_zone(p_port)], null), public.fleet_sea_stats(v_fl));$h$,
$h$array_remove(array[public.harbour_zone(p_port)], null), public.fleet_sea_stats(v_fl),
                                     case when (select z.title_min from public.sea_zones z where z.code = public.harbour_zone(p_port)) is not distinct from (select fl.home_title from public.sea_floor(v_fl, null) fl)
                                          then public.sea_open_rung(true) else public.sea_open_rung() end);   -- 0541: the boundary$h$),
  ('public.sea_more(uuid,text[])', 1,
$h$  if p_fleet is null or not exists$h$,
$h$  if p_fleet is null or (not public.sea_conditions_on() and public.sea_open_rung() is not null)   -- 0541: dark, the boundary alone is asked
     or not exists$h$),
  ('public.sea_passes(uuid,uuid)', 1,
$h$greatest(me.title, z.title_min) as title, me.reach$h$,
$h$greatest(me.title, z.title_min) as title, me.reach, public.sea_open_rung() as open_rung   -- 0541$h$),
  ('public.sea_passes(uuid,uuid)', 2,
$h$and s.title_min <= greatest(m.title, a.title_min) as way$h$,
$h$and s.title_min <= greatest(least(m.title, coalesce(m.open_rung, m.title)), a.title_min) as way,   -- 0541: inside the boundary no way leads out of it
           coalesce(m.open_rung is null or a.title_min > m.open_rung or s.title_min <= m.open_rung, true) as inside$h$),
  ('public.sea_passes(uuid,uuid)', 3,
$h$where l.within order by l.from_port, l.b_home, p.code$h$,
$h$where l.within and l.inside order by l.from_port, l.b_home, p.code$h$),
  ('cmd.refusal_line(text,jsonb)', 1,
$h$  if jsonb_typeof(p_figures->'zone_name') = 'string' and jsonb_typeof(p_figures->'needs_title') = 'number'$h$,
$h$  -- 0541: a sea beyond the boundary: closed for now, whatever she holds
  if jsonb_typeof(p_figures->'open_rung') = 'number' and jsonb_typeof(p_figures->'zone_name') = 'string' then
    return format('%s closed for now.', p_figures->>'zone_name');
  end if;
  if jsonb_typeof(p_figures->'zone_name') = 'string' and jsonb_typeof(p_figures->'needs_title') = 'number'$h$),
  ('public.sea_gate(uuid,uuid,uuid,jsonb)', 1,
$h$if p_player is null or not public.sea_conditions_on() then$h$,
$h$if p_player is null or not public.seas_judged() then   -- 0541: the switch or the boundary$h$),
  ('public.sea_gate(uuid,uuid,uuid,jsonb)', 2,
$h$public.sea_passes(p_player, public.sea_lies(p_fleet)) x where x.to_port = p_dest$h$,
$h$public.sea_passes(p_player, public.sea_pass_from(p_player, p_fleet, p_course)) x where x.to_port = p_dest$h$),
  ('public.passage_gate(uuid,uuid,numeric,uuid,jsonb)', 1,
$h$  if public.sea_conditions_on() then
    return public.sea_gate($h$,
$h$  if public.seas_judged() then   -- 0541: the switch or the boundary
    return public.sea_gate($h$),
  ('voyage.reach_passage(uuid,uuid,uuid,numeric)', 1,
$h$  if public.sea_conditions_on() then
    v_title := public.title_level(p_player);$h$,
$h$  if public.seas_judged() then   -- 0541: the switch or the boundary
    v_title := public.title_level(p_player);$h$),
  ('public.sea_routes(uuid,integer,numeric,jsonb)', 1,
$h$case when public.sea_conditions_on() then s.zones || hb.zone$h$,
$h$case when public.seas_judged() then s.zones || hb.zone   -- 0541: the switch or the boundary$h$),
  ('public.sea_routes(uuid,integer,numeric,jsonb)', 2,
$h$from zone_of o where public.sea_conditions_on()) d$h$,
$h$from zone_of o where public.seas_judged()) d$h$),
  ('public.sea_routes(uuid,integer,numeric,jsonb)', 3,
$h$case when public.sea_conditions_on()
                then (select s.refusal$h$,
$h$case when public.seas_judged()
                then (select s.refusal$h$),
  ('public.sea_routes(uuid,integer,numeric,jsonb)', 4,
$h$from route where not public.sea_conditions_on()) d)$h$,
$h$from route where not public.seas_judged()) d)$h$),
  ('public.sea_passes_lit(uuid,uuid)', 1,
$h$or not public.sea_conditions_on() or$h$,
$h$or not public.seas_judged() or$h$),
  ('world.route_legs(uuid,jsonb)', 1,
$h$and public.sea_conditions_on()
                  then public.sea_gate($h$,
$h$and public.seas_judged()   -- 0541: the switch or the boundary
                  then public.sea_gate($h$),
  ('world.good_board(uuid,uuid,uuid,numeric)', 1,
$h$'sea', jsonb_build_object('bite', public.sea_conditions_on(),$h$,
$h$'sea', jsonb_build_object('bite', public.seas_judged(),   -- 0541: the switch or the boundary
                              $h$);

  for v_h in select h.fn from hunks_0541 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0541 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0541 refuses: hunk % of % is found % times in the live body, not once', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0541 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0541 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0541 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── 4. SELF-ASSERT: the catalog, the grants, the knobs, the rule ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_new) u(q)))) <> v_fn_before then
    raise exception '0541 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0541 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if exists (select 1 from unnest(c_new) u(q)
              where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                 or has_function_privilege('service_role', u.q::regprocedure, 'execute'))
     or (select count(*) from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_new) u(q))) and p.prosecdef
                                          and p.provolatile = case when p.oid = 'public.company_bring_home(uuid)'::regprocedure then 'v' else 's' end) <> cardinality(c_new)
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0541 self-assert FAIL: a new function is reachable by a client or service_role, or is not of its declared kind';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c
       where c.key <> all (array['seas_open_rung']::text[])) <> v_cfg_before then
    raise exception '0541 self-assert FAIL: a knob this file does not add moved';
  end if;
  if (select md5(string_agg(k.l || z.code || coalesce(public.sea_refusal(k.l, k.w, array[z.code])::text, '-') || coalesce(public.sea_refusal(k.l, k.w, array[z.code], '{"ice": 0, "current": 0, "light": 0}'::jsonb)::text, '-'), ',' order by k.l, k.w, z.code))
        from public.sea_zones z cross join (values (1, 12::numeric), (3, 30), (6, null), (8, 50), (8, 75), (11, 0), (null, 12), (null, 75)) k(l, w)) <> v_rule then
    raise exception '0541 self-assert FAIL: the rule asked without the boundary does not answer as it did';
  end if;
  if (select md5(string_agg(q.fleet_id::text || ':' || to_jsonb(w)::text, ',' order by q.fleet_id)) from (select nf.fleet_id from public.npc_fleets nf order by nf.fleet_id limit 200) q
        cross join lateral public.npc_sea_floor(q.fleet_id) w) is distinct from v_npc then
    raise exception '0541 self-assert FAIL: a merchant''s floors moved';
  end if;
  if public.sea_open_rung() is distinct from 1 or public.sea_open_rung(true) is distinct from 8 or not public.seas_judged() then
    raise exception '0541 self-assert FAIL: the boundary does not read 1 (home 8), or the seas are not judged';
  end if;

  -- ── 5. THE PROBE (its own companies; rolled back; lit and dark) ──
  begin
    update public.world_config set value = 'true'::jsonb where key = 'fleet_room_bite';
    v_a := public.new_house('00000000-0541-4000-8000-0000000000a1', 'Casa Europa 0541', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    -- (a level cannot be given: Trading and Exploration are kept as records. Any level is asked of the rule itself below, at 11.)
    -- a company of Japan, founded with the switch dark (her capital is a far power's)
    update public.world_config set value = 'false'::jsonb where key = 'sea_conditions_bite';
    v_j := public.new_house('00000000-0541-4000-8000-0000000000a3', 'Casa Sakai 0541', 'JPN');
    select f.id into v_fj from public.fleets f where f.player_id = v_j;
    update public.ships s set crew = c.crew_required, water_t = 1000, food_t = 1000 from public.ship_classes c where c.id = s.class_id and s.fleet_id in (v_fa, v_fj);

    create temp table eu_0541 (code text, knob int, refusal jsonb, nm numeric) on commit drop;
    for v_lit in select unnest(array[true, false]) loop
      update public.world_config set value = to_jsonb(v_lit) where key = 'sea_conditions_bite';
      update public.fleets set port_id = v_lis where id = v_fa;
      -- (1) ANY LEVEL IS REFUSED BEYOND EUROPE, in the boundary's words
      for r in select * from (values (v_a, v_fa, v_acc), (v_a, v_fa, v_aca)) q(pl, fl, dest) loop
        v_r := public.passage_gate(r.pl, r.fl, null, r.dest, public.sea_course(v_lis, r.dest));
        if v_r is null or v_r->>'code' <> 'E_SEA_CLOSED' or (v_r->'figures'->>'open_rung')::int <> 1 or v_r->>'sentence' not like '% closed for now.' then
          raise exception '0541 self-assert FAIL: (lit %) level % is not refused beyond Europe: %', v_lit, public.title_level(r.pl), v_r;
        end if;
      end loop;
      -- the rule itself at level 11 with the strongest hull, lying in Africa's rank and at home in Europe: Africa is closed for now, the Bay of Biscay open
      v_r := public.sea_judge(11, 999, array['NOR-MAC'], 2, 999, 1, 999);
      if v_r is null or (v_r->'figures'->>'open_rung')::int <> 1 or public.sea_judge(11, 999, array['BAY'], 2, 999, 1, 999) is not null then
        raise exception '0541 self-assert FAIL: (lit %) level 11 lying in Africa: %', v_lit, v_r;
      end if;
      -- (2) INSIDE EUROPE NOTHING IS NEWLY REFUSED. For every European harbour, from Lisbon: the gate on the stored course and the pathfinder, at the knob 1 and
      --     at the knob 8. Under the boundary a harbour is refused only for a sea BEYOND Europe that its course crosses (never for a European sea that was open),
      --     a European sea that refused at 8 refuses as it did, and every harbour the pathfinder reached at 8 it reaches at 1.
      truncate eu_0541;
      foreach v_n in array array[1, 8] loop
        update public.world_config set value = to_jsonb(v_n) where key = 'seas_open_rung';
        insert into eu_0541
        select p.code, v_n, public.passage_gate(v_a, v_fa, null, p.id, public.sea_course(v_lis, p.id)), q.nm
          from public.ports p
          join public.sea_leg_asks a on a.from_port = p.id and a.to_port = p.id join public.sea_zones z on z.code = a.zones[1] and z.title_min = 1
          left join voyage.reach_passage(v_a, v_fa, v_lis, null) q on q.port_id = p.id
         where p.kind = 'HARBOUR' and p.id <> v_lis;
      end loop;
      update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
      select string_agg(o.code || ' ' || coalesce(o.refusal->'figures'->>'zone', '-') || '/' || coalesce(e.refusal->'figures'->>'zone', '-') || ' ' || coalesce(o.nm::text, '-') || '/' || coalesce(e.nm::text, '-'), ', ')
        into v_bad
        from eu_0541 o join eu_0541 e on e.code = o.code and e.knob = 8
       where o.knob = 1
         and (   (o.refusal is not null and o.refusal->'figures' ? 'open_rung' and (select z.title_min from public.sea_zones z where z.code = o.refusal->'figures'->>'zone') <= 1)
              or (o.refusal is not null and not (o.refusal->'figures' ? 'open_rung') and o.refusal is distinct from e.refusal)
              or (o.refusal is null and e.refusal is not null)
              or (e.nm is not null and o.nm is null));
      if v_bad is not null then
        raise exception '0541 self-assert FAIL: (lit %) a European harbour is answered otherwise under the boundary (code zone at 1/8 nm at 1/8): %', v_lit, v_bad;
      end if;
      v_note := format('%s%s %s European harbours from Lisbon: %s refused at the knob 8, %s at 1 (%s by a sea beyond Europe on the course), %s reached by the pathfinder at 8, %s at 1. ',
        v_note, case when v_lit then 'lit:' else 'dark:' end,
        (select count(*) from eu_0541 where knob = 8), (select count(*) from eu_0541 where knob = 8 and refusal is not null), (select count(*) from eu_0541 where knob = 1 and refusal is not null),
        (select count(*) from eu_0541 where knob = 1 and refusal->'figures' ? 'open_rung'), (select count(*) from eu_0541 where knob = 8 and nm is not null),
        (select count(*) from eu_0541 where knob = 1 and nm is not null));
      if exists (select 1 from voyage.reach_passage(v_a, v_fa, v_lis, null) q
                   join public.sea_leg_asks a on a.from_port = q.port_id and a.to_port = q.port_id join public.sea_zones z on z.code = a.zones[1]
                  where q.nm is not null and z.title_min > 1) then
        raise exception '0541 self-assert FAIL: (lit %) the pathfinder offers a harbour beyond Europe', v_lit;
      end if;
      -- (3) A FLEET BEYOND IT GETS HOME, AND NO FURTHER: at Acapulco, Lisbon is open, Manila shut; every pass is nearer home
      update public.fleets set port_id = v_aca where id = v_fa;
      if public.passage_gate(v_a, v_fa, null, v_lis, public.sea_course(v_aca, v_lis)) is not null
         or public.passage_gate(v_a, v_fa, null, (select p.id from public.ports p where p.code = 'MNL'), null) is null
         or not exists (select 1 from public.sea_passes(v_a, v_aca))
         or exists (select 1 from public.sea_passes(v_a, v_aca) ps join public.ports p on p.id = ps.to_port
                     where (select (sr.reaches ->> p.code)::numeric from public.sea_reaches sr where sr.code = 'LIS' and p.code <> 'LIS')
                           >= (select (sr.reaches ->> 'ACA')::numeric from public.sea_reaches sr where sr.code = 'LIS')) then
        raise exception '0541 self-assert FAIL: (lit %) a fleet at Acapulco: home %, Manila %', v_lit, public.passage_gate(v_a, v_fa, null, v_lis, public.sea_course(v_aca, v_lis)),
          public.passage_gate(v_a, v_fa, null, (select p.id from public.ports p where p.code = 'MNL'), null);
      end if;
      -- (4) A FLEET INSIDE IS PASSED NOWHERE OUT: a company of Japan (her pass reads her home's rank, 6) lying in Europe is passed to no harbour beyond it
      update public.fleets set port_id = v_ham where id = v_fj;
      if exists (select 1 from public.sea_passes(v_j, null) ps
                   join public.sea_leg_asks fa on fa.from_port = ps.from_port and fa.to_port = ps.from_port join public.sea_zones fz on fz.code = fa.zones[1] and fz.title_min = 1
                   join public.sea_leg_asks ta on ta.from_port = ps.to_port and ta.to_port = ps.to_port join public.sea_zones tz on tz.code = ta.zones[1] and tz.title_min > 1)
         or public.passage_gate(v_j, v_fj, null, (select p.id from public.ports p where p.code = 'ALE'), null) is not null
         or public.passage_gate(v_j, v_fj, null, (select p.id from public.ports p where p.code = 'JED'), null) is null then
        raise exception '0541 self-assert FAIL: (lit %) a pass leads out of Europe, or Europe is shut to her: Jeddah %', v_lit, public.passage_gate(v_j, v_fj, null, (select p.id from public.ports p where p.code = 'JED'), null);
      end if;
      -- (5) A COMPANY OF JAPAN KEEPS HER HOME WATERS; Africa is shut to her
      update public.fleets set port_id = v_sak where id = v_fj;
      if public.harbour_zone(v_sak) = any (public.sea_closed(v_j, v_fj)) or not ('NOR-MAC' = any (public.sea_closed(v_j, v_fj))) then
        raise exception '0541 self-assert FAIL: (lit %) a company of Japan: shut %', v_lit, public.sea_closed(v_j, v_fj);
      end if;
      -- (6) AT THE KNOB 8 EVERY ANSWER IS THE ONE BEFORE THIS FILE
      update public.world_config set value = '8'::jsonb where key = 'seas_open_rung';
      for r in select p.id, p.code from public.ports p where p.id in (v_lis, v_aca) order by p.code loop
        update public.fleets set port_id = r.id where id = v_fa;
        v_print := jsonb_build_object(
          'closed', public.sea_closed(v_a, v_fa),
          'reach', (select md5(string_agg(q.code || ':' || coalesce(q.nm::text, '-') || ':' || coalesce(q.stops::text, '-') || ':' || coalesce(q.shut_leg_nm::text, '-'), ',' order by q.code))
                      from voyage.reach_passage(v_a, v_fa, r.id, null) q),
          'gate', (select md5(string_agg(p.code || ':' || coalesce(public.passage_gate(v_a, v_fa, null, p.id, public.sea_course(r.id, p.id))::text, '-'), ',' order by p.code))
                     from public.ports p where p.kind = 'HARBOUR'),
          'routes', public.sea_routes(v_fa, public.title_level(v_a), public.fleet_wave(v_fa),
                                      '[["LIS", "ACC"], ["LIS", "TRO"], ["ACA", "LIS"], ["LIS", "HAM", "ARK"], ["LIS", "BUS"]]'::jsonb));
        if v_print is distinct from v_pre_print -> (v_lit::text || r.code) then
          raise exception '0541 self-assert FAIL: (lit %) at the knob 8 a barca at % is answered otherwise than before this file: % / %', v_lit, r.code, v_print, v_pre_print -> (v_lit::text || r.code);
        end if;
      end loop;
      update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
    end loop;

    -- (7) THE MOVE HOME, by state
    update public.world_config set value = 'true'::jsonb where key = 'sea_conditions_bite';
    select count(*) into v_ev from public.events e where e.player_id = v_a;
    v_purse := (select p.ducats from public.players p where p.id = v_a);
    -- in port at Acapulco, with a standing job
    update public.fleets set port_id = v_aca, status = 'DOCKED' where id = v_fa;
    insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at) values (v_fa, v_a, 'fixed', '{}'::jsonb, now(), now());
    v_r := public.company_bring_home(v_a);
    if (select f.port_id from public.fleets f where f.id = v_fa) <> v_lis or (select f.status from public.fleets f where f.id = v_fa) <> 'DOCKED'
       or (select j.paused_reason from public.fleet_jobs j where j.fleet_id = v_fa) is distinct from 'E_BROUGHT_HOME'
       or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'BROUGHT_HOME') <> 1
       or (select c.state from public.fleet_census(v_fa) c) <> 'port' or v_r->'fleets'->0->>'state' <> 'port' then
      raise exception '0541 self-assert FAIL: a fleet in port at Acapulco is not brought home with her job stopped: %', v_r;
    end if;
    -- twice is once
    v_r := public.company_bring_home(v_a);
    if jsonb_array_length(v_r->'fleets') <> 0 or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'BROUGHT_HOME') <> 1 then
      raise exception '0541 self-assert FAIL: a second call moved or wrote something: %', v_r;
    end if;
    -- at sea, bound from Acapulco: her voyage ends, she lies at home, her hold and purse unmoved
    delete from public.fleet_jobs where fleet_id = v_fa;   -- the probe's own row (no history table)
    update public.fleets set port_id = v_aca where id = v_fa;
    v_voy := voyage.depart(v_fa, jsonb_build_array(jsonb_build_object('a', '[16.6,-100.2]'::jsonb, 'b', '[16.7,-99.95]'::jsonb, 'nm', voyage.fleet_speed(v_fa) * 1000, 'hazard_mult', 0,
               'sea_id', (select p.sea_id from public.ports p where p.id = v_aca))), v_aca, (select p.id from public.ports p where p.code = 'MZT'), now());
    v_cargo := public.fleet_stock_at_cost(v_fa);
    v_purse := (select p.ducats from public.players p where p.id = v_a);
    if (select c.state from public.fleet_census(v_fa) c) <> 'sea' then
      raise exception '0541 self-assert FAIL: the probe fleet did not put to sea';
    end if;
    v_r := public.company_bring_home(v_a);
    if (select f.port_id from public.fleets f where f.id = v_fa) <> v_lis or (select f.status from public.fleets f where f.id = v_fa) <> 'DOCKED'
       or (select v.status from public.voyages v where v.id = v_voy) <> 'ABORTED' or v_r->'fleets'->0->>'state' <> 'sea'
       or public.fleet_stock_at_cost(v_fa) is distinct from v_cargo or (select p.ducats from public.players p where p.id = v_a) <> v_purse
       or (select c.state from public.fleet_census(v_fa) c) <> 'port' then
      raise exception '0541 self-assert FAIL: a fleet at sea is not brought home whole: %', v_r;
    end if;
    -- a wreck at Accra: moved, still a wreck
    update public.fleets set port_id = v_acc, status = 'UNABLE_TO_SAIL' where id = v_fa;
    v_r := public.company_bring_home(v_a);
    if (select f.port_id from public.fleets f where f.id = v_fa) <> v_lis or (select f.status from public.fleets f where f.id = v_fa) <> 'UNABLE_TO_SAIL'
       or v_r->'fleets'->0->>'state' <> 'wrecked' then
      raise exception '0541 self-assert FAIL: a wreck is not brought home as she is: %', v_r;
    end if;
    -- in battle at Acapulco: not moved
    update public.fleets set port_id = v_aca, status = 'IN_BATTLE' where id = v_fa;
    v_r := public.company_bring_home(v_a);
    if (select f.port_id from public.fleets f where f.id = v_fa) <> v_aca or v_r->'fleets'->0->>'moved' <> 'false' or v_r->'fleets'->0->>'state' <> 'battle' then
      raise exception '0541 self-assert FAIL: a fleet in battle was moved: %', v_r;
    end if;
    -- a company of Japan: not moved; a merchant: nothing
    update public.fleets set port_id = v_aca where id = v_fj;
    v_r := public.company_bring_home(v_j);
    if (v_r->>'outside')::boolean is not true or (select f.port_id from public.fleets f where f.id = v_fj) <> v_aca then
      raise exception '0541 self-assert FAIL: a company of Japan was moved: %', v_r;
    end if;
    v_r := public.company_bring_home((select nf.player_id from public.npc_fleets nf join public.fleets f on f.id = nf.fleet_id order by nf.fleet_id limit 1));
    if (v_r->>'company')::boolean then
      raise exception '0541 self-assert FAIL: a merchant was read as a company';
    end if;
    raise exception using errcode = 'ZX541', message = 'PROBE_ROLLBACK_0541';
  exception when sqlstate 'ZX541' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Europa 0541', 'Casa Hansa 0541', 'Casa Sakai 0541'))
     or (select c.value from public.world_config c where c.key = 'seas_open_rung') <> '1'::jsonb then
    raise exception '0541 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  v_print := to_jsonb(v_note);   -- the probe's Europe figures, for the notice
  -- ── 6. EVERY COMPANY BROUGHT HOME (real rows; once) ──
  for r in select pl.id from public.players pl where not pl.is_npc and pl.retired_at is null order by pl.id loop
    v_all := v_all || jsonb_build_array(public.company_bring_home(r.id));
  end loop;
  v_note := format('%s companies; %s fleets moved (%s), %s left in battle, %s companies whose capital lies beyond the boundary not moved; %s voyages ended, %s jobs stopped',
    jsonb_array_length(v_all),
    (select count(*) from jsonb_array_elements(v_all) c cross join jsonb_array_elements(c->'fleets') f where (f->>'moved')::boolean),
    (select coalesce(string_agg(q.state || ' ' || q.n, ', ' order by q.state), 'none') from (select f->>'state' as state, count(*) as n from jsonb_array_elements(v_all) c cross join jsonb_array_elements(c->'fleets') f where (f->>'moved')::boolean group by 1) q),
    (select count(*) from jsonb_array_elements(v_all) c cross join jsonb_array_elements(c->'fleets') f where not (f->>'moved')::boolean),
    (select count(*) from jsonb_array_elements(v_all) c where (c->>'outside')::boolean),
    (select count(*) from jsonb_array_elements(v_all) c cross join jsonb_array_elements(c->'fleets') f where (f->>'voyage_ended')::boolean),
    (select count(*) from jsonb_array_elements(v_all) c cross join jsonb_array_elements(c->'fleets') f where (f->>'job_stopped')::boolean));

  perform public.news_update('0541', 'Only Europe is open for now. Every fleet was brought home.', 'Only Europe is open for now. Every fleet was brought home.');

  if clock_timestamp() - v_t0 > interval '90 seconds' then
    raise exception '0541 self-assert FAIL: the file took % (budget 90 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0541 self-assert ok: ONLY EUROPE FOR NOW (seas_open_rung 1). Every hunk once and reversing; no other function or knob moved; the rule without the boundary and the merchants'' floors unmoved; the probe (lit and dark) refuses any level beyond Europe, keeps Europe as it was, takes Acapulco home, keeps Japan''s home waters, and answers at the knob 8 as before. EUROPE: % BROUGHT HOME: %. % ms.', v_print #>> '{}', v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
