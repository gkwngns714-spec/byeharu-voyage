-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 0537 - NAMES ARE WHOLE  (a repair: a fleet's and a route's name may hold 32 characters, and the three cut names are whole again)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER'S STANDING RULE: never cut a name. The desktop review of 2026-11-30 (row 391) found Routes showing "Droga Sanlucar de Barram":
--   the merchants' seed (0105) cut their fleets' names at 24 characters, the most public.fleets (0004) and public.standing_routes (0092) held.
-- MEASURED ON PROD (read only, 2026-11-30): 24 names of exactly 24 characters; 14 rows (fleets and their routes) are three CUT names, every one a
--   harbour's whole name cut short: "Droga Sanlucar de Barram", "Course Kingston upon Hul", "Voyage Kingston upon Hul". The others are whole
--   ("Rejse Kingston upon Hull", "Hat Island of Mozambique", "Yol Island of Mozambique"). No fleet is a company's name cut (0341, 0404).
-- WHAT: the two checks hold 3 (fleets) / 2 (routes) to 32 characters; the three cut names, wherever they stand in fleets or routes, are whole.
-- NOT CHANGED: every door's own rule for a name a player types (a fleet's or a route's rename still asks 2 or 3 to 24); every other name, row,
--   function, knob or switch. Nothing reads a fleet or a route by its name (0093: a route is known by its id).
-- ROWS: 14 updated (prod), 0 inserted. budget: no table, no cron job, no index, no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: ALTER TABLE ... DROP/ADD CONSTRAINT on public.fleets (about 1,500 rows) and public.standing_routes (ACCESS EXCLUSIVE, a scan each, well
--   under a second). BUDGET: statement_timeout 60 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward): a migration putting the checks back to 24 after cutting any name over 24 (none but these three exist).
-- SELF-ASSERT: both checks are the new ones; no name in fleets or routes is one of the three cut forms; every row that was one is whole; no row
--   over 24 characters exists but those; THE PROBE (rolled back): a fleet and a route take a 32-character name and refuse a 33-character one.
-- news: none (a repair a player sees as a whole name).
-- VERSION: 0537 (after 0536 `best-sales-fast`).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  v_t0     timestamptz := clock_timestamp();
  c_cut    constant text[] := array['Droga Sanlucar de Barram', 'Course Kingston upon Hul', 'Voyage Kingston upon Hul'];
  c_whole  constant text[] := array['Droga Sanlucar de Barrameda', 'Course Kingston upon Hull', 'Voyage Kingston upon Hull'];
  v_cut_f  int;
  v_cut_r  int;
  v_fixed_f int := 0;
  v_fixed_r int := 0;
  v_n      int;
  v_fleet  uuid;
  v_route  uuid;
  i        int;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  select count(*) into v_cut_f from public.fleets where name = any(c_cut);
  select count(*) into v_cut_r from public.standing_routes where name = any(c_cut);

  -- ── 1. THE CHECKS: 32 characters ──
  alter table public.fleets drop constraint fleets_name_check;
  alter table public.fleets add constraint fleets_name_check check (length(btrim(name)) between 3 and 32);
  alter table public.standing_routes drop constraint standing_routes_name_length;
  alter table public.standing_routes add constraint standing_routes_name_length check (length(btrim(name)) between 2 and 32);

  -- ── 2. THE THREE CUT NAMES, WHOLE ──
  for i in 1 .. cardinality(c_cut) loop
    update public.fleets set name = c_whole[i] where name = c_cut[i];
    get diagnostics v_n = row_count; v_fixed_f := v_fixed_f + v_n;
    update public.standing_routes set name = c_whole[i] where name = c_cut[i];
    get diagnostics v_n = row_count; v_fixed_r := v_fixed_r + v_n;
  end loop;

  -- ── 3. SELF-ASSERT ──
  if pg_get_constraintdef((select oid from pg_constraint where conrelid = 'public.fleets'::regclass and conname = 'fleets_name_check')) not like '%<= 32%'
     or pg_get_constraintdef((select oid from pg_constraint where conrelid = 'public.standing_routes'::regclass and conname = 'standing_routes_name_length')) not like '%<= 32%' then
    raise exception '0537 self-assert FAIL: the checks are not the new ones';
  end if;
  if v_fixed_f <> v_cut_f or v_fixed_r <> v_cut_r
     or exists (select 1 from public.fleets where name = any(c_cut))
     or exists (select 1 from public.standing_routes where name = any(c_cut)) then
    raise exception '0537 self-assert FAIL: cut names left (fleets % of %, routes % of %)', v_fixed_f, v_cut_f, v_fixed_r, v_cut_r;
  end if;
  if exists (select 1 from public.fleets where length(btrim(name)) > 24 and not (name = any(c_whole)))
     or exists (select 1 from public.standing_routes where length(btrim(name)) > 24 and not (name = any(c_whole))) then
    raise exception '0537 self-assert FAIL: a name over 24 characters that is not one of the three made whole';
  end if;
  -- THE PROBE (rolled back by a raised sentinel): an existing fleet and route take 32 characters and refuse 33
  begin
    select f.id into v_fleet from public.fleets f order by f.id limit 1;
    select r.id into v_route from public.standing_routes r order by r.id limit 1;
    if v_fleet is not null then
      update public.fleets set name = repeat('a', 32) where id = v_fleet;
      begin
        update public.fleets set name = repeat('a', 33) where id = v_fleet;
        raise exception '0537 self-assert FAIL: a fleet took 33 characters';
      exception when check_violation then null;
      end;
    end if;
    if v_route is not null then
      update public.standing_routes set name = repeat('b', 32) where id = v_route;
      begin
        update public.standing_routes set name = repeat('b', 33) where id = v_route;
        raise exception '0537 self-assert FAIL: a route took 33 characters';
      exception when check_violation then null;
      end;
    end if;
    raise exception using errcode = 'ZP537', message = 'rolled back';
  exception when sqlstate 'ZP537' then null;
  end;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0537 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0537 self-assert ok: NAMES ARE WHOLE. Checks at 32; fleets made whole %, routes %; probe 32 taken, 33 refused. % ms.',
    v_fixed_f, v_fixed_r, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
