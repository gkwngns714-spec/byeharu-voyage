-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: one row, public.news_update('0596', ...): "A city pays less for a good it was sold much of. Repeat runs 5 trips a press."
-- 0596 - MONEY IS EARNED BY CHOOSING WELL  (three knobs moved, one knob and one column new, three functions new, three cut by hunks)
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-27: "keep going without my permissions, add and remove parts of the game for better experience. make it solid and
--   playable, fun". Measured (docs/dev-log/2026-12-27-money-is-earned-by-choosing-well.md; scripts/ops/harness/economy-pass/play.mjs):
--   the same hold sold to the same city paid the same all week, every map square was bought in the first evening, and one press of
--   Repeat traded for hours with nobody there.
--
-- 1. A CITY PAYS CLEARLY LESS THE SECOND AND THIRD TIME  (knobs price_fall_half_share, price_fall_min_target)
--      OLD: price_fall_half_share production 1 (lit "gentle" by the owner's word of 2026-12-22; the chain's own value 0.2, 0589);
--           price_fall_min_target 400.   NEW: 0.3 and 2000, everywhere.
--      The rule is 0589's, unchanged (public.price_fall_at): the city pays half its list after
--      `half share x greatest(the row's depth, min target)` units sold there in the week, by every company together. At 1 a starter's
--      hold was 2 to 10 % of that, so the fall was never met: three full holds running were paid 100 / 98 / 95 % of the list.
--      At 0.3 over a depth of at least 2,000 (half at 600 units or more: over three Barca holds of a bulky good) they are paid
--      97 / 82 / 62 % at the median market near Lisbon, and 94 / 67 / 43 % at the shallowest tenth (holds.mjs). The floor is raised
--      with the share because at a share of 400 a small market paid half for the END OF THE FIRST hold: a first cargo must gain.
--      0.3, not the 0.2 first built (the lead, 2026-12-27: a newcomer's first two hours matter most): at 0.2 England's guided first
--      two hours fell by half on a thin list; at 0.3 by 30 %.
--      BACK: update public.world_config set value = '1'::jsonb where key = 'price_fall_half_share';
--            update public.world_config set value = '400'::jsonb where key = 'price_fall_min_target';
--
-- 2. MAP SQUARES ARE A LADDER  (knob square_prices)
--      OLD: [50000, 100000, 200000, 400000, 800000].   NEW: [50000, 200000, 600000, 1500000, 4000000].
--      The rule is 0591's, unchanged (public.square_price_for: the Nth square a company opens costs the Nth figure; past the end, the
--      last). NOBODY LOSES A SQUARE: public.company_squares is not touched; a company that holds N squares pays the (N+1)th new figure
--      for her next. The price is by count, the same for every country.
--      BACK: update public.world_config set value = '[50000, 100000, 200000, 400000, 800000]'::jsonb where key = 'square_prices';
--
-- 3. ONE PRESS OF REPEAT IS A FEW RUNS  (new knob job_runs_max 5; new column public.fleet_jobs.trips)
--      WHAT WAS THERE: nothing ended a standing job. (world_config fleet_jobs_runs 12 is not a limit on runs: it is how many of her
--      best sales a Best job tries for one it can sail. 0492's `times` is a setting of a bring-home job, dark behind assign_home_enabled.)
--      NOW, ON THE SERVER: a `best` or a `fixed` job counts its LOADED runs since it was set (public.fleet_jobs.trips, written by the one
--      writer of a run, public.fleet_job_open, when public.job_run_counts says the plan it opened is a loaded run: a fixed job leaving
--      its buy harbour, a best run that is not a sail home). When trips reaches job_runs_max, her next plan is a stop: the job's
--      paused_reason is E_RUNS_DONE and its sentence "5 runs done" (public.fleet_job_plan, written by public.fleet_job_note as every
--      stop is). A stopped job is not due (public.fleet_jobs_due), so the fleet lies where she sold and waits for her. Setting the job
--      again (Repeat, or the job's own press: cmd.set_fleet_job) starts the count at 0. A plan that failed keeps its own code.
--      A JOB RUNNING WHEN THIS LANDS: its trips is 0 (the column's default), so it runs job_runs_max more loaded runs and stops the
--      same way. Nothing is cancelled, no order is touched.
--      NOT COUNTED: land, round and fetch jobs (they sell nothing to a market), a fixed job's sail back, a keep's hire or repair.
--      BACK: update public.world_config set value = '0'::jsonb where key = 'job_runs_max';   (0: no limit, as before)
--
-- NOT CHANGED: public.price_fall_at and every other knob of 0589 (floor 0.1, power 2, npc share 0: a merchant's sale
--   is still not counted); cmd.open_square and what is for sale; a job's plan, quote, guard and keep; the tick and its cron schedule.
-- ROWS: four world_config rows written once (three updated, one inserted). At rest: no new row; one more integer in the UPDATE of the
--   job row that public.fleet_job_open already writes a run. budget: no table, no index, no cron job, no autovacuum or fillfactor
--   setting; one integer column with a constant default on public.fleet_jobs (one row a fleet with a job: no rewrite).
-- LOCKS: ALTER TABLE public.fleet_jobs ADD COLUMN (ACCESS EXCLUSIVE for an instant; lock_timeout 5 s); CREATE OR REPLACE x3.
-- SELF-ASSERT: each hunk once and reversing to its pre-image; no other function moved; no world_config row but the four written; a
--   rolled-back probe: a new company's fixed job counts, stops on E_RUNS_DONE at the knob, is not due, starts again from 0 when set
--   again, and is never stopped with the knob at 0; land jobs are never counted; the ladder is what a new company is asked.
-- VERSION: 0596 (leans on 0481, 0589, 0591).
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_half   constant numeric := 0.3;
  c_floor  constant numeric := 2000;
  c_ladder constant jsonb := '[50000, 200000, 600000, 1500000, 4000000]'::jsonb;
  c_runs   constant int := 5;
  c_cut    constant text[] := array['public.fleet_job_plan(uuid)', 'public.fleet_job_open(uuid,jsonb)', 'public.fleet_job_set_for(uuid,uuid,text,jsonb)'];
  c_new    constant text[] := array['public.job_runs_max()', 'public.job_runs_done(text,integer)', 'public.job_run_counts(text,jsonb,jsonb)'];
  c_a      constant uuid := '00000000-0596-4000-8000-0000000000a1';
  v_t0     timestamptz := clock_timestamp();
  x        record;
  v_def    text;
  v_pre    text;
  v_old    text;
  v_new    text;
  v_n      int;
  v_fn     text;
  v_cfg    text;
  v_was    jsonb;
  v_lived  boolean := false;
  v_a      uuid;
  v_fa     uuid;
  v_lis    uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_sell   text;
  v_g      text;
  v_r      jsonb;
  v_j      record;
begin
  perform set_config('statement_timeout', '300s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if exists (select 1 from unnest(c_new) u(q) where to_regprocedure(u.q) is not null)
     or exists (select 1 from public.world_config c where c.key = 'job_runs_max') then
    raise exception '0596 refuses: it has been applied once';
  end if;
  if exists (select 1 from unnest(c_cut || array['public.fleet_job_note(uuid,jsonb)', 'public.fleet_jobs_due()', 'public.square_price_for(uuid)',
                                                 'public.price_fall_at(numeric,numeric,numeric,numeric,numeric)', 'cmd.set_fleet_job(uuid,text,jsonb)',
                                                 'public.news_update(text,text,text)', 'public.wc_int(text)']) u(q) where to_regprocedure(u.q) is null)
     or to_regclass('public.fleet_jobs') is null or v_lis is null
     or (select count(*) from public.world_config c where c.key in ('price_fall_half_share', 'price_fall_min_target', 'square_prices')) <> 3 then
    raise exception '0596 refuses: the standing jobs (0481), the week''s fall (0589), the squares'' ladder (0591) or Lisbon is not in this world';
  end if;
  if not (c_half > 0 and c_half <= 1) or not (c_floor >= 1) or jsonb_typeof(c_ladder) <> 'array' or jsonb_array_length(c_ladder) < 1
     or exists (select 1 from jsonb_array_elements(c_ladder) with ordinality e(v, i)
                 where jsonb_typeof(e.v) <> 'number' or (e.v::text)::numeric <= 0
                    or (e.i > 1 and (e.v::text)::numeric <= ((c_ladder -> (e.i::int - 2))::text)::numeric)) then
    raise exception '0596 refuses: its own figures are not a share in (0, 1] and a rising ladder of positive prices';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0596 (fn text primary key, def text) on commit drop;
  insert into pre_0596 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_cut) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_cut) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg
    from public.world_config c where c.key not in ('price_fall_half_share', 'price_fall_min_target', 'square_prices');
  select jsonb_object_agg(c.key, c.value) into v_was from public.world_config c where c.key in ('price_fall_half_share', 'price_fall_min_target', 'square_prices');

  -- ── 2. THE KNOBS ──
  update public.world_config set value = to_jsonb(c_half) where key = 'price_fall_half_share';
  update public.world_config set value = to_jsonb(c_floor) where key = 'price_fall_min_target';
  update public.world_config set value = c_ladder where key = 'square_prices';
  insert into public.world_config (key, value, description) values
    ('job_runs_max', to_jsonb(c_runs),
     '0596: how many LOADED runs a standing job of kind best or fixed makes after it is set (one press of Repeat). At that count her next plan stops the job with E_RUNS_DONE and she waits in port; setting the job again starts the count at 0. 0: no limit (as before 0596). Counted in public.fleet_jobs.trips by public.fleet_job_open.');

  -- ── 3. THE COUNT ──
  alter table public.fleet_jobs add column trips integer not null default 0 check (trips >= 0);
  comment on column public.fleet_jobs.trips is
    '0596: the loaded runs this job started since it was set (cmd.set_fleet_job puts it back to 0). Written by public.fleet_job_open alone. Read by public.fleet_job_plan against world_config job_runs_max.';

  execute $f$
create function public.job_runs_max()
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0596: THE MOST LOADED RUNS ONE PRESS GIVES A STANDING JOB (world_config job_runs_max), read once. 0: no limit.
  select greatest(coalesce(public.wc_int('job_runs_max'), 0), 0)
$body$
  $f$;
  execute $f$
create function public.job_runs_done(p_kind text, p_trips integer)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0596: HER JOB HAS MADE THE RUNS ONE PRESS GIVES IT. Only a job that sells to a market is counted (best, fixed); a land haul, a
  -- job of rounds and a bring-home from Storage never are. The one reading of it: public.fleet_job_plan asks this.
  select p_kind in ('best', 'fixed') and public.job_runs_max() > 0 and coalesce(p_trips, 0) >= public.job_runs_max()
$body$
  $f$;
  execute $f$
create function public.job_run_counts(p_kind text, p_params jsonb, p_note jsonb)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $body$
  -- 0596: THE PLAN JUST OPENED IS A LOADED RUN (by its own note, public.fleet_job_plan's): a fixed job leaving its buy harbour; a best
  -- run that is not a near round's sail home. Anything else (the sail back to the buy harbour, a keep, another kind) is not a run.
  select case p_kind
           when 'fixed' then p_note ->> 'kind' = 'fixed' and p_note ->> 'from' is not distinct from p_params ->> 'buy' and p_params ->> 'buy' is not null
           when 'best' then p_note ->> 'kind' = 'best' and p_note ->> 'leg' is distinct from 'home'
           else false end
$body$
  $f$;
  revoke all on function public.job_runs_max() from public, anon, authenticated;
  revoke all on function public.job_runs_done(text, integer) from public, anon, authenticated;
  revoke all on function public.job_run_counts(text, jsonb, jsonb) from public, anon, authenticated;

  create temp table hunks_0596 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0596 values
  ('public.fleet_job_plan(uuid)', 1,
$h$  v_s := public.job_keep(p_fleet);
$h$,
$h$  -- 0596: ONE PRESS IS A FEW RUNS (world_config job_runs_max; 0: no limit). Her job has made them (public.job_runs_done): it stops
  -- with a plain sentence and she waits where she lies; set again, it counts from 0. A plan that failed says its own code first (below).
  if public.job_runs_done(j.kind, j.trips)
     and not exists (select 1 from public.orders o where o.fleet_id = p_fleet and o.plan_id = j.last_plan and o.status = 'failed') then
    return jsonb_build_object('pause', 'E_RUNS_DONE', 'sentence', format('%s runs done', public.job_runs_max()));
  end if;
  v_s := public.job_keep(p_fleet);
$h$),
  ('public.fleet_job_open(uuid,jsonb)', 1,
$h$       set runs = j.runs + 1, next_at = null, paused_reason = null,$h$,
$h$       set runs = j.runs + 1, next_at = null, paused_reason = null,
           trips = j.trips + case when public.job_run_counts(j.kind, j.params, p_plan->'note') then 1 else 0 end,   -- 0596: a loaded run is counted$h$),
  ('public.fleet_job_set_for(uuid,uuid,text,jsonb)', 1,
$h$        next_at = null, paused_reason = null, last = null, last_plan = null;$h$,
$h$        next_at = null, paused_reason = null, last = null, last_plan = null, trips = 0;   -- 0596: a job set again counts its runs from 0$h$);

  for x in select u.fn from unnest(c_cut) with ordinality u(fn, o) order by u.o loop
    v_pre := (select p.def from pre_0596 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0596 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0596 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0596 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0596 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0596 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 4. NOTHING ELSE MOVED ──
  if v_fn is distinct from (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
                              from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                             where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
                               and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_cut || c_new) u(q)))) then
    raise exception '0596 self-assert FAIL: a function this file does not name moved';
  end if;
  if v_cfg is distinct from (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
                               from public.world_config c where c.key not in ('price_fall_half_share', 'price_fall_min_target', 'square_prices', 'job_runs_max'))
     or public.wc_num('price_fall_half_share') <> c_half or public.wc_num('price_fall_min_target') <> c_floor or public.wc('square_prices') <> c_ladder or public.job_runs_max() <> c_runs then
    raise exception '0596 self-assert FAIL: a world_config row this file does not name moved, or one of its four does not read as written';
  end if;
  if has_function_privilege('authenticated', 'public.job_runs_max()', 'execute') or has_function_privilege('anon', 'public.job_runs_done(text,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.job_run_counts(text,jsonb,jsonb)', 'execute') then
    raise exception '0596 self-assert FAIL: a new function is open to a client role';
  end if;
  -- the count's own rule, with no row
  if not public.job_run_counts('fixed', '{"buy":"LIS","sell":"SET"}', '{"kind":"fixed","from":"LIS","to":"SET"}')
     or public.job_run_counts('fixed', '{"buy":"LIS","sell":"SET"}', '{"kind":"fixed","from":"SET","to":"LIS"}')
     or public.job_run_counts('fixed', '{"buy":"LIS","sell":"SET"}', null)
     or not public.job_run_counts('best', '{}', '{"kind":"best","from":"LIS","to":"SET"}')
     or public.job_run_counts('best', '{}', '{"kind":"best","from":"SET","to":"LIS","leg":"home"}')
     or public.job_run_counts('land', '{}', '{"kind":"land","from":"LIS"}') or public.job_run_counts('fetch', '{}', '{}') or public.job_run_counts('round', '{}', '{}')
     or public.job_runs_done('fixed', c_runs - 1) or not public.job_runs_done('fixed', c_runs) or not public.job_runs_done('best', c_runs + 3)
     or public.job_runs_done('land', 999) or public.job_runs_done('round', 999) or public.job_runs_done('fetch', 999) then
    raise exception '0596 self-assert FAIL: the count''s rule does not read as written';
  end if;

  -- ── 5. THE PROBE (rolled back): one company at Lisbon, a fixed job ──
  begin
    update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled', 'sea_courses_enabled');
    update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
    v_a := public.new_house(c_a, 'Casa das Cinco 0596', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    update public.ships s set crew = c.crew_required from public.ship_classes c where c.id = s.class_id and s.fleet_id = v_fa;
    update public.players set ducats = 60000 where id = v_a;
    select k.code, g.code into v_sell, v_g
      from public.npc_known_legs(v_lis) k
      join public.port_goods pg on pg.port_id = v_lis
      join public.goods g on g.id = pg.good_id
      join public.port_goods ps on ps.port_id = k.to_port and ps.good_id = g.id
     where public.port_offers(v_lis, g.id)
       and not public.culture_refuses((select p.culture from public.ports p where p.id = k.to_port), g.culture_mask)
     order by k.nm, pg.stock_target desc, g.code limit 1;
    if v_sell is null then
      raise exception '0596 self-assert FAIL: no remembered leg out of Lisbon with a good to carry';
    end if;
    perform cmd.assume_identity(c_a);
    -- a new company is asked the ladder's first figure
    if public.square_price_for(v_a) is distinct from ((c_ladder -> 0)::text)::numeric then
      raise exception '0596 self-assert FAIL: a new company''s next square costs %, not the ladder''s first figure %', public.square_price_for(v_a), c_ladder -> 0;
    end if;
    v_r := cmd.set_fleet_job(v_fa, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell));
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
    if (v_r ->> 'ok')::boolean is not true or v_j.trips <> 0 then
      raise exception '0596 self-assert FAIL: the job was not set with a count of 0: % / %', v_r, to_jsonb(v_j);
    end if;
    -- under the knob: her plan is not this stop; at the knob: it is, with the sentence; the knob at 0: never
    update public.fleet_jobs set trips = c_runs - 1 where fleet_id = v_fa;
    if public.fleet_job_plan(v_fa) ->> 'pause' is not distinct from 'E_RUNS_DONE' then
      raise exception '0596 self-assert FAIL: a job one run under the knob is stopped';
    end if;
    update public.fleet_jobs set trips = c_runs where fleet_id = v_fa;
    v_r := public.fleet_job_plan(v_fa);
    if v_r is distinct from jsonb_build_object('pause', 'E_RUNS_DONE', 'sentence', format('%s runs done', c_runs)) then
      raise exception '0596 self-assert FAIL: a job at the knob does not stop with its sentence: %', v_r;
    end if;
    update public.world_config set value = to_jsonb(0) where key = 'job_runs_max';
    if public.fleet_job_plan(v_fa) ->> 'pause' is not distinct from 'E_RUNS_DONE' then
      raise exception '0596 self-assert FAIL: with the knob at 0 a job is still stopped';
    end if;
    update public.world_config set value = to_jsonb(c_runs) where key = 'job_runs_max';
    -- the stop is written as every stop is; a stopped job is not due; set again it counts from 0 and is due
    perform public.fleet_job_note(v_fa, v_r);
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
    if v_j.paused_reason is distinct from 'E_RUNS_DONE' or v_j.last ->> 'sentence' is distinct from format('%s runs done', c_runs)
       or exists (select 1 from public.fleet_jobs_due() d where d.fleet_id = v_fa)
       or exists (select 1 from public.orders o where o.fleet_id = v_fa) then
      raise exception '0596 self-assert FAIL: the stop was not written, the stopped job is due, or an order was sent: %', to_jsonb(v_j);
    end if;
    v_r := cmd.set_fleet_job(v_fa, 'fixed', jsonb_build_object('good', v_g, 'buy', 'LIS', 'sell', v_sell));
    select * into v_j from public.fleet_jobs j where j.fleet_id = v_fa;
    if (v_r ->> 'ok')::boolean is not true or v_j.trips <> 0 or v_j.paused_reason is not null
       or not exists (select 1 from public.fleet_jobs_due() d where d.fleet_id = v_fa) then
      raise exception '0596 self-assert FAIL: set again, the job does not count from 0 or is not due: %', to_jsonb(v_j);
    end if;
    raise exception using errcode = 'ZX596', message = 'PROBE_ROLLBACK_0596';
  exception when sqlstate 'ZX596' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = 'Casa das Cinco 0596') then
    raise exception '0596 self-assert FAIL: the probe did not run to its end, or a probe row stayed';
  end if;

  -- THIS FILE'S OWN UPDATE ROW (0347's news law), counted by its own key; outside the rolled-back probe
  perform public.news_update('0596', 'A city pays less for a good it was sold much of. Repeat runs 5 trips a press.',
                             'A city pays less for a good it was sold much of. Repeat runs 5 trips a press.');
  if (select count(*) from public.world_news w where w.key = 'update:0596') <> 1 then
    raise exception '0596 self-assert FAIL: this file''s UPDATE row is not one row';
  end if;
  if clock_timestamp() - v_t0 > interval '60 seconds' then
    raise exception '0596 self-assert FAIL: the file took % (budget 60 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0596 self-assert ok: MONEY IS EARNED BY CHOOSING WELL. price_fall_half_share % -> %; price_fall_min_target % -> %; square_prices % -> %; job_runs_max % (new). Three hunks once and reversing; no other function or knob moved. Probe: a fixed job (% to %) counts from 0, stops on E_RUNS_DONE at % runs with "% runs done", is not due, counts from 0 when set again; never stopped with the knob at 0. % ms.',
    v_was -> 'price_fall_half_share', c_half, v_was -> 'price_fall_min_target', c_floor, v_was -> 'square_prices', c_ladder, c_runs, v_g, v_sell, c_runs, c_runs,
    round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
