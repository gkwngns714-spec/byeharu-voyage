-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 0537 - NAMES ARE WHOLE  (a repair: the three merchant names cut at 24 characters take their city's whole short name)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER'S STANDING RULE: never cut a name. The desktop review of 2026-11-30 (row 391) found Routes showing "Droga Sanlucar de Barram":
--   the merchants' seed (0105) cut their fleets' names at 24 characters, the most public.fleets (0004) and public.standing_routes (0092) held.
-- MEASURED ON PROD (read only, 2026-11-30): 24 names of exactly 24 characters; 14 rows (fleets and their routes) are three CUT names, every one a
--   harbour's whole name cut short: "Droga Sanlucar de Barram", "Course Kingston upon Hul", "Voyage Kingston upon Hul". The others are whole
--   ("Rejse Kingston upon Hull", "Hat Island of Mozambique", "Yol Island of Mozambique"). No fleet is a company's name cut (0341, 0404).
-- WHAT, DECIDED BY DEFAULT: the 24-character limit STAYS (every fleet door, new, armada, move and rename, refuses a longer name by it; proof 57);
--   the three cut names take the whole name those cities are known by: "Droga Sanlucar" (Sanlucar de Barrameda is Sanlucar), "Course Hull" and
--   "Voyage Hull" (Kingston upon Hull is Hull). Nothing is cut; the owner may choose other words.
-- NOT CHANGED: every check and door, every other name, row, function, knob or switch. Nothing reads a fleet or a route by its name (0093).
-- ROWS: 14 updated (prod), 0 inserted. budget: no table, no cron job, no index, no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: row locks on the 14 rows. BUDGET: statement_timeout 60 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward): a migration naming them back (the cut names are kept in this file).
-- SELF-ASSERT: no name in fleets or routes is one of the three cut forms; every row that was one has its whole name; both checks still 24.
-- news: none (a repair a player sees as a whole name).
-- VERSION: 0537 (after 0536 `best-sales-fast`).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  v_t0     timestamptz := clock_timestamp();
  c_cut    constant text[] := array['Droga Sanlucar de Barram', 'Course Kingston upon Hul', 'Voyage Kingston upon Hul'];
  c_whole  constant text[] := array['Droga Sanlucar', 'Course Hull', 'Voyage Hull'];
  v_cut_f  int;
  v_cut_r  int;
  v_fixed_f int := 0;
  v_fixed_r int := 0;
  v_n      int;
  i        int;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  select count(*) into v_cut_f from public.fleets where name = any(c_cut);
  select count(*) into v_cut_r from public.standing_routes where name = any(c_cut);

  -- ── 1. THE THREE CUT NAMES, WHOLE ──
  for i in 1 .. cardinality(c_cut) loop
    update public.fleets set name = c_whole[i] where name = c_cut[i];
    get diagnostics v_n = row_count; v_fixed_f := v_fixed_f + v_n;
    update public.standing_routes set name = c_whole[i] where name = c_cut[i];
    get diagnostics v_n = row_count; v_fixed_r := v_fixed_r + v_n;
  end loop;

  -- ── 2. SELF-ASSERT ──
  if pg_get_constraintdef((select oid from pg_constraint where conrelid = 'public.fleets'::regclass and conname = 'fleets_name_check')) not like '%<= 24%'
     or pg_get_constraintdef((select oid from pg_constraint where conrelid = 'public.standing_routes'::regclass and conname = 'standing_routes_name_length')) not like '%<= 24%' then
    raise exception '0537 self-assert FAIL: a check moved';
  end if;
  if v_fixed_f <> v_cut_f or v_fixed_r <> v_cut_r
     or exists (select 1 from public.fleets where name = any(c_cut))
     or exists (select 1 from public.standing_routes where name = any(c_cut)) then
    raise exception '0537 self-assert FAIL: cut names left (fleets % of %, routes % of %)', v_fixed_f, v_cut_f, v_fixed_r, v_cut_r;
  end if;
  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0537 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0537 self-assert ok: NAMES ARE WHOLE. Checks still 24; fleets made whole %, routes %. % ms.',
    v_fixed_f, v_fixed_r, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
