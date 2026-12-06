-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (a repair: not one answer moves; her captains are asked once a kind of good, and not for a trade they do not ply)
-- 0547 - HER CAPTAINS ARE ASKED ONCE A KIND OF GOOD  (a repair; no switch, no knob, no table; not one answer moves)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-06 (row 397): "i press build, i press any command and the ui doesnt change". Presses answer at once (#935/#937) and 0546 cut her HQ
--   read 3,846 -> 1,691 ms. What is left, measured on prod (read only, head 0546; scripts/ops/harness/reads-fast/):
--   ONE world.hq_board of her company (profile-hq.sql / after-check.sql): world.best_sales 1,646 ms in all; world.board_sell_memo 11 calls 824 ms;
--     world.spread_purser 13 calls 460 ms; public.crew_pct 67 calls 473 ms; public.crew_terms 26 calls 447 ms; public.player_progress 28 calls 343 ms
--     (337 self). world.fleets' read for her (profile-fleets.sql: its last SELECT, every function of it STABLE; the wind and the settle not called):
--     1,072 ms; public.crew_terms 5 calls 674 ms, public.player_progress 5 calls 467 ms self, world.crew_bonuses 321 ms, public.crew_pct 12 calls.
--     world.fleets is the most-read call there is (24,517 calls since 2026-11-01, 269 ms mean): it is read after every press and on the beat.
--   WHY: her one captain (a Purser with a Crafts trader's trait, past level 1) makes every public.crew_terms read her company's public.player_progress
--     (all her ledger and reports; 0543 hands it down inside one crew_terms call, ~12-90 ms a call on prod). crew_terms is built:
--     (1) by world.spread_purser, TWICE a good (public.crew_pct 'spread' and 'category_spread'), once a good of a Best read (world.board_sell_memo),
--         although its answer depends on the good only through the good's CATEGORY (public.crew_pct's category_spread filter; 'spread' not at all);
--     (2) by public.crew_pct 'category_spread' for a good no trader of hers plies (or for no good at all: world.crew_bonuses, world.fleets): its
--         test "is there a term of this effect" passes for any good, so crew_terms is built and every term is then filtered away (the answer 0);
--     (3) by world.crew_bonuses' totals, which ask public.crew_pct TWICE an effect (the per cent and the words), the same arguments.
-- WHAT (by hunks sliced from the live bodies; each once, each reverses):
--   public.crew_pct (1)          the test before crew_terms is built asks, for category_spread, that the trait bearing it plies THIS good's category: the
--                                very filter the sum applies (public.traits.goods = the good's category). No such term: the sum is 0, as before.
--   world.board_sell_memo (2)    world.spread_purser asked once a CATEGORY a read: kept in the memo world.best_sales hands from good to good ('p', the
--                                text of what it answered, keyed by the good's category; the memo is this fleet's and house's alone, as 0488 made it).
--   world.crew_bonuses (1)       its totals ask public.crew_pct once an effect (the per cent and the words read the one answer).
-- NOT CHANGED: any answer (asserted below on a rolled-back probe: a company at Lisbon with a Purser seated who plies Crafts, past level 1, a busy history,
--   and a company with no captain; the switches as prod has them; world.best_sales' 2.5 s clock off for the probe and HQ's board clock off: their Best
--   reads at Lisbon and at another harbour, HQ's board but its `ms`, world.fleets, world.crew_bonuses, public.crew_pct of every fleet effect for no good
--   and for every good Lisbon sells, and world.spread_purser of every good Lisbon sells, the same text before and after); any knob, grant or other function.
-- EXPECTED ON PROD (projected from the profiles; not measured until deployed): for her, one HQ read: public.crew_terms 26 -> ~6-8 calls,
--   public.player_progress 28 -> ~8-10, world.spread_purser 13 -> ~6 (one a category of Lisbon's goods, and world.quote's), ~300-450 ms less;
--   world.fleets' read: crew_terms 5 -> 4, player_progress 5 -> 4. A company with no captain past level 1: the same as before.
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none. Tick: less (the jobs' tick asks world.best_sales).
-- LOCKS: CREATE OR REPLACE x3 by hunks. TIME: a few seconds (the probe). BUDGET: statement_timeout 120 s, lock_timeout 5 s; fails above 90 s.
-- ROLLBACK (forward): the four hunks reversed (OLD texts below).
-- SELF-ASSERT: each hunk once and reversing; no other function or knob moved; grants, volatility, definer, search path and owner kept; THE PROBE
--   (rolled back): every answer above the same before and after, and the reads' times.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.crew_pct(uuid,uuid,text,uuid,timestamp with time zone)', 'world.board_sell_memo(uuid,uuid,jsonb,jsonb)',
                                    'world.crew_bonuses(uuid)']::text[];
  c_budget_old constant text := $b$c_budget  constant interval := interval '2.5 seconds';$b$;
  c_budget_new constant text := $b$c_budget  constant interval := interval '1 hour';$b$;
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  x           record;
  v_def       text;
  v_pre       text;
  v_n         int;
  i           int;
  v_r         jsonb;
  v_ev        uuid;
  v_fn_before text;
  v_meta      text;
  v_cfg_before text;
  v_lived     boolean := false;
  v_note      text := '';
  v_ms        numeric[] := '{}';
  v_t         timestamptz;
  v_a   uuid;
  v_b   uuid;
  v_fa  uuid;
  v_fb  uuid;
  v_sh  uuid;
  v_kc  int;
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_far uuid := (select p.id from public.ports p where p.code = 'SVQ' and p.kind = 'HARBOUR');
begin
  perform set_config('statement_timeout', '120s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_hunked) u(q) where to_regprocedure(u.q) is null) or to_regprocedure('world.best_sales(uuid,uuid)') is null
     or to_regprocedure('world.spread_purser(uuid,uuid)') is null or v_lis is null
     or not exists (select 1 from public.officers o where o.code = 'BARROS') then
    raise exception '0547 refuses: a function it cuts or reads, Lisbon or the probe''s captain is not in this world';
  end if;
  v_far := coalesce(v_far, (select p.id from public.ports p where p.kind = 'HARBOUR' and p.code <> 'LIS' order by p.code limit 1));

  -- ── 1. THE PRE-IMAGES ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;

  -- ── 2. THE HUNKS (each OLD text once in the live body; each reverses) ──
  create temp table hunks_0547 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0547 values
  ('public.crew_pct(uuid,uuid,text,uuid,timestamp with time zone)', 1,
$h$                and (exists (select 1 from public.captain_active ca
                               join public.trait_effects te on te.trait = ca.trait and te.effect = p_effect
                              where ca.player_officer_id = po.id)
                     or exists (select 1 from public.captain_job j
                                  join public.trait_effects te on te.trait = j.job and te.effect = p_effect
                                 where j.officer_id = po.officer_id))) then
$h$,
$h$                and (exists (select 1 from public.captain_active ca
                               join public.trait_effects te on te.trait = ca.trait and te.effect = p_effect
                              where ca.player_officer_id = po.id
                                and (p_effect <> 'category_spread'
                                     or exists (select 1 from public.traits tr join public.goods g on g.category = tr.goods where tr.code = te.trait and g.id = p_good)))
                     or exists (select 1 from public.captain_job j
                                  join public.trait_effects te on te.trait = j.job and te.effect = p_effect
                                 where j.officer_id = po.officer_id
                                   and (p_effect <> 'category_spread'
                                        or exists (select 1 from public.traits tr join public.goods g on g.category = tr.goods where tr.code = te.trait and g.id = p_good))))) then
  -- 0547: a category_spread term counts only where its trait plies THIS good's category (the sum's own filter, below): a trader of another category
  -- (or no good asked) is no term, and crew_terms is not built for it
$h$),
  ('world.board_sell_memo(uuid,uuid,jsonb,jsonb)', 1,
$h$  v_purser  numeric := world.spread_purser(p_fleet, p_good);
$h$,
$h$  -- 0547: HER CAPTAINS' SHARE ONCE A CATEGORY A READ. world.spread_purser reads the good only through its category (public.crew_pct's category_spread
  -- filter): a good of a category an earlier good of this read asked takes its answer from the memo ('p'); else it is asked here, and handed on
  v_cat     text := (select g0.category from public.goods g0 where g0.id = p_good);
  v_purser  numeric := coalesce((v_memo->'p'->>v_cat)::numeric, world.spread_purser(p_fleet, p_good));
$h$),
  ('world.board_sell_memo(uuid,uuid,jsonb,jsonb)', 2,
$h$  o_memo := v_memo || jsonb_build_object('q', (v_memo->'q') || (v_new->'q'), 'f', (v_memo->'f') || (v_new->'f'), 't', (v_memo->'t') || (v_new->'t'));
$h$,
$h$  o_memo := v_memo || jsonb_build_object('q', (v_memo->'q') || (v_new->'q'), 'f', (v_memo->'f') || (v_new->'f'), 't', (v_memo->'t') || (v_new->'t'))
            || case when v_cat is null then '{}'::jsonb
                    else jsonb_build_object('p', coalesce(v_memo->'p', '{}'::jsonb) || jsonb_build_object(v_cat, v_purser::text)) end;   -- 0547
$h$),
  ('world.crew_bonuses(uuid)', 1,
$h$    'totals', (select coalesce(jsonb_agg(jsonb_build_object(
                 'effect', ce.code, 'pct', round(public.crew_pct(p_fleet, null, ce.code) * 100, 2),
                 'line', public.trait_effect_words(ce.words, public.crew_pct(p_fleet, null, ce.code) * 100, null))
                 order by ce.ord), '[]'::jsonb)
                from public.crew_effects ce
               where ce.scope = 'fleet' and ce.code in (select x.effect from public.crew_terms(p_fleet) x where x.value_pct > 0)))
$h$,
$h$    'totals', (select coalesce(jsonb_agg(jsonb_build_object(
                 'effect', ce.code, 'pct', round(cp.v * 100, 2),
                 'line', public.trait_effect_words(ce.words, cp.v * 100, null))
                 order by ce.ord), '[]'::jsonb)
                from (select ce.* from public.crew_effects ce
                       where ce.scope = 'fleet' and ce.code in (select x.effect from public.crew_terms(p_fleet) x where x.value_pct > 0) offset 0) ce
               -- 0547: public.crew_pct asked once an effect (the per cent and the words read the one answer), and only for the effects listed
               cross join lateral (select public.crew_pct(p_fleet, null, ce.code) as v offset 0) cp))
$h$);

  -- ── 3. THE PROBE (rolled back): two companies at Lisbon, the switches as prod has them; every answer before and after the hunks ──
  begin
    update public.world_config set value = 'true'::jsonb
     where key in ('sea_conditions_bite', 'sea_courses_enabled', 'hq_board_enabled', 'fleet_jobs_enabled', 'levels_bite', 'crew_bite');   -- as prod has them
    update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
    update public.world_config set value = '3600000'::jsonb where key = 'hq_board_budget_ms';   -- no board clock: both reads whole
    -- world.best_sales with its 2.5 s budget off for the probe (rolled back with it): no read compared here can be cut by a clock
    v_def := replace(pg_get_functiondef('world.best_sales(uuid,uuid)'::regprocedure), E'\r', '');
    if (length(v_def) - length(replace(v_def, c_budget_old, ''))) / length(c_budget_old) <> 1 then
      raise exception '0547 refuses: world.best_sales'' budget line is not found once';
    end if;
    execute replace(v_def, c_budget_old, c_budget_new);

    v_a := public.new_house('00000000-0547-4000-8000-0000000000a1', 'Casa Bolsa 0547', 'PRT');
    v_b := public.new_house('00000000-0547-4000-8000-0000000000b1', 'Casa Simples 0547', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    select f.id into v_fb from public.fleets f where f.player_id = v_b;
    select s.id into v_sh from public.ships s where s.fleet_id = v_fa order by s.is_flagship desc, s.id limit 1;
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id in (v_fa, v_fb);
    update public.players p set ducats = 50000 where p.id in (v_a, v_b);
    -- her history as a busy company's (public.player_progress has something to read), as 0543's probe
    for i in 1 .. 60 loop
      perform public.emit_event(v_a, 'VOYAGE_REPORT', jsonb_build_object('to', (array['SET', 'OPO', 'CAD', 'TAN', 'GIB'])[1 + i % 5], 'total_nm', 300 + i));
    end loop;
    for i in 1 .. 30 loop
      v_ev := public.emit_event(v_a, case when i % 2 = 0 then 'BOUGHT' else 'SOLD' end, '{}'::jsonb);
      perform public.credit(v_a, 'PROBE_0547', 100 + i, v_ev);
    end loop;
    -- her captain as prod's: a Purser who plies Crafts, seated, past level 1 (the traits in use planted: the probe asks the arithmetic, not the door)
    v_r := public.sign_officer(v_a, 'BARROS', null);
    -- a new house may already have her (prod, 2026-12-07: "Leonor de Barros already serves this house"; a founding seats a starter captain)
    if (v_r->>'ok')::boolean is not true and v_r->>'error_code' is distinct from 'E_ALREADY_SIGNED' then
      raise exception '0547 self-assert FAIL: the probe''s captain was not signed: %', v_r;
    end if;
    if not exists (select 1 from public.captain_seats cs join public.player_officers po on po.id = cs.player_officer_id where po.player_id = v_a) then
      v_r := public.seat_captain_for(v_a, 'BARROS', v_sh, 1);
      if (v_r->>'ok')::boolean is not true then raise exception '0547 self-assert FAIL: the probe''s captain was not seated: %', v_r; end if;
    end if;
    insert into public.captain_active (player_officer_id, trait)
    select po.id, t.trait from public.player_officers po join public.officers o on o.id = po.officer_id and o.code = 'BARROS'
     cross join (values ('PURSER'), ('CRAFTS_TRADER')) t(trait)
     where po.player_id = v_a
    on conflict do nothing;
    update public.captain_xp cx set exploration = public.level_points(10), trading = public.level_points(10), combat = public.level_points(10)
     where cx.player_officer_id in (select po.id from public.player_officers po where po.player_id = v_a);

    create temp table ans_0547 (k text primary key, before text, after text) on commit drop;
    perform cmd.assume_identity('00000000-0547-4000-8000-0000000000a1');
    perform world.fleets();   -- her voyages settled and the calendar wound once, before anything is compared
    perform cmd.assume_identity('00000000-0547-4000-8000-0000000000b1');
    perform world.fleets();
    for v_n in 0 .. 1 loop
      perform cmd.assume_identity('00000000-0547-4000-8000-0000000000a1');
      -- her captains' figures: every fleet effect for no good, and the purser's share and the trader's for every good Lisbon sells
      v_r := to_jsonb((select string_agg(e.code || '=' || public.crew_pct(v_fa, null, e.code), ',' order by e.code) from public.crew_effects e where e.scope = 'fleet'));
      insert into ans_0547 (k, before) values ('crew_pct', v_r::text) on conflict (k) do update set after = excluded.before;
      v_r := to_jsonb((select string_agg(g.code || '=' || world.spread_purser(v_fa, g.id) || '/' || public.crew_pct(v_fa, null, 'category_spread', g.id), ',' order by g.code)
                         from public.port_goods pg join public.goods g on g.id = pg.good_id where pg.port_id = v_lis));
      insert into ans_0547 (k, before) values ('purser', v_r::text) on conflict (k) do update set after = excluded.before;
      insert into ans_0547 (k, before) values ('crew_bonuses', world.crew_bonuses(v_fa)::text) on conflict (k) do update set after = excluded.before;
      insert into ans_0547 (k, before) values ('fleets_a', world.fleets()::text) on conflict (k) do update set after = excluded.before;
      perform world.best_sales(v_fa, v_lis);   -- warm
      v_t := clock_timestamp();
      insert into ans_0547 (k, before) values ('best_a_lis', world.best_sales(v_fa, v_lis)::text) on conflict (k) do update set after = excluded.before;
      v_ms := v_ms || round(extract(epoch from clock_timestamp() - v_t) * 1000);
      insert into ans_0547 (k, before) values ('best_a_far', world.best_sales(v_fa, v_far)::text) on conflict (k) do update set after = excluded.before;
      v_t := clock_timestamp();
      insert into ans_0547 (k, before) values ('hq_a', (world.hq_board() - 'ms')::text) on conflict (k) do update set after = excluded.before;
      v_ms := v_ms || round(extract(epoch from clock_timestamp() - v_t) * 1000);
      v_t := clock_timestamp();
      perform world.fleets();
      v_ms := v_ms || round(extract(epoch from clock_timestamp() - v_t) * 1000);
      perform cmd.assume_identity('00000000-0547-4000-8000-0000000000b1');
      insert into ans_0547 (k, before) values ('best_b_lis', world.best_sales(v_fb, v_lis)::text) on conflict (k) do update set after = excluded.before;
      insert into ans_0547 (k, before) values ('fleets_b', world.fleets()::text) on conflict (k) do update set after = excluded.before;
      exit when v_n = 1;

      -- THE HUNKS (in the probe; made again for good in step 4)
      for v_h in select h.fn from hunks_0547 h group by h.fn order by h.fn loop
        v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
        for x in select * from hunks_0547 h where h.fn = v_h.fn order by h.ord loop
          if (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old) <> 1 then
            raise exception '0547 refuses: hunk % of % is not in its live body once', x.ord, x.fn;
          end if;
          v_def := replace(v_def, x.old, x.new);
        end loop;
        execute v_def;
      end loop;
    end loop;
    if exists (select 1 from ans_0547 a where a.after is distinct from a.before or a.before is null)
       or (select count(*) from ans_0547) <> 9 then
      select string_agg(a.k || ': ' || left(coalesce(a.before, '-'), 160) || ' / ' || left(coalesce(a.after, '-'), 160), '; ') into v_note
        from ans_0547 a where a.after is distinct from a.before or a.before is null;
      raise exception '0547 self-assert FAIL: an answer moved: %', coalesce(v_note, (select count(*) from ans_0547)::text || ' answers, not 9');
    end if;
    select count(*) into v_kc from jsonb_array_elements((select a.before from ans_0547 a where a.k = 'best_a_lis')::jsonb->'goods') g where g->>'port' is not null;
    if v_kc < 1 or (select a.before from ans_0547 a where a.k = 'purser') not like '%/0.0%' then
      raise exception '0547 self-assert FAIL: the probe asked nothing that matters (% priced goods; a trader''s share for no good of Lisbon)', v_kc;
    end if;
    v_note := format('9 answers the same (her Best read at Lisbon with %s priced goods, at another harbour, HQ, world.fleets, her captains'' figures; a company with no captain); her Best %s -> %s ms, HQ %s -> %s ms, world.fleets %s -> %s ms',
                     v_kc, v_ms[1], v_ms[4], v_ms[2], v_ms[5], v_ms[3], v_ms[6]);
    raise exception using errcode = 'ZX547', message = 'PROBE_ROLLBACK_0547';
  exception when sqlstate 'ZX547' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Bolsa 0547', 'Casa Simples 0547')) then
    raise exception '0547 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 4. THE HUNKS FOR GOOD (the probe's were rolled back with it) ──
  for v_h in select h.fn from hunks_0547 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0547 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0547 refuses: hunk % of % is found % times in the live body, not once', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0547 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0547 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0547 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── 5. SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_fn_before then
    raise exception '0547 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0547 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0547 self-assert FAIL: a knob moved';
  end if;
  if (select count(*) from regexp_matches(pg_get_functiondef('world.crew_bonuses(uuid)'::regprocedure), 'public\.crew_pct\(', 'g')) <> 1 then
    raise exception '0547 self-assert FAIL: world.crew_bonuses does not ask public.crew_pct once an effect';
  end if;

  if clock_timestamp() - v_t0 > interval '90 seconds' then
    raise exception '0547 self-assert FAIL: the file took % (budget 90 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0547 self-assert ok: HER CAPTAINS ARE ASKED ONCE A KIND OF GOOD. Each hunk once and reversing; no other function or knob moved. Probe: %. % ms.', v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
