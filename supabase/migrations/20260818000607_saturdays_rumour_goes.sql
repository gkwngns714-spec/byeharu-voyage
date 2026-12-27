-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (a part that was never lit is taken out; no player ever saw it)
-- 0607 - SATURDAY'S RUMOUR GOES  (the rumour half of 0599 removed: two bodies put back by hunks, four functions dropped, four
--        knobs and three news kinds deleted, one column dropped; no table, no switch, no cron job; nothing a player sees moves)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- WHAT IT WAS (0599, section D): from Saturday 12:00 Korean time the server would name two pairs the hidden market held above the
--   week's list ("Rumour: Plum may be dear in Portsmouth next week"), and at Monday's turn say whether each held. It was built dark
--   behind the switch week_rumour_enabled and NEVER LIT: on production (head 0606, read 2026-12-28) the switch is false, every
--   public.price_weeks.rumours is null and no WEEK_RUMOUR news row exists.
-- WHY IT GOES (the owner's decision, 2026-12-28): it cannot be measured honestly. The question before lighting it was "how often
--   would a rumour have held?", to be answered from the hourly price record. Since the weekly list was lit (2026-12-14) a recorded
--   price IS the list, flat all week, so the record says nothing of the hidden market and nobody can say how often a rumour would
--   hold. (The one read written to answer it, scripts/ops/harness/news-ahead/rumour-hold.sql, filled production's disk with
--   temporary files on 2026-12-27 and is deleted in the same PR.) A line that may be true or false at a rate nobody knows is not
--   worth a row on the week paper.
-- WHAT STAYS, TO THE LETTER: the events a day ahead (12:00 and 21:00 Korean time; public.tick_world_events, world.world_events,
--   public.event_want and every hunk of 0599 that serves them: not read, not written here), the week's news (world.week_news's
--   `items`) and the Monday turn (public.week_turn's list and its WEEK_UP / WEEK_DOWN lines).
-- WHAT IS DONE:
--   public.week_turn (2 hunks, 0599's own two reversed): where it has nothing to turn it answers null again (0599 asked
--     public.week_rumour there, which answered null while dark); after a turn it no longer asks public.week_rumour_close (which
--     did nothing while dark). ITS BODY IS THEN, BYTE FOR BYTE, THE BODY BEFORE 0599: the self-assert holds its md5 to the one
--     read off the chain at 0598.
--   world.week_news (2 hunks): the `rumours` and `rumour_at` keys and the words about them go. ITS BODY IS THEN, BYTE FOR BYTE,
--     0576's: the self-assert holds its md5 to the one 0599 itself pinned as the body it replaced (122a2de7...). It answers
--     {on, week, items} as it did before 0599. A client built before this file reads the two keys as optional and shows nothing
--     for them; the client of this PR no longer reads them.
--   DROPPED: public.week_rumour(timestamptz), public.week_rumour_close(timestamptz), public.week_rumour_at(timestamptz),
--     public.week_rumour_on(). Nothing else called them (the self-assert: no function of the game names "rumour" afterwards).
--   KNOBS DELETED: week_rumour_enabled, week_rumour_hours, week_rumour_strong_pct, week_rumour_result_hours.
--   NEWS KINDS DELETED: WEEK_RUMOUR, WEEK_RUMOUR_HELD, WEEK_RUMOUR_FAILED (no public.world_news row is of them: the guard).
--   THE COLUMN public.price_weeks.rumours: dropped, because it is null in every row (the guard) and nothing reads it once the
--     bodies above are put back (asked of the catalog here: no function names it, nothing depends on it). Were something to
--     read it, this file would leave the column and say so in its notice.
-- IT REFUSES, with nothing changed: if week_rumour_enabled is anything but false (the switch is lit: put it out first and let
--   the rumour's lines run out); if a rumour stands (a price_weeks row whose rumours is not null, or a world_news row of a rumour
--   kind); if 0599 is not in this world; if it has been applied once.
-- NOT TOUCHED: public.tick_world_events, world.world_events, public.event_want, public.event_seller, public.event_part_fit,
--   public.quote_span, cmd.do_sell, public.storage_sale_for, public.npc_leg_lines, world.sale_totals, world.contracts, the eight
--   world_event knobs, the two magnitudes, public.price_weeks' rows and its other columns, public.port_goods, public.world_news.
-- ROWS: four public.world_config rows and three public.news_kinds rows deleted, once. No row a minute; the drift job's weekly-turn
--   step does one call less (public.week_rumour, one look at a price_weeks row a run).
--   -- budget: none (no table, no job, no index, no cron schedule; four knobs, three kinds, four functions and one column fewer).
-- LOCKS: CREATE OR REPLACE x2 by hunks, DROP FUNCTION x4, ALTER TABLE public.price_weeks DROP COLUMN (an ACCESS EXCLUSIVE lock on
--   a table of one row a week, taken last and held to the commit: the catalog only, no rewrite). TIME: under a second.
--   BUDGET: statement_timeout 45 s, lock_timeout 5 s; fails above 30 s.
-- NO TURN IS RUN ON A LIVE WORLD BY THIS FILE. A turn rewrites every public.port_goods row; a self-test must not do that to
--   production twice to compare. That a turn writes the same list and the same news as before is proven three ways instead:
--   (1) here, on every world: the two bodies are byte for byte the ones before 0599 (the two md5s);
--   (2) proof 301 (CI): the same md5s, a list turned twice through public.week_turn with its WEEK_UP / WEEK_DOWN lines true to
--       the two lists, world.week_news serving them, and the events still named a day ahead at 12:00 and 21:00 Korean time;
--   (3) scripts/ops/harness/no-rumour/run.mjs (local): the same three turns played on one world under 0599's bodies and under
--       this file's, the list (every row's list_mid), the weeks and the news rows compared (docs/dev-log/2026-12-28-no-rumour.md).
--   On a world with no list and the switch dark (the chain's own) the probe below does turn once, rolled back.
-- ROLLBACK (forward, owner only): a new migration that runs 0599's section D again (its two public.week_turn hunks forward, the
--   world.week_news body, the four functions, the four knobs, the three kinds, the column). No data to restore: none was kept.
-- SELF-ASSERT: each hunk once and reversing; the two bodies' md5s; no other function moved; the two bodies' grants, volatility,
--   definer, search path and owner unmoved; the four functions, the four knobs and the three kinds gone and no other knob or kind
--   moved; the column gone and public.price_weeks' other columns as they were; no function of the game names "rumour".
--   THE PROBE (rolled back): world.week_news answers {on, week, items} and nothing else; where the world has nothing to turn,
--   public.week_turn answers null and writes no week; on a world with no list, a list is lit and turned once: every row listed,
--   one week standing, no news for a first list, and a second call does nothing.
-- VERSION: 0607, after 0606 (it touches none of the bodies 0600 to 0606 cut and reads none of their rows).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.week_turn(timestamp with time zone)', 'world.week_news()'];
  -- the bodies before 0599: public.week_turn's read off the chain at 0598, world.week_news's as 0599 pinned it (its c_md5[3])
  c_md5    constant text[] := array['0d3358033642436cab05221aad23e5e1', '122a2de793fc741a7aa24dbe62ba963d'];
  c_gone   constant text[] := array['public.week_rumour(timestamp with time zone)', 'public.week_rumour_close(timestamp with time zone)',
                                    'public.week_rumour_at(timestamp with time zone)', 'public.week_rumour_on()'];
  c_knobs  constant text[] := array['week_rumour_enabled', 'week_rumour_hours', 'week_rumour_strong_pct', 'week_rumour_result_hours'];
  c_kinds  constant text[] := array['WEEK_RUMOUR', 'WEEK_RUMOUR_HELD', 'WEEK_RUMOUR_FAILED'];
  v_t0         timestamptz := clock_timestamp();
  v_h          record;
  x            record;
  v_def        text;
  v_pre        text;
  v_n          int;
  v_i          int;
  v_fn_before  text;
  v_meta       text;
  v_cfg_before text;
  v_kinds_before text;
  v_cols_before  text;
  v_readers    int;
  v_dropped    boolean := false;
  v_lived      boolean := false;
  v_note       text := '';
  v_r          jsonb;
  v_week       timestamptz;
  v_rows       int;
begin
  perform set_config('statement_timeout', '45s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('public.week_rumour(timestamp with time zone)') is null
     and not exists (select 1 from public.world_config c where c.key = any (c_knobs))
     and to_regprocedure('public.quote_span(uuid,uuid,numeric,timestamp with time zone,timestamp with time zone,uuid)') is not null then
    raise exception '0607 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_gone || c_hunked) u(q) where to_regprocedure(u.q) is null)
     or (select count(*) from public.world_config c where c.key = any (c_knobs)) <> cardinality(c_knobs)
     or (select count(*) from public.news_kinds k where k.kind = any (c_kinds)) <> cardinality(c_kinds)
     or not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'price_weeks' and c.column_name = 'rumours')
     or to_regprocedure('public.week_prices_on()') is null or to_regprocedure('public.week_start(timestamp with time zone)') is null then
    raise exception '0607 refuses: 0599 (the news comes a day ahead, and Saturday has a rumour) is not whole in this world';
  end if;
  if public.wc('week_rumour_enabled') is distinct from 'false'::jsonb then
    raise exception '0607 refuses: the switch week_rumour_enabled is % and not false: the rumour is lit. Put it out, let its lines run out, then run this file', public.wc('week_rumour_enabled');
  end if;
  if exists (select 1 from public.price_weeks w where w.rumours is not null)
     or exists (select 1 from public.world_news n where n.kind = any (c_kinds)) then
    raise exception '0607 refuses: a rumour stands (% week(s) carry one, % news row(s) are of a rumour kind): this file removes only a rumour that was never told',
      (select count(*) from public.price_weeks w where w.rumours is not null), (select count(*) from public.world_news n where n.kind = any (c_kinds));
  end if;

  -- ── 1. THE PRE-IMAGE ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_gone) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c where c.key <> all (c_knobs);
  select md5(string_agg(to_jsonb(k)::text, ',' order by k.kind)) into v_kinds_before from public.news_kinds k where k.kind <> all (c_kinds);
  select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' order by a.attnum)
    into v_cols_before from pg_attribute a
   where a.attrelid = 'public.price_weeks'::regclass and a.attnum > 0 and not a.attisdropped and a.attname <> 'rumours';

  -- ── 2. THE HUNKS (each once in the live body, and reversing): 0599's rumour hunks, backwards ──
  create temp table hunks_0607 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0607 values
  ('public.week_turn(timestamp with time zone)', 1,
$h$  if exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week) then
    return public.week_rumour(p_now);   -- 0599: nothing to turn: Saturday's rumour, told once a week at its hour (dark, or not its hour: null)
  end if;
  if not pg_try_advisory_xact_lock(hashtext('byeharu-voyage:week-turn')) then$h$,
$h$  if exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week) then
    return null;
  end if;
  if not pg_try_advisory_xact_lock(hashtext('byeharu-voyage:week-turn')) then$h$),
  ('public.week_turn(timestamp with time zone)', 2,
$h$  perform public.week_rumour_close(v_week);   -- 0599: whether last week's rumours held, against the list just written (dark: nothing)
  return jsonb_build_object('turned', true, 'week', v_week, 'rows', v_n, 'news', v_news);$h$,
$h$  return jsonb_build_object('turned', true, 'week', v_week, 'rows', v_n, 'news', v_news);$h$),
  ('world.week_news()', 1,
$h$  -- 0576, 0599: THE WEEK'S NEWS for the list standing now, in the one shape of a news item. `items`: the WEEK_UP / WEEK_DOWN lines the turn
  -- posted (public.week_turn, 0572), only those in an open square within the cap (the writer's own two tests, asked again: a square can
  -- shut later), at most two, the bigger rise first. `rumours` (0599, lit by week_rumour_enabled): this week's rumour once it is told
  -- (WEEK_RUMOUR, public.week_rumour), else, for week_rumour_result_hours after the turn, how last week's turned out (WEEK_RUMOUR_HELD,
  -- WEEK_RUMOUR_FAILED, public.week_rumour_close); at most two, in an order that says nothing of their strength. `rumour_at`: when this
  -- week's rumour is told. {on (the weekly list is lit), week (the list's week, null with none), items, rumours, rumour_at}.
  -- Dark, or no list standing: items [], rumours [], rumour_at null. Reads; writes nothing.
  select jsonb_build_object('on', public.week_prices_on(), 'week', w.week_start, 'items', coalesce(w.items, '[]'::jsonb),
                            'rumours', coalesce(w.rumours, '[]'::jsonb), 'rumour_at', w.rumour_at)$h$,
$h$  -- 0576: THE WEEK'S NEWS: the WEEK_UP / WEEK_DOWN lines the turn posted (public.week_turn, 0572) for the list standing now, in the one shape of a
  -- news item, and only those in an open square within the cap (the writer's own two tests, asked again: a square can shut later). {on (the weekly list is lit), week (the list's week, null with none), items (at most two, the bigger rise first)}.
  -- Dark, or no list standing, or the first list (no previous one to move from): items []. Reads; writes nothing.
  select jsonb_build_object('on', public.week_prices_on(), 'week', w.week_start, 'items', coalesce(w.items, '[]'::jsonb))$h$),
  ('world.week_news()', 2,
$h$                 and abs(coalesce((n.detail ->> 'pct')::numeric, 0)) <= public.wc_num('week_news_cap_pct')) as items,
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
        from public.price_weeks pw$h$,
$h$                 and abs(coalesce((n.detail ->> 'pct')::numeric, 0)) <= public.wc_num('week_news_cap_pct')) as items
        from public.price_weeks pw$h$);

  for v_h in select h.fn from hunks_0607 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0607 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0607 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0607 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0607 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0607 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;
  -- THE TURN AND THE WEEK'S NEWS ARE, BYTE FOR BYTE, WHAT THEY WERE BEFORE 0599
  for v_i in 1 .. cardinality(c_hunked) loop
    if md5(replace(pg_get_functiondef(c_hunked[v_i]::regprocedure), E'\r', '')) <> c_md5[v_i] then
      raise exception '0607 self-assert FAIL: % is not the body it was before 0599 (md5 %, wanted %)', c_hunked[v_i],
        md5(replace(pg_get_functiondef(c_hunked[v_i]::regprocedure), E'\r', '')), c_md5[v_i];
    end if;
  end loop;

  -- ── 3. THE FUNCTIONS, THE KNOBS, THE KINDS ──
  drop function public.week_rumour(timestamptz);
  drop function public.week_rumour_close(timestamptz);
  drop function public.week_rumour_at(timestamptz);
  drop function public.week_rumour_on();
  delete from public.world_config c where c.key = any (c_knobs);
  get diagnostics v_n = row_count;
  if v_n <> cardinality(c_knobs) then
    raise exception '0607 self-assert FAIL: % knobs deleted, not %', v_n, cardinality(c_knobs);
  end if;
  delete from public.news_kinds k where k.kind = any (c_kinds);
  get diagnostics v_n = row_count;
  if v_n <> cardinality(c_kinds) then
    raise exception '0607 self-assert FAIL: % news kinds deleted, not %', v_n, cardinality(c_kinds);
  end if;

  -- ── 4. THE COLUMN: dropped only if nothing else reads it (it is null in every row: the guard) ──
  select (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname not in ('pg_catalog', 'information_schema') and p.prokind in ('f', 'p') and p.prosrc ~* 'rumours')
       + (select count(*) from pg_depend d
           where d.refclassid = 'pg_class'::regclass and d.refobjid = 'public.price_weeks'::regclass
             and d.refobjsubid = (select a.attnum from pg_attribute a where a.attrelid = 'public.price_weeks'::regclass and a.attname = 'rumours')
             and d.deptype in ('n', 'a'))
    into v_readers;
  if v_readers = 0 and not exists (select 1 from public.price_weeks w where w.rumours is not null) then
    alter table public.price_weeks drop column rumours;
    v_dropped := true;
    v_note := 'public.price_weeks.rumours dropped (null in every row, read by nothing)';
  else
    v_note := format('public.price_weeks.rumours LEFT: %s thing(s) still read it', v_readers);
  end if;

  -- ── 5. THE PROBE (rolled back by a raised sentinel; it lights and writes only inside itself) ──
  begin
    v_r := world.week_news();
    if (select array_agg(k order by k) from jsonb_object_keys(v_r) k) <> array['items', 'on', 'week'] then
      raise exception '0607 self-assert FAIL: world.week_news does not answer {on, week, items} and nothing else: %', v_r;
    end if;
    v_week := public.week_start(now());
    if (public.week_prices_on() and exists (select 1 from public.price_weeks w where w.ended_at is null and w.week_start >= v_week))
       or (not public.week_prices_on() and not exists (select 1 from public.price_weeks w where w.ended_at is null)) then
      -- NOTHING TO TURN (a list of this week stands, or the list is dark and none stands): the turn's own first tests answer null.
      -- 0599 asked the rumour here; before it, and now, the answer is null and no week is written.
      select count(*) into v_n from public.price_weeks;
      if public.week_turn(now()) is not null or (select count(*) from public.price_weeks) <> v_n then
        raise exception '0607 self-assert FAIL: with nothing to turn public.week_turn answered or wrote a week';
      end if;
      v_note := v_note || '; probe: nothing to turn, the turn answers null';
    else
      v_note := v_note || '; probe: a turn is due in this world, the turn was not called';
    end if;
    if not public.week_prices_on() and not exists (select 1 from public.price_weeks) then
      -- A WORLD WITH NO LIST (the chain's own; never production, where a list has stood since 2026-12-14): light it and turn once.
      update public.world_config set value = 'true'::jsonb where key = 'week_prices_enabled';
      select count(*) into v_rows from public.port_goods;
      v_r := public.week_turn(now());
      if (v_r ->> 'turned')::boolean is not true or (v_r ->> 'rows')::int <> v_rows or v_r -> 'news' <> '[]'::jsonb
         or (v_r ->> 'week')::timestamptz <> v_week
         or (select count(*) from public.price_weeks w where w.ended_at is null and w.week_start = v_week and w.pairs = v_rows and w.news = '[]'::jsonb) <> 1
         or (select count(*) from public.price_weeks) <> 1
         or exists (select 1 from public.port_goods pg where pg.list_mid is null or pg.list_mid <= 0)
         or public.week_turn(now()) is not null
         or world.week_news() <> jsonb_build_object('on', true, 'week', v_week, 'items', '[]'::jsonb) then
        raise exception '0607 self-assert FAIL: a first list was not turned as before 0599: % / %', v_r, world.week_news();
      end if;
      v_note := v_note || format('; a first list turned: %s rows listed, one week, no news, the second call null', v_rows);
    end if;
    raise exception using errcode = 'ZX607', message = 'PROBE_ROLLBACK_0607';
  exception when sqlstate 'ZX607' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0607 self-assert FAIL: the probe did not run to its end';
  end if;

  -- ── 6. THE SELF-ASSERT: the catalog, the grants, the knobs, the kinds, the column ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_fn_before then
    raise exception '0607 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0607 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if exists (select 1 from unnest(c_gone) u(q) where to_regprocedure(u.q) is not null)
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname in ('public', 'cmd', 'world', 'voyage') and (p.proname ~* 'rumour' or p.prosrc ~* 'rumour'))
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0607 self-assert FAIL: a rumour function is left, or a function of the game still names the rumour: %',
      (select string_agg(p.oid::regprocedure::text, ', ') from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'cmd', 'world', 'voyage') and (p.proname ~* 'rumour' or p.prosrc ~* 'rumour'));
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before
     or exists (select 1 from public.world_config c where c.key ~* 'rumour') then
    raise exception '0607 self-assert FAIL: a rumour knob is left, or another knob moved';
  end if;
  if (select md5(string_agg(to_jsonb(k)::text, ',' order by k.kind)) from public.news_kinds k) <> v_kinds_before
     or exists (select 1 from public.news_kinds k where k.kind ~* 'rumour') then
    raise exception '0607 self-assert FAIL: a rumour news kind is left, or another kind moved';
  end if;
  if (select string_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) || ':' || a.attnotnull::text, ',' order by a.attnum)
        from pg_attribute a where a.attrelid = 'public.price_weeks'::regclass and a.attnum > 0 and not a.attisdropped and a.attname <> 'rumours') <> v_cols_before
     or v_dropped is distinct from not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'price_weeks' and c.column_name = 'rumours') then
    raise exception '0607 self-assert FAIL: public.price_weeks'' other columns moved, or the rumours column is not as this file says';
  end if;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0607 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0607 self-assert ok: SATURDAY''S RUMOUR GOES. 4 hunks once each and reversing; public.week_turn and world.week_news are byte for byte the bodies before 0599 (md5 % and %); grants and volatility unmoved; no other function moved; 4 functions dropped, 4 knobs and 3 news kinds deleted, no other knob or kind moved; %; % ms.',
    c_md5[1], c_md5[2], v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0607;
end $m$;
