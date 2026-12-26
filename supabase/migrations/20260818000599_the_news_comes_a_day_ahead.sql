-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (the events it names are their own news, as before; the rumour is dark until week_rumour_enabled is lit)
-- 0599 - THE NEWS COMES A DAY AHEAD, AND SATURDAY HAS A RUMOUR
--        (the world events, lit on production since 2026-11-22: re-timed and re-ruled here. The rumour: dark, the new switch
--        week_rumour_enabled, false)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE DESIGN: docs/design/worthy-2026-12-27.md slices 3 ("Tomorrow's news") and 5 ("Saturday's rumour"); the owner, 2026-12-27: "add
--   and remove parts of the game for better experience ... make this game worthy". docs/dev-log/2026-12-27-news-ahead.md has what was
--   measured on the chain's world and what was found wrong in the plan.
--
-- WHAT WAS THERE (0469): once an hour, at a chance of 0.5, the server named a famine, a festival or a blockade at ANY of the world's
--   254 harbours, one hour before it started. A company locked in Europe read "Famine in Recife"; an hour is no time to plan; and
--   three things were wrong with the want itself, found by playing it on the chain's world:
--     1. IT WAS A PRINTER. A famine was drawn only where the city SELLS at least three foods, and paid x2 for every food: a company
--        bought the city's own food at the list and sold it straight back at double, without leaving the quay.
--     2. THE MERCHANT HOUSES ATE IT. A house's sale reads the same want: with 845 houses on standing laps the city's want (25 % of a
--        row's depth every two hours) is filled by them, and the city's purse pays them the double.
--     3. NOTHING SAID WHAT WAS LEFT.
--
-- SUPERSEDES: 0469's public.tick_world_events and world.world_events and 0576's world.week_news are re-cut whole here (each over its
--   known pre-image, by md5); everything that must move with them moves in this file (public.event_want, cmd.do_sell,
--   public.week_turn by hunks). With the new input absent (world_events_enabled false; week_rumour_enabled false) each is a no-op:
--   the tick answers null, the read {"on": false}, world.week_news serves no rumour.
-- WHAT THIS FILE DOES
--   A. THE EVENTS ARE NAMED A DAY AHEAD, AT FIXED HOURS, WHERE COMPANIES CAN GO
--      public.tick_world_events (replaced whole; its pre-image is 0469's, asserted by md5):
--        * WHEN: an event STARTS at one of world_event_hours ([12, 21]: 12:00 and 21:00 Korean time) and is NAMED
--          world_event_lead_seconds before (3,600 -> 72,000: 20 hours). So the 12:00 one is named at 16:00 the day before and the
--          21:00 one at 01:00 the same day: two a day, never a dice. The hourly slot and the chance are gone (their two knobs are
--          deleted). One start is named a call; its row's source is 'event:at:<hour>'.
--        * WHERE: only a harbour in a square open to the WORLD (not public.square_shut(public.harbour_square(port)): the squares are
--          the one rule, 0570/0573), holding no other event, and, for a want, where at least three goods of the kind are goods the
--          city does NOT sell itself.
--        * WHICH: only the kinds listed in world_event_kinds (["FAMINE", "FESTIVAL"]). BLOCKADE is left out: a penalty told a day
--          ahead is an errand. Its kind, its toll and its rows already named stay as they are.
--   B. THE EVENT'S PRICE IS FOR WHAT IS BROUGHT IN, BY COMPANIES
--      public.event_want (2 hunks): no want for a good the city sells itself (public.port_offers), so nothing bought at the event's
--        own quay is sold back there at the event's price; and none while byeharu.event_off is 'on'.
--      public.event_seller(player) (new) sets that flag for one sale: 'on' for a merchant house (players.is_npc) unless
--        world_event_houses is true (false). cmd.do_sell (2 hunks) asks it before its quote and clears it after its tally, as it
--        does byeharu.want_off. A house is paid the plain price and fills none of the event's want.
--        NOT CHANGED: what a house PLANS with. Its planner still reads the want (no flag is set there), so a house may still carry
--        food to a famine and be paid the plain price for it: a sale at the city's own list, never a loss the list does not hold.
--   C. THE READ SAYS WHAT IS LEFT, AND ONLY WHAT SHE CAN REACH
--      world.world_events() (replaced whole; pre-image 0469's by md5): only events at harbours in squares open to the caller
--        (public.square_shut_for, 0591: the world's and her own); for a want that is on, `left_pct` (what is still unsold of the whole
--        want this want-period, in percent) and, when that is 0, `more_at` (the next want-period, if before the end).
--   D. SATURDAY'S RUMOUR (dark: week_rumour_enabled false)
--      public.week_rumour(now) (new): once a week, week_rumour_hours (36) before the turn, so Saturday 12:00 Korean time, it reads
--        the hidden market the next list will be taken from (the same expression public.week_turn lists) against the standing list,
--        over the recorded pairs of harbours in open squares, and tells AT MOST TWO pairs as WEEK_RUMOUR news: "Rumour: {good} may be
--        dear in {city} next week". One is drawn from the STRONG gaps (week_rumour_strong_pct, 25 %, up to week_news_cap_pct) and
--        one from the WEAK ones (week_news_min_pct, 10 %, up to 25 %), by the week's own dice, and the line does not say which is
--        which nor how much. EVERY RUMOUR IS A TRUE READING OF SATURDAY; a weak one needs only a small move to fail by Monday. So
--        the rumour is honestly uncertain with nothing invented. Kept in public.price_weeks.rumours (a new column).
--      public.week_rumour_close(week) (new): at the turn, each of last week's rumours against the two lists: WEEK_RUMOUR_HELD
--        "Rumour held: {good} {p} in {city}" when the list rose by week_news_min_pct or more, else WEEK_RUMOUR_FAILED.
--      public.week_turn (2 hunks): where it had nothing to turn it asks public.week_rumour; after a turn public.week_rumour_close.
--      world.week_news() (replaced whole; pre-image 0576's by md5): also `rumours` (this week's rumour once told; else, for
--        week_rumour_result_hours (48) after a turn, how last week's turned out) and `rumour_at` (when this week's is told).
-- KNOBS: world_event_lead_seconds 3600 -> 72000. NEW: world_event_hours [12, 21], world_event_kinds ["FAMINE", "FESTIVAL"],
--   world_event_houses false, week_rumour_enabled false, week_rumour_hours 36, week_rumour_strong_pct 25,
--   week_rumour_result_hours 48. DELETED (no reader left): world_event_slot_seconds, world_event_chance.
-- NOT CHANGED: world.want_left, the quote walk, the week's list, the week's fall (0589), the drawn wants, the toll, any price knob.
-- THE COIN: an event mints nothing. A sale at the event's price is paid by the city's purse through public.city_pays, as every sale
--   is; a purse that cannot pay drops the want first (0122's rule, cmd.do_sell and public.storage_sale_for, untouched).
-- ROWS: two active_buffs inserts, two world_news inserts and at most ~130 port_goods want-marker updates an event, two events a
--   day (it was up to twelve a day). The rumour, lit: one scan of the recorded pairs in open squares a week (the weekly turn does
--   the same scan), two world_news rows on Saturday and two on Monday. Reads: public.tick_world_events's common path is one series
--   of at most four candidate starts and one probe of active_buffs each; public.week_rumour is one look at a row of
--   public.price_weeks a drift run; world.world_events adds, for an event that is on, one read of that harbour's market rows of
--   the kind.
--   -- budget: none (no cron job, no reschedule, no fillfactor, no autovacuum setting, no table; the tick rides
--      byeharu-voyage:buff-calendar and the rumour rides the drift job's weekly-turn step)
--   -- retention: none (price_weeks.rumours is one value on a row a week; world_news keeps its own rule)
-- LOCKS: ALTER TABLE public.price_weeks ADD COLUMN, nullable with no default (a row a week; ACCESS EXCLUSIVE for an instant);
--   CREATE OR REPLACE x6 (three whole, three by hunks), CREATE FUNCTION x5. TIME: a second or two. BUDGET: statement_timeout 60 s,
--   lock_timeout 5 s; fails above 45 s.
-- ALTERS LIVE PLAY AT THE DEPLOY (world_events_enabled is lit): events already named stay and run out; the next is named at the
--   next 01:00 or 16:00 Korean time. A 30-minute after-check: scripts/ops/harness/news-ahead/after.sql.
-- ROLLBACK (forward, owner only): QUICK, world_events_enabled false (no event named, served or acting) and week_rumour_enabled
--   false. FULL: scripts/ops/harness/news-ahead/rollback-0599.sql (the old bodies, the hunks reversed, the knobs back).
-- SELF-ASSERT: the three whole bodies replaced only over their known pre-images; each hunk once and reversing; no other function
--   moved; the cut bodies' grants, volatility, definer, search path and owner unmoved; the knobs; the new functions server only.
--   THE PROBE (rolled back; it lights and writes only inside itself): dark the tick names nothing; lit a call names the next fixed
--   start 20 hours ahead in an open square, FAMINE or FESTIVAL, with its news, and a second call names none; the next start is
--   named when its hour comes; a famine at Lisbon wants a food Lisbon does not sell at x2 and not one it sells; a house is not
--   served the want and a company is; the read gives left_pct and hides a harbour in a shut square. The rumour: dark nothing;
--   before Saturday noon nothing; on Saturday one strong and one weak pair told once; at the turn one held and one failed; the read
--   serves each in its time.
-- VERSION: 0599 (0596, 0597 and 0598 are other open slices'; this file cuts no body of theirs. It is written against the chain
--   at 0595: public.week_turn as 0594/0595 left it).
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.event_want(uuid,uuid)', 'cmd.do_sell(uuid,jsonb)', 'public.week_turn(timestamp with time zone)'];
  c_whole  constant text[] := array['public.tick_world_events(timestamp with time zone)', 'world.world_events()', 'world.week_news()'];
  c_md5    constant text[] := array['12a63e632d4143660ba1bc2e59d24887', 'aad4712a5a1322d2f8c52599b3eb9546', '122a2de793fc741a7aa24dbe62ba963d'];
  c_new    constant text[] := array['public.event_seller(uuid)', 'public.week_rumour_on()', 'public.week_rumour_at(timestamp with time zone)',
                                    'public.week_rumour(timestamp with time zone)', 'public.week_rumour_close(timestamp with time zone)'];
  c_knobs  constant text[] := array['world_event_lead_seconds', 'world_event_hours', 'world_event_kinds', 'world_event_houses',
                                    'world_event_slot_seconds', 'world_event_chance',
                                    'week_rumour_enabled', 'week_rumour_hours', 'week_rumour_strong_pct', 'week_rumour_result_hours'];
  v_t0         timestamptz := clock_timestamp();
  x            record;
  v_def        text;
  v_pre        text;
  v_old        text;
  v_new        text;
  v_n          int;
  v_i          int;
  v_fn_before  text;
  v_meta       text;
  v_cfg_before text;
  v_lived      boolean := false;
  v_note       text := '';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_sq    text;
  v_x     uuid;      -- a food Lisbon does not sell
  v_y     uuid;      -- a food or grain Lisbon sells (there may be none)
  v_a     uuid;      -- two pairs Lisbon sells, for the rumour
  v_b     uuid;
  v_tgt   numeric;
  v_at    timestamptz;
  v_r     jsonb;
  v_ev    jsonb;
  v_week  timestamptz;
  v_npc   uuid;
  v_man   uuid;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from public.world_config c where c.key in ('world_event_hours', 'week_rumour_enabled'))
     or to_regprocedure('public.event_seller(uuid)') is not null
     or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'price_weeks' and column_name = 'rumours') then
    raise exception '0599 refuses: it has been applied once';
  end if;
  if to_regprocedure('public.tick_world_events(timestamp with time zone)') is null or to_regprocedure('world.world_events()') is null
     or to_regprocedure('public.event_want(uuid,uuid)') is null or to_regprocedure('public.world_events_on()') is null
     or to_regprocedure('public.week_turn(timestamp with time zone)') is null or to_regprocedure('world.week_news()') is null
     or to_regprocedure('public.week_prices_on()') is null or to_regclass('public.price_weeks') is null
     or to_regprocedure('public.square_shut(text)') is null or to_regprocedure('public.square_shut_for(uuid,text)') is null
     or to_regprocedure('public.harbour_square(uuid)') is null or to_regprocedure('public.port_offers(uuid,uuid)') is null
     or to_regprocedure('public.clock_start(text,bigint)') is null or to_regprocedure('public.current_player_id()') is null
     or to_regprocedure('public.price_record_pairs()') is null or to_regprocedure('public.premium_lift()') is null
     or not exists (select 1 from public.news_kinds k where k.kind = 'WEEK_UP') or v_lis is null then
    raise exception '0599 refuses: the world events (0469), the weekly list (0572, 0576), the squares (0570, 0591) or Lisbon is not in this world';
  end if;
  for v_i in 1 .. cardinality(c_whole) loop
    if md5(replace(pg_get_functiondef(c_whole[v_i]::regprocedure), E'\r', '')) <> c_md5[v_i] then
      raise exception '0599 refuses: % is not the body this file was written to replace (md5 %)', c_whole[v_i],
        md5(replace(pg_get_functiondef(c_whole[v_i]::regprocedure), E'\r', ''));
    end if;
  end loop;

  -- ── 1. THE PRE-IMAGE ──
  create temp table pre_0599 (fn text primary key, def text) on commit drop;
  insert into pre_0599 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_whole) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked || c_whole) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c where c.key <> all (c_knobs);

  -- ── 2. THE KNOBS, THE COLUMN, THE NEWS KINDS ──
  update public.world_config
     set value = '72000'::jsonb,
         description = '0469, 0599: how long before it starts an event is named (on HQ''s week paper, on Trade, on the Map), in real seconds. 72,000 is 20 hours: a day to buy, carry and store for it.'
   where key = 'world_event_lead_seconds';
  delete from public.world_config where key in ('world_event_slot_seconds', 'world_event_chance');
  insert into public.world_config (key, value, description) values
    ('world_event_hours', '[12, 21]'::jsonb, '0599: the hours of the day, Korean time (0 to 23), at which a world event starts. One event starts at each, every day; it is named world_event_lead_seconds before.'),
    ('world_event_kinds', '["FAMINE", "FESTIVAL"]'::jsonb, '0599: the kinds of world event the server names (codes of public.buff_kinds). BLOCKADE is left out: a penalty told a day ahead is only an errand.'),
    ('world_event_houses', 'false'::jsonb, '0599: whether a merchant house (players.is_npc) is paid a world event''s price when it sells. false: a house is paid the plain price and fills none of the city''s want, so the want is the companies''.'),
    ('week_rumour_enabled', 'false'::jsonb, '0599: THE SWITCH (the owner''s). true: week_rumour_hours before each weekly turn the server tells at most two rumours about next week''s price list (public.week_rumour), and at the turn says whether each held (public.week_rumour_close); world.week_news serves them. false: none told, none served.'),
    ('week_rumour_hours', '36'::jsonb, '0599: how many hours before the weekly turn the rumour is told. 36 is Saturday 12:00 Korean time.'),
    ('week_rumour_strong_pct', '25'::jsonb, '0599: a rumour is drawn one from the pairs the hidden market holds at least this much above the list (percent, up to week_news_cap_pct) and one from those under it (down to week_news_min_pct). The line does not say which.'),
    ('week_rumour_result_hours', '48'::jsonb, '0599: for how many hours after a weekly turn world.week_news serves how last week''s rumours turned out.');
  alter table public.price_weeks add column rumours jsonb;
  comment on column public.price_weeks.rumours is
    '0599: the week''s rumour. {told_at, told: [{news, port, good, was, saw}]} once public.week_rumour has told it (the list''s price and the hidden market''s on Saturday), and {results: [news ids]} on the row of the week after, written at its turn by public.week_rumour_close. Null: none.';
  insert into public.news_kinds (kind, importance, scope, en, ko) values
    ('WEEK_RUMOUR', 3, 'world', 'Rumour: {good} may be dear in {city} next week', 'Rumour: {good} may be dear in {city} next week'),
    ('WEEK_RUMOUR_HELD', 3, 'world', 'Rumour held: {good} {p} in {city}', 'Rumour held: {good} {p} in {city}'),
    ('WEEK_RUMOUR_FAILED', 3, 'world', 'Rumour failed: {good} {p} in {city}', 'Rumour failed: {good} {p} in {city}');

  -- ── 3. THE NEW FUNCTIONS ──
  execute $f$
create function public.event_seller(p_player uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0599: WHO IS SELLING, for a world event's price. A sale names its seller before its quote (cmd.do_sell); public.event_want serves
-- no want while byeharu.event_off is 'on'. On for a merchant house (players.is_npc) unless world_event_houses is true; off for a
-- company and for nobody. The setting lives to the end of the transaction, so the sale clears it after its tally. Dark: nothing.
begin
  if not public.world_events_on() then
    return;
  end if;
  perform set_config('byeharu.event_off',
    case when p_player is not null
              and not coalesce(public.wc('world_event_houses') = 'true'::jsonb, false)
              and coalesce((select pl.is_npc from public.players pl where pl.id = p_player), false)
         then 'on' else '' end, true);
end
$body$
  $f$;
  execute $f$
create function public.week_rumour_on()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0599: THE one reader of the switch week_rumour_enabled. A rumour is about the weekly list, so it also needs that lit.
  select coalesce(public.wc('week_rumour_enabled') = 'true'::jsonb, false) and public.week_prices_on()
$body$
  $f$;
  execute $f$
create function public.week_rumour_at(p_week timestamptz)
returns timestamptz
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0599: WHEN THE RUMOUR OF A WEEK IS TOLD: week_rumour_hours before its end (the week is seven days from public.week_start).
  select p_week + interval '7 days' - make_interval(hours => public.wc_int('week_rumour_hours'))
$body$
  $f$;
  execute $f$
create function public.week_rumour(p_now timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0599: SATURDAY'S RUMOUR, its one writer. Asked by public.week_turn each time it has nothing to turn (the drift job's step); never by a
-- read. Dark, before the hour, with no list of this week standing, or once told: null, after one look at a row of public.price_weeks.
-- At the hour, once: the hidden market (the expression the next list will be taken from) against the standing list, over the
-- recorded pairs a harbour in an open square sells and has in stock. A pair whose hidden price stands above its list by
-- week_news_min_pct to week_news_cap_pct is a candidate; ONE is drawn from those at week_rumour_strong_pct or more and ONE from
-- those under it, by the week's own dice (md5 of the week and the pair). Each is one WEEK_RUMOUR news row whose words are the good
-- and the city alone. Both figures are kept on the week's row (public.price_weeks.rumours) for the turn to judge. A week with no
-- candidate is marked told with none, so the scan runs once a week.
declare
  w       public.price_weeks%rowtype;
  v_told  jsonb := '[]'::jsonb;
  v_id    bigint;
  x       record;
begin
  if not public.week_rumour_on() then
    return null;
  end if;
  select * into w from public.price_weeks pw where pw.ended_at is null order by pw.week_start desc limit 1;
  if not found or coalesce(w.rumours ? 'told', false) or w.week_start <> public.week_start(p_now)
     or p_now < public.week_rumour_at(w.week_start) then
    return null;
  end if;
  if not pg_try_advisory_xact_lock(hashtext('byeharu-voyage:week-rumour')) then
    return jsonb_build_object('told', false, 'why', 'busy');
  end if;
  if exists (select 1 from public.price_weeks pw where pw.week_start = w.week_start and coalesce(pw.rumours ? 'told', false)) then
    return null;
  end if;

  for x in
    with k as materialized (
      select (select public.premium_lift()) as lift, public.wc_num('price_elasticity') as e, public.wc_num('mid_dev_discount') as dd,
             public.wc_num('price_band_lo') as blo, public.wc_num('price_band_hi') as bhi,
             public.wc_num('week_news_min_pct') / 100 as lo, public.wc_num('week_news_cap_pct') / 100 as hi,
             public.wc_num('week_rumour_strong_pct') / 100 as strong
    ), m as materialized (
      select pr.port_id, pr.good_id, pg.list_mid as was,
             world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else k.lift end,
                                  pg.affinity, pg.demand, pg.haul, pg.glut, pg.stock_target, pg.stock, pg.drift,
                                  pg.season_mod, p.dev_commerce, k.e, k.dd, k.blo, k.bhi) as saw
        from public.price_record_pairs() pr
        join public.port_goods pg on pg.port_id = pr.port_id and pg.good_id = pr.good_id
        join public.goods g on g.id = pg.good_id
        join public.ports p on p.id = pg.port_id
       cross join k
       where pr.offered and pg.list_mid > 0 and pg.stock > 0
         and not public.square_shut(public.harbour_square(pr.port_id))
    ), c as materialized (
      select m.port_id, m.good_id, m.was, m.saw, m.saw / m.was - 1 >= k.strong as is_strong,
             md5(w.week_start::text || ':' || m.port_id::text || ':' || m.good_id::text) as dice
        from m cross join k
       where m.saw / m.was - 1 between k.lo and k.hi
    )
    select z.* from (
      (select c.* from c where c.is_strong order by c.dice limit 1)
      union all
      (select c.* from c where not c.is_strong order by c.dice limit 1)) z
     order by z.dice
  loop
    v_id := public.news_post('WEEK_RUMOUR', x.port_id, x.good_id, null, null,
              'rumour:' || to_char(w.week_start at time zone 'Asia/Seoul', 'YYYYMMDD') || ':' || x.dice,
              jsonb_build_object('words', jsonb_build_object('good', public.news_good(x.good_id), 'city', public.news_place(x.port_id))));
    if v_id is not null then
      v_told := v_told || jsonb_build_array(jsonb_build_object('news', v_id, 'port', x.port_id, 'good', x.good_id,
                                                                'was', round(x.was, 4), 'saw', round(x.saw, 4)));
    end if;
  end loop;

  update public.price_weeks pw
     set rumours = coalesce(pw.rumours, '{}'::jsonb) || jsonb_build_object('told_at', p_now, 'told', v_told)
   where pw.week_start = w.week_start;
  return jsonb_build_object('told', true, 'week', w.week_start, 'rumours', jsonb_array_length(v_told));
end
$body$
  $f$;
  execute $f$
create function public.week_rumour_close(p_week timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0599: WHETHER LAST WEEK'S RUMOURS HELD, written once at the turn of `p_week` (by public.week_turn, after the new list stands). Each
-- rumour told in the week before: the list it was told against and the new list. HELD when the new list is above the old by
-- week_news_min_pct or more; else FAILED. One news row each, with the two lists' own figure; their ids are kept on the new week's
-- row. Dark, or with no rumour told the week before: null.
declare
  prev    public.price_weeks%rowtype;
  v_ids   jsonb := '[]'::jsonb;
  v_id    bigint;
  v_now   numeric;
  v_was   numeric;
  v_pct   numeric;
  v_i     int := 0;
  r       record;
begin
  if not public.week_rumour_on() then
    return null;
  end if;
  select * into prev from public.price_weeks pw where pw.week_start = p_week - interval '7 days';
  if not found or not coalesce(prev.rumours ? 'told', false) or jsonb_array_length(prev.rumours -> 'told') = 0 then
    return null;
  end if;
  for r in select e.value as j from jsonb_array_elements(prev.rumours -> 'told') e loop
    v_i := v_i + 1;
    v_was := (r.j ->> 'was')::numeric;
    select pg.list_mid into v_now from public.port_goods pg
     where pg.port_id = (r.j ->> 'port')::uuid and pg.good_id = (r.j ->> 'good')::uuid;
    continue when v_now is null or coalesce(v_was, 0) <= 0;
    v_pct := round((v_now / v_was - 1) * 100, 1);
    v_id := public.news_post(case when v_pct >= public.wc_num('week_news_min_pct') then 'WEEK_RUMOUR_HELD' else 'WEEK_RUMOUR_FAILED' end,
              (r.j ->> 'port')::uuid, (r.j ->> 'good')::uuid, null, null,
              'rumour-end:' || to_char(prev.week_start at time zone 'Asia/Seoul', 'YYYYMMDD') || ':' || v_i,
              jsonb_build_object('words', jsonb_build_object('good', public.news_good((r.j ->> 'good')::uuid),
                                                             'city', public.news_place((r.j ->> 'port')::uuid),
                                                             'p', case when v_pct >= 0 then '+' else '-' end || round(abs(v_pct))::text || '%'),
                                 'before', trim_scale(round(v_was, 2)), 'after', trim_scale(round(v_now, 2)), 'pct', v_pct));
    if v_id is not null then
      v_ids := v_ids || jsonb_build_array(v_id);
    end if;
  end loop;
  update public.price_weeks pw
     set rumours = coalesce(pw.rumours, '{}'::jsonb) || jsonb_build_object('results', v_ids)
   where pw.week_start = p_week;
  return jsonb_build_object('week', p_week, 'results', v_ids);
end
$body$
  $f$;
  revoke all on function public.event_seller(uuid) from public, anon, authenticated;
  revoke all on function public.week_rumour_on() from public, anon, authenticated;
  revoke all on function public.week_rumour_at(timestamptz) from public, anon, authenticated;
  revoke all on function public.week_rumour(timestamptz) from public, anon, authenticated;
  revoke all on function public.week_rumour_close(timestamptz) from public, anon, authenticated;
  grant execute on function public.week_rumour(timestamptz) to service_role;

  -- ── 4. THE THREE BODIES REPLACED WHOLE (their pre-images asserted above) ──
  execute $f$
create or replace function public.tick_world_events(p_at timestamptz default now())
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0469, 0599: THE ONE writer of the world events. Called at the end of public.tick_buff_calendar (the buff-calendar job every 10 minutes, and
-- the reads that wind it). Dark: null at once, nothing read or written. Lit: an event STARTS at each of world_event_hours (Korean time),
-- every day, and is NAMED world_event_lead_seconds before. A call names the soonest start that is due and not yet named: one kind of
-- world_event_kinds and one harbour, drawn from the start's own hour, with its news. The harbour lies in a square open to the world,
-- holds no other event and, for a want, has at least three goods of the kind that it does not sell itself (public.event_want pays
-- only for those). Events ended more than world_event_keep_hours ago are deleted.
declare
  v_lead  numeric;
  v_hour  bigint;
  v_key   text;
  v_n     int;
  v_gone  int := 0;
  v_marks int := 0;
  v_port  uuid;
  v_start timestamptz;
  v_end   timestamptz;
  v_id    uuid;
  k       record;
  r       record;
begin
  if not public.world_events_on() then
    return null;
  end if;
  v_lead := public.wc_num('world_event_lead_seconds');
  -- the soonest start that is due (inside the lead) and not yet named: a few candidate instants and one small probe each
  select s.at into v_start
    from (select (date_trunc('day', p_at at time zone 'Asia/Seoul') + make_interval(days => d.d, hours => (h.h)::int)) at time zone 'Asia/Seoul' as at
            from generate_series(0, ceil(v_lead / 86400.0)::int) d(d)
           cross join jsonb_array_elements_text(public.wc('world_event_hours')) h(h)) s
   where s.at > p_at and s.at - make_interval(secs => v_lead) <= p_at
     and not exists (select 1 from public.active_buffs ab where ab.source = 'event:at:' || (extract(epoch from s.at)::bigint / 3600))
   order by s.at
   limit 1;
  if v_start is null then
    return jsonb_build_object('named', false, 'why', 'none due');
  end if;
  v_hour := extract(epoch from v_start)::bigint / 3600;
  v_key  := 'event:at:' || v_hour;
  -- the most at once is read before any lock: a full world costs each caller one small count and nothing else
  select count(*)::int into v_n
    from public.active_buffs ab join public.buff_kinds bk on bk.code = ab.kind_code
   where bk.season_seconds is null and ab.source like 'event:%' and ab.ends_at > p_at;
  if v_n >= public.wc_int('world_event_max') then
    return jsonb_build_object('named', false, 'why', 'full', 'starts_at', v_start);
  end if;
  -- two callers at once (the job and a read) name one event: the second does not wait, it leaves it to the first
  if not pg_try_advisory_xact_lock(hashtext('byeharu-voyage:world-events')) then
    return jsonb_build_object('named', false, 'why', 'busy', 'starts_at', v_start);
  end if;
  if exists (select 1 from public.active_buffs ab where ab.source = v_key) then
    return jsonb_build_object('named', false, 'why', 'held', 'starts_at', v_start);
  end if;

  delete from public.active_buffs ab
   using public.buff_kinds bk
   where bk.code = ab.kind_code and bk.season_seconds is null and ab.source like 'event:%'
     and ab.ends_at < p_at - make_interval(hours => public.wc_int('world_event_keep_hours'));
  get diagnostics v_gone = row_count;

  -- the kind, in the start's own order among the kinds the server names; then the harbour, in the start's own order, the first that
  -- fits. A kind with no harbour gives way to the next.
  for k in select bk.code, bk.effect, bk.categories, bk.duration_seconds
             from public.buff_kinds bk
            where bk.season_seconds is null and bk.subject_kind = 'PORT' and bk.effect in ('WANT', 'TOLL')
              and public.wc('world_event_kinds') ? bk.code
            order by md5(v_hour || ':kind:' || bk.code), bk.code
  loop
    for r in select p.id from public.ports p
              where p.kind = 'HARBOUR'
                and not public.square_shut(public.harbour_square(p.id))
                and not exists (select 1 from public.active_buffs ab join public.buff_kinds bk on bk.code = ab.kind_code
                                 where bk.season_seconds is null and ab.subject_id = p.id and ab.source like 'event:%' and ab.ends_at > p_at)
              order by md5(v_hour || ':port:' || p.id::text), p.code
    loop
      if k.effect <> 'WANT'
         or (select count(*) from (select 1 from public.port_goods pg join public.goods g on g.id = pg.good_id
                                    where pg.port_id = r.id and g.category = any (k.categories) and pg.stock_target > 0
                                      and not public.port_offers(pg.port_id, pg.good_id)
                                    limit 3) z) >= 3 then
        v_port := r.id;
        exit;
      end if;
    end loop;
    exit when v_port is not null;
  end loop;
  if v_port is null then
    return jsonb_build_object('named', false, 'why', 'no harbour', 'starts_at', v_start, 'deleted', v_gone);
  end if;

  v_end := v_start + make_interval(secs => k.duration_seconds);
  insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
  values (k.code, v_port, null, v_start, v_end, v_key)
  returning id into v_id;

  if k.effect = 'WANT' then
    -- the quote walk asks world.want_left only on a row that carries the marker (0255): set it where it was never set
    update public.port_goods pg set want_period = public.want_period(v_start)
      from public.goods g
     where pg.port_id = v_port and g.id = pg.good_id and g.category = any (k.categories) and pg.want_period is null;
    get diagnostics v_marks = row_count;
  end if;

  perform public.news_post('EVENT_' || k.code, v_port, null, null, null, 'world-event:' || v_id::text,
                           jsonb_build_object('words', jsonb_build_object('city', public.news_place(v_port)),
                                              'event', k.code, 'starts_at', v_start, 'ends_at', v_end));

  return jsonb_build_object('named', true, 'kind', k.code, 'port_id', v_port, 'starts_at', v_start, 'ends_at', v_end,
                            'marked', v_marks, 'deleted', v_gone);
end
$body$
  $f$;
  execute $f$
create or replace function world.world_events()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0469, 0599: THE WORLD EVENTS, served: every event running or announced at a harbour the caller can reach (a square open to the world
-- or to her company: public.square_shut_for), soonest first. A row says the kind, its effect and what it is worth (a WANT's multiple,
-- a TOLL's points), the goods it is for, the harbour, its start and end, and whether it is on now. For a WANT that is on: `left_pct`,
-- how much of the whole want is still unsold this want-period (the goods of the kind the city does not sell, each up to its cap, less
-- the period's tally), and, when that is nothing, `more_at`, when the next want-period begins if the event still runs then. Nothing
-- about who trades there. Dark: {"on": false}.
declare
  v_now  timestamptz := now();
  v_me   uuid;
  v_more timestamptz;
begin
  if not public.world_events_on() then
    return jsonb_build_object('on', false);
  end if;
  v_me   := public.current_player_id();
  v_more := public.clock_start('want_period', public.want_period(v_now) + 1);
  return jsonb_build_object(
    'on', true,
    'now', v_now,
    'events', (
      select coalesce(jsonb_agg(
               jsonb_build_object(
                 'id', ab.id, 'code', k.code, 'effect', k.effect,
                 'mult', case when k.effect = 'WANT' then public.want_mult_of(k.magnitude_pct) end,
                 'toll_pct', case when k.effect = 'TOLL' then k.magnitude_pct end,
                 'categories', coalesce(to_jsonb(k.categories), '[]'::jsonb),
                 'port_id', p.id, 'port_code', p.code, 'port_name', p.name,
                 'starts_at', ab.starts_at, 'ends_at', ab.ends_at, 'live', ab.starts_at <= v_now)
               || case when k.effect = 'WANT' and ab.starts_at <= v_now
                       then jsonb_build_object('left_pct', coalesce(l.pct, 0),
                                               'more_at', case when coalesce(l.pct, 0) = 0 and v_more < ab.ends_at then v_more end)
                       else '{}'::jsonb end
               order by ab.starts_at, p.code), '[]'::jsonb)
        from public.active_buffs ab
        join public.buff_kinds k on k.code = ab.kind_code
        join public.ports p on p.id = ab.subject_id
        left join lateral (
          select round(100 * sum(greatest(0, c.cap - coalesce(f.units, 0))) / nullif(sum(c.cap), 0)) as pct
            from public.port_goods pg
            join public.goods g on g.id = pg.good_id
           cross join lateral (select round(public.wc_num('world_event_want_cap_pct') * pg.stock_target, 2) as cap) c
            left join public.city_want_fills f on f.port_id = pg.port_id and f.good_id = pg.good_id and f.period = public.want_period(v_now)
           where k.effect = 'WANT' and ab.starts_at <= v_now
             and pg.port_id = p.id and g.category = any (k.categories) and pg.stock_target > 0
             and not public.port_offers(pg.port_id, pg.good_id)) l on true
       where k.season_seconds is null and ab.source like 'event:%' and ab.ends_at > v_now
         and not public.square_shut_for(v_me, public.harbour_square(p.id))));
end
$body$
  $f$;
  execute $f$
create or replace function world.week_news()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0576, 0599: THE WEEK'S NEWS for the list standing now, in the one shape of a news item. `items`: the WEEK_UP / WEEK_DOWN lines the turn
  -- posted (public.week_turn, 0572), only those in an open square within the cap (the writer's own two tests, asked again: a square can
  -- shut later), at most two, the bigger rise first. `rumours` (0599, lit by week_rumour_enabled): this week's rumour once it is told
  -- (WEEK_RUMOUR, public.week_rumour), else, for week_rumour_result_hours after the turn, how last week's turned out (WEEK_RUMOUR_HELD,
  -- WEEK_RUMOUR_FAILED, public.week_rumour_close); at most two, in an order that says nothing of their strength. `rumour_at`: when this
  -- week's rumour is told. {on (the weekly list is lit), week (the list's week, null with none), items, rumours, rumour_at}.
  -- Dark, or no list standing: items [], rumours [], rumour_at null. Reads; writes nothing.
  select jsonb_build_object('on', public.week_prices_on(), 'week', w.week_start, 'items', coalesce(w.items, '[]'::jsonb),
                            'rumours', coalesce(w.rumours, '[]'::jsonb), 'rumour_at', w.rumour_at)
    from (select 1) o
    left join lateral (
      select pw.week_start,
             (select jsonb_agg(public.news_item(n) order by n.id)
                from public.world_news n
               where n.kind in ('WEEK_UP', 'WEEK_DOWN', 'WEEK_PRICE') and n.id in (select e::bigint from jsonb_array_elements_text(pw.news) e)
                 and not public.square_shut(public.harbour_square(n.port_id))
                 and abs(coalesce((n.detail ->> 'pct')::numeric, 0)) <= public.wc_num('week_news_cap_pct')) as items,
             (select jsonb_agg(public.news_item(n) order by md5(n.id::text))
                from public.world_news n
               where public.week_rumour_on()
                 and n.kind in ('WEEK_RUMOUR', 'WEEK_RUMOUR_HELD', 'WEEK_RUMOUR_FAILED')
                 and n.id in (select (e ->> 'news')::bigint from jsonb_array_elements(pw.rumours -> 'told') e
                              union all
                              select e::bigint from jsonb_array_elements_text(pw.rumours -> 'results') e
                               where not coalesce(pw.rumours ? 'told', false)
                                 and now() < pw.turned_at + make_interval(hours => public.wc_int('week_rumour_result_hours')))
                 and not public.square_shut(public.harbour_square(n.port_id))) as rumours,
             case when public.week_rumour_on() then public.week_rumour_at(pw.week_start) end as rumour_at
        from public.price_weeks pw
       where pw.ended_at is null and public.week_prices_on()
       order by pw.week_start desc limit 1) w on true
$body$
  $f$;

  -- ── 5. THE HUNKS (each occurs exactly once in the live body, and reverses) ──
  create temp table hunks_0599 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0599 values
  ('public.event_want(uuid,uuid)', 1,
$h$     and k.subject_kind = 'PORT' and k.effect = 'WANT' and g.category = any (k.categories)$h$,
$h$     and k.subject_kind = 'PORT' and k.effect = 'WANT' and g.category = any (k.categories)
     -- 0599: only for a good the city does not sell itself (what is brought in: nothing bought at this quay is sold back here at the
     -- event's price), and never for a seller public.event_seller has set aside (a merchant house)
     and not public.port_offers(p_port, p_good)
     and current_setting('byeharu.event_off', true) is distinct from 'on'$h$),
  ('cmd.do_sell(uuid,jsonb)', 1,
$h$  if g.id is null then raise exception 'E_NO_SUCH_GOOD: unknown good' using errcode = 'P0001'; end if;$h$,
$h$  if g.id is null then raise exception 'E_NO_SUCH_GOOD: unknown good' using errcode = 'P0001'; end if;
  perform public.event_seller(f.player_id);   -- 0599 (dark: nothing): a world event's price is the companies'; a merchant house is served no event want$h$),
  ('cmd.do_sell(uuid,jsonb)', 2,
$h$  if current_setting('byeharu.want_off', true) = 'on' then   -- 0263: the premium was dropped for this sale only
    perform set_config('byeharu.want_off', '', true);
  end if;$h$,
$h$  if current_setting('byeharu.want_off', true) = 'on' then   -- 0263: the premium was dropped for this sale only
    perform set_config('byeharu.want_off', '', true);
  end if;
  if current_setting('byeharu.event_off', true) = 'on' then   -- 0599: the seller was set aside for this sale only
    perform set_config('byeharu.event_off', '', true);
  end if;$h$),
  ('public.week_turn(timestamp with time zone)', 1,
$h$  if exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week) then
    return null;
  end if;
  if not pg_try_advisory_xact_lock(hashtext('byeharu-voyage:week-turn')) then$h$,
$h$  if exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week) then
    return public.week_rumour(p_now);   -- 0599: nothing to turn: Saturday's rumour, told once a week at its hour (dark, or not its hour: null)
  end if;
  if not pg_try_advisory_xact_lock(hashtext('byeharu-voyage:week-turn')) then$h$),
  ('public.week_turn(timestamp with time zone)', 2,
$h$  return jsonb_build_object('turned', true, 'week', v_week, 'rows', v_n, 'news', v_news);$h$,
$h$  perform public.week_rumour_close(v_week);   -- 0599: whether last week's rumours held, against the list just written (dark: nothing)
  return jsonb_build_object('turned', true, 'week', v_week, 'rows', v_n, 'news', v_news);$h$);

  for x in select distinct h.fn from hunks_0599 h loop
    v_pre := (select p.def from pre_0599 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0599 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0599 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0599 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0599 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0599 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 6. THE PROBE (rolled back by a raised sentinel; it lights and writes only inside itself) ──
  begin
    v_sq := public.harbour_square(v_lis);
    select pg.good_id, pg.stock_target into v_x, v_tgt from public.port_goods pg join public.goods g on g.id = pg.good_id
     where pg.port_id = v_lis and g.category = 'food' and pg.stock_target >= 40 and not public.port_offers(pg.port_id, pg.good_id)
     order by g.code limit 1;
    select pg.good_id into v_y from public.port_goods pg join public.goods g on g.id = pg.good_id
     where pg.port_id = v_lis and g.category in ('food', 'grain') and public.port_offers(pg.port_id, pg.good_id)
     order by g.code limit 1;
    if v_x is null or v_sq is null then
      raise exception '0599 self-assert FAIL: Lisbon has no food it does not sell, or lies in no square';
    end if;
    update public.world_config set value = 'true'::jsonb where key in ('economy_closed', 'map_squares_on');
    update public.world_config set value = 'false'::jsonb where key = 'city_wants';
    update public.world_config set value = '3'::jsonb where key = 'world_event_max';
    -- only Lisbon's square is open: whatever is named is named there
    update public.map_squares set open = (id = v_sq);
    delete from public.active_buffs ab where ab.source like 'event:%';
    delete from public.city_want_fills where port_id = v_lis;

    -- DARK: nothing named, nothing served
    update public.world_config set value = 'false'::jsonb where key = 'world_events_enabled';
    if public.tick_world_events('2099-03-02 14:00:00+09') is not null or exists (select 1 from public.active_buffs ab where ab.source like 'event:%')
       or world.world_events() <> '{"on": false}'::jsonb then
      raise exception '0599 self-assert FAIL: dark, the tick named an event or the read served one';
    end if;

    -- LIT: at 14:00 Korean time the 21:00 start is 7 hours ahead (inside the 20-hour lead) and tomorrow's 12:00 is not due yet
    update public.world_config set value = 'true'::jsonb where key = 'world_events_enabled';
    v_at := '2099-03-02 14:00:00+09';
    v_r := public.tick_world_events(v_at);
    select to_jsonb(ab) into v_ev from public.active_buffs ab where ab.source like 'event:at:%';
    if (v_r ->> 'named')::boolean is not true or (select count(*) from public.active_buffs ab where ab.source like 'event:%') <> 1
       or (v_ev ->> 'starts_at')::timestamptz <> '2099-03-02 21:00:00+09'::timestamptz
       or (v_ev ->> 'kind_code') not in ('FAMINE', 'FESTIVAL')
       or (v_ev ->> 'ends_at')::timestamptz <> (v_ev ->> 'starts_at')::timestamptz
            + make_interval(secs => (select bk.duration_seconds from public.buff_kinds bk where bk.code = v_ev ->> 'kind_code'))
       or public.harbour_square((v_ev ->> 'subject_id')::uuid) <> v_sq
       or not exists (select 1 from public.world_news n where n.key = 'world-event:' || (v_ev ->> 'id') and n.kind = 'EVENT_' || (v_ev ->> 'kind_code')
                                                          and n.port_id = (v_ev ->> 'subject_id')::uuid) then
      raise exception '0599 self-assert FAIL: lit, the tick did not name the 21:00 start in the one open square with its news: % / %', v_r, v_ev;
    end if;
    if (public.tick_world_events(v_at + interval '5 minutes') ->> 'named')::boolean
       or (select count(*) from public.active_buffs ab where ab.source like 'event:%') <> 1 then
      raise exception '0599 self-assert FAIL: lit, a second call named another event before its hour';
    end if;
    -- at 16:00 tomorrow's 12:00 start is exactly the lead ahead: it is named; then nothing is due
    v_r := public.tick_world_events('2099-03-02 16:00:00+09');
    if (v_r ->> 'named')::boolean is not true or (v_r ->> 'starts_at')::timestamptz <> '2099-03-03 12:00:00+09'::timestamptz
       or (v_r ->> 'kind') not in ('FAMINE', 'FESTIVAL') or public.harbour_square((v_r ->> 'port_id')::uuid) <> v_sq
       or (v_r ->> 'port_id')::uuid = (v_ev ->> 'subject_id')::uuid
       or (public.tick_world_events('2099-03-02 16:10:00+09') ->> 'named')::boolean then
      raise exception '0599 self-assert FAIL: lit, the 12:00 start was not named once, 20 hours ahead, at another harbour: %', v_r;
    end if;
    v_note := format('named %s then %s', v_ev ->> 'kind_code', v_r ->> 'kind');
    delete from public.active_buffs ab where ab.source like 'event:%';

    -- A FAMINE AT LISBON, on now: a food Lisbon does not sell is wanted x2 up to the cap; one it sells is not
    insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
      values ('FAMINE', v_lis, null, now() - interval '1 minute', now() + interval '5 hours', 'event:probe-0599');
    if (select count(*) from world.want_left(v_lis, v_x)) <> 1
       or (select w.mult from world.want_left(v_lis, v_x) w) <> 2.00
       or (select w.left_units from world.want_left(v_lis, v_x) w) <> round(public.wc_num('world_event_want_cap_pct') * v_tgt, 2) then
      raise exception '0599 self-assert FAIL: a food Lisbon does not sell is not wanted x2 up to the cap: %', (select jsonb_agg(to_jsonb(w)) from world.want_left(v_lis, v_x) w);
    end if;
    if v_y is not null and exists (select 1 from world.want_left(v_lis, v_y)) then
      raise exception '0599 self-assert FAIL: a food Lisbon sells itself is paid the famine''s price';
    end if;
    -- a merchant house is served no want; a company, and nobody, are
    select pl.id into v_npc from public.players pl where pl.is_npc order by pl.id limit 1;
    select pl.id into v_man from public.players pl where not pl.is_npc order by pl.id limit 1;
    if v_npc is not null then
      perform public.event_seller(v_npc);
      if exists (select 1 from world.want_left(v_lis, v_x)) then
        raise exception '0599 self-assert FAIL: a merchant house is served the famine''s want';
      end if;
      update public.world_config set value = 'true'::jsonb where key = 'world_event_houses';
      perform public.event_seller(v_npc);
      if not exists (select 1 from world.want_left(v_lis, v_x)) then
        raise exception '0599 self-assert FAIL: with world_event_houses lit a merchant house is still set aside';
      end if;
      update public.world_config set value = 'false'::jsonb where key = 'world_event_houses';
      perform public.event_seller(v_npc);
    end if;
    perform public.event_seller(v_man);
    if not exists (select 1 from world.want_left(v_lis, v_x)) then
      raise exception '0599 self-assert FAIL: a company is not served the famine''s want';
    end if;
    -- the read: on, everything left; with one good's cap filled, less; a shut square hides it
    v_r := world.world_events();
    if (v_r ->> 'on')::boolean is not true or jsonb_array_length(v_r -> 'events') <> 1
       or (v_r #>> '{events,0,port_code}') <> 'LIS' or (v_r #>> '{events,0,live}')::boolean is not true
       or (v_r #>> '{events,0,left_pct}')::numeric <> 100 or (v_r #> '{events,0,more_at}') <> 'null'::jsonb then
      raise exception '0599 self-assert FAIL: the read does not serve Lisbon''s famine with everything left: %', v_r;
    end if;
    insert into public.city_want_fills (port_id, good_id, period, units)
    select pg.port_id, pg.good_id, public.want_period(now()), round(public.wc_num('world_event_want_cap_pct') * pg.stock_target, 2)
      from public.port_goods pg join public.goods g on g.id = pg.good_id
     where pg.port_id = v_lis and g.category in ('food', 'grain') and pg.stock_target > 0 and not public.port_offers(pg.port_id, pg.good_id);
    v_r := world.world_events();
    if (v_r #>> '{events,0,left_pct}')::numeric <> 0 or exists (select 1 from world.want_left(v_lis, v_x) w where w.left_units > 0) then
      raise exception '0599 self-assert FAIL: with every cap filled the read still says something is left: %', v_r;
    end if;
    update public.map_squares set open = false where id = v_sq;
    if jsonb_array_length(world.world_events() -> 'events') <> 0 then
      raise exception '0599 self-assert FAIL: an event in a shut square is served';
    end if;
    update public.map_squares set open = true where id = v_sq;

    -- THE RUMOUR. A list of this week stands; Lisbon's rows are listed at the hidden market's own price, then two pairs it sells
    -- are listed 30 % and 12 % under it
    v_week := public.week_start(now());
    update public.world_config set value = 'true'::jsonb where key = 'week_prices_enabled';
    update public.price_weeks set ended_at = now() where ended_at is null and week_start <> v_week;
    insert into public.price_weeks (week_start, turned_at, ended_at, pairs, news) values (v_week, v_week, null, 1, '[]'::jsonb)
      on conflict (week_start) do update set ended_at = null, rumours = null;
    update public.port_goods set list_mid = null where port_id = v_lis;
    update public.port_goods pg set list_mid = world.mid_price(pg.port_id, pg.good_id, pg.stock) where pg.port_id = v_lis;
    select pr.good_id into v_a from public.price_record_pairs() pr join public.port_goods pg on pg.port_id = pr.port_id and pg.good_id = pr.good_id
     where pr.port_id = v_lis and pr.offered and pg.stock > 0 and pg.list_mid > 0 order by pr.good_id limit 1;
    select pr.good_id into v_b from public.price_record_pairs() pr join public.port_goods pg on pg.port_id = pr.port_id and pg.good_id = pr.good_id
     where pr.port_id = v_lis and pr.offered and pg.stock > 0 and pg.list_mid > 0 and pr.good_id <> v_a order by pr.good_id limit 1;
    if v_a is null or v_b is null then
      raise exception '0599 self-assert FAIL: Lisbon sells no two recorded pairs to probe the rumour with';
    end if;
    update public.port_goods set list_mid = list_mid / 1.30 where port_id = v_lis and good_id = v_a;
    update public.port_goods set list_mid = list_mid / 1.12 where port_id = v_lis and good_id = v_b;
    -- dark; then lit before its hour: nothing
    if public.week_rumour(v_week + interval '6 days') is not null then
      raise exception '0599 self-assert FAIL: dark, a rumour was told';
    end if;
    update public.world_config set value = 'true'::jsonb where key = 'week_rumour_enabled';
    if public.week_rumour(v_week + interval '5 days 11 hours 59 minutes') is not null
       or public.week_rumour_at(v_week) <> v_week + interval '5 days 12 hours' then
      raise exception '0599 self-assert FAIL: a rumour was told before Saturday 12:00 Korean time';
    end if;
    -- at its hour: one strong and one weak pair, once
    v_r := public.week_rumour(v_week + interval '5 days 12 hours');
    if (v_r ->> 'told')::boolean is not true or (v_r ->> 'rumours')::int <> 2
       or (select jsonb_array_length(pw.rumours -> 'told') from public.price_weeks pw where pw.week_start = v_week) <> 2
       or (select count(*) from public.world_news n where n.kind = 'WEEK_RUMOUR' and n.port_id = v_lis and n.good_id in (v_a, v_b)
                                                      and n.id in (select (e ->> 'news')::bigint from public.price_weeks pw, jsonb_array_elements(pw.rumours -> 'told') e where pw.week_start = v_week)) <> 2
       or public.week_rumour(v_week + interval '5 days 13 hours') is not null then
      raise exception '0599 self-assert FAIL: on Saturday the two pairs were not told once: %', v_r;
    end if;
    v_r := world.week_news();
    if jsonb_array_length(v_r -> 'rumours') <> 2 or (v_r ->> 'rumour_at')::timestamptz <> v_week + interval '5 days 12 hours'
       or exists (select 1 from jsonb_array_elements(v_r -> 'rumours') e where e ->> 'kind' <> 'WEEK_RUMOUR' or e -> 'detail' ? 'pct' or e -> 'detail' ? 'saw') then
      raise exception '0599 self-assert FAIL: the read does not serve the two rumours, or one says how much: %', v_r;
    end if;
    -- the turn: the first pair's list rises 30 % (held), the second's 5 % (failed)
    update public.port_goods set list_mid = list_mid * 1.30 where port_id = v_lis and good_id = v_a;
    update public.port_goods set list_mid = list_mid * 1.05 where port_id = v_lis and good_id = v_b;
    update public.price_weeks set ended_at = now() where week_start = v_week;
    insert into public.price_weeks (week_start, turned_at, ended_at, pairs, news) values (v_week + interval '7 days', now(), null, 1, '[]'::jsonb);
    v_r := public.week_rumour_close(v_week + interval '7 days');
    if jsonb_array_length(v_r -> 'results') <> 2
       or (select n.kind from public.world_news n where n.good_id = v_a and n.id in (select e::bigint from jsonb_array_elements_text(v_r -> 'results') e)) <> 'WEEK_RUMOUR_HELD'
       or (select n.kind from public.world_news n where n.good_id = v_b and n.id in (select e::bigint from jsonb_array_elements_text(v_r -> 'results') e)) <> 'WEEK_RUMOUR_FAILED'
       or (select n.detail #>> '{words,p}' from public.world_news n where n.good_id = v_a and n.id in (select e::bigint from jsonb_array_elements_text(v_r -> 'results') e)) <> '+30%' then
      raise exception '0599 self-assert FAIL: at the turn the rumours were not judged (one held at +30%%, one failed): %', v_r;
    end if;
    v_r := world.week_news();
    if jsonb_array_length(v_r -> 'rumours') <> 2
       or exists (select 1 from jsonb_array_elements(v_r -> 'rumours') e where e ->> 'kind' not in ('WEEK_RUMOUR_HELD', 'WEEK_RUMOUR_FAILED')) then
      raise exception '0599 self-assert FAIL: after the turn the read does not serve how the rumours turned out: %', v_r;
    end if;
    update public.price_weeks set turned_at = now() - interval '49 hours' where week_start = v_week + interval '7 days';
    if jsonb_array_length(world.week_news() -> 'rumours') <> 0 then
      raise exception '0599 self-assert FAIL: the results are still served 49 hours after the turn';
    end if;
    update public.world_config set value = 'false'::jsonb where key = 'week_rumour_enabled';
    if jsonb_array_length(world.week_news() -> 'rumours') <> 0 or (world.week_news() -> 'rumour_at') <> 'null'::jsonb then
      raise exception '0599 self-assert FAIL: dark, the read still serves a rumour';
    end if;
    raise exception using errcode = 'ZX599', message = 'PROBE_ROLLBACK_0599';
  exception when sqlstate 'ZX599' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.active_buffs ab where ab.source = 'event:probe-0599')
     or exists (select 1 from public.world_news n where n.kind like 'WEEK_RUMOUR%') then
    raise exception '0599 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 7. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_whole || c_new) u(q)))) <> v_fn_before then
    raise exception '0599 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked || c_whole) u(q)))) <> v_meta then
    raise exception '0599 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut or replaced body moved';
  end if;
  if exists (select 1 from unnest(c_new) u(q) where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute'))
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0599 self-assert FAIL: a client reaches a server-only function';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c
       where c.key <> all (c_knobs)) <> v_cfg_before
     or public.wc('world_event_lead_seconds') <> '72000'::jsonb or public.wc('world_event_hours') <> '[12, 21]'::jsonb
     or public.wc('world_event_kinds') <> '["FAMINE", "FESTIVAL"]'::jsonb or public.wc('world_event_houses') <> 'false'::jsonb
     or public.wc('week_rumour_enabled') <> 'false'::jsonb or public.week_rumour_on()
     or public.wc('week_rumour_hours') <> '36'::jsonb or public.wc('week_rumour_strong_pct') <> '25'::jsonb
     or public.wc('week_rumour_result_hours') <> '48'::jsonb
     or exists (select 1 from public.world_config c where c.key in ('world_event_slot_seconds', 'world_event_chance')) then
    raise exception '0599 self-assert FAIL: a knob is not as this file sets it, or another knob moved';
  end if;

  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0599 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0599 self-assert ok: THE NEWS COMES A DAY AHEAD, AND SATURDAY HAS A RUMOUR (the rumour dark). 3 bodies replaced over their known pre-images, % hunks once each and reversing; grants and volatility unmoved; no other function moved; the knobs (lead 72000, hours [12, 21], kinds FAMINE and FESTIVAL, houses false, the rumour dark); probe: dark nothing named; lit the 21:00 start named at 14:00 and the next 12:00 at 16:00 the day before, in the one open square (%), none twice; a famine at Lisbon wants a food it does not sell at x2 and not one it sells; a house is served no want, a company is; the read gives what is left and hides a shut square; the rumour: nothing before Saturday noon, a strong and a weak pair told once, one held and one failed at the turn, each served in its time; % ms.',
    (select count(*) from hunks_0599), v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0599;
  drop table pre_0599;
end $m$;
