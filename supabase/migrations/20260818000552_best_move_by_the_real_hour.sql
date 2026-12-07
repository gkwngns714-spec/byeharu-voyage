-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (HQ's Best move is ranked by coin a real hour and never offers a trip a fleet cannot sail; a player sees the board, not an update)
-- 0552 - BEST MOVE BY THE REAL HOUR  (a repair of HQ's board: two bodies by hunks; no switch, no knob, no table, no cron job)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER'S PLAY TEST, 2026-12-07 (row 402; docs/design/gameplay-2026-12-07/player-run.md, problems 5 and 6): "Best move is often a bad move":
--   a 53-minute trip her fleet could not sail, a contract that locked 91% of her purse, and coin an hour that nothing on the page explains.
-- MEASURED FIRST (the head world, a new house at Lisbon, prod's switches; and prod read only: head 0547, jobs_wait_enabled true):
--   1. A TRADE CARD'S "/ hour" IS NOT ITS TRIP'S. Since 0498 (lit on prod) its `score` is public.run_day's figure: the run REPEATED over a game
--      day with the sail back, and the whole day counted when the day's allowance stops it. Raw Silk to Setubal: +2,361 in 60 s, served
--      "2,662 an hour"; Quicksilver to Setubal: +1,483 in 58 s, served "4,454 an hour", and ranked first. The card's three figures do not agree,
--      and the board's first move is not the one that pays her most for the hour she spends. (That figure is a standing job's, and Assign
--      says it where a job is set: world.actions, not touched.)
--   2. THE BOARD NEVER ASKS WHETHER SHE CAN SAIL. A fleet one man short (the play test's Crew 7 / 8) or with her flagship's hull at nought is
--      priced and offered trips and contracts; the press is then refused.
--   3. THE COMPANY'S OWN "/ hour" (public.company_rate_for) IS A REAL HOUR ALREADY: her ledger's last 24 real hours over 24. The play test's
--      "+820 / hour" was a company an hour old, its first hour's coin over 24. Not changed here (stated in the dev log).
-- WHAT (by hunks sliced from the live bodies; each once, each reverses):
--   public.hq_board_for (5)  COIN A REAL HOUR IS THE TRIP'S: a trade card's `score` is its profit x 3600 over its seconds, the two figures the
--                            card shows beside it (she buys where she lies: there is no empty leg; a contract's seconds already hold the
--                            empty leg to its harbour, public.courier_moves). The cards are still cut to what the sale harbour takes now
--                            (public.cards_fit, public.sale_fit), without the day's figure: one sail back and up to two quotes a card less.
--                            NO TRIP FOR A FLEET THAT CANNOT SAIL NOW: public.fleet_unfit (0500, the sail's own fitness: her crew, then her
--                            flagship's hull) is asked before she is priced; an unfit fleet is priced no trade (world.best_sales is not asked
--                            for her) and is named in a new key `unfit` [{fleet, fleet_name, at, code, sentence, figures}], the sail's own
--                            refusal, so the page can say why and offer the fix.
--   public.courier_moves (1) no contract to TAKE is offered to a fleet public.fleet_unfit refuses (a contract she carries and can deliver
--                            where she lies is still offered: no sail).
-- NOT CHANGED: which sales are priced (world.best_sales) and which cards are drawn (the same cards as before, asserted below); a card's
--   profit, seconds, needs, costs, risk, act; the bands and the order's rule (band, coin an hour, profit, id); requests, the yard, Land, crew,
--   invest; the rate; public.cards_fit, public.run_day, world.actions and world.workers (a standing job's day figure); any knob, grant, table.
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none. The read does less (below).
-- LOCKS: CREATE OR REPLACE x2 by hunks. TIME: a few seconds (the probe). BUDGET: statement_timeout 120 s, lock_timeout 5 s; fails above 90 s.
-- ROLLBACK (forward): the six hunks reversed (scripts/ops/harness/best-hour/rollback-0552.sql). The client reads `unfit` as optional.
-- SELF-ASSERT: each hunk once and reversing; no other function or knob moved; grants, volatility, definer, search path and owner kept; THE PROBE
--   (rolled back; its own company where a new house founds, prod's switches, the board's clock and world.best_sales' clock off): before and
--   after the hunks the SAME cards (every trade card but its score, every other move whole, every other key); after them every trade card's
--   score is its profit x 3600 over its seconds and the moves stand in the one order; one man short, and then her flagship's hull at nought,
--   her fleet has no trade card and no contract to take and `unfit` names her with the sail's own refusal; manned and whole again, the cards
--   are back and `unfit` is empty. The read's time before and after is printed.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.hq_board_for(uuid)', 'public.courier_moves(uuid,bigint)']::text[];
  c_uid    constant uuid := '00000000-0552-4000-8000-0000000000a1';
  c_name   constant text := 'Casa Hora 0552';
  c_budget_old constant text := $b$c_budget  constant interval := interval '2.5 seconds';$b$;
  c_budget_new constant text := $b$c_budget  constant interval := interval '1 hour';$b$;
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
  v_t         timestamptz;
  v_ms0       numeric;
  v_ms1       numeric;
  v_a   uuid;
  v_fa  uuid;
  v_b0  jsonb;
  v_b1  jsonb;
  v_b2  jsonb;
  v_kc  int;
  v_moved int;
  v_c   uuid;
  v_take int := 0;
  v_first text;
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
begin
  perform set_config('statement_timeout', '120s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_hunked) u(q) where to_regprocedure(u.q) is null) or to_regprocedure('world.best_sales(uuid,uuid)') is null
     or to_regprocedure('public.fleet_unfit(uuid)') is null or to_regprocedure('public.cards_fit(uuid,uuid,uuid,jsonb,integer,boolean)') is null
     or v_lis is null then
    raise exception '0552 refuses: a function it cuts or reads, or Lisbon, is not in this world';
  end if;
  if exists (select 1 from public.players p where p.company_name = c_name) then
    raise exception '0552 refuses: the probe''s company name is taken';
  end if;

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
  create temp table hunks_0552 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0552 values
  ('public.hq_board_for(uuid)', 1,
$h$  v_next    jsonb;
begin
  if p_player is null or v_purse is null then
$h$,
$h$  v_next    jsonb;
  -- 0552: her idle fleets in harbour that cannot sail now (public.fleet_unfit, the sail's own fitness), each with the sail's own refusal
  v_unfit   jsonb := '[]'::jsonb;
  v_fit     jsonb;
begin
  if p_player is null or v_purse is null then
$h$),
  ('public.hq_board_for(uuid)', 2,
$h$  loop
    if not v_caller or v_i >= v_fleets or (v_i > 0 and extract(epoch from clock_timestamp() - v_t0) * 1000 > v_budget) then
$h$,
$h$  loop
    -- 0552 (owner row 402): NO TRIP IS OFFERED TO A FLEET THAT CANNOT SAIL NOW. The sail's own fitness (public.fleet_unfit, 0500: her crew, then
    -- her flagship's hull) is asked before she is priced: unfit, she is priced nothing (world.best_sales is not asked for her) and the board
    -- names her in `unfit` with the sail's own refusal, so the page says why
    v_fit := public.fleet_unfit(f.id);
    if v_fit is not null then
      v_unfit := v_unfit || jsonb_build_array(jsonb_build_object('fleet', f.id, 'fleet_name', f.name, 'at', f.at) || v_fit);
      continue;
    end if;
    if not v_caller or v_i >= v_fleets or (v_i > 0 and extract(epoch from clock_timestamp() - v_t0) * 1000 > v_budget) then
$h$),
  ('public.hq_board_for(uuid)', 3,
$h$        -- 0498: the cards cut to what each sale's harbour takes now, each with its day's coin an hour (public.cards_fit; dark: as they are)
        from jsonb_array_elements(public.cards_fit(p_player, f.id, f.port_id, v_bs->'goods', v_runs, true)) g(e)
$h$,
$h$        -- 0498: the cards cut to what each sale's harbour takes now (public.cards_fit; dark: as they are). 0552: without the day's coin an
        -- hour (a standing job's figure, world.actions'): the board's is the trip's own, below
        from jsonb_array_elements(public.cards_fit(p_player, f.id, f.port_id, v_bs->'goods', v_runs, false)) g(e)
$h$),
  ('public.hq_board_for(uuid)', 4,
$h$        -- 0498 (lit): coin an hour is the run's DAY (public.run_day through public.cards_fit), not one trip over its seconds; `profit` stays the trip's
        'score', case when public.jobs_wait_on() then (s.e->>'per_hour')::numeric else round(s.profit * 3600 / s.secs) end, 'profit', round(s.profit), 'seconds', round(s.secs),
$h$,
$h$        -- 0552 (owner row 402): COIN A REAL HOUR IS THIS TRIP'S: its profit x 3600 over its whole real time, the two figures the card shows
        -- beside it (she buys where she lies: no empty leg). The ranking's figure, whatever the switches
        'score', round(round(s.profit) * 3600 / greatest(round(s.secs), 1)), 'profit', round(s.profit), 'seconds', round(s.secs),
$h$),
  ('public.hq_board_for(uuid)', 5,
$h$    'unpriced', v_unpriced,
$h$,
$h$    'unpriced', v_unpriced,
    -- 0552: her idle fleets that cannot sail now: [{fleet, fleet_name, at, code, sentence, figures}], the sail's own refusal (public.fleet_unfit)
    'unfit', v_unfit,
$h$),
  ('public.courier_moves(uuid,bigint)', 1,
$h$         and not exists (select 1 from public.fleet_jobs j where j.fleet_id = f.id)
    ), cc as materialized (
$h$,
$h$         and not exists (select 1 from public.fleet_jobs j where j.fleet_id = f.id)
         and public.fleet_unfit(f.id) is null   -- 0552: a fleet that cannot sail now is offered no contract to take
    ), cc as materialized (
$h$);

  -- ── 3. THE PROBE (rolled back): a company where a new house founds, the switches as prod has them; the board before and after the hunks ──
  begin
    update public.world_config set value = 'true'::jsonb
     where key in ('sea_courses_enabled', 'hq_board_enabled', 'fleet_jobs_enabled', 'jobs_wait_enabled', 'contracts_enabled');   -- as prod has them
    update public.world_config set value = '3600000'::jsonb where key = 'hq_board_budget_ms';   -- no board clock: both reads whole
    -- world.best_sales with its 2.5 s budget off for the probe (rolled back with it): no read compared here can be cut by a clock
    v_def := replace(pg_get_functiondef('world.best_sales(uuid,uuid)'::regprocedure), E'\r', '');
    if (length(v_def) - length(replace(v_def, c_budget_old, ''))) / length(c_budget_old) <> 1 then
      raise exception '0552 refuses: world.best_sales'' budget line is not found once';
    end if;
    execute replace(v_def, c_budget_old, c_budget_new);

    v_a := public.new_house(c_uid, c_name, 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
    update public.players p set ducats = 50000 where p.id = v_a;
    -- a contract to take where she lies, when this world has a house to post it and a harbour to carry it to (none: said in the receipt)
    begin
      select public.courier_post('house', h.player_id, f.port_id, r.port_id, g.id, 5, 800, 4000, 86400, now()) into v_c
        from public.fleets f
       cross join lateral (select hh.player_id from public.npc_houses hh join public.players pp on pp.id = hh.player_id order by pp.ducats desc, hh.roster_ord limit 1) h
       cross join lateral (select g0.id from public.port_offered_goods(f.port_id) o join public.goods g0 on g0.id = o.good_id where g0.bulk > 0 order by g0.bulk, g0.code limit 1) g
       cross join lateral (select rr.port_id from voyage.reach_from(f.port_id) rr join public.ports p on p.id = rr.port_id and p.kind = 'HARBOUR'
                            where rr.nm between 100 and 600 and public.sea_course(f.port_id, rr.port_id) is not null order by rr.nm, rr.code limit 1) r
       where f.id = v_fa;
    exception when others then
      v_c := null;
    end;

    perform cmd.assume_identity(c_uid);
    perform world.fleets();   -- her voyages settled and the calendar wound once, before anything is compared
    perform world.hq_board();   -- warm
    v_t := clock_timestamp();
    v_b0 := public.hq_board_for(v_a);
    v_ms0 := round(extract(epoch from clock_timestamp() - v_t) * 1000);

    -- THE HUNKS (in the probe; made again for good in step 4)
    for v_h in select h.fn from hunks_0552 h group by h.fn order by h.fn loop
      v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
      for x in select * from hunks_0552 h where h.fn = v_h.fn order by h.ord loop
        if (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old) <> 1 then
          raise exception '0552 refuses: hunk % of % is not in its live body once', x.ord, x.fn;
        end if;
        v_def := replace(v_def, x.old, x.new);
      end loop;
      execute v_def;
    end loop;

    perform world.hq_board();   -- warm
    v_t := clock_timestamp();
    v_b1 := public.hq_board_for(v_a);
    v_ms1 := round(extract(epoch from clock_timestamp() - v_t) * 1000);

    -- (a) THE SAME CARDS: every trade card but its score, every other move whole, every other key; she can sail, so `unfit` is empty
    if (select coalesce(jsonb_agg((m - 'score') order by m->>'id'), '[]'::jsonb) from jsonb_array_elements(v_b0->'moves') m where m->>'kind' = 'trade')
         is distinct from (select coalesce(jsonb_agg((m - 'score') order by m->>'id'), '[]'::jsonb) from jsonb_array_elements(v_b1->'moves') m where m->>'kind' = 'trade')
       or (select coalesce(jsonb_agg(m order by m->>'id'), '[]'::jsonb) from jsonb_array_elements(v_b0->'moves') m where m->>'kind' <> 'trade')
         is distinct from (select coalesce(jsonb_agg(m order by m->>'id'), '[]'::jsonb) from jsonb_array_elements(v_b1->'moves') m where m->>'kind' <> 'trade')
       or (v_b0 - 'moves' - 'ms') is distinct from (v_b1 - 'moves' - 'ms' - 'unfit')
       or v_b1->'unfit' is distinct from '[]'::jsonb then
      raise exception '0552 self-assert FAIL: the cards moved, or a fleet that can sail is called unfit: before % / after %', left(v_b0::text, 700), left(v_b1::text, 700);
    end if;
    -- (b) COIN A REAL HOUR IS THE TRIP'S, and (c) the one order: the band, coin an hour, the profit, the id
    if exists (select 1 from jsonb_array_elements(v_b1->'moves') m
                where m->>'kind' = 'trade'
                  and (jsonb_typeof(m->'score') <> 'number' or jsonb_typeof(m->'seconds') <> 'number' or (m->>'seconds')::numeric < 1
                       or (m->>'score')::numeric <> round((m->>'profit')::numeric * 3600 / (m->>'seconds')::numeric)))
       or (v_b1->'moves') is distinct from (select coalesce(jsonb_agg(m.e order by (m.e->>'band')::int, (m.e->>'score')::numeric desc nulls last,
                                                                              (m.e->>'profit')::numeric desc nulls last, m.e->>'id'), '[]'::jsonb)
                                              from jsonb_array_elements(v_b1->'moves') m(e)) then
      raise exception '0552 self-assert FAIL: a trade card''s coin an hour is not its trip''s, or the moves are not in the one order: %', left((v_b1->'moves')::text, 900);
    end if;
    select count(*), count(*) filter (where (m->>'score') is distinct from (select o->>'score' from jsonb_array_elements(v_b0->'moves') o where o->>'id' = m->>'id'))
      into v_kc, v_moved from jsonb_array_elements(v_b1->'moves') m where m->>'kind' = 'trade';
    select regexp_replace(m->>'id', '^trade:[^:]+:', '') into v_first from jsonb_array_elements(v_b1->'moves') with ordinality m(m, k) where m->>'kind' = 'trade' order by k limit 1;
    if v_c is not null then
      select count(*) into v_take from jsonb_array_elements(v_b1->'moves') m
       where m #>> '{act,rpc}' = 'cmd.take_contract' and (m #>> '{act,args,contract}')::uuid = v_c and (m #>> '{needs,collateral}')::bigint = 4000;
      if v_take <> 1 then
        raise exception '0552 self-assert FAIL: the probe''s contract is not offered to a fleet that can sail: %', left((v_b1->'moves')::text, 900);
      end if;
    end if;

    -- (d) ONE MAN SHORT: no trip and no contract to take for her; `unfit` names her with the sail's own refusal
    update public.ships s set crew = c.crew_required - 1 from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa and s.is_flagship;
    v_b2 := public.hq_board_for(v_a);
    if exists (select 1 from jsonb_array_elements(v_b2->'moves') m
                where (m->>'fleet')::uuid = v_fa and (m->>'kind' = 'trade' or m #>> '{act,rpc}' = 'cmd.take_contract'))
       or jsonb_array_length(v_b2->'unfit') <> 1 or (v_b2 #>> '{unfit,0,fleet}')::uuid <> v_fa or v_b2 #>> '{unfit,0,code}' <> 'E_CREW_SHORT'
       or (v_b2 #> '{unfit,0}') - 'fleet' - 'fleet_name' - 'at' is distinct from public.fleet_unfit(v_fa)
       or jsonb_typeof(v_b2 #> '{unfit,0,figures,need}') <> 'number' or v_b2 #>> '{unfit,0,at}' is null
       or voyage.sail_refusal(v_fa, null, null, 10)->>'code' is distinct from 'E_CREW_SHORT' then
      raise exception '0552 self-assert FAIL: one man short, the board still offers her a trip or does not name her: %', left(v_b2::text, 900);
    end if;
    -- (e) HER FLAGSHIP'S HULL AT NOUGHT (manned again): the same, on the sail's other fitness refusal
    update public.ships s set crew = c.crew_required, durability = 0 from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa and s.is_flagship;
    v_b2 := public.hq_board_for(v_a);
    if exists (select 1 from jsonb_array_elements(v_b2->'moves') m
                where (m->>'fleet')::uuid = v_fa and (m->>'kind' = 'trade' or m #>> '{act,rpc}' = 'cmd.take_contract'))
       or jsonb_array_length(v_b2->'unfit') <> 1 or v_b2 #>> '{unfit,0,code}' <> 'E_FLAGSHIP_DISABLED' then
      raise exception '0552 self-assert FAIL: her flagship''s hull at nought, the board still offers her a trip or does not name her: %', left(v_b2::text, 900);
    end if;

    v_note := format('%s trade cards the same but their coin an hour (%s moved; first %s), %s; one man short and hull at nought: no trip, no contract to take, named in unfit; her HQ read %s -> %s ms',
                     v_kc, v_moved, coalesce(v_first, 'none'),
                     case when v_c is null then 'no contract could be posted in this world' else 'the contract to take offered while she can sail' end, v_ms0, v_ms1);
    raise exception using errcode = 'ZX552', message = 'PROBE_ROLLBACK_0552';
  exception when sqlstate 'ZX552' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = c_name) then
    raise exception '0552 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 4. THE HUNKS FOR GOOD (the probe's were rolled back with it) ──
  for v_h in select h.fn from hunks_0552 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0552 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0552 refuses: hunk % of % is found % times in the live body, not once', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0552 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0552 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0552 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── 5. SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_fn_before then
    raise exception '0552 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0552 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0552 self-assert FAIL: a knob moved';
  end if;
  if pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure) like '%jobs_wait_on()%'
     or (select count(*) from regexp_matches(pg_get_functiondef('public.hq_board_for(uuid)'::regprocedure), 'public\.fleet_unfit\(', 'g')) <> 1
     or (select count(*) from regexp_matches(pg_get_functiondef('public.courier_moves(uuid,bigint)'::regprocedure), 'public\.fleet_unfit\(', 'g')) <> 1 then
    raise exception '0552 self-assert FAIL: the board still reads the day''s figure, or does not ask the sail''s fitness once';
  end if;

  if clock_timestamp() - v_t0 > interval '90 seconds' then
    raise exception '0552 self-assert FAIL: the file took % (budget 90 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0552 self-assert ok: BEST MOVE BY THE REAL HOUR. Each hunk once and reversing; no other function or knob moved. Probe: %. % ms.', v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
