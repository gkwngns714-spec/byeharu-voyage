-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 170 - THE HOUSES' BOARD  (migration 0467; docs/design/content-plan-2026-11.md 5.3 item 5, 5.6; docs/dev-log/2026-11-22-houses-board.md)
--
--   Dark and lit, through public.houses_week_settle, world.houses_week, public.settle_standings and the history job (public.tick_history),
--   rolled back with proof.mjs's transaction. The scene: three probe merchant houses and two probe companies, one with a login (the shim's
--   one sign-in) and one test company (an id no login matches).
--   0594 (THE WEEK IS A RACE) moved the board's measure to the one profit of a week (public.week_profit) over public.week_start's week:
--   the figures, the places, the gap, the weeks kept and the job's count are PROOF 288's. This proof keeps the switch, who is on the
--   board, and the roster.
--
-- @pass HB_DARK      dark: the read answers {"on": false}, the settle writes nothing, the history job's run writes no board row
-- @pass HB_TEST_OFF  lit: the test company is on neither board (houses' and Captains'); the company with a login is on both
-- @pass HB_ROSTER    lit: every merchant house and every company with a login has this week's row; a house gone from the roster leaves
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_uid   constant uuid := '00000000-0000-4000-8000-000000000a17';   -- the shim's one sign-in (0467)
  v_week  date := (public.week_start(now()) at time zone 'Asia/Seoul')::date;   -- 0594: the Monday of the Korean week
  v_nat   uuid := (select n.id from public.nations n where n.code = 'PRT');
  v_port  uuid := (select p.id from public.ports p where p.code = 'LIS');
  v_live  uuid;
  v_test  uuid;
  m1 uuid; m2 uuid; m3 uuid;
  v_r     jsonb;
  v_n     int;
begin
  if to_regclass('auth.users') is null or not exists (select 1 from auth.users u where u.id = c_uid) then
    raise exception 'PROOF 170 FAIL: the shim''s sign-in is not in auth.users';
  end if;
  select p.id into v_live from public.players p where p.auth_uid = c_uid;
  if v_live is null then
    insert into public.players (auth_uid, company_name, nation_id, ducats, is_npc) values (c_uid, 'Casa Viva 170', v_nat, 0, false) returning id into v_live;
  end if;
  insert into public.players (auth_uid, company_name, nation_id, ducats, is_npc) values ('00000000-0170-4000-8000-0000000000c1', 'Casa Prova 170', v_nat, 0, false) returning id into v_test;
  insert into public.players (auth_uid, company_name, nation_id, ducats, is_npc) values (null, 'Casa Uno 170', v_nat, 0, true) returning id into m1;
  insert into public.players (auth_uid, company_name, nation_id, ducats, is_npc) values (null, 'Casa Due 170', v_nat, 0, true) returning id into m2;
  insert into public.players (auth_uid, company_name, nation_id, ducats, is_npc) values (null, 'Casa Tre 170', v_nat, 0, true) returning id into m3;
  insert into public.npc_houses (player_id, roster_ord, ink, blurb, master, home_port_id, capital, patience) values
    (m1, 900170, 'prt', 'A probe of proof 170.', 'Probe', v_port, 1000, 0.1),
    (m2, 900171, 'prt', 'A probe of proof 170.', 'Probe', v_port, 1000, 0.1),
    (m3, 900172, 'prt', 'A probe of proof 170.', 'Probe', v_port, 1000, 0.1);

  -- ── DARK ──
  if public.wc('houses_board_enabled') <> 'false'::jsonb then
    raise exception 'PROOF 170 FAIL: the switch is not dark in the shipped world';
  end if;
  perform cmd.assume_identity(c_uid);
  if world.houses_week() <> '{"on": false}'::jsonb or public.houses_week_settle(now()) is not null then
    raise exception 'PROOF 170 FAIL: dark, the read or the settle answered: %', world.houses_week();
  end if;
  v_r := public.tick_history(now());
  if exists (select 1 from public.houses_week) or (v_r -> 'phases' ? 'houses') and v_r -> 'phases' -> 'houses' <> 'null'::jsonb then
    raise exception 'PROOF 170 FAIL: dark, the history job wrote the board: %', v_r -> 'phases';
  end if;
  raise notice 'PASS: HB_DARK — {"on": false}, the settle null, the job''s run wrote no row';

  -- ── LIT ──
  update public.world_config set value = 'true'::jsonb where key = 'houses_board_enabled';
  v_r := public.houses_week_settle(now());
  if v_r is null or (v_r ->> 'new')::int < 4 then
    raise exception 'PROOF 170 FAIL: lit, the settle wrote no row for the houses on the board: %', v_r;
  end if;

  perform public.settle_standings('2099-01-01 00:00:00+00');
  if exists (select 1 from public.houses_week w where w.player_id = v_test)
     or not exists (select 1 from public.houses_week w where w.week = v_week and w.player_id = v_live)
     or exists (select 1 from public.standings s where s.board_slot = public.standings_slot_of('2099-01-01 00:00:00+00') and s.player_id = v_test)
     or not exists (select 1 from public.standings s where s.board_slot = public.standings_slot_of('2099-01-01 00:00:00+00') and s.player_id = v_live) then
    raise exception 'PROOF 170 FAIL: lit, the test company is on a board, or the company with a login is off one';
  end if;
  update public.world_config set value = 'false'::jsonb where key = 'houses_board_enabled';
  perform public.settle_standings('2099-01-01 00:10:00+00');
  if not exists (select 1 from public.standings s where s.board_slot = public.standings_slot_of('2099-01-01 00:10:00+00') and s.player_id = v_test) then
    raise exception 'PROOF 170 FAIL: dark, the Captains board is not today''s (the test company left it)';
  end if;
  update public.world_config set value = 'true'::jsonb where key = 'houses_board_enabled';
  raise notice 'PASS: HB_TEST_OFF — the test company on neither board lit (and on Captains dark), the company with a login on both';

  select count(*) into v_n from public.houses_week w where w.week = v_week;
  if v_n <> (select count(*) from public.npc_houses) + (select count(*) from public.players p join auth.users u on u.id = p.auth_uid where not p.is_npc)
     or exists (select 1 from public.houses_week w where w.week <> v_week) then
    raise exception 'PROOF 170 FAIL: lit, this week''s rows are not one a house on the board: %', v_n;
  end if;
  delete from public.npc_houses where player_id = m3;
  perform public.houses_week_settle(now());
  if exists (select 1 from public.houses_week w where w.player_id = m3) or not exists (select 1 from public.houses_week w where w.player_id = m2) then
    raise exception 'PROOF 170 FAIL: a house gone from the roster is still on the board, or another left with it';
  end if;
  raise notice 'PASS: HB_ROSTER — % rows this week (one a house on the board), a house gone from the roster removed', v_n;
end $p$;
