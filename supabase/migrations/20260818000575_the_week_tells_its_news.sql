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
-- THE HUNKS: public.client_rpc_entry_points x1 (one row for world.week_news).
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
  c_hunked constant text[] := array['public.client_rpc_entry_points()'];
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
begin
  perform set_config('statement_timeout', '30s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('world.week_news()') is not null then
    raise exception '0575 refuses: it has been applied once';
  end if;
  if to_regprocedure('public.week_prices_on()') is null or to_regclass('public.price_weeks') is null
     or to_regprocedure('public.news_item(public.world_news)') is null
     or to_regprocedure('public.news_post(text,uuid,uuid,uuid,text,text,jsonb)') is null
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

  -- ── 2. THE NEW FUNCTION ──
  execute $f$
create function world.week_news()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0575: THE WEEK'S NEWS: the WEEK_PRICE lines the turn posted (public.week_turn, 0572) for the list standing now, in the one shape of a
  -- news item. {on (the weekly list is lit), week (the list's week, null with none), items (at most two, the bigger rise first)}.
  -- Dark, or no list standing, or the first list (no previous one to move from): items []. Reads; writes nothing.
  select jsonb_build_object('on', public.week_prices_on(), 'week', w.week_start, 'items', coalesce(w.items, '[]'::jsonb))
    from (select 1) o
    left join lateral (
      select pw.week_start,
             (select jsonb_agg(public.news_item(n) order by n.id)
                from public.world_news n
               where n.kind = 'WEEK_PRICE' and n.id in (select e::bigint from jsonb_array_elements_text(pw.news) e)) as items
        from public.price_weeks pw
       where pw.ended_at is null and public.week_prices_on()
       order by pw.week_start desc limit 1) w on true
$body$
  $f$;
  revoke all on function world.week_news() from public, anon;
  grant execute on function world.week_news() to authenticated;
  comment on function world.week_news() is
    '0575: the news lines of the weekly price turn standing now (kind WEEK_PRICE, the turn''s own rows, at most two), in the shape of a news item: {on, week, items}. A read; authenticated; asked when the game opens and when the week turns.';

  -- ── 3. THE HUNK ──
  create temp table hunks_0575 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0575 values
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

    -- LIT with a list standing whose news is two posted lines (the standing list's row, if the world has one, is made to say so here)
    update public.world_config set value = 'true'::jsonb where key = 'week_prices_enabled';
    v_id1 := public.news_post('WEEK_PRICE', v_lis, v_good, null, null, 'probe0575:up',
               jsonb_build_object('words', jsonb_build_object('good', public.news_good(v_good), 'city', public.news_place(v_lis), 'p', '+38%'),
                                  'before', 10, 'after', 13.8, 'pct', 38));
    v_id2 := public.news_post('WEEK_PRICE', v_lis, v_good, null, null, 'probe0575:down',
               jsonb_build_object('words', jsonb_build_object('good', public.news_good(v_good), 'city', public.news_place(v_lis), 'p', '-20%'),
                                  'before', 10, 'after', 8, 'pct', -20));
    if v_id1 is null or v_id2 is null then
      raise exception '0575 self-assert FAIL: the probe could not post its news';
    end if;
    if exists (select 1 from public.price_weeks w where w.ended_at is null) then
      update public.price_weeks w set news = jsonb_build_array(v_id1, v_id2) where w.ended_at is null;
    else
      insert into public.price_weeks (week_start, turned_at, ended_at, pairs, news)
      values (public.week_start(now()), now(), null, 1, jsonb_build_array(v_id1, v_id2));
    end if;
    v_r := world.week_news();
    if (v_r ->> 'on')::boolean is not true or jsonb_array_length(v_r -> 'items') <> 2
       or (v_r -> 'items' -> 0 ->> 'id')::bigint <> v_id1 or (v_r -> 'items' -> 1 ->> 'id')::bigint <> v_id2
       or v_r -> 'items' -> 0 ->> 'kind' <> 'WEEK_PRICE' or v_r -> 'items' -> 0 ->> 'en' <> 'This week: {good} {p} · {city}'
       or v_r #>> '{items,0,detail,words,p}' <> '+38%' or v_r #>> '{items,1,detail,words,p}' <> '-20%'
       or (v_r ->> 'week')::timestamptz <> (select w.week_start from public.price_weeks w where w.ended_at is null) then
      raise exception '0575 self-assert FAIL: lit, the read does not carry the standing list''s two lines: %', v_r;
    end if;

    -- the list's news empty: no lines
    update public.price_weeks w set news = '[]'::jsonb where w.ended_at is null;
    v_r := world.week_news();
    if (v_r ->> 'on')::boolean is not true or jsonb_array_length(v_r -> 'items') <> 0 then
      raise exception '0575 self-assert FAIL: a list with no news reads lines: %', v_r;
    end if;
    v_note := 'dark {on: false, items: []}; lit with a list standing, its two posted lines in the news shape with their words; an empty week none';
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
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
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
