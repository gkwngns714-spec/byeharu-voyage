-- ═════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 288 - THE WEEK IS A RACE  (migration 0594; docs/dev-log/2026-12-27-the-week-is-a-race.md)
--
--   The houses' board is ranked by the ONE profit (public.week_profit: the sum of a house's sales' trip_net) over the ONE week
--   (public.week_start), the figure HQ prints as Earned, for a merchant house as for her. Played through the history job
--   (public.tick_history), public.houses_week_settle, world.houses_week and world.week_prices, rolled back by proof.mjs. The scene: her
--   company and three probe merchant houses, each founded as a house (so a sale names its fleet as every sale does).
--
-- @pass WR_JOB      the history job's run adds each house's sales of its window to her week once: a second run adds nothing, a later
--                   sale is added to the same row, and a house with no sale stands at 0
-- @pass WR_FIGURE   her figure on the board is the sum of world.week_prices' Earned; a cargo bought, a wage, a gift and a hull order
--                   move neither; her place, the tie, the house ahead and the gap are against the merchants' rows
-- @pass WR_ZERO     a company that has sold nothing reads a figure of 0 and a place below every house that earned (the client's invitation)
-- @pass WR_AGAIN    a mark older than a merchant's rows live starts the count again, never before this week's start; the read then
--                   says `since` and serves no place and no board
-- @pass WR_WEEKS    three weeks are kept (this, the last, the one before), an older one deleted
-- @pass WR_TURN     just after a turn (the count's mark before the week's start, or no row of the week yet) no place and no board
--                   are served and the read says `starting`: never a board of her alone ("1 of 1")
-- @pass WR_LAST     last week is served only once it ENDED counted whole (the settle stamps it when its count passes the week's
--                   end unbroken; a count that began after the week did never stamps it): its top three, her final place, the
--                   house ahead and how she moved from the week before
-- @pass WR_KEPT     a count started again in the middle of this week takes this week's place away and leaves last week's result
-- ═════════════════════════════════════════════════════════════════════════════════════════════════
do $p$
declare
  c_a constant uuid := '00000000-0594-4000-8000-000000028801';
  c_z constant uuid := '00000000-0594-4000-8000-000000028802';
  v_wk    timestamptz := public.week_start(now());
  v_week  date := (public.week_start(now()) at time zone 'Asia/Seoul')::date;
  v_port  uuid := (select p.id from public.ports p where p.code = 'LIS');
  v_keep  interval := make_interval(hours => public.wc_int('npc_retention_hours'));
  v_a uuid; v_z uuid; m1 uuid; m2 uuid; m3 uuid;
  v_fa text; v_f1 text; v_f2 text;
  v_r jsonb; v_s jsonb; v_e bigint;
begin
  v_a := public.new_house(c_a, 'Casa da Corrida 288', 'PRT');
  v_z := public.new_house(c_z, 'Casa Parada 288', 'PRT');
  m1 := public.new_house('00000000-0594-4000-8000-000000028811', 'Mercador Um 288', 'PRT');
  m2 := public.new_house('00000000-0594-4000-8000-000000028812', 'Mercador Dois 288', 'PRT');
  m3 := public.new_house('00000000-0594-4000-8000-000000028813', 'Mercador Tres 288', 'PRT');
  update public.players set is_npc = true, auth_uid = null where id in (m1, m2, m3);
  insert into public.npc_houses (player_id, roster_ord, ink, blurb, master, home_port_id, capital, patience) values
    (m1, 900288, 'prt', 'A probe of proof 288.', 'Probe', v_port, 1000, 0.1),
    (m2, 900289, 'prt', 'A probe of proof 288.', 'Probe', v_port, 1000, 0.1),
    (m3, 900290, 'prt', 'A probe of proof 288.', 'Probe', v_port, 1000, 0.1);
  select f.name into v_fa from public.fleets f where f.player_id = v_a;
  select f.name into v_f1 from public.fleets f where f.player_id = m1;
  select f.name into v_f2 from public.fleets f where f.player_id = m2;

  update public.world_config set value = 'true'::jsonb where key = 'houses_board_enabled';
  update public.world_config set value = to_jsonb(0) where key = 'history_ledger_lag_seconds';   -- this transaction's rows are in the job's window
  -- the marks as a run just before this instant left them, the count unbroken for three weeks
  update public.history_mark set ledger_through = now() - interval '1 microsecond', houses_through = now() - interval '1 microsecond', houses_since = v_wk;

  -- ── WR_JOB ──
  perform public.credit(m1, 'SELL', 3000, public.emit_event(m1, 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_f1, 'good', 'Salt', 'qty', 10, 'total', 3000, 'cost', 1900, 'profit', 1100, 'trip_net', 1000)));
  perform public.credit(m2, 'SELL', 600, public.emit_event(m2, 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_f2, 'good', 'Salt', 'qty', 2, 'total', 600, 'cost', 100, 'profit', 500, 'trip_net', 400)));
  perform public.credit(m1, 'BUY', -700, public.emit_event(m1, 'BOUGHT', jsonb_build_object('port', 'LIS', 'fleet', v_f1, 'good', 'Salt', 'qty', 5, 'total', 700)));
  v_s := public.tick_history(now());
  if jsonb_typeof(v_s -> 'phases' -> 'houses') <> 'object' or (v_s -> 'phases' -> 'houses' ->> 'again')::boolean
     or (select w.net from public.houses_week w where w.week = v_week and w.player_id = m1) is distinct from 1000
     or (select w.net from public.houses_week w where w.week = v_week and w.player_id = m2) is distinct from 400
     or (select w.net from public.houses_week w where w.week = v_week and w.player_id = m3) is distinct from 0
     or (select m.houses_through from public.history_mark m) is distinct from now() then
    raise exception 'PROOF 288 FAIL: the job did not add the window''s sales (1,000 / 400 / 0): %', v_s -> 'phases' -> 'houses';
  end if;
  v_s := public.tick_history(now());
  if (v_s -> 'phases' -> 'houses' ->> 'written')::int <> 0 or (public.houses_week_settle(now()) ->> 'written')::int <> 0
     or (select w.net from public.houses_week w where w.week = v_week and w.player_id = m1) <> 1000 then
    raise exception 'PROOF 288 FAIL: a second run of the same window added again: %', v_s -> 'phases' -> 'houses';
  end if;
  -- a later sale (its window opened by hand: every row of one transaction shares its instant) is added to the same row
  update public.history_mark set houses_through = now() - interval '1 microsecond';
  delete from public.houses_week w where w.week = v_week and w.player_id in (m1, m2);
  insert into public.houses_week (week, player_id, net) values (v_week, m1, 5000), (v_week, m2, 0);
  v_s := public.houses_week_settle(now());
  if (select w.net from public.houses_week w where w.week = v_week and w.player_id = m1) <> 6000
     or (select w.net from public.houses_week w where w.week = v_week and w.player_id = m2) <> 400 then
    raise exception 'PROOF 288 FAIL: a window''s sales are not added to the week''s row: %', v_s;
  end if;
  update public.houses_week set net = 1000 where week = v_week and player_id = m1;
  raise notice 'PASS: WR_JOB — the run added 1,000 and 400 once (a second run 0 rows), a house with no sale at 0, a later window added to the same row; settle % ms', v_s ->> 'ms';

  -- ── WR_FIGURE ──
  perform cmd.assume_identity(c_a);
  perform public.credit(v_a, 'SELL', 900, public.emit_event(v_a, 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_fa, 'good', 'Salt', 'qty', 10, 'total', 900, 'cost', 400, 'profit', 500, 'tax', 50, 'wages', 30, 'dock_fee', 20, 'trip_net', 400)));
  perform public.credit(v_a, 'BUY', -500, public.emit_event(v_a, 'BOUGHT', jsonb_build_object('port', 'LIS', 'fleet', v_fa, 'good', 'Salt', 'qty', 10, 'total', 500)));
  perform public.credit(v_a, 'WAGES', -30, null);
  perform public.credit(v_a, 'CAPITAL_GIFT', 40000, null);
  perform public.credit(v_a, 'BUILD', -20000, null);
  v_r := world.houses_week();
  select coalesce(sum(e.value::bigint), 0) into v_e from jsonb_each_text(world.week_prices() -> 'earned') e;
  if v_e <> 400 or (v_r -> 'you' ->> 'net')::bigint is distinct from v_e
     or (v_r -> 'you' ->> 'position')::int <> 2 or not (v_r -> 'you' ->> 'tied')::boolean or not (v_r -> 'you' ->> 'live')::boolean
     or v_r -> 'you' -> 'ahead' ->> 'name' <> 'Mercador Um 288' or (v_r -> 'you' -> 'ahead' ->> 'gap')::bigint <> 600
     or v_r -> 'board' -> 0 ->> 'company_name' <> 'Mercador Um 288' or (v_r -> 'board' -> 0 ->> 'position')::int <> 1
     or (select count(*) from jsonb_array_elements(v_r -> 'board') e where (e ->> 'is_you')::boolean and (e ->> 'position')::int = 2 and (e ->> 'net')::bigint = 400) <> 1
     or (v_r ->> 'houses')::int <> (select count(*) from public.houses_week w where w.week = v_week) + 1
     or v_r ? 'since' or v_r ? 'starting' or (v_r ->> 'week')::date <> v_week then
    raise exception 'PROOF 288 FAIL: her figure is not her Earned (%), or her place is not 2nd (tied), 600 behind: % / %', v_e, v_r -> 'you', v_r -> 'board';
  end if;
  raise notice 'PASS: WR_FIGURE — Earned % = her figure on the board; a buy, a wage, a gift and a hull order moved neither; 2nd (tied with Mercador Dois) of %, 600 behind Mercador Um', v_e, v_r ->> 'houses';

  -- ── WR_ZERO ──
  perform cmd.assume_identity(c_z);
  v_r := world.houses_week();
  if (v_r -> 'you' ->> 'net')::bigint <> 0 or (v_r -> 'you' ->> 'position')::int <> (select count(*) from public.houses_week w where w.week = v_week and w.net > 0) + 1
     or v_r -> 'you' -> 'ahead' ->> 'name' is null then
    raise exception 'PROOF 288 FAIL: a company with no sale does not read 0 below the houses that earned: %', v_r -> 'you';
  end if;
  raise notice 'PASS: WR_ZERO — no sale: figure 0, place % (every house that earned is ahead)', v_r -> 'you' ->> 'position';

  -- ── WR_AGAIN ──
  update public.history_mark set houses_through = now() - v_keep - interval '1 second';
  v_s := public.houses_week_settle(now());
  if not (v_s ->> 'again')::boolean or (v_s ->> 'since')::timestamptz <> greatest(now() - v_keep, v_wk)
     or (select m.houses_since from public.history_mark m) <> greatest(now() - v_keep, v_wk) then
    raise exception 'PROOF 288 FAIL: a mark older than a merchant''s rows did not start the count again: %', v_s;
  end if;
  update public.history_mark set houses_since = v_wk + interval '1 second';   -- a count begun after the week did (whenever this proof runs)
  v_r := world.houses_week();
  if (v_r ->> 'on')::boolean is not true or v_r -> 'you' <> 'null'::jsonb or v_r -> 'board' <> '[]'::jsonb
     or (v_r ->> 'since')::timestamptz <> v_wk + interval '1 second' or (v_r ->> 'next')::timestamptz <> v_wk + interval '7 days' then
    raise exception 'PROOF 288 FAIL: a week not counted whole served a place, or not its `since`: %', v_r;
  end if;
  raise notice 'PASS: WR_AGAIN — the count started again at % (never before the week''s start); a week not whole serves `since`, no place, no board', v_s ->> 'since';

  -- ── WR_WEEKS ──
  insert into public.houses_week (week, player_id, net) values
    (v_week - 7, m2, 700), (v_week - 7, m1, 500), (v_week - 7, m3, 0),
    (v_week - 14, m1, 10), (v_week - 14, m2, 60), (v_week - 21, m1, 7);
  perform public.houses_week_settle(now());
  if exists (select 1 from public.houses_week w where w.week < v_week - 14)
     or (select count(*) from public.houses_week w where w.week in (v_week - 7, v_week - 14) and w.player_id in (m1, m2, m3)) <> 5 then
    raise exception 'PROOF 288 FAIL: the weeks kept are not this, the last and the one before';
  end if;
  raise notice 'PASS: WR_WEEKS — this week, the last and the one before kept; an older week deleted';

  -- ── WR_TURN ──
  perform cmd.assume_identity(c_a);
  update public.history_mark set houses_since = v_wk, houses_through = v_wk - interval '1 microsecond';
  v_r := world.houses_week();
  if (v_r ->> 'starting')::boolean is not true or v_r -> 'you' <> 'null'::jsonb or v_r -> 'board' <> '[]'::jsonb or v_r ? 'since' then
    raise exception 'PROOF 288 FAIL: a week whose start the count has not passed served a place: %', v_r;
  end if;
  update public.history_mark set houses_through = greatest(now(), v_wk);
  create temp table held_288 on commit drop as select * from public.houses_week w where w.week = v_week;
  delete from public.houses_week w where w.week = v_week;
  v_r := world.houses_week();
  if (v_r ->> 'starting')::boolean is not true or v_r -> 'you' <> 'null'::jsonb or v_r -> 'board' <> '[]'::jsonb or (v_r ->> 'houses')::int <> 0 then
    raise exception 'PROOF 288 FAIL: a week with no row yet served her alone: %', v_r;
  end if;
  insert into public.houses_week select * from held_288;
  if world.houses_week() ? 'starting' or (world.houses_week() -> 'you' ->> 'position')::int is null then
    raise exception 'PROOF 288 FAIL: the week reached, the place is not served: %', world.houses_week();
  end if;
  raise notice 'PASS: WR_TURN — the mark before the week''s start, or no row of the week: `starting`, no place, no board, 0 houses; reached, her place again';

  -- ── WR_LAST ── (the count unbroken since this week's start only: last week is not stamped, and not served)
  v_s := public.houses_week_settle(now());
  if (select m.houses_whole from public.history_mark m) <> '{}' or world.houses_week() -> 'last' <> 'null'::jsonb then
    raise exception 'PROOF 288 FAIL: a last week the count began after the start of was stamped or served: %', v_s;
  end if;
  -- unbroken since last week's start, but the count has not passed its end: not stamped (a merchant's rows live long for this step,
  -- so a mark a second before the week's start is not a gap)
  update public.world_config set value = to_jsonb(400) where key = 'npc_retention_hours';
  update public.history_mark set houses_since = v_wk - interval '7 days', ledger_through = v_wk - interval '1 second', houses_through = v_wk - interval '1 second';
  v_s := public.houses_week_settle(now());
  if (select m.houses_whole from public.history_mark m) <> '{}' or world.houses_week() -> 'last' <> 'null'::jsonb then
    raise exception 'PROOF 288 FAIL: a last week the count has not passed the end of was stamped or served: %', v_s;
  end if;
  -- the count passes its end: stamped; the week before it was not whole, so no `before`
  update public.history_mark set ledger_through = greatest(now(), v_wk), houses_through = greatest(now(), v_wk);
  v_s := public.houses_week_settle(now());
  if (select m.houses_whole from public.history_mark m) is distinct from array[v_week - 7] then
    raise exception 'PROOF 288 FAIL: last week, counted whole to its end, was not stamped: %', v_s;
  end if;
  -- her rows by hand, after the settle: she has no login in this world, so the settle keeps no row of hers; the read only reads them
  insert into public.houses_week (week, player_id, net) values (v_week - 7, v_a, 600), (v_week - 14, v_a, 5);
  v_r := world.houses_week() -> 'last';
  if (v_r ->> 'week')::date <> v_week - 7 or jsonb_array_length(v_r -> 'board') <> 3
     or v_r -> 'board' -> 0 ->> 'company_name' <> 'Mercador Dois 288' or not (v_r -> 'board' -> 1 ->> 'is_you')::boolean
     or v_r -> 'board' -> 2 ->> 'company_name' <> 'Mercador Um 288'
     or (v_r -> 'you' ->> 'position')::int <> 2 or (v_r -> 'you' ->> 'net')::bigint <> 600 or (v_r -> 'you' ->> 'tied')::boolean
     or v_r -> 'you' -> 'ahead' ->> 'name' <> 'Mercador Dois 288' or (v_r -> 'you' -> 'ahead' ->> 'gap')::bigint <> 100
     or v_r -> 'you' ? 'before' then
    raise exception 'PROOF 288 FAIL: last week is not its top three and her 2nd place 100 behind, with no `before` (that week did not end whole): %', v_r;
  end if;
  update public.history_mark set houses_whole = array[v_week - 14, v_week - 7];
  v_r := world.houses_week() -> 'last';
  if (v_r -> 'you' -> 'before' ->> 'position')::int <> 3 or (v_r -> 'you' -> 'before' ->> 'houses')::int <> 3 then
    raise exception 'PROOF 288 FAIL: the week before is not her 3rd of 3: %', v_r -> 'you';
  end if;
  raise notice 'PASS: WR_LAST — stamped only when counted whole to its end; last week: Mercador Dois, her (2nd, 100 behind), Mercador Um; 3rd of 3 the week before';

  update public.world_config set value = to_jsonb((extract(epoch from v_keep) / 3600)::int) where key = 'npc_retention_hours';

  -- ── WR_KEPT ── (both marks before the oldest instant a merchant's rows stand: a gap, and a window with nothing in it)
  update public.history_mark set houses_through = now() - v_keep - interval '1 second', ledger_through = now() - v_keep - interval '1 second';
  v_s := public.houses_week_settle(now());
  insert into public.houses_week (week, player_id, net) values (v_week - 7, v_a, 600), (v_week - 14, v_a, 5);   -- hers again (no login: the settle removed them)
  update public.history_mark set houses_since = greatest(houses_since, v_wk + interval '1 second');   -- as a restart later in the week leaves it
  if not (v_s ->> 'again')::boolean or (select m.houses_whole from public.history_mark m) is distinct from array[v_week - 14, v_week - 7]
     or world.houses_week() -> 'last' is distinct from v_r or world.houses_week() -> 'you' <> 'null'::jsonb or not (world.houses_week() ? 'since') then
    raise exception 'PROOF 288 FAIL: a count started again took last week''s result away, or kept this week''s place: % / %', v_s, world.houses_week();
  end if;
  -- two weeks on, the stamps older than the rows are gone with them
  if (public.houses_week_settle(now() + interval '14 days') -> 'whole') @> to_jsonb(array[v_week - 14]) then
    raise exception 'PROOF 288 FAIL: a stamp outlived its week''s rows';
  end if;
  raise notice 'PASS: WR_KEPT — the count started again mid-week: this week says `since` and no place, last week''s top three and her place stand; old stamps go with their rows';
end $p$;
