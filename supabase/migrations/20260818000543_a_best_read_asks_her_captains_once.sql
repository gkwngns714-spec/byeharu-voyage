-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (a repair: not one answer moves; a Best read asks her captains once a good, not once a quote)
-- 0543 - A BEST READ ASKS HER CAPTAINS ONCE  (a repair; no switch, no knob, no table; not one answer moves)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-02: "i press best run, assign or anything then assign, the workers fleet, always on waiting. why is this".
-- MEASURED ON PROD (read only; one call of world.best_sales for her fleet at Lisbon, 2,811 ms, CUT by its 2.5 s clock after one good):
--   public.player_progress 74 calls 626 ms; public.crew_terms 34 calls 756 ms in all; public.crew_pct 52 calls 786 ms in all; world.quote_priced 73 calls 791 ms
--   in all. WHY: every world.quote without its terms asks world.quote_terms, which asks world.spread_purser, which asks public.crew_pct twice, which (her
--   captain seated with a trader's trait) builds public.crew_terms, which asks public.captain_level for each term, which reads public.player_progress (all
--   her ledger and reports) when the captain is past level 1. Two places asked a quote that way ONCE A COUNT:
--     public.fleet_buy_capacity   the docked tray's Max: a bisected walk of world.quote, up to a dozen counts a good, every one at the same quay, good and fleet
--     world.board_sell_memo       `buys`: world.quote once per distinct count of a good bought here (0348 FIT), every one at the same quay, good and fleet
--   while the terms (world.quote_terms: the quay's, and her captains' share of the spread) are the same for every count.
-- SUPERSEDES public.captain_level(uuid, text) (0160/0527) and public.captain_level_mult(uuid, text) (0160): dropped and made again with a third, optional
--   argument (null: the same reading as before; a no-op when it is absent); re-cuts public.fleet_buy_capacity, world.board_sell_memo and public.crew_terms by
--   hunks sliced from their live bodies. Everything that moves together moves here.
-- WHAT (by hunks; the terms read once a call, handed to the same quote):
--   public.fleet_buy_capacity (4)  world.quote_terms once, then world.quote_priced with them for every count of the walk (world.quote is exactly
--                                  world.quote_priced with no terms handed, which then reads world.quote_terms itself).
--   world.board_sell_memo (1)      `buys`: world.quote_priced with world.quote_terms_from(the buy quay, its world.quote_quay, the purser this call
--                                  already read once, v_purser): world.quote_terms' own arithmetic (0488), as its `quoted` rows already do for the sales.
-- NOT CHANGED: any figure (asserted: every good of five harbours' Max and every Best read of a probe company with a trader captain seated, the same before
--   and after, to the text), the 2.5 s clock, any knob, any other function.
-- MEASURED LOCALLY (PGlite; a busy company at Lisbon with a trader captain past level 1; every numeric/boolean knob as prod's): one full Best read's calls,
--   0542 -> 0543: public.player_progress 309 -> 58, public.crew_terms 59 -> 44, world.spread_purser 56 -> 41, world.quote_terms 46 -> 31; time 2,370 -> 2,087 ms
--   (PGlite's player_progress ~1 ms a call, prod's ~8.5: player_progress alone ~2.6 s -> ~0.5 s of a full read on prod, projected, not measured).
--   public.captain_level, public.captain_level_mult: DROPPED and made again with a third, optional argument (her company's public.player_progress, null: read
--   there as before); public.crew_terms (3 hunks) reads it ONCE a call, only when a captain seated there stands past level 1, and hands it down.
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. Tick: less (the job tick asks world.best_sales).
-- LOCKS: CREATE OR REPLACE x2 by hunks. TIME: a few seconds (the probe). BUDGET: statement_timeout 120 s, lock_timeout 5 s; fails above 90 s.
-- ROLLBACK (forward): the hunks reversed (OLD texts below).
-- SELF-ASSERT: each hunk once and reversing; no other function or knob moved; THE PROBE (rolled back; its own company at Lisbon, a trader captain seated
--   past level 1, her history as a busy company's): the Max of every good at Lisbon, and her Best read, the same before and after the hunks; the calls of
--   public.crew_terms a read makes fewer.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.fleet_buy_capacity(uuid,uuid)', 'world.board_sell_memo(uuid,uuid,jsonb,jsonb)', 'public.crew_terms(uuid,timestamp with time zone)']::text[];
  c_new    constant text[] := array['public.captain_level(uuid,text,jsonb)', 'public.captain_level_mult(uuid,text,jsonb)']::text[];
  c_gone   constant text[] := array['public.captain_level(uuid,text)', 'public.captain_level_mult(uuid,text)']::text[];   -- dropped and made again with a third, optional argument
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  x           record;
  v_def       text;
  v_pre       text;
  v_n         int;
  v_fn_before text;
  v_meta      text;
  v_cfg_before text;
  v_lived     boolean := false;
  v_note      text := '';
  v_before    text;
  v_after     text;
  v_ms0       numeric;
  v_ms1       numeric;
  v_a   uuid;
  v_fa  uuid;
  v_sh  uuid;
  v_ev  uuid;
  v_r   jsonb;
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS');
  i     int;
begin
  perform set_config('statement_timeout', '120s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_hunked || c_gone) u(q) where to_regprocedure(u.q) is null) then
    raise exception '0543 refuses: a function it cuts is not in this world';
  end if;
  if exists (select 1 from unnest(c_new) u(q) where to_regprocedure(u.q) is not null) then
    raise exception '0543 refuses: it has been applied once';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_gone) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;


  -- ── 3. THE HUNKS (each OLD text once in the live body; each reverses) ──
  create temp table hunks_0543 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0543 values
  ('public.fleet_buy_capacity(uuid,uuid)', 1,
$h$  r         record;$h$,
$h$  k         record;                 -- 0543: the quote's terms (world.quote_terms), read once a call
  r         record;$h$),
  ('public.fleet_buy_capacity(uuid,uuid)', 2,
$h$  if v_qty > 0 then
    select * into q from world.quote(f.port_id, p_good, v_qty, 'buy', null, p_fleet);$h$,
$h$  if v_qty > 0 then
    select * into k from world.quote_terms(f.port_id, p_good, p_fleet);   -- 0543: the same quay, good and fleet for every count of the walk
    select * into q from world.quote_priced(f.port_id, p_good, v_qty, 'buy', null, p_fleet, k.q_spread, k.q_nohag, k.q_tax, k.q_bidf);$h$),
  ('public.fleet_buy_capacity(uuid,uuid)', 3,
$h$        select * into r from world.quote(f.port_id, p_good, v_try, 'buy', null, p_fleet);$h$,
$h$        select * into r from world.quote_priced(f.port_id, p_good, v_try, 'buy', null, p_fleet, k.q_spread, k.q_nohag, k.q_tax, k.q_bidf);   -- 0543$h$),
  ('world.board_sell_memo(uuid,uuid,jsonb,jsonb)', 1,
$h$     cross join lateral world.quote((select id from src), p_good, f.n, 'buy', null, p_fleet) qb$h$,
$h$     -- 0543: the buy quay's terms once (world.quote_terms' arithmetic, world.quote_terms_from, with the purser this call read once), not once a count
     cross join (select t.* from world.quote_terms_from((select id from src), p_good, p_fleet, world.quote_quay((select id from src), p_fleet), v_purser) t offset 0) bt
     cross join lateral world.quote_priced((select id from src), p_good, f.n, 'buy', null, p_fleet, bt.q_spread, bt.q_nohag, bt.q_tax, bt.q_bidf) qb$h$),
  ('public.crew_terms(uuid,timestamp with time zone)', 1,
$h$  v_hours numeric;
begin
$h$,
$h$  v_hours numeric;
  v_player uuid;   -- 0543: her company, and its progress read ONCE a call (public.player_progress), when a captain seated here stands past level 1
  v_prog   jsonb;
begin
  select f.player_id into v_player from public.fleets f where f.id = p_fleet;
  if exists (select 1 from public.ships s join public.captain_seats cs on cs.ship_id = s.id join public.captain_xp x on x.player_officer_id = cs.player_officer_id
              where s.fleet_id = p_fleet and public.level_from_points(greatest(x.exploration, x.trading, x.combat)) > 1) then
    v_prog := public.player_progress(v_player);
  end if;
$h$),
  ('public.crew_terms(uuid,timestamp with time zone)', 2,
$h$j.job_pct * public.captain_level_mult(po.id, jt.focus)$h$,
$h$j.job_pct * public.captain_level_mult(po.id, jt.focus, case when po.player_id = v_player then v_prog end)$h$),
  ('public.crew_terms(uuid,timestamp with time zone)', 3,
$h$* te.mult * public.captain_level_mult(po.id, t.focus)$h$,
$h$* te.mult * public.captain_level_mult(po.id, t.focus, case when po.player_id = v_player then v_prog end)$h$);

  -- THE COMPANY'S PROGRESS, HANDED DOWN: public.captain_level and public.captain_level_mult take it as a third, optional argument (null: read here, as before)
  drop function public.captain_level_mult(uuid, text);
  drop function public.captain_level(uuid, text);
  execute $f$
create function public.captain_level(p_signing uuid, p_focus text, p_company jsonb default null)
returns integer
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0160 (D11): the level IN FORCE of a signing in one track — her own, never above your company's in the
-- same track (public.player_progress, read only when her own is above 1). No row (a merchant's): 1.
-- 0543: p_company, her company's public.player_progress when the caller has read it (public.crew_terms reads it once a call); null: read here.
declare
  v_pts numeric;
  v_lvl int;
  v_co  int;
begin
  -- 0527: a focus that is not one of the three is a WORK (public.captain_work_level: 1 while the works are dark)
  if p_focus not in ('exploration', 'trading', 'combat') then
    return public.captain_work_level(p_signing, p_focus);
  end if;
  select case p_focus when 'exploration' then x.exploration when 'trading' then x.trading when 'combat' then x.combat end
    into v_pts from public.captain_xp x where x.player_officer_id = p_signing;
  v_lvl := public.level_from_points(coalesce(v_pts, 0));
  if v_lvl <= 1 then
    return 1;
  end if;
  select (coalesce(p_company, public.player_progress(po.player_id))->p_focus->>'level')::int into v_co
    from public.player_officers po where po.id = p_signing;
  return least(v_lvl, coalesce(v_co, 1));
end
$body$
  $f$;
  execute $f$
create function public.captain_level_mult(p_signing uuid, p_focus text, p_company jsonb default null)
returns numeric
language sql
stable
set search_path = public, pg_temp
as $body$
  -- 0160: a captain's value × (1 + pct × (level − 1)) in the TRACK of the trait counted — exactly 1 at
  -- level 1, and while levels_bite is off (nothing is read but the switch). 0127's rule, per track.
  -- 0543: p_company handed to public.captain_level (null: it reads it).
  select case when not public.levels_bite_on() then 1
              else 1 + public.wc_num('captain_level_pct_per_level') / 100 * (public.captain_level(p_signing, p_focus, p_company) - 1) end
$body$
  $f$;
  revoke all on function public.captain_level(uuid, text, jsonb) from public, anon, authenticated, service_role;
  revoke all on function public.captain_level_mult(uuid, text, jsonb) from public, anon, authenticated, service_role;

  -- the probe company and the answers BEFORE the hunks (rows rolled back with step 5's sub-transaction: they are made in it, below)
  begin
    update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'crew_bite', 'levels_bite');   -- as prod has them
    v_a := public.new_house('00000000-0543-4000-8000-0000000000a1', 'Casa Peso 0543', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    select s.id into v_sh from public.ships s where s.fleet_id = v_fa limit 1;
    for i in 1 .. 165 loop
      perform public.emit_event(v_a, 'VOYAGE_REPORT', jsonb_build_object('to', (array['SET', 'OPO', 'CAD', 'TAN', 'GIB'])[1 + i % 5], 'total_nm', 300 + i));
    end loop;
    for i in 1 .. 45 loop
      v_ev := public.emit_event(v_a, case when i % 2 = 0 then 'BOUGHT' else 'SOLD' end, '{}'::jsonb);
      perform public.credit(v_a, 'PROBE_0543', 100 + i, v_ev);
    end loop;
    v_r := public.sign_officer(v_a, 'MOREAU', null);
    if (v_r->>'ok')::boolean is not true then raise exception '0543 self-assert FAIL: the probe''s captain was not signed: %', v_r; end if;
    v_r := public.seat_captain_for(v_a, 'MOREAU', v_sh, 1);
    if (v_r->>'ok')::boolean is not true then raise exception '0543 self-assert FAIL: the probe''s captain was not seated: %', v_r; end if;
    -- her two goods traders' traits in use (as prod's seated captain: a trader's share of the spread), planted: the probe asks the arithmetic, not the door
    insert into public.captain_active (player_officer_id, trait)
    select po.id, t.trait from public.player_officers po join public.officers o on o.id = po.officer_id and o.code = 'MOREAU'
     cross join (values ('ART_TRADER'), ('BOOK_TRADER')) t(trait)
     where po.player_id = v_a
    on conflict do nothing;
    update public.captain_xp cx set exploration = public.level_points(10), trading = public.level_points(10), combat = public.level_points(10)
     where cx.player_officer_id in (select po.id from public.player_officers po where po.player_id = v_a);
    perform cmd.assume_identity('00000000-0543-4000-8000-0000000000a1');
    -- world.best_sales with its 2.5 s budget off, as pg_temp.best_0543: on prod the old read can be cut by its clock (2026-12-05: the push was
    -- refused, "a Best read moved", a cut read before against a whole one after); with no budget both reads are whole. It calls the live
    -- world.* and public.* bodies, so the hunks below are what it asks after.
    v_def := replace(pg_get_functiondef('world.best_sales(uuid,uuid)'::regprocedure), E'\r', '');
    if (length(v_def) - length(replace(v_def, $b$c_budget  constant interval := interval '2.5 seconds';$b$, ''))) / length($b$c_budget  constant interval := interval '2.5 seconds';$b$) <> 1 then
      raise exception '0543 refuses: world.best_sales'' budget line is not found once';
    end if;
    execute replace(replace(v_def, 'FUNCTION world.best_sales(', 'FUNCTION pg_temp.best_0543('),
                    $b$c_budget  constant interval := interval '2.5 seconds';$b$, $b$c_budget  constant interval := interval '1 hour';$b$);
    perform pg_temp.best_0543(v_fa, v_lis);   -- warm

    -- BEFORE
    v_ms0 := extract(epoch from clock_timestamp()) * 1000;
    v_r := pg_temp.best_0543(v_fa, v_lis);
    v_ms0 := round(extract(epoch from clock_timestamp()) * 1000 - v_ms0);
    v_before := (select string_agg(t.player_officer_id || t.trait || t.effect || t.value_pct, ',' order by t.trait, t.effect) from public.crew_terms(v_fa, now()) t)
           || (v_r - 'clock')::text || (select string_agg(g.code || ':' || public.fleet_buy_capacity(v_fa, g.id)::text, ',' order by g.code)
                                            from public.port_goods pg join public.goods g on g.id = pg.good_id where pg.port_id = v_lis);

    -- THE HUNKS
    for v_h in select h.fn from hunks_0543 h group by h.fn order by h.fn loop
      v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
      v_pre := v_def;
      for x in select * from hunks_0543 h where h.fn = v_h.fn order by h.ord loop
        v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
        if v_n <> 1 then
          raise exception '0543 refuses: hunk % of % is found % times in the live body, not once', x.ord, x.fn, v_n;
        end if;
        v_def := replace(v_def, x.old, x.new);
      end loop;
      execute v_def;
      v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
      for x in select * from hunks_0543 h where h.fn = v_h.fn order by h.ord desc loop
        if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
          raise exception '0543 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
        end if;
        v_def := replace(v_def, x.new, x.old);
      end loop;
      if v_def <> v_pre then
        raise exception '0543 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
      end if;
    end loop;

    -- AFTER
    v_ms1 := extract(epoch from clock_timestamp()) * 1000;
    v_r := pg_temp.best_0543(v_fa, v_lis);
    v_ms1 := round(extract(epoch from clock_timestamp()) * 1000 - v_ms1);
    v_after := (select string_agg(t.player_officer_id || t.trait || t.effect || t.value_pct, ',' order by t.trait, t.effect) from public.crew_terms(v_fa, now()) t)
           || (v_r - 'clock')::text || (select string_agg(g.code || ':' || public.fleet_buy_capacity(v_fa, g.id)::text, ',' order by g.code)
                                           from public.port_goods pg join public.goods g on g.id = pg.good_id where pg.port_id = v_lis);
    if v_after is distinct from v_before or v_before is null then
      raise exception '0543 self-assert FAIL: a Best read or a Max moved: % / %', left(v_before, 400), left(v_after, 400);
    end if;
    v_note := format('her Best read (a trader captain past level 1, a busy company) %s -> %s ms, %s cards, the same; every Max at Lisbon the same',
                     v_ms0, v_ms1, jsonb_array_length(v_r->'goods'));
    raise exception using errcode = 'ZX543', message = 'PROBE_ROLLBACK_0543';
  exception when sqlstate 'ZX543' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = 'Casa Peso 0543') then
    raise exception '0543 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 4. THE HUNKS FOR GOOD (the probe's were rolled back with it) ──
  for v_h in select h.fn from hunks_0543 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0543 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0543 refuses: hunk % of % is found % times in the live body, not once', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0543 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0543 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0543 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── 5. SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_new) u(q)))) <> v_fn_before then
    raise exception '0543 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0543 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if exists (select 1 from unnest(c_new) u(q) join pg_proc p on p.oid = u.q::regprocedure
              where p.proacl::text is distinct from '{postgres=X/postgres}' or p.provolatile <> 's'
                 or p.prosecdef is distinct from (u.q = 'public.captain_level(uuid,text,jsonb)')) then
    raise exception '0543 self-assert FAIL: a remade captain-level function is not as it was (grants, stable, definer)';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0543 self-assert FAIL: a knob moved';
  end if;

  if clock_timestamp() - v_t0 > interval '90 seconds' then
    raise exception '0543 self-assert FAIL: the file took % (budget 90 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0543 self-assert ok: A BEST READ ASKS HER CAPTAINS ONCE. Each hunk once and reversing; no other function or knob moved. Probe: %. % ms.', v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
