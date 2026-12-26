-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: one row, public.news_update('0598', ...): "Trade has Jobs: a city asks for a cargo and pays a bonus."
-- 0598 - A JOB A STARTING SHIP CAN DO  (the hold-sized jobs of 0466 and 0473, lit on production since 2026-11-22, re-cut by hunks so
--        that every job on a board is one a new company can do; four new knobs, two knobs moved; the courier contracts nobody can
--        see are closed and their switch put off)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-27: "add and remove parts of the game for better experience. make it solid and playable." THE DESIGN:
--   docs/design/worthy-2026-12-27.md slice 2, "Ship jobs: a cargo with a clock". The measurements: docs/dev-log/2026-12-27-ship-jobs.md.
--   The client's third face of Trade, Jobs (launch part `shipJobs`), ships in the same PR and reads what this file serves.
-- WHAT WAS MEASURED (a local world with production's switches: the week's list, the week's fall at half share 1, the map squares lit;
--   two jobs posted at each of the 91 harbours of the 15 squares open to the world, at three hours of the game day):
--     1. THE CLOCK IS NOT "2 TO 6 HOURS". A game day is 4 real hours (game_day_seconds 14,400) and the deadline is a whole game day, so
--        every job ends at the same instant, the next turn of the game day: a job posted 5 minutes after it has 3 h 55 m, one posted 10
--        minutes before it has 10 minutes. At +3 h 30 m the mean time left was 30 minutes.
--     2. THE SOURCE IS FAR. The good must be sold where a Barca sails to and back in half the time left, which just after the turn is
--        2,880 sailed miles one way: the nearest seller lay 27 minutes away on average and 59 at the most (Venice asked cognac sold at
--        Le Havre). A trip in this game is 3 to 14 minutes.
--     3. 4 TO 7 OF 180 JOBS ASKED A GOOD SOLD ONLY IN A SQUARE SHUT TO EVERY COMPANY (0473 picks by sailing time, not by square).
--     4. THE PAY: the bonus is 20-30 % of the lot at its mid: 3,500 on average, but from 96 to 7,200: Seville asked 40 rosin for a
--        bonus of 444. Carried from the nearest seller the goods themselves earn about nothing (+77 to +694 on average; 30 to 76 of
--        180 lots LOSE without the bonus). A new company's plain trades from the six founding capitals in those squares: the middle
--        one earns 700 to 2,150 a trip, the best near one 1,250 to 5,950.
--     5. THE TOTAL THE BOARD SHOWS IS NOT WHAT IS PAID once the week's fall bites: world.contracts multiplies the units by the price
--        of the NEXT unit, and the sale (cmd.run_fulfil -> cmd.do_sell) is paid down public.price_fall_at. At half share 1 it read 12
--        to 20 coins over; at half share 0.2 a lot of a third of the city's day is paid far under it.
-- WHAT THIS FILE DOES (DECIDED BY DEFAULT; the owner may reverse each with its knob):
--   J1. THE SOURCE IS NEAR. hold_request_source_max_s (600): the seller lies at most that many real seconds of a Barca's sailing away,
--       one way, whatever the time left (the reach of 0473 still cuts it shorter near the turn). 10 minutes: a trip of this game.
--   J2. THE SOURCE IS IN A SQUARE SHE CAN ENTER. A seller counts only where its square is open to the world (public.square_shut, the
--       one test, 0570) or is this harbour's own square (whoever can deliver here can buy there: a square a company opened for coin,
--       0591). Squares dark: every seller counts, as before. AND IN A SEA THAT ASKS NO MORE THAN A NEW COMPANY HAS: the seller's
--       own sea (public.harbour_zone) refuses nothing to title 1 in the starting hull (public.sea_refusal, the one rule, asked with
--       the Barca's wave, 12). Read on the local world: of the 91 harbours of the open squares, Angra and Ponta Delgada ask title
--       2 and Reykjavik title 3 and a stouter hull; levels are hidden at launch, so a job must not send a new company there.
--   J3. THE CLOCK NEVER OPENS NEARLY RUN. hold_request_left_min_s (2,700): a job posted with less than 45 minutes to the turn stands
--       one game day more. Time left on a new job: 45 minutes to 4 h 45 m.
--   J4. A JOB IS WORTH DOING. hold_request_value_min (8,000): a lot worth less than that at the city's listed price is not posted
--       (asked of the candidates, so the draw picks among goods that make such a lot and a harbour is not left empty by its dice).
--   J5. THE LOT HOLDS UNDER THE WEEK'S FALL. hold_request_fall_share (0.3): a lot, with what the city was already sold of the good
--       this week, is at most that share of the units at which the city pays half (public.price_fall_terms, the one reading of the
--       fall). Sold whole it is then paid at least about 97 % of the listed price, whatever price_fall_half_share is: at 1 (today) a
--       market of 700 takes 210 units, at 0.2 it takes 42. Fall dark: no such limit.
--   J6. THE BONUS: hold_request_premium_pct_min / max 0.20 / 0.30 -> 0.12 / 0.20. MEASURED WITH THIS FILE APPLIED (170 jobs at 86 of
--       the 91 harbours; the same at +5 min, +2 h and +3 h 30 m but for the clock): the bonus 1,053 to 4,752, 3,082 on average; the
--       whole job (the bonus and the goods' own gain, bought at the nearest seller) +3,353 on average, +1,374 for one in ten or
--       worse, +5,465 for one in ten or better, one of 170 a loss (-2,978); the seller 5.5 minutes away on average, 10.0 at the most,
--       none in a shut square. With price_fall_half_share 0.2 in place of 1: +3,107 on average, the worst -339. So a job pays about
--       twice the middle plain trade (700 to 2,150), about what the best near one pays (1,250 to 5,950) and under the best far ones
--       (6,000 to 9,150), for two legs in place of one; and a harbour posts at most two a game day (4 hours), so it is no printer.
--   J7. THE BOARD'S TOTAL IS WHAT THE SALE PAYS: world.contracts serves, for a hold job, world.quote's total for the whole lot (the
--       walk cmd.do_sell pays down, with no terms of her own) plus the bonus on the units it takes.
--   J9. THE BONUS IS IN THE TRIP'S ONE PROFIT. A delivery is a sale (cmd.do_sell, its SOLD event with `trip_net`, 0474) and then the bonus,
--       paid as its own ledger row (PREMIUM) and told on a FULFILLED event. HQ's Earned (world.week_prices), the week's race (0594) and
--       the arrival card all read the ONE profit of a week, public.week_profit: the sum of her SOLD events' trip_net. So a job that paid
--       4,000 read as the goods' own small gain or loss on all three. Now the sale itself tells it: cmd.run_fulfil names the job's
--       bonus a unit for its one sale (a setting of this transaction, cleared right after), and cmd.do_sell adds the bonus on the
--       units it sells to that sale's trip_net and tells it beside it (`bonus`): trip_net = profit - tax - wages - dock fee + bonus,
--       on the SOLD event and in the sale's answer (so the receipt's line and the dry run say it too). ONE definition, changed in ONE
--       place, for a company and for a merchant house alike (both deliver through cmd.run_fulfil); public.week_profit,
--       world.week_prices and the race are not touched. The events table is append-only (an UPDATE is refused), so the figure is
--       written once, by the sale. The ledger is as it was: the sale is the SELL row, the bonus the PREMIUM row; the FULFILLED
--       event still tells the bonus. A sale whose cost is not on record has no trip_net and still has none (`bonus` is told).
--       0597 (the storm, in work) re-cuts cmd.do_sell's trip_net too: its four hunks are the v_trip declaration, the v_trip line and
--       the two lines that write it; this file's three are the v_tax declaration, the dock-fee block under the v_trip line and the
--       event's last line. They share no line, and this file applies after 0597 or without it (- sea, then + bonus).
--   J10. A CITY THAT CANNOT PAY SAYS SO. world.contracts serves `city_short` on a hold job: the purses lit and the city's purse under
--       the sale's total now (cmd.do_sell then shrinks the sale or refuses it, 0122). The client says it on the row.
--   J8. THE WIND POSTS WHERE SOMEBODY CAN SAIL. public.tick_contract_wind's step (C) leaves the harbours of a square shut to the
--       world alone (163 of 254 today). A company that opened such a square reads its cities' boards, and the read posts (0466's
--       rule, unchanged). FEWER ROWS A MINUTE, not more. AND IT ASKS THEM IN AN ORDER THAT TURNS EACH MINUTE ALONE: 0466 asked the
--       fewest-jobs-first, so the five harbours that can never post (no seller near: Angra, Ponta Delgada, Reykjavik, Patras, Split)
--       stood first every minute, took all three asks, and no harbour got its second job from the wind (240 minutes played: 86
--       jobs, one a harbour). By the minute's hash alone every harbour under its cap is asked in its turn.
--   C1. THE COURIER CONTRACTS (0483, contracts_enabled, lit on production; hidden since the launch list, owner row 410): every open,
--       untaken contract is lapsed through its one settler (public.courier_settle: the reward goes home to its house or city, a
--       company's goods to her Storage), and THE SWITCH IS PUT OFF, unless a contract is being carried (status 'taken': its
--       collateral is a company's coin, so the switch is left lit and the notice says so). WHY IT IS SAFE: the switch is read by
--       public.courier_on() alone, and that by the courier family alone (asserted below over every function of public, cmd, world
--       and voyage). The city requests, the hold jobs and the wind job (public.trade_contracts, tick_contract_wind) do not read it;
--       a merchant house's income is her trades and the requests she answers (0315), never a courier reward (a house POSTS them and
--       pays them). Off, the job byeharu-voyage:contracts reads one knob a run and writes nothing.
--       THE WAY BACK: update public.world_config set value = 'true'::jsonb where key = 'contracts_enabled'; the houses post again
--       within minutes (3 a run, to 43).
-- THE HUNKS (this file re-cuts five live bodies; each hunk once in its body and reversing to its pre-image; it supersedes no rule
--   of 0466 or 0473 but the ones named above):
--   public.hold_request_post   H1 declare; H2 J3, J1 and the lot's weight drawn before the good (its own draw, keyed as before: no
--                              other draw moves); H3 J2 on the sellers, J5 and J4 on the candidates; H4 J2 on the source picked;
--                              H5 the weight's old draw removed.
--   world.contracts            H1 J7 and J10.
--   public.tick_contract_wind  H1 J8 (where); H2 J8 (the order).
--   cmd.run_fulfil             H1 J9 (the bonus a unit named for its one sale).
--   cmd.do_sell                H1 declare; H2 J9 (trip_net); H3 J9 (`bonus` on the event).
-- NOT CHANGED: a city-sized request's draw, what a delivery or a sale pays and to whom (no coin moves differently), partial and late (below), the purse
--   rule, the merchants, the read's other fields, the arrivals beat, any cron job.
-- WHAT A DELIVERY DOES (unchanged, read in cmd.run_fulfil, and said by the client before she commits):
--   PART OF THE LOT: she is paid for what she brings, the sale and the bonus a unit; the job stays open for the rest.
--   LATE: the job is gone and nothing is taken from her; the goods are hers to sell at the city's price.
-- ROWS: none new. A minute: the wind's 3 posts go to 91 harbours in place of 254, so the standing hold jobs fall from about 500 to
--   about 180 and the posts, expiries and escrow flows with them (about 6 rows a minute -> about 2). The courier job: about 10 rows a
--   run -> 0. Once, here: at most 60 courier contracts lapsed (a row and one money row each).
--   -- budget: none (no table, no job, no index, no cron schedule; four knobs added, three knob values moved; rows a minute fall).
-- LOCKS: CREATE OR REPLACE x3 by hunks; UPDATE of at most 60 courier rows. TIME: a second or two.
--   BUDGET: statement_timeout 45 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward, owner only): QUICK, the knobs: hold_request_source_max_s 86400, hold_request_left_min_s 0,
--   hold_request_value_min 0, hold_request_fall_share 1000, the two premium knobs back to 0.2 / 0.3 (jobs as before, but for J2, J7 and
--   J8); or hold_requests_enabled false (no new job; open ones drain). contracts_enabled true puts the courier contracts back. Full:
--   a new migration reversing the twelve hunks (their OLD texts are below verbatim) and deleting the four knobs.
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the hunked bodies' grants, volatility, definer, search path and
--   owner unmoved; the knobs; the courier switch read by its own family alone, no courier contract left open, the switch off (or a
--   carried contract named). DARK IS TODAY (rolled back, hold_requests_enabled off): the writer posts nothing and the probe harbour's
--   board is the same. THE PROBE (rolled back; squares and jobs lit, purses dark; no dice asked to fall one way: harbours are tried
--   until one posts): every job it posts is sold at its source, its source no farther than J1 and J3's reach, in a square open to the
--   world or its own; its clock at least J3's; its lot within the day's allowance; the read's total is world.quote's plus the bonus.
--   Proof 292 plays the rest (the fall, the value, a delivery in part and one too late).
-- VERSION: 0598 (0594 to 0597 are other builders', about to land; this file touches none of their bodies and reads none of their rows).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.hold_request_post(uuid,timestamp with time zone)', 'world.contracts(uuid)',
                                    'public.tick_contract_wind(boolean,uuid)', 'cmd.run_fulfil(uuid,uuid)', 'cmd.do_sell(uuid,jsonb)'];
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  x           record;
  c           public.trade_contracts%rowtype;
  v_def       text;
  v_pre       text;
  v_n         int;
  v_fn_before text;
  v_meta      text;
  v_port      uuid;
  v_board0    jsonb;
  v_board1    jsonb;
  v_a         jsonb;
  v_note      text := '';
  v_now       timestamptz;
  v_nm        numeric;
  v_left      numeric;
  v_ids       uuid[];
  v_posted    int := 0;
  v_tried     int := 0;
  v_lapsed    int := 0;
  v_taken     int := 0;
  v_q         record;
begin
  perform set_config('statement_timeout', '45s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from public.world_config where key in ('hold_request_source_max_s', 'hold_request_left_min_s', 'hold_request_value_min', 'hold_request_fall_share')) then
    raise exception '0598 refuses: it has been applied once';
  end if;
  if to_regprocedure('public.hold_request_post(uuid,timestamp with time zone)') is null
     or to_regprocedure('public.price_fall_terms(numeric,timestamp with time zone,numeric)') is null
     or to_regprocedure('public.square_shut(text)') is null or to_regprocedure('public.harbour_square(uuid)') is null
     or to_regprocedure('public.harbour_zone(uuid)') is null or to_regprocedure('public.sea_refusal(integer,numeric,text[],jsonb,integer)') is null
     or to_regprocedure('public.courier_settle(uuid,text,text,timestamp with time zone)') is null
     or to_regprocedure('cmd.run_fulfil(uuid,uuid)') is null or to_regprocedure('public.treasury_balance(uuid)') is null
     or to_regprocedure('public.news_update(text,text,text)') is null
     or not exists (select 1 from public.world_config where key = 'hold_request_trip_share') then
    raise exception '0598 refuses: 0473 (a job''s source), 0483 (the courier contracts), 0570/0573 (the squares) or 0589 (the week''s fall) is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGE, and the board one real harbour serves with the jobs off (rolled back: the read winds) ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select p.id into v_port from public.ports p where p.kind = 'HARBOUR' and p.code = 'LIS';
  if v_port is null then
    select p.id into v_port from public.ports p where p.kind = 'HARBOUR' order by p.code limit 1;
  end if;
  begin
    update public.world_config set value = 'false'::jsonb where key = 'hold_requests_enabled';
    select coalesce(jsonb_agg(e - 'id' order by e ->> 'good', e ->> 'expires_day'), '[]'::jsonb) into v_board0
      from jsonb_array_elements(world.contracts(v_port) -> 'contracts') e where e ->> 'size' = 'city';
    raise exception sqlstate 'BV598';
  exception when sqlstate 'BV598' then null;
  end;

  -- ── 2. THE KNOBS ──
  insert into public.world_config (key, value, description) values
    ('hold_request_source_max_s', to_jsonb(600),
     '0598: a hold job''s good is sold at a harbour at most this many real seconds of sailing away, one way, at hold_request_speed_kn (600: ten minutes, a trip of this game), whatever time the job has left. public.hold_request_post.'),
    ('hold_request_left_min_s', to_jsonb(2700),
     '0598: a hold job posted with fewer real seconds than this to the turn of the game day stands one game day more, so no job opens with its clock nearly run (2,700: 45 minutes). public.hold_request_post.'),
    ('hold_request_value_min', to_jsonb(8000),
     '0598: a hold job''s lot is worth at least this at the city''s listed price; a good that cannot make such a lot is not asked for (8,000: with the bonus share, a bonus of about 1,000 or more). public.hold_request_post.'),
    ('hold_request_fall_share', to_jsonb(0.3),
     '0598: with the week''s fall lit (0589), a hold job''s lot and what the city was already sold of the good this week are together at most this share of the units at which the city pays half (public.price_fall_terms): sold whole the lot is paid about 97 % of the list at 0.3. public.hold_request_post.');
  update public.world_config set value = to_jsonb(0.12) where key = 'hold_request_premium_pct_min';
  update public.world_config set value = to_jsonb(0.20) where key = 'hold_request_premium_pct_max';

  -- ── 3. THE HUNKS (each occurs exactly once in the live body, and reverses) ──
  create temp table hunks_0598 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0598 values
  ('public.hold_request_post(uuid,timestamp with time zone)', 1,
$h$  v_src   uuid;      -- 0473: the nearest harbour within it that sells the good$h$,
$h$  v_src   uuid;      -- 0473: the nearest harbour within it that sells the good
  v_sq    text;      -- 0598: the square this harbour lies in
  v_vmin  numeric;   -- 0598: the least a lot is worth at the listed price
  v_fsh   numeric;   -- 0598: the share of a market row's half (the week's fall) a lot may be
  v_wave  numeric;   -- 0598: the starting hull's wave resistance (the Barca's; null: not asked)$h$),
  ('public.hold_request_post(uuid,timestamp with time zone)', 2,
$h$  v_left  := extract(epoch from public.clock_start('game_day', v_day + v_days) - p_now);
  v_reach := greatest(0, v_left) * public.wc_num('hold_request_trip_share') / 2 * public.wc_num('hold_request_speed_kn') * public.wc_num('time_compression') / 3600;
$h$,
$h$  v_left  := extract(epoch from public.clock_start('game_day', v_day + v_days) - p_now);
  -- 0598 (J3): no job opens with its clock nearly run: under hold_request_left_min_s it stands one game day more
  if v_left < coalesce(public.wc_num('hold_request_left_min_s'), 0) then
    v_days := v_days + 1;
    v_left := extract(epoch from public.clock_start('game_day', v_day + v_days) - p_now);
  end if;
  -- 0598 (J1): and the seller is never farther than hold_request_source_max_s of a Barca's sailing, one way, whatever time is left
  v_reach := least(greatest(0, v_left) * public.wc_num('hold_request_trip_share') / 2, coalesce(public.wc_num('hold_request_source_max_s'), 86400))
             * public.wc_num('hold_request_speed_kn') * public.wc_num('time_compression') / 3600;
  v_sq    := public.harbour_square(p_port);
  v_vmin  := coalesce(public.wc_num('hold_request_value_min'), 0);
  v_fsh   := coalesce(public.wc_num('hold_request_fall_share'), 1000);
  v_wave  := (select sc.wave from public.ship_classes sc where sc.code = 'barca');
  -- 0598: THE LOT'S WEIGHT, drawn before the good (its own draw, keyed as before: drawing it here moves no other), so the candidates
  -- can be asked whether they make a lot worth carrying
  v_u    := voyage.rng(p_port, v_day, 'hold:' || v_seq::text || ':tons');
  v_tons := public.wc_num('hold_request_tons_min') + v_u * (public.wc_num('hold_request_tons_max') - public.wc_num('hold_request_tons_min'));
$h$),
  ('public.hold_request_post(uuid,timestamp with time zone)', 3,
$h$     where r.port_id <> p_port and r.nm <= v_reach
  ), cand as (
    select row_number() over (order by g.code) - 1 as i, count(*) over () as n, g.id as gid, g.bulk, cp.cap
      from public.goods g
      join public.ports p on p.id = p_port
      join public.port_goods pg on pg.port_id = p_port and pg.good_id = g.id
      left join public.port_offered_goods(p_port) o on o.good_id = g.id
     cross join lateral (select greatest(0, v_base * pg.stock_target) as cap) cp
     where o.good_id is null
       and g.id in (select se.good_id from sold_elsewhere se)
       and not public.culture_refuses(p.culture, g.culture_mask)
       and g.bulk > 0
       and cp.cap >= public.wc_int('hold_request_units_min')
       and not exists (select 1 from public.trade_contracts c where c.port_id = p_port and c.good_id = g.id and c.status = 'open'))$h$,
$h$     where r.port_id <> p_port and r.nm <= v_reach
       -- 0598 (J2): in a square open to the world, or this harbour's own square (public.square_shut: the one test; squares dark, every one)
       and (not public.square_shut(public.harbour_square(r.port_id)) or public.harbour_square(r.port_id) is not distinct from v_sq)
       -- 0598 (J2): and in a sea that asks no more than a new company has: title 1, the starting hull (public.sea_refusal: the one rule)
       and public.sea_refusal(1, v_wave, array[public.harbour_zone(r.port_id)]) is null
  ), cand0 as materialized (
    -- 0473's candidates, as they were: the goods this harbour does not sell, sold within the reach, that its culture takes
    select g.id as gid, g.code, g.bulk, greatest(0, v_base * pg.stock_target) as cap0, pg.stock, pg.stock_target, pg.list_mid, pg.week_sold, pg.week_sold_from
      from public.goods g
      join public.ports p on p.id = p_port
      join public.port_goods pg on pg.port_id = p_port and pg.good_id = g.id
      left join public.port_offered_goods(p_port) o on o.good_id = g.id
     where o.good_id is null
       and g.id in (select se.good_id from sold_elsewhere se)
       and not public.culture_refuses(p.culture, g.culture_mask)
       and g.bulk > 0
       and not exists (select 1 from public.trade_contracts c where c.port_id = p_port and c.good_id = g.id and c.status = 'open')
  ), cand1 as materialized (
    -- 0598 (J5): the lot holds under the week's fall: with what was sold here this week it is at most hold_request_fall_share of the
    -- units at which the city pays half (public.price_fall_terms: the one reading; fall dark, f_half is null and nothing is cut)
    select c0.gid, c0.code, c0.bulk, c0.stock, c0.list_mid,
           greatest(0, least(c0.cap0, case when ft.f_half is null then null else v_fsh * ft.f_half - ft.f_sold end)) as cap
      from cand0 c0
     cross join lateral public.price_fall_terms(c0.week_sold, c0.week_sold_from, c0.stock_target) ft
  ), cand as (
    select row_number() over (order by c1.code) - 1 as i, count(*) over () as n, c1.gid, c1.bulk, c1.cap
      from cand1 c1
     -- 0598 (J4): the listed price a unit (the week's list; a world with no list yet: the market's own mid)
     cross join lateral (select coalesce(nullif(c1.list_mid, 0), world.mid_price(p_port, c1.gid, c1.stock)) as mid) lp
     where c1.cap >= public.wc_int('hold_request_units_min')
       -- 0598 (J4): the lot this good would make (the weight drawn, the units cap, the value cap, the allowance) is worth carrying
       and (v_vmin <= 0 or least(floor(v_tons / c1.bulk), public.wc_num('hold_request_units_max'), floor(public.wc_num('hold_request_value_max') / nullif(lp.mid, 0)), floor(c1.cap)) * lp.mid >= v_vmin))$h$),
  ('public.hold_request_post(uuid,timestamp with time zone)', 4,
$h$   where r.port_id <> p_port and r.nm <= v_reach
   order by r.nm, r.code$h$,
$h$   where r.port_id <> p_port and r.nm <= v_reach
     and (not public.square_shut(public.harbour_square(r.port_id)) or public.harbour_square(r.port_id) is not distinct from v_sq)   -- 0598 (J2)
     and public.sea_refusal(1, v_wave, array[public.harbour_zone(r.port_id)]) is null   -- 0598 (J2)
   order by r.nm, r.code$h$),
  ('public.hold_request_post(uuid,timestamp with time zone)', 5,
$h$  v_u    := voyage.rng(p_port, v_day, 'hold:' || v_seq::text || ':tons');
  v_tons := public.wc_num('hold_request_tons_min') + v_u * (public.wc_num('hold_request_tons_max') - public.wc_num('hold_request_tons_min'));
  v_qty  := least($h$,
$h$  -- 0598: the lot's weight (v_tons) is drawn above, before the good
  v_qty  := least($h$),
  ('world.contracts(uuid)', 1,
$h$        'total', case when c.size = 'hold' then round(floor(c.premium_ducats / c.premium_per_unit) * (q.bid + c.premium_per_unit))::bigint end,$h$,
$h$        -- 0598 (J7): WHAT THE WHOLE LOT PAYS: the sale as the city pays it now (world.quote: the walk cmd.do_sell pays down, the week's
        -- fall in it, with no terms of her own) plus the bonus on the units it takes. It was units x (the next unit's price + the bonus).
        'total', case when c.size = 'hold' then (select (qs.total + ceil(c.premium_per_unit * qs.units))::bigint
                                                    from world.quote(c.port_id, c.good_id, floor(c.premium_ducats / c.premium_per_unit), 'sell') qs) end,
        -- 0598 (J10): the city's purse does not cover that sale now (lit purses: cmd.do_sell then shrinks the sale or refuses it, 0122)
        'city_short', case when c.size = 'hold' then public.city_treasury_on()
                                and public.treasury_balance(c.port_id) < (select qs.total from world.quote(c.port_id, c.good_id, floor(c.premium_ducats / c.premium_per_unit), 'sell') qs) end,$h$),
  ('public.tick_contract_wind(boolean,uuid)', 1,
$h$       where p.kind = 'HARBOUR' and o.n < public.wc_int('hold_request_open_max') and p.id <> all (v_asked)$h$,
$h$       where p.kind = 'HARBOUR' and o.n < public.wc_int('hold_request_open_max') and p.id <> all (v_asked)
         and not public.square_shut(public.harbour_square(p.id))   -- 0598 (J8): where somebody can sail; a square a company opened is wound by her read$h$),
  ('public.tick_contract_wind(boolean,uuid)', 2,
$h$       order by o.n, md5(p.id::text || floor(extract(epoch from v_now0) / 60)::text)$h$,
$h$       -- 0598 (J8): by the minute's hash ALONE. Fewest-first put the harbours that can never post (no seller near) first every minute:
       -- they took every ask and no harbour got its second job
       order by md5(p.id::text || floor(extract(epoch from v_now0) / 60)::text)$h$),
  ('cmd.run_fulfil(uuid,uuid)', 1,
$h$  v_rcpt := cmd.run_manifest(p_fleet, jsonb_build_array(
              jsonb_build_object('side', 'sell', 'good', g.code, 'qty', v_qty)));
$h$,
$h$  -- 0598 (J9): THE BONUS IS IN THE TRIP'S ONE PROFIT. The sale below is told the job's bonus a unit (for this transaction, this
  -- one sale: cleared right after), and cmd.do_sell adds it, on the units it sells, to its SOLD event's trip_net (`bonus` beside it).
  perform set_config('byeharu.job_bonus_each', c.premium_per_unit::text, true);
  v_rcpt := cmd.run_manifest(p_fleet, jsonb_build_array(
              jsonb_build_object('side', 'sell', 'good', g.code, 'qty', v_qty)));
  perform set_config('byeharu.job_bonus_each', '', true);
$h$),
  ('cmd.do_sell(uuid,jsonb)', 1,
$h$  v_tax     bigint := 0;   -- 0122: the profit tax this sale pays
$h$,
$h$  v_tax     bigint := 0;   -- 0122: the profit tax this sale pays
  v_bonus   bigint;        -- 0598: a job's bonus on this sale (cmd.run_fulfil hands the bonus a unit over); null: a plain sale
$h$),
  ('cmd.do_sell(uuid,jsonb)', 2,
$h$  if v_call is not null then
    update public.fleets set call_fee = null where id = p_fleet;
  end if;
$h$,
$h$  -- 0598 (J9): a job's delivery (cmd.run_fulfil, and it alone, names the bonus a unit for this one sale): the bonus on the units sold,
  -- rounded up to the coin as cmd.run_fulfil pays it, is part of what the trip left. A plain sale: nothing is read but the setting.
  v_bonus := ceil(nullif(current_setting('byeharu.job_bonus_each', true), '')::numeric * q.units)::bigint;
  if v_bonus is not null then
    v_trip := v_trip + v_bonus;
  end if;
  if v_call is not null then
    update public.fleets set call_fee = null where id = p_fleet;
  end if;
$h$),
  ('cmd.do_sell(uuid,jsonb)', 3,
$h$      || public.nation_race_sale(f.player_id, f.port_id, q.total)));$h$,
$h$      || public.nation_race_sale(f.player_id, f.port_id, q.total)
      -- 0598 (J9): a job's bonus, told beside the trip_net it is part of (absent on a plain sale)
      || case when v_bonus is not null then jsonb_build_object('bonus', v_bonus) else '{}'::jsonb end));$h$);

  for v_h in select h.fn from hunks_0598 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0598 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0598 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0598 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0598 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0598 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── 4. THE COURIER CONTRACTS (C1): the open ones go home through their one settler, then the switch is put off ──
  -- THE SWITCH IS READ BY ITS OWN FAMILY ALONE: public.courier_on() is the one reader of the knob, and only courier functions ask it.
  select string_agg(p.oid::regprocedure::text, ', ' order by p.oid::regprocedure::text) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and (p.prosrc like '%contracts_enabled%' or p.prosrc like '%courier_on()%')
     and p.proname not like 'courier\_%' and p.proname not in ('tick_courier_contracts', 'courier_contracts')
     and p.proname not in ('take_contract', 'deliver_contract', 'fail_contract', 'post_contract', 'cancel_contract');
  if v_def is not null then
    raise exception '0598 self-assert FAIL: the courier switch is read outside the courier family: %', v_def;
  end if;
  for x in select cc.id from public.courier_contracts cc where cc.status = 'open' order by cc.id for update loop
    perform public.courier_settle(x.id, 'lapse', 'switched off (0598)', now());
    v_lapsed := v_lapsed + 1;
  end loop;
  v_taken := (select count(*) from public.courier_contracts cc where cc.status = 'taken');
  if v_taken = 0 then
    update public.world_config set value = 'false'::jsonb where key = 'contracts_enabled';
  end if;
  if exists (select 1 from public.courier_contracts cc where cc.status = 'open')
     or (v_taken = 0 and public.wc('contracts_enabled') is distinct from 'false'::jsonb) then
    raise exception '0598 self-assert FAIL: a courier contract is still open, or the switch is not off';
  end if;
  v_note := format('courier contracts: %s lapsed, %s carried, switch %s', v_lapsed, v_taken,
                   case when v_taken = 0 then 'off' else 'LEFT AS IT WAS (a carried contract holds a company''s collateral)' end);

  -- ── 5. SELF-ASSERT: the catalog, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_fn_before then
    raise exception '0598 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0598 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if public.wc_num('hold_request_source_max_s') <> 600 or public.wc_num('hold_request_left_min_s') <> 2700
     or public.wc_num('hold_request_value_min') <> 8000 or public.wc_num('hold_request_fall_share') <> 0.3
     or public.wc_num('hold_request_premium_pct_min') <> 0.12 or public.wc_num('hold_request_premium_pct_max') <> 0.20 then
    raise exception '0598 self-assert FAIL: the knobs are not this file''s';
  end if;

  -- ── 6. DARK IS TODAY (rolled back, the jobs off): the city's own board the same, no hold job from the writer ──
  begin
    update public.world_config set value = 'false'::jsonb where key = 'hold_requests_enabled';
    select coalesce(jsonb_agg(e - 'id' - 'city_short' order by e ->> 'good', e ->> 'expires_day'), '[]'::jsonb) into v_board1   -- the one new key (null on a city's request)
      from jsonb_array_elements(world.contracts(v_port) -> 'contracts') e where e ->> 'size' = 'city';
    if v_board1 is distinct from v_board0 then
      raise exception '0598 self-assert FAIL: the jobs off, the city''s own requests at the probe harbour moved: % / %', v_board0, v_board1;
    end if;
    if public.hold_request_post(v_port, now()) <> 0 then
      raise exception '0598 self-assert FAIL: the jobs off, the writer posted';
    end if;
    raise exception sqlstate 'BV598';
  exception when sqlstate 'BV598' then null;
  end;

  -- ── 7. THE PROBE (rolled back): the jobs and the squares lit, purses dark; harbours of open squares are tried, the probe's own first,
  --       at the first second of today's game day, until one has posted (no dice is asked to fall one way). Every job posted is judged. ──
  begin
    update public.world_config set value = 'false'::jsonb where key = 'city_treasury_enabled';
    update public.world_config set value = 'true'::jsonb where key in ('hold_requests_enabled', 'map_squares_on');
    v_now := public.clock_start('game_day', world.game_day()) + interval '1 second';
    v_ids := array(select t.id from public.trade_contracts t);
    delete from public.trade_contracts t where t.size = 'hold' and t.status = 'open';   -- this file's own probe room, rolled back
    for x in select p.id from public.ports p where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id))
              order by (p.id = v_port) desc, p.code limit 12 loop
      v_tried := v_tried + 1;
      v_posted := v_posted + public.hold_request_post(x.id, v_now) + public.hold_request_post(x.id, v_now);
      exit when v_posted >= 2;
    end loop;
    if v_posted < 1 then
      raise exception '0598 self-assert FAIL: lit, none of % harbours of the open squares posted a hold job', v_tried;
    end if;
    for c in select * from public.trade_contracts t where t.size = 'hold' and t.status = 'open' and t.id <> all (v_ids) loop
      v_nm := (select r.nm from voyage.reach_from(c.port_id) r where r.port_id = c.source_port_id);
      v_left := extract(epoch from public.clock_start('game_day', c.expires_day) - v_now);
      if c.source_port_id is null or v_nm is null
         or not exists (select 1 from public.port_specialties s where s.port_id = c.source_port_id and s.good_id = c.good_id)
         or v_nm / public.wc_num('hold_request_speed_kn') * 3600 / public.wc_num('time_compression') > public.wc_num('hold_request_source_max_s') + 0.5
         or (public.square_shut(public.harbour_square(c.source_port_id)) and public.harbour_square(c.source_port_id) is distinct from public.harbour_square(c.port_id))
         or public.sea_refusal(1, (select sc.wave from public.ship_classes sc where sc.code = 'barca'), array[public.harbour_zone(c.source_port_id)]) is not null
         or v_left < public.wc_num('hold_request_left_min_s')
         or c.premium_pct < 0.12 or c.premium_pct > 0.20
         or floor(c.premium_ducats / c.premium_per_unit) > floor(public.daily_cap_base(null::uuid, c.port_id) * (select pg.stock_target from public.port_goods pg where pg.port_id = c.port_id and pg.good_id = c.good_id)) then
        raise exception '0598 self-assert FAIL: a hold job is not one a starting ship can do: % (% nm, % s left)', to_jsonb(c), v_nm, v_left;
      end if;
      select e into v_a from jsonb_array_elements(world.contracts(c.port_id) -> 'contracts') e where (e ->> 'id')::uuid = c.id;
      select q.total, q.units into v_q from world.quote(c.port_id, c.good_id, floor(c.premium_ducats / c.premium_per_unit), 'sell') q;
      if v_a is null or (v_a ->> 'total')::bigint is distinct from (v_q.total + ceil(c.premium_per_unit * v_q.units))::bigint then
        raise exception '0598 self-assert FAIL: the read''s total is not the sale''s quote plus the bonus: % (quote % for % units)', v_a, v_q.total, v_q.units;
      end if;
    end loop;
    v_note := v_note || format('; lit: %s hold job(s) at %s harbour(s) tried, each sold within %s s of sailing in an open square, %s s or more on its clock, its total the quote plus the bonus',
                               v_posted, v_tried, public.wc('hold_request_source_max_s'), public.wc('hold_request_left_min_s'));
    raise exception sqlstate 'BV598';
  exception when sqlstate 'BV598' then null;
  end;

  perform public.news_update('0598', 'Trade has Jobs: a city asks for a cargo and pays a bonus.', 'Trade has Jobs: a city asks for a cargo and pays a bonus.');

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0598 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0598 self-assert ok: A JOB A STARTING SHIP CAN DO. % hunks once each and reversing; grants and volatility unmoved; no other function moved; 4 knobs added, the bonus 0.12-0.20. %; % ms.',
    (select count(*) from hunks_0598), v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0598;
end $m$;
