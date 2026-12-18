-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none
-- 0584 - THE WEEK IS KEPT ON THE SERVER  (one table, one door, one rule drawn out, one close, one cron job; no switch, no knob)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER'S UX PLAN, 2026-12-15 (docs/design/ux-review-2026-12-15/PLAN.md section 5 and step A1; approved whole, owner row 414):
--   "Kept on the server (after launch, before Monday 28 Dec's turn): the week's plan and result, so 'Last week' opens again on any
--   device and R4's ranking has its figure."  "The plan and its result stored per company and week."
-- WHY: the plan she sent for a fleet (her stops and the Planned figure) was kept in the browser's own store: another device, or a
--   cleared browser, showed "No plan" and no Planned on HQ and in "Last week". And last week's Earned was summed from her ledger on
--   every read; nothing kept a week once it was over.
-- WHAT:
--   public.fleet_weeks            THE TABLE: one row a fleet a week of a company. Her plan (stops, planned, planned_at) and, once the week
--                                 is over, its result (earned, closed_at). Server only (RLS, no client grant).
--   public.week_profit(player, from, to)   THE ONE PROFIT OF A WEEK, by fleet: 0583's rule drawn out of world.week_prices, word for
--                                 word (the sum of her sales' trip_net, 0474; a sale before 0474 counts its profit). The read and the
--                                 close both call it; no one copies it. Server only.
--   cmd.plan_week(p_fleet, p_stops, p_planned)   THE DOOR, authenticated only: her plan for this fleet this week (public.week_start, the
--                                 one week boundary), written over the plan she sent before in the same week. The Planned figure is her
--                                 own arithmetic at the prices she knew (as it was on her device); the server keeps it, never judges it.
--   public.close_week(p_week, p_now)   THE CLOSE, server only: for a week that is over, writes each fleet's Earned (week_profit) for every
--                                 company of people and stamps the week's rows closed. A week already closed is left alone.
--   world.week_prices()           RE-CUT: `earned` asks week_profit; `last` is the KEPT week once it is closed (else week_profit over last
--                                 week, the same rule on the same rows); new keys `plans` and `last_plans` ({fleet: {stops, planned,
--                                 at}}) and `last_kept`. Every other key is as 0583 left it.
--   public.client_rpc_entry_points()   names the door (one hunk), so the writers law still reads zero.
--   THE JOB byeharu-voyage:week-close: Monday 00:02 Korean time (Sunday 15:02 GMT; cron.timezone is GMT on production) and each hour
--                                 after it to 08:02, so a deploy that holds the clock at the turn does not lose the week. NOT ON THE
--                                 BEAT: the week's turn of the price list (0572) is untouched.
-- THE FIRST CLOSE is Monday 21 Dec 2026 00:02 Korean time (the week of 14 Dec); the launch week (21 Dec) closes on 28 Dec.
-- NOT CHANGED: any other function, grant, table, knob or cron job. No switch: a read and a press of a person.
-- LOAD: the door is one upsert on a press of Sail. The read adds two primary-key ranges of her own rows. The close reads the SELL rows
--   of the companies of people in the week ended through ledger_player_created (measured on production 2026-12-18: 6 companies, 92 SELL
--   rows, 2 fleets) and writes one row a fleet.
-- budget: one table; one cron job, 9 runs a week; the first run writes about 2 rows today (one row a fleet that sold or planned in the
--   week ended; 92 ledger rows read), the other 8 read 1 row and write 0 rows; no autovacuum or fillfactor setting; no reader on any tick.
-- retention: none, bounded by one row a fleet a week of a company of people (fleet_hard_max 6 fleets a company): public.fleet_weeks
-- LOCKS: CREATE TABLE, CREATE FUNCTION x3, CREATE OR REPLACE x2 (one by a hunk); lock_timeout 5 s. TIME: a second (the probe).
--   BUDGET: statement_timeout 60 s; fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED (a client that asks a world without the door is answered E_NO_SUCH_RPC).
-- ROLLBACK (forward): unschedule the job; re-create 0583's world.week_prices; reverse the hunk; drop the door, the close and the rule;
--   the table may stay (nothing reads it then). The client back to its device store.
-- SELF-ASSERT: the hunk once and reversing; no other function moved; the door a volatile definer for authenticated alone and a declared
--   entry point; the rule, the close and the table for no client and not service_role; the read STABLE for authenticated alone; the
--   writers law zero; no knob moved. THE PROBE (rolled back), a new house: a plan is kept and read back, a second plan in the week
--   replaces it; a bad plan, a stranger and a signed-out caller are refused and write nothing; two sales read 26 + 5 under `earned`
--   (0583's figures); a week that is not over is not closed; last week's close stamps her planned row and `last_kept` turns true; a kept
--   Earned is what `last` tells; the close of her week (told a later clock) keeps 31 beside her plan. Only the probe's own rows are read.
-- VERSION: 0584 (0583 is the head; this file leans on 0284, 0474, 0572 and 0583).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.client_rpc_entry_points()'];
  c_recut  constant text := 'world.week_prices()';
  c_door   constant text := 'cmd.plan_week(uuid,jsonb,bigint)';
  c_close  constant text := 'public.close_week(timestamp with time zone,timestamp with time zone)';
  c_rule   constant text := 'public.week_profit(uuid,timestamp with time zone,timestamp with time zone)';
  c_a      constant uuid := '00000000-0584-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0584-4000-8000-0000000000b1';
  v_t0         timestamptz := clock_timestamp();
  v_t1         timestamptz;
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
  v_a          uuid;
  v_fa         uuid;
  v_name       text;
  v_ev         uuid;
  v_wk         timestamptz;
  v_r          jsonb;
  v_w          jsonb;
  v_close_ms   numeric;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('public.client_rpc_entry_points()') is null or to_regprocedure('public.client_executable_writers()') is null
     or to_regprocedure(c_recut) is null or to_regprocedure('public.week_start(timestamp with time zone)') is null
     or to_regprocedure('public.week_prices_on()') is null or to_regprocedure('cmd.assume_identity(uuid)') is null
     or to_regprocedure('public.current_player_id()') is null or to_regclass('public.price_weeks') is null then
    raise exception '0584 refuses: the registry, the writers law, the week (0572) or the founding is not in this world';
  end if;
  if replace(pg_get_functiondef(c_recut::regprocedure), E'\r', '') not like '%trip_net%' then
    raise exception '0584 refuses: 0583 (Earned is profit) is not in this world';
  end if;
  if to_regprocedure(c_door) is not null or to_regprocedure(c_close) is not null or to_regprocedure(c_rule) is not null
     or to_regclass('public.fleet_weeks') is not null then
    raise exception '0584 refuses: its table, door, close or rule is already here';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0584 (fn text primary key, def text) on commit drop;
  insert into pre_0584 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
     and p.oid <> c_recut::regprocedure;
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q))) or p.oid = c_recut::regprocedure;
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE TABLE ──
  -- retention: none, bounded by one row a fleet a week of a company of people (fleet_hard_max 6 fleets a company): public.fleet_weeks
  create table public.fleet_weeks (
    week_start timestamptz not null,
    player_id  uuid not null references public.players (id) on delete cascade,
    fleet_id   uuid not null,
    stops      text[] check (stops is null or cardinality(stops) between 1 and 16),
    planned    bigint,
    planned_at timestamptz,
    earned     bigint,
    closed_at  timestamptz,
    primary key (week_start, player_id, fleet_id),
    check ((stops is null) = (planned is null) and (stops is null) = (planned_at is null)),
    check (earned is null or closed_at is not null)
  );
  alter table public.fleet_weeks enable row level security;
  revoke all on table public.fleet_weeks from public, anon, authenticated;
  comment on table public.fleet_weeks is
    '0584: one row a fleet a week of a company (week_start: public.week_start, Monday 00:00 Korean time). Her plan (stops, planned, planned_at; written by cmd.plan_week alone) and, once the week is over, its result (earned, closed_at; written by public.close_week alone). Read by world.week_prices. Server only.';

  -- ── 3. THE RULE, THE DOOR, THE CLOSE ──
  execute $f$
create function public.week_profit(p_player uuid, p_from timestamptz, p_to timestamptz)
returns table (fleet_id uuid, n bigint)
language sql
stable
set search_path = public, pg_temp
as $body$
  -- 0584: THE ONE PROFIT OF A WEEK, BY FLEET (0583's rule, drawn out of world.week_prices so the read and the week's close ask one body).
  -- A company's profit from p_from up to p_to is, by fleet, the sum of her SALES' `trip_net` (0474, the one profit: the sale's profit
  -- less its tax, wages and dock fee; a sale before 0474 counts its `profit`), found by the ledger's SELL row (0284 names its fleet) and
  -- the SOLD event it refers to. A cargo bought and not sold moves nothing; a fleet with no sale has no row. Reads; writes nothing.
  select l.fleet_id,
         sum(case when jsonb_typeof(ev.payload -> 'trip_net') = 'number' then (ev.payload ->> 'trip_net')::numeric
                  when jsonb_typeof(ev.payload -> 'profit') = 'number' then (ev.payload ->> 'profit')::numeric
                  else 0 end)::bigint as n
    from public.ledger l join public.events ev on ev.id = l.ref_event_id and ev.kind = 'SOLD'
   where l.player_id = p_player and l.kind = 'SELL' and l.created_at >= p_from and l.created_at < p_to
     and l.fleet_id is not null
   group by l.fleet_id
$body$
  $f$;
  execute format('revoke all on function %s from public, anon, authenticated, service_role', c_rule::regprocedure);
  comment on function public.week_profit(uuid, timestamptz, timestamptz) is
    '0583/0584: the one profit of a week, by fleet: the sum of a company''s sales'' trip_net (0474) from p_from up to p_to. Asked by world.week_prices and public.close_week; copied by no one. Server only.';

  execute $f$
create function cmd.plan_week(p_fleet uuid, p_stops jsonb, p_planned bigint)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0584: HER PLAN FOR THIS FLEET THIS WEEK, KEPT (the Send tray's Sail). The week is public.week_start(now()): the one week boundary.
-- `p_stops` is her stops in order, port codes; `p_planned` her plan's profit at the prices she knew: her own arithmetic, kept as she
-- sent it and never judged. A plan sent again in the same week replaces the one before. It moves no ship, no coin and no order.
declare
  v_player uuid := public.current_player_id();
  v_week   timestamptz := public.week_start(now());
  v_stops  text[];
  v_at     timestamptz := now();
begin
  if v_player is null or not exists (select 1 from public.fleets f where f.id = p_fleet and f.player_id = v_player) then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_SUCH_FLEET',
                              'error_message', 'That fleet is not yours.', 'fixes', '[]'::jsonb);
  end if;
  if p_stops is null or jsonb_typeof(p_stops) <> 'array' or jsonb_array_length(p_stops) not between 1 and 16
     or p_planned is null or abs(p_planned) > 1000000000000
     or exists (select 1 from jsonb_array_elements(p_stops) e
                 where jsonb_typeof(e) <> 'string' or not exists (select 1 from public.ports p where p.code = e #>> '{}')) then
    return jsonb_build_object('ok', false, 'error_code', 'E_BAD_PLAN',
                              'error_message', 'That plan cannot be kept: its stops must be 1 to 16 cities.', 'fixes', '[]'::jsonb);
  end if;
  select array_agg(s.c order by s.n) into v_stops from jsonb_array_elements_text(p_stops) with ordinality s(c, n);
  insert into public.fleet_weeks as k (week_start, player_id, fleet_id, stops, planned, planned_at)
  values (v_week, v_player, p_fleet, v_stops, p_planned, v_at)
  on conflict (week_start, player_id, fleet_id)
  do update set stops = excluded.stops, planned = excluded.planned, planned_at = excluded.planned_at;
  return jsonb_build_object('ok', true, 'week', v_week, 'fleet', p_fleet, 'stops', to_jsonb(v_stops), 'planned', p_planned, 'at', v_at);
end
$body$
  $f$;
  execute format('revoke all on function %s from public, anon, authenticated, service_role', c_door::regprocedure);
  execute format('grant execute on function %s to authenticated', c_door::regprocedure);
  comment on function cmd.plan_week(uuid, jsonb, bigint) is
    '0584: her plan for this fleet this week (public.week_start), kept in public.fleet_weeks: her stops (port codes) and her Planned figure, her own arithmetic. A plan sent again in the week replaces it. Moves no ship, coin or order. Client door.';

  execute $f$
create function public.close_week(p_week timestamptz default null, p_now timestamptz default now())
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0584: THE WEEK'S CLOSE. For a week that is over at p_now (default: the week before this one), each fleet's Earned is written to
-- public.fleet_weeks for every company of people (public.week_profit: the one profit, asked, not copied), beside her plan where she
-- sent one, and every row of the week is stamped closed. A week already closed is left alone, so the job may ask again. Run by the job
-- byeharu-voyage:week-close after the turn; NEVER on the beat.
declare
  v_week timestamptz := coalesce(p_week, public.week_start(p_now) - interval '7 days');
  v_sold int;
  v_plan int;
begin
  if v_week <> public.week_start(v_week) or v_week + interval '7 days' > p_now then
    return jsonb_build_object('ok', false, 'error_code', 'E_WEEK_OPEN', 'week', v_week,
                              'error_message', 'That is not a week that is over.');
  end if;
  if exists (select 1 from public.fleet_weeks k where k.week_start = v_week and k.closed_at is not null) then
    return jsonb_build_object('ok', true, 'week', v_week, 'closed', false, 'sold', 0, 'planned', 0);
  end if;
  insert into public.fleet_weeks as k (week_start, player_id, fleet_id, earned, closed_at)
  select v_week, p.id, e.fleet_id, e.n, now()
    from public.players p cross join lateral public.week_profit(p.id, v_week, v_week + interval '7 days') e
   where not p.is_npc
  on conflict (week_start, player_id, fleet_id) do update set earned = excluded.earned, closed_at = excluded.closed_at;
  get diagnostics v_sold = row_count;
  update public.fleet_weeks k set closed_at = now() where k.week_start = v_week and k.closed_at is null;
  get diagnostics v_plan = row_count;
  return jsonb_build_object('ok', true, 'week', v_week, 'closed', true, 'sold', v_sold, 'planned', v_plan);
end
$body$
  $f$;
  execute format('revoke all on function %s from public, anon, authenticated, service_role', c_close::regprocedure);
  comment on function public.close_week(timestamptz, timestamptz) is
    '0584: the week''s close: for a week that is over, each fleet''s Earned (public.week_profit) is kept in public.fleet_weeks for every company of people and the week''s rows are stamped closed; a week already closed is left alone. The job byeharu-voyage:week-close runs it after the turn. Server only.';

  -- ── 4. THE READ, RE-CUT (0583's body: `earned` and `last` ask the rule; `last` is the kept week once closed; her plans) ──
  execute $f$
create or replace function world.week_prices()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0572: THE WEEK, FOR HER. {on (the switch: the list turns weekly), now, week (this week's start, Monday 00:00 Korean time), next (the
  -- next turn), earned {fleet id: her profit this week, by fleet}, last {the same for last week}} and, while a list stands, list (the
  -- week it was taken for), turned_at, news (the week's news ids). Dark, the week and her figures are served all the same (HQ's Earned
  -- beside Planned); only `on` and the list say whether prices turn weekly. Reads; writes nothing.
  -- 0583: EARNED IS PROFIT. A fleet's figure is the sum of her sales' `trip_net` in the week (0474, the one profit).
  -- 0584: THE WEEK IS KEPT. The profit rule is public.week_profit (asked here and by the week's close). `last` is the KEPT result of
  -- last week (public.fleet_weeks, written by public.close_week) once her rows of it are closed (`last_kept`); until then, and for a
  -- company with no row in that week, the rule over last week: the same figure from the same rows. `plans` and `last_plans`:
  -- {fleet id: {stops, planned, at}}, the plan she sent for each fleet this week and last (cmd.plan_week), on any device.
  select jsonb_build_object('on', public.week_prices_on(), 'now', now(), 'week', w.wk, 'next', w.wk + interval '7 days',
                            'earned', coalesce((select jsonb_object_agg(e.fleet_id, e.n)
                                                  from public.week_profit(w.me, w.wk, w.wk + interval '7 days') e), '{}'::jsonb),
                            'last', coalesce(case when w.kept
                                               then (select jsonb_object_agg(k.fleet_id, k.earned) from public.fleet_weeks k
                                                      where k.week_start = w.wk - interval '7 days' and k.player_id = w.me and k.earned is not null)
                                               else (select jsonb_object_agg(e.fleet_id, e.n)
                                                       from public.week_profit(w.me, w.wk - interval '7 days', w.wk) e) end, '{}'::jsonb),
                            'last_kept', w.kept,
                            'plans', coalesce((select jsonb_object_agg(k.fleet_id, jsonb_build_object('stops', to_jsonb(k.stops), 'planned', k.planned, 'at', k.planned_at))
                                                 from public.fleet_weeks k
                                                where k.week_start = w.wk and k.player_id = w.me and k.planned_at is not null), '{}'::jsonb),
                            'last_plans', coalesce((select jsonb_object_agg(k.fleet_id, jsonb_build_object('stops', to_jsonb(k.stops), 'planned', k.planned, 'at', k.planned_at))
                                                      from public.fleet_weeks k
                                                     where k.week_start = w.wk - interval '7 days' and k.player_id = w.me and k.planned_at is not null), '{}'::jsonb))
         || coalesce((select jsonb_build_object('list', pw.week_start, 'turned_at', pw.turned_at, 'news', pw.news)
                        from public.price_weeks pw where pw.ended_at is null and public.week_prices_on()
                       order by pw.week_start desc limit 1), '{}'::jsonb)
    from (select x.wk, x.me,
                 exists (select 1 from public.fleet_weeks k
                          where k.week_start = x.wk - interval '7 days' and k.player_id = x.me and k.closed_at is not null) as kept
            from (select public.week_start(now()) as wk, public.current_player_id() as me) x) w
$body$
  $f$;
  comment on function world.week_prices() is
    '0572/0583/0584: her week: the switch, the week''s start and next turn, her profit by fleet this week (public.week_profit, the one profit) and last (the kept week once closed), the plans she sent this week and last, and the standing price list''s week and news. A read. Client door.';

  -- ── 5. THE HUNK ──
  create temp table hunks_0584 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0584 values
  ('public.client_rpc_entry_points()', 1,
$h$      ('cmd',         'replace_lines',         'uuid, jsonb, int, jsonb'),$h$,
$h$      ('cmd',         'replace_lines',         'uuid, jsonb, int, jsonb'),
      -- 0584: her plan for a fleet this week, kept on the server (the Send tray's Sail)
      ('cmd',         'plan_week',             'uuid, jsonb, bigint'),$h$);

  for x in select distinct h.fn from hunks_0584 h loop
    v_pre := (select p.def from pre_0584 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0584 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0584 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0584 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0584 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0584 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 6. THE PROBE (rolled back): a new house, her plan, her sales, the close ──
  begin
    v_a := public.new_house(c_a, 'Casa da Semana 0584', 'PRT');
    select f.id, f.name into v_fa, v_name from public.fleets f where f.player_id = v_a;
    v_wk := public.week_start(now());

    -- signed out: refused, nothing written
    v_r := cmd.plan_week(v_fa, '["LIS","OPO"]'::jsonb, 1234);
    if v_r ->> 'error_code' is distinct from 'E_NO_SUCH_FLEET' then
      raise exception '0584 self-assert FAIL: a signed-out caller is not refused: %', v_r;
    end if;
    perform cmd.assume_identity(c_a);
    -- a bad plan (no stops; a stop that is no city; a stop that is not a word; no figure): refused, nothing written
    if cmd.plan_week(v_fa, '[]'::jsonb, 1) ->> 'error_code' is distinct from 'E_BAD_PLAN'
       or cmd.plan_week(v_fa, '["LIS","NOWHERE0584"]'::jsonb, 1) ->> 'error_code' is distinct from 'E_BAD_PLAN'
       or cmd.plan_week(v_fa, '["LIS",7]'::jsonb, 1) ->> 'error_code' is distinct from 'E_BAD_PLAN'
       or cmd.plan_week(v_fa, '{"a":1}'::jsonb, 1) ->> 'error_code' is distinct from 'E_BAD_PLAN'
       or cmd.plan_week(v_fa, '["LIS"]'::jsonb, null) ->> 'error_code' is distinct from 'E_BAD_PLAN'
       or exists (select 1 from public.fleet_weeks k where k.player_id = v_a) then
      raise exception '0584 self-assert FAIL: a bad plan is not refused, or it wrote a row';
    end if;
    -- a plan is kept and read back; a second plan in the week replaces it
    v_r := cmd.plan_week(v_fa, '["LIS","OPO"]'::jsonb, 1234);
    v_w := world.week_prices();
    if (v_r ->> 'ok')::boolean is not true or (v_r ->> 'week')::timestamptz <> v_wk
       or v_w -> 'plans' -> v_fa::text -> 'stops' is distinct from '["LIS","OPO"]'::jsonb
       or (v_w -> 'plans' -> v_fa::text ->> 'planned')::bigint is distinct from 1234
       or v_w -> 'plans' -> v_fa::text ->> 'at' is null
       or v_w -> 'last_plans' <> '{}'::jsonb or (v_w ->> 'last_kept')::boolean is not false then
      raise exception '0584 self-assert FAIL: her plan is not kept and read back: % / %', v_r, v_w - 'news';
    end if;
    v_r := cmd.plan_week(v_fa, '["LIS","OPO","LIS"]'::jsonb, -50);
    v_w := world.week_prices();
    if (v_r ->> 'ok')::boolean is not true
       or v_w -> 'plans' is distinct from jsonb_build_object(v_fa::text, jsonb_build_object('stops', '["LIS","OPO","LIS"]'::jsonb, 'planned', -50, 'at', v_r -> 'at'))
       or (select count(*) from public.fleet_weeks k where k.player_id = v_a) <> 1 then
      raise exception '0584 self-assert FAIL: a second plan in the week did not replace the first: %', v_w - 'news';
    end if;
    -- a stranger cannot plan her fleet
    perform public.new_house(c_b, 'Casa Alheia 0584', 'PRT');
    perform cmd.assume_identity(c_b);
    v_r := cmd.plan_week(v_fa, '["LIS"]'::jsonb, 9);
    if v_r ->> 'error_code' is distinct from 'E_NO_SUCH_FLEET' or world.week_prices() -> 'plans' <> '{}'::jsonb
       or (select k.planned from public.fleet_weeks k where k.player_id = v_a) <> -50 then
      raise exception '0584 self-assert FAIL: a stranger is not refused, reads her plan, or moved it: %', v_r;
    end if;
    perform cmd.assume_identity(c_a);

    -- EARNED IS 0583's: a cargo bought moves nothing; a sale with its net (26) and an old sale (profit 5) read 31
    v_ev := public.emit_event(v_a, 'BOUGHT', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Salt', 'qty', 10, 'total', 500));
    perform public.credit(v_a, 'BUY', -500, v_ev);
    if world.week_prices() -> 'earned' ? v_fa::text then
      raise exception '0584 self-assert FAIL: a cargo bought and not sold moved Earned';
    end if;
    v_ev := public.emit_event(v_a, 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Salt', 'qty', 10, 'avg_price', 9, 'total', 90,
                                                               'cost', 50, 'profit', 40, 'tax', 4, 'wages', 3, 'dock_fee', 7, 'trip_net', 26));
    perform public.credit(v_a, 'SELL', 90, v_ev);
    v_ev := public.emit_event(v_a, 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Wool', 'qty', 2, 'avg_price', 10, 'total', 20,
                                                               'cost', 15, 'profit', 5, 'tax', 1, 'wages', 1));
    perform public.credit(v_a, 'SELL', 20, v_ev);
    v_w := world.week_prices();
    if v_w -> 'earned' is distinct from jsonb_build_object(v_fa::text, 31) or v_w -> 'last' <> '{}'::jsonb
       or (select jsonb_agg(jsonb_build_array(e.fleet_id, e.n)) from public.week_profit(v_a, v_wk, v_wk + interval '7 days') e)
          is distinct from jsonb_build_array(jsonb_build_array(v_fa, 31))
       or exists (select 1 from public.week_profit(v_a, v_wk - interval '7 days', v_wk)) then
      raise exception '0584 self-assert FAIL: Earned is not the sum of her sales'' profit (26 + 5): %', v_w - 'news';
    end if;
    if not (v_w ? 'on' and v_w ? 'now' and v_w ? 'week' and v_w ? 'next')
       or (v_w ->> 'week')::timestamptz <> v_wk or (v_w ->> 'next')::timestamptz <> v_wk + interval '7 days' then
      raise exception '0584 self-assert FAIL: the week''s own keys moved: %', v_w - 'news';
    end if;

    -- THE CLOSE. A week that is not over is not closed; neither is an instant that is no week's start
    if public.close_week(v_wk) ->> 'error_code' is distinct from 'E_WEEK_OPEN'
       or public.close_week(v_wk - interval '7 days' + interval '1 hour') ->> 'error_code' is distinct from 'E_WEEK_OPEN'
       or exists (select 1 from public.fleet_weeks k where k.player_id = v_a and k.closed_at is not null) then
      raise exception '0584 self-assert FAIL: a week that is not over was closed';
    end if;
    -- last week, as the job asks it: a plan she sent in it (planted: the door writes this week only) is stamped closed, no Earned
    -- (the ledger is append-only, so no probe sale is dated into last week); `last_kept` turns true and her plan is read back
    insert into public.fleet_weeks (week_start, player_id, fleet_id, stops, planned, planned_at)
    values (v_wk - interval '7 days', v_a, v_fa, array['OPO', 'LIS'], 777, v_wk - interval '1 day');
    v_t1 := clock_timestamp();
    v_r := public.close_week();
    v_close_ms := round(extract(epoch from clock_timestamp() - v_t1) * 1000);
    v_w := world.week_prices();
    if (v_r ->> 'ok')::boolean is not true or (v_r ->> 'week')::timestamptz <> v_wk - interval '7 days'
       or (select count(*) from public.fleet_weeks k
            where k.week_start = v_wk - interval '7 days' and k.player_id = v_a and k.fleet_id = v_fa and k.closed_at is not null and k.earned is null and k.planned = 777) <> 1
       or (v_w ->> 'last_kept')::boolean is not true or v_w -> 'last' <> '{}'::jsonb
       or v_w -> 'last_plans' -> v_fa::text -> 'stops' is distinct from '["OPO","LIS"]'::jsonb
       or (v_w -> 'last_plans' -> v_fa::text ->> 'planned')::bigint is distinct from 777
       or (v_w -> 'plans' -> v_fa::text ->> 'planned')::bigint is distinct from -50 then
      raise exception '0584 self-assert FAIL: last week''s close did not stamp her planned row, or the read does not tell it: % / %', v_r, v_w - 'news';
    end if;
    -- asked again, a closed week is left alone
    if (public.close_week() ->> 'closed')::boolean is not false then
      raise exception '0584 self-assert FAIL: a closed week was closed again';
    end if;
    -- a kept Earned is what `last` tells (the kept row, not the ledger: her ledger has no sale in last week)
    update public.fleet_weeks k set earned = 77 where k.week_start = v_wk - interval '7 days' and k.player_id = v_a and k.fleet_id = v_fa;
    if world.week_prices() -> 'last' is distinct from jsonb_build_object(v_fa::text, 77) then
      raise exception '0584 self-assert FAIL: `last` does not tell the kept week: %', world.week_prices() -> 'last';
    end if;
    -- her own week, closed on a later clock: Earned 31 (the rule's figure) is kept beside her plan
    v_r := public.close_week(v_wk, v_wk + interval '7 days 2 minutes');
    if (v_r ->> 'closed')::boolean is not true
       or (select count(*) from public.fleet_weeks k
            where k.week_start = v_wk and k.player_id = v_a and k.fleet_id = v_fa and k.earned = 31 and k.closed_at is not null
              and k.planned = -50 and k.stops = array['LIS', 'OPO', 'LIS']) <> 1
       or (select count(*) from public.fleet_weeks k where k.player_id = v_a) <> 2 then
      raise exception '0584 self-assert FAIL: the close did not keep her Earned (31) beside her plan: %', v_r;
    end if;
    raise exception using errcode = 'ZX584', message = 'PROBE_ROLLBACK_0584';
  exception when sqlstate 'ZX584' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa da Semana 0584', 'Casa Alheia 0584'))
     or exists (select 1 from public.fleet_weeks) or public.current_player_id() is not null then
    raise exception '0584 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 7. THE SELF-ASSERT: the catalog, the grants, the law, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid not in (c_recut::regprocedure, c_door::regprocedure, c_close::regprocedure, c_rule::regprocedure)) <> v_fn_before then
    raise exception '0584 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q))) or p.oid = c_recut::regprocedure) <> v_meta then
    raise exception '0584 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if not has_function_privilege('authenticated', c_door, 'execute') or has_function_privilege('anon', c_door, 'execute')
     or has_function_privilege('service_role', c_door, 'execute')
     or (select p.provolatile from pg_proc p where p.oid = c_door::regprocedure) <> 'v'
     or not (select p.prosecdef from pg_proc p where p.oid = c_door::regprocedure) then
    raise exception '0584 self-assert FAIL: the door is not a volatile definer executable by authenticated alone';
  end if;
  if exists (select 1 from unnest(array[c_close, c_rule]) q, unnest(array['anon', 'authenticated', 'service_role']) r
              where has_function_privilege(r, q, 'execute')) then
    raise exception '0584 self-assert FAIL: the close or the rule is executable by a client role or service_role';
  end if;
  if (select p.provolatile from pg_proc p where p.oid = c_rule::regprocedure) <> 's'
     or (select p.provolatile from pg_proc p where p.oid = c_close::regprocedure) <> 'v'
     or (select p.provolatile from pg_proc p where p.oid = c_recut::regprocedure) <> 's'
     or not has_function_privilege('authenticated', c_recut, 'execute') or has_function_privilege('anon', c_recut, 'execute')
     or has_function_privilege('service_role', c_recut, 'execute') then
    raise exception '0584 self-assert FAIL: the rule or the read is not STABLE, the close not volatile, or the read is not for authenticated alone';
  end if;
  if not (select c.relrowsecurity from pg_class c where c.oid = 'public.fleet_weeks'::regclass)
     or has_table_privilege('anon', 'public.fleet_weeks', 'select,insert,update,delete')
     or has_table_privilege('authenticated', 'public.fleet_weeks', 'select,insert,update,delete') then
    raise exception '0584 self-assert FAIL: the table is open to a client role, or has no row level security';
  end if;
  if (select count(*) from public.client_executable_writers()) <> 0 then
    raise exception '0584 self-assert FAIL: a client role can execute a writer that is not a declared entry point';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e where e.schema_name = 'cmd' and e.function_name = 'plan_week' and e.fn is not null) <> 1
     or (select count(*) from public.client_rpc_entry_points() e where e.schema_name = 'world' and e.function_name = 'week_prices' and e.fn = c_recut::regprocedure) <> 1 then
    raise exception '0584 self-assert FAIL: the door or the read is not a client entry point';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0584 self-assert FAIL: a knob moved';
  end if;

  -- ── 8. THE JOB (where pg_cron is): Monday 00:02 Korean time and each hour to 08:02 (Sunday 15:02 to 23:02 GMT) ──
  -- budget: 9 runs a week; the first writes one row a fleet that sold or planned in the week ended (about 2 rows today, 92 ledger rows read); the other 8 read 1 row and write 0 rows
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('byeharu-voyage:week-close', '2 15-23 * * 0', 'select public.close_week()');
  else
    raise notice '0584: pg_cron is not installed here (PGlite) - byeharu-voyage:week-close was NOT scheduled. Call public.close_week() by hand.';
  end if;

  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0584 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0584 self-assert ok: THE WEEK IS KEPT ON THE SERVER. One table (RLS, no client grant); one hunk once and reversing (client_rpc_entry_points); the door cmd.plan_week for authenticated alone; the rule and the close server only; world.week_prices re-cut; a plan kept, replaced and read back; bad plans, a stranger and a signed-out caller refused; two sales read 26 + 5; last week''s close took % ms on this world; a kept Earned is what `last` tells. % ms.',
    v_close_ms, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0584;
  drop table pre_0584;
end $m$;
