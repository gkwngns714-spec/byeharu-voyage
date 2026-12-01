-- ═══════════════════════════════════════════════════════════════════════════════
-- 0539 - A RUN SAYS ITS UPKEEP  (the HQ board serves what a trade card's run costs and how; no switch, no knob, no table)
-- ═══════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-01: "Best move ... should also show more info, how much gold one gain, the maintenance fee and all." #888 drew the gold
--   and left OPEN: a Best moves card shows no upkeep, because world.hq_board served `profit` and `needs.cost` and nothing of the run's costs.
-- THE ONE AUTHORITY: Assign's own figures. world.actions prices a run's SALE as world.quote(sale harbour, good, units, 'sell').total, and its
--   costs on the way there as that sale less the buy less the card's `profit` (`cost.total`, 0496); the tax is public.profit_tax of the gain, as
--   public.sale_fit works it out. The board asks the same quote and the same tax of the same card (a good of world.best_sales, cut by public.cards_fit),
--   and states the same residual. No formula is added: a cut card is priced for its cut units by the same quote.
-- WHAT: public.hq_board_for gives each TRADE move a `costs` {sale, tax, fees, upkeep}, whole coin: upkeep = sale - buy (needs.cost) - profit (the
--   trip THERE, as `profit` is; Assign's own Upkeep, `cost.total`, adds the sail back for a run that repeats); tax = the profit tax; fees = upkeep
--   less tax: the crew's wages, the supplies and the dock fees together. THE SPLIT OF `fees` into wages, supplies and dock fees is NOT served: world.best_sales
--   keeps only the totals of its sell row (world.board_sell has them, 0361) and Assign states the way there as one figure too. Left open (the lead).
-- NOT CHANGED: every knob and switch, every other function, every other answer; the shape of every client read but the one new key.
-- THE HUNKS (1: hq_board_for; once in the live body, reverses). NEW: none.
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: CREATE OR REPLACE x1. COST: two cheap reads (a quote, a tax) for each trade card the board shows (at most 12). BUDGET: statement_timeout 45 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward): a migration reversing the hunk (the pre-image is in this file).
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the grants, volatility, definer, search path and owner of the two bodies
--   unmoved; no knob moved. Proof 246 plays it on the pinned market (the board, a cut card, Assign's own figure).
-- news: none (the board's card shows more; nothing a player must be told).
-- VERSION: 0539 (after 0537; 0538 is #886's, not yet deployed).
-- ═══════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.hq_board_for(uuid)'];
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
begin
  perform set_config('statement_timeout', '45s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_hunked) f where to_regprocedure(f) is null) then
    raise exception '0539 refuses: public.hq_board_for (0480) is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0539 (fn text primary key, def text) on commit drop;
  insert into pre_0539 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE HUNKS ──
  create temp table hunks_0539 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0539 values
  ('public.hq_board_for(uuid)', 1,
$h$                                    'basis', s.e->>'basis'),
$h$,
$h$                                    'basis', s.e->>'basis'),
        -- 0539: WHAT THE RUN COSTS, from Assign's own figures (world.actions): the sale is the quote of the card's units at its sale harbour, the
        -- tax is public.profit_tax of the gain (as public.sale_fit works it out), the upkeep the sale less the buy less `profit` (`cost.total`'s
        -- way there), fees what is left of it after the tax. None when the quote cannot take the units.
        'costs', (select jsonb_build_object('sale', round(k.g), 'tax', round(k.t), 'upkeep', round(k.g - k.c - s.profit),
                                            'fees', round(k.g - k.c - s.profit) - round(k.t))
                    from (select q.total as g, coalesce((s.e->>'cost')::numeric, 0) as c,
                                 coalesce(public.profit_tax(d.id, q.total - coalesce((s.e->>'cost')::numeric, 0), p_player), 0) as t
                            from (select p.id from public.ports p where p.code = s.e->>'port' and p.kind = 'HARBOUR') d
                            cross join (select gd.id from public.goods gd where gd.code = s.e->>'good') gg
                            cross join lateral world.quote(d.id, gg.id, (s.e->>'units')::numeric, 'sell', null, f.id) q
                           where q.units >= (s.e->>'units')::numeric) k),
$h$);

  for x in select distinct h.fn from hunks_0539 h loop
    v_pre := (select p.def from pre_0539 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0539 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0539 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0539 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0539 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0539 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 3. THE SELF-ASSERT: the catalog ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_fn_before then
    raise exception '0539 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0539 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0539 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0539 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0539 self-assert ok: A RUN SAYS ITS UPKEEP. One hunk once and reversing (public.hq_board_for); no other function, grant or knob moved. % ms.',
    round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0539;
  drop table pre_0539;
end $m$;
