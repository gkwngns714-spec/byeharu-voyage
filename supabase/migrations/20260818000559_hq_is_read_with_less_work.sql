-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (a repair: not one answer moves; HQ's board, her title and the seas' rule are read with less work)
-- 0559 - HQ IS READ WITH LESS WORK  (a repair; three bodies by hunks; no switch, no knob, no table, no cron job; not one answer moves)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE LEAD, 2026-12-07, after 0552: her HQ read on prod took 5,480 ms, then 3,756 ms (0547 left it at ~1,550 ms).
-- MEASURED (prod, read only, head 0552; scripts/ops/harness/hq-fast/; docs/dev-log/2026-12-07-hq-fast.md):
--   The slow read is the board WITH CARDS: her fleet lying idle in Lisbon between two runs of her Best job, three trade cards drawn. The reads of
--   2026-12-06 (0546, 0547) drew no card. With her fleet under way the same read is 36 ms (profile.sql). By function, the lead's second read:
--     public.sale_lines 6 calls 491 ms for THREE cards: public.hq_board_for's sub-select of a card's lines is drawn up by the planner, so the lines
--       (their courses, each leg's refusal: voyage.leg_refusal 8 / 467, public.passage_gate 8 / 386) are written twice a card.
--     public.player_progress 37 calls, 689 ms in itself: read by every reader of her title (public.title_level 20) and of her captains
--       (public.crew_terms 17). Each call reads her ledger joined to its events twice and her events three times. Her five reads, warm: 12.4 ms;
--       the same figures in two reads: 6.8 ms (progress-scans.sql; her 1,086 ledger rows and 1,114 events).
--     public.sea_judge 136 / 591, public.sea_refusal 418 / 375: the seas shut to her are asked one sea at a time (public.sea_closed, 2 / 718), and
--       each ask puts the three lots of the rule to public.sea_refusal although one sea lies in one lot: two asks of three are for no sea.
-- WHAT (by hunks sliced from the live bodies; each once, each reverses):
--   public.hq_board_for (1)    a card's lines are asked once (the sub-select is fenced, offset 0).
--   public.sea_judge (4)       each lot's seas are listed first, and a lot with no sea asks nothing (the rule's answer for no sea is null); and
--                              the answer is worked out once (its sub-select fenced: drawn up, a refusal was asked again for the test and twice
--                              more for its figures). One sea, one ask of the rule: 3 before for an open sea, up to 5 for a shut one.
--   public.player_progress (1) her ledger and her events are each read once: the same sums over the same rows (FILTER).
-- NOT CHANGED: any answer (asserted below on a rolled-back probe: a company at Lisbon with a Purser seated, a busy history and cards on her
--   board, and a new one; the switches as prod has them; the board's clock and world.best_sales' clock off: both HQ boards but their `ms`, her
--   passages from Lisbon, the seas shut to each, public.player_progress of the probes and of the companies of this world (every company's, and
--   ten merchants'), and public.sea_judge over every sea alone, all the seas at once and each sea with the next two, for 18 askers (her title
--   none, 1 and 3; her hull none and 20; three pairs of floors): the same text before and after); any knob, grant or other function.
-- LEFT (stated, not done): HQ's board reads her passages a second time for the cards' stops (voyage.reach_passage 2 calls 991 ms; the Best job's
--   plan does the same): world.best_sales would have to hand its passages on, and its body is pinned by proof 191 and cut by 0553 (#945).
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none. Every reader of her title does less.
-- LOCKS: CREATE OR REPLACE x3 by hunks. TIME: a few seconds (the probe). BUDGET: statement_timeout 180 s, lock_timeout 5 s; fails above 120 s.
-- ROLLBACK (forward): the six hunks reversed (scripts/ops/harness/hq-fast/rollback-0559.md).
-- SELF-ASSERT: each hunk once and reversing; no other function or knob moved; grants, volatility, definer, search path, language and owner kept;
--   THE PROBE (rolled back): every answer above the same before and after, and the reads' times.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.hq_board_for(uuid)', 'public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)',
                                    'public.player_progress(uuid)']::text[];
  c_ua     constant uuid := '00000000-0559-4000-8000-0000000000a1';
  c_ub     constant uuid := '00000000-0559-4000-8000-0000000000b1';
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
  v_asks int;
  v_lis uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
begin
  perform set_config('statement_timeout', '180s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_hunked) u(q) where to_regprocedure(u.q) is null) or to_regprocedure('world.best_sales(uuid,uuid)') is null
     or to_regprocedure('public.sea_closed(uuid,uuid)') is null or to_regprocedure('world.board_passages(uuid,uuid,uuid,numeric)') is null
     or v_lis is null or not exists (select 1 from public.officers o where o.code = 'BARROS') then
    raise exception '0559 refuses: a function it cuts or reads, Lisbon or the probe''s captain is not in this world';
  end if;
  if exists (select 1 from public.players p where p.company_name in ('Casa Bolsa 0559', 'Casa Simples 0559')) then
    raise exception '0559 refuses: a probe''s company name is taken';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text || ':' || p.prolang::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;

  -- ── 2. THE HUNKS (each OLD text once in the live body; each reverses) ──
  create temp table hunks_0559 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0559 values
  ('public.hq_board_for(uuid)', 1,
$h$                                from (select case when public.sea_courses_on() then public.sale_lines(f.id, f.port_id, s.e, v_stops->(s.e->>'port')) end as x) l
$h$,
$h$                                -- 0559: asked ONCE a card (offset 0: the planner drew this sub-select up, and the lines were written twice, for the test below and for the value)
                                from (select case when public.sea_courses_on() then public.sale_lines(f.id, f.port_id, s.e, v_stops->(s.e->>'port')) end as x offset 0) l
$h$),
  ('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)', 1,
$h$            public.sea_refusal(p_title, p_wave,
              (select array_agg(z.code) from public.sea_zones z
                where z.code = any (coalesce(p_zones, '{}'::text[]))
                  -- 0510: a merchant (no title) keeps the groups of the seas as they were before it
                  and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) is distinct from p_lie_title and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) is distinct from p_home_title), null, case when p_title is not null then public.sea_open_rung() end)$h$,
$h$            -- 0559: THIS LOT'S SEAS ARE LISTED FIRST, AND A LOT WITH NONE ASKS NOTHING (the rule answers null for no sea: asked for one sea, two of the three lots are empty)
            (select public.sea_refusal(p_title, p_wave, l.z, null, case when p_title is not null then public.sea_open_rung() end)
               from (select (select array_agg(z.code) from public.sea_zones z
                              where z.code = any (coalesce(p_zones, '{}'::text[]))
                                -- 0510: a merchant (no title) keeps the groups of the seas as they were before it
                                and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) is distinct from p_lie_title and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) is distinct from p_home_title) as z offset 0) l
              where l.z is not null)$h$),
  ('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)', 2,
$h$            public.sea_refusal(case when p_title is not null then greatest(p_title, p_lie_title, p_home_title) end,
                               case when p_wave is not null then greatest(p_wave, case when p_lie_title is not distinct from p_home_title then greatest(p_lie_wave, p_home_wave) else p_lie_wave end) end,
              (select array_agg(z.code) from public.sea_zones z where z.code = any (coalesce(p_zones, '{}'::text[])) and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) = p_lie_title), null, case when p_title is not null then public.sea_open_rung(p_lie_title is not distinct from p_home_title) end)$h$,
$h$            -- 0559: THIS LOT'S SEAS ARE LISTED FIRST, AND A LOT WITH NONE ASKS NOTHING (the rule answers null for no sea: asked for one sea, two of the three lots are empty)
            (select public.sea_refusal(case when p_title is not null then greatest(p_title, p_lie_title, p_home_title) end,
                               case when p_wave is not null then greatest(p_wave, case when p_lie_title is not distinct from p_home_title then greatest(p_lie_wave, p_home_wave) else p_lie_wave end) end, l.z, null, case when p_title is not null then public.sea_open_rung(p_lie_title is not distinct from p_home_title) end)
               from (select (select array_agg(z.code) from public.sea_zones z where z.code = any (coalesce(p_zones, '{}'::text[])) and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) = p_lie_title) as z offset 0) l
              where l.z is not null)$h$),
  ('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)', 3,
$h$            public.sea_refusal(case when p_title is not null then greatest(p_title, p_home_title) end,
                               case when p_wave is not null then greatest(p_wave, p_home_wave) end,
              (select array_agg(z.code) from public.sea_zones z
                where z.code = any (coalesce(p_zones, '{}'::text[])) and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) = p_home_title and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) is distinct from p_lie_title), null, case when p_title is not null then public.sea_open_rung(true) end)$h$,
$h$            -- 0559: THIS LOT'S SEAS ARE LISTED FIRST, AND A LOT WITH NONE ASKS NOTHING (the rule answers null for no sea: asked for one sea, two of the three lots are empty)
            (select public.sea_refusal(case when p_title is not null then greatest(p_title, p_home_title) end,
                               case when p_wave is not null then greatest(p_wave, p_home_wave) end, l.z, null, case when p_title is not null then public.sea_open_rung(true) end)
               from (select (select array_agg(z.code) from public.sea_zones z
                              where z.code = any (coalesce(p_zones, '{}'::text[])) and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) = p_home_title and (case when p_title is null then coalesce(z.title_was, z.title_min) else z.title_min end) is distinct from p_lie_title) as z offset 0) l
              where l.z is not null)$h$),
  ('public.sea_judge(integer,numeric,text[],integer,integer,integer,integer)', 4,
$h$) as x) r   -- 0541: her home waters stay open
$h$,
$h$) as x offset 0) r   -- 0541: her home waters stay open
   -- 0559: THE ANSWER IS WORKED OUT ONCE (offset 0: drawn up by the planner, a refusal was asked again for the test below and twice more for its figures)
$h$),
  ('public.player_progress(uuid)', 1,
$h$  -- Read off the LEDGER's own movements, not off a payload field, so a verb that one day writes a
  -- differently-shaped payload still counts correctly. This is 0014's rule, kept.
  select coalesce(sum(abs(l.ducats_delta)), 0) into v_turnover
    from public.ledger l
    join public.events e on e.id = l.ref_event_id
   where l.player_id = p_player
     and e.kind in ('BOUGHT', 'SOLD');

  select count(distinct e.payload->>'to') into v_ports
    from public.events e
   where e.player_id = p_player
     and e.kind = 'VOYAGE_REPORT'
     and e.payload ? 'to';

  -- THE HALF THAT IS NEW. total_nm has been on every voyage report since 0036; nothing was asking.
  -- 0127: THE COMBAT TRACK rides THIS scan — while lit, each report's PIRATES days at fight_points
  -- (EVADED 5, DRIVEN_OFF 15); dark, the case below is never true and nothing more is read. A
  -- merchant's levels are constant (owner, 2026-10-15): never derived.
  if v_bite then
    v_lit := not exists (select 1 from public.players p where p.id = p_player and p.is_npc);
  end if;
  select coalesce(sum((e.payload->>'total_nm')::numeric), 0),
         coalesce(sum(case when v_lit and e.payload ? 'voyage_id' then
                        (select sum(public.fight_points(ve.payload->>'outcome')) from public.voyage_events ve
                          where ve.voyage_id = (e.payload->>'voyage_id')::uuid and ve.kind = 'PIRATES') end), 0)
    into v_nm, v_combat
    from public.events e
   where e.player_id = p_player
     and e.kind = 'VOYAGE_REPORT'
     and e.payload ? 'total_nm';

  -- 0148 (D11): coin given INTO cities (Invest, Donate) counts as turnover does, off the ledger; and
  -- each day as a mayor (a MAYOR_DAY event) counts fame_per_mayor_day.
  select coalesce(sum(abs(l.ducats_delta)), 0) into v_given
    from public.ledger l
    join public.events e on e.id = l.ref_event_id
   where l.player_id = p_player
     and e.kind in ('INVESTED', 'DONATED');
  select count(*) into v_mdays from public.events e where e.player_id = p_player and e.kind = 'MAYOR_DAY';
$h$,
$h$  -- Read off the LEDGER's own movements, not off a payload field, so a verb that one day writes a
  -- differently-shaped payload still counts correctly. This is 0014's rule, kept.
  -- 0559: HER LEDGER AND HER EVENTS ARE EACH READ ONCE. Five reads of the same rows (her ledger joined to its events twice: her turnover, then
  -- what she gave; her events three times: the ports, the miles with the fights, her days as a mayor) are two, each figure the same sum over
  -- the same rows (FILTER). This is read by every reader of her title and of her captains: dozens of times in one HQ read.
  -- 0148 (D11): coin given INTO cities (Invest, Donate) counts as turnover does, off the ledger.
  select coalesce(sum(abs(l.ducats_delta)) filter (where e.kind in ('BOUGHT', 'SOLD')), 0),
         coalesce(sum(abs(l.ducats_delta)) filter (where e.kind in ('INVESTED', 'DONATED')), 0)
    into v_turnover, v_given
    from public.ledger l
    join public.events e on e.id = l.ref_event_id
   where l.player_id = p_player
     and e.kind in ('BOUGHT', 'SOLD', 'INVESTED', 'DONATED');

  -- THE HALF THAT IS NEW. total_nm has been on every voyage report since 0036; nothing was asking.
  -- 0127: THE COMBAT TRACK rides THIS scan — while lit, each report's PIRATES days at fight_points
  -- (EVADED 5, DRIVEN_OFF 15); dark, the case below is never true and nothing more is read. A
  -- merchant's levels are constant (owner, 2026-10-15): never derived.
  if v_bite then
    v_lit := not exists (select 1 from public.players p where p.id = p_player and p.is_npc);
  end if;
  -- the ports she reached, her miles and her fights, and (0148) each day as a mayor (a MAYOR_DAY event counts fame_per_mayor_day)
  select count(distinct e.payload->>'to') filter (where e.kind = 'VOYAGE_REPORT' and e.payload ? 'to'),
         coalesce(sum((e.payload->>'total_nm')::numeric) filter (where e.kind = 'VOYAGE_REPORT' and e.payload ? 'total_nm'), 0),
         coalesce(sum(case when v_lit and e.payload ? 'voyage_id' then
                        (select sum(public.fight_points(ve.payload->>'outcome')) from public.voyage_events ve
                          where ve.voyage_id = (e.payload->>'voyage_id')::uuid and ve.kind = 'PIRATES') end)
                    filter (where e.kind = 'VOYAGE_REPORT' and e.payload ? 'total_nm'), 0),
         count(*) filter (where e.kind = 'MAYOR_DAY')
    into v_ports, v_nm, v_combat, v_mdays
    from public.events e
   where e.player_id = p_player
     and e.kind in ('VOYAGE_REPORT', 'MAYOR_DAY');
$h$);

  -- ── 3. THE PROBE (rolled back): two companies at Lisbon, the switches as prod has them; every answer before and after the hunks ──
  begin
    update public.world_config set value = 'true'::jsonb
     where key in ('sea_conditions_bite', 'sea_courses_enabled', 'hq_board_enabled', 'fleet_jobs_enabled', 'levels_bite', 'crew_bite', 'jobs_wait_enabled', 'contracts_enabled');   -- as prod has them
    update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
    update public.world_config set value = '3600000'::jsonb where key = 'hq_board_budget_ms';   -- no board clock: both reads whole
    -- world.best_sales with its 2.5 s budget off for the probe (rolled back with it): no read compared here can be cut by a clock
    v_def := replace(pg_get_functiondef('world.best_sales(uuid,uuid)'::regprocedure), E'\r', '');
    if (length(v_def) - length(replace(v_def, c_budget_old, ''))) / length(c_budget_old) <> 1 then
      raise exception '0559 refuses: world.best_sales'' budget line is not found once';
    end if;
    execute replace(v_def, c_budget_old, c_budget_new);

    v_a := public.new_house(c_ua, 'Casa Bolsa 0559', 'PRT');
    v_b := public.new_house(c_ub, 'Casa Simples 0559', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    select f.id into v_fb from public.fleets f where f.player_id = v_b;
    select s.id into v_sh from public.ships s where s.fleet_id = v_fa order by s.is_flagship desc, s.id limit 1;
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id in (v_fa, v_fb);
    update public.players p set ducats = 50000 where p.id in (v_a, v_b);
    -- her history as a busy company's (public.player_progress has every kind of row to read): voyages with their miles, trades, a gift, a mayor's day
    for i in 1 .. 60 loop
      perform public.emit_event(v_a, 'VOYAGE_REPORT', jsonb_build_object('to', (array['SET', 'OPO', 'CAD', 'TAN', 'GIB'])[1 + i % 5], 'total_nm', 300 + i));
    end loop;
    perform public.emit_event(v_a, 'VOYAGE_REPORT', jsonb_build_object('to', 'FAO'));           -- a port with no miles
    perform public.emit_event(v_a, 'VOYAGE_REPORT', jsonb_build_object('total_nm', 77.5));      -- miles with no port
    for i in 1 .. 30 loop
      v_ev := public.emit_event(v_a, (array['BOUGHT', 'SOLD', 'INVESTED', 'DONATED', 'HIRED'])[1 + i % 5], '{}'::jsonb);
      perform public.credit(v_a, 'PROBE_0559', 100 + i, v_ev);
    end loop;
    perform public.emit_event(v_a, 'MAYOR_DAY', '{}'::jsonb);
    -- her captain as prod's: a Purser who plies Crafts, seated, past level 1 (as 0547's probe)
    v_r := public.sign_officer(v_a, 'BARROS', null);
    if (v_r->>'ok')::boolean is not true and v_r->>'error_code' is distinct from 'E_ALREADY_SIGNED' then
      raise exception '0559 self-assert FAIL: the probe''s captain was not signed: %', v_r;
    end if;
    if not exists (select 1 from public.captain_seats cs join public.player_officers po on po.id = cs.player_officer_id where po.player_id = v_a) then
      v_r := public.seat_captain_for(v_a, 'BARROS', v_sh, 1);
      if (v_r->>'ok')::boolean is not true then raise exception '0559 self-assert FAIL: the probe''s captain was not seated: %', v_r; end if;
    end if;
    insert into public.captain_active (player_officer_id, trait)
    select po.id, t.trait from public.player_officers po join public.officers o on o.id = po.officer_id and o.code = 'BARROS'
     cross join (values ('PURSER'), ('CRAFTS_TRADER')) t(trait)
     where po.player_id = v_a
    on conflict do nothing;
    update public.captain_xp cx set exploration = public.level_points(10), trading = public.level_points(10), combat = public.level_points(10)
     where cx.player_officer_id in (select po.id from public.player_officers po where po.player_id = v_a);

    create temp table ans_0559 (k text primary key, before text, after text) on commit drop;
    perform cmd.assume_identity(c_ua);
    perform world.fleets();   -- her voyages settled and the calendar wound once, before anything is compared
    perform cmd.assume_identity(c_ub);
    perform world.fleets();
    for v_n in 0 .. 1 loop
      -- her progress, and every company's of this world (and ten merchants'): the same figures from two reads as from five
      insert into ans_0559 (k, before)
      values ('progress', (select md5(string_agg(q.id::text || public.player_progress(q.id)::text, ',' order by q.id))
                             from (select p.id from public.players p where p.id in (v_a, v_b)
                                   union select z.id from (select p.id from public.players p where not p.is_npc order by p.created_at, p.id limit 40) z
                                   union select z.id from (select p.id from public.players p where p.is_npc order by p.id limit 10) z) q)
                          || '|' || public.player_progress(v_a)::text || '|' || coalesce(public.player_progress(null)::text, '-'))
      on conflict (k) do update set after = excluded.before;
      -- the seas' rule with its floors: every sea alone, all at once, each with the next two; 18 askers
      insert into ans_0559 (k, before)
      select 'judge', md5(string_agg(a.t || '/' || a.w || '/' || a.f || '/' || z.k || '=' || coalesce(public.sea_judge(a.title, a.wave, z.zones, a.lt, a.lw, a.ht, a.hw)::text, '-'), ';' order by a.t, a.w, a.f, z.k))
             || ':' || count(*) || ':' || count(public.sea_judge(a.title, a.wave, z.zones, a.lt, a.lw, a.ht, a.hw))
        from (select t.v as title, coalesce(t.v::text, 'n') as t, w.v as wave, coalesce(w.v::text, 'n') as w, fl.k as f, fl.lt, fl.lw, fl.ht, fl.hw
                from (values (null::int), (1), (3)) t(v)
               cross join (values (null::numeric), (20::numeric)) w(v)
               cross join (values ('a', null::int, null::int, null::int, null::int), ('b', 1, 10, 1, 10), ('c', 2, 25, 1, 10)) fl(k, lt, lw, ht, hw)) a
       cross join (select s.code as k, array[s.code] as zones from public.sea_zones s
                   union all select '*', array(select s.code from public.sea_zones s order by s.ord)
                   union all select s.code || '+', array(select n.code from public.sea_zones n where n.ord >= s.ord order by n.ord limit 3) from public.sea_zones s
                   union all select '0', '{}'::text[] union all select 'null', null::text[]) z
      on conflict (k) do update set after = excluded.before;
      insert into ans_0559 (k, before) values ('closed', public.sea_closed(v_a, v_fa)::text || '|' || public.sea_closed(v_b, v_fb)::text)
      on conflict (k) do update set after = excluded.before;
      perform cmd.assume_identity(c_ua);
      insert into ans_0559 (k, before)
      values ('passages', world.board_passages(v_a, v_fa, v_lis, (select sr.cap_nm from public.supply_reach(v_fa) sr))::text)
      on conflict (k) do update set after = excluded.before;
      perform world.hq_board();   -- warm
      v_t := clock_timestamp();
      insert into ans_0559 (k, before) values ('hq_a', (world.hq_board() - 'ms')::text) on conflict (k) do update set after = excluded.before;
      v_ms := v_ms || round(extract(epoch from clock_timestamp() - v_t) * 1000);
      v_t := clock_timestamp();
      for i in 1 .. 20 loop perform public.player_progress(v_a); end loop;
      v_ms := v_ms || round(extract(epoch from clock_timestamp() - v_t) * 1000);
      v_t := clock_timestamp();
      perform public.sea_closed(v_a, v_fa);
      v_ms := v_ms || round(extract(epoch from clock_timestamp() - v_t) * 1000);
      perform cmd.assume_identity(c_ub);
      insert into ans_0559 (k, before) values ('hq_b', (world.hq_board() - 'ms')::text) on conflict (k) do update set after = excluded.before;
      exit when v_n = 1;

      -- THE HUNKS (in the probe; made again for good in step 4)
      for v_h in select h.fn from hunks_0559 h group by h.fn order by h.fn loop
        v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
        for x in select * from hunks_0559 h where h.fn = v_h.fn order by h.ord loop
          if (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old) <> 1 then
            raise exception '0559 refuses: hunk % of % is not in its live body once', x.ord, x.fn;
          end if;
          v_def := replace(v_def, x.old, x.new);
        end loop;
        execute v_def;
      end loop;
    end loop;
    if exists (select 1 from ans_0559 a where a.after is distinct from a.before or a.before is null)
       or (select count(*) from ans_0559) <> 6 then
      select string_agg(a.k || ': ' || left(coalesce(a.before, '-'), 200) || ' / ' || left(coalesce(a.after, '-'), 200), '; ') into v_note
        from ans_0559 a where a.after is distinct from a.before or a.before is null;
      raise exception '0559 self-assert FAIL: an answer moved: %', coalesce(v_note, (select count(*) from ans_0559)::text || ' answers, not 6');
    end if;
    select count(*) into v_kc from jsonb_array_elements((select a.before from ans_0559 a where a.k = 'hq_a')::jsonb->'moves') m where m->>'kind' = 'trade';
    v_asks := split_part((select a.before from ans_0559 a where a.k = 'judge'), ':', 2)::int;
    -- the probe asked what matters: her progress holds every kind of figure, and the rule was asked of seas it refuses and seas it does not
    if (public.player_progress(v_a) #>> '{trading,turnover}')::numeric <= 0 or (public.player_progress(v_a) #>> '{trading,given}')::numeric <= 0
       or (public.player_progress(v_a) #>> '{trading,mayor_days}')::int <> 1 or (public.player_progress(v_a) #>> '{exploration,ports_reached}')::int <> 6
       or (public.player_progress(v_a) #>> '{exploration,nm_sailed}')::numeric <> 19907.5
       or split_part((select a.before from ans_0559 a where a.k = 'judge'), ':', 3)::int not between 1 and v_asks - 1 then
      raise exception '0559 self-assert FAIL: the probe asked nothing that matters (her progress %; the rule % asks, % refused)', public.player_progress(v_a), v_asks,
        split_part((select a.before from ans_0559 a where a.k = 'judge'), ':', 3);
    end if;
    v_note := format('6 answers the same (HQ with %s trade cards and a new company''s, her passages, the seas shut to each, every company''s progress, the seas'' rule over %s asks); her HQ %s -> %s ms, 20 reads of her progress %s -> %s ms, the seas shut to her %s -> %s ms',
                     v_kc, v_asks, v_ms[1], v_ms[4], v_ms[2], v_ms[5], v_ms[3], v_ms[6]);
    raise exception using errcode = 'ZX559', message = 'PROBE_ROLLBACK_0559';
  exception when sqlstate 'ZX559' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Bolsa 0559', 'Casa Simples 0559')) then
    raise exception '0559 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 4. THE HUNKS FOR GOOD (the probe's were rolled back with it) ──
  for v_h in select h.fn from hunks_0559 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0559 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0559 refuses: hunk % of % is found % times in the live body, not once', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0559 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0559 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0559 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── 5. SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_fn_before then
    raise exception '0559 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text || ':' || p.prolang::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0559 self-assert FAIL: the grants, volatility, definer, search path, language or owner of a hunked body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0559 self-assert FAIL: a knob moved';
  end if;
  if (select count(*) from regexp_matches(pg_get_functiondef('public.player_progress(uuid)'::regprocedure), 'from public\.(ledger|events) [le]\M', 'g')) <> 2 then
    raise exception '0559 self-assert FAIL: public.player_progress does not read her ledger and her events once each';
  end if;

  if clock_timestamp() - v_t0 > interval '120 seconds' then
    raise exception '0559 self-assert FAIL: the file took % (budget 120 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0559 self-assert ok: HQ IS READ WITH LESS WORK. Each hunk once and reversing; no other function or knob moved. Probe: %. % ms.', v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
