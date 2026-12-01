-- ═══════════════════════════════════════════════════════════════════════════════
-- 0539 - A RUN SAYS ITS UPKEEP  (the HQ board serves what a trade card's run costs and how; no switch, no knob, no table)
-- ═══════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-01: "Best move ... should also show more info, how much gold one gain, the maintenance fee and all." #888 drew the gold
--   and left OPEN: a Best moves card shows no upkeep, because world.hq_board served `profit` and `needs.cost` and nothing of the run's costs.
-- THE ONE AUTHORITY: a trade card is a good of world.best_sales (world.board_sell: `proceeds`, `cost`, `profit_tax`, `wages`, `supplies`.cost,
--   `dock_fee`; its `profit` IS proceeds - cost - profit_tax - wages - supplies - dock_fee, 0361). Assign's plan (public.fleet_job_plan, world.actions)
--   and the board read the SAME card through public.cards_fit. No figure is worked out anew: the board hands on those keys of the card.
-- WHAT: public.hq_board_for gives each TRADE move a `costs` {sale, tax, wages, stores, dock_fee, upkeep}: the sale's coin and each cost, rounded
--   to the coin, upkeep their sum (sale - needs.cost - upkeep is `profit`, to the rounding). It is the TRIP's (there), as `profit` is; Assign's own
--   Upkeep (world.actions `cost.total`) adds the sail back for a run that repeats. A card in her cargo (basis on_board) has no buy.
-- THE CUT CARD (public.sale_fit): a card cut to what its sale harbour takes today kept the OLD `proceeds` and `profit_tax` beside its new
--   `units`, `cost` and `profit`. It now carries the cut load's own (the sale's total and the tax it already worked out for the profit: one
--   statement, no second formula). Its wages, supplies and dock fee stay (they are the fees `profit` was already cut with). Nothing reads
--   the two keys but this: no answer of world.actions, the Best plan or the job tick moves.
-- NOT CHANGED: every knob and switch, every other function, every other answer; the shape of every client read but the one new key.
-- THE HUNKS (4: hq_board_for 1, sale_fit 3; each once in the live body, each reverses). NEW: none.
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: CREATE OR REPLACE x2. BUDGET: statement_timeout 45 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward): a migration reversing the hunks (the pre-images are kept in this file).
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the grants, volatility, definer, search path and owner of the two bodies
--   unmoved; no knob moved. Proof 246 plays it on the pinned market (a card, a cut card, the board).
-- news: none (the board's card shows more; nothing a player must be told).
-- VERSION: 0539 (after 0537; 0538 is #886's, not yet deployed).
-- ═══════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.hq_board_for(uuid)', 'public.sale_fit(uuid,uuid,uuid,jsonb)'];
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
    raise exception '0539 refuses: public.hq_board_for or public.sale_fit (0480, 0498) is not in this world';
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
        -- 0539: WHAT THE RUN COSTS, from the card's own figures (world.board_sell: profit = proceeds - cost - tax - wages - supplies - dock fee; the
        -- cut card carries its own, public.sale_fit): the sale, each cost, and the upkeep they make. The trip's, as `profit` is.
        'costs', (select jsonb_build_object('sale', k.sale, 'tax', k.tax, 'wages', k.wages, 'stores', k.stores, 'dock_fee', k.dock_fee,
                                            'upkeep', k.tax + k.wages + k.stores + k.dock_fee)
                    from (select round((s.e->>'proceeds')::numeric) as sale,
                                 round(coalesce((s.e->>'profit_tax')::numeric, 0)) as tax,
                                 round(coalesce((s.e->>'wages')::numeric, 0)) as wages,
                                 round(coalesce((s.e->'supplies'->>'cost')::numeric, 0)) as stores,
                                 round(coalesce((s.e->>'dock_fee')::numeric, 0)) as dock_fee
                           where jsonb_typeof(s.e->'proceeds') = 'number') k),
$h$),
  ('public.sale_fit(uuid,uuid,uuid,jsonb)', 1,
$h$  v_p     numeric;
begin
$h$,
$h$  v_p     numeric;
  v_t     numeric;   -- 0539: the profit tax of the cut load
begin
$h$),
  ('public.sale_fit(uuid,uuid,uuid,jsonb)', 2,
$h$  v_p := v_s - v_b - coalesce(public.profit_tax(v_dest, v_s - v_b, p_player), 0) - v_fees;
$h$,
$h$  v_t := coalesce(public.profit_tax(v_dest, v_s - v_b, p_player), 0);
  v_p := v_s - v_b - v_t - v_fees;
$h$),
  ('public.sale_fit(uuid,uuid,uuid,jsonb)', 3,
$h$  return p_card || jsonb_build_object('units', v_n, 'cost', v_b, 'profit', round(v_p), 'pays', true, 'cut', true);
$h$,
$h$  -- 0539: the cut load's own sale and tax ride with it (the HQ board's `costs` reads them)
  return p_card || jsonb_build_object('units', v_n, 'cost', v_b, 'profit', round(v_p), 'pays', true, 'cut', true, 'proceeds', v_s, 'profit_tax', v_t);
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
  raise notice '0539 self-assert ok: A RUN SAYS ITS UPKEEP. Four hunks once and reversing (public.hq_board_for 1, public.sale_fit 3); no other function, grant or knob moved. % ms.',
    round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0539;
  drop table pre_0539;
end $m$;
