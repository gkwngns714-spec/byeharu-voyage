-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (a repair: not one answer moves; the seas are judged faster)
-- 0542 - THE BOUNDARY IS READ CHEAPLY  (a repair of 0541; no switch, no knob, no table; not one answer moves)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-02 (after 0541 went live): "i press best run, assign or anything then assign, the workers fleet, always on waiting. why is this".
-- MEASURED ON PROD (read only, 2026-12-02 ~07:50 UTC, docs/dev-log/2026-12-02-boundary-fast.md): world.best_sales for her fleet at Lisbon took 3,055 ms and was
--   CUT by its 2.5 s clock after one good (none paying), so public.fleet_job_plan answered `wait: slow` ("prices are slow: asked again in two minutes"). One call
--   profiled (pg_stat_xact_user_functions, 2,811 ms): public.sea_open_rung 386 calls 149 ms SELF (a SECURITY DEFINER function with its own search_path is called,
--   never inlined: about 0.4 ms a call), public.sea_refusal 386 calls 267 ms self (0541 asks public.sea_conditions_on() for every row of every call), sea_judge 502
--   ms in all; the rest is older (public.player_progress 74 calls 626 ms, world.board_sell_memo 1,686 ms in all).
-- SUPERSEDES 0541's public.sea_open_rung(boolean) and public.seas_judged() (re-cut whole: the same bodies, made plain SQL so they are inlined) and re-cuts
--   public.sea_refusal by one hunk. A no-op for every answer (asserted below); everything that moves together moves here.
-- WHAT (0541's two readers made plain, its rule's switch read once a call; nothing else):
--   public.sea_open_rung(home)  REPLACED: the same body, a plain SQL function (no SECURITY DEFINER, no SET): the planner inlines it into its callers, as
--                               public.sea_conditions_on is inlined. Every caller is SECURITY DEFINER, so it reads world_config with the same rights as before.
--   public.seas_judged()        REPLACED the same way.
--   public.sea_refusal (1 hunk) the switch is read once a call (an uncorrelated sub-select, evaluated once), not once a sea row.
-- NOT CHANGED: any answer of the three (asserted over every knob 0..9, both switches, home or not, 8 levels x waves x 64 seas x p_open null/1/8); any other
--   function, grant or knob; the clock of world.best_sales (2.5 s).
-- MEASURED LOCALLY (PGlite, a Lisbon company, the switch lit; the 0541 bodies against these in one process, alternated four times): public.sea_closed x20
--   1,247 -> 970 ms (-22 %); world.best_sales 445 -> 472 ms (a level-1 company's board asks few seas: within the noise). On prod the sea part of her read was about
--   500 of 2,811 ms; this takes off what 0541 added to it (sea_open_rung's 149 ms and the per-row switch read), not the older cost.
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. Tick: less.
-- LOCKS: CREATE OR REPLACE x3. TIME: under a second. BUDGET: statement_timeout 90 s, lock_timeout 5 s; fails above 60 s.
-- ROLLBACK (forward): the three bodies as 0541 left them (pg_get_functiondef before this file; 0541's text).
-- SELF-ASSERT: the answers of the three unmoved (above); the hunk once and reversing; no other function or knob moved; the two readers are no longer SECURITY
--   DEFINER and keep no grant; THE PROBE (rolled back; its own company at Lisbon, the switch lit, the knob 1): her Best job's plan starts a run (lines, not a wait)
--   and the read is not cut.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_replaced constant text[] := array['public.sea_open_rung(boolean)', 'public.seas_judged()']::text[];
  c_hunked   constant text[] := array['public.sea_refusal(integer,numeric,text[],jsonb,integer)']::text[];
  v_t0        timestamptz := clock_timestamp();
  v_def       text;
  v_pre       text;
  v_n         int;
  v_fn_before text;
  v_meta      text;
  v_cfg_before text;
  v_ans       text;
  v_acc       text;
  v_rule      text;
  v_lived     boolean := false;
  v_note      text := '';
  v_old  constant text := $h$or ((p_open is null or public.sea_conditions_on())$h$;
  v_new  constant text := $h$or ((p_open is null or (select public.sea_conditions_on()))   -- 0542: read once a call$h$;
  v_a    uuid;
  v_fa   uuid;
  v_r    jsonb;
  v_bs   jsonb;
  v_ms   numeric;
begin
  perform set_config('statement_timeout', '90s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_replaced || c_hunked) u(q) where to_regprocedure(u.q) is null) then
    raise exception '0542 refuses: 0541 is not in this world';
  end if;
  if not (select p.prosecdef from pg_proc p where p.oid = 'public.sea_open_rung(boolean)'::regprocedure) then
    raise exception '0542 refuses: it has been applied once';
  end if;

  -- ── 1. THE PRE-IMAGES: every other function, the knobs, and the answers of the three ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_replaced || c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;
  v_acc := '';
  begin
    for v_n in 0 .. 9 loop
      update public.world_config set value = to_jsonb(v_n) where key = 'seas_open_rung';
      foreach v_def in array array['true', 'false'] loop
        update public.world_config set value = v_def::jsonb where key = 'sea_conditions_bite';
        v_acc := v_acc || v_n || ':' || v_def || ':' || (select coalesce(public.sea_open_rung()::text, '-') || '/' || coalesce(public.sea_open_rung(true)::text, '-') || '/' || public.seas_judged()::text || '/' ||
               (select md5(string_agg(k.l || z.code || coalesce(public.sea_refusal(k.l, k.w, array[z.code], null, k.o)::text, '-'), ',' order by k.l, k.w, k.o, z.code))
                  from public.sea_zones z cross join (values (1, 12::numeric, null::int), (1, 12, 1), (3, 30, 1), (6, null, 8), (11, 0, 1), (null, 12, null), (null, 75, null)) k(l, w, o))) || ',';
      end loop;
    end loop;
    raise exception using errcode = 'ZX542', message = 'ANSWERS_ROLLBACK_0542';
  exception when sqlstate 'ZX542' then
    null;
  end;
  v_ans := v_acc;
  if (length(v_ans) - length(replace(v_ans, ',', ''))) <> 20 then
    raise exception '0542 self-assert FAIL: the answers before were not read';
  end if;
  v_acc := '';

  -- ── 2. THE TWO READERS, PLAIN ──
  execute $f$
create or replace function public.sea_open_rung(p_home boolean default false)
returns integer
language sql
stable
security invoker
as $body$
  -- 0541: THE BOUNDARY AS THE RULE READS IT (world_config seas_open_rung): null when there is none (the knob at the top rung or above, or no row); else the
  -- knob, or, for the seas of her capital's rank (p_home), the top rung: her home waters are never shut by it.
  -- 0542: a plain SQL function (no SECURITY DEFINER, no SET): inlined into its callers, every one of them SECURITY DEFINER.
  select case when k.v is null or k.v >= t.top then null when p_home then t.top else k.v end
    from (select (select (c.value #>> '{}')::numeric::int from public.world_config c where c.key = 'seas_open_rung') as v) k
   cross join (select max(z.title_min) as top from public.sea_zones z) t
$body$
  $f$;
  execute $f$
create or replace function public.seas_judged()
returns boolean
language sql
stable
security invoker
as $body$
  -- 0541: ARE THE SEAS JUDGED AT ALL: while the conditions bite (0215's switch), or while the boundary stands (public.sea_open_rung). Every gatherer reads this
  -- where it read the switch alone; public.sea_refusal compares the level and the hull only while the switch bites.
  -- 0542: plain SQL, inlined into its callers.
  select public.sea_conditions_on() or public.sea_open_rung() is not null
$body$
  $f$;
  alter function public.sea_open_rung(boolean) reset all;
  alter function public.seas_judged() reset all;
  revoke all on function public.sea_open_rung(boolean) from public, anon, authenticated, service_role;
  revoke all on function public.seas_judged() from public, anon, authenticated, service_role;

  -- ── 3. THE HUNK: the rule reads the switch once a call ──
  v_def := replace(pg_get_functiondef('public.sea_refusal(integer,numeric,text[],jsonb,integer)'::regprocedure), E'\r', '');
  v_pre := v_def;
  if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
    raise exception '0542 refuses: the hunk of public.sea_refusal is not in its live body once';
  end if;
  execute replace(v_def, v_old, v_new);
  v_def := replace(pg_get_functiondef('public.sea_refusal(integer,numeric,text[],jsonb,integer)'::regprocedure), E'\r', '');
  if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 or replace(v_def, v_new, v_old) <> v_pre then
    raise exception '0542 self-assert FAIL: the hunk of public.sea_refusal is not in the new body once, or does not reverse';
  end if;

  -- ── 4. SELF-ASSERT: the catalog, the grants, the knobs, the answers ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_replaced || c_hunked) u(q)))) <> v_fn_before then
    raise exception '0542 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0542 self-assert FAIL: the grants, volatility, definer, search path or owner of public.sea_refusal moved';
  end if;
  if exists (select 1 from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_replaced) u(q)))
                and (p.prosecdef or p.proconfig is not null or p.provolatile <> 's' or p.prolang <> (select l.oid from pg_language l where l.lanname = 'sql')))
     or exists (select 1 from unnest(c_replaced) u(q)
                 where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute')
                    or has_function_privilege('service_role', u.q::regprocedure, 'execute'))
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0542 self-assert FAIL: a reader is still SECURITY DEFINER, keeps a search path, is not stable SQL, or is reachable by a client';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0542 self-assert FAIL: a knob moved';
  end if;
  begin
    for v_n in 0 .. 9 loop
      update public.world_config set value = to_jsonb(v_n) where key = 'seas_open_rung';
      foreach v_def in array array['true', 'false'] loop
        update public.world_config set value = v_def::jsonb where key = 'sea_conditions_bite';
        v_acc := v_acc || v_n || ':' || v_def || ':' || (select coalesce(public.sea_open_rung()::text, '-') || '/' || coalesce(public.sea_open_rung(true)::text, '-') || '/' || public.seas_judged()::text || '/' ||
               (select md5(string_agg(k.l || z.code || coalesce(public.sea_refusal(k.l, k.w, array[z.code], null, k.o)::text, '-'), ',' order by k.l, k.w, k.o, z.code))
                  from public.sea_zones z cross join (values (1, 12::numeric, null::int), (1, 12, 1), (3, 30, 1), (6, null, 8), (11, 0, 1), (null, 12, null), (null, 75, null)) k(l, w, o))) || ',';
      end loop;
    end loop;
    raise exception using errcode = 'ZX542', message = 'ANSWERS_ROLLBACK_0542';
  exception when sqlstate 'ZX542' then
    null;
  end;
  if v_acc is distinct from v_ans then
    raise exception '0542 self-assert FAIL: an answer of the boundary''s readers or of the rule moved';
  end if;

  -- ── 5. THE PROBE (its own company at Lisbon; rolled back): under the boundary, with the switch lit, her Best job starts a run ──
  begin
    update public.world_config set value = 'true'::jsonb where key in ('sea_conditions_bite', 'fleet_jobs_enabled', 'sea_courses_enabled');   -- as prod has them
    v_a := public.new_house('00000000-0542-4000-8000-0000000000a1', 'Casa Melhor 0542', 'PRT');
    perform cmd.assume_identity('00000000-0542-4000-8000-0000000000a1');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
    v_r := cmd.set_fleet_job(v_fa, 'best', '{}'::jsonb);
    if (v_r->>'ok')::boolean is not true then
      raise exception '0542 self-assert FAIL: the Best job was refused: %', v_r;
    end if;
    v_ms := extract(epoch from clock_timestamp()) * 1000;
    v_bs := world.best_sales(v_fa, (select p.id from public.ports p where p.code = 'LIS'));
    v_ms := round(extract(epoch from clock_timestamp()) * 1000 - v_ms);
    v_r := public.fleet_job_plan(v_fa);
    if public.sea_open_rung() is distinct from 1 or (v_bs->>'cut')::boolean or not (v_r ? 'lines') then
      raise exception '0542 self-assert FAIL: under the boundary a Lisbon fleet''s Best job does not start (read cut %, % ms): %', v_bs->>'cut', v_ms, left(v_r::text, 600);
    end if;
    v_note := format('a Lisbon company''s Best read %s ms, not cut, %s cards; her plan: %s to %s', v_ms, jsonb_array_length(v_bs->'goods'), v_r #>> '{note,good}', v_r #>> '{note,to}');
    raise exception using errcode = 'ZX542', message = 'PROBE_ROLLBACK_0542';
  exception when sqlstate 'ZX542' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = 'Casa Melhor 0542') then
    raise exception '0542 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  if clock_timestamp() - v_t0 > interval '60 seconds' then
    raise exception '0542 self-assert FAIL: the file took % (budget 60 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0542 self-assert ok: THE BOUNDARY IS READ CHEAPLY. The two readers plain SQL (inlined), the rule reads the switch once a call; every answer as before (knob 0..9, lit and dark); no other function or knob moved. Probe: %. % ms.', v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
