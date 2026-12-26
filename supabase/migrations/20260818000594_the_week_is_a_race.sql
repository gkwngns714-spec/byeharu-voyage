-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none
-- 0594 - THE WEEK IS A RACE  (the houses' board is ranked by the ONE profit over the ONE week: her Earned; two re-cuts, two columns)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-27: "make this game a game". The week's end only repeated a figure she had already seen. HQ now says her place
--   among the trading houses and the gap to the house just ahead, and Monday's "Last week" opens on her final place.
-- THE TRAP: the houses' board (0467, 0473, 0474) counted cash in less cash out over a UTC week (public.history_company_day), while
--   HQ's Earned (0583, 0584) is the sum of her sales' trip profit over the Korean week (public.week_start). A place ranked by the
--   first beside an Earned told by the second is two figures that disagree: a cargo bought on Sunday and sold on Monday was a loss in
--   one week and a gain in the next on the board, and nothing on HQ.
-- WHAT: THE BOARD'S ONE MEASURE IS public.week_profit (0584: the sum of a house's sales' `trip_net`, 0474) OVER public.week_start's
--   WEEK, for the merchant houses as for her. Asked, not copied.
--   A merchant's ledger and events live npc_retention_hours (0097), so a week of them cannot be read at its end. The history job
--   (byeharu-voyage:history, minutes 12, 27, 42, 57; NEVER the beat) already settles the board on each run: public.houses_week_settle
--   now ADDS the profit of the sales in the ledger window it has not yet counted (its own mark) to each house's week, and no longer
--   recounts the cash of public.history_company_day.
--   public.history_mark   three columns (catalog only): houses_through (the board is counted up to here), houses_since (the count
--                         has been unbroken since here) and houses_whole (the weeks that ENDED counted whole: a later restart of
--                         the count does not take a finished week's result away).
--   public.houses_week    same table, same key; `week` is now the Monday of the Korean week and `net` the week's profit. Its old
--                         rows (the cash of two UTC weeks, about 1,750) are removed here; three weeks are kept (this, the last and
--                         the one before, so last week's place can say how it moved).
--   public.houses_week_settle(now)   RE-CUT. Lit: a row at 0 for every house on the board this week (written once a week), the
--                         window's sales added to the houses that sold, the marks moved, old weeks and houses off the board removed.
--                         A run that finds its mark older than npc_retention_hours (a merchant's rows may be gone) STARTS THE COUNT
--                         AGAIN from the oldest instant every row still stands, never before this week's start, and says so in
--                         houses_since. Dark: null at once.
--   world.houses_week()   RE-CUT, same door, same keys. Your figure is public.week_profit over this week, counted in the read: the
--                         sum of the Earned HQ prints. Your place, tie and the house ahead are against the other houses' rows.
--                         NEW KEYS: `since` (only while this week's count is not whole: then no place and no board are served,
--                         because the houses were not counted over the week her Earned covers), `starting` (only just after a
--                         turn, until the job's count has reached the new week: no place and no board either, never "1 of 1")
--                         and `last` (last week once it ended counted whole: its top three, how many houses, your final place,
--                         the house ahead, and `before`, your place the week before that when it ended whole too). `through` and
--                         `age_seconds` are the board's own mark.
-- THE FIRST WEEK: the count starts at this file's first job run, from npc_retention_hours before it. Deployed within that time after
--   a Monday 00:00 Korean time turn, the week is whole at once; deployed later, the place is first told after the next turn (the read
--   says `since`, the client says when the ranking starts). Honest by construction, not by a backfill that cannot be made.
-- NOT CHANGED: public.week_profit, world.week_prices, public.close_week, public.fleet_weeks, public.history_company_day and its
--   job's other steps, public.tick_history (it calls the settle as before), the Captains board, any switch or knob, any cron job.
--   fair_gift_enabled no longer reaches the board (a gift and a hull order were never a sale's profit); the gift's worth is as 0474.
-- LOAD: fewer writes than before. The settle wrote every house whose cash moved in the window (a buy, a wage, a sale: about 800 rows
--   a run); it now writes only the houses that SOLD in the window, and one row a house once a week. It reads the window's SELL rows
--   once (ledger_created_at) and asks public.week_profit for each house that sold (ledger_player_created, events_pkey). The read is
--   one tiny table (three weeks, about 2,600 rows) and her own week's SELL rows, as world.week_prices reads them.
--   -- budget: none (no table, no index, no cron job, no reschedule, no autovacuum or fillfactor setting; nothing on the beat).
--   -- retention: three weeks of public.houses_week (public.houses_week_settle deletes every older week on each run), about 880 rows a week.
-- LOCKS: ALTER TABLE history_mark ADD COLUMN x3 (catalog only; it waits for a history run in flight, lock_timeout 5 s, and fails
--   rather than wait longer); DELETE of the board's old rows; CREATE OR REPLACE x2. TIME: a second. statement_timeout 60 s.
-- ROLLBACK (forward, owner only): QUICK, houses_board_enabled false (the read answers {"on": false}; HQ prints no place). Full: a new
--   migration re-creating 0474's two bodies and deleting the board's rows; the two columns may stay.
-- SELF-ASSERT: no other function moved; the two bodies' grants, volatility, definer, search path and owner unmoved; no knob moved;
--   the read STABLE, registered, for authenticated alone; the settle and the table for no client. THE PROBE (rolled back; its window
--   is the probe's own instant, so no real ledger row is read): dark the read answers {"on": false} and the settle null; lit, two
--   probe merchants' sales and her own (26 + 5, 0583's figures) rank her 2nd, 969 behind, and a cargo bought moves nothing; a second
--   settle adds nothing; a week whose count is not whole, and a week the count has not reached yet, serve no place; last week reads
--   its top three, her final place and how it moved, and still does after the count starts again. Proof 288 plays the job, the restart, the weeks kept and the cost.
-- THE CLIENT (same PR) reads the same door; an older client reads the same keys it always did.
-- VERSION: 0594 (0593 is the head; this file leans on 0467, 0473, 0572 and 0584).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_settle constant text := 'public.houses_week_settle(timestamp with time zone)';
  c_read   constant text := 'world.houses_week()';
  c_ua     constant uuid := '00000000-0594-4000-8000-0000000000a1';
  c_ub     constant uuid := '00000000-0594-4000-8000-0000000000b1';
  c_uc     constant uuid := '00000000-0594-4000-8000-0000000000c1';
  v_t0         timestamptz := clock_timestamp();
  v_fn_before  text;
  v_meta       text;
  v_cfg_before text;
  v_lived      boolean := false;
  v_port       uuid;
  v_a          uuid;
  v_b          uuid;
  v_c          uuid;
  v_name       text;
  v_ev         uuid;
  v_wk         timestamptz := public.week_start(now());
  v_week       date := (public.week_start(now()) at time zone 'Asia/Seoul')::date;
  v_r          jsonb;
  v_s          jsonb;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure(c_settle) is null or to_regprocedure(c_read) is null or to_regclass('public.houses_week') is null
     or to_regclass('public.history_mark') is null then
    raise exception '0594 refuses: 0467 (the houses'' board) is not in this world';
  end if;
  if to_regprocedure('public.week_profit(uuid,timestamp with time zone,timestamp with time zone)') is null
     or to_regprocedure('public.week_start(timestamp with time zone)') is null then
    raise exception '0594 refuses: 0572 (the week) or 0584 (the one profit of a week) is not in this world';
  end if;
  if exists (select 1 from information_schema.columns c
              where c.table_schema = 'public' and c.table_name = 'history_mark' and c.column_name in ('houses_through', 'houses_since', 'houses_whole')) then
    raise exception '0594 refuses: it has been applied once';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid not in (c_settle::regprocedure, c_read::regprocedure);
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid in (c_settle::regprocedure, c_read::regprocedure);
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE MARKS, AND THE OLD MEASURE'S ROWS OUT ──
  alter table public.history_mark add column houses_through timestamptz, add column houses_since timestamptz,
                                  add column houses_whole date[] not null default '{}';
  comment on column public.history_mark.houses_through is
    '0594: the houses'' board (public.houses_week) has counted the ledger''s sales up to here. Written by public.houses_week_settle alone.';
  comment on column public.history_mark.houses_since is
    '0594: the houses'' board''s count has been unbroken since here: a week that starts before it was not counted whole, and is served no place.';
  comment on column public.history_mark.houses_whole is
    '0594: the weeks (their Mondays, as public.houses_week.week) that ENDED counted whole: stamped by public.houses_week_settle when its count passes a week''s end unbroken, kept as long as the week''s rows. A finished week keeps its result when the count later starts again.';
  -- the cash of two UTC weeks (0467 / 0474): another measure under the same key, so it goes (this table is not append-only)
  delete from public.houses_week;
  comment on table public.houses_week is
    '0467/0594: THE HOUSES'' BOARD. One row a house (a merchant house, or a company with a login) a week: week = the Monday of the Korean '
    'week (public.week_start), net = the sum of her sales'' trip profit in it (public.week_profit, the one profit of a week: HQ''s Earned). '
    'Added by public.houses_week_settle from each ledger window it has not counted, read only by world.houses_week. Three weeks are kept. '
    'No foreign key (as history_company_day).';

  -- ── 3. THE SETTLE ──
  execute $f$
create or replace function public.houses_week_settle(p_now timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0467: THE HOUSES' BOARD, counted. Called by public.tick_history at the end of each run (byeharu-voyage:history), right after the job
-- moved its ledger mark. Dark: null at once, nothing read or written.
-- 0594: THE WEEK IS A RACE. A house's week is the ONE profit of a week (public.week_profit: the sum of her sales' trip_net) over the
-- ONE week (public.week_start, Monday 00:00 Korean time): the figure HQ prints as Earned, for a merchant house as for a company. It
-- was the cash of public.history_company_day over a UTC week. A merchant's ledger lives npc_retention_hours, so the week is ADDED as
-- it goes: each run adds the sales of the window it has not counted, (history_mark.houses_through, history_mark.ledger_through], each
-- to the week its instant falls in. A run that finds its mark older than a merchant's rows live starts the count again from the oldest
-- instant every row still stands (never before this week's start) and writes that instant to houses_since: a week that starts before
-- it was not counted whole, and world.houses_week serves no place for it. A week whose end the count passes unbroken is stamped in
-- houses_whole: it ended whole, and keeps its result whatever happens to the count after it.
-- Lit, a run: a row at 0 for every house on the board this week (every merchant house; every company with a login), the window's
-- profit added to the houses that sold, the marks moved, every week older than the one before last and every house off the board removed.
declare
  v_t0    timestamptz := clock_timestamp();
  v_wk    timestamptz := public.week_start(p_now);
  v_week  date := (public.week_start(p_now) at time zone 'Asia/Seoul')::date;
  v_keep  timestamptz := p_now - make_interval(hours => public.wc_int('npc_retention_hours'));
  v_board uuid[];
  v_to    timestamptz;
  v_from  timestamptz;
  v_since timestamptz;
  v_whole date[];
  v_again boolean := false;
  v_new   int;
  v_up    int := 0;
  v_gone  int;
begin
  if not coalesce(public.wc('houses_board_enabled') = 'true'::jsonb, false) then
    return null;
  end if;
  select m.ledger_through, m.houses_through, m.houses_since, m.houses_whole into v_to, v_from, v_since, v_whole from public.history_mark m for update;
  if v_from is null or v_since is null or v_from < v_keep then
    v_from  := greatest(v_keep, v_wk);
    v_since := v_from;
    v_again := true;
  end if;

  v_board := array(select nh.player_id from public.npc_houses nh
                   union
                   select p.id from public.players p where not p.is_npc and exists (select 1 from auth.users u where u.id = p.auth_uid));

  insert into public.houses_week (week, player_id, net)
  select v_week, b.id, 0 from unnest(v_board) b(id)
   where not exists (select 1 from public.houses_week w where w.week = v_week and w.player_id = b.id);
  get diagnostics v_new = row_count;

  if v_to is not null and v_to > v_from then
    -- the houses that sold in the window, by the week of each sale; then the one rule, asked for that house over that part of the
    -- window (the rule reads [from, to); the window is (from, to], so both ends are moved one microsecond, the clock's own step)
    insert into public.houses_week as t (week, player_id, net)
    select (s.wk at time zone 'Asia/Seoul')::date, s.player_id, sum(e.n)::bigint
      from (select distinct l.player_id, public.week_start(l.created_at) as wk
              from public.ledger l
             where l.created_at > v_from and l.created_at <= v_to and l.kind = 'SELL' and l.player_id = any (v_board)) s
     cross join lateral public.week_profit(s.player_id,
                                           greatest(s.wk, v_from + interval '1 microsecond'),
                                           least(s.wk + interval '7 days', v_to + interval '1 microsecond')) e
     group by 1, 2
    having sum(e.n) <> 0
    on conflict (week, player_id) do update set net = t.net + excluded.net;
    get diagnostics v_up = row_count;
  end if;
  -- LAST WEEK ENDED WHOLE: the count has passed its end, unbroken since its start or before. Stamped once; the stamps live as long
  -- as the rows do.
  if v_to >= v_wk and v_since <= v_wk - interval '7 days' and not ((v_week - 7) = any (v_whole)) then
    v_whole := v_whole || (v_week - 7);
  end if;
  v_whole := array(select w from unnest(v_whole) w where w >= v_week - 14 order by w);
  update public.history_mark set houses_through = greatest(coalesce(v_to, v_from), v_from), houses_since = v_since, houses_whole = v_whole;

  delete from public.houses_week t
   where t.week < v_week - 14
      or not (t.player_id = any (v_board));
  get diagnostics v_gone = row_count;

  return jsonb_build_object('week', v_week, 'written', v_up, 'new', v_new, 'removed', v_gone, 'since', v_since, 'again', v_again, 'whole', to_jsonb(v_whole),
                            'ms', round(extract(epoch from clock_timestamp() - v_t0) * 1000));
end
$body$
  $f$;

  -- ── 4. THE READ ──
  execute $f$
create or replace function world.houses_week()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0467: THE HOUSES' BOARD, served. The top of this week's board (standings_board_size rows, competition ranking: two houses level are both
-- 2nd and the next is 4th), how many houses are on it, and YOUR place, figure and the house just ahead with the gap, whether or not you are
-- at the top. A row says a name, a flag, whether it is a company, and the week's profit: nothing else. Dark: {"on": false}.
-- 0594: THE WEEK IS A RACE. The week is public.week_start's (Monday 00:00 Korean time) and a house's figure the one profit of a week
-- (public.week_profit: the sum of her sales' trip_net), HQ's Earned. YOUR figure is that rule asked in this read over this week (0473:
-- live); the other houses' rows are the history job's count (`through`, `age_seconds`). `since`: this week's count is not whole (it
-- began after the week did), so no place and no board are served for it. `starting`: just after a turn, the job's count has not
-- reached this week yet (no row of it, or its mark is before the week's start): no place and no board either, for a board of her
-- alone would read "1 of 1". `last`: last week, once it ENDED counted whole (history_mark.houses_whole): its top three, its houses,
-- your final place, the house ahead of you, and `before`, your place the week before that when it ended whole too.
declare
  v_me    uuid := public.current_player_id();
  v_wk    timestamptz := public.week_start(now());
  v_week  date := (public.week_start(now()) at time zone 'Asia/Seoul')::date;
  v_size  int  := greatest(1, public.wc_int('standings_board_size'));
  v_at    timestamptz;
  v_since timestamptz;
  v_whole date[];
  v_n     int;
  v_net   bigint;
  v_pos   int;
  v_tied  boolean;
  v_you   jsonb;
  v_ahead jsonb;
  v_last  jsonb;
  v_lnet  bigint;
  v_bnet  bigint;
  v_lyou  jsonb;
begin
  if not coalesce(public.wc('houses_board_enabled') = 'true'::jsonb, false) then
    return jsonb_build_object('on', false);
  end if;
  select m.houses_through, m.houses_since, m.houses_whole into v_at, v_since, v_whole from public.history_mark m;
  select count(*)::int into v_n from public.houses_week w where w.week = v_week;

  -- ── LAST WEEK: it ended counted whole (stamped by the settle when its count passed the week's end unbroken) ──
  if (v_week - 7) = any (v_whole) and exists (select 1 from public.houses_week w where w.week = v_week - 7) then
    select w.net into v_lnet from public.houses_week w where w.week = v_week - 7 and w.player_id = v_me;
    if v_lnet is not null then
      select jsonb_build_object('name', pl.company_name, 'gap', a.net - v_lnet) into v_ahead
        from (select w.player_id, w.net from public.houses_week w
               where w.week = v_week - 7 and w.net > v_lnet and w.player_id <> v_me order by w.net, w.player_id limit 1) a
        join public.players pl on pl.id = a.player_id;
      select jsonb_build_object('position', (count(*) filter (where w.net > v_lnet))::int + 1,
                                'tied', count(*) filter (where w.net = v_lnet) > 0, 'net', v_lnet, 'ahead', v_ahead)
        into v_lyou
        from public.houses_week w where w.week = v_week - 7 and w.player_id <> v_me;
      -- HOW IT MOVED: her place the week before, when that week ended whole too and she was on its board
      if (v_week - 14) = any (v_whole) then
        select w.net into v_bnet from public.houses_week w where w.week = v_week - 14 and w.player_id = v_me;
        if v_bnet is not null then
          v_lyou := v_lyou || jsonb_build_object('before', (
            select jsonb_build_object('position', (count(*) filter (where w.net > v_bnet and w.player_id <> v_me))::int + 1, 'houses', count(*)::int)
              from public.houses_week w where w.week = v_week - 14));
        end if;
      end if;
    end if;
    v_last := jsonb_build_object(
      'week',   v_week - 7,
      'houses', (select count(*)::int from public.houses_week w where w.week = v_week - 7),
      'board', (
        select coalesce(jsonb_agg(jsonb_build_object(
                          'position', r.pos, 'tied', r.tied, 'company_name', pl.company_name, 'nation', n.code,
                          'company', not pl.is_npc, 'net', r.net, 'is_you', r.player_id is not distinct from v_me)
                        order by r.pos, pl.company_name), '[]'::jsonb)
          from (select q.player_id, q.net, q.pos, q.tied
                  from (select w.player_id, w.net,
                               (rank() over (order by w.net desc))::int as pos,
                               count(*) over (partition by w.net) > 1 as tied
                          from public.houses_week w where w.week = v_week - 7) q
                 order by q.pos, q.player_id
                 limit 3) r
          join public.players pl on pl.id = r.player_id
          left join public.nations n on n.id = pl.nation_id),
      'you', v_lyou);
    v_ahead := null;
  end if;

  -- ── THIS WEEK, NOT COUNTED WHOLE: the houses' figures cover less than the week her Earned covers, so no place is told ──
  if v_since is null or v_since > v_wk then
    return jsonb_build_object('on', true, 'week', v_week, 'through', v_at,
                              'age_seconds', case when v_at is null then null else round(extract(epoch from (now() - v_at)))::int end,
                              'houses', v_n, 'board_size', v_size, 'board', '[]'::jsonb, 'you', null,
                              'since', v_since, 'next', v_wk + interval '7 days', 'last', v_last);
  end if;
  -- ── THIS WEEK, NOT REACHED YET: just after a turn, until the job's next run. No row of the week, or a mark before its start: a
  -- board of her alone would tell her "1 of 1". No place is told for these minutes. ──
  if v_n = 0 or v_at is null or v_at < v_wk then
    return jsonb_build_object('on', true, 'week', v_week, 'through', v_at,
                              'age_seconds', case when v_at is null then null else round(extract(epoch from (now() - v_at)))::int end,
                              'houses', v_n, 'board_size', v_size, 'board', '[]'::jsonb, 'you', null,
                              'starting', true, 'last', v_last);
  end if;

  -- 0473 / 0594: YOUR figure, counted in this read: the one profit of this week (one range of your own SELL rows and their events,
  -- as world.week_prices reads them). A company only (a merchant house never calls); the caller is signed in, so she is on the board.
  if v_me is not null and exists (select 1 from public.players p where p.id = v_me and not p.is_npc) then
    v_net := coalesce((select sum(e.n) from public.week_profit(v_me, v_wk, v_wk + interval '7 days') e), 0)::bigint;
    if not exists (select 1 from public.houses_week w where w.week = v_week and w.player_id = v_me) then
      v_n := v_n + 1;   -- not settled yet (new this week): on the board all the same
    end if;
  end if;
  if v_net is not null then
    select (count(*) filter (where w.net > v_net))::int + 1, count(*) filter (where w.net = v_net) > 0
      into v_pos, v_tied
      from public.houses_week w where w.week = v_week and w.player_id <> v_me;
    select jsonb_build_object('name', pl.company_name, 'gap', a.net - v_net) into v_ahead
      from (select w.player_id, w.net from public.houses_week w
             where w.week = v_week and w.net > v_net and w.player_id <> v_me order by w.net, w.player_id limit 1) a
      join public.players pl on pl.id = a.player_id;
    v_you := jsonb_build_object('position', v_pos, 'tied', v_tied, 'net', v_net, 'on_board', v_pos <= v_size, 'ahead', v_ahead, 'live', true);   -- 0473: live: counted in this read
  end if;

  return jsonb_build_object(
    'on',          true,
    'week',        v_week,
    'through',     v_at,
    'age_seconds', case when v_at is null then null else round(extract(epoch from (now() - v_at)))::int end,
    'houses',      v_n,
    'board_size',  v_size,
    'board', (
      select coalesce(jsonb_agg(jsonb_build_object(
                        'position', r.pos, 'tied', r.tied, 'company_name', pl.company_name, 'nation', n.code,
                        'company', not pl.is_npc, 'net', r.net, 'is_you', r.player_id is not distinct from v_me)
                      order by r.pos, pl.company_name), '[]'::jsonb)
        from (select q.player_id, q.net, q.pos, q.tied
                from (select w.player_id, w.net,
                             (rank() over (order by w.net desc))::int as pos,
                             count(*) over (partition by w.net) > 1 as tied
                        from (select w.player_id, w.net from public.houses_week w
                               where w.week = v_week and (v_net is null or w.player_id is distinct from v_me)
                              union all
                              select v_me, v_net where v_net is not null) w) q   -- 0473: your row at your live figure
               where q.pos <= v_size
               order by q.pos, q.player_id
               limit v_size) r
        join public.players pl on pl.id = r.player_id
        left join public.nations n on n.id = pl.nation_id),
    'you', v_you,
    'last', v_last);
end
$body$
  $f$;

  -- ── 5. SELF-ASSERT: the catalog, the knobs, the door ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid not in (c_settle::regprocedure, c_read::regprocedure)) is distinct from v_fn_before then
    raise exception '0594 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid in (c_settle::regprocedure, c_read::regprocedure)) is distinct from v_meta then
    raise exception '0594 self-assert FAIL: the grants, volatility, definer, search path or owner of a re-cut function moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) is distinct from v_cfg_before then
    raise exception '0594 self-assert FAIL: a knob moved';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e
       where (e.schema_name, e.function_name, e.arg_types) = ('world', 'houses_week', '')
         and e.fn = c_read::regprocedure and has_function_privilege('authenticated', e.fn, 'execute') and not has_function_privilege('anon', e.fn, 'execute')) <> 1
     or (select p.provolatile from pg_proc p where p.oid = c_read::regprocedure) <> 's'
     or has_function_privilege('authenticated', c_settle::regprocedure, 'execute')
     or has_table_privilege('authenticated', 'public.houses_week', 'select,insert,update,delete')
     or has_table_privilege('anon', 'public.houses_week', 'select')
     or has_table_privilege('authenticated', 'public.history_mark', 'select,insert,update,delete')
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0594 self-assert FAIL: the read is not STABLE and registered for authenticated alone, or a client reaches the settle or a table';
  end if;
  if exists (select 1 from public.houses_week) or exists (select 1 from public.history_mark m where m.houses_through is not null or m.houses_since is not null or m.houses_whole <> '{}') then
    raise exception '0594 self-assert FAIL: the board''s old rows are still here, or a mark is set before the first run';
  end if;

  -- ── 6. THE PROBE, rolled back by a raised sentinel. Its window is this transaction's own instant: no real ledger row is read. ──
  begin
    select p.id into v_port from public.ports p where p.code = 'LIS';
    -- DARK (as the switch stands, or put so for the probe): nothing is served, nothing is counted
    update public.world_config set value = 'false'::jsonb where key = 'houses_board_enabled';
    if world.houses_week() <> '{"on": false}'::jsonb or public.houses_week_settle(now()) is not null or exists (select 1 from public.houses_week) then
      raise exception '0594 self-assert FAIL: dark, the read or the settle answered';
    end if;
    update public.world_config set value = 'true'::jsonb where key = 'houses_board_enabled';

    -- her company, and two merchant houses (each founded as a house, so its sales name a fleet as every sale does)
    v_a := public.new_house(c_ua, 'Casa da Corrida 0594', 'PRT');
    v_b := public.new_house(c_ub, 'Mercador Um 0594', 'PRT');
    v_c := public.new_house(c_uc, 'Mercador Dois 0594', 'PRT');
    update public.players set is_npc = true, auth_uid = null where id in (v_b, v_c);
    insert into public.npc_houses (player_id, roster_ord, ink, blurb, master, home_port_id, capital, patience) values
      (v_b, 900594, 'prt', 'A probe of migration 0594.', 'Probe', v_port, 1000, 0.1),
      (v_c, 900595, 'prt', 'A probe of migration 0594.', 'Probe', v_port, 1000, 0.1);
    -- the marks as a run just before this instant left them: the window is (now - 1 microsecond, now], the probe's rows alone
    update public.history_mark set ledger_through = greatest(now(), v_wk), houses_through = greatest(now(), v_wk) - interval '1 microsecond', houses_since = v_wk;

    -- her sales: 0583's two (a net of 26, and an old sale's profit of 5), and a cargo bought, which moves nothing
    select f.name into v_name from public.fleets f where f.player_id = v_a;
    v_ev := public.emit_event(v_a, 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Salt', 'qty', 10, 'avg_price', 9, 'total', 90,
                                                               'cost', 50, 'profit', 40, 'tax', 4, 'wages', 3, 'dock_fee', 7, 'trip_net', 26));
    perform public.credit(v_a, 'SELL', 90, v_ev);
    v_ev := public.emit_event(v_a, 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Wool', 'qty', 2, 'avg_price', 10, 'total', 20, 'cost', 15, 'profit', 5));
    perform public.credit(v_a, 'SELL', 20, v_ev);
    v_ev := public.emit_event(v_a, 'BOUGHT', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Salt', 'qty', 10, 'total', 500));
    perform public.credit(v_a, 'BUY', -500, v_ev);
    -- the merchants': 1,000 and 20
    select f.name into v_name from public.fleets f where f.player_id = v_b;
    v_ev := public.emit_event(v_b, 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Salt', 'qty', 10, 'total', 3000, 'cost', 1900, 'profit', 1100, 'trip_net', 1000));
    perform public.credit(v_b, 'SELL', 3000, v_ev);
    select f.name into v_name from public.fleets f where f.player_id = v_c;
    v_ev := public.emit_event(v_c, 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Salt', 'qty', 1, 'total', 60, 'cost', 30, 'profit', 30, 'trip_net', 20));
    perform public.credit(v_c, 'SELL', 60, v_ev);

    v_s := public.houses_week_settle(now());
    if v_s is null or (v_s ->> 'again')::boolean
       or (select w.net from public.houses_week w where w.week = v_week and w.player_id = v_b) is distinct from 1000
       or (select w.net from public.houses_week w where w.week = v_week and w.player_id = v_c) is distinct from 20
       or exists (select 1 from public.houses_week w where w.week <> v_week) then
      raise exception '0594 self-assert FAIL: lit, the merchants'' sales are not their week (1,000 and 20): %', v_s;
    end if;
    if (public.houses_week_settle(now()) ->> 'written')::int <> 0
       or (select w.net from public.houses_week w where w.week = v_week and w.player_id = v_b) <> 1000 then
      raise exception '0594 self-assert FAIL: a second settle of the same window added again';
    end if;

    perform cmd.assume_identity(c_ua);
    v_r := world.houses_week();
    if (v_r -> 'you' ->> 'net')::bigint is distinct from 31 or (v_r -> 'you' ->> 'position')::int is distinct from 2
       or v_r -> 'you' -> 'ahead' ->> 'name' is distinct from 'Mercador Um 0594' or (v_r -> 'you' -> 'ahead' ->> 'gap')::bigint is distinct from 969
       or v_r -> 'board' -> 0 ->> 'company_name' is distinct from 'Mercador Um 0594' or (v_r -> 'board' -> 0 ->> 'net')::bigint is distinct from 1000
       or not (v_r -> 'board' -> 1 ->> 'is_you')::boolean or (v_r -> 'board' -> 1 ->> 'net')::bigint is distinct from 31
       or v_r ? 'since' or v_r ? 'starting' or (v_r ->> 'week')::date <> v_week then
      raise exception '0594 self-assert FAIL: her place is not 2nd, 969 behind, on her Earned (26 + 5): % / %', v_r -> 'you', v_r -> 'board';
    end if;
    -- her figure is the sum HQ's Earned prints (world.week_prices, the one week read)
    if (select coalesce(sum(e.value::bigint), 0) from jsonb_each_text(world.week_prices() -> 'earned') e) <> (v_r -> 'you' ->> 'net')::bigint then
      raise exception '0594 self-assert FAIL: her figure on the board is not the Earned of world.week_prices: %', world.week_prices() -> 'earned';
    end if;

    -- A WEEK NOT COUNTED WHOLE serves no place and no board, and says since when
    update public.history_mark set houses_since = v_wk + interval '1 microsecond';
    v_r := world.houses_week();
    if v_r -> 'you' <> 'null'::jsonb or v_r -> 'board' <> '[]'::jsonb or not (v_r ? 'since') or (v_r ->> 'on')::boolean is not true then
      raise exception '0594 self-assert FAIL: a week not counted whole served a place: %', v_r;
    end if;

    -- A WEEK THE COUNT HAS NOT REACHED (just after a turn: the mark before the week's start, or no row of the week yet) serves no
    -- place and no board, and says it is starting: never a board of her alone
    update public.history_mark set houses_since = v_wk, houses_through = v_wk - interval '1 microsecond';
    v_r := world.houses_week();
    if v_r -> 'you' <> 'null'::jsonb or v_r -> 'board' <> '[]'::jsonb or (v_r ->> 'starting')::boolean is not true or v_r ? 'since' then
      raise exception '0594 self-assert FAIL: a week the count has not reached served a place: %', v_r;
    end if;
    update public.history_mark set houses_through = greatest(now(), v_wk);
    create temp table held_0594 on commit drop as select * from public.houses_week w where w.week = v_week;
    delete from public.houses_week w where w.week = v_week;
    v_r := world.houses_week();
    if v_r -> 'you' <> 'null'::jsonb or v_r -> 'board' <> '[]'::jsonb or (v_r ->> 'starting')::boolean is not true or (v_r ->> 'houses')::int <> 0 then
      raise exception '0594 self-assert FAIL: a week with no row yet served her alone ("1 of 1"): %', v_r;
    end if;
    insert into public.houses_week select * from held_0594;

    -- LAST WEEK (rows written by hand: the ledger is append-only, so no probe sale is dated into it): served once it ENDED whole.
    -- The settle stamps it when its count passes the week's end unbroken, and the week before it was stamped a week ago.
    insert into public.houses_week (week, player_id, net) values
      (v_week - 7, v_c, 9000000000000700), (v_week - 7, v_b, 9000000000000500), (v_week - 14, v_b, 9000000000000010);
    if world.houses_week() -> 'last' <> 'null'::jsonb or (select m.houses_whole from public.history_mark m) <> '{}' then
      raise exception '0594 self-assert FAIL: a last week not stamped whole is served, or was stamped by a count that began after it did';
    end if;
    update public.history_mark set houses_since = v_wk - interval '14 days', houses_whole = array[v_week - 14];
    v_s := public.houses_week_settle(now());
    if (select m.houses_whole from public.history_mark m) is distinct from array[v_week - 14, v_week - 7] then
      raise exception '0594 self-assert FAIL: the settle did not stamp last week whole: %', v_s;
    end if;
    -- her own rows by hand, after the settle (the probe company has no login, so the settle keeps no row of hers)
    insert into public.houses_week (week, player_id, net) values (v_week - 7, v_a, 9000000000000100), (v_week - 14, v_a, 9000000000000050);
    v_r := world.houses_week() -> 'last';
    if (v_r ->> 'week')::date is distinct from v_week - 7 or jsonb_array_length(v_r -> 'board') <> 3
       or v_r -> 'board' -> 0 ->> 'company_name' is distinct from 'Mercador Dois 0594' or not (v_r -> 'board' -> 2 ->> 'is_you')::boolean
       or (v_r -> 'you' ->> 'position')::int is distinct from 3 or (v_r -> 'you' -> 'ahead' ->> 'gap')::bigint is distinct from 400
       or v_r -> 'you' -> 'ahead' ->> 'name' is distinct from 'Mercador Um 0594'
       or (v_r -> 'you' -> 'before' ->> 'position')::int is distinct from 1 then
      raise exception '0594 self-assert FAIL: last week is not its top three, her 3rd place 400 behind, and 1st the week before: %', v_r;
    end if;
    -- THE COUNT STARTS AGAIN in the middle of this week (a mark older than a merchant's rows live): this week loses its place, a
    -- week that ended whole keeps its result
    -- (both marks are put before the oldest instant a merchant's rows stand, so the run finds a gap and a window with nothing in it)
    update public.history_mark set houses_through = now() - make_interval(hours => public.wc_int('npc_retention_hours')) - interval '1 second',
                                   ledger_through = now() - make_interval(hours => public.wc_int('npc_retention_hours')) - interval '1 second';
    v_s := public.houses_week_settle(now());
    insert into public.houses_week (week, player_id, net) values (v_week - 7, v_a, 9000000000000100), (v_week - 14, v_a, 9000000000000050);
    update public.history_mark set houses_since = greatest(houses_since, v_wk + interval '1 microsecond');   -- as a restart later in the week leaves it
    if not (v_s ->> 'again')::boolean or world.houses_week() -> 'last' is distinct from v_r or world.houses_week() -> 'you' <> 'null'::jsonb
       or not (world.houses_week() ? 'since') then
      raise exception '0594 self-assert FAIL: a count started again took last week''s result away, or kept this week''s place: % / %', v_s, world.houses_week();
    end if;
    raise exception using errcode = 'ZX594', message = 'PROBE_ROLLBACK_0594';
  exception when sqlstate 'ZX594' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa da Corrida 0594', 'Mercador Um 0594', 'Mercador Dois 0594'))
     or exists (select 1 from public.houses_week) then
    raise exception '0594 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) is distinct from v_cfg_before then
    raise exception '0594 self-assert FAIL: the probe left a knob moved';
  end if;

  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0594 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0594 self-assert ok: THE WEEK IS A RACE (the houses'' board is ranked by the one profit over the one week). No other function moved; grants and volatility unmoved; no knob moved; probe: dark nothing, lit her Earned 31 ranks 2nd, 969 behind the first merchant, a cargo bought moves nothing, a second settle adds nothing, a week not whole or not reached serves no place, last week reads its top three and how she moved and keeps them when the count starts again. % ms.',
    round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
