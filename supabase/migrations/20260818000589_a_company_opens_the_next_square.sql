-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: one row, public.news_update('0589', ...): "A company can open the next map square for coins."
-- 0589 - A COMPANY OPENS THE NEXT SQUARE  (per company; one table, one knob, one door, two reads; the world's squares are not moved)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-21 (the day before launch, "do all the recommendations"; decision 2): after the second ship there is nothing to
--   buy, and a closed map square says nothing and takes no press. The approved fix is the remaster plan's slice R3
--   (docs/design/remaster-2026-12-11/PLAN.md lines 54 and 64): "Each closed square shows its price ...; opening it is a moment."
--   Trading level is hidden at launch, so a square costs coins only. docs/dev-log/2026-12-21-a-company-opens-the-next-square.md.
-- WHAT WAS THERE (0570, 0573, 0575): public.map_squares.open is the WORLD's (the owner's hand), judged by public.square_shut(id): the
--   same answer for every company. A square opened that way is opened for everybody.
-- DECIDED BY DEFAULT: OPENING IS PER COMPANY (the plan: "the map is the goal": a player's own goal). The world's squares stay as they
--   are; a company's own opened squares are added to them, for her alone.
-- THE RULE, ONE PLACE:
--   public.company_squares          NEW. One row a square a company opened (player, square, the price paid, when). Written by
--                                   cmd.open_square alone.
--   public.square_shut_for(player, id)   THE ONE TEST FOR A COMPANY: shut for the world (public.square_shut, 0570, unchanged) and not
--                                   opened by her. For a merchant, or nobody, it is the world's answer (they hold no rows).
--   public.square_touches_open(player, id)   a square touches her map when a square that shares a SIDE with it (not a corner; the
--                                   longitude wraps) is open to her.
--   world_config square_prices      THE KNOB (the owner's), a ladder in coins: [50000, 100000, 200000, 400000, 800000]. The Nth square a
--                                   company opens costs the Nth figure; past the end, the last figure. Decided by default: a new company
--                                   has 40,000 and a second fleet costs 25,000, so the first square is a few days' trading after it.
--   public.square_price_for(player) the next price for her, by the ladder.
--   COINS OPEN THE SEA TOO (the lead, 2026-12-21, from the plan's own words above: "a square costs coins only"). With the squares lit the
--     seas still ask a level (public.sea_gate after the squares: "Macaronesia and the Canary Current closed. Title 1 / 2", read on the
--     local world with map_squares_on alone lit), and levels are hidden at launch: as first built a new company paid 50,000 for the
--     Canaries' square and was refused at each of its three harbours. Now, FOR A LEG THAT ENDS IN A HARBOUR OF A SQUARE SHE OPENED FOR
--     COIN (a public.company_squares row), OR THAT STARTS IN ONE AND ENDS IN A HARBOUR WHOSE OWN SEA DOES NOT ASK ABOVE HER LEVEL, HER
--     LEVEL IS NOT ASKED. The hull (wave) is asked as before, and so is every shut square on the course. Nothing else moves: a sea is
--     not opened (another harbour of the same sea, in a square she did not pay for, asks her level as before), no zone, knob or switch
--     is touched, and a company with no row, a merchant and nobody are answered to the letter as before (asserted: THE ANSWERS UNMOVED).
--   public.square_paid(player, port)   the harbour lies in a square she opened for coin. The one reading of that.
--   public.leg_title(player, fleet, dest, course)   THE LEVEL SHE IS JUDGED WITH ON ONE LEG, for the door: her own (public.title_level), or
--                                   the top one (title_max: never short) when the rule above waives it. Where the leg starts: where the
--                                   fleet lies (public.sea_lies) whenever the course begins there (the door refuses any other course:
--                                   voyage.path_refusal); a later leg of a plan starts at the harbour whose roadstead its first point
--                                   joins (course_join_nm). THE SECOND REVIEW: it read public.harbour_nearest, which skips a harbour the
--                                   pirates hold, so the leg Flores to Lisbon, judged from Lisbon, was "shut" and no job could be set
--                                   there; and a client's first point is no longer read at the door at all.
--   public.sea_closed_hull(player, fleet, zones)   among the seas named, the seas shut to this fleet whatever her level: public.sea_closed's reading (0510) asked with the top
--                                   level, so only the hull's asks answer. Read by the boards, once a call, for a company that holds a row.
--   THE THREE PLACES THAT JUDGE A COMPANY'S LEG BY HER LEVEL, each cut by hunks: public.sea_gate (the door: 1 hunk, public.leg_title);
--     (and 1 more, THE SECOND REVIEW: a shut square ON THE WAY to a harbour open to her is named so, for a company that holds a square:
--     "A map square on the way to Las Palmas closed", where it read the name of the square she had just paid for);
--     voyage.reach_passage (the boards and the legs of a job: a harbour of a square she paid for is open by the hull alone, and so is a
--     leg with such a harbour at either end; a harbour she may not enter is still not entered); public.sea_routes (the route tags: a leg
--     the rule above waives is asked with the top level). No fourth place judges a company's leg (public.sea_passes and public.sea_beyond
--     are her way home, not changed; public.hq_open_refusal asks an HQ city's sea of her level, not changed: an HQ is not a leg).
--   public.company_seas_shut(player)   the seas no hull of hers could enter, once a square there is hers: asked of the one rule
--                                   (public.sea_refusal) with no level and the best wave she holds (public.fleet_wave) or is sold
--                                   (public.hull_shut, 0585: the tier 1 hulls at launch).
--   public.squares_use(player)      WHAT EACH SQUARE WOULD BE TO HER, WERE IT HERS, all 288 in one pass: 'ports' (it holds a harbour in a sea
--                                   her hulls can enter), 'step' (it holds no harbour, is not all land (named 'Land' by 0570: no water in
--                                   it) and shares a side with a square still shut to her that is 'ports'), else 'none' (every harbour in
--                                   a sea no hull of hers could enter; an all-land square; a dead end). Decided by default: one step only,
--                                   no longer chain is walked (cheap, and a chain is bought one square at a time anyway).
--   public.square_open_refusal(player, id)   THE ONE JUDGEMENT of an opening, null when she may: E_NOT_IN_USE (the squares dark),
--                                   E_NO_HOUSE, E_NO_SUCH_SQUARE, E_SQUARE_OPEN (open to her already), E_SQUARE_FAR (it does not touch her
--                                   map), E_SQUARE_NO_PORT (public.squares_use says 'none'; asked BEFORE the purse, so she does not save
--                                   up for a square she cannot use; THE SECOND REVIEW: or it holds ports and no ship of hers could sail
--                                   to one, public.square_reach = 0: the Red Sea's and Basra's squares were sold with no way in. Sold by
--                                   itself once a way exists), E_INSUFFICIENT_FUNDS (have / need). The door and the offer both ask it.
--   public.company_seas_closed(player)   the seas shut to her TODAY: a sea shut to every fleet of hers by the door's own answer a sea
--                                   (public.sea_closed, 0510: her level and that fleet's hull). Read by public.square_reach alone.
--   public.square_reach(player, id) how many of the square's harbours a ship of hers could sail to at once: a harbour in a sea her hulls
--                                   can enter, with a stored course from one of the three nearest harbours SHE MAY ENTER TODAY (in a
--                                   square open to her, in a sea not shut to her: public.company_seas_closed; by sailed miles, no farther
--                                   than a leg her navigation carries: public.passage_reach_nm) that touches no other shut square and no
--                                   sea her hulls cannot enter (public.sea_leg_asks). A harbour of a square she paid for is one she may
--                                   enter by her hull alone (coin opens the level). Told on the offer; 0 for a square of ports is the
--                                   judgement's refusal and takes the for-sale mark off (the Red Sea, Basra: "No sea route yet").
--   cmd.open_square(square)         THE DOOR (authenticated). Her company row first (two presses cannot buy one price twice), the
--                                   judgement, one event SQUARE_OPENED, the price paid to her home city's purse (public.pay_city, ledger
--                                   kind SQUARE: coin moved, none made or removed), one row. All or nothing. Answers her chart as it stands.
--   world.my_squares()              THE READ (authenticated): the chart as the caller's company sees it, in the shape world.snapshot serves
--                                   the world's ({size, squares: [{id, name, lat, lon, open}]}), with `price` (her next) and, on each shut
--                                   square that touches her map, is of use to her (public.squares_use) and, holding ports, has a way in
--                                   (public.square_reach), `for_sale`, `harbours` and `use` ('ports' or 'step'). Dark: null. No company: the world's squares.
--   world.square_offer(square)      THE READ BEFORE THE PRESS (authenticated): {on, square, name, open, price, harbours, reach, use, refusal}.
-- THE HUNKS (each once in its live body, each reversing): every place that judged a COMPANY by the world's test now asks hers.
--   public.square_refusal           THE ONE REFUSAL (the door public.sea_gate, a trade, a storage sale, an HQ, a change of country and the
--                                   route tags all ask it): square_shut_for(p_player, ...).
--   voyage.reach_passage            a harbour in a square she opened is reached (Trade, the boards, jobs).
--   public.sea_routes               hands the company to public.leg_squares.
--   public.leg_squares              SUPERSEDES 0573's public.leg_squares(uuid, uuid): the same name is created again WITH THE COMPANY
--                                   (uuid, uuid, uuid) and the two-argument one is DROPPED in this file (it had one caller,
--                                   public.sea_routes, cut here in the same transaction). Why: its short cut "a harbour of the leg is
--                                   shut, do not walk the course" must be taken for HER shut squares, and it was not told whose leg it
--                                   was. The body is 0573's with public.square_shut -> public.square_shut_for(p_player, ...). For a
--                                   company that opened nothing, a merchant or nobody the answer is 0573's (asserted: the route tags to
--                                   every harbour are read before and after). Nothing else moves with it.
--   public.company_bring_home, public.company_unstick (4)   a company is OUTSIDE by her own squares: a fleet in a square she opened is
--                                   not brought home.
--   public.company_rate_line        SQUARE is a one-time purchase (line `room`, beside HQ and SLOT), never running cost.
--   public.flow_is_profit           SQUARE is no profit of a city's (as HQ, 0512: capital; else her coin came back to shareholders as dividends).
--   public.client_rpc_entry_points  names the door and the two reads.
-- NOT CHANGED, STATED: public.square_shut and public.map_squares (the world's; the owner's hand still opens a square for everybody);
--   public.quiet_ports (0558: merchants whose home lies in a square shut to the WORLD rest; a harbour's prices move by the drift table
--   without them, so a company trades there); the week's news (0576: told of harbours in the world's open squares only);
--   world.snapshot().map_squares (the world's, read by a visitor with no company); any merchant (never asked); the founding
--   (public.nation_in_europe and the world's squares). No switch is moved: the door works only while map_squares_on is lit.
-- PROD BEFORE (read only): scripts/ops/harness/open-squares/prod-check-0589.sql, listed in the PR.
-- ROWS: one stats_flow_words row (SQUARE, moved), one knob row, one world_news row (this file's update). At rest none; one company_squares row, one event, one ledger row and (the
--   purses lit) one treasury flow a square opened.
-- budget: one table, no cron job, no index beside the primary key, no autovacuum or fillfactor setting; nothing on any tick. The door
--   and the offer are a press each; world.my_squares is read once when the game opens and after an opening (288 squares, a few ms).
-- retention: none, bounded by one row a square a company of people opens (at most 273 a company: the 288 squares less the 15 open at
--   the start; each costs coin): public.company_squares
-- LOCKS: CREATE TABLE x1; CREATE FUNCTION x15; DROP FUNCTION x1; CREATE OR REPLACE x9 by hunks; lock_timeout 5 s. TIME: a few seconds
--   (the answers are read twice). BUDGET: statement_timeout 90 s; fails above 60 s.
-- ROLLBACK (forward): QUICK: revoke execute on cmd.open_square from authenticated (nothing more is sold; what is opened stays). FULL: the
--   hunks reversed, public.leg_squares(uuid, uuid) re-created (0573's text), the fifteen functions, the table, the knob and the word dropped.
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the grants of the cut bodies unmoved; the new bodies for no
--   client but the three doors (authenticated alone); the writers law zero; no other knob moved, the squares' switch as it was.
--   THE ANSWERS UNMOVED, the squares lit, for a probe company that opened nothing (read before and after in a rolled-back block): the
--   route tags to every harbour, her passages, the HQ refusal at every harbour, the refusal of every square, the door to Tenerife and
--   Cadiz, the move home, the repair. THE PROBE (rolled back; two companies of people and a merchant at Lisbon): a far square, an open
--   one, no such square and an empty purse are refused and take nothing; the Canaries' square is opened for the first price, paid once;
--   THE SEAS AS THEY STAND (no level is put out for the probe): her door to Tenerife is open and her passage and her route tag there
--   are not refused, by a level she has not; the other company is refused; a harbour of the same sea in a square she did not pay for
--   still asks her level at the door, on the boards and on the tag. A square whose every harbour lies in a sea no hull sold to her
--   could enter, an all-land square and a dead end are refused E_SQUARE_NO_PORT before the purse is read, take nothing and are not
--   marked for sale; an empty square beside a square of ports is a step.
--   it is open to her and shut to the other company and to the world; her trade, HQ and passages there are no longer refused by it and
--   the other's still are; a merchant is never refused; her second square costs the second price; a fleet of hers lying there is not
--   outside; pressed again it is refused and takes nothing; dark, nothing is sold.
-- VERSION: 0589 (written against head 0588: 0586 #1026, 0587 quest 8, 0588 alerts; this file leans on 0122, 0570, 0573 and 0575).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.square_refusal(uuid,text[])', 'voyage.reach_passage(uuid,uuid,uuid,numeric)', 'public.sea_gate(uuid,uuid,uuid,jsonb)', 'public.flow_is_profit(text)',
                                    'public.sea_routes(uuid,integer,numeric,jsonb)', 'public.company_bring_home(uuid)',
                                    'public.company_unstick(uuid)', 'public.company_rate_line(text)', 'public.client_rpc_entry_points()'];
  c_gone   constant text := 'public.leg_squares(uuid,uuid)';
  c_new    constant text[] := array['public.square_shut_for(uuid,text)', 'public.square_touches_open(uuid,text)', 'public.square_price_for(uuid)',
                                    'public.square_paid(uuid,uuid)', 'public.leg_title(uuid,uuid,uuid,jsonb)', 'public.sea_closed_hull(uuid,uuid,text[])',
                                    'public.company_seas_shut(uuid)', 'public.company_seas_closed(uuid)', 'public.squares_use(uuid)', 'public.square_reach(uuid,text)', 'public.square_open_refusal(uuid,text)', 'public.leg_squares(uuid,uuid,uuid)',
                                    'world.my_squares()', 'world.square_offer(text)', 'cmd.open_square(text)'];
  c_doors  constant text[] := array['world.my_squares()', 'world.square_offer(text)', 'cmd.open_square(text)'];
  c_knob   constant text := 'square_prices';
  c_ladder constant jsonb := '[50000, 100000, 200000, 400000, 800000]'::jsonb;
  c_a      constant uuid := '00000000-0589-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0589-4000-8000-0000000000b1';
  v_t0         timestamptz := clock_timestamp();
  x            record;
  v_def        text;
  v_pre        text;
  v_old        text;
  v_new        text;
  v_n          int;
  v_fn_before  text;
  v_meta       text;
  v_cfg_before text;
  v_switch     jsonb;
  v_ans        text;
  v_acc        text;
  v_lived      boolean := false;
  v_a          uuid;
  v_fa         uuid;
  v_b          uuid;
  v_fb         uuid;
  v_npc        uuid;
  v_r          jsonb;
  v_msg        text;
  v_purse      bigint;
  v_sq         text;
  v_next       text;
  v_far        text;
  v_dead       text;   -- a square of ports beside her map that no course reaches, taken from the world as it stands
  v_reach0     text[];
  v_reach1     text[];
  v_reach_b    text;
  v_good uuid := (select g.id from public.goods g order by g.code limit 1);
  v_lis  uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_ten  uuid := (select p.id from public.ports p where p.code = 'TEN' and p.kind = 'HARBOUR');
  v_cad  uuid := (select p.id from public.ports p where p.code = 'CAD' and p.kind = 'HARBOUR');
  v_mac  uuid;   -- a harbour of the Canaries' SEA that lies in a square open at the start (not one she pays for)
begin
  perform set_config('statement_timeout', '90s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_new) u(q) where to_regprocedure(u.q) is not null) or to_regclass('public.company_squares') is not null
     or exists (select 1 from public.world_config c where c.key = c_knob)
     or exists (select 1 from public.stats_flow_words w where w.kind = 'SQUARE')
     or exists (select 1 from public.world_news w where w.key = 'update:0589') then
    raise exception '0589 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_hunked || array[c_gone, 'public.square_shut(text)', 'public.squares_on()', 'public.harbour_square(uuid)',
                                                    'public.course_squares(jsonb,uuid)', 'public.sea_course(uuid,uuid)', 'voyage.reach_from(uuid)',
                                                    'public.pay_city(uuid,uuid,text,bigint,uuid)', 'public.home_port_of(uuid)',
                                                    'public.emit_event(uuid,text,jsonb)', 'cmd.refuse(jsonb)', 'cmd.refusal(text,text,jsonb)',
                                                    'cmd.figures(numeric,numeric,text)', 'cmd.refused_envelope(text,text)', 'cmd.assume_identity(uuid)',
                                                    'public.current_player_id()', 'public.client_executable_writers()', 'public.wc(text)',
                                                    'public.sea_gate(uuid,uuid,uuid,jsonb)', 'public.port_square_refusal(uuid,uuid)',
                                                    'public.hq_open_refusal(uuid,uuid)', 'public.sea_closed(uuid,uuid)', 'public.seas_judged()', 'public.harbour_zone(uuid)', 'public.sea_lies(uuid)',
                                                    'public.harbour_nearest(double precision,double precision)', 'public.hull_shut(uuid,text)', 'public.fleet_wave(uuid)',
                                                    'public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)', 'public.sea_floor(uuid,jsonb)', 'public.seas_kept(uuid)',
                                                    'public.sea_more(uuid,text[])', 'public.sea_refusal(integer,numeric,text[],jsonb,integer)', 'public.title_level(uuid)', 'public.passage_reach_nm(uuid)',
                                                    'public.news_update(text,text,text)']) u(q) where to_regprocedure(u.q) is null)
     or to_regclass('public.map_squares') is null or v_lis is null or v_ten is null or v_cad is null or v_good is null then
    raise exception '0589 refuses: the squares (0570, 0573, 0575), the city purses (0122), the seas'' own answer (0510), the news (0347), a function it cuts, a good, or Lisbon, Tenerife or Cadiz is not in this world';
  end if;
  if (select count(*) from public.map_squares) <> 288 or public.harbour_square(v_lis) <> 'N30W015' or public.harbour_square(v_ten) <> 'N15W030'
     or not (select s.open from public.map_squares s where s.id = 'N30W015') or (select s.open from public.map_squares s where s.id = 'N15W030')
     or not (select s.open from public.map_squares s where s.id = 'N30W030') then
    raise exception '0589 refuses: the squares are not the 288 of 0570 with Lisbon''s open, the Canaries'' shut and the square north of it open';
  end if;

  -- ── 1. THE PRE-IMAGES: every other function, the knobs, and the answers of a company that opened nothing ──
  create temp table pre_0589 (fn text primary key, def text) on commit drop;
  insert into pre_0589 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || array[c_gone]) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;
  select c.value into v_switch from public.world_config c where c.key = 'map_squares_on';

  -- the answers, the squares LIT, read before and after in a rolled-back block: a probe company at Lisbon that opened nothing
  for v_n in 1 .. 2 loop
    v_acc := '';
    begin
      update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'fleet_jobs_enabled', 'quiet_seas_enabled', 'hq_cities_enabled', 'map_squares_on');
      v_a := public.new_house(c_a, 'Casa Quadrada 0589', 'PRT');
      select f.id into v_fa from public.fleets f where f.player_id = v_a;
      update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
      v_acc := md5(public.sea_routes(v_fa, public.title_level(v_a), public.fleet_wave(v_fa),
                     (select jsonb_agg(jsonb_build_array('LIS', p.code) order by p.code) from public.ports p where p.kind = 'HARBOUR')
                     || '[["LIS", "CAD", "TEN", "CAD"], ["CAD"], []]'::jsonb)::text) || ','
            || (select md5(coalesce(string_agg(r.code || ':' || coalesce(r.nm::text, '-') || ':' || coalesce(array_to_string(r.stops, '>'), '-'), ',' order by r.code), ''))
                  from voyage.reach_passage(v_a, v_fa, v_lis) r) || ','
            || (select md5(string_agg(p.code || ':' || coalesce(public.hq_open_refusal(v_a, p.id)::text, '-'), ',' order by p.code))
                  from public.ports p where p.kind = 'HARBOUR') || ','
            || (select md5(string_agg(s.id || ':' || coalesce(public.square_refusal(v_a, array[s.id])::text, '-'), ',' order by s.id)) from public.map_squares s) || ','
            || md5(coalesce(public.sea_gate(v_a, v_fa, v_ten, public.sea_course(v_lis, v_ten))::text, '-') || coalesce(public.sea_gate(v_a, v_fa, v_cad, public.sea_course(v_lis, v_cad))::text, '-')) || ','
            || md5(public.company_bring_home(v_a)::text) || ','
            || md5(public.company_unstick(v_a)::text);
      raise exception using errcode = 'ZX589', message = 'ANSWERS_ROLLBACK_0589';
    exception when sqlstate 'ZX589' then
      null;
    end;
    if v_n = 1 then
      v_ans := v_acc;
      if (length(v_ans) - length(replace(v_ans, ',', ''))) <> 6 then
        raise exception '0589 self-assert FAIL: the answers before were not read: %', v_ans;
      end if;

      -- ── 2. THE TABLE, THE KNOB, THE WORD ──
      -- retention: none, bounded by one row a square a company of people opens (at most 273 a company: 288 squares less the 15 open at the start; each costs coin)
      create table public.company_squares (
        player_id uuid not null references public.players (id) on delete cascade,
        square_id text not null references public.map_squares (id),
        price     bigint not null check (price > 0),
        opened_at timestamptz not null default now(),
        primary key (player_id, square_id)
      );
      alter table public.company_squares enable row level security;
      revoke all on table public.company_squares from public, anon, authenticated;
      comment on table public.company_squares is
        '0589 (owner 2026-12-21, plan R3): one row a map square a company opened for coin (the price paid, when). Added to the world''s open squares (public.map_squares.open) for her alone; public.square_shut_for is the one test. Written by cmd.open_square alone.';
      insert into public.world_config (key, value, description) values
        (c_knob, c_ladder,
         '0589: THE KNOB (the owner''s). The price ladder of a map square, in coins: the Nth square a company opens (cmd.open_square) costs the Nth figure; past the end, the last figure. public.square_price_for is the one reading. Default [50000, 100000, 200000, 400000, 800000]: a new company has 40,000 and a second fleet costs 25,000, so the first square is a few days'' trading after it. Every figure a whole number above 0.');
      insert into public.stats_flow_words (kind, side, word, ord) select 'SQUARE', 'moved', 'Map squares', coalesce(max(w.ord), 0) + 1 from public.stats_flow_words w;

      -- ── 3. THE RULE ──
      execute $f$
create function public.square_shut_for(p_player uuid, p_id text)
returns boolean
language sql
stable
as $body$
  -- 0589: THE ONE TEST FOR A COMPANY. A square is shut to her while it is shut for the world (public.square_shut, 0570: the squares lit and
  -- its row not open) and she has not opened it (public.company_squares). A merchant, or nobody, holds no row: the world's answer.
  -- Nothing else reads company_squares to judge. Plain SQL, inlined into its callers.
  select public.square_shut(p_id)
     and not exists (select 1 from public.company_squares c where c.player_id = p_player and c.square_id = p_id)
$body$
      $f$;
      execute $f$
create function public.square_touches_open(p_player uuid, p_id text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0589: DOES THIS SQUARE TOUCH HER MAP: a square that shares a SIDE with it (north, south, east or west; the longitude wraps; a corner
  -- is not a side) is open to her (public.square_shut_for).
  select exists (
    select 1
      from public.map_squares s
      join public.map_squares n
        on (n.lon_min = s.lon_min and n.lat_min in (s.lat_min - 15, s.lat_min + 15))
        or (n.lat_min = s.lat_min and n.lon_min in (case when s.lon_min = -180 then 165 else s.lon_min - 15 end,
                                                    case when s.lon_min = 165 then -180 else s.lon_min + 15 end))
     where s.id = p_id
       and not public.square_shut_for(p_player, n.id))
$body$
      $f$;
      execute $f$
create function public.square_price_for(p_player uuid)
returns bigint
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0589: THE NEXT SQUARE'S PRICE FOR A COMPANY, by the ladder (world_config square_prices): the figure after the ones she has paid; past
  -- the end, the last figure.
  select (k.ladder ->> least(k.n, jsonb_array_length(k.ladder) - 1))::bigint
    from (select public.wc('square_prices') as ladder,
                 (select count(*)::int from public.company_squares c where c.player_id = p_player) as n) k
$body$
      $f$;
      execute $f$
create function public.square_paid(p_player uuid, p_port uuid)
returns boolean
language sql
stable
as $body$
  -- 0589: THE HARBOUR LIES IN A SQUARE SHE OPENED FOR COIN (a public.company_squares row). The one reading of it: the door (public.leg_title),
  -- the boards (voyage.reach_passage) and the route tags (public.sea_routes) ask this. A merchant, or nobody, holds no row: false.
  -- Plain SQL, inlined into its callers (as public.square_shut_for): the boards ask it of every harbour.
  select exists (select 1 from public.company_squares c join public.ports t on t.id = p_port
                  where c.player_id = p_player and c.square_id = public.square_of(t.lat::float8, t.lon::float8))
$body$
      $f$;
      execute $f$
create function public.leg_title(p_player uuid, p_fleet uuid, p_dest uuid, p_course jsonb)
returns integer
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0589: THE LEVEL A COMPANY IS JUDGED WITH ON ONE LEG, for the door (public.sea_gate). Her own (public.title_level), but the top one
-- (world_config title_max: never short) when COIN HAS OPENED THE LEG: it ends in a harbour of a square she opened for coin
-- (public.square_paid), or it starts in one and ends in a harbour whose own sea does not ask above her level. WHERE IT STARTS IS THE
-- SERVER'S ANSWER, NEVER THE CLIENT'S WORD: where the fleet lies (public.sea_lies) whenever the course begins there (the door refuses any
-- course that does not: voyage.path_refusal, world_config course_join_nm); only a later leg of a plan, judged before she is there, starts
-- at the harbour whose ROADSTEAD its first point joins (public.sea_reaches, the same join distance; a harbour the pirates hold counts as
-- any other, which public.harbour_nearest would skip: Flores). A first point that joins no roadstead: where she lies. A company
-- with no square of her own, a merchant, nobody: public.title_level's answer, and nothing else is read. Nothing is compared with a sea
-- here but the destination's own ask; the hull, the squares and every other rule of the door are not touched. What the waiver can ever
-- give is a passage THROUGH a sea: a harbour of a sea that asks above her level, in a square she did not pay for, is never entered by it.
declare
  v_title int := public.title_level(p_player);
  v_top   int;
  v_from  uuid;
  v_lat   float8;
  v_lon   float8;
  v_join  float8;
begin
  if v_title is null or p_dest is null or not exists (select 1 from public.company_squares c where c.player_id = p_player) then
    return v_title;
  end if;
  v_top := greatest(public.wc_int('title_max'), v_title);
  if public.square_paid(p_player, p_dest) then
    return v_top;
  end if;
  if coalesce((select z.title_min from public.sea_zones z where z.code = public.harbour_zone(p_dest)) > v_title, true) then
    return v_title;
  end if;
  v_from := public.sea_lies(p_fleet);
  if p_course is not null and jsonb_typeof(p_course) = 'array' and jsonb_array_length(p_course) > 0
     and jsonb_typeof(p_course -> 0) = 'array' and jsonb_array_length(p_course -> 0) = 2
     and jsonb_typeof(p_course -> 0 -> 0) = 'number' and jsonb_typeof(p_course -> 0 -> 1) = 'number' then
    v_lat := (p_course -> 0 ->> 0)::float8;
    v_lon := (p_course -> 0 ->> 1)::float8;
    v_join := public.wc_num('course_join_nm')::float8;
    -- the course begins where she lies: she starts there (the door's own case). Else it is a later leg of a plan: the roadstead it joins.
    if not coalesce((select voyage.gc_distance_nm(v_lat, v_lon, sr.roadstead_lat::float8, sr.roadstead_lon::float8) <= v_join
                       from public.sea_reaches sr where sr.port_id = v_from), false) then
      v_from := coalesce((select h.id
                            from public.sea_reaches sr join public.ports h on h.id = sr.port_id and h.kind = 'HARBOUR'
                           where voyage.gc_distance_nm(v_lat, v_lon, sr.roadstead_lat::float8, sr.roadstead_lon::float8) <= v_join
                           order by voyage.gc_distance_nm(v_lat, v_lon, sr.roadstead_lat::float8, sr.roadstead_lon::float8), h.code
                           limit 1), v_from);
    end if;
  end if;
  if v_from is not null and public.square_paid(p_player, v_from) then
    return v_top;
  end if;
  return v_title;
end
$body$
      $f$;
      execute $f$
create function public.sea_closed_hull(p_player uuid, p_fleet uuid, p_zones text[])
returns text[]
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0589: THE SEAS SHUT TO THIS FLEET WHATEVER HER LEVEL, among p_zones (the caller names the few it needs: each sea is three questions of the
  -- rule): public.sea_closed's reading (0510) asked with the top level (world_config title_max), so only what the sea asks of the hull
  -- answers. Every sea asked alone of public.sea_judge with her two floors, less the ones she keeps.
  -- Nothing is compared here. Read by voyage.reach_passage, once a call, for a company that holds a square of her own.
  select coalesce(array_agg(z.code order by z.ord), '{}'::text[])
    from (select greatest(public.wc_int('title_max'), public.title_level(p_player)) as title, public.fleet_wave(p_fleet) as wave, public.seas_kept(p_fleet) as kept offset 0) h
   cross join (select * from public.sea_floor(p_fleet, null) offset 0) fl
    join public.sea_zones z on z.code <> all (h.kept) and z.code = any (coalesce(p_zones, '{}'::text[]))
   where public.sea_judge(h.title, h.wave, array[z.code], fl.title_min, fl.wave_min, fl.home_title, fl.home_wave) is not null
      or (z.ice_min + z.current_min + z.light_min > 0 and public.sea_more(p_fleet, array[z.code]) is not null)
$body$
      $f$;
      execute $f$
create function public.company_seas_shut(p_player uuid)
returns text[]
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0589: THE SEAS NO HULL OF HERS COULD ENTER, once a square there is hers (coin opens the level, not the hull): every sea asked alone of the
  -- one rule (public.sea_refusal) with no level and the best wave she holds (public.fleet_wave of her fleets) or is sold (the classes
  -- public.hull_shut does not shut to her, 0585). Nothing is compared here. None for a merchant or nobody.
  select coalesce(array_agg(z.code order by z.ord), '{}'::text[])
    from (select greatest((select max(public.fleet_wave(f.id)) from public.fleets f where f.player_id = p_player),
                          (select max(c.wave) from public.ship_classes c where public.hull_shut(p_player, c.code) is null))::numeric as wave
           where exists (select 1 from public.players p where p.id = p_player and not p.is_npc)
          offset 0) b
    join public.sea_zones z on public.sea_refusal(null, b.wave, array[z.code]) is not null
$body$
      $f$;
      execute $f$
create function public.company_seas_closed(p_player uuid)
returns text[]
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0589: THE SEAS SHUT TO A COMPANY TODAY, in requirement order: a sea shut to EVERY fleet of hers by the door's own answer a sea
  -- (public.sea_closed, 0510: her level, that fleet's hull, what she keeps and her two floors); with no fleet, by her level alone. Nothing
  -- is compared here. None for a merchant or nobody, and none while the seas are not judged (public.seas_judged).
  with f as materialized (
    select public.sea_closed(p_player, x.id) as shut
      from (select fl.id from public.fleets fl where fl.player_id = p_player
            union all
            select null::uuid where not exists (select 1 from public.fleets fl where fl.player_id = p_player)) x
     where public.seas_judged()
       and exists (select 1 from public.players p where p.id = p_player and not p.is_npc))
  select coalesce((select array_agg(z.code order by z.ord)
                     from public.sea_zones z
                    where exists (select 1 from f)
                      and not exists (select 1 from f where not (z.code = any (f.shut)))), '{}'::text[])
$body$
      $f$;
      execute $f$
create function public.squares_use(p_player uuid)
returns table (id text, harbours integer, use text)
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0589: WHAT EACH SQUARE WOULD BE TO HER, WERE IT HERS, all of them in one pass. 'ports': it holds a harbour in a sea her hulls can enter
  -- (public.harbour_zone against public.company_seas_shut). 'step': it holds no harbour, it is not all land (0570 named a square with no
  -- water 'Land') and it shares a side with a square still shut to her that is 'ports' (one step: no longer chain is walked). 'none':
  -- anything else. public.square_open_refusal refuses 'none' and world.my_squares marks for sale only the other two. Writes nothing.
  with k as materialized (select public.company_seas_shut(p_player) as shut),
  h as materialized (
    select public.harbour_square(t.id) as sq, count(*)::int as n,
           (count(*) filter (where not coalesce(public.harbour_zone(t.id) = any (k.shut), false)))::int as ok
      from public.ports t cross join k
     where t.kind = 'HARBOUR'
     group by 1),
  q as materialized (
    select s.id, s.name, s.lat_min, s.lon_min, coalesce(h.n, 0) as n, coalesce(h.ok, 0) as ok, public.square_shut_for(p_player, s.id) as shut
      from public.map_squares s left join h on h.sq = s.id)
  select q.id, q.n,
         case when q.ok > 0 then 'ports'
              when q.n = 0 and q.name <> 'Land'
                   and exists (select 1 from q nb
                                where nb.shut and nb.ok > 0
                                  and ((nb.lon_min = q.lon_min and nb.lat_min in (q.lat_min - 15, q.lat_min + 15))
                                    or (nb.lat_min = q.lat_min and nb.lon_min in (case when q.lon_min = -180 then 165 else q.lon_min - 15 end,
                                                                                  case when q.lon_min = 165 then -180 else q.lon_min + 15 end))))
              then 'step'
              else 'none' end
    from q
$body$
      $f$;
      execute $f$
create function public.square_reach(p_player uuid, p_id text)
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0589: HOW MANY OF A SQUARE'S HARBOURS A SHIP OF HERS COULD SAIL TO AT ONCE, were it opened: a harbour of the square in a sea her hulls
  -- can enter (public.company_seas_shut), with a stored course (public.sea_course) from one of the three nearest harbours she may enter
  -- today (in a square open to her and a sea not shut to her: public.company_seas_closed; by sailed miles, voyage.reach_from, no farther
  -- than a leg her navigation carries: public.passage_reach_nm) that touches no other square shut to her (public.course_squares, as the
  -- door walks a course) and no sea her hulls cannot enter (public.sea_leg_asks: the seas of a leg, as the boards read them). Told on the
  -- offer; it refuses nothing.
  select count(*)::int
    from (select public.company_seas_shut(p_player) as shut, public.company_seas_closed(p_player) as closed, public.passage_reach_nm(p_player) as nav offset 0) k
   cross join public.ports t
   where t.kind = 'HARBOUR'
     and public.harbour_square(t.id) = p_id
     and not coalesce(public.harbour_zone(t.id) = any (k.shut), false)
     and exists (
       select 1
         from (select o.id
                 from voyage.reach_from(t.id) r
                 join public.ports o on o.id = r.port_id and o.kind = 'HARBOUR'
                where o.id <> t.id
                  and not public.square_shut_for(p_player, public.harbour_square(o.id))
                  and not coalesce(public.harbour_zone(o.id) = any (case when public.square_paid(p_player, o.id) then k.shut else k.closed end), false)   -- a harbour of a square she paid for: her hull alone (coin opens the level)
                  and (k.nav is null or r.nm <= k.nav)
                order by r.nm, o.code
                limit 3) n
        where public.sea_course(n.id, t.id) is not null
          and not exists (select 1 from public.sea_leg_asks a where a.from_port = n.id and a.to_port = t.id and a.zones && k.shut)
          and not exists (select 1
                            from unnest(public.course_squares(public.sea_course(n.id, t.id), t.id)) q(s)
                           where q.s <> p_id and public.square_shut_for(p_player, q.s)))
$body$
      $f$;
      execute $f$
create function public.square_open_refusal(p_player uuid, p_id text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0589: THE ONE JUDGEMENT OF AN OPENING. Null: this company may open this square now. Else the refusal (cmd.refusal), in this order:
-- the squares are dark (E_NOT_IN_USE); no company of people (E_NO_HOUSE); no such square (E_NO_SUCH_SQUARE); open to her already
-- (E_SQUARE_OPEN); it does not touch her map (E_SQUARE_FAR); it would be of no use to her (E_SQUARE_NO_PORT, public.squares_use 'none':
-- every harbour in a sea no hull sold to her could enter, an all-land square, or a dead end; asked before the purse); her purse is
-- under the price (E_INSUFFICIENT_FUNDS, have / need).
-- cmd.open_square refuses by it and world.square_offer tells it. Writes nothing.
declare
  s       public.map_squares%rowtype;
  v_npc   boolean;
  v_have  bigint;
  v_price bigint;
  v_use   text;
  v_ports int;
begin
  if not public.squares_on() then
    return cmd.refusal('E_NOT_IN_USE', 'The map is not in squares yet.');
  end if;
  select p.is_npc, p.ducats into v_npc, v_have from public.players p where p.id = p_player and p.retired_at is null;
  if v_npc is null or v_npc then
    return cmd.refusal('E_NO_HOUSE', 'Found a company first.');
  end if;
  select q.* into s from public.map_squares q where q.id = upper(btrim(coalesce(p_id, '')));
  if s.id is null then
    return cmd.refusal('E_NO_SUCH_SQUARE', 'There is no such square.');
  end if;
  if not public.square_shut_for(p_player, s.id) then
    return cmd.refusal('E_SQUARE_OPEN', format('%s is already open.', s.name));
  end if;
  if not public.square_touches_open(p_player, s.id) then
    return cmd.refusal('E_SQUARE_FAR', format('%s does not touch your map. Open a square next to it first.', s.name));
  end if;
  select u.use, u.harbours into v_use, v_ports from public.squares_use(p_player) u where u.id = s.id;
  if v_use is distinct from 'ports' and v_use is distinct from 'step' then
    return cmd.refusal('E_SQUARE_NO_PORT', case when v_ports > 0 then format('No ship sold to you can enter a port in %s yet.', s.name)
                                                else format('%s has no ports and leads to none yet.', s.name) end);
  end if;
  -- A SQUARE OF PORTS WITH NO WAY IN IS NOT SOLD (the review, 2026-12-21: the Red Sea's and Basra's squares were sold and no ship could sail
  -- to a port in them). public.square_reach: no fleet of hers could sail to any of its ports at once, were it hers. Before the purse. It is
  -- sold by itself the day a way exists (a square between is opened, a harbour nearer is hers): nothing is stored.
  if v_use = 'ports' and public.square_reach(p_player, s.id) = 0 then
    return cmd.refusal('E_SQUARE_NO_PORT', format('No ship of yours can sail to a port in %s yet. Open the squares on the way first.', s.name));
  end if;
  v_price := public.square_price_for(p_player);
  if v_price is null or v_price <= 0 then
    raise exception 'square_open_refusal: square_prices holds no positive figure for her next square';
  end if;
  if v_have < v_price then
    return cmd.refusal('E_INSUFFICIENT_FUNDS', format('%s costs %s coins and you have %s.', s.name, v_price, v_have), cmd.figures(v_have, v_price, 'ducats'));
  end if;
  return null;
end
$body$
      $f$;
      execute format('drop function %s', c_gone::regprocedure);
      execute $f$
create function public.leg_squares(p_from uuid, p_to uuid, p_player uuid)
returns text[]
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0573: THE SQUARES THAT JUDGE A LEG BETWEEN TWO HARBOURS, in passage order, each once. When a harbour of the leg lies in a square shut
  -- to this company (0589: public.square_shut_for; it was the world's test), the two harbours' squares: that settles it and the course is
  -- not walked (a long course costs a board). Else the harbour she leaves, the stored course (public.sea_course, walked as
  -- public.course_squares walks a course) and the harbour she makes for; no stored course: the two harbours.
  select coalesce(array_agg(y.s order by y.o), '{}'::text[])
    from (select x.s, min(x.o) as o
            from (select public.harbour_square(p_from) as a, public.harbour_square(p_to) as b) h
           cross join lateral unnest(array[h.a] || case when public.square_shut_for(p_player, h.a) or public.square_shut_for(p_player, h.b) then array[h.b]
                                                        else public.course_squares(public.sea_course(p_from, p_to), p_to) end) with ordinality x(s, o)
           where x.s is not null
           group by x.s) y
$body$
      $f$;

      -- ── 4. THE READS AND THE DOOR ──
      execute $f$
create function world.my_squares()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0589: THE CHART IN SQUARES AS THE CALLER'S COMPANY SEES IT, in the shape world.snapshot serves the world's (public.map_squares_served):
  -- {size, squares: [{id, name, lat, lon, open}]}, north to south, west to east, `open` by public.square_shut_for. For a company of people
  -- also `price` (her next square's, public.square_price_for) and, on each shut square that touches her map (public.square_touches_open)
  -- and is of use to her (public.squares_use, read once), `for_sale` true, `harbours` (how many lie in it) and `use` ('ports' or 'step'). No company: the world's squares, no price. Dark: null. The client keeps no rule.
  select case when public.squares_on() then
           jsonb_build_object(
             'size', 15,
             'company', me.id is not null,
             'price', case when me.id is not null then public.square_price_for(me.id) end,
             'squares',
             (select coalesce(jsonb_agg(
                       jsonb_build_object('id', q.id, 'name', q.name, 'lat', q.lat_min, 'lon', q.lon_min, 'open', q.open)
                       || case when me.id is not null and not q.open and u.use in ('ports', 'step') and public.square_touches_open(me.id, q.id)
                               then case when u.use = 'step' or public.square_reach(me.id, q.id) > 0   -- a square of ports with no way in is not for sale (public.square_open_refusal says the same)
                                         then jsonb_build_object('for_sale', true, 'harbours', u.harbours, 'use', u.use)
                                         else '{}'::jsonb end
                               else '{}'::jsonb end
                       order by q.lat_min desc, q.lon_min), '[]'::jsonb)
                from (select s.id, s.name, s.lat_min, s.lon_min, not public.square_shut_for(me.id, s.id) as open from public.map_squares s) q
                left join (select x.id, x.harbours, x.use from public.squares_use(me.id) x where me.id is not null offset 0) u on u.id = q.id))
         end
    from (select (select p.id from public.players p where p.id = public.current_player_id() and not p.is_npc and p.retired_at is null) as id offset 0) me
$body$
      $f$;
      execute $f$
create function world.square_offer(p_square text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0589: WHAT OPENING ONE SQUARE ASKS AND BRINGS, for the caller's company, before the press: {on, square, name, open (to her), price (her
-- next), harbours (in it), reach (public.square_reach: how many of them a ship of hers could sail to at once), use (public.squares_use: 'ports',
-- 'step' or 'none'; null with no company), refusal (the door's own
-- judgement, public.square_open_refusal; null when the press would open it)}. Dark: {on: false}. No such square: {on: true, square: null}.
declare
  v_id uuid := (select p.id from public.players p where p.id = public.current_player_id() and not p.is_npc and p.retired_at is null);
  s    public.map_squares%rowtype;
begin
  if not public.squares_on() then
    return jsonb_build_object('on', false);
  end if;
  select q.* into s from public.map_squares q where q.id = upper(btrim(coalesce(p_square, '')));
  if s.id is null then
    return jsonb_build_object('on', true, 'square', null);
  end if;
  return jsonb_build_object(
    'on', true, 'square', s.id, 'name', s.name,
    'open', not public.square_shut_for(v_id, s.id),
    'price', case when v_id is not null then public.square_price_for(v_id) end,
    'harbours', (select count(*) from public.ports p where p.kind = 'HARBOUR' and public.harbour_square(p.id) = s.id),
    'reach', public.square_reach(v_id, s.id),
    'use', (select u.use from public.squares_use(v_id) u where u.id = s.id and v_id is not null),
    'refusal', public.square_open_refusal(v_id, s.id));
end
$body$
      $f$;
      execute $f$
create function cmd.open_square(p_square text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0589: THE CALLER'S COMPANY OPENS ONE MAP SQUARE FOR COIN (no player id). Her company row first, so two presses cannot buy one price
-- twice. public.square_open_refusal judges; then one event SQUARE_OPENED, the price paid to her home city's purse (public.pay_city, kind
-- SQUARE; a company with no home pays and no purse takes it, as pay_city says), one row of public.company_squares. All or nothing.
-- Answers {ok, square, name, price, purse, squares: world.my_squares() as it now stands}.
declare
  v_player uuid := public.current_player_id();
  v_id     text := upper(btrim(coalesce(p_square, '')));
  v_bad    jsonb;
  v_price  bigint;
  v_name   text;
  v_step   int;
  v_ev     uuid;
  v_after  bigint;
  v_det    text;
begin
  if v_player is null then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_HOUSE', 'error_message', 'Found a company first.', 'fixes', '[]'::jsonb);
  end if;
  begin
    perform 1 from public.players p where p.id = v_player for update;
    v_bad := public.square_open_refusal(v_player, v_id);
    if v_bad is not null then
      perform cmd.refuse(v_bad);
    end if;
    v_price := public.square_price_for(v_player);
    select s.name into v_name from public.map_squares s where s.id = v_id;
    v_step := (select count(*)::int + 1 from public.company_squares c where c.player_id = v_player);
    v_ev := public.emit_event(v_player, 'SQUARE_OPENED', jsonb_build_object('square', v_id, 'name', v_name, 'price', v_price, 'step', v_step));
    v_after := public.pay_city(v_player, public.home_port_of(v_player), 'SQUARE', v_price, v_ev);
    insert into public.company_squares (player_id, square_id, price) values (v_player, v_id, v_price);
    return jsonb_build_object('ok', true, 'square', v_id, 'name', v_name, 'price', v_price, 'step', v_step, 'purse', v_after, 'squares', world.my_squares());
  exception when others then
    if sqlerrm !~ '^E_[A-Z0-9_]+:' then raise; end if;
    get stacked diagnostics v_det = pg_exception_detail;
    return cmd.refused_envelope(sqlerrm, v_det);
  end;
end
$body$
      $f$;
      for x in select u.q from unnest(c_new) u(q) loop
        execute format('revoke all on function %s from public, anon, authenticated, service_role', x.q::regprocedure);
      end loop;
      for x in select u.q from unnest(c_doors) u(q) loop
        execute format('grant execute on function %s to authenticated', x.q::regprocedure);
      end loop;
      comment on function public.square_shut_for(uuid, text) is
        '0589: THE ONE TEST FOR A COMPANY: a square is shut to her while it is shut for the world (public.square_shut) and she has not opened it (public.company_squares). Server only.';
      comment on function cmd.open_square(text) is
        '0589: the caller''s company opens one map square for coin (the ladder world_config square_prices; paid to her home city''s purse, kind SQUARE). public.square_open_refusal judges. Authenticated.';
      comment on function world.my_squares() is
        '0589: the chart in squares as the caller''s company sees it ({size, company, price, squares: [{id, name, lat, lon, open, for_sale?, harbours?, use?}]}); dark null. Authenticated.';
      comment on function world.square_offer(text) is
        '0589: what opening one square asks and brings for the caller''s company ({on, square, name, open, price, harbours, reach, use, refusal}). A reading. Authenticated.';

      -- ── 5. THE HUNKS ──
      create temp table hunks_0589 (fn text, ord int, old text, new text) on commit drop;
      insert into hunks_0589 values
      ('public.square_refusal(uuid,text[])', 1,
$h$   where public.square_shut(s.id)
$h$,
$h$   where public.square_shut_for(p_player, s.id)   -- 0589: shut to THIS company (a square she opened is open to her)
$h$),
      ('voyage.reach_passage(uuid,uuid,uuid,numeric)', 1,
$h$(a.id = p_from or not public.square_shut(public.square_of(p.lat::float8, p.lon::float8)))$h$,
$h$(a.id = p_from or not public.square_shut_for(p_player, public.square_of(p.lat::float8, p.lon::float8)))   /* 0589: shut to her */$h$),
      ('public.sea_gate(uuid,uuid,uuid,jsonb)', 1,
$h$  v_shut := (select public.sea_judge(public.title_level(p_player), public.fleet_wave(p_fleet), v_zones,$h$,
$h$  v_shut := (select public.sea_judge(public.leg_title(p_player, p_fleet, p_dest, p_course) /* 0589: coin opens the level of a leg into a square she opened */, public.fleet_wave(p_fleet), v_zones,$h$),
      ('public.sea_gate(uuid,uuid,uuid,jsonb)', 2,
$h$    if v_shut is not null then
      return v_shut;
    end if;
  end if;
$h$,
$h$    if v_shut is not null then
      -- 0589: A SQUARE ON THE WAY, SAID PLAINLY, for a company that holds a square of her own: the harbour she makes for lies in a square open
      -- to her and another square ON THE COURSE is shut (Lisbon to Las Palmas crosses the empty square east of the Canaries'; both bear one
      -- name, and "<that name> closed" read as the square she had just paid for). The same refusal, the same figures; its name says where.
      if p_dest is not null and v_shut #>> '{figures,square}' is distinct from public.harbour_square(p_dest)
         and not public.square_shut_for(p_player, public.harbour_square(p_dest))
         and exists (select 1 from public.company_squares c where c.player_id = p_player) then
        v_hz := format('A map square on the way to %s', (select t.name from public.ports t where t.id = p_dest));
        return v_shut || jsonb_build_object('sentence', v_hz || ' is closed for now. Open it on the map, or sail by a port between.',
                                            'figures', (v_shut -> 'figures') || jsonb_build_object('zone_name', v_hz, 'on_way', true));
      end if;
      return v_shut;
    end if;
  end if;
$h$),
      ('public.flow_is_profit(text)', 1,
$h$'SHARE', 'HQ', 'COMPANY_CLOSED')$h$,
$h$'SHARE', 'HQ', 'SQUARE', 'COMPANY_CLOSED')$h$),
      ('voyage.reach_passage(uuid,uuid,uuid,numeric)', 2,
$h$  v_closed text[];   -- 0510: lit, the seas shut to her (public.sea_closed)
$h$,
$h$  v_closed text[];   -- 0510: lit, the seas shut to her (public.sea_closed)
  v_hull   text[];    -- 0589: the seas shut to her hull whatever her level (public.sea_closed_hull); null for a company with no square of her own
  v_paid   boolean[]; -- 0589: the harbours that lie in a square she opened for coin (public.square_paid); null likewise
$h$),
      ('voyage.reach_passage(uuid,uuid,uuid,numeric)', 3,
$h$    v_closed := public.sea_closed(p_player, p_fleet);   -- 0510: the door's own answer a sea; a pair is shut when one of its seas is
$h$,
$h$    v_closed := public.sea_closed(p_player, p_fleet);   -- 0510: the door's own answer a sea; a pair is shut when one of its seas is
    -- 0589: COIN OPENS THE LEVEL. A harbour of a square she opened for coin, and a leg with such a harbour at either end, are judged by the hull alone
    -- (public.sea_closed_hull in place of public.sea_closed below); a harbour she may not enter is still not entered. No square of her own: nothing read.
    if exists (select 1 from public.company_squares c where c.player_id = p_player) then
      select array_agg(public.square_paid(p_player, a.id) order by a.i) into v_paid from unnest(v_ids) with ordinality a(id, i);
      v_hull := public.sea_closed_hull(p_player, p_fleet, v_closed);   -- only the seas shut to her today are asked again
    end if;
$h$),
      ('voyage.reach_passage(uuid,uuid,uuid,numeric)', 4,
$h$      select array_agg(a.id = p_from or coalesce(not s.zones && v_closed, true) order by a.i)$h$,
$h$      select array_agg(a.id = p_from or coalesce(not s.zones && (case when v_paid[a.i] then v_hull else v_closed end), true) order by a.i)$h$),
      ('voyage.reach_passage(uuid,uuid,uuid,numeric)', 5,
$h$    select array_agg(coalesce(not s.zones && v_closed, true) or x.to_port is not null order by a.i, b.j)$h$,
$h$    select array_agg(coalesce(not s.zones && (case when v_paid[a.i] or v_paid[b.j] then v_hull else v_closed end), true) or x.to_port is not null order by a.i, b.j)$h$),
      ('voyage.reach_passage(uuid,uuid,uuid,numeric)', 6,
$h$    select array_agg(a.id = p_from or coalesce(not s.zones && v_closed, true) or v_beyond order by a.i)$h$,
$h$    select array_agg(a.id = p_from or coalesce(not s.zones && (case when v_paid[a.i] then v_hull else v_closed end), true) or v_beyond order by a.i)$h$),
      ('public.sea_routes(uuid,integer,numeric,jsonb)', 2,
$h$    select p.code, p.id, z.code as zone, z.title_min, z.wave_min
$h$,
$h$    select p.code, p.id, z.code as zone, z.title_min, z.wave_min,
           public.square_paid((select f.player_id from public.fleets f where f.id = p_fleet), p.id) as paid   -- 0589: in a square she opened for coin
$h$),
      ('public.sea_routes(uuid,integer,numeric,jsonb)', 3,
$h$           exists (select 1 from pass x where x.from_port = ha.id and x.to_port = hb.id) as pass,   -- 0513: on her way home
$h$,
$h$           exists (select 1 from pass x where x.from_port = ha.id and x.to_port = hb.id) as pass,   -- 0513: on her way home
           (hb.paid or (ha.paid and coalesce(hb.title_min <= p_title, false))) as paid,   -- 0589: coin opens the level of this leg (as public.leg_title says at the door)
$h$),
      ('public.sea_routes(uuid,integer,numeric,jsonb)', 4,
$h$    select l.i, z.zone, l.pass from leg l cross join lateral unnest(l.zones) z(zone) where z.zone is not null),$h$,
$h$    select l.i, z.zone, l.pass, l.paid from leg l cross join lateral unnest(l.zones) z(zone) where z.zone is not null),$h$),
      ('public.sea_routes(uuid,integer,numeric,jsonb)', 5,
$h$    select q.i, q.needs_title, q.needs_wave, zs.zones, zs.asked   -- 0513$h$,
$h$    select q.i, q.needs_title, q.needs_wave, zs.zones, zs.asked, zs.asked_paid   -- 0513$h$),
      ('public.sea_routes(uuid,integer,numeric,jsonb)', 6,
$h$array_agg(distinct o.zone) filter (where not o.pass) as asked from zone_of o group by o.i) zs on zs.i = q.i),$h$,
$h$array_agg(distinct o.zone) filter (where not o.pass and not o.paid) as asked, array_agg(distinct o.zone) filter (where not o.pass and o.paid) as asked_paid from zone_of o group by o.i) zs on zs.i = q.i),$h$),
      ('public.sea_routes(uuid,integer,numeric,jsonb)', 7,
$h$                              case when z.ice_min + z.current_min + z.light_min > 0 then public.sea_more(p_fleet, array[z.code]) end) end as refusal   -- 0525
$h$,
$h$                              case when z.ice_min + z.current_min + z.light_min > 0 then public.sea_more(p_fleet, array[z.code]) end) end as refusal   -- 0525
           -- 0589: the same sea asked for a leg coin has opened: with the top level, so the hull alone answers; only a sea such a leg touches is asked
           , case when z.code <> all (fl.kept) and exists (select 1 from zone_of o where o.zone = z.code and o.paid)
                  then coalesce(public.sea_judge(greatest(public.wc_int('title_max'), p_title), p_wave, array[z.code], fl.title_min, fl.wave_min, fl.home_title, fl.home_wave),
                                case when z.ice_min + z.current_min + z.light_min > 0 then public.sea_more(p_fleet, array[z.code]) end) end as refusal_paid
$h$),
      ('public.sea_routes(uuid,integer,numeric,jsonb)', 8,
$h$                then (select s.refusal from seen s where s.zone = any (r.asked) and s.refusal is not null order by s.lot, s.ord limit 1)$h$,
$h$                then (select x.refusal from (select s.lot, s.ord, s.refusal from seen s where s.zone = any (r.asked)
                                             union all
                                             select s.lot, s.ord, s.refusal_paid from seen s where s.zone = any (r.asked_paid)) x   /* 0589 */
                       where x.refusal is not null order by x.lot, x.ord limit 1)$h$),
      ('public.sea_routes(uuid,integer,numeric,jsonb)', 1,
$h$    select d.a, d.b, public.leg_squares(d.a, d.b) as squares
$h$,
$h$    select d.a, d.b, public.leg_squares(d.a, d.b, (select f.player_id from public.fleets f where f.id = p_fleet)) as squares   -- 0589: by her squares
$h$),
      ('public.company_bring_home(uuid)', 1,
$h$     or public.square_shut(public.harbour_square(v_home)) then$h$,
$h$     or public.square_shut_for(p_player, public.harbour_square(v_home)) then   /* 0589: shut to her */$h$),
      ('public.company_unstick(uuid)', 1,
$h$  v_cut := public.square_shut(public.harbour_square(v_old.id));$h$,
$h$  v_cut := public.square_shut_for(p_player, public.harbour_square(v_old.id));   -- 0589: outside by HER squares (a square she opened is inside)$h$),
      ('public.company_unstick(uuid)', 2,
$h$h.slot = 1 and public.square_shut(public.harbour_square(h.port_id)))$h$,
$h$h.slot = 1 and public.square_shut_for(p_player, public.harbour_square(h.port_id)))$h$),
      ('public.company_unstick(uuid)', 3,
$h$                      and public.square_shut(case when f.port_id is not null then public.harbour_square(f.port_id)$h$,
$h$                      and public.square_shut_for(p_player, case when f.port_id is not null then public.harbour_square(f.port_id)$h$),
      ('public.company_unstick(uuid)', 4,
$h$and not public.square_shut(public.harbour_square(c.id))$h$,
$h$and not public.square_shut_for(p_player, public.harbour_square(c.id))$h$),
      ('public.company_rate_line(text)', 1,
$h$('SLOT', 'room', true), ('HQ', 'room', true),$h$,
$h$('SLOT', 'room', true), ('HQ', 'room', true), ('SQUARE', 'room', true),$h$),
      ('public.client_rpc_entry_points()', 1,
$h$      ('cmd',         'plan_week',             'uuid, jsonb, bigint'),
$h$,
$h$      ('cmd',         'plan_week',             'uuid, jsonb, bigint'),
      -- 0589: a company opens the next map square for coin; her chart of squares; what one square asks (reads)
      ('cmd',         'open_square',           'text'),
      ('world',       'my_squares',            ''),
      ('world',       'square_offer',          'text'),
$h$);

      for x in select distinct h.fn from hunks_0589 h loop
        v_pre := (select p.def from pre_0589 p where p.fn = x.fn);
        v_def := v_pre;
        for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0589 h where h.fn = x.fn order by h.ord loop
          if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
            raise exception '0589 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
              (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
          end if;
          v_def := replace(v_def, v_old, v_new);
        end loop;
        execute v_def;
        v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
        for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0589 h where h.fn = x.fn order by h.ord desc loop
          if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
            raise exception '0589 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
          end if;
          v_def := replace(v_def, v_new, v_old);
        end loop;
        if v_def <> v_pre then
          raise exception '0589 self-assert FAIL: % does not reverse to its pre-image', x.fn;
        end if;
      end loop;
      v_n := 1;
    end if;
  end loop;

  -- ── 6. THE SELF-ASSERT: the catalog, the grants, the law, the knobs, the answers ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_new) u(q)))) <> v_fn_before then
    raise exception '0589 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0589 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut function moved';
  end if;
  if to_regprocedure(c_gone) is not null then
    raise exception '0589 self-assert FAIL: the two-argument public.leg_squares still stands beside the new one';
  end if;
  if exists (select 1 from unnest(c_new) u(q), unnest(array['anon', 'authenticated', 'service_role']) r
              where has_function_privilege(r, u.q::regprocedure, 'execute') and not (r = 'authenticated' and u.q = any (c_doors)))
     or exists (select 1 from unnest(c_doors) u(q) where not has_function_privilege('authenticated', u.q::regprocedure, 'execute'))
     or exists (select 1 from unnest(array['anon', 'authenticated']) r where has_table_privilege(r, 'public.company_squares', 'select, insert, update, delete'))
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.company_squares'::regclass)
     or (select p.provolatile from pg_proc p where p.oid = 'cmd.open_square(text)'::regprocedure) <> 'v'
     or exists (select 1 from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_new) u(q))) and p.oid <> 'cmd.open_square(text)'::regprocedure and p.provolatile <> 's') then
    raise exception '0589 self-assert FAIL: a new body is reachable by a role it is not for, a door is shut to authenticated, the table is open to a client, or a reading is not STABLE';
  end if;
  if (select count(*) from public.client_executable_writers()) <> 0
     or (select count(*) from public.client_rpc_entry_points() e
          where e.fn is not null and (e.schema_name, e.function_name) in (('cmd', 'open_square'), ('world', 'my_squares'), ('world', 'square_offer'))) <> 3 then
    raise exception '0589 self-assert FAIL: a client role can execute a writer that is not a declared entry point, or the three doors are not declared';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c where c.key <> c_knob) <> v_cfg_before
     or public.wc(c_knob) is distinct from c_ladder
     or (select c.value from public.world_config c where c.key = 'map_squares_on') is distinct from v_switch then
    raise exception '0589 self-assert FAIL: another knob moved, the ladder is not as written, or the squares'' switch moved';
  end if;
  if v_acc is distinct from v_ans then
    raise exception '0589 self-assert FAIL: an answer moved for a company that opened nothing (route tags, passages, HQ, squares, the door, the move home, the repair): % / %', v_ans, v_acc;
  end if;
  if public.flow_is_profit('SQUARE') or public.flow_is_profit('HQ') or not public.flow_is_profit('SELL') or not public.flow_is_profit('SLOT') then
    raise exception '0589 self-assert FAIL: SQUARE is still a city''s profit, or another kind moved';
  end if;
  if (select r.line || ':' || r.one_time::text from public.company_rate_line('SQUARE') r) <> 'room:true'
     or (select r.line || ':' || r.one_time::text from public.company_rate_line('HQ') r) <> 'room:true'
     or (select r.line || ':' || r.one_time::text from public.company_rate_line('SELL') r) <> 'trade:false' then
    raise exception '0589 self-assert FAIL: SQUARE is not a one-time purchase, or another line moved';
  end if;

  -- ── 7. THE PROBE (rolled back): two companies of people and a merchant at Lisbon, the squares lit ──
  begin
    update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'fleet_jobs_enabled', 'quiet_seas_enabled', 'hq_cities_enabled', 'map_squares_on');
    -- THE SEAS ARE READ AS THEY STAND: the Canaries' sea asks level 2 and a new company has level 1. No level is put out for this probe.
    v_a := public.new_house(c_a, 'Casa Quadrada 0589', 'PRT');
    v_b := public.new_house(c_b, 'Casa Vizinha 0589', 'PRT');
    v_npc := public.new_house(null, 'Mercador 0589', 'PRT', 'LIS', 'Mercante 0589', 'barca', 'Mercante 0589', 1000, true);
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    select f.id into v_fb from public.fleets f where f.player_id = v_b;
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id in (v_fa, v_fb);
    v_sq := public.harbour_square(v_ten);   -- N15W030: the Canaries; the square north of it (N30W030) is open at the start
    v_next := 'N00W030';                    -- south of it: touches her map only once she has opened the Canaries
    v_far := 'S45E090';                     -- touches nothing open
    perform cmd.assume_identity(c_a);
    if public.current_player_id() is distinct from v_a or v_fa is null or v_fb is null or v_sq <> 'N15W030' then
      raise exception '0589 self-assert FAIL: the probe companies were not founded at Lisbon';
    end if;
    select p.id into v_mac from public.ports p
     where p.kind = 'HARBOUR' and public.harbour_zone(p.id) = public.harbour_zone(v_ten) and not public.square_shut(public.harbour_square(p.id)) order by p.code limit 1;
    if v_mac is null or public.title_level(v_a) >= (select z.title_min from public.sea_zones z where z.code = public.harbour_zone(v_ten))
       or public.sea_gate(v_a, v_fa, v_mac, public.sea_course(v_lis, v_mac)) #>> '{figures,short_title}' is distinct from 'true' then
      raise exception '0589 self-assert FAIL: this probe''s premise is gone: the Canaries'' sea no longer asks a level a new company has not, or it has no harbour in an open square';
    end if;
    select array_agg(r.code order by r.code) into v_reach0 from voyage.reach_passage(v_a, v_fa, v_lis) r where r.nm is not null;
    select md5(string_agg(r.code || ':' || coalesce(r.nm::text, '-'), ',' order by r.code)) into v_reach_b from voyage.reach_passage(v_b, v_fb, v_lis) r;

    -- BEFORE: shut to both; the first price; it is for sale and the square south of it is not
    if not public.square_shut_for(v_a, v_sq) or not public.square_shut_for(v_b, v_sq) or public.square_shut_for(v_a, 'N30W015')
       or public.square_price_for(v_a) <> (c_ladder ->> 0)::bigint
       or not public.square_touches_open(v_a, v_sq) or public.square_touches_open(v_a, v_next) or public.square_touches_open(v_a, v_far)
       or public.port_square_refusal(v_a, v_ten) #>> '{figures,square}' is distinct from v_sq then
      raise exception '0589 self-assert FAIL: before the press the Canaries'' square is not shut to her, not for sale at the first price, or a far square touches her map';
    end if;
    v_r := world.my_squares();
    if jsonb_array_length(v_r -> 'squares') <> 288 or (v_r ->> 'price')::bigint <> (c_ladder ->> 0)::bigint or (v_r ->> 'company')::boolean is not true
       or (select count(*) from jsonb_array_elements(v_r -> 'squares') e where (e ->> 'open')::boolean) <> (select count(*) from public.map_squares s where s.open)
       or not exists (select 1 from jsonb_array_elements(v_r -> 'squares') e where e ->> 'id' = v_sq and (e ->> 'for_sale')::boolean and (e ->> 'harbours')::int >= 1)
       or exists (select 1 from jsonb_array_elements(v_r -> 'squares') e where e ->> 'id' in (v_next, v_far, 'N30W015') and e ? 'for_sale') then
      raise exception '0589 self-assert FAIL: her chart before the press is not the world''s squares with the Canaries for sale: %', v_r - 'squares';
    end if;
    v_r := world.square_offer(v_sq);
    if (v_r ->> 'on')::boolean is not true or v_r ->> 'square' <> v_sq or (v_r ->> 'open')::boolean or (v_r ->> 'harbours')::int < 1
       or (v_r ->> 'reach')::int < 1 or (v_r ->> 'reach')::int > (v_r ->> 'harbours')::int or (v_r ->> 'price')::bigint <> (c_ladder ->> 0)::bigint
       or v_r #>> '{refusal,code}' is distinct from 'E_INSUFFICIENT_FUNDS' then
      raise exception '0589 self-assert FAIL: the offer of the Canaries to a new company (40,000 against 50,000) reads %', v_r;
    end if;

    -- A SQUARE OF NO USE TO HER IS NOT SOLD (the other company: new, at Lisbon, a full purse). The Canaries' sea is made to ask a hull no ship
    -- sold to her has, for this step alone: its square is refused before the purse is read, nothing is taken, it is not marked for sale, and the
    -- An empty square that leads to no square of ports (N75W030, a dead end) and an all-land square (N15E000) are never sold. With the sea as it
    -- stands the Canaries' square is for sale as ports and the empty square beside it (N15W015) as a step.
    select z.wave_min into v_n from public.sea_zones z where z.code = public.harbour_zone(v_ten);
    update public.sea_zones set wave_min = 99 where code = public.harbour_zone(v_ten);
    update public.players set ducats = 999999 where id = v_b;
    perform cmd.assume_identity(c_b);
    v_r := world.my_squares();
    if not (public.harbour_zone(v_ten) = any (public.company_seas_shut(v_b)))
       or (select u.use from public.squares_use(v_b) u where u.id = v_sq) <> 'none' or (select u.use from public.squares_use(v_b) u where u.id = 'N75W030') <> 'none'
       or cardinality(public.company_seas_shut(v_npc)) <> 0 or cardinality(public.company_seas_shut(null)) <> 0
       or cmd.open_square(v_sq) ->> 'error_code' is distinct from 'E_SQUARE_NO_PORT' or cmd.open_square('N75W030') ->> 'error_code' is distinct from 'E_SQUARE_NO_PORT'
       or cmd.open_square('N15E000') ->> 'error_code' is distinct from 'E_SQUARE_NO_PORT'
       or world.square_offer(v_sq) #>> '{refusal,code}' is distinct from 'E_SQUARE_NO_PORT' or (world.square_offer(v_sq) ->> 'reach')::int <> 0
       or (select p.ducats from public.players p where p.id = v_b) <> 999999 or exists (select 1 from public.company_squares c where c.player_id = v_b)
       or exists (select 1 from jsonb_array_elements(v_r -> 'squares') e where e ->> 'id' in (v_sq, 'N75W030', 'N15E000') and e ? 'for_sale') then
      raise exception '0589 self-assert FAIL: a square of no use to her (no hull sold to her enters its sea, a dead end, all land) is sold, marked for sale or took coin: % / %',
        world.square_offer(v_sq), world.square_offer('N75W030');
    end if;
    update public.sea_zones set wave_min = v_n where code = public.harbour_zone(v_ten);
    -- A SQUARE OF PORTS WITH NO WAY IN IS NOT SOLD (the seas as they stand; her purse still full). One such square is taken from the world as it
    -- stands (the Red Sea's N15E030 or Basra's N30E045: it touches her map, holds harbours her hulls could enter and no course reaches one):
    -- refused before the purse, nothing taken, not marked for sale. And every square of ports her chart does mark has a way in.
    v_r := world.my_squares();
    select u.id into v_dead from public.squares_use(v_b) u
     where u.use = 'ports' and public.square_shut_for(v_b, u.id) and public.square_touches_open(v_b, u.id) and public.square_reach(v_b, u.id) = 0
     order by u.id limit 1;
    if v_dead is null then
      raise exception '0589 self-assert FAIL: this probe''s premise is gone: no square of ports beside a new company''s map is without a way in (the Red Sea''s and Basra''s were); nothing is applied';
    end if;
    if cmd.open_square(v_dead) ->> 'error_code' is distinct from 'E_SQUARE_NO_PORT' or world.square_offer(v_dead) #>> '{refusal,code}' is distinct from 'E_SQUARE_NO_PORT'
       or (select p.ducats from public.players p where p.id = v_b) <> 999999 or exists (select 1 from public.company_squares c where c.player_id = v_b)
       or exists (select 1 from jsonb_array_elements(v_r -> 'squares') e where e ->> 'id' = v_dead and e ? 'for_sale')
       or exists (select 1 from jsonb_array_elements(v_r -> 'squares') e where (e ->> 'for_sale')::boolean and e ->> 'use' = 'ports' and public.square_reach(v_b, e ->> 'id') < 1)
       or not exists (select 1 from jsonb_array_elements(v_r -> 'squares') e where e ->> 'id' = v_sq and (e ->> 'for_sale')::boolean) then
      raise exception '0589 self-assert FAIL: a square of ports no ship of hers could sail to (%) is sold, marked for sale or took coin, or the Canaries'' is no longer marked: % / %',
        v_dead, world.square_offer(v_dead), (select jsonb_agg(e) from jsonb_array_elements(v_r -> 'squares') e where e ? 'for_sale');
    end if;
    update public.players set ducats = (select p.ducats from public.players p where p.id = v_a) where id = v_b;
    v_r := world.my_squares();
    if (select u.use from public.squares_use(v_b) u where u.id = v_sq) <> 'ports' or (select u.use from public.squares_use(v_b) u where u.id = 'N15W015') <> 'step'
       or (select u.use from public.squares_use(v_b) u where u.id = 'N15E000') <> 'none' or (select u.use from public.squares_use(v_b) u where u.id = 'N75W030') <> 'none'
       or not exists (select 1 from jsonb_array_elements(v_r -> 'squares') e where e ->> 'id' = v_sq and (e ->> 'for_sale')::boolean and e ->> 'use' = 'ports' and (e ->> 'harbours')::int >= 1)
       or not exists (select 1 from jsonb_array_elements(v_r -> 'squares') e where e ->> 'id' = 'N15W015' and (e ->> 'for_sale')::boolean and e ->> 'use' = 'step' and (e ->> 'harbours')::int = 0)
       or exists (select 1 from jsonb_array_elements(v_r -> 'squares') e where e ->> 'id' = 'N15E000' and e ? 'for_sale')
       or world.square_offer('N15W015') -> 'refusal' is distinct from 'null'::jsonb and world.square_offer('N15W015') #>> '{refusal,code}' <> 'E_INSUFFICIENT_FUNDS'
       or world.square_offer('N15W015') ->> 'use' <> 'step' then
      raise exception '0589 self-assert FAIL: with the seas as they stand the Canaries'' square is not for sale as ports, the empty square beside it is not a step, or an all-land square is sold: %',
        (select jsonb_agg(e) from jsonb_array_elements(v_r -> 'squares') e where e ->> 'id' in (v_sq, 'N15W015', 'N15E000'));
    end if;
    perform cmd.assume_identity(c_a);

    -- THE REFUSALS, each taking nothing
    select p.ducats into v_purse from public.players p where p.id = v_a;
    if cmd.open_square(v_sq) ->> 'error_code' is distinct from 'E_INSUFFICIENT_FUNDS'
       or cmd.open_square(v_far) ->> 'error_code' is distinct from 'E_SQUARE_FAR'
       or cmd.open_square(v_next) ->> 'error_code' is distinct from 'E_SQUARE_FAR'
       or cmd.open_square('N30W015') ->> 'error_code' is distinct from 'E_SQUARE_OPEN'
       or cmd.open_square('nowhere') ->> 'error_code' is distinct from 'E_NO_SUCH_SQUARE'
       or cmd.open_square(null) ->> 'error_code' is distinct from 'E_NO_SUCH_SQUARE'
       or (select p.ducats from public.players p where p.id = v_a) <> v_purse
       or exists (select 1 from public.company_squares c where c.player_id in (v_a, v_b))
       or exists (select 1 from public.events e where e.player_id = v_a and e.kind = 'SQUARE_OPENED') then
      raise exception '0589 self-assert FAIL: a short purse, a far square, an open square or no such square is not refused by its own word, or took something';
    end if;

    -- THE PRESS: paid once, at the first price
    update public.players set ducats = (c_ladder ->> 0)::bigint + 1234 where id = v_a;
    v_r := cmd.open_square(lower(v_sq));
    if (v_r ->> 'ok')::boolean is not true or v_r ->> 'square' <> v_sq or (v_r ->> 'price')::bigint <> (c_ladder ->> 0)::bigint or (v_r ->> 'purse')::bigint <> 1234
       or (select p.ducats from public.players p where p.id = v_a) <> 1234
       or (select count(*) from public.company_squares c where c.player_id = v_a and c.square_id = v_sq and c.price = (c_ladder ->> 0)::bigint) <> 1
       or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'SQUARE_OPENED' and e.payload ->> 'square' = v_sq) <> 1
       or (select count(*) from public.ledger l where l.player_id = v_a and l.kind = 'SQUARE' and l.ducats_delta = -(c_ladder ->> 0)::bigint) <> 1
       or (public.city_treasury_on() and not exists (select 1 from public.treasury_flows t where t.player_id = v_a and t.kind = 'SQUARE' and t.ducats = (c_ladder ->> 0)::bigint
                                                                                              and t.port_id = public.home_port_of(v_a))) then
      raise exception '0589 self-assert FAIL: the press did not open the Canaries for the first price, paid once to her home city: %', v_r - 'squares';
    end if;
    if not (select (e ->> 'open')::boolean from jsonb_array_elements(v_r #> '{squares,squares}') e where e ->> 'id' = v_sq)
       or (v_r #>> '{squares,price}')::bigint <> (c_ladder ->> 1)::bigint
       or not exists (select 1 from jsonb_array_elements(v_r #> '{squares,squares}') e where e ->> 'id' = v_next and (e ->> 'for_sale')::boolean) then
      raise exception '0589 self-assert FAIL: the chart the press answers does not show the square open, the second price and the next square for sale';
    end if;

    -- AFTER: open to her, shut to the other company and to the world; her business there is not refused by it, the other's is; a merchant never
    if public.square_shut_for(v_a, v_sq) or not public.square_shut_for(v_b, v_sq) or not public.square_shut(v_sq) or not public.square_shut_for(null, v_sq)
       or public.port_square_refusal(v_a, v_ten) is not null or public.port_square_refusal(v_b, v_ten) #>> '{figures,square}' is distinct from v_sq
       or public.port_square_refusal(v_npc, v_ten) is not null
       or public.hq_open_refusal(v_a, v_ten) -> 'figures' ? 'square' or public.hq_open_refusal(v_b, v_ten) #>> '{figures,square}' is distinct from v_sq
       or public.square_price_for(v_a) <> (c_ladder ->> 1)::bigint or public.square_price_for(v_b) <> (c_ladder ->> 0)::bigint
       or not public.square_touches_open(v_a, v_next) or public.square_touches_open(v_b, v_next) then
      raise exception '0589 self-assert FAIL: after the press the square is not open to her alone, or the next price or the next square is wrong';
    end if;
    -- her passages: only harbours of that square are new, Tenerife among them; the other company's are as they were
    select array_agg(r.code order by r.code) into v_reach1 from voyage.reach_passage(v_a, v_fa, v_lis) r where r.nm is not null;
    if not (v_reach1 @> v_reach0) or not ('TEN' = any (v_reach1)) or 'TEN' = any (v_reach0)
       or exists (select 1 from unnest(v_reach1) c join public.ports p on p.code = c and p.kind = 'HARBOUR' where not (c = any (v_reach0)) and public.harbour_square(p.id) <> v_sq)
       or (select md5(string_agg(r.code || ':' || coalesce(r.nm::text, '-'), ',' order by r.code)) from voyage.reach_passage(v_b, v_fb, v_lis) r) is distinct from v_reach_b then
      raise exception '0589 self-assert FAIL: her passages did not gain Tenerife and only harbours of her square, or the other company''s moved (new: %)', (select array_agg(c) from unnest(v_reach1) c where not (c = any (v_reach0)));
    end if;
    -- the route tags and the door: no longer refused by her square (another shut square on the course still is), the other company still is
    v_r := public.sea_routes(v_fa, public.title_level(v_a), public.fleet_wave(v_fa), '[["LIS", "TEN"]]'::jsonb);
    if v_r #>> '{0,refusal,figures,square}' is not distinct from v_sq
       or public.sea_routes(v_fb, public.title_level(v_b), public.fleet_wave(v_fb), '[["LIS", "TEN"]]'::jsonb) #>> '{0,refusal,figures,square}' is distinct from v_sq
       or public.sea_gate(v_a, v_fa, v_ten, public.sea_course(v_lis, v_ten)) is not null          -- 0589: the door is OPEN to her, the seas as they stand
       or v_r -> 0 -> 'refusal' is distinct from 'null'::jsonb                                      -- and so is her route's tag
       or public.leg_title(v_a, v_fa, v_ten, null) <= public.title_level(v_a) or public.leg_title(v_b, v_fb, v_ten, null) <> public.title_level(v_b)
       or public.leg_title(v_a, v_fa, v_mac, null) <> public.title_level(v_a)
       -- WHERE A LEG STARTS: she lies at Lisbon. A later leg of a plan out of Tenerife (its course begins at Tenerife's roads) is hers by coin;
       -- the same leg to Cadiz is not when its course begins where she lies, or at a point that joins no roadstead (a client's word opens nothing)
       or public.leg_title(v_a, v_fa, v_cad, public.sea_course(v_ten, v_cad)) <= public.title_level(v_a)
       or public.leg_title(v_a, v_fa, v_cad, public.sea_course(v_lis, v_cad)) <> public.title_level(v_a)
       or public.leg_title(v_a, v_fa, v_cad, jsonb_build_array(jsonb_build_array(20, -25), public.sea_course(v_lis, v_cad) -> -1)) <> public.title_level(v_a)
       or public.leg_title(v_b, v_fb, v_cad, public.sea_course(v_ten, v_cad)) <> public.title_level(v_b)
       -- A SQUARE ON THE WAY IS SAID PLAINLY to her (Lisbon to Las Palmas crosses the empty square east of the Canaries'); the company that did not pay reads the square's own name
       or public.sea_gate(v_a, v_fa, (select p.id from public.ports p where p.code = 'LPA' and p.kind = 'HARBOUR'), public.sea_course(v_lis, (select p.id from public.ports p where p.code = 'LPA' and p.kind = 'HARBOUR'))) #>> '{figures,on_way}' is distinct from 'true'
       or public.sea_gate(v_a, v_fa, (select p.id from public.ports p where p.code = 'LPA' and p.kind = 'HARBOUR'), public.sea_course(v_lis, (select p.id from public.ports p where p.code = 'LPA' and p.kind = 'HARBOUR'))) #>> '{figures,square}' is distinct from 'N15W015'
       or public.sea_gate(v_b, v_fb, v_ten, public.sea_course(v_lis, v_ten)) -> 'figures' ? 'on_way'
       -- a harbour of the SAME SEA in a square she did not pay for still asks her level: at the door, on the tag, on the boards
       or public.sea_gate(v_a, v_fa, v_mac, public.sea_course(v_lis, v_mac)) #>> '{figures,short_title}' is distinct from 'true'
       or public.sea_routes(v_fa, public.title_level(v_a), public.fleet_wave(v_fa), jsonb_build_array(jsonb_build_array('LIS', (select p.code from public.ports p where p.id = v_mac)))) #>> '{0,refusal,figures,short_title}' is distinct from 'true'
       or exists (select 1 from voyage.reach_passage(v_a, v_fa, v_lis) r where r.port_id = v_mac and r.nm is not null)
       or public.sea_gate(v_b, v_fb, v_ten, public.sea_course(v_lis, v_ten)) -> 'figures' ->> 'square' is null
       or not (v_sq = any (public.leg_squares(v_lis, v_ten, v_a))) or cardinality(public.leg_squares(v_lis, v_ten, v_b)) <> 2 then
      raise exception '0589 self-assert FAIL: her route or her door to Tenerife is still refused by the square she opened, or the other company''s is not: %', v_r;
    end if;
    -- a trade at Tenerife: not refused by the square for her
    update public.fleets set port_id = v_ten, lat = null, lon = null, status = 'DOCKED' where id = v_fa;
    v_msg := null;
    begin
      perform cmd.do_buy(v_fa, jsonb_build_object('good', v_good, 'qty', 1));
    exception when others then
      v_msg := sqlerrm;
    end;
    if v_msg like 'E_SEA_CLOSED:%' then
      raise exception '0589 self-assert FAIL: a buy at Tenerife is still refused by the square she opened: %', v_msg;
    end if;
    -- a fleet of hers lying there is not outside; the same fleet of a company that did not open it is
    if (public.company_unstick(v_a) ->> 'outside')::boolean is not false then
      raise exception '0589 self-assert FAIL: a fleet lying in a square she opened makes her company outside';
    end if;
    update public.fleets set port_id = v_ten, lat = null, lon = null, status = 'DOCKED' where id = v_fb;
    v_r := public.company_unstick(v_b);
    if (v_r ->> 'outside')::boolean is not true then
      raise exception '0589 self-assert FAIL: a fleet of a company that did not open the square does not make her outside: %', v_r;
    end if;
    -- pressed again: refused, nothing taken; the second square at the second price
    update public.players set ducats = (c_ladder ->> 1)::bigint where id = v_a;
    if cmd.open_square(v_sq) ->> 'error_code' is distinct from 'E_SQUARE_OPEN' or (select p.ducats from public.players p where p.id = v_a) <> (c_ladder ->> 1)::bigint then
      raise exception '0589 self-assert FAIL: a second press on the same square is not refused, or took coin';
    end if;
    v_r := cmd.open_square(v_next);
    if (v_r ->> 'ok')::boolean is not true or (v_r ->> 'price')::bigint <> (c_ladder ->> 1)::bigint or (v_r ->> 'purse')::bigint <> 0 or (v_r ->> 'step')::int <> 2
       or (select count(*) from public.company_squares c where c.player_id = v_a) <> 2 or exists (select 1 from public.company_squares c where c.player_id <> v_a) then
      raise exception '0589 self-assert FAIL: her second square is not opened at the second price: %', v_r - 'squares';
    end if;
    -- the ladder's end: the last figure repeats
    update public.world_config set value = '[7, 9]'::jsonb where key = c_knob;
    if public.square_price_for(v_a) <> 9 or public.square_price_for(v_b) <> 7 then
      raise exception '0589 self-assert FAIL: past the ladder''s end the price is not its last figure';
    end if;
    -- a visitor with no company reads the world's squares and is sold nothing
    perform cmd.assume_identity('00000000-0589-4000-8000-0000000000ff'::uuid);
    v_r := world.my_squares();
    if (v_r ->> 'company')::boolean is not false or v_r ->> 'price' is not null
       or (select count(*) from jsonb_array_elements(v_r -> 'squares') e where (e ->> 'open')::boolean) <> (select count(*) from public.map_squares s where s.open)
       or exists (select 1 from jsonb_array_elements(v_r -> 'squares') e where e ? 'for_sale')
       or cmd.open_square(v_far) ->> 'error_code' is distinct from 'E_NO_HOUSE' or world.square_offer(v_sq) #>> '{refusal,code}' is distinct from 'E_NO_HOUSE' then
      raise exception '0589 self-assert FAIL: a caller with no company does not read the world''s squares, or is sold one';
    end if;
    -- dark: nothing is sold, the chart is null, nothing is shut
    perform cmd.assume_identity(c_b);
    update public.world_config set value = 'false'::jsonb where key = 'map_squares_on';
    if world.my_squares() is not null or (world.square_offer(v_sq) ->> 'on')::boolean is not false
       or cmd.open_square(v_sq) ->> 'error_code' is distinct from 'E_NOT_IN_USE' or public.square_shut_for(v_b, v_sq) then
      raise exception '0589 self-assert FAIL: dark, a square is sold, served or shut';
    end if;
    raise exception using errcode = 'ZX589', message = 'PROBE_ROLLBACK_0589';
  exception when sqlstate 'ZX589' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Quadrada 0589', 'Casa Vizinha 0589', 'Mercador 0589'))
     or exists (select 1 from public.company_squares) or public.current_player_id() is not null
     or public.wc(c_knob) is distinct from c_ladder
     or (select c.value from public.world_config c where c.key = 'map_squares_on') is distinct from v_switch then
    raise exception '0589 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- THIS FILE'S OWN UPDATE ROW (0347's news law, tests/news.lint.spec.ts), counted by its own key; outside the rolled-back probe
  perform public.news_update('0589', 'A company can open the next map square for coins.', 'A company can open the next map square for coins.');
  if (select count(*) from public.world_news w where w.key = 'update:0589') <> 1 then
    raise exception '0589 self-assert FAIL: this file''s UPDATE row is not one row';
  end if;
  if clock_timestamp() - v_t0 > interval '60 seconds' then
    raise exception '0589 self-assert FAIL: the file took % (budget 60 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0589 self-assert ok: A COMPANY OPENS THE NEXT SQUARE (per company; the world''s squares unmoved, the switch as it was: %). One table, one knob (square_prices %), fifteen functions (three for authenticated), twenty-five hunks once and reversing; every answer of a company that opened nothing as before. Probe lit: the Canaries opened for % and paid once, open to her alone; Tenerife reached, traded at, not outside; the other company and the world unmoved; second square %; the seas as they stand: her level not asked there, still asked at another harbour of the same sea; a square of no use and a square of ports with no way in not sold (E_SQUARE_NO_PORT); a leg''s start is the server''s; a shut square on the way said so; SQUARE no city''s profit; refusals took nothing. % ms.',
    v_switch, c_ladder, c_ladder ->> 0, c_ladder ->> 1, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0589;
  drop table pre_0589;
end $m$;
