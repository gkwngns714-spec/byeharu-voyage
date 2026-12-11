-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (dark; lit, a harbour in a closed square refuses a trade, an HQ and a planned route "<name> is closed for now")
-- 0573 - THE SQUARES ARE THE ONE RULE  (dark: the owner's switch map_squares_on, false, as 0570 left it)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-11 (row 413): "make the map into sections by rectangle or square, only open part at start". docs/design/remaster-2026-12-11/PLAN.md
--   section 5: "A port in a closed square cannot be reached, bought at or sailed to; a course may not cross a closed square. This replaces the
--   seas_open_rung boundary (0541); the two never stand side by side." 0570 made the squares and asked them at the door (public.sea_gate), the
--   passages (voyage.reach_passage) and the quiet harbours; its own header named what it did not ask. This file asks the squares there too, so that
--   with the switch lit EVERY place that asked the rung asks the squares, and the rung answers nothing (0570: public.sea_open_rung is null lit).
--   docs/dev-log/2026-12-11-squares-one-rule.md.
--
-- ONE COMPARISON POINT: public.square_shut (0570), and nothing else reads map_squares.open. Asked through:
--   public.square_refusal(player, squares)   0570, THE ONE REFUSAL (E_SEA_CLOSED "<name> is closed for now"; a merchant or nobody: never).
--   public.harbour_square(port)        NEW. The square a harbour lies in (public.square_of of its point).
--   public.port_square_refusal(player, port)   NEW. square_refusal of that one square: the trade, the storage sale and the HQ ask it.
--   public.leg_squares(from, to)       NEW. The squares a leg between two harbours touches: the harbour she leaves, then public.course_squares of the
--                                      stored course (public.sea_course) and the harbour she makes for. The planner's and the board's tags ask it.
-- THE HUNKS (each once in its live body, each reversing; every one asks the squares only while public.squares_on):
--   cmd.do_buy, cmd.do_sell            THE TRADE: a harbour in a shut square trades with no company (raised by cmd.refuse, the one raiser).
--   public.storage_sale_for            THE STORAGE SALE (cmd.sell_stored's body): the same.
--   public.hq_open_refusal             THE HQ: no HQ in a harbour of a shut square, asked before every other reason but the switch and the harbour.
--   public.company_bring_home          0541's one move home: lit, a capital in a shut square lies outside (the rung is null lit, so it read nothing).
--   public.sea_routes (2 hunks)        THE PLANNER'S AND THE BOARD'S SEA TAGS (world.good_board, world.best_sales; world.route_legs asks the door per
--                                      leg already): a route any of whose legs touches a shut square wears that square's refusal, before every sea's.
-- THE RUNG, RETIRED AS A JUDGE: lit, public.sea_open_rung answers null (0570), so every reader of 0541's knob (public.sea_refusal p_open, sea_judge,
--   sea_passes, sea_pass_from, seas_kept, sea_more, world.sea_conditions, hq_open_refusal, quiet_ports, company_bring_home) compares nothing
--   with it; the squares judge alone. Dark, the rung judges as today: THE ROLLBACK IS THE SWITCH. The knob and its readers are dropped in the file
--   that follows the owner lighting the squares (stated, not done here: dropping them now would leave no rollback).
-- NOT CHANGED: any merchant (never asked), any sea, zone, ask, level, course, harbour, strait or channel; public.sea_gate (a SAIL always carries a
--   course, cmd.do_sail's own or the straight line, so the door judges every square the passage touches); world.sea_conditions (it lists zones; the
--   squares are served by world.snapshot().map_squares).
-- PROD BEFORE (read only, head 0572; scripts/ops/harness/map-squares/closed-squares.sql): listed in the PR. NOT MOVED (the owner: a fresh world on
--   launch day).
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. Tick: dark one config read per trade press; lit one square read more.
-- LOCKS: CREATE FUNCTION x3; CREATE OR REPLACE x6 by hunks. TIME: well under a second. BUDGET: statement_timeout 60 s, lock_timeout 5 s; fails above 45 s.
-- ROLLBACK (forward): QUICK, THE SWITCH (as 0570): update public.world_config set value = 'false'::jsonb where key = 'map_squares_on'.
--   FULL: the seven hunks reversed (OLD texts below) and the three functions dropped.
-- SELF-ASSERT: each hunk once and reversing; no other function or knob moved; nothing reachable by a client; DARK, THE ANSWERS UNMOVED (for a probe
--   company at Lisbon: the sea tags of a route to every harbour, the HQ refusal at every harbour, the move home); LIT, THE PROBE (rolled back):
--   the tags refuse Tenerife, Pustozersk and a route through Tenerife by their squares and leave Cadiz; a leg to Tenerife is refused by its square;
--   at Tenerife a buy, a sell, a storage sale and an HQ are refused by its square, and none of them is dark.
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_new    constant text[] := array['public.harbour_square(uuid)', 'public.port_square_refusal(uuid,uuid)', 'public.leg_squares(uuid,uuid)']::text[];
  c_hunked constant text[] := array['cmd.do_buy(uuid,jsonb)', 'cmd.do_sell(uuid,jsonb)', 'public.storage_sale_for(uuid,uuid,uuid,numeric)',
                                    'public.hq_open_refusal(uuid,uuid)', 'public.company_bring_home(uuid)', 'public.sea_routes(uuid,integer,numeric,jsonb)']::text[];
  c_uid    constant uuid := '00000000-0573-4000-8000-0000000000a1';
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  v_def       text;
  v_pre       text;
  v_n         int;
  v_fn_before text;
  v_meta      text;
  v_cfg_before text;
  v_ans       text;
  v_acc       text;
  v_lived     boolean := false;
  v_note      text := '';
  v_a    uuid;
  v_fa   uuid;
  v_r    jsonb;
  v_msg  text;
  v_good uuid := (select g.id from public.goods g order by g.code limit 1);
  v_lis  uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_ten  uuid := (select p.id from public.ports p where p.code = 'TEN' and p.kind = 'HARBOUR');
  v_cad  uuid := (select p.id from public.ports p where p.code = 'CAD' and p.kind = 'HARBOUR');
  v_pus  uuid := (select p.id from public.ports p where p.code = 'PUS' and p.kind = 'HARBOUR');
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_new) u(q) where to_regprocedure(u.q) is not null) then
    raise exception '0573 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_hunked) u(q) where to_regprocedure(u.q) is null) or to_regclass('public.map_squares') is null
     or to_regprocedure('public.square_refusal(uuid,text[])') is null or to_regprocedure('public.course_squares(jsonb,uuid)') is null
     or v_lis is null or v_ten is null or v_cad is null or v_pus is null or v_good is null then
    raise exception '0573 refuses: 0570, a function it cuts, a good, or Lisbon, Tenerife, Cadiz or Pustozersk is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGES: every other function, the knobs, and the dark answers ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;

  -- the dark answers, read before and after in a rolled-back block, the switches as prod has them and the HQs in use: for a probe company at
  -- Lisbon, the sea tags of a route from Lisbon to every harbour and of one through Tenerife, the HQ refusal at every harbour, the move home
  for v_n in 1 .. 2 loop
    v_acc := '';
    begin
      update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'fleet_jobs_enabled', 'quiet_seas_enabled', 'hq_cities_enabled');
      update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
      v_a := public.new_house(c_uid, 'Casa Regra 0573', 'PRT');
      select f.id into v_fa from public.fleets f where f.player_id = v_a;
      update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
      v_acc := v_acc || md5(public.sea_routes(v_fa, public.title_level(v_a), public.fleet_wave(v_fa),
                               (select jsonb_agg(jsonb_build_array('LIS', p.code) order by p.code) from public.ports p where p.kind = 'HARBOUR')
                               || '[["LIS", "TEN", "CAD"], ["CAD"], []]'::jsonb)::text) || ','
                     || (select md5(string_agg(p.code || ':' || coalesce(public.hq_open_refusal(v_a, p.id)::text, '-'), ',' order by p.code))
                           from public.ports p where p.kind = 'HARBOUR') || ','
                     || md5(public.company_bring_home(v_a)::text);
      raise exception using errcode = 'ZX573', message = 'ANSWERS_ROLLBACK_0573';
    exception when sqlstate 'ZX573' then
      null;
    end;
    if v_n = 1 then
      v_ans := v_acc;
      if (length(v_ans) - length(replace(v_ans, ',', ''))) <> 2 then
        raise exception '0573 self-assert FAIL: the answers before were not read: %', v_ans;
      end if;

      -- ── 2. THE FUNCTIONS ──
      execute $f$
create function public.harbour_square(p_port uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0573: THE SQUARE A HARBOUR LIES IN (public.square_of of its point). Null for no such place.
  select public.square_of(p.lat::float8, p.lon::float8) from public.ports p where p.id = p_port
$body$
      $f$;
      execute $f$
create function public.port_square_refusal(p_player uuid, p_port uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0573: MAY THIS COMPANY DO BUSINESS IN THIS HARBOUR (a trade, a storage sale, an HQ)? public.square_refusal of the square it lies in: null when
  -- open, for a merchant or nobody, and always while the squares are dark; else E_SEA_CLOSED "<name> is closed for now".
  select public.square_refusal(p_player, array_remove(array[public.harbour_square(p_port)], null))
$body$
      $f$;
      execute $f$
create function public.leg_squares(p_from uuid, p_to uuid)
returns text[]
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0573: THE SQUARES THAT JUDGE A LEG BETWEEN TWO HARBOURS, in passage order, each once. When a harbour of the leg lies in a shut square
  -- (public.square_shut), the two harbours' squares: that settles it and the course is not walked (a long course costs a board). Else the harbour
  -- she leaves, the stored course (public.sea_course, walked as public.course_squares walks a course) and the harbour she makes for; no stored
  -- course: the two harbours.
  select coalesce(array_agg(y.s order by y.o), '{}'::text[])
    from (select x.s, min(x.o) as o
            from (select public.harbour_square(p_from) as a, public.harbour_square(p_to) as b) h
           cross join lateral unnest(array[h.a] || case when public.square_shut(h.a) or public.square_shut(h.b) then array[h.b]
                                                        else public.course_squares(public.sea_course(p_from, p_to), p_to) end) with ordinality x(s, o)
           where x.s is not null
           group by x.s) y
$body$
      $f$;
      revoke all on function public.harbour_square(uuid) from public, anon, authenticated, service_role;
      revoke all on function public.port_square_refusal(uuid, uuid) from public, anon, authenticated, service_role;
      revoke all on function public.leg_squares(uuid, uuid) from public, anon, authenticated, service_role;

      -- ── 3. THE HUNKS ──
      for v_h in
        select * from (values
          (1, 'cmd.do_buy(uuid,jsonb)',
           $o$  select culture into v_culture from public.ports where id = f.port_id;$o$,
           $o$  -- 0573 (owner row 413): THE SQUARES. A harbour in a shut square trades with no company (public.port_square_refusal; a merchant is never
  -- asked). Dark: not read.
  if public.squares_on() then
    perform cmd.refuse(x.r) from (select public.port_square_refusal(f.player_id, f.port_id) as r) x where x.r is not null;
  end if;
  select culture into v_culture from public.ports where id = f.port_id;$o$),
          (2, 'cmd.do_sell(uuid,jsonb)',
           $o$  select culture into v_culture from public.ports where id = f.port_id;$o$,
           $o$  -- 0573 (owner row 413): THE SQUARES. A harbour in a shut square trades with no company (public.port_square_refusal; a merchant is never
  -- asked). Dark: not read.
  if public.squares_on() then
    perform cmd.refuse(x.r) from (select public.port_square_refusal(f.player_id, f.port_id) as r) x where x.r is not null;
  end if;
  select culture into v_culture from public.ports where id = f.port_id;$o$),
          (3, 'public.storage_sale_for(uuid,uuid,uuid,numeric)',
           $o$    raise exception 'E_NO_SUCH_PORT: there is no such city' using errcode = 'P0001';
  end if;$o$,
           $o$    raise exception 'E_NO_SUCH_PORT: there is no such city' using errcode = 'P0001';
  end if;
  -- 0573 (owner row 413): THE SQUARES. A harbour in a shut square buys nothing of a company (public.port_square_refusal). Dark: not read.
  if public.squares_on() then
    perform cmd.refuse(x.r) from (select public.port_square_refusal(p_player, p_port) as r) x where x.r is not null;
  end if;$o$),
          (4, 'public.hq_open_refusal(uuid,uuid)',
           $o$  v_slot := (select coalesce(max(h.slot), 0) + 1 from public.company_hqs h where h.player_id = p_player);$o$,
           $o$  -- 0573 (owner row 413): THE SQUARES. No HQ in a harbour of a shut square (public.port_square_refusal), before every other reason. Dark: not read.
  if public.squares_on() then
    v_bad := public.port_square_refusal(p_player, p_port);
    if v_bad is not null then
      return v_bad;
    end if;
  end if;
  v_slot := (select coalesce(max(h.slot), 0) + 1 from public.company_hqs h where h.player_id = p_player);$o$),
          (5, 'public.company_bring_home(uuid)',
           $o$  if v_home is null or v_rung > coalesce(public.sea_open_rung(), v_rung) then$o$,
           $o$  if v_home is null or v_rung > coalesce(public.sea_open_rung(), v_rung)
     or public.square_shut(public.harbour_square(v_home)) then   -- 0573: lit, the rung is null and a capital in a shut square lies outside$o$),
          (6, 'public.sea_routes(uuid,integer,numeric,jsonb)',
           $o$  -- Dark, the plain rule once per distinct set of seas, as before (the tag is then a reading).$o$,
           $o$  -- 0573 (owner row 413): THE SQUARES, lit only (public.squares_on). The squares each distinct leg touches (public.leg_squares: the harbour she
  -- leaves, the stored course, the harbour she makes for), a route's in leg order; the first shut one refuses (public.square_refusal, the one refusal)
  -- and stands before every sea's answer. No way home, kept sea or floor passes it (as at the door, public.sea_gate).
  sq_leg as materialized (
    select d.a, d.b, public.leg_squares(d.a, d.b) as squares
      from (select distinct ha.id as a, hb.id as b
              from pt a
              join pt b on b.i = a.i and b.k = a.k + 1
              join harbour ha on ha.code = a.code
              join harbour hb on hb.code = b.code
             where a.code <> b.code and public.squares_on()) d),
  sq as materialized (
    select a.i, public.square_refusal((select f.player_id from public.fleets f where f.id = p_fleet), array_agg(u.s order by a.k, u.o)) as refusal
      from pt a
      join pt b on b.i = a.i and b.k = a.k + 1
      join harbour ha on ha.code = a.code
      join harbour hb on hb.code = b.code
      join sq_leg l on l.a = ha.id and l.b = hb.id
     cross join lateral unnest(l.squares) with ordinality u(s, o)
     where a.code <> b.code
     group by a.i),
  -- Dark, the plain rule once per distinct set of seas, as before (the tag is then a reading).$o$),
          (7, 'public.sea_routes(uuid,integer,numeric,jsonb)',
           $o$           case when public.seas_judged()
                then (select s.refusal from seen s where s.zone = any (r.asked) and s.refusal is not null order by s.lot, s.ord limit 1)
                else v.refusal end as refusal$o$,
           $o$           coalesce((select q.refusal from sq q where q.i = r.i),   -- 0573: a shut square first
           case when public.seas_judged()
                then (select s.refusal from seen s where s.zone = any (r.asked) and s.refusal is not null order by s.lot, s.ord limit 1)
                else v.refusal end) as refusal$o$)
        ) t(o, fn, old, new)
        order by t.o
      loop
        v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
        v_pre := v_def;
        if (length(v_def) - length(replace(v_def, v_h.old, ''))) / length(v_h.old) <> 1 then
          raise exception '0573 refuses: hunk % of % is not in its live body once', v_h.o, v_h.fn;
        end if;
        execute replace(v_def, v_h.old, v_h.new);
        v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
        if (length(v_def) - length(replace(v_def, v_h.new, ''))) / length(v_h.new) <> 1 or replace(v_def, v_h.new, v_h.old) <> v_pre then
          raise exception '0573 self-assert FAIL: hunk % of % is not in the new body once, or does not reverse', v_h.o, v_h.fn;
        end if;
      end loop;
    end if;
  end loop;

  -- ── 4. SELF-ASSERT: the catalog, the grants, the knobs, the dark answers ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_new) u(q)))) <> v_fn_before then
    raise exception '0573 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0573 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut function moved';
  end if;
  if exists (select 1 from unnest(c_new) u(q)
              where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute'))
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0573 self-assert FAIL: a new function is reachable by a client';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before
     or (select c.value from public.world_config c where c.key = 'map_squares_on') is distinct from 'false'::jsonb then
    raise exception '0573 self-assert FAIL: a knob moved, or the switch is not dark';
  end if;
  if v_acc is distinct from v_ans then
    raise exception '0573 self-assert FAIL: a dark answer moved (the sea tags, the HQ refusal or the move home)';
  end if;
  if public.harbour_square(v_lis) <> 'N30W015' or public.harbour_square(v_ten) <> 'N15W030'
     or (public.leg_squares(v_lis, v_cad))[1] <> 'N30W015' or not ('N15W030' = any (public.leg_squares(v_lis, v_ten))) then
    raise exception '0573 self-assert FAIL: a harbour or a leg is read in the wrong square (% / %)', public.leg_squares(v_lis, v_cad), public.leg_squares(v_lis, v_ten);
  end if;

  -- ── 5. THE PROBE, LIT (rolled back; its own company at Lisbon; the switches as prod has them, the knob 1, the HQs in use) ──
  begin
    update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'sea_courses_enabled', 'fleet_jobs_enabled', 'quiet_seas_enabled', 'hq_cities_enabled', 'map_squares_on');
    update public.world_config set value = '1'::jsonb where key = 'seas_open_rung';
    v_a := public.new_house(c_uid, 'Casa Regra 0573', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
    if public.sea_open_rung() is not null then
      raise exception '0573 self-assert FAIL: lit, the rung is still read';
    end if;
    -- the planner's and the board's tags
    v_r := public.sea_routes(v_fa, public.title_level(v_a), public.fleet_wave(v_fa), '[["LIS", "TEN"], ["LIS", "CAD"], ["LIS", "PUS"], ["LIS", "CAD", "TEN", "CAD"]]'::jsonb);
    if v_r #>> '{0,refusal,figures,square}' is distinct from 'N15W030' or v_r #>> '{0,refusal,code}' is distinct from 'E_SEA_CLOSED'
       or v_r #> '{1,refusal,figures}' ? 'square'
       or v_r #>> '{2,refusal,figures,square}' is distinct from 'N60E045'
       or v_r #>> '{3,refusal,figures,square}' not in ('N15W015', 'N15W030') or v_r #>> '{3,refusal,figures,square}' is null or v_r #>> '{0,zone}' is distinct from 'N15W030' then
      raise exception '0573 self-assert FAIL: lit, the routes are not tagged by their squares: %', v_r;
    end if;
    -- a planned leg (THE leg judge, world.route_legs' and the route save's)
    v_r := voyage.leg_refusal(v_fa, v_ten, 100, null);
    if v_r #>> '{figures,square}' is distinct from 'N15W030' then
      raise exception '0573 self-assert FAIL: lit, a leg to Tenerife is not refused by its square: %', v_r;
    end if;
    -- the move home: Lisbon is open
    if (public.company_bring_home(v_a) ->> 'outside')::boolean is not false then
      raise exception '0573 self-assert FAIL: lit, a company of Lisbon is outside';
    end if;
    -- at Tenerife: buy, sell, storage sale, HQ
    update public.fleets set port_id = v_ten, lat = null, lon = null, status = 'DOCKED' where id = v_fa;
    v_msg := null;
    begin
      perform cmd.do_buy(v_fa, jsonb_build_object('good', v_good, 'qty', 1));
    exception when others then
      v_msg := sqlerrm;
    end;
    v_note := coalesce(v_msg, '-');
    if v_msg not like 'E_SEA_CLOSED:%' or v_msg is null then
      raise exception '0573 self-assert FAIL: lit, a buy at Tenerife is not refused by its square: %', v_msg;
    end if;
    v_msg := null;
    begin
      perform cmd.do_sell(v_fa, jsonb_build_object('good', v_good, 'qty', 1));
    exception when others then
      v_msg := sqlerrm;
    end;
    if v_msg not like 'E_SEA_CLOSED:%' or v_msg is null then
      raise exception '0573 self-assert FAIL: lit, a sale at Tenerife is not refused by its square: %', v_msg;
    end if;
    v_msg := null;
    begin
      perform public.storage_sale_for(v_a, v_ten, v_good, null);
    exception when others then
      v_msg := sqlerrm;
    end;
    if v_msg not like 'E_SEA_CLOSED:%' or v_msg is null then
      raise exception '0573 self-assert FAIL: lit, a storage sale at Tenerife is not refused by its square: %', v_msg;
    end if;
    v_r := public.hq_open_refusal(v_a, v_ten);
    if v_r #>> '{figures,square}' is distinct from 'N15W030' then
      raise exception '0573 self-assert FAIL: lit, an HQ at Tenerife is not refused by its square: %', v_r;
    end if;
    -- dark again: none of them is refused by a square
    update public.world_config set value = 'false'::jsonb where key = 'map_squares_on';
    v_msg := null;
    begin
      perform cmd.do_buy(v_fa, jsonb_build_object('good', v_good, 'qty', 1));
    exception when others then
      v_msg := sqlerrm;
    end;
    if v_msg like 'E_SEA_CLOSED:%' or public.hq_open_refusal(v_a, v_ten) -> 'figures' ? 'square'
       or public.sea_routes(v_fa, public.title_level(v_a), public.fleet_wave(v_fa), '[["LIS", "TEN"]]'::jsonb) #> '{0,refusal,figures}' ? 'square' then
      raise exception '0573 self-assert FAIL: dark, a square refuses (%)', v_msg;
    end if;
    raise exception using errcode = 'ZX573', message = 'PROBE_ROLLBACK_0573';
  exception when sqlstate 'ZX573' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = 'Casa Regra 0573')
     or (select c.value from public.world_config c where c.key = 'map_squares_on') is distinct from 'false'::jsonb then
    raise exception '0573 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0573 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0573 self-assert ok: THE SQUARES ARE THE ONE RULE (dark). Seven hunks, each once and reversing; every dark answer as before. Probe lit: Tenerife, Pustozersk tagged by their squares, Cadiz not; a leg, a buy ("%"), a sale, a storage sale and an HQ at Tenerife refused by its square. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
