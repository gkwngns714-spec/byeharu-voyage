-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (dark; lit, the chart shows the open squares and a closed square refuses "<name> is closed for now")
-- 0570 - THE MAP IN SQUARES  (dark: the owner's new switch map_squares_on, false)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-11 (row 413): "make the map into sections by rectangle or square, only open part at start (europe to middle east(UPPER))".
--   docs/design/remaster-2026-12-11/PLAN.md section 5 (slice R0); docs/dev-log/2026-12-11-map-squares.md.
--
-- WHAT (one authority: the table public.map_squares and the one test public.square_shut):
--   public.map_squares      NEW. The world cut into 15 deg x 15 deg squares (288 rows): id ('N30W015': the south-west corner), a short sea name (the zone
--                           most of its water answers, public.sea_zone_cells; 'Land' when it has none), its corner, and `open`. Open at the start
--                           (decided by default, PLAN 5): longitude 30W to 45E, latitude 30N to 75N, the 15 squares of Europe, the Mediterranean,
--                           North Africa's coast, Turkey, the Black Sea and the Levant. The owner opens a square by hand: one row's `open`.
--   world_config map_squares_on   THE SWITCH, false. Lit, the squares ARE the boundary and the rung (0541 seas_open_rung) is not read: the two never judge
--                           together. Dark, every answer is as before this file (asserted).
--   public.squares_on()     the switch, read once (plain SQL, inlined).
--   public.square_of(lat, lon)    the square a point lies in (arithmetic; the half-open corner [min, min + 15)).
--   public.square_shut(id)  THE ONE TEST: lit, and the square's row is not open. Everything below asks it; nothing else reads `open`.
--   public.course_squares(course, dest)   the squares a passage touches, in passage order: every vertex, a sample every sea_sample_nm along each
--                           segment (as public.course_zones walks a course), and the destination harbour.
--   public.square_refusal(player, squares)   THE ONE REFUSAL: for a company (never a merchant, never nobody), the first shut square of the list as
--                           E_SEA_CLOSED "<name> is closed for now", figures {zone: id, zone_name: name, needs_title 0, needs_wave 0, square, closed_for_now}
--                           (the sea wall's shape, so every screen that prints a closed sea prints it). Null dark.
--   public.map_squares_served()   lit: {size: 15, squares: [{id, name, lat, lon, open}]}; dark: null. Served by world.snapshot (one hunk), no other read.
-- THE HUNKS (each once in its live body, each reversing):
--   public.sea_open_rung    lit, null: the rung is not read anywhere (every reader of 0541's boundary asks this one function).
--   public.seas_judged      or the squares: the gatherers below are reached while the squares stand.
--   public.sea_gate         THE DOOR: the squares first (public.square_refusal of public.course_squares); a shut square returns at once, and no way
--                           home (0513), kept sea (0510) or floor (0396) passes it.
--   voyage.reach_passage    a harbour in a shut square is shut (v_open): no passage reaches it or passes through it (Best, jobs, boards, Trade).
--                           Where she lies is never shut.
--   public.quiet_ports      lit, the quiet harbours (0558) are those in shut squares (dark: 0558's, by the rung).
--   world.snapshot          'map_squares': public.map_squares_served().
-- PROD BEFORE (read only, 2026-12-11, head 0569; scripts/ops/harness/map-squares/harbours.sql, fleets.sql):
--   Harbours whose state changes when lit (today = the rung 1 boundary): OPEN Angra (ANG) and Ponta Delgada (PON) in the Azores, Reykjavik (REY);
--   CLOSED Pustozersk (PUS, Barents Sea, 52.6E). Every other harbour keeps its state: the Canaries, Madeira's neighbours to the south, Arabia, the
--   Persian Gulf and the Red Sea stay shut; the Levant (Beirut, Alexandria) and the Black Sea stay open. The levels still ask (sea_conditions_bite,
--   lit on prod): the Azores ask title 2 and Reykjavik title 3, so a level-1 company is refused them by her level, not by the squares.
--   Company fleets in or bound for a shut square: ONE, Gaivota (a company of Japan, docked at her own capital Sakai). NOT MOVED by this file. Lit, she
--   can sail nowhere (every harbour she could reach is shut, and the squares pass no way home): the lead decides before lighting (decided by default:
--   the remaster restarts every company at launch, PLAN 7.5).
-- NOT CHANGED: any sea, zone, ask, wave, level, course, harbour, raster cell, strait or channel; any merchant (square_refusal never asks one);
--   public.sea_refusal (the level and hull rule), public.company_bring_home (0541's one-off move; it reads the rung, null when lit: it moves nothing).
--   NOT ASKED OF THE SQUARES (stated, not hidden): the route planner's and the goods board's sea tags (public.sea_routes, world.route_legs,
--   world.good_board's tag) name zones only, so a route through a shut square is refused at the door (public.sea_gate) when it sails, not tagged
--   before; a trade press at a harbour in a shut square (only Gaivota at Sakai can be in one) is not refused.
-- ROWS: 288 square rows, 1 knob row. Lit: no new rows a minute; 2 more harbours awake than today (quiet_seas_enabled: 3 woken, 1 put to rest).
-- budget: one table of 288 rows, no cron job, no autovacuum or fillfactor change. Tick: dark nothing; lit one config read per gate.
-- LOCKS: CREATE TABLE; CREATE FUNCTION x7; CREATE OR REPLACE x6 by hunks. TIME: a few seconds (the names read the raster once).
--   BUDGET: statement_timeout 120 s, lock_timeout 5 s; fails above 90 s.
-- ROLLBACK (forward): QUICK, THE SWITCH: update public.world_config set value = 'false'::jsonb where key = 'map_squares_on' (every answer as before this
--   file at once: the rung judges again). FULL: the six hunks reversed (OLD texts below), the seven functions, the table and the knob dropped.
-- SELF-ASSERT: each hunk once and reversing; no other function or knob moved; nothing reachable by a client; DARK, THE ANSWERS UNMOVED (the rung's
--   readers, the quiet harbours, the snapshot but its new key, and for a probe company at Lisbon the door to every harbour and her passages);
--   LIT, THE PROBE (rolled back): the rung is not read; the door refuses Tenerife and a course that dips south of 30N "closed for now" by its square and
--   never by the rung; it refuses Pustozersk; no harbour in a shut square is reached and every harbour the boundary let her reach in an open square still is;
--   a merchant is never refused by a square; the quiet harbours are exactly those in shut squares; the snapshot serves 288 squares, 15 open.
-- AFTER: scripts/ops/harness/map-squares/after-check.sql when lit.
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_new    constant text[] := array['public.squares_on()', 'public.square_of(double precision,double precision)', 'public.square_shut(text)',
                                    'public.course_squares(jsonb,uuid)', 'public.square_refusal(uuid,text[])', 'public.map_squares_served()']::text[];
  c_hunked constant text[] := array['public.sea_open_rung(boolean)', 'public.seas_judged()', 'public.sea_gate(uuid,uuid,uuid,jsonb)',
                                    'voyage.reach_passage(uuid,uuid,uuid,numeric)', 'public.quiet_ports()', 'world.snapshot()']::text[];
  c_uid    constant uuid := '00000000-0570-4000-8000-0000000000a1';
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  v_def       text;
  v_pre       text;
  v_n         int;
  v_fn_before text;
  v_meta      text;
  v_cfg_before text;
  v_ans       text;
  v_acc       text;
  v_lived     boolean := false;
  v_note      text := '';
  v_a    uuid;
  v_fa   uuid;
  v_m    uuid;
  v_fm   uuid;
  v_r    jsonb;
  v_bad  text;
  v_lis  uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_ten  uuid := (select p.id from public.ports p where p.code = 'TEN' and p.kind = 'HARBOUR');
  v_pus  uuid := (select p.id from public.ports p where p.code = 'PUS' and p.kind = 'HARBOUR');
  v_dark text[];
  v_lit  text[];
begin
  perform set_config('statement_timeout', '120s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_new) u(q) where to_regprocedure(u.q) is not null) or to_regclass('public.map_squares') is not null then
    raise exception '0570 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_hunked) u(q) where to_regprocedure(u.q) is null) or v_lis is null or v_ten is null or v_pus is null then
    raise exception '0570 refuses: a function it cuts, or Lisbon, Tenerife or Pustozersk, is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES: every other function, the knobs, and the dark answers ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;

  -- the dark answers, read before and after in a rolled-back block: the rung's readers at three knobs, the quiet harbours, the snapshot (less its new key),
  -- and for a probe company at Lisbon, the switches as prod has them, the door to every harbour and her passages from Lisbon
  for v_n in 1 .. 2 loop
    v_acc := '';
    begin
      update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'fleet_jobs_enabled', 'quiet_seas_enabled');
      for v_h in select k from unnest(array[1, 3, 8]) k loop
        update public.world_config set value = to_jsonb(v_h.k) where key = 'seas_open_rung';
        v_acc := v_acc || v_h.k || ':' || coalesce(public.sea_open_rung()::text, '-') || '/' || coalesce(public.sea_open_rung(true)::text, '-') || '/' || public.seas_judged()::text
                 || '/' || coalesce((select md5(string_agg(q.port_id::text, ',' order by q.port_id)) from public.quiet_ports() q), '-') || ',';
      end loop;
      update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
      v_acc := v_acc || md5((world.snapshot() - 'map_squares')::text) || ',';
      v_a := public.new_house(c_uid, 'Casa Quadrada 0570', 'PRT');
      select f.id into v_fa from public.fleets f where f.player_id = v_a;
      update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
      v_acc := v_acc || (select md5(string_agg(p.code || ':' || coalesce(public.sea_gate(v_a, v_fa, p.id, null)::text, '-'), ',' order by p.code))
                           from public.ports p where p.kind = 'HARBOUR') || ','
                     || (select md5(string_agg(r.code || ':' || coalesce(r.nm::text, '-') || ':' || coalesce(array_to_string(r.stops, '.'), '-'), ',' order by r.code))
                           from voyage.reach_passage(v_a, v_fa, v_lis, null) r);
      raise exception using errcode = 'ZX570', message = 'ANSWERS_ROLLBACK_0570';
    exception when sqlstate 'ZX570' then
      null;
    end;
    if v_n = 1 then
      v_ans := v_acc;
      if (length(v_ans) - length(replace(v_ans, ',', ''))) <> 5 then
        raise exception '0570 self-assert FAIL: the answers before were not read: %', v_ans;
      end if;

      -- ── 2. THE TABLE AND THE SWITCH ──
      -- retention: none, bounded by 288 rows (one a 15 deg square of the world; written by this file, `open` by the owner's hand)
      create table public.map_squares (
        id      text primary key check (id ~ '^[NS][0-9]{2}[EW][0-9]{3}$'),
        name    text not null check (length(btrim(name)) between 1 and 60),
        lat_min int  not null check (lat_min between -90 and 75 and lat_min % 15 = 0),
        lon_min int  not null check (lon_min between -180 and 165 and lon_min % 15 = 0),
        open    boolean not null default false,
        unique (lat_min, lon_min)
      );
      alter table public.map_squares enable row level security;
      revoke all on table public.map_squares from public, anon, authenticated;
      comment on table public.map_squares is
        '0570 (owner row 413): THE MAP IN SQUARES. The world in 15 x 15 degree squares; id = the south-west corner (N30W015), name = the zone most of its water answers, open = the owner''s. While world_config map_squares_on is true a company may not reach, sail to or through a square that is not open (public.square_shut, public.square_refusal); dark, nothing reads it. Server only.';
      insert into public.world_config (key, value, description) values
        ('map_squares_on', 'false'::jsonb,
         '0570: THE SWITCH (the owner''s). true: the squares (public.map_squares) are the boundary: a company may not reach, sail to or through a square that is not open, the rung (seas_open_rung) is not read, the chart is locked to the open squares. false: as before 0570.');

      -- ── 3. THE FUNCTIONS ──
      execute $f$
create function public.squares_on()
returns boolean
language sql
stable
as $body$
  -- 0570: THE SWITCH, read once: world_config map_squares_on (no row: dark). Plain SQL, inlined into its callers.
  select coalesce((select c.value = 'true'::jsonb from public.world_config c where c.key = 'map_squares_on'), false)
$body$
      $f$;
      execute $f$
create function public.square_of(p_lat double precision, p_lon double precision)
returns text
language sql
immutable parallel safe
as $body$
  -- 0570: THE SQUARE A POINT LIES IN: its 15 deg south-west corner, half-open [min, min + 15); the north pole lies in the top row, a longitude wraps.
  select (case when x.la >= 0 then 'N' else 'S' end) || lpad(abs(x.la)::text, 2, '0') || (case when x.lo >= 0 then 'E' else 'W' end) || lpad(abs(x.lo)::text, 3, '0')
    from (select least(75, greatest(-90, floor(p_lat / 15)::int * 15)) as la,
                 floor(((((p_lon + 180)::numeric % 360) + 360) % 360) / 15)::int * 15 - 180 as lo) x
$body$
      $f$;
      execute $f$
create function public.square_shut(p_id text)
returns boolean
language sql
stable
as $body$
  -- 0570: THE ONE TEST. A square is shut while the squares stand (public.squares_on) and its row is not open. Nothing else reads map_squares.open.
  select public.squares_on() and exists (select 1 from public.map_squares s where s.id = p_id and not s.open)
$body$
      $f$;
      execute $f$
create function public.course_squares(p_course jsonb, p_dest uuid default null)
returns text[]
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0570: THE SQUARES A PASSAGE TOUCHES, in passage order: every vertex of the course and a sample every sea_sample_nm along each segment (latitude
-- linear, longitude the short way round through voyage.lon_lerp, as public.course_zones walks it), then the destination harbour's own square.
declare
  v_step numeric := public.wc_num('sea_sample_nm');
  v_out  text[] := '{}'::text[];
  v_d    text;
begin
  if p_course is not null and jsonb_typeof(p_course) = 'array' and jsonb_array_length(p_course) > 0 then
    with v as (
      select (e->>0)::float8 as lat, (e->>1)::float8 as lon, i
        from jsonb_array_elements(p_course) with ordinality t(e, i)
       where jsonb_typeof(e) = 'array' and jsonb_array_length(e) = 2),
    seg as (
      select a.i, a.lat as lat1, a.lon as lon1, b.lat as lat2, b.lon as lon2,
             greatest(1, ceil(voyage.gc_distance_nm(a.lat, a.lon, b.lat, b.lon) / v_step))::int as n
        from v a join v b on b.i = a.i + 1),
    pts as (
      select s.i, k, s.lat1 + (s.lat2 - s.lat1) * k / s.n as lat, voyage.lon_lerp(s.lon1, s.lon2, k::float8 / s.n) as lon
        from seg s cross join lateral generate_series(0, s.n) k
      union all
      select v.i, 0, v.lat, v.lon from v)
    select coalesce(array_agg(q.s order by q.o), '{}'::text[]) into v_out
      from (select public.square_of(p.lat, p.lon) as s, min(p.i * 1000000 + p.k) as o from pts p group by 1) q;
  end if;
  if p_dest is not null then
    v_d := (select public.square_of(p.lat::float8, p.lon::float8) from public.ports p where p.id = p_dest);
    if v_d is not null and not (v_d = any (v_out)) then
      v_out := v_out || v_d;
    end if;
  end if;
  return v_out;
end
$body$
      $f$;
      execute $f$
create function public.square_refusal(p_player uuid, p_squares text[])
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0570: THE ONE REFUSAL OF THE SQUARES. For a company (a merchant, or nobody, is never asked), the first square of the list that is shut
  -- (public.square_shut) refuses E_SEA_CLOSED "<name> is closed for now", in the sea wall's shape (src/lib/rpc/seaWall.ts) with its own figures
  -- (square, closed_for_now). Null when none is shut, and always while the squares are dark.
  select cmd.refusal('E_SEA_CLOSED', format('%s is closed for now', s.name),
                     jsonb_build_object('zone', s.id, 'zone_name', s.name, 'needs_title', 0, 'needs_wave', 0, 'title', null, 'wave', null,
                                        'short_title', false, 'short_wave', false, 'square', s.id, 'closed_for_now', true))
    from unnest(coalesce(p_squares, '{}'::text[])) with ordinality u(id, o)
    join public.map_squares s on s.id = u.id
   where public.square_shut(s.id)
     and exists (select 1 from public.players pl where pl.id = p_player and not pl.is_npc)
   order by u.o
   limit 1
$body$
      $f$;
      execute $f$
create function public.map_squares_served()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0570: THE SQUARES AS THE CHART READS THEM (world.snapshot's 'map_squares'): lit, {size, squares: [{id, name, lat, lon, open}]}, north to south,
  -- west to east; dark, null (the chart is the whole world, as before). The client keeps no list of its own.
  select case when public.squares_on() then
           jsonb_build_object('size', 15, 'squares',
             (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'lat', s.lat_min, 'lon', s.lon_min, 'open', s.open)
                                        order by s.lat_min desc, s.lon_min), '[]'::jsonb)
                from public.map_squares s))
         end
$body$
      $f$;
      revoke all on function public.squares_on() from public, anon, authenticated, service_role;
      revoke all on function public.square_of(double precision, double precision) from public, anon, authenticated, service_role;
      revoke all on function public.square_shut(text) from public, anon, authenticated, service_role;
      revoke all on function public.course_squares(jsonb, uuid) from public, anon, authenticated, service_role;
      revoke all on function public.square_refusal(uuid, text[]) from public, anon, authenticated, service_role;
      revoke all on function public.map_squares_served() from public, anon, authenticated, service_role;

      -- ── 4. THE SQUARES: 288, named by the zone most of their water answers (the raster read once), the start open ──
      insert into public.map_squares (id, name, lat_min, lon_min, open)
      select public.square_of(g.la + 0.5, g.lo + 0.5), coalesce(nm.name, 'Land'), g.la, g.lo,
             g.lo >= -30 and g.lo < 45 and g.la >= 30 and g.la < 75
        from generate_series(-90, 75, 15) g0(la) cross join generate_series(-180, 165, 15) g1(lo)
       cross join lateral (select g0.la, g1.lo) g
        left join (select distinct on (c.la, c.lo) c.la, c.lo, z.name
                     from (select (floor((90 - (zc.row_idx + 0.5) * 0.25) / 15) * 15)::int as la,
                                  (floor(((x.col + 0.5) * 0.25) / 15) * 15 - 180)::int as lo,
                                  get_byte(zc.zones, x.col) as z, count(*) as n
                             from public.sea_zone_cells zc cross join generate_series(0, 1439) x(col)
                            group by 1, 2, 3) c
                     join public.sea_zones z on z.ord = c.z
                    where c.z > 0
                    order by c.la, c.lo, c.n desc, z.ord) nm on nm.la = g.la and nm.lo = g.lo;

      -- ── 5. THE HUNKS ──
      for v_h in
        select * from (values
          ('public.sea_open_rung(boolean)',
           $o$  select case when k.v is null or k.v >= t.top then null when p_home then t.top else k.v end$o$,
           $o$  select case when k.v is null or k.v >= t.top or public.squares_on() then null when p_home then t.top else k.v end   -- 0570: lit, the squares are the boundary and the rung is not read$o$),
          ('public.seas_judged()',
           $o$  select public.sea_conditions_on() or public.sea_open_rung() is not null$o$,
           $o$  select public.sea_conditions_on() or public.sea_open_rung() is not null or public.squares_on()   -- 0570: or the squares$o$),
          ('public.sea_gate(uuid,uuid,uuid,jsonb)',
           $o$  v_zones := public.course_zones(p_course);$o$,
           $o$  -- 0570: THE SQUARES, FIRST AND ABSOLUTE (public.square_refusal): a company's passage whose course or harbour lies in a shut square is refused
  -- here, and no way home (0513), kept sea (0510) or floor (0396) passes it. A merchant is never asked. Dark: not read.
  if public.squares_on() then
    v_shut := public.square_refusal(p_player, public.course_squares(p_course, p_dest));
    if v_shut is not null then
      return v_shut;
    end if;
  end if;
  v_zones := public.course_zones(p_course);$o$),
          ('voyage.reach_passage(uuid,uuid,uuid,numeric)',
           $o$  select array_agg((q.o - 1) % v_n + 1 order by q.o), array_agg(q.w order by q.o) into e_j, e_w$o$,
           $o$  -- 0570: THE SQUARES (public.square_shut): a harbour in a shut square is shut, so no passage reaches it or passes through it and the cap's second
  -- pass never looks for it. Where she lies is never shut. Dark: not read.
  if public.squares_on() then
    select array_agg(coalesce(v_open[a.i], true) and (a.id = p_from or not public.square_shut(public.square_of(p.lat::float8, p.lon::float8))) order by a.i)
      into v_open
      from unnest(v_ids) with ordinality a(id, i)
      join public.ports p on p.id = a.id;
  end if;
  select array_agg((q.o - 1) % v_n + 1 order by q.o), array_agg(q.w order by q.o) into e_j, e_w$o$),
          ('public.quiet_ports()',
           $o$     and z.title_min > public.sea_open_rung()$o$,
           $o$     and z.title_min > public.sea_open_rung()
  union all
  -- 0570: lit, the rung is not read (above: none) and the quiet harbours are those in a shut square (public.square_shut)
  select p.id
    from public.ports p
   where p.kind = 'HARBOUR'
     and public.quiet_seas_on()
     and public.square_shut(public.square_of(p.lat::float8, p.lon::float8))$o$),
          ('world.snapshot()',
           $o$    'verbs', cmd.verb_schema())$o$,
           $o$    'verbs', cmd.verb_schema(),
    -- 0570 (owner row 413): THE MAP IN SQUARES, the one list (public.map_squares_served): lit, the squares and which are open; dark, null.
    'map_squares', public.map_squares_served())$o$)
        ) t(fn, old, new)
      loop
        v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
        v_pre := v_def;
        if (length(v_def) - length(replace(v_def, v_h.old, ''))) / length(v_h.old) <> 1 then
          raise exception '0570 refuses: the hunk of % is not in its live body once', v_h.fn;
        end if;
        execute replace(v_def, v_h.old, v_h.new);
        v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
        if (length(v_def) - length(replace(v_def, v_h.new, ''))) / length(v_h.new) <> 1 or replace(v_def, v_h.new, v_h.old) <> v_pre then
          raise exception '0570 self-assert FAIL: the hunk of % is not in the new body once, or does not reverse', v_h.fn;
        end if;
      end loop;
    end if;
  end loop;

  -- ── 6. SELF-ASSERT: the catalog, the grants, the knobs, the dark answers ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_new) u(q)))) <> v_fn_before then
    raise exception '0570 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0570 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut function moved';
  end if;
  if exists (select 1 from unnest(c_new) u(q)
              where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute'))
     or has_table_privilege('authenticated', 'public.map_squares', 'select') or has_table_privilege('anon', 'public.map_squares', 'select')
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0570 self-assert FAIL: a new function or the table is reachable by a client';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c where c.key <> 'map_squares_on') <> v_cfg_before
     or (select c.value from public.world_config c where c.key = 'map_squares_on') is distinct from 'false'::jsonb then
    raise exception '0570 self-assert FAIL: a knob moved, or the switch is not dark';
  end if;
  if v_acc is distinct from v_ans then
    raise exception '0570 self-assert FAIL: a dark answer moved (the rung''s readers, the quiet harbours, the snapshot, the door or the passages)';
  end if;
  if (select count(*) from public.map_squares) <> 288 or (select count(*) from public.map_squares where open) <> 15
     or exists (select 1 from public.map_squares s where s.id <> public.square_of(s.lat_min + 0.5, s.lon_min + 0.5))
     or public.square_of(38.7, -9.1) <> 'N30W015' or public.square_of(90, 179.9) <> 'N75E165' or public.square_of(-90, -180) <> 'S90W180'
     or public.square_of(0, 180) <> 'N00W180' or public.square_of(-0.1, -0.1) <> 'S15W015'
     or (select s.name from public.map_squares s where s.id = 'N30E000') <> 'Mediterranean Sea' then
    raise exception '0570 self-assert FAIL: the squares are not the 288 of the world with the 15 of the start open, or a corner is misread (%)',
      (select string_agg(s.id || '=' || s.name, ', ' order by s.id) from public.map_squares s where s.open);
  end if;

  -- ── 7. THE PROBE, LIT (rolled back; its own company at Lisbon and a merchant; the switches as prod has them, the knob 1) ──
  begin
    update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'fleet_jobs_enabled', 'quiet_seas_enabled');
    update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
    v_a := public.new_house(c_uid, 'Casa Quadrada 0570', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
    -- dark first: what the boundary lets her reach
    select coalesce(array_agg(r.code order by r.code), '{}') into v_dark from voyage.reach_passage(v_a, v_fa, v_lis, null) r where r.nm is not null;
    update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
    if public.sea_open_rung() is not null or public.sea_open_rung(true) is not null or not public.seas_judged() then
      raise exception '0570 self-assert FAIL: lit, the rung is still read';
    end if;
    -- the door: Tenerife (south of 30N) by its square
    v_r := public.sea_gate(v_a, v_fa, v_ten, null);
    if v_r->>'code' is distinct from 'E_SEA_CLOSED' or v_r #>> '{figures,square}' is distinct from 'N15W030' or (v_r #>> '{figures,closed_for_now}')::boolean is not true
       or v_r ? 'open_rung' or v_r -> 'figures' ? 'open_rung' then
      raise exception '0570 self-assert FAIL: lit, Tenerife is not refused by its square: %', v_r;
    end if;
    -- the door: Pustozersk (east of 45E) by its square
    v_r := public.sea_gate(v_a, v_fa, v_pus, null);
    if v_r #>> '{figures,square}' is distinct from 'N60E045' then
      raise exception '0570 self-assert FAIL: lit, Pustozersk is not refused by its square: %', v_r;
    end if;
    -- the door: a course between two open harbours that dips south of 30N is refused by the square it dips into
    select p.code into v_bad from public.ports p
     where p.kind = 'HARBOUR' and p.id <> v_lis and not public.square_shut(public.square_of(p.lat::float8, p.lon::float8)) and p.code = any (v_dark)
     order by p.code limit 1;
    v_r := public.sea_gate(v_a, v_fa, (select p.id from public.ports p where p.code = v_bad),
                           jsonb_build_array(jsonb_build_array(38.7, -9.4), jsonb_build_array(28.5, -14.0),
                                             (select jsonb_build_array(p.lat, p.lon) from public.ports p where p.code = v_bad)));
    if v_r #>> '{figures,square}' is distinct from 'N15W015' then
      raise exception '0570 self-assert FAIL: lit, a course to % through 28.5N is not refused by its square: %', v_bad, v_r;
    end if;
    -- the door: her own sea is not refused by a square (Lisbon to Lisbon's harbour of the open start, the plain course)
    v_r := public.sea_gate(v_a, v_fa, (select p.id from public.ports p where p.code = v_bad), null);
    if v_r -> 'figures' ? 'square' then
      raise exception '0570 self-assert FAIL: lit, % (an open square) is refused by a square: %', v_bad, v_r;
    end if;
    -- the passages: none into a shut square; every one the boundary let her reach in an open square still reached
    select coalesce(array_agg(r.code order by r.code), '{}') into v_lit from voyage.reach_passage(v_a, v_fa, v_lis, null) r where r.nm is not null;
    if exists (select 1 from public.ports p where p.code = any (v_lit) and public.square_shut(public.square_of(p.lat::float8, p.lon::float8)))
       or exists (select 1 from public.ports p where p.code = any (v_dark) and not (p.code = any (v_lit)) and not public.square_shut(public.square_of(p.lat::float8, p.lon::float8)))
       or 'PUS' = any (v_lit) or 'TEN' = any (v_lit) or cardinality(v_lit) < 20 then
      raise exception '0570 self-assert FAIL: lit, her passages reach a shut square or lose an open one (dark % harbours, lit %)', cardinality(v_dark), cardinality(v_lit);
    end if;
    -- a merchant is never refused by a square
    select pl.id, f.id into v_m, v_fm from public.players pl join public.fleets f on f.player_id = pl.id where pl.is_npc order by pl.id, f.id limit 1;
    if v_m is not null and public.square_refusal(v_m, array['N15W030']) is not null then
      raise exception '0570 self-assert FAIL: lit, a merchant is refused by a square';
    end if;
    if public.square_refusal(null, array['N15W030']) is not null or public.square_refusal(v_a, array['N30W015', 'N15W030']) #>> '{figures,square}' is distinct from 'N15W030' then
      raise exception '0570 self-assert FAIL: lit, nobody is refused, or a company is not refused the first shut square of her list';
    end if;
    -- the quiet harbours are exactly those in shut squares
    if exists (select 1 from public.ports p where p.kind = 'HARBOUR'
                 and (p.id in (select q.port_id from public.quiet_ports() q)) is distinct from public.square_shut(public.square_of(p.lat::float8, p.lon::float8))) then
      raise exception '0570 self-assert FAIL: lit, the quiet harbours are not those in shut squares';
    end if;
    -- the snapshot serves the squares
    v_r := world.snapshot() -> 'map_squares';
    if (v_r->>'size')::int is distinct from 15 or jsonb_array_length(v_r->'squares') <> 288
       or (select count(*) from jsonb_array_elements(v_r->'squares') e where (e->>'open')::boolean) <> 15 then
      raise exception '0570 self-assert FAIL: lit, the snapshot does not serve the 288 squares with 15 open';
    end if;
    v_note := format('from Lisbon, dark %s harbours reached, lit %s; Tenerife and Pustozersk refused by their squares', cardinality(v_dark), cardinality(v_lit));
    raise exception using errcode = 'ZX570', message = 'PROBE_ROLLBACK_0570';
  exception when sqlstate 'ZX570' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = 'Casa Quadrada 0570')
     or (select c.value from public.world_config c where c.key = 'map_squares_on') is distinct from 'false'::jsonb then
    raise exception '0570 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  if clock_timestamp() - v_t0 > interval '90 seconds' then
    raise exception '0570 self-assert FAIL: the file took % (budget 90 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0570 self-assert ok: THE MAP IN SQUARES (dark). 288 squares, 15 open (%); six hunks, each once and reversing; every dark answer as before. Probe: %. % ms.',
    (select string_agg(s.id, ' ' order by s.lat_min desc, s.lon_min) from public.map_squares s where s.open), v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
