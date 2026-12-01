-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (the map round a company's HQ is charted; a player sees the map, not an update)
-- 0540 - THE CHART SHOWS HER HQ  (live: chart_fog_enabled is lit; nothing is written, the read is widened)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER (2026-12-01): "i want the map to be visible around the HQ city - for me it is lisbon. player with HQ should have visible map
--   around it." The fog (0526) blacks out what a company has not charted; her HQ city and its surroundings are hers from the day it is opened.
-- HOW, THE ONE AUTHORITY: the served chart (world.chart(), the client's one door for the fog) is her stored chart WITH a circle painted round
--   each of her HQ cities (public.company_hqs, THE ONE LIST) by the one painter (public.chart_paint) at the knob chart_hq_nm. Computed on READ,
--   nothing stored: so every HQ she has or will ever open (and a restart's new first HQ) is charted the moment the row exists, with no backfill
--   and no hunk in any door that opens an HQ, and no second fog rule: the client draws exactly what it is served (src/chart/fog.ts, unchanged).
--   Chosen over writing at HQ creation + a backfill because that needs a hunk in each HQ door (0509, 0512), a one-time backfill, and would
--   leave a stale circle if the knob changes; the read cannot drift from the list.
-- WHAT: public.chart_with_hqs(player, cells) (server only): cells with each HQ city's circle painted in. world.chart() serves it (one hunk).
--   The knob chart_hq_nm = 400 nautical miles, DECIDED BY DEFAULT (the owner may change it: the sight of a fleet at Navigation 0 is 150; this
--   is 400 so the coast round the city and its neighbouring harbours show). The area is CHARTED (grey, cities known and pressable), the
--   same state as water she has sailed; the fleet's own sight stays the clear circle.
-- NOT CHANGED: company_chart (no row written), chart_mark, chart_backfill, the sight rule, any door, any price, the client.
-- ROWS: none written. COST: a read paints one point a HQ (at most 5): measured in the notice below. budget: no table, no cron job, no index,
--   no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: CREATE FUNCTION x1, CREATE OR REPLACE x1 (a hunk), one world_config row. BUDGET: statement_timeout 60 s, lock_timeout 5 s; fails above 45 s.
-- ROLLBACK (forward, owner only): QUICK: set chart_hq_nm to 0 (a city's own square is still charted); FULL: a migration reversing the hunk
--   (the OLD text is below verbatim) and dropping the function and the knob.
-- SELF-ASSERT: the hunk once and reversing; no other function moved; the hunked body's grants, volatility, definer, search path and owner
--   unmoved; the new function server only (no service_role: the platform grants it by default); one knob added, no other moved. THE PROBE
--   (rolled back; its own companies): dark the read is {"on": false}; lit, her HQ's circle is charted (the city's square, a square ~300 nm
--   away, none 40 degrees off), a second HQ is charted the moment its row exists, the knob moves the circle (0: one square a city), no row is
--   written to company_chart, and another company's read is not widened.
-- VERSION: 0540 (after 0539).
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_uid     constant uuid := '00000000-0540-4000-8000-000000000001';
  c_uid2    constant uuid := '00000000-0540-4000-8000-000000000002';
  c_hunked  constant text := 'world.chart()';
  v_t0      timestamptz := clock_timestamp();
  v_t       timestamptz;
  v_def     text;
  v_pre     text;
  v_n       int;
  v_fn_before text;
  v_meta    text;
  v_cfg_before text;
  v_me      uuid;
  v_you     uuid;
  v_lis     record;
  v_far     record;
  v_a       bytea;
  v_b       bytea;
  v_c       bytea;
  v_r       jsonb;
  v_ms      numeric;
  v_dark    jsonb;
  v_fog     jsonb := public.wc('chart_fog_enabled');
  c_old constant text := $o$    'cells', (select replace(encode(c.cells, 'base64'), E'\n', '') from public.company_chart c where c.player_id = v_me),$o$;
  c_new constant text := $o$    -- 0540: her stored chart WITH a circle round each of her HQ cities (public.chart_with_hqs): the one authority
    'cells', (select replace(encode(public.chart_with_hqs(v_me, (select c.cells from public.company_chart c where c.player_id = v_me)), 'base64'), E'\n', '')),$o$;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from public.world_config where key = 'chart_hq_nm') or to_regprocedure('public.chart_with_hqs(uuid,bytea)') is not null then
    raise exception '0540 refuses: it has been applied once';
  end if;
  if to_regprocedure(c_hunked) is null or to_regprocedure('public.chart_paint(bytea,jsonb,numeric)') is null
     or to_regclass('public.company_hqs') is null or to_regclass('public.company_chart') is null then
    raise exception '0540 refuses: the chart (0526) or the HQ list (0509) is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> to_regprocedure(c_hunked)::oid;
  select p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text
    into v_meta from pg_proc p where p.oid = to_regprocedure(c_hunked)::oid;
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE KNOB ──
  insert into public.world_config (key, value, description) values
    ('chart_hq_nm', to_jsonb(400),
     '0540: how far round each of her HQ cities a company''s chart is always uncovered, in nautical miles (public.chart_with_hqs, served by world.chart). Decided by default: 400. 0: only the city''s own square.');

  -- ── 3. THE RULE ──
  execute $f$
create function public.chart_with_hqs(p_player uuid, p_cells bytea)
returns bytea
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0540: THE ONE RULE OF HER HQ'S CHART: `p_cells` (her stored chart, or null) with a circle of the knob chart_hq_nm painted round each of her
  -- HQ cities (public.company_hqs, the one list) by the one painter (public.chart_paint). No HQ: `p_cells` as it is. Writes nothing.
  select case when not exists (select 1 from public.company_hqs h where h.player_id = p_player) then p_cells
         else public.chart_paint(p_cells,
                (select jsonb_agg(jsonb_build_object('a', jsonb_build_array(p.lat, p.lon), 'b', jsonb_build_array(p.lat, p.lon), 'nm', 0) order by h.slot)
                   from public.company_hqs h join public.ports p on p.id = h.port_id where h.player_id = p_player),
                coalesce(public.wc_num('chart_hq_nm'), 0)) end
$body$
  $f$;
  revoke all on function public.chart_with_hqs(uuid, bytea) from public, anon, authenticated, service_role;

  -- ── 4. THE HUNK (the OLD text once in the live body; it reverses) ──
  v_def := replace(pg_get_functiondef(c_hunked::regprocedure), E'\r', '');
  v_pre := v_def;
  v_n := (length(v_def) - length(replace(v_def, c_old, ''))) / length(c_old);
  if v_n <> 1 then
    raise exception '0540 self-assert FAIL: the hunk of world.chart occurs % time(s), not once: the deployed body is not what this file was written against', v_n;
  end if;
  execute replace(v_def, c_old, c_new);
  v_def := replace(pg_get_functiondef(c_hunked::regprocedure), E'\r', '');
  if (length(v_def) - length(replace(v_def, c_new, ''))) / length(c_new) <> 1 or replace(v_def, c_new, c_old) <> v_pre then
    raise exception '0540 self-assert FAIL: world.chart does not reverse to its pre-image';
  end if;

  -- ── 5. SELF-ASSERT: the catalog, the grants, the knob ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> to_regprocedure(c_hunked)::oid and p.oid <> to_regprocedure('public.chart_with_hqs(uuid,bytea)')::oid) <> v_fn_before then
    raise exception '0540 self-assert FAIL: another function moved';
  end if;
  if (select p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text
        from pg_proc p where p.oid = to_regprocedure(c_hunked)::oid) <> v_meta then
    raise exception '0540 self-assert FAIL: the grants, volatility, definer, search path or owner of world.chart moved';
  end if;
  if has_function_privilege('authenticated', 'public.chart_with_hqs(uuid,bytea)', 'execute') or has_function_privilege('anon', 'public.chart_with_hqs(uuid,bytea)', 'execute')
     or has_function_privilege('service_role', 'public.chart_with_hqs(uuid,bytea)', 'execute') or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0540 self-assert FAIL: a client reaches chart_with_hqs, or a client holds a write';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
        from public.world_config c where c.key <> 'chart_hq_nm') <> v_cfg_before or public.wc_num('chart_hq_nm') is distinct from 400 then
    raise exception '0540 self-assert FAIL: a knob other than chart_hq_nm moved, or it is not 400';
  end if;

  -- ── 6. THE PROBE (rolled back; its own companies; the door, dark and lit) ──
  select p.id, p.lat, p.lon into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
  select p.id, p.lat, p.lon into v_far from public.ports p where p.kind = 'HARBOUR' and p.lat is not null and p.lon is not null
   order by voyage.gc_distance_nm(v_lis.lat, v_lis.lon, p.lat, p.lon) desc limit 1;
  begin
    -- the founding is not what is judged: played with the economy open so that no city's purse (prod's) can refuse it (rolled back)
    update public.world_config set value = 'false'::jsonb where key in ('economy_closed', 'city_treasury_enabled');
    v_me := public.new_house(c_uid, 'Casa do HQ 0540', 'PRT');
    v_you := public.new_house(c_uid2, 'Casa Outra 0540', 'PRT');
    perform cmd.assume_identity(c_uid);
    -- dark: the read says so and nothing is widened
    update public.world_config set value = 'false'::jsonb where key = 'chart_fog_enabled';
    v_dark := world.chart();
    update public.world_config set value = 'true'::jsonb where key = 'chart_fog_enabled';
    -- lit, one HQ (her first, her country's capital, Lisbon): the city's square and one 4 degrees south set; 40 degrees south not
    v_t := clock_timestamp();
    v_r := world.chart();
    v_ms := round(extract(epoch from clock_timestamp() - v_t) * 1000, 1);
    v_a := decode(v_r->>'cells', 'base64');
    if v_dark is distinct from '{"on": false}'::jsonb or v_a is null or length(v_a) <> 8100
       or get_bit(v_a, floor(90 - v_lis.lat)::int * 360 + floor(v_lis.lon + 180)::int) <> 1
       or get_bit(v_a, floor(90 - (v_lis.lat - 4))::int * 360 + floor(v_lis.lon + 180)::int) <> 1
       or get_bit(v_a, floor(90 - (v_lis.lat - 40))::int * 360 + floor(v_lis.lon + 180)::int) <> 0
       or exists (select 1 from public.company_chart c where c.player_id = v_me) then
      raise exception '0540 self-assert FAIL: her HQ city is not charted by the read, or the dark read moved, or a chart row was written: dark %, % squares', v_dark, coalesce(bit_count(v_a), -1);
    end if;
    -- a second HQ, far away: charted the moment its row exists; the first stays
    insert into public.company_hqs (player_id, slot, port_id) values (v_me, 2, v_far.id);
    v_b := decode(world.chart()->>'cells', 'base64');
    if get_bit(v_b, floor(90 - v_far.lat)::int * 360 + floor(v_far.lon + 180)::int) <> 1
       or exists (select 1 from generate_series(0, 64799) g(k) where get_bit(v_a, g.k) = 1 and get_bit(v_b, g.k) = 0) or bit_count(v_b) <= bit_count(v_a) then
      raise exception '0540 self-assert FAIL: a second HQ is not charted at once, or the first was lost';
    end if;
    -- the knob moves the circle (0: one square a city)
    update public.world_config set value = to_jsonb(0) where key = 'chart_hq_nm';
    v_c := decode(world.chart()->>'cells', 'base64');
    -- (the painter reads a point to half a degree, so the one square may be the neighbour of the city's own: two squares, one a city)
    if bit_count(v_c) <> 2 then
      raise exception '0540 self-assert FAIL: at 0 nm her HQ cities are not one square each: % squares', bit_count(v_c);
    end if;
    update public.world_config set value = to_jsonb(400) where key = 'chart_hq_nm';
    -- another company (her HQ is Lisbon alone) is not widened by hers
    perform cmd.assume_identity(c_uid2);
    v_c := decode(world.chart()->>'cells', 'base64');
    if get_bit(v_c, floor(90 - v_far.lat)::int * 360 + floor(v_far.lon + 180)::int) <> 0
       or get_bit(v_c, floor(90 - v_lis.lat)::int * 360 + floor(v_lis.lon + 180)::int) <> 1 then
      raise exception '0540 self-assert FAIL: another company''s chart took her second HQ, or lacks its own';
    end if;
    raise exception using errcode = 'ZX504', message = 'PROBE_ROLLBACK_0540';
  exception when sqlstate 'ZX504' then null;
  end;
  if exists (select 1 from public.players p where p.auth_uid in (c_uid, c_uid2))
     or public.wc('chart_fog_enabled') is distinct from v_fog or public.wc_num('chart_hq_nm') is distinct from 400
     or public.current_player_id() is not null then
    raise exception '0540 self-assert FAIL: the probe left something behind';
  end if;

  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0540 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0540 self-assert ok: THE CHART SHOWS HER HQ. world.chart hunk once and reversing; no other function moved; grants and volatility unmoved; chart_with_hqs server only; knob chart_hq_nm 400 (the only one added); Lisbon read % squares in % ms. % ms.',
    bit_count(v_a), v_ms, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
