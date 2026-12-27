-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: one row, public.news_update('0602', ...): "Weather delays a trip by a quarter of its length at most."
-- 0602 - SHORT WEATHER  (the day's weather may add at most a quarter of a company's trip; one function new, two hunks, one knob; no
--        table, no switch, no cron job, no beat step)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE LEAD, 2026-12-27 (found on CI; tests/arrivalWait.fixture.ts holds the arithmetic): "the day's random hazard can turn a 45
--   second trip into a wait of 7.5 to 30 real minutes (a calm adds 24 to 96 sim-hours, a storm day 36, whatever the trip's length),
--   and the added days are rolled again, so there is no greatest delay. She has no say in it and no screen tells her beforehand.
--   Since 0597 a storm is a real choice; blind delay adds nothing."
-- WHAT WAS THERE: voyage.day_delay_hours (0125, THE one table): a STORM day +36 sim-hours, a CALM +24 to +96, a FAIR WIND gives back
--   at most what was lost. voyage.day_delay_for (0154) is what a day costs THIS voyage (the table, a calm less Light-air Sailing);
--   voyage.settle's three weather arms and voyage.arrival_at's fixed point read it and nothing else. The days of a trip are
--   ceil((sim-hours + delay) / 24) (voyage.total_days), every one of them rolled, so a delay bred days and the days bred delays.
--   MEASURED (docs/dev-log/2026-12-27-short-weather.md): a trip of one real minute was delayed on about 1 trip in 200, and then by 5
--   to 30 minutes: five to thirty times its own length.
-- WHAT THIS DOES: ALL THE WEATHER ON ONE TRIP OF A COMPANY ADDS AT MOST hazard_delay_max_share (new, 0.25) OF THE TRIP'S OWN PLANNED
--   LENGTH (voyage.sim_hours: her course at her speed). voyage.delay_capped(voyage, hours, prior), new, is the one place: a day's
--   delay is cut to the room left under the cap (the cap less the delay already accrued: `prior`, the figure voyage.day_delay_for
--   was always handed), never under nought. voyage.day_delay_for's returns go through it (two hunks), so the settle, the predicted
--   arrival (voyage.arrival_at), the eta (voyage.recompute_eta sums the recorded days) and the day count (voyage.total_days) all
--   follow with no line of theirs changed. A trip of under 19.2 sim-hours (6 real minutes) can no longer grow a second day, so the
--   added time breeds no added roll; a longer trip grows by a quarter of its days at most.
--   A FAIR WIND keeps its meaning: it gives back at most what was lost (a gain is not a delay and is not cut).
--   THE STORM DAY'S OTHER HARM IS NOT TOUCHED: hull, crew and cargo (0035, 0511) are as they were. Only the hours.
-- MERCHANTS, CROWN AND PIRATE SHIPS KEEP TODAY'S RULE (decided by default; the lead left it open). Their trips feed the prices and
--   the load: a cap for them would bring every delayed merchant in sooner (about 1 to 2% more arrivals a day) and move stock and
--   prices by it, for a player who never sees a merchant wait. A company's voyage alone is asked (one players probe, only on a day
--   that adds hours: about 1 day in 200).
-- WHAT ELSE READS A DELAY, AND WHAT MOVES (for a company's trip only):
--   stores (food and water by the sea-day), wages (owed by the sea-day), wear and the day's own hazard rolls (pirates, navy, shoal):
--     all by the settled sea-day. A capped trip has no more sea-days than ceil(1.25 x its own), so it eats, owes and rolls less than
--     a long delay did: never more than before. 0600's Planned counted a leg's own days: now exact more often.
--   voyage.progress_nm, voyage.day_ends_at, world.board_trips, the holds of a battle (voyage.hold): read the recorded delay, unmoved.
--   a battle's hold is a delay of its own row and is not weather: it is not cut, and it counts in `prior` (weather then adds less).
--   a crew short of hands sails slow (0511 `slow`): not weather, not cut.
-- A VOYAGE UNDER WAY AT THE PUSH: the days already settled keep the hours they recorded (voyage_events; the eta is their sum). A day
--   settled after it adds only what the cap leaves, which is nothing where the recorded delay is already over it. No eta moves back
--   by this file (nothing recorded is rewritten), so none arrives in the past and none skips its settle.
-- THE KNOB: hazard_delay_max_share 0.25. null, or 1000 and over: today's rule for everyone.
-- LOAD: none on the beat; no job. On a company's day that adds hours: one knob read, one players probe, one voyage.sim_hours.
-- ROWS: one world_config row, one news row. budget: none (no table, no job, no cron, no index, no fillfactor or autovacuum setting).
-- LOCKS: CREATE FUNCTION x1, CREATE OR REPLACE x1 by hunks (voyage.day_delay_for; lock_timeout 5 s). TIME: a second or two.
-- ROLLBACK (forward): QUICK, hazard_delay_max_share 1000 (the old rule at the next settled day). Full: the two hunks reversed, the
--   function dropped, the knob deleted.
-- SELF-ASSERT: the hunks once and reversing; no other function moved; the hunked body's grants, volatility and owner unmoved; the
--   knob; the core server only. THE PROBE (rolled back; EVERY FIGURE IT LEANS ON IS SET INSIDE IT: the knob, hazard_p_max, every
--   sea's hazard_base, her legs' factor, the skills switch, the one purse its foundings draw on): a company's and a merchant's voyage on the same course; the table's hours cut for the
--   company to the room under the cap and not for the merchant; a fair wind as the table says; with her days rolled as hard as a sea can the
--   company's predicted arrival (voyage.arrival_at, which writes nothing) is within a quarter of her trip; with the knob at 1000 or null
--   the table's hours stand. Proof 296 settles the same through voyage.settle.
-- VERSION: 0602 (0600 and 0601 stand below it; this file touches no line of theirs).
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

do $g$
begin
  if exists (select 1 from public.world_config where key = 'hazard_delay_max_share') or to_regprocedure('voyage.delay_capped(uuid,numeric,numeric)') is not null then
    raise exception '0602 refuses: it has been applied once';
  end if;
  if to_regprocedure('voyage.day_delay_for(uuid,text,numeric,numeric)') is null or to_regprocedure('voyage.day_delay_hours(text,numeric,numeric)') is null
     or to_regprocedure('voyage.sim_hours(uuid)') is null or to_regprocedure('voyage.arrival_at(uuid,timestamp with time zone)') is null then
    raise exception '0602 refuses: 0154, 0125 or 0006 is not in this world';
  end if;
  create temp table pre_0602 on commit drop as
    select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) as fns,
           (select md5(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text)
              from pg_proc q where q.oid = 'voyage.day_delay_for(uuid,text,numeric,numeric)'::regprocedure) as meta,
           (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) as cfg
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
       and p.oid <> 'voyage.day_delay_for(uuid,text,numeric,numeric)'::regprocedure;
end
$g$;

insert into public.world_config (key, value, description) values
  ('hazard_delay_max_share', to_jsonb(0.25),
   '0602: all the weather on one trip of a company (storm and calm days) adds at most this share of the trip''s own planned length (voyage.delay_capped). null, or 1000 and over: no cap (the rule before 0602). A merchant''s, crown''s or pirate''s voyage is never capped.');

create function voyage.delay_capped(p_voyage uuid, p_hours numeric, p_prior numeric)
returns numeric
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0602: WHAT A DAY'S WEATHER MAY ADD TO THIS VOYAGE. p_hours: what the one table charges for the day (voyage.day_delay_hours, less
-- Light-air Sailing); p_prior: the delay she has already accrued. For a COMPANY's voyage the trip's whole delay stays at or under
-- hazard_delay_max_share of her own planned length (voyage.sim_hours): the day adds the room left, never under nought. Nothing added
-- (a quiet day) and a gain (a fair wind) pass as they are; so does a merchant's, crown's or pirate's voyage, and every voyage while
-- the knob is null or 1000 and over. Reads; writes nothing.
declare
  v_knob  jsonb;
  v_share numeric;
begin
  if p_hours is null or p_hours <= 0 then
    return p_hours;
  end if;
  -- the knob as it stands: no row, a null, or anything that is not a number is no cap
  v_knob := public.wc('hazard_delay_max_share');
  if v_knob is null or jsonb_typeof(v_knob) <> 'number' then
    return p_hours;
  end if;
  v_share := (v_knob #>> '{}')::numeric;
  if v_share >= 1000 then
    return p_hours;
  end if;
  if not exists (select 1 from public.voyages v join public.players p on p.id = v.player_id where v.id = p_voyage and not p.is_npc) then
    return p_hours;
  end if;
  return greatest(0, least(p_hours, round(greatest(v_share, 0) * voyage.sim_hours(p_voyage), 2) - coalesce(p_prior, 0)));
end
$body$;
revoke all on function voyage.delay_capped(uuid, numeric, numeric) from public, anon, authenticated, service_role;

do $m$
declare
  c_fn     constant text := 'voyage.day_delay_for(uuid,text,numeric,numeric)';
  c_ua     constant uuid := '00000000-0602-4000-8000-0000000000a1';
  c_ub     constant uuid := '00000000-0602-4000-8000-0000000000b1';
  v_t0     timestamptz := clock_timestamp();
  x        record;
  v_def    text;
  v_pre    text;
  v_n      int;
  v_lived  boolean := false;
  v_note   text := '';
  v_day    timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_a      uuid;
  v_b      uuid;
  v_fa     uuid;
  v_fb     uuid;
  v_lis    uuid;
  v_to     uuid;
  v_va     uuid;
  v_vb     uuid;
  v_sim    numeric;
  v_cap    numeric;
  v_dep    timestamptz;
  v_plan   interval;
  v_arr    timestamptz;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  create temp table hunks_0602 (ord int primary key, old text, new text) on commit drop;
  insert into hunks_0602 values
  (1,
$h$  if p_kind is distinct from 'CALM' or v_hours = 0 then
    return v_hours;
  end if;
$h$,
$h$  -- 0602: all the weather on one trip of a company adds at most hazard_delay_max_share of her trip (voyage.delay_capped): every
  -- return of this function goes through it, so the settle, the predicted arrival and the day count follow
  if p_kind is distinct from 'CALM' or v_hours = 0 then
    return voyage.delay_capped(p_voyage, v_hours, p_prior);
  end if;
$h$),
  (2,
$h$  if v_pct = 0 then
    return v_hours;
  end if;
  return round(v_hours * (1 - least(v_pct, 100) / 100.0), 2);
$h$,
$h$  if v_pct = 0 then
    return voyage.delay_capped(p_voyage, v_hours, p_prior);
  end if;
  return voyage.delay_capped(p_voyage, round(v_hours * (1 - least(v_pct, 100) / 100.0), 2), p_prior);
$h$);
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  v_pre := v_def;
  for x in select * from hunks_0602 order by ord loop
    v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
    if v_n <> 1 then
      raise exception '0602 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', x.ord, c_fn, v_n;
    end if;
    v_def := replace(v_def, x.old, x.new);
  end loop;
  execute v_def;
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  for x in select * from hunks_0602 order by ord desc loop
    if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
      raise exception '0602 self-assert FAIL: hunk % of % is not in the new body once', x.ord, c_fn;
    end if;
    v_def := replace(v_def, x.new, x.old);
  end loop;
  if v_def <> v_pre then
    raise exception '0602 self-assert FAIL: % does not reverse to its pre-image', c_fn;
  end if;

  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid not in (c_fn::regprocedure, 'voyage.delay_capped(uuid,numeric,numeric)'::regprocedure)) is distinct from (select pre.fns from pre_0602 pre)
     or (select md5(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text)
           from pg_proc q where q.oid = c_fn::regprocedure) is distinct from (select pre.meta from pre_0602 pre) then
    raise exception '0602 self-assert FAIL: another function moved, or the grants, volatility, definer, search path or owner of the hunked body did';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c where c.key <> 'hazard_delay_max_share')
       is distinct from (select pre.cfg from pre_0602 pre)
     or public.wc_num('hazard_delay_max_share') <> 0.25
     or has_function_privilege('authenticated', 'voyage.delay_capped(uuid,numeric,numeric)', 'execute') or has_function_privilege('anon', 'voyage.delay_capped(uuid,numeric,numeric)', 'execute')
     or has_function_privilege('service_role', 'voyage.delay_capped(uuid,numeric,numeric)', 'execute')
     or (select p.provolatile from pg_proc p where p.oid = 'voyage.delay_capped(uuid,numeric,numeric)'::regprocedure) <> 's' then
    raise exception '0602 self-assert FAIL: another knob moved, the knob is not 0.25, or the core is reachable by a client or not STABLE';
  end if;

  -- ── THE PROBE, rolled back. Every figure it leans on is set here: the knob, the sea's dice, the skills switch ──
  begin
    update public.world_config set value = to_jsonb(0.25) where key = 'hazard_delay_max_share';
    update public.world_config set value = to_jsonb(1) where key = 'hazard_p_max';
    update public.world_config set value = 'false'::jsonb where key in ('skills_bite', 'sea_choices_enabled');
    update public.seas set hazard_base = 0.05;   -- the most a sea may roll (its check); with a leg's factor at its most, 5: one day in four
    select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    select r.port_id into v_to from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
     where public.sea_course(v_lis, r.port_id) is not null order by r.nm, r.code limit 1;
    if v_to is null then
      raise exception '0602 self-assert FAIL: the world has no harbour with a stored course from Lisbon';
    end if;
    -- THE PURSE THE TWO FOUNDINGS DRAW ON: in a closed economy a founding is paid by her country's capital (public.founding_credit),
    -- and production's purses can be thin. That one row is filled here (the others are not touched: a lock lasts until the commit)
    insert into public.port_treasury (port_id)
    select cp.id from public.nations n join public.ports cp on cp.code = n.capital_port_code and cp.kind = 'HARBOUR' where n.code = 'PRT'
    on conflict (port_id) do nothing;
    update public.port_treasury t set ducats = greatest(t.ducats, 10000000)
     where t.port_id = (select cp.id from public.nations n join public.ports cp on cp.code = n.capital_port_code and cp.kind = 'HARBOUR' where n.code = 'PRT');
    v_a := public.new_house(c_ua, 'Casa do Tempo 0602', 'PRT');
    v_b := public.new_house(null, 'Mercador do Tempo 0602', 'PRT', 'LIS', 'Mercador 0602', 'barca', 'Mercador 0602', 40000, true);
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    select f.id into v_fb from public.fleets f where f.player_id = v_b;
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id in (v_fa, v_fb);
    update public.ships set water_t = 500, food_t = 500, cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id in (v_fa, v_fb);
    v_dep := v_day + interval '1 hour';
    v_va := voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_dep);
    v_vb := voyage.depart(v_fb, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_dep);
    update public.voyages v set path = (select jsonb_agg(e.x || jsonb_build_object('hazard_mult', 5) order by e.n) from jsonb_array_elements(v.path) with ordinality e(x, n))
     where v.id in (v_va, v_vb);
    v_sim := voyage.sim_hours(v_va);
    v_cap := round(0.25 * v_sim, 2);
    select v.eta - v.departed_at into v_plan from public.voyages v where v.id = v_va;
    if v_sim <= 0 or v_cap >= 24 then
      raise exception '0602 self-assert FAIL: the nearest harbour is % sim-hours off: too far for this scene', v_sim;
    end if;
    -- (a) THE CUT: a storm's 36 hours and a calm's 24 to 96 are held to the room under a quarter of her trip; what she has already
    --     lost counts; a fair wind is the table's; a merchant on the same course is not cut
    if voyage.delay_capped(v_va, 36, 0) <> v_cap or voyage.delay_capped(v_va, 96, 0) <> v_cap
       or voyage.delay_capped(v_va, 36, v_cap) <> 0 or voyage.delay_capped(v_va, 36, v_cap + 50) <> 0
       or voyage.delay_capped(v_va, 36, round(v_cap / 2, 2)) <> v_cap - round(v_cap / 2, 2)
       or voyage.delay_capped(v_va, 0, 0) <> 0 or voyage.delay_capped(v_va, -5, 10) <> -5
       or voyage.day_delay_for(v_va, 'STORM', 0.5, 0) <> v_cap or voyage.day_delay_for(v_va, 'CALM', 1, 0) <> v_cap
       or voyage.day_delay_for(v_va, 'FAIR_WIND', 0.5, 10) <> voyage.day_delay_hours('FAIR_WIND', 0.5, 10)
       or voyage.day_delay_for(v_va, 'PIRATES', 0.5, 0) <> 0
       or voyage.delay_capped(v_vb, 36, 0) <> 36 or voyage.day_delay_for(v_vb, 'STORM', 0.5, 0) <> 36
       or voyage.day_delay_for(v_vb, 'CALM', 1, 0) <> 96 then
      raise exception '0602 self-assert FAIL: a day''s weather is not held to a quarter of a company''s trip, or a merchant''s is: trip % h, cap % h, storm % / %, merchant %',
        v_sim, v_cap, voyage.day_delay_for(v_va, 'STORM', 0.5, 0), voyage.day_delay_for(v_va, 'CALM', 1, 0), voyage.day_delay_for(v_vb, 'STORM', 0.5, 0);
    end if;
    -- (b) THE ARRIVAL, with her days rolled as hard as a sea can roll them (one in four): never later than a quarter of her trip,
    --     whatever the draw. With the knob at 1000, or null: the table's hours, as before
    v_arr := voyage.arrival_at(v_va, v_dep + interval '400 days');
    update public.world_config set value = to_jsonb(1000) where key = 'hazard_delay_max_share';
    if v_arr > v_dep + v_plan * 1.25 + interval '1 second' or v_arr < v_dep + v_plan - interval '1 second'
       or voyage.delay_capped(v_va, 36, 0) <> 36 or voyage.day_delay_for(v_va, 'CALM', 1, 0) <> 96 or voyage.day_delay_for(v_va, 'STORM', 0.5, 0) <> 36 then
      raise exception '0602 self-assert FAIL: her arrival is not within a quarter of her trip, or the knob at 1000 is not the old rule: planned %, capped %',
        v_plan, v_arr - v_dep;
    end if;
    update public.world_config set value = 'null'::jsonb where key = 'hazard_delay_max_share';
    if voyage.delay_capped(v_va, 36, 0) <> 36 then
      raise exception '0602 self-assert FAIL: the knob at null is not the old rule';
    end if;
    v_note := format('a trip of %s sim-hours (%s): weather may add %s h; her days rolled at one in four she lands %s after sailing; a merchant on the same course is not cut',
                     round(v_sim, 2), v_plan, v_cap, v_arr - v_dep);
    raise exception using errcode = 'ZX602', message = 'PROBE_ROLLBACK_0602';
  exception when sqlstate 'ZX602' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0602 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name like '% 0602' or p.auth_uid in (c_ua, c_ub))
     or public.wc_num('hazard_delay_max_share') <> 0.25 then
    raise exception '0602 self-assert FAIL: the probe left something behind';
  end if;

  perform public.news_update('0602', 'Weather delays a trip by a quarter of its length at most.', 'Weather delays a trip by a quarter of its length at most.');

  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0602 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0602 self-assert ok: SHORT WEATHER. 2 hunks once and reversing; no other function or knob moved; the core server only. Probe (rolled back): %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
