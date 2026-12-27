-- ══════════════════════════════════════════════════════════════════════════════════════
-- PROOF 301 - SATURDAY'S RUMOUR GOES  (migration 0607; docs/dev-log/2026-12-28-no-rumour.md)
--
--   0607 took the rumour half of 0599 out (it was never lit). This proof holds what is gone and, through the game's own writers
--   on the world as production runs it (the squares, the weekly list, the week's fall and the world events lit; a closed
--   economy), what must stay to the letter: the Monday turn, the week's news and the events named a day ahead. Rolled back with
--   proof.mjs's transaction.
--
-- @pass NR_GONE    the four rumour functions, the four knobs, the three news kinds and public.price_weeks.rumours are gone; no function of the game names the rumour; no news row is of a rumour
-- @pass NR_BODIES  public.week_turn and world.week_news are byte for byte the bodies before 0599 (the two md5s 0607 holds them to)
-- @pass NR_TURN    a Monday's call turns the list: every row listed, Lisbon's rows at the hidden market's own price, one week standing; a first list tells no news
-- @pass NR_QUIET   with nothing to turn (Saturday 12:01 Korean time, where 0599 asked the rumour, and Sunday 23:00) the call answers null and writes no week and no news
-- @pass NR_NEWS    the next Monday's turn ends the old week and tells one or two lines, each the old list's price, the new list's and the move between them; world.week_news serves them as {on, week, items} and nothing else
-- @pass NR_EVENTS  over three days of the buff-calendar job's calls an event starts at 12:00 and at 21:00 Korean time each day and at no other hour, each named 20 hours before, a famine or a festival in a square open to the world
-- ══════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_turn  constant text := 'acc12b34e2161ba67f7d40f48fbe2dd6';   -- public.week_turn on the chain at 0598 (0d3358033642436cab05221aad23e5e1) as 0611 cut it: six hunks, each reversing to that body (0611's own self-assert), none of them a rumour's
  c_news  constant text := '122a2de793fc741a7aa24dbe62ba963d';   -- world.week_news as 0576 made it (0599 pinned the same md5 as the body it replaced)
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_good  uuid;
  v_week  timestamptz := '2099-03-02 00:00:00+09';   -- a Monday, Korean time
  v_t     timestamptz := '2099-03-01 00:00:00+09';
  v_r     jsonb;
  v_it    jsonb;
  v_rows  int;
  v_n     int;
  v_w     int;
  v_nn    bigint;
  v_day   int;
  v_h     int;
begin
  if to_regprocedure('public.quote_span(uuid,uuid,numeric,timestamp with time zone,timestamp with time zone,uuid)') is null or v_lis is null then
    raise exception 'PROOF 301 FAIL: 0599 or Lisbon is not in this world';
  end if;
  if public.week_start(v_week + interval '3 days') <> v_week then
    raise exception 'PROOF 301 FAIL: 2099-03-02 is not a Monday in Korean time';
  end if;

  -- ── NR_GONE ──
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname in ('public', 'cmd', 'world', 'voyage') and (p.proname ~* 'rumour' or p.prosrc ~* 'rumour'))
     or exists (select 1 from public.world_config c where c.key ~* 'rumour')
     or exists (select 1 from public.news_kinds k where k.kind ~* 'rumour')
     or exists (select 1 from public.world_news n where n.kind ~* 'rumour')
     or exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'price_weeks' and c.column_name = 'rumours')
     or (select string_agg(a.attname, ',' order by a.attnum) from pg_attribute a
          where a.attrelid = 'public.price_weeks'::regclass and a.attnum > 0 and not a.attisdropped) <> 'week_start,turned_at,ended_at,pairs,news' then
    raise exception 'NR_GONE: something of the rumour is left: functions %, knobs %, kinds %, columns %',
      (select string_agg(p.oid::regprocedure::text, ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'cmd', 'world', 'voyage') and (p.proname ~* 'rumour' or p.prosrc ~* 'rumour')),
      (select string_agg(c.key, ', ') from public.world_config c where c.key ~* 'rumour'),
      (select string_agg(k.kind, ', ') from public.news_kinds k where k.kind ~* 'rumour'),
      (select string_agg(a.attname, ',' order by a.attnum) from pg_attribute a where a.attrelid = 'public.price_weeks'::regclass and a.attnum > 0 and not a.attisdropped);
  end if;
  -- what 0599 gave the events is all still here
  if (select count(*) from public.world_config c where c.key in ('world_event_lead_seconds', 'world_event_hours', 'world_event_kinds', 'world_event_houses',
                                                                 'world_event_want_cap_pct', 'world_event_want_min_units')) <> 6
     or public.wc('world_event_lead_seconds') <> '72000'::jsonb or public.wc('world_event_hours') <> '[12, 21]'::jsonb
     or to_regprocedure('public.event_seller(uuid,boolean)') is null or to_regprocedure('public.event_part_fit(uuid,uuid,numeric,numeric,uuid,numeric)') is null
     or (select count(*) from public.news_kinds k where k.kind in ('WEEK_UP', 'WEEK_DOWN', 'WEEK_PRICE')) <> 3 then
    raise exception 'NR_GONE: something of the events or of the week''s news went with the rumour';
  end if;
  raise notice 'PASS: NR_GONE — no rumour function, knob, news kind, news row or column; public.price_weeks is (week_start, turned_at, ended_at, pairs, news); the events'' six knobs and three functions and the week''s three news kinds stand';

  -- ── NR_BODIES ──
  if md5(replace(pg_get_functiondef('public.week_turn(timestamp with time zone)'::regprocedure), E'\r', '')) <> c_turn
     or md5(replace(pg_get_functiondef('world.week_news()'::regprocedure), E'\r', '')) <> c_news then
    raise exception 'NR_BODIES: public.week_turn is % (before 0599: %), world.week_news is % (before 0599: %)',
      md5(replace(pg_get_functiondef('public.week_turn(timestamp with time zone)'::regprocedure), E'\r', '')), c_turn,
      md5(replace(pg_get_functiondef('world.week_news()'::regprocedure), E'\r', '')), c_news;
  end if;
  raise notice 'PASS: NR_BODIES — public.week_turn % and world.week_news %: the bodies before 0599', c_turn, c_news;

  -- ── the world as production runs it ──
  if world.week_news() <> jsonb_build_object('on', false, 'week', null, 'items', '[]'::jsonb) then
    raise exception 'NR_NEWS: dark, the read is not {on: false, week: null, items: []}: %', world.week_news();
  end if;
  update public.world_config set value = 'true'::jsonb
   where key in ('map_squares_on', 'world_events_enabled', 'week_prices_enabled', 'economy_closed', 'price_fall_enabled');
  update public.price_weeks set ended_at = v_week where ended_at is null;
  select pg.good_id into v_good from public.port_goods pg where pg.port_id = v_lis and public.port_offers(pg.port_id, pg.good_id) and pg.stock >= 100
   order by pg.stock desc, pg.good_id limit 1;
  if v_good is null or public.square_shut(public.harbour_square(v_lis)) then
    raise exception 'PROOF 301 FAIL: Lisbon sells no good, or lies in a shut square';
  end if;

  -- ── NR_TURN ──
  select count(*) into v_rows from public.port_goods;
  select count(*) into v_w from public.price_weeks;
  v_r := public.week_turn(v_week + interval '1 minute');
  if (v_r ->> 'turned')::boolean is not true or (v_r ->> 'rows')::int <> v_rows or (v_r ->> 'week')::timestamptz <> v_week or v_r -> 'news' <> '[]'::jsonb
     or (select array_agg(k order by k) from jsonb_object_keys(v_r) k) <> array['news', 'rows', 'turned', 'week']
     or exists (select 1 from public.port_goods pg where pg.list_mid is null or pg.list_mid <= 0)
     or exists (select 1 from public.port_goods pg where pg.port_id = v_lis and pg.list_mid <> world.mid_price(pg.port_id, pg.good_id, pg.stock))
     or (select count(*) from public.price_weeks) <> v_w + 1
     or (select count(*) from public.price_weeks w where w.ended_at is null) <> 1
     or (select count(*) from public.price_weeks w where w.ended_at is null and w.week_start = v_week and w.turned_at = v_week + interval '1 minute'
                                                         and w.pairs = v_rows and w.news = '[]'::jsonb) <> 1 then
    raise exception 'NR_TURN: the Monday call did not turn the list as before 0599: %', v_r;
  end if;
  raise notice 'PASS: NR_TURN — Monday 00:01: % rows listed, Lisbon''s % at the hidden market''s own price, one week standing, no news for a first list',
    v_rows, (select count(*) from public.port_goods pg where pg.port_id = v_lis);

  -- ── NR_QUIET: the hidden market moves; the list stands; the weekly step has nothing to turn ──
  create temp table was_301 on commit drop as select pg.port_id, pg.good_id, pg.list_mid as was from public.port_goods pg;
  update public.port_goods pg set stock = greatest(1, round(pg.stock / 8)), drift = pg.drift + 0.3, glut = least(0.2, pg.glut + 0.1)
   where pg.port_id = v_lis and pg.good_id = v_good;
  update public.world_config set value = '100000'::jsonb where key = 'week_news_cap_pct';   -- the move is far above the default cap
  select coalesce(max(n.id), 0) into v_nn from public.world_news n;
  if public.week_turn(v_week + interval '5 days 12 hours 1 minute') is not null
     or public.week_turn(v_week + interval '6 days 23 hours') is not null
     or (select count(*) from public.price_weeks) <> v_w + 1
     or exists (select 1 from public.world_news n where n.id > v_nn)
     or exists (select 1 from public.port_goods pg join was_301 b on b.port_id = pg.port_id and b.good_id = pg.good_id where pg.list_mid is distinct from b.was) then
    raise exception 'NR_QUIET: with nothing to turn the weekly step answered, wrote a week or a news row, or moved the list';
  end if;
  raise notice 'PASS: NR_QUIET — Saturday 12:01 and Sunday 23:00 Korean time: null, no week, no news row, the list as it stood';

  -- ── NR_NEWS ──
  v_r := public.week_turn(v_week + interval '7 days 1 minute');
  if (v_r ->> 'turned')::boolean is not true or (v_r ->> 'rows')::int <> v_rows or jsonb_array_length(v_r -> 'news') not between 1 and 2
     or (select count(*) from public.price_weeks w where w.week_start = v_week and w.ended_at = v_week + interval '7 days 1 minute') <> 1
     or (select count(*) from public.price_weeks w where w.ended_at is null and w.week_start = v_week + interval '7 days' and w.news = v_r -> 'news') <> 1
     or (select count(*) from public.world_news n where n.id > v_nn) <> jsonb_array_length(v_r -> 'news')
     or exists (select 1 from public.world_news n where n.id > v_nn and n.kind not in ('WEEK_UP', 'WEEK_DOWN')) then
    raise exception 'NR_NEWS: the next Monday did not turn with its news: %', v_r;
  end if;
  v_n := jsonb_array_length(v_r -> 'news');
  v_r := world.week_news();
  if (select array_agg(k order by k) from jsonb_object_keys(v_r) k) <> array['items', 'on', 'week']
     or (v_r ->> 'on')::boolean is not true or (v_r ->> 'week')::timestamptz <> v_week + interval '7 days' or jsonb_array_length(v_r -> 'items') <> v_n then
    raise exception 'NR_NEWS: the read is not {on, week, items} with the turn''s % line(s): %', v_n, v_r;
  end if;
  for v_it in select e from jsonb_array_elements(v_r -> 'items') e loop
    if v_it ->> 'kind' <> (case when (v_it #>> '{detail,pct}')::numeric > 0 then 'WEEK_UP' else 'WEEK_DOWN' end)
       or (select round(b.was, 2) from was_301 b where b.port_id = (v_it ->> 'port_id')::uuid and b.good_id = (v_it ->> 'good_id')::uuid) is distinct from (v_it #>> '{detail,before}')::numeric
       or (select round(pg.list_mid, 2) from public.port_goods pg where pg.port_id = (v_it ->> 'port_id')::uuid and pg.good_id = (v_it ->> 'good_id')::uuid) is distinct from (v_it #>> '{detail,after}')::numeric
       or abs(((v_it #>> '{detail,after}')::numeric / (v_it #>> '{detail,before}')::numeric - 1) * 100 - (v_it #>> '{detail,pct}')::numeric) > 0.2
       or (v_it #>> '{detail,words,p}') <> format('%s%s%%', (array['-', '+'])[1 + ((v_it #>> '{detail,pct}')::numeric > 0)::int], round(abs((v_it #>> '{detail,pct}')::numeric))) then
      raise exception 'NR_NEWS: a line is not the two lists'' own: %', v_it;
    end if;
  end loop;
  if not exists (select 1 from jsonb_array_elements(v_r -> 'items') e where (e ->> 'port_id')::uuid = v_lis and (e ->> 'good_id')::uuid = v_good and e ->> 'kind' = 'WEEK_UP') then
    raise exception 'NR_NEWS: the pair whose hidden price was pushed up is not the rise told: %', v_r;
  end if;
  raise notice 'PASS: NR_NEWS — the next Monday: the old week ended, % line(s) told (%), each the old list''s price, the new list''s and the move between them; the read is {on, week, items}',
    v_n, (select string_agg(e ->> 'kind' || ' ' || (e #>> '{detail,words,p}'), ', ') from jsonb_array_elements(v_r -> 'items') e);

  -- ── NR_EVENTS: three days of the job's own calls, at each hour and ten minutes past it ──
  update public.world_config set value = '3'::jsonb where key = 'world_event_max';
  delete from public.active_buffs ab where ab.source like 'event:%';
  select coalesce(max(n.id), 0) into v_nn from public.world_news n;
  for v_day in 0 .. 2 loop
    for v_h in 0 .. 23 loop
      perform public.tick_buff_calendar(v_t + make_interval(days => v_day, hours => v_h));
      perform public.tick_buff_calendar(v_t + make_interval(days => v_day, hours => v_h, mins => 10));
    end loop;
  end loop;
  -- the two of each of the three days, and the 12:00 of the day after (named at 16:00 on the last day)
  select count(*) into v_n from public.world_news n where n.id > v_nn and n.kind like 'EVENT_%';
  if v_n <> 7
     or (select count(distinct (n.detail ->> 'starts_at')::timestamptz) from public.world_news n where n.id > v_nn and n.kind like 'EVENT_%') <> 7
     or exists (select 1 from public.world_news n where n.id > v_nn and n.kind like 'EVENT_%'
                 and extract(hour from (n.detail ->> 'starts_at')::timestamptz at time zone 'Asia/Seoul') not in (12, 21))
     or exists (select 1 from public.world_news n where n.id > v_nn and n.kind like 'EVENT_%'
                 and extract(minute from (n.detail ->> 'starts_at')::timestamptz) <> 0)
     or (select min((n.detail ->> 'starts_at')::timestamptz) from public.world_news n where n.id > v_nn and n.kind like 'EVENT_%') <> v_t + interval '12 hours'
     or (select max((n.detail ->> 'starts_at')::timestamptz) from public.world_news n where n.id > v_nn and n.kind like 'EVENT_%') <> v_t + interval '3 days 12 hours'
     or exists (select 1 from public.world_news n where n.id > v_nn and n.kind not in ('EVENT_FAMINE', 'EVENT_FESTIVAL'))
     or exists (select 1 from public.world_news n where n.id > v_nn and public.square_shut(public.harbour_square(n.port_id)))
     or exists (select 1 from public.active_buffs ab where ab.source like 'event:%' and ab.kind_code not in ('FAMINE', 'FESTIVAL')) then
    raise exception 'NR_EVENTS: three days did not name seven events, one at each 12:00 and 21:00 Korean time (% named): %', v_n,
      (select jsonb_agg(jsonb_build_object('kind', n.kind, 'starts', n.detail ->> 'starts_at') order by n.id) from public.world_news n where n.id > v_nn);
  end if;
  -- each is named 20 hours before it starts: the 12:00 one not at 15:10 the day before and at 16:00; the 21:00 one not at 00:10 and at 01:00
  delete from public.active_buffs ab where ab.source like 'event:%';
  select coalesce(max(n.id), 0) into v_nn from public.world_news n;
  perform public.tick_buff_calendar(v_t + interval '10 days 15 hours 50 minutes');
  if exists (select 1 from public.world_news n where n.id > v_nn and (n.detail ->> 'starts_at')::timestamptz = v_t + interval '11 days 12 hours') then
    raise exception 'NR_EVENTS: the 12:00 event is named more than 20 hours before';
  end if;
  perform public.tick_buff_calendar(v_t + interval '10 days 16 hours');
  if not exists (select 1 from public.world_news n where n.id > v_nn and (n.detail ->> 'starts_at')::timestamptz = v_t + interval '11 days 12 hours') then
    raise exception 'NR_EVENTS: the 12:00 event is not named at 16:00 the day before';
  end if;
  raise notice 'PASS: NR_EVENTS — three days: seven events, at 12:00 and 21:00 Korean time and no other hour, a famine or a festival in an open square; the 12:00 one is named at 16:00 the day before and not at 15:50';
end $p$;
