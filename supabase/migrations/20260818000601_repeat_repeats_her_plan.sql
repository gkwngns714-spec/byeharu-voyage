-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (Repeat does what the tray said: nothing new to press)
-- 0601 - REPEAT REPEATS HER PLAN  (three functions new, six hunks; no switch, no knob, no table, no cron job, no column)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE REVIEW, 2026-12-27, played on a served build: she planned 10 raw silk at Lisbon ("Costs 4,357", Planned +695) and pressed
--   Repeat. The job's first run bought 90 for 39,205 and left her 795 of her 40,000, while the tray and HQ kept showing the small
--   plan. The tray's Repeat sets the standing job `fixed` (0481), and that job's first line has always been `BUY <good> ALL`: it
--   never knew her quantity (src/domain/route/weekPlan.ts repeatJob sent the good and the two harbours alone).
-- WHAT THIS DOES: A `fixed` JOB MAY NAME HER QUANTITY, AND EVERY RUN BUYS IT.
--   params.units   NEW, optional: the units of the good she planned to buy a run (a whole number, at least 1). The tray sends it
--                  whenever her plan is for less than the hold takes at that stop. A plan for ALL the hold takes sends none, so the
--                  job stays "all": a bigger ship later still fills (and a smaller one fills what she has).
--   public.fleet_job_units(params)   the one reading of it: null when the job names none; refused (E_BAD_ORDER) when it names something
--                  that is not a number of 1 or more, so a bad figure is never read as "all".
--   public.fleet_job_set_for (1 hunk)   keeps `units` in the job's params, beside its good and harbours.
--   public.fleet_job_buy_line(fleet, good, params, cut)   THE BUY LINE OF A `fixed` RUN. `cut`: the line the run's judges already
--                  wrote, if any (0498: the units the sale's harbour takes today; 0516: her settings).
--                    no units named ............ the line as it was: `cut`, else BUY <good> ALL
--                    she can take fewer than planned now (her hold, her purse, the quay's stock, the day's allowance:
--                    public.fleet_buy_capacity, the door's own measure) ..... the line as it was: ALL buys what it can, which is
--                                               fewer than she planned. NEVER MORE.
--                    else ..................... BUY <good> <the planned units, or the cut's if that is fewer>
--                  A line is never written with a count she cannot buy whole (an explicit count is refused whole by the door and
--                  would stop the job): where the count would not fit, the line is ALL.
--   public.fleet_job_plan (1 hunk)   asks it where it wrote coalesce(cut, BUY <good> ALL). Everything after it is as it was: the
--                  guard on her purse (0502, public.run_need / public.run_cut) still cuts the BUY to what leaves the fees, the stores
--                  and a repair, and a run that would not pay still waits (0498).
--   public.fleet_run_quote (3 hunks)   A RUN IS JUDGED ON HER UNITS. The judge of a fixed run (0498) priced all her hold takes: 1 raw silk
--                  planned was started because 90 would have paid +6,676, and left -52; a paying 10 waited because 90 would have lost.
--                  Her job's units are now the most the judge buys (it reads her job's own row). No job, or no units: as before.
--   public.fleet_job_wait_word(port, good, params, why)   WHY A RUN WAITS, IN ITS TRUE WORDS, asked by public.fleet_job_plan (1 hunk)
--                  where it wrote the sentence itself: "none for sale" for a quay with none of the good (it said "prices low"), "too
--                  few for sale" for a quay with fewer than she planned, else the words there were ("nothing to buy now", "the day's
--                  allowance is spent", "prices low").
-- EVERY DOOR THAT SETS A `fixed` JOB (three): the Send tray's Repeat (her plan's units), the arrival card's Repeat (the units that
--   trip bought: its BOUGHT event), and HQ's Assign (hidden at launch; it offers a route, not a quantity, and stays "all"). "All" is
--   one rule for the two that send units (src/domain/route `fillsHold`): a load that fills all the hold takes names none.
-- THE KINDS OF JOB: five exist (public.fleet_jobs_kind_check: best, fixed, land, round, fetch). Repeat sets `fixed` and no other, so
--   only `fixed` is touched. A plan Repeat cannot set (several goods, a load from Storage alone, a plan that buys nothing, a good
--   sold where it was bought) is told so in the tray and is not set, as before.
-- JOBS ALREADY STANDING AT THE DEPLOY keep running as they were set: their params name no `units`, and a job without them is planned
--   to the letter as before (asserted: the line for a job with no units is the old line).
-- NOT CHANGED: any price, knob, switch, grant, the tick, the start, public.run_need.
-- ROWS: none. LOAD: one more public.fleet_buy_capacity a run of a job that names units (the run's judges already ask it).
--   -- budget: none (no table, no cron job, no autovacuum or fillfactor setting). -- retention: none.
-- LOCKS: CREATE FUNCTION x3, CREATE OR REPLACE x3 by hunks (lock_timeout 5 s). TIME: under a second. BUDGET: statement_timeout 60 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED: the tray sends `units`; an older server ignores the key (0481's setter keeps only
--   the keys it names) and runs BUY ALL as before.
-- ROLLBACK (forward): a migration reversing the two hunks and dropping the two functions; a job that kept `units` then runs BUY ALL
--   again (the key is ignored). Or the client alone: repeatJob sends no units.
-- SELF-ASSERT: each hunk once and reversing; no other function or knob moved; the cut bodies' grants, volatility, definer, search
--   path and owner unmoved; the two functions server only. THE PROBE (rolled back) stands on nothing the live world decides: a new
--   company at Lisbon with a full purse and an empty hold (the cities' purses filled first: a founding is paid out of one), a good
--   whose stock at Lisbon is set inside the probe, the squares dark, the day's allowance and the week's fall out of the way: no units = the old line; 3 planned = BUY 3; a cut to 2 = BUY 2; a cut
--   to 9 with 5 planned = BUY 5; more planned than she can take = ALL; a count that is no count is refused.
-- VERSION: 0601, after 0600 (this PR's) and 0599.
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.fleet_job_set_for(uuid,uuid,text,jsonb)', 'public.fleet_job_plan(uuid)',
                                    'public.fleet_run_quote(uuid,uuid,uuid,text,text,text[])'];
  c_new    constant text[] := array['public.fleet_job_units(jsonb)', 'public.fleet_job_buy_line(uuid,text,jsonb,text)',
                                    'public.fleet_job_wait_word(uuid,text,jsonb,text)'];
  c_ua     constant uuid := '00000000-0601-4000-8000-0000000000a1';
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
  v_lived      boolean := false;
  v_note       text := '';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_a     uuid;
  v_fa    uuid;
  v_g     text;
  v_gid   uuid;
  v_max   numeric;
  v_ok    boolean;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('public.fleet_job_units(jsonb)') is not null or to_regprocedure('public.fleet_job_buy_line(uuid,text,jsonb,text)') is not null then
    raise exception '0601 refuses: it has been applied once';
  end if;
  if to_regprocedure('public.fleet_job_set_for(uuid,uuid,text,jsonb)') is null or to_regprocedure('public.fleet_job_plan(uuid)') is null
     or to_regprocedure('public.fleet_run_quote(uuid,uuid,uuid,text,text,text[])') is null
     or to_regprocedure('public.fleet_buy_capacity(uuid,uuid)') is null or to_regclass('public.fleet_jobs') is null or v_lis is null then
    raise exception '0601 refuses: the standing jobs (0481), the buy capacity (0351) or Lisbon is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGE ──
  create temp table pre_0601 (fn text primary key, def text) on commit drop;
  insert into pre_0601 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) into v_cfg_before from public.world_config c;

  -- ── 2. THE TWO FUNCTIONS ──
  execute $f$
create function public.fleet_job_units(p_params jsonb)
returns numeric
language plpgsql
immutable
set search_path = public, pg_temp
as $body$
-- 0601: THE UNITS A `fixed` JOB BUYS A RUN, as its params name them (`units`): null when it names none (the job buys all her hold
-- takes, as every job did before 0601); a whole number of 1 or more; anything else is refused, so a bad figure is never read as "all".
begin
  if p_params is null or not (p_params ? 'units') or jsonb_typeof(p_params -> 'units') = 'null' then
    return null;
  end if;
  if jsonb_typeof(p_params -> 'units') <> 'number' or (p_params ->> 'units')::numeric < 1 then
    perform cmd.refuse('E_BAD_ORDER', 'a route that names its units names a number of 1 or more');
  end if;
  return floor((p_params ->> 'units')::numeric);
end
$body$
  $f$;
  execute $f$
create function public.fleet_job_buy_line(p_fleet uuid, p_good text, p_params jsonb, p_cut text)
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0601: THE BUY LINE OF A `fixed` RUN (public.fleet_job_plan, at the job's buy harbour). p_cut: the line the run's judges already wrote,
-- if any (0498: BUY <good> <the units the sale's harbour takes today>; 0516: her settings). A job that names no units (every job set
-- before 0601): the line as it was, p_cut or BUY <good> ALL. A job that names them buys THOSE, never more: when she can take fewer
-- now (her hold, purse, the quay's stock or the day's allowance: public.fleet_buy_capacity, the door's own measure) the line stays as
-- it was, because ALL buys what it can and that is fewer than she planned; otherwise the line names her units, or the cut's count if
-- that is fewer. So no line names a count the door would refuse whole.
declare
  v_plan  numeric := public.fleet_job_units(p_params);
  v_line  text := coalesce(p_cut, format('BUY %s ALL', p_good));
  v_named numeric;
  v_max   numeric;
begin
  if v_plan is null then
    return v_line;
  end if;
  v_named := case when split_part(v_line, ' ', 3) ~ '^[0-9]+(\.[0-9]+)?$' then split_part(v_line, ' ', 3)::numeric end;
  if v_named is not null then
    -- the judges already named a count she can buy: hers when it is fewer
    return case when v_plan < v_named then regexp_replace(v_line, '^BUY (\S+) \S+', 'BUY \1 ' || trim_scale(v_plan)) else v_line end;
  end if;
  v_max := floor(coalesce((public.fleet_buy_capacity(p_fleet, (select g.id from public.goods g where g.code = p_good)) ->> 'max_qty')::numeric, 0));
  if v_max <= v_plan then
    return v_line;   -- ALL: what she can take, which is no more than she planned
  end if;
  return regexp_replace(v_line, '^BUY (\S+) ALL', 'BUY \1 ' || trim_scale(v_plan));
end
$body$
  $f$;
  execute $f$
create function public.fleet_job_wait_word(p_port uuid, p_good text, p_params jsonb, p_why text)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0601: WHY A `fixed` RUN WAITS, IN ITS TRUE WORDS (public.fleet_job_plan, where the run's quote leaves nothing). It said "prices low"
  -- for a quay with none of the good to sell. Now: the sale's harbour takes none today; the quay has none; the quay has fewer than she
  -- planned (and so few do not pay the trip); she can buy none (her hold, her purse); else the prices.
  select case when p_why = 'allowance' then 'the day''s allowance is spent'
              when coalesce(q.stock, 0) < 1 then 'none for sale'
              when p_why = 'buy' then 'nothing to buy now'
              when public.fleet_job_units(p_params) is not null and q.stock < public.fleet_job_units(p_params) then 'too few for sale'
              else 'prices low' end
    from (select (select floor(pg.stock) from public.port_goods pg
                   where pg.port_id = p_port and pg.good_id = (select g.id from public.goods g where g.code = p_good)) as stock) q
$body$
  $f$;
  revoke all on function public.fleet_job_wait_word(uuid, text, jsonb, text) from public, anon, authenticated;
  revoke all on function public.fleet_job_units(jsonb) from public, anon, authenticated;
  revoke all on function public.fleet_job_buy_line(uuid, text, jsonb, text) from public, anon, authenticated;

  -- ── 3. THE HUNKS (each occurs exactly once in the live body, and reverses) ──
  create temp table hunks_0601 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0601 values
  ('public.fleet_job_set_for(uuid,uuid,text,jsonb)', 1,
$h$    v_p := jsonb_build_object('good', v_good, 'buy', p_params->>'buy', 'sell', p_params->>'sell', 'stops', to_jsonb(v_st))$h$,
$h$    -- 0601: `units`, the units she planned to buy a run (public.fleet_job_units: none named = all her hold takes, as before)
    v_p := jsonb_build_object('good', v_good, 'buy', p_params->>'buy', 'sell', p_params->>'sell', 'stops', to_jsonb(v_st))
           || jsonb_strip_nulls(jsonb_build_object('units', public.fleet_job_units(p_params)))$h$),
  ('public.fleet_job_plan(uuid)', 1,
$h$                 || jsonb_build_array(jsonb_build_object('text', coalesce(v_end->>'buy', format('BUY %s ALL', v_g)))) || coalesce(v_s->'lines', '[]'::jsonb)$h$,
$h$                 -- 0601: the units she planned, when the job names them and she can take them (public.fleet_job_buy_line); else the line as it was
                 || jsonb_build_array(jsonb_build_object('text', public.fleet_job_buy_line(p_fleet, v_g, j.params, v_end->>'buy'))) || coalesce(v_s->'lines', '[]'::jsonb)$h$),
  ('public.fleet_job_plan(uuid)', 2,
$h$                                      'sentence', case v_rq->>'why' when 'buy' then 'nothing to buy now'
                                                                    when 'allowance' then 'the day''s allowance is spent' else 'prices low' end);$h$,
$h$                                      'sentence', public.fleet_job_wait_word(f.port_id, v_g, j.params, v_rq->>'why'));   -- 0601: the true reason (it said "prices low" for an empty quay)$h$),
  ('public.fleet_run_quote(uuid,uuid,uuid,text,text,text[])', 1,
$h$  v_own   numeric;   -- 0516: whole units of the good aboard
$h$,
$h$  v_own   numeric;   -- 0516: whole units of the good aboard
  v_full  numeric;   -- 0601: what she can buy (public.fleet_buy_capacity), before her job's units
  v_plan  numeric;   -- 0601: the units her fixed job names (public.fleet_job_units), or null
$h$),
  ('public.fleet_run_quote(uuid,uuid,uuid,text,text,text[])', 2,
$h$  v_u0 := coalesce((v_cap->>'max_qty')::numeric, 0);
$h$,
$h$  v_u0 := coalesce((v_cap->>'max_qty')::numeric, 0);
  -- 0601: A RUN IS JUDGED ON WHAT SHE PLANNED, NOT ON ALL HER HOLD TAKES. Her fixed job's units are the most this run buys, so they
  -- are the most it is judged on (it started a run of 1 unit that left a loss because 90 would have paid, and made a paying 10 wait
  -- because 90 would have lost). No job of hers, or one that names no units: as before.
  v_full := v_u0;
  v_plan := (select public.fleet_job_units(j.params) from public.fleet_jobs j where j.fleet_id = p_fleet and j.kind = 'fixed');
  if v_plan is not null and v_plan < v_u0 then
    v_u0 := v_plan;
  end if;
$h$),
  ('public.fleet_run_quote(uuid,uuid,uuid,text,text,text[])', 3,
$h$  elsif v_n = v_u0 then
    v_cost := (v_cap->>'est_total')::numeric;$h$,
$h$  elsif v_n = v_full then   -- 0601: the capacity's own estimate is of all she can take; her units are quoted
    v_cost := (v_cap->>'est_total')::numeric;$h$);

  for x in select distinct h.fn from hunks_0601 h loop
    v_pre := (select p.def from pre_0601 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0601 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0601 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0601 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0601 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0601 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 4. THE PROBE (rolled back). It stands on nothing the live world decides: her purse, her hold and the row's stock are set here,
  --       and the squares, the day's allowance, the week's fall and the cities' purses are out of the way ──
  begin
    update public.world_config set value = 'false'::jsonb where key in ('map_squares_on', 'price_fall_enabled', 'city_treasury_enabled', 'premium_goods_enabled');
    update public.world_config set value = to_jsonb(1000) where key = 'daily_cap_fraction';
    -- a founding in a closed economy is paid by her country's capital (0234): the probe fills that ONE purse (Lisbon's) and locks no other
    insert into public.port_treasury (port_id) values (v_lis) on conflict (port_id) do nothing;
    update public.port_treasury set ducats = 50000000 where port_id = v_lis;
    -- the goods Lisbon sells, asked once (public.port_offered_goods); the market is touched by port and good alone
    select g.code, g.id into v_g, v_gid from public.port_offered_goods(v_lis) o join public.goods g on g.id = o.good_id
     where g.bulk > 0 and g.bulk <= 1
       and not public.culture_refuses((select p.culture from public.ports p where p.id = v_lis), g.culture_mask)
     order by g.code limit 1;
    if v_g is null then
      raise exception '0601 self-assert FAIL: Lisbon sells no good to probe a buy line with';
    end if;
    update public.port_goods set stock = greatest(stock, 500) where port_id = v_lis and good_id = v_gid;
    v_a := public.new_house(c_ua, 'Casa da Conta 0601', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.id limit 1;
    update public.players set ducats = 50000000 where id = v_a;
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
    update public.ships set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id = v_fa;
    v_max := floor(coalesce((public.fleet_buy_capacity(v_fa, v_gid) ->> 'max_qty')::numeric, 0));
    if v_max < 10 then
      raise exception '0601 self-assert FAIL: the probe''s company can take only % % at Lisbon', v_max, v_g;
    end if;
    if public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g), null) <> format('BUY %s ALL', v_g)
       or public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g), format('BUY %s 7', v_g)) <> format('BUY %s 7', v_g)
       or public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g, 'units', 3), null) <> format('BUY %s 3', v_g)
       or public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g, 'units', 5), format('BUY %s 2', v_g)) <> format('BUY %s 2', v_g)
       or public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g, 'units', 5), format('BUY %s 9', v_g)) <> format('BUY %s 5', v_g)
       or public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g, 'units', v_max), null) <> format('BUY %s ALL', v_g)
       or public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g, 'units', v_max + 1000), null) <> format('BUY %s ALL', v_g)
       or public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g, 'units', v_max - 1), null) <> format('BUY %s %s', v_g, v_max - 1) then
      raise exception '0601 self-assert FAIL: the buy line is not as ruled (she can take %): none %, 3 %, cut-2 %, cut-9 %, all %', v_max,
        public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g), null),
        public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g, 'units', 3), null),
        public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g, 'units', 5), format('BUY %s 2', v_g)),
        public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g, 'units', 5), format('BUY %s 9', v_g)),
        public.fleet_job_buy_line(v_fa, v_g, jsonb_build_object('good', v_g, 'units', v_max), null);
    end if;
    -- why a run waits, in its true words: the quay's own stock decides (the row is touched by port and good alone)
    update public.port_goods set stock = 0 where port_id = v_lis and good_id = v_gid;
    if public.fleet_job_wait_word(v_lis, v_g, jsonb_build_object('units', 10), null) <> 'none for sale'
       or public.fleet_job_wait_word(v_lis, v_g, jsonb_build_object('units', 10), 'buy') <> 'none for sale'
       or public.fleet_job_wait_word(v_lis, v_g, '{}'::jsonb, 'allowance') <> 'the day''s allowance is spent' then
      raise exception '0601 self-assert FAIL: an empty quay is not said so';
    end if;
    update public.port_goods set stock = 4 where port_id = v_lis and good_id = v_gid;
    if public.fleet_job_wait_word(v_lis, v_g, jsonb_build_object('units', 10), null) <> 'too few for sale'
       or public.fleet_job_wait_word(v_lis, v_g, '{}'::jsonb, null) <> 'prices low'
       or public.fleet_job_wait_word(v_lis, v_g, '{}'::jsonb, 'buy') <> 'nothing to buy now' then
      raise exception '0601 self-assert FAIL: a short quay, a low price or a full hold is not said so';
    end if;
    -- the reading of `units`: none, a whole number, and a figure that is no count refused
    if public.fleet_job_units('{}'::jsonb) is not null or public.fleet_job_units('{"units": null}'::jsonb) is not null
       or public.fleet_job_units('{"units": 10}'::jsonb) <> 10 or public.fleet_job_units('{"units": 10.9}'::jsonb) <> 10 then
      raise exception '0601 self-assert FAIL: the units of a job are not read as written';
    end if;
    foreach v_def in array array['{"units": 0}', '{"units": -3}', '{"units": "ten"}', '{"units": true}'] loop
      v_ok := false;
      begin
        perform public.fleet_job_units(v_def::jsonb);
      exception when others then
        v_ok := sqlerrm like '%E_BAD_ORDER%' or sqlerrm like '%names a number%';
      end;
      if not v_ok then
        raise exception '0601 self-assert FAIL: units % is not refused', v_def;
      end if;
    end loop;
    v_note := format('at Lisbon she can take %s %s: no units BUY ALL, 3 planned BUY 3, a cut to 2 BUY 2, a cut to 9 with 5 planned BUY 5, %s or more planned BUY ALL', v_max, v_g, v_max);
    raise exception using errcode = 'ZX601', message = 'PROBE_ROLLBACK_0601';
  exception when sqlstate 'ZX601' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.auth_uid = c_ua) then
    raise exception '0601 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked || c_new) u(q)))) <> v_fn_before then
    raise exception '0601 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta
     or (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0601 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved, or a knob did';
  end if;
  if exists (select 1 from unnest(c_new) u(q) where has_function_privilege('authenticated', u.q::regprocedure, 'execute') or has_function_privilege('anon', u.q::regprocedure, 'execute'))
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0601 self-assert FAIL: a client reaches a server-only function';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0601 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0601 self-assert ok: REPEAT REPEATS HER PLAN. % hunks once each and reversing; no other function or knob moved; grants and volatility unmoved; the two functions server only. Probe (rolled back): %. % ms.',
    (select count(*) from hunks_0601), v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0601;
  drop table pre_0601;
end $m$;
