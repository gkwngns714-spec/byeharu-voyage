-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (nothing moves until the week's turn; the turn's own news tells the week's prices)
-- 0611 - A FULL SHELF IS NOT GIVEN AWAY  (two knobs new, three functions new, public.week_turn cut by six hunks; no table, no cron job)
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE FINDING (production, read only by the lead, 2026-12-28; scripts/ops/harness/money-pace/prod-gaps.sql): of the 225 pairs of
--   open harbours a minute apart, 38 list a good at 1.5 times or more and 18 at 2 times or more (the widest 6.65: port wine 10.8 in
--   Cadiz, 71.7 in Sanlucar). The buy rows of the widest are home shelves holding 8 to 144 times their depth, listed at a quarter of
--   the good's base value: world.mid_from_terms' band stops the banded product at price_band_lo (0.35) and the glut then takes up to
--   glut_max (0.3) off it: 0.35 x 0.7 = 0.245. One such hop doubles a new company's purse in a minute, every minute, all week.
-- THE CAUSE, MENDED AT THE TURN: AN OVERFULL SHELF IS EMPTIED TO week_shelf_over (2) TIMES ITS DEPTH. The goods are real (port wine
--   at Cadiz: depth 1,308, about 142,000 units on the shelf). Three writers add to a shelf (a sale at the quay, pirates' stowed loot,
--   a round's spoils); the day's restock stops at the depth; and NOTHING lowered a shelf that stood over it (public.depth_stock, 0263),
--   so what is sold into a home shelf stays for ever. Now the turn's own write of each market row (the one UPDATE that takes the
--   list) also sets its stock to public.week_shelf: a shelf over week_shelf_over x its depth falls to that; any other is as it was.
--   The list is taken from the emptied shelf. No second pass, nothing between turns. 0: no shelf is emptied.
--   0263'S REASON STANDS: 0263 keeps an overfull shelf when the DEPTH is re-set (a city's investment moved its max): a re-set of the
--   max must not make or destroy goods. That is untouched (public.depth_stock is not cut). This is a second, stated event: once a
--   week the market's own surplus over twice its depth spoils. Coin is not touched (the closed economy counts coin; goods are made
--   by the restock and now also end). ONLY public.port_goods.stock is written: no hold, no Storage, no stake, no job lot (proof 305).
-- THE RULE: AT THE WEEK'S TURN A ROW IS LISTED NO LOWER THAN week_list_floor (0.65) OF ITS OWN VALUE, the good's base value (with a
--   premium good's lift) times the row's haul. One place: public.week_list_mid, asked by the one writer of the list
--   (public.week_turn) for the list and for the turn's news figure. 0 or less: no floor (the list as before 0611).
-- WHY THIS FORM AND NOT price_band_lo: (1) THE STANDING WEEK'S LIST MUST NOT MOVE (prices are promised until Monday 4 January 00:00
--   Korean time). price_band_lo is read live by every reader of the hidden price (world.mid_terms, world.good_mids, world.cargo,
--   public.price_path: a row with no list, the outlook, "why this price"); this knob is read by NOTHING but the turn, so until the
--   turn runs no price, quote or sale reads it (asserted: the list and the other functions are unmoved by this file). (2) the band is
--   applied BEFORE the glut and the haul, so a floor there still lets a glutted shelf list at 0.7 of it.
-- WHAT IT DOES TO THE 25 WIDEST PAIRS READ ON PRODUCTION (the same rows, the buy row lifted to 0.65 of base where it stood lower):
--   6.65 -> 2.51, 5.87 -> 2.28, 5.61 -> 2.18, 5.29 -> 2.00, 3.20 -> 1.22, 3.12 -> 2.11, 3.10 -> 1.77, 3.09 -> 1.68, 3.05 -> 1.15.
--   A find of 1.5 to 2.5 times stays; 3 to 6 times goes. Docs: docs/dev-log/2026-12-28-a-full-shelf-is-not-given-away.md.
-- NOT CHANGED: world.mid_from_terms, price_band_lo / price_band_hi, the hidden market (stock, glut, drift), every reader of a price,
--   every sale; what a city pays is still its list (a floored row pays more for a good it is full of: see the dev-log's risks).
-- ROWS: two world_config rows. At rest nothing; at the week's turn the same one UPDATE of the list as before (no new statement).
--   budget: no table, no index, no cron job, no autovacuum or fillfactor setting.
-- LOCKS: CREATE FUNCTION x2, CREATE OR REPLACE x1; lock_timeout 5 s.
-- ROLLBACK (forward): update public.world_config set value = '0'::jsonb where key in ('week_list_floor', 'week_shelf_over');   (the next turn as before)
-- SELF-ASSERT: six hunks once and reversing; no other function, no other world_config row, NO LISTED PRICE AND NO STOCK moved by this file;
--   the rule's arithmetic (a row under the floor is lifted to it, a row over it is its own figure, the knob at 0 is no floor).
-- VERSION: 0611 (leans on 0572).
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_floor constant numeric := 0.65;
  c_cut   constant text := 'public.week_turn(timestamptz)';
  c_over  constant numeric := 2;
  c_new   constant text[] := array['public.week_list_floor()', 'public.week_list_mid(numeric,numeric,numeric,numeric)', 'public.week_shelf(numeric,numeric,numeric)'];
  v_t0    timestamptz := clock_timestamp();
  v_pre   text;
  v_def   text;
  v_old   text;
  v_new   text;
  v_n     int;
  v_fn    text;
  v_cfg   text;
  v_list  text;
begin
  perform set_config('statement_timeout', '300s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_new) u(q) where to_regprocedure(u.q) is not null)
     or exists (select 1 from public.world_config c where c.key in ('week_list_floor', 'week_shelf_over')) then
    raise exception '0611 refuses: it has been applied once';
  end if;
  if to_regprocedure(c_cut) is null or to_regprocedure('public.wc_num(text)') is null
     or not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'port_goods' and c.column_name = 'list_mid') then
    raise exception '0611 refuses: the week''s list (0572) is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES: the body, every other function, every knob, and THE LIST AS IT STANDS ──
  v_pre := replace(pg_get_functiondef(c_cut::regprocedure), E'\r', '');
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p') and p.oid <> c_cut::regprocedure::oid;
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg from public.world_config c;
  select md5(coalesce(sum(hashtextextended(pg.port_id::text || pg.good_id::text || coalesce(pg.list_mid::text, '-') || ':' || pg.stock::text, 0))::text, '')) || ':' || count(pg.list_mid)
    into v_list from public.port_goods pg;

  -- ── 2. THE KNOB AND THE RULE ──
  insert into public.world_config (key, value, description) values
    ('week_list_floor', to_jsonb(c_floor),
     '0611: at the week''s turn (public.week_turn, the one writer of port_goods.list_mid) a row is listed no lower than this share of its own value (the good''s base value, with a premium good''s lift, times the row''s haul). Read by the turn alone: a change takes effect at the next turn, never inside a running week. 0 or less: no floor (the list as before 0611).'),
    ('week_shelf_over', to_jsonb(c_over),
     '0611: at the week''s turn a market shelf (port_goods.stock) that stands over this many times its depth (stock_target) is emptied to it, in the turn''s own write of the row, before its price is listed. The market''s own goods only. Read by the turn alone. 0 or less: no shelf is emptied (as before 0611).');

  execute $f$
create function public.week_list_floor()
returns numeric
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0611: THE SHARE OF ITS OWN VALUE A ROW IS LISTED AT, AT LEAST (world_config week_list_floor), read once a turn. 0: no floor.
  select greatest(coalesce(public.wc_num('week_list_floor'), 0), 0)
$body$
  $f$;
  execute $f$
create function public.week_list_mid(p_mid numeric, p_base numeric, p_haul numeric, p_floor numeric)
returns numeric
language sql
immutable
parallel safe
as $body$
  -- 0611: THE FIGURE THE WEEK'S LIST TAKES FOR A ROW: its hidden price (world.mid_from_terms), and no lower than p_floor of its own
  -- value (p_base, the good's base value with a premium good's lift, times p_haul, the row's haul), at the list's four decimals.
  -- No floor (null, 0 or less), or a row with no value: the hidden price as it is.
  select case when coalesce(p_floor, 0) <= 0 or p_base is null or p_mid is null then p_mid
              else greatest(p_mid, round(p_base * coalesce(p_haul, 1) * p_floor, 4)) end
$body$
  $f$;
  execute $f$
create function public.week_shelf(p_stock numeric, p_depth numeric, p_over numeric)
returns numeric
language sql
immutable
parallel safe
as $body$
  -- 0611: WHAT STANDS ON A MARKET SHELF AFTER THE WEEK'S TURN: a shelf over p_over times its depth is emptied to that (at the column's
  -- two decimals); any other, and every shelf with no multiple (null, 0 or less) or no depth, is as it was.
  select case when coalesce(p_over, 0) <= 0 or p_depth is null or p_stock is null or p_stock <= p_depth * p_over then p_stock
              else round(p_depth * p_over, 2) end
$body$
  $f$;
  revoke all on function public.week_shelf(numeric, numeric, numeric) from public, anon, authenticated;
  revoke all on function public.week_list_floor() from public, anon, authenticated;
  revoke all on function public.week_list_mid(numeric, numeric, numeric, numeric) from public, anon, authenticated;

  create temp table hunks_0611 (ord int, old text, new text) on commit drop;
  insert into hunks_0611 values
  (1,
$h$             public.wc_num('price_band_lo') as blo, public.wc_num('price_band_hi') as bhi
    ), m as materialized ($h$,
$h$             public.wc_num('price_band_lo') as blo, public.wc_num('price_band_hi') as bhi,
             public.week_list_floor() as wfl, public.wc_num('week_shelf_over') as wso   -- 0611: the list's floor and the shelf's most, so the news tells the list's own figure
    ), m as materialized ($h$),
  (2,
$h$             world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else k.lift end,
                                  pg.affinity, pg.demand, pg.haul, pg.glut, pg.stock_target, pg.stock, pg.drift,
                                  pg.season_mod, p.dev_commerce, k.e, k.dd, k.blo, k.bhi) as now$h$,
$h$             public.week_list_mid(world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else k.lift end,
                                  pg.affinity, pg.demand, pg.haul, pg.glut, pg.stock_target, public.week_shelf(pg.stock, pg.stock_target, k.wso), pg.drift,
                                  pg.season_mod, p.dev_commerce, k.e, k.dd, k.blo, k.bhi),
                                  g.base_value * case when g.premium_port_id is null then 1 else k.lift end, pg.haul, k.wfl) as now$h$),
  (3,
$h$           public.wc_num('price_band_lo') as blo, public.wc_num('price_band_hi') as bhi
  )
  update public.port_goods pg$h$,
$h$           public.wc_num('price_band_lo') as blo, public.wc_num('price_band_hi') as bhi,
           public.week_list_floor() as wfl, public.wc_num('week_shelf_over') as wso   -- 0611: A FULL SHELF IS NOT GIVEN AWAY: the floor and the shelf's most, read once a turn and by nothing else
  )
  update public.port_goods pg$h$),
  (4,
$h$     set list_mid = world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else k.lift end,$h$,
$h$     set stock = public.week_shelf(pg.stock, pg.stock_target, k.wso),   -- 0611: an overfull shelf is emptied, in this one write
         list_mid = public.week_list_mid(world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else k.lift end,$h$),
  (6,
$h$                                         pg.affinity, pg.demand, pg.haul, pg.glut, pg.stock_target, pg.stock, pg.drift,$h$,
$h$                                         pg.affinity, pg.demand, pg.haul, pg.glut, pg.stock_target, public.week_shelf(pg.stock, pg.stock_target, k.wso), pg.drift,$h$),
  (5,
$h$                                         pg.season_mod, p.dev_commerce, k.e, k.dd, k.blo, k.bhi)
    from public.goods g, public.ports p, k$h$,
$h$                                         pg.season_mod, p.dev_commerce, k.e, k.dd, k.blo, k.bhi),
                                         g.base_value * case when g.premium_port_id is null then 1 else k.lift end, pg.haul, k.wfl)
    from public.goods g, public.ports p, k$h$);

  v_def := v_pre;
  for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0611 h order by h.ord loop
    if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
      raise exception '0611 self-assert FAIL: hunk % of public.week_turn occurs % time(s), not once: the deployed body is not what this file was written against', v_n,
        (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
    end if;
    v_def := replace(v_def, v_old, v_new);
  end loop;
  execute v_def;
  v_def := replace(pg_get_functiondef(c_cut::regprocedure), E'\r', '');
  for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0611 h order by h.ord desc loop
    if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
      raise exception '0611 self-assert FAIL: hunk % is not in the new body once', v_n;
    end if;
    v_def := replace(v_def, v_new, v_old);
  end loop;
  if v_def <> v_pre then
    raise exception '0611 self-assert FAIL: public.week_turn does not reverse to its pre-image';
  end if;

  -- ── 3. NOTHING ELSE MOVED, AND NO LISTED PRICE DID ──
  if v_fn is distinct from (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
                              from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                             where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
                               and p.oid <> all (array[c_cut::regprocedure::oid] || array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) then
    raise exception '0611 self-assert FAIL: a function this file does not name moved';
  end if;
  if v_cfg is distinct from (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c where c.key not in ('week_list_floor', 'week_shelf_over'))
     or public.week_list_floor() <> c_floor or public.wc_num('week_shelf_over') <> c_over then
    raise exception '0611 self-assert FAIL: a world_config row this file does not name moved, or the floor does not read as written';
  end if;
  if v_list is distinct from (select md5(coalesce(sum(hashtextextended(pg.port_id::text || pg.good_id::text || coalesce(pg.list_mid::text, '-') || ':' || pg.stock::text, 0))::text, '')) || ':' || count(pg.list_mid) from public.port_goods pg) then
    raise exception '0611 self-assert FAIL: a listed price or a shelf''s stock moved inside the running week';
  end if;
  -- no reader of a price names the knob or the rule: only the turn does
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
                and (p.prosrc like '%week_list_floor%' or p.prosrc like '%week_list_mid%' or p.prosrc like '%week_shelf%')
                and p.oid <> all (array[c_cut::regprocedure::oid] || array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) then
    raise exception '0611 self-assert FAIL: a function other than the week''s turn reads the list''s floor';
  end if;
  if has_function_privilege('authenticated', 'public.week_list_floor()', 'execute') or has_function_privilege('anon', 'public.week_list_mid(numeric,numeric,numeric,numeric)', 'execute') then
    raise exception '0611 self-assert FAIL: a new function is open to a client role';
  end if;
  -- the rule's arithmetic: port wine at Cadiz as read on production (base 44, listed 10.8): lifted to 0.65 of 44; a row over the floor
  -- its own figure; a haul of 2 doubles the floor; the knob at 0, a null floor and a row with no value: the hidden price
  if public.week_list_mid(10.8, 44, 1, c_floor) <> round(44 * c_floor, 4) or public.week_list_mid(71.7, 44, 1, c_floor) <> 71.7
     or public.week_list_mid(10.8, 44, 2, c_floor) <> round(88 * c_floor, 4) or public.week_list_mid(10.8, 44, null, c_floor) <> round(44 * c_floor, 4)
     or public.week_list_mid(10.8, 44, 1, 0) <> 10.8 or public.week_list_mid(10.8, 44, 1, null) <> 10.8 or public.week_list_mid(10.8, null, 1, c_floor) <> 10.8
     or public.week_list_mid(null, 44, 1, c_floor) is not null
     or public.week_shelf(142114, 1308, c_over) <> 1308 * c_over or public.week_shelf(2616, 1308, c_over) <> 2616 or public.week_shelf(900, 1308, c_over) <> 900
     or public.week_shelf(142114, 1308, 0) <> 142114 or public.week_shelf(142114, 1308, null) <> 142114 or public.week_shelf(142114, null, c_over) <> 142114 then
    raise exception '0611 self-assert FAIL: the rule does not read as written';
  end if;
  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0611 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0611 self-assert ok: A FULL SHELF IS NOT GIVEN AWAY. week_list_floor % and week_shelf_over % (new), read by public.week_turn alone: six hunks once and reversing; no other function or knob moved; no listed price and no stock moved (% rows listed); at the next turn a shelf over % times its depth is emptied to it and a row listed under % of its value is lifted to it. % ms.',
    c_floor, c_over, split_part(v_list, ':', 2), c_over, c_floor, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
