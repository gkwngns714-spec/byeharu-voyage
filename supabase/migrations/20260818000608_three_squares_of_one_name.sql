-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (three squares of the map get their own names)
-- 0608 - THREE SQUARES OF ONE NAME  (three public.map_squares rows renamed; no function, no hunk, no table, no knob, no switch, no cron job)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE PLAY-TEST, 2026-12-28 (docs/dev-log/2026-12-28-send-keeps.md): on the world map two squares for sale both read "The Western
--   Ocean · Open 600,000 · 1 port", beside an open square of the same name. 0570 named every square after the sea most of its water
--   answers, and four squares answer the Western Ocean (public.sea_zones NOR-MID). She could not tell which one she was paying for,
--   and a leg refused by one of them ("Crosses The Western Ocean, not open", said by name since this PR) named all four.
-- THE NAMES (public.map_squares.name, as 0604 told apart the three squares of Macaronesia):
--   N45W030  "The Western Ocean" -> "The Western Approaches"          (no harbour; open to the world; the sea west of Ireland)
--   N30W045  "The Western Ocean" -> "Flores and the Horse Latitudes"  (Flores; the Horse Latitudes, a place of open sea)
--   N15W045  "The Western Ocean" -> "The Trade Wind Passage"          (no harbour; the road of the north-east trades)
--   N45W045  "The Western Ocean"    stays                             (no harbour; mid-ocean)
--   The SEA keeps its name (public.sea_zones NOR-MID: a refusal of the sea still says "The Western Ocean closed ..."); only the
--   squares are told apart. An event already written keeps the name it was written with. No Korean name is written (owner
--   2026-11-24: English only for now; the client falls back to the served name).
-- NOT CHANGED: any function, any square's place, state, price, use or sale, any company's squares, the sea, its asks, any harbour.
--   Other names are still shared by squares far from any newcomer's map (The Doldrums x6, The Cape x12, ...): stated, not done here;
--   the same three lines rename any of them when a company can see two at once.
-- ROWS: three public.map_squares rows updated, once. No row a minute.
--   -- budget: none (no table, no job, no index, no cron schedule, no knob, no function; three names).
-- LOCKS: UPDATE of three rows of a table read by the chart's reads (row locks only; lock_timeout 5 s). TIME: milliseconds.
--   BUDGET: statement_timeout 45 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward, owner only): a new migration putting "The Western Ocean" back on the three rows. No data to restore.
-- SELF-ASSERT: no function of public, cmd, world or voyage moved; the four squares of the Western Ocean have four names and none
--   of the new names is another square's; where the world has no such squares (a world older than this chart) nothing is written
--   and the file says so. THE PROBE (rolled back; the squares lit, a probe company at Lisbon, founded out of a purse this file
--   fills): the one refusal of the squares (public.square_refusal) names a renamed square by its new name, and her chart
--   (world.my_squares) serves the three new names.
-- VERSION: 0608 (0607 is the rumour's; this file touches none of its bodies. 0609 is another builder's, honest-idle).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_uid    constant uuid := '00000000-0608-4000-8000-000000000001';
  c_old    constant text := 'The Western Ocean';
  v_t0        timestamptz := clock_timestamp();
  v_fn_before text;
  v_n         int;
  v_note      text := '';
  v_me        uuid;
  v_r         jsonb;
  v_sq        jsonb;
begin
  perform set_config('statement_timeout', '45s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from public.map_squares s where s.name in ('The Western Approaches', 'Flores and the Horse Latitudes', 'The Trade Wind Passage')) then
    raise exception '0608 refuses: it has been applied once (or a square already bears one of its names)';
  end if;
  if to_regclass('public.map_squares') is null or to_regprocedure('public.square_refusal(uuid,text[])') is null
     or to_regprocedure('world.my_squares()') is null then
    raise exception '0608 refuses: 0570 (the map in squares) or 0591 (a company opens the next square) is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGE ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p');

  -- ── 2. THE NAMES: three of the four squares of one sea (a world without them: nothing is written) ──
  update public.map_squares s
     set name = v.name
    from (values ('N45W030', 'The Western Approaches'), ('N30W045', 'Flores and the Horse Latitudes'), ('N15W045', 'The Trade Wind Passage')) v(id, name)
   where s.id = v.id and s.name = c_old;
  get diagnostics v_n = row_count;

  -- ── 3. SELF-ASSERT: the catalog, the names ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')) <> v_fn_before then
    raise exception '0608 self-assert FAIL: a function moved';
  end if;
  if v_n not in (0, 3) then
    raise exception '0608 self-assert FAIL: % squares renamed, not three (or none, on a world without them)', v_n;
  end if;
  if v_n = 3 and ((select count(distinct s.name) from public.map_squares s where s.id in ('N45W030', 'N30W045', 'N15W045', 'N45W045')) <> 4
                  or (select count(*) from public.map_squares s where s.name = c_old and s.id in ('N45W030', 'N30W045', 'N15W045')) <> 0
                  or (select count(*) from public.map_squares s where s.name in ('The Western Approaches', 'Flores and the Horse Latitudes', 'The Trade Wind Passage')) <> 3) then
    raise exception '0608 self-assert FAIL: the squares of the Western Ocean do not have their own names';
  end if;
  v_note := format('%s squares renamed', v_n);

  -- ── 4. THE PROBE (rolled back): the squares lit, a probe company at Lisbon, founded out of a purse this file fills ──
  begin
    if v_n <> 3 or (select s.open from public.map_squares s where s.id = 'N30W045') then
      v_note := v_note || '; the probe judged nothing: this world''s chart is not the one the file was written for';
      raise exception sqlstate 'BV608';
    end if;
    update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
    insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
    update public.port_treasury set ducats = greatest(ducats, 50000000);
    v_me := public.new_house(c_uid, 'Casa Prova 0608', 'PRT');
    perform cmd.assume_identity(c_uid);

    -- THE ONE REFUSAL names the square by its new name, in its sentence and its figures
    v_r := public.square_refusal(v_me, array['N30W045']::text[]);
    if v_r ->> 'code' is distinct from 'E_SEA_CLOSED' or v_r #>> '{figures,zone_name}' is distinct from 'Flores and the Horse Latitudes'
       or v_r ->> 'sentence' not like 'Flores and the Horse Latitudes%' or v_r ->> 'sentence' is null then
      raise exception '0608 self-assert FAIL: the refusal of the square does not say its new name: %', v_r;
    end if;
    -- HER CHART serves the three new names, and the one that stays
    select jsonb_object_agg(e ->> 'id', e ->> 'name') into v_sq
      from jsonb_array_elements(world.my_squares() -> 'squares') e where e ->> 'id' in ('N45W030', 'N30W045', 'N15W045', 'N45W045');
    if v_sq is distinct from jsonb_build_object('N45W030', 'The Western Approaches', 'N30W045', 'Flores and the Horse Latitudes',
                                                'N15W045', 'The Trade Wind Passage', 'N45W045', c_old) then
      raise exception '0608 self-assert FAIL: her chart does not serve the names: %', v_sq;
    end if;
    v_note := v_note || format('; a new company: the refusal says "%s", her chart serves four names for the four squares', v_r ->> 'sentence');

    raise exception sqlstate 'BV608';
  exception when sqlstate 'BV608' then null;
  end;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0608 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0608 self-assert ok: THREE SQUARES OF ONE NAME. No function moved. %; % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
