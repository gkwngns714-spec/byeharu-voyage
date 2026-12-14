-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (it serves the news 0572 already posts: kind WEEK_PRICE)
-- 0575 - THE WEEK TELLS ITS NEWS  (one read; no switch, no knob, no table, no cron job, no column, nothing written)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-14: R2's two missing parts: "with each weekly price turn, one or two short news lines that explain a real price
--   move of that week", on HQ near My route and on Trade at the port it concerns; and a week-end card (client only: planned against
--   earned, from the ledger world.week_prices already serves).
-- WHAT IS THERE (0572): public.week_turn, at each turn that has a previous list, posts the recorded pair whose list rose most and the
--   one that fell most as two WEEK_PRICE news lines ("This week: {good} {p} · {city}"), from the two lists themselves (the old list
--   against the new one: nothing invented). Their ids are kept in public.price_weeks.news; world.week_prices() serves the ids only.
-- WHAT THIS ADDS: world.week_news() (STABLE, authenticated), the one read of those lines for the list standing now:
--   {on, week, items}. `items` are the standing week's WEEK_PRICE rows in the one shape of a news item (public.news_item, 0347), so
--   the client words them as it words every headline (src/live/newsWords.ts). Dark (week_prices_enabled false), or no list, or a
--   week with no previous list (the first turn): items []. No second place says what moved: the lines are the turn's own rows.
-- DECIDED BY DEFAULT (the owner may reverse): the lines are the two biggest moves of the list, as 0572 chose them (a cause is not
--   guessed: "Plum +763% · Portsmouth" is the list's own figure); HQ shows both, Trade shows the one at the city in hand.
-- CORRECTION 2026-12-14 (the coordinator): lines name only ports in OPEN squares, and read plainly, not as single-pair outliers.
--   WRITER (public.week_turn, hunks): a candidate pair is a good a harbour in an OPEN square lists and has in stock
--   (not public.square_shut(public.harbour_square(port)): the squares are the one rule, 0570/0573, not re-derived), and its list move is
--   between world_config week_news_min_pct (10) and week_news_cap_pct (60), decided by default: a bigger jump is a single pair gone wild
--   ("Plum +763%") and is left out, never clamped, so every figure told is the list's own. The biggest rise and the biggest fall of what
--   is left are the two lines, in two new kinds: WEEK_UP "{good} dear in {city} ({p})" and WEEK_DOWN "{good} cheap in {city} ({p})".
--   READER (world.week_news): the same two tests again at read time (a square can shut after a line was posted; the one standing week's two
--   lines from 0572 are the old kind WEEK_PRICE with outliers, and are left out by the cap), so none of them shows.
-- THE HUNKS: public.client_rpc_entry_points x1 (one row for world.week_news); public.week_turn x4 (the open squares, the cap, the kinds).
-- ROWS: none written, ever. LOAD: a read of one price_weeks row and at most two world_news rows by id; asked when the game opens and
--   when the week turns (never on the beat). budget: none (no table, job, index, fillfactor or autovacuum setting). retention: none.
-- LOCKS: CREATE FUNCTION x1, CREATE OR REPLACE x1 (lock_timeout 5 s). TIME: a second. BUDGET: statement_timeout 30 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED: the client asks world.week_news; an old server has no such function (the lines
--   simply do not show). ROLLBACK (forward): drop the function and reverse the hunk; nothing depends on it.
-- SELF-ASSERT: the hunk once and reversing; no other function or knob moved; the read authenticated alone, registered, STABLE.
--   THE PROBE (rolled back): dark {on: false, items: []}; lit with a list standing whose news is two posted lines, both come
--   back in the news shape with their words; lit with the list's news empty, items [].
-- VERSION: 0575 (prod head 0574; renumber to the prod head + 1 at deploy time if the order changes).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.client_rpc_entry_points()', 'public.week_turn(timestamp with time zone)'];
  c_knobs  constant text[] := array['week_news_min_pct', 'week_news_cap_pct'];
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
  v_lived      boolean := false;
  v_note       text := '';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_good  uuid;
  v_r     jsonb;
  v_id1   bigint;
  v_id2   bigint;
  v_id3   bigint;
begin
  perform set_config('statement_timeout', '30s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('world.week_news()') is not null or exists (select 1 from public.world_config c where c.key = any(c_knobs))
     or exists (select 1 from public.news_kinds k where k.kind in ('WEEK_UP', 'WEEK_DOWN')) then
    raise exception '0575 refuses: it has been applied once';
  end if;
  if to_regprocedure('public.week_prices_on()') is null or to_regclass('public.price_weeks') is null
     or to_regprocedure('public.news_item(public.world_news)') is null
     or to_regprocedure('public.news_post(text,uuid,uuid,uuid,text,text,jsonb)') is null
     or to_regprocedure('public.week_turn(timestamp with time zone)') is null or to_regprocedure('public.square_shut(text)') is null
     or to_regprocedure('public.harbour_square(uuid)') is null or to_regclass('public.map_squares') is null
     or not exists (select 1 from public.news_kinds k where k.kind = 'WEEK_PRICE') or v_lis is null then
    raise exception '0575 refuses: the weekly list (0572), the news (0347) or Lisbon is not in this world';
  end if;
  select pg.good_id into v_good from public.port_goods pg where pg.port_id = v_lis order by pg.good_id limit 1;

  -- ── 1. THE PRE-IMAGE ──
  create temp table pre_0575 (fn text primary key, def text) on commit drop;
  insert into pre_0575 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE KNOBS, THE KINDS, THE NEW FUNCTION ──
  insert into public.world_config (key, value, description) values
    ('week_news_min_pct', '10'::jsonb, '0575: the smallest weekly list move (percent) that is news. Decided by default; the owner''s to change.'),
    ('week_news_cap_pct', '60'::jsonb, '0575: the biggest weekly list move (percent) that is told as news; a bigger jump of one pair is left out, never clamped. Decided by default; the owner''s to change.');
  insert into public.news_kinds (kind, importance, scope, en, ko) values
    ('WEEK_UP', 3, 'world', '{good} dear in {city} ({p})', '{good} dear in {city} ({p})'),
    ('WEEK_DOWN', 3, 'world', '{good} cheap in {city} ({p})', '{good} cheap in {city} ({p})');
  execute $f$
create function world.week_news()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0575: THE WEEK'S NEWS: the WEEK_UP / WEEK_DOWN lines the turn posted (public.week_turn, 0572) for the list standing now, in the one shape of a
  -- news item, and only those in an open square within the cap (the writer's own two tests, asked again: a square can shut later). {on (the weekly list is lit), week (the list's week, null with none), items (at most two, the bigger rise first)}.
  -- Dark, or no list standing, or the first list (no previous one to move from): items []. Reads; writes nothing.
  select jsonb_build_object('on', public.week_prices_on(), 'week', w.week_start, 'items', coalesce(w.items, '[]'::jsonb))
    from (select 1) o
    left join lateral (
      select pw.week_start,
             (select jsonb_agg(public.news_item(n) order by n.id)
                from public.world_news n
               where n.kind in ('WEEK_UP', 'WEEK_DOWN', 'WEEK_PRICE') and n.id in (select e::bigint from jsonb_array_elements_text(pw.news) e)
                 and not public.square_shut(public.harbour_square(n.port_id))
                 and abs(coalesce((n.detail ->> 'pct')::numeric, 0)) <= public.wc_num('week_news_cap_pct')) as items
        from public.price_weeks pw
       where pw.ended_at is null and public.week_prices_on()
       order by pw.week_start desc limit 1) w on true
$body$
  $f$;
  revoke all on function world.week_news() from public, anon;
  grant execute on function world.week_news() to authenticated;
  comment on function world.week_news() is
    '0575: the news lines of the weekly price turn standing now (kinds WEEK_UP / WEEK_DOWN, the turn''s own rows, at most two; open squares, within the cap), in the shape of a news item: {on, week, items}. A read; authenticated; asked when the game opens and when the week turns.';

  -- ── 3. THE HUNK ──
  create temp table hunks_0575 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0575 values
  ('public.week_turn(timestamp with time zone)', 1,
$h$       where pr.offered and pg.list_mid > 0$h$,
$h$       where pr.offered and pg.list_mid > 0 and pg.stock > 0
         and not public.square_shut(public.harbour_square(pr.port_id))$h$),
  ('public.week_turn(timestamp with time zone)', 2,
$h$    (select 'up' as dir, m.* from m where m.now > m.was order by m.now / m.was desc, m.port_id, m.good_id limit 1)$h$,
$h$    (select 'up' as dir, m.* from m where m.now > m.was
        and m.now / m.was - 1 between public.wc_num('week_news_min_pct') / 100 and public.wc_num('week_news_cap_pct') / 100
      order by m.now / m.was desc, m.port_id, m.good_id limit 1)$h$),
  ('public.week_turn(timestamp with time zone)', 3,
$h$    (select 'down', m.* from m where m.now < m.was order by m.now / m.was, m.port_id, m.good_id limit 1)$h$,
$h$    (select 'down', m.* from m where m.now < m.was
        and 1 - m.now / m.was between public.wc_num('week_news_min_pct') / 100 and public.wc_num('week_news_cap_pct') / 100
      order by m.now / m.was, m.port_id, m.good_id limit 1)$h$),
  ('public.week_turn(timestamp with time zone)', 4,
$h$    v_id := public.news_post('WEEK_PRICE', x.port_id,$h$,
$h$    v_id := public.news_post(case when x.dir = 'up' then 'WEEK_UP' else 'WEEK_DOWN' end, x.port_id,$h$),
  ('public.client_rpc_entry_points()', 1,
$h$      ('world',       'company_rate',        ''),$h$,
$h$      ('world',       'company_rate',        ''),
      -- 0575: the week's price news, the turn's own lines (reads)
      ('world',       'week_news',           ''),$h$);

  for x in select distinct h.fn from hunks_0575 h loop
    v_pre := (select p.def from pre_0575 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0575 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0575 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0575 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0575 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0575 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 4. THE PROBE (rolled back) ──
  begin
    -- DARK: nothing
    update public.world_config set value = 'false'::jsonb where key = 'week_prices_enabled';
    v_r := world.week_news();
    if v_r <> jsonb_build_object('on', false, 'week', null, 'items', '[]'::jsonb) then
      raise exception '0575 self-assert FAIL: dark, the read is not {on: false, items: []}: %', v_r;
    end if;

    -- LIT with a list standing whose news is three posted lines: a rise and a fall within the cap, and one single-pair jump above it
    update public.world_config set value = 'true'::jsonb where key = 'week_prices_enabled';
    v_id1 := public.news_post('WEEK_UP', v_lis, v_good, null, null, 'probe0575:up',
               jsonb_build_object('words', jsonb_build_object('good', public.news_good(v_good), 'city', public.news_place(v_lis), 'p', '+38%'),
                                  'before', 10, 'after', 13.8, 'pct', 38));
    v_id2 := public.news_post('WEEK_DOWN', v_lis, v_good, null, null, 'probe0575:down',
               jsonb_build_object('words', jsonb_build_object('good', public.news_good(v_good), 'city', public.news_place(v_lis), 'p', '-20%'),
                                  'before', 10, 'after', 8, 'pct', -20));
    v_id3 := public.news_post('WEEK_UP', v_lis, v_good, null, null, 'probe0575:big',
               jsonb_build_object('words', jsonb_build_object('good', public.news_good(v_good), 'city', public.news_place(v_lis), 'p', '+763%'),
                                  'before', 10, 'after', 86.3, 'pct', 763));
    if v_id1 is null or v_id2 is null or v_id3 is null then
      raise exception '0575 self-assert FAIL: the probe could not post its news';
    end if;
    if exists (select 1 from public.price_weeks w where w.ended_at is null) then
      update public.price_weeks w set news = jsonb_build_array(v_id1, v_id2, v_id3) where w.ended_at is null;
    else
      insert into public.price_weeks (week_start, turned_at, ended_at, pairs, news)
      values (public.week_start(now()), now(), null, 1, jsonb_build_array(v_id1, v_id2, v_id3));
    end if;
    v_r := world.week_news();
    if (v_r ->> 'on')::boolean is not true or jsonb_array_length(v_r -> 'items') <> 2
       or (v_r -> 'items' -> 0 ->> 'id')::bigint <> v_id1 or (v_r -> 'items' -> 1 ->> 'id')::bigint <> v_id2
       or v_r -> 'items' -> 0 ->> 'kind' <> 'WEEK_UP' or v_r -> 'items' -> 0 ->> 'en' <> '{good} dear in {city} ({p})'
       or v_r -> 'items' -> 1 ->> 'en' <> '{good} cheap in {city} ({p})'
       or v_r #>> '{items,0,detail,words,p}' <> '+38%' or v_r #>> '{items,1,detail,words,p}' <> '-20%'
       or (v_r ->> 'week')::timestamptz <> (select w.week_start from public.price_weeks w where w.ended_at is null) then
      raise exception '0575 self-assert FAIL: lit, the read does not carry the two lines within the cap (and not the jump above it): %', v_r;
    end if;

    -- a line at a harbour in a shut square is not told (the squares' own test)
    update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
    update public.map_squares set open = false where id = public.harbour_square(v_lis);
    v_r := world.week_news();
    if jsonb_array_length(v_r -> 'items') <> 0 then
      raise exception '0575 self-assert FAIL: a line at a harbour in a shut square is told: %', v_r;
    end if;
    update public.map_squares set open = true where id = public.harbour_square(v_lis);
    if jsonb_array_length(world.week_news() -> 'items') <> 2 then
      raise exception '0575 self-assert FAIL: an open square hides its lines';
    end if;

    -- the list's news empty: no lines
    update public.price_weeks w set news = '[]'::jsonb where w.ended_at is null;
    v_r := world.week_news();
    if (v_r ->> 'on')::boolean is not true or jsonb_array_length(v_r -> 'items') <> 0 then
      raise exception '0575 self-assert FAIL: a list with no news reads lines: %', v_r;
    end if;
    v_note := 'dark {on: false, items: []}; lit, two lines within the cap in the news shape and the jump above it left out; a shut square hides its line; an empty week none';
    raise exception using errcode = 'ZX575', message = 'PROBE_ROLLBACK_0575';
  exception when sqlstate 'ZX575' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.world_news n where n.key like 'probe0575:%') then
    raise exception '0575 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> 'world.week_news()'::regprocedure) <> v_fn_before then
    raise exception '0575 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0575 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if has_function_privilege('anon', 'world.week_news()', 'execute') or not has_function_privilege('authenticated', 'world.week_news()', 'execute')
     or (select count(*) from public.client_rpc_entry_points() e where (e.schema_name, e.function_name) = ('world', 'week_news') and e.fn is not null) <> 1
     or (select p.provolatile from pg_proc p where p.oid = 'world.week_news()'::regprocedure) <> 's'
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0575 self-assert FAIL: world.week_news is not authenticated alone, registered and stable';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c
       where c.key <> all(c_knobs)) <> v_cfg_before
     or (select count(*) from public.world_config c where c.key = any(c_knobs)) <> 2 then
    raise exception '0575 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '20 seconds' then
    raise exception '0575 self-assert FAIL: the file took % (budget 20 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0575 self-assert ok: THE WEEK TELLS ITS NEWS. One hunk once and reversing (public.client_rpc_entry_points); no other function, grant or knob moved. Probe: %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0575;
  drop table pre_0575;
end $m$;
