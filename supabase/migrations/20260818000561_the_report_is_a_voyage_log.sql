-- ═══════════════════════════════════════════════════════════════════════════════
-- 0561 - THE REPORT IS A VOYAGE LOG  (ONE new read, world.report_log: her fleets' last stops, newest first, and bundled under each stop
--        what was bought there, what was sold there and the other money of that stop; nothing else is made, changed or written)
-- ═══════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-07 (row 405): "also for report, i don't want statistics, save it for statistics. I want report - like a log, where
--   it went, when it arrived, what bought, what sold in bundle."
-- WHY A READ: the Report's one read (world.report, 0286) serves sums by section, place and day: statistics. The log needs each stop on
--   its own. The server already keeps all of it: the voyage (public.voyages: fleet, from, to, eta), the money with its points
--   (public.ledger fleet_id / port_id / voyage_id, 0284), the trade's own event (BOUGHT / SOLD: good, qty, profit, tax, wages) and the
--   sea's days (public.voyage_events). world.ledger (0009) serves events 200 at a time with their whole payloads (a VOYAGE_REPORT's
--   prose lines among them) and no stop: bundling there would be done in the browser, on a second reading of "a stop".
-- WHAT (DECIDED BY DEFAULT; the owner may reverse any of it). world.report_log(p_before, p_limit), STABLE, the caller's company only:
--   A STOP is one fleet's arrival at a harbour: an ARRIVED voyage of one of her fleets (an ABORTED one is never a stop, as 0284 never
--     attributes one). Before a fleet's first voyage, what she did where she started is one stop of kind 'start' (served only when
--     something was done there).
--   NEWEST FIRST by the voyage's own arrival (public.voyages.eta; a start by the fleet's making). p_limit stops (1 to 100; 50 when
--     null); `next_before` is the cursor for the older page, null when there is none. Stops that arrived at the same instant (an armada)
--     are never cut apart by a page.
--   BUNDLED under a stop, from the ledger rows that name its voyage (0284's own points, never a guess by time or by name):
--     bought / sold: BUY and SELL rows whose event is a BOUGHT / SOLD naming a good, one line a good: units, total (the ledger's own
--       coin), each (total / units), and for a sale its profit (the event's own, sale less cost) when the event says one.
--     money: every other row of the stop summed by kind (port fee, supplies, repairs, hiring, a find or a loss at sea, insurance bought
--       for the leg, ...), plus TAX and WAGES as the stop's SOLD events say them (those two rows carry no point: 0284).
--     sea: the kinds of the leg's days that were not quiet (STORM, PIRATES, CALM, ...), in the order they were met.
--   NOT IN THE LOG, because the server keeps no point for it: money with no fleet (a ransom, a dividend, tuition, a sale from Storage).
--     It stays in History and in the Stats money; the log never guesses a stop for it.
-- ONE AUTHORITY EACH: a row's stop, the ledger's own points (public.tg_ledger_points, 0284); a trade's units and profit, its own event;
--   an arrival's time, public.voyages.eta (as public.navy and the logbook read it).
-- NOT CHANGED: every table, every other function, every knob, every grant; no index, no cron job, nothing written.
-- LOAD (expected extra rows a minute): none written. A read, asked when she opens the Report (kept by the client until a new arrival or
--   sale of hers lands). Per call: her fleets by fleets_player_name_unique; per fleet at most limit + 1 voyages by
--   voyages_fleet_ended_0249; ONE range of her own ledger by ledger_player_created, from the page's oldest departure to the newest
--   stop's leaving (measured on prod before the PR: scripts/ops/harness/report-log/before-0561.sql); the BUY / SELL rows' events by
--   events_pkey; the page's sea days by voyage_events_pkey.
--   -- budget: no table, no cron job, no autovacuum or fillfactor change, no index
-- LOCKS: CREATE FUNCTION x1 (new), CREATE OR REPLACE x1 by ONE hunk (public.client_rpc_entry_points). TIME: under a second. BUDGET:
--   statement_timeout 60 s, lock_timeout 5 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED: the Report asks world.report_log; until the push lands the read is refused and the
--   Report says it could not be read.
-- ROLLBACK (forward, owner only): scripts/ops/harness/report-log/rollback-0561.md (drop the read, reverse the one hunk; nothing to
--   restore: it writes nothing).
-- SELF-ASSERT: the hunk once and reversing; no other function moved; the registry's grants, volatility, definer, search path and owner
--   unmoved; the read STABLE, registered, for authenticated alone. THE PROBE (rolled back; one transaction): a company's start stop and
--   one arrival, each with exactly its own buys, sales and money, newest first; a page of one and its cursor; a row stamped after she
--   left is not that stop's; another company reads none of it; nothing written. Proof 264 plays the rest.
-- VERSION: 0561 (0555-0560 are other open PRs'; the one hunk here keeps its anchor line whole, so theirs still apply).
-- news: none (a read; the Report's new face ships with the client)
-- ═══════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

-- ── 0. GUARD, AND THE PRE-IMAGE (every function this file does not hunk or create: it must not move) ──
do $g$
begin
  if to_regprocedure('world.report_log(timestamp with time zone,integer)') is not null then
    raise exception '0561 refuses: it has been applied once';
  end if;
  if to_regprocedure('public.client_rpc_entry_points()') is null or to_regprocedure('public.tg_ledger_points()') is null
     or to_regprocedure('public.current_player_id()') is null or to_regclass('public.voyage_events') is null
     or not exists (select 1 from information_schema.columns c
                     where c.table_schema = 'public' and c.table_name = 'ledger' and c.column_name = 'voyage_id') then
    raise exception '0561 refuses: 0284 (the ledger''s points) or 0006 is not in this world';
  end if;
  if not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'ledger_player_created')
     or not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'voyages_fleet_ended_0249')
     or not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'fleets_player_name_unique') then
    raise exception '0561 refuses: an index this read is served by is gone';
  end if;
  create temp table pre_0561 on commit drop as
    select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) as fns,
           (select md5(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text)
              from pg_proc q where q.oid = 'public.client_rpc_entry_points()'::regprocedure) as meta
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
       and p.oid <> 'public.client_rpc_entry_points()'::regprocedure;
end
$g$;

-- ── 1. THE READ ──
create function world.report_log(p_before timestamptz default null, p_limit int default 50)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $fn$
-- 0561: THE VOYAGE LOG (owner row 405). Her fleets' last stops, newest first; under each stop what was bought there, what was sold there
-- and the other money of that stop, by the ledger's own points (0284). Derived per read; writes nothing.
declare
  v_player uuid := public.current_player_id();
  v_limit  int := least(greatest(coalesce(p_limit, 50), 1), 100);
  v_stops  jsonb;
  v_more   boolean;
  v_next   timestamptz;
  v_lo     timestamptz;
  v_open   boolean;
  v_hi     timestamptz;
  v_out    jsonb;
begin
  if v_player is null then
    raise exception 'E_NO_PLAYER: there is no company signed in' using errcode = 'P0001';
  end if;

  -- THE PAGE: her fleets' arrived voyages (each fleet's newest by its own index) and each fleet's start, newest first. A stop's `left_at`
  -- is when that fleet next departed (null: she still lies there): the last moment a row can be that stop's.
  with cand as (
    select 'arrival'::text as kind, x.id as voyage_id, f.id as fleet_id, f.name as fleet, x.dest_port_id as port_id,
           x.origin_port_id as from_id, x.departed_at, x.eta as at, x.total_nm
      from public.fleets f
      cross join lateral (select v.id, v.dest_port_id, v.origin_port_id, v.departed_at, v.eta, v.total_nm
                            from public.voyages v
                           where v.fleet_id = f.id and v.status = 'ARRIVED' and (p_before is null or v.eta < p_before)
                           order by v.eta desc
                           limit v_limit + 1) x
     where f.player_id = v_player
    union all
    select 'start', null, f.id, f.name, coalesce(fv.origin_port_id, sv.origin_port_id, f.port_id), null, null, f.created_at, null
      from public.fleets f
      left join lateral (select v.origin_port_id from public.voyages v
                          where v.fleet_id = f.id and v.status <> 'SAILING' order by v.eta limit 1) fv on true
      left join lateral (select v.origin_port_id from public.voyages v
                          where v.fleet_id = f.id and v.status = 'SAILING') sv on true
     where f.player_id = v_player and (p_before is null or f.created_at < p_before)
  ), ranked as (
    select c.*, rank() over (order by c.at desc) as rnk from cand c
  ), page as (
    select r.kind, r.voyage_id, r.fleet_id, r.fleet, r.port_id, r.from_id, r.departed_at, r.at, r.total_nm,
           least((select v2.departed_at from public.voyages v2
                   where v2.fleet_id = r.fleet_id and v2.status <> 'SAILING' and v2.eta > r.at order by v2.eta limit 1),
                 (select v3.departed_at from public.voyages v3
                   where v3.fleet_id = r.fleet_id and v3.status = 'SAILING')) as left_at
      from ranked r
     where r.rnk <= v_limit
  )
  select coalesce((select jsonb_agg(to_jsonb(p)) from page p), '[]'::jsonb),
         exists (select 1 from ranked r where r.rnk > v_limit),
         (select min(p.at) from page p),
         (select min(coalesce(p.departed_at, p.at)) from page p),
         coalesce((select bool_or(p.left_at is null) from page p), true),
         (select max(p.left_at) from page p)
    into v_stops, v_more, v_next, v_lo, v_open, v_hi;

  -- THE BUNDLE: ONE range of her own ledger (from the page's oldest departure; to the last leaving when this is an older page and every
  -- stop of it was left), each row to its stop by the points the ledger itself keeps.
  with s as (
    select q.*, coalesce(q.voyage_id, q.fleet_id) as key
      from jsonb_to_recordset(v_stops) as q(kind text, voyage_id uuid, fleet_id uuid, fleet text, port_id uuid, from_id uuid,
                                            departed_at timestamptz, at timestamptz, total_nm numeric, left_at timestamptz)
  ), mine as (
    select s.key, l.kind, l.ducats_delta, l.ref_event_id, l.created_at
      from public.ledger l
      join s on s.key = coalesce(l.voyage_id, l.fleet_id)
     where l.player_id = v_player
       and l.created_at >= v_lo
       and (p_before is null or v_open or l.created_at <= v_hi)
       and l.fleet_id is not null
       and left(l.kind, 6) <> 'PROBE_'
       and (   (s.kind = 'arrival' and l.voyage_id is not null and (l.port_id is null or l.port_id = s.port_id))
            or (s.kind = 'start' and l.voyage_id is null and l.port_id = s.port_id))
  ), rowed as (
    select m.key, m.kind, m.ducats_delta, m.created_at, e.payload,
           (m.kind in ('BUY', 'SELL') and e.kind in ('BOUGHT', 'SOLD') and e.payload ->> 'good' is not null
            and jsonb_typeof(e.payload -> 'qty') = 'number') as is_trade
      from mine m
      left join public.events e on e.id = m.ref_event_id and m.kind in ('BUY', 'SELL')
  ), trades as (
    select r.key, r.kind, r.payload ->> 'good' as good,
           sum((r.payload ->> 'qty')::numeric) as qty,
           sum(abs(r.ducats_delta)) as total,
           sum(case when jsonb_typeof(r.payload -> 'profit') = 'number' then (r.payload ->> 'profit')::numeric end) as profit,
           sum(case when jsonb_typeof(r.payload -> 'tax') = 'number' then (r.payload ->> 'tax')::numeric end) as tax,
           sum(case when jsonb_typeof(r.payload -> 'wages') = 'number' then (r.payload ->> 'wages')::numeric end) as wages,
           min(r.created_at) as first_at
      from rowed r
     where r.is_trade
     group by r.key, r.kind, r.payload ->> 'good'
  ), money as (
    select u.key, u.kind, sum(u.ducats) as ducats
      from (select r.key, r.kind, r.ducats_delta::numeric as ducats
              from rowed r
             where not coalesce(r.is_trade, false) and r.kind not in ('TAX', 'WAGES')   -- those two are the sale's own, below
            union all
            select t.key, 'TAX', -t.tax from trades t where t.kind = 'SELL' and t.tax > 0
            union all
            select t.key, 'WAGES', -t.wages from trades t where t.kind = 'SELL' and t.wages > 0) u
     group by u.key, u.kind
  ), wordmap(kind, ord) as (values
    ('TAX', 1), ('PORT_FEE', 2), ('WAGES', 3), ('PROVISION', 4), ('REPAIR', 5), ('HIRE', 6), ('INSURANCE', 7), ('INSURANCE_PAID', 8),
    ('SEA_FIND', 9), ('SEA_LOSS', 10), ('TOW', 11)
  ), built as (
    select s.at, s.fleet, s.kind,
           jsonb_build_object(
             'kind', s.kind,
             'voyage', s.voyage_id,
             'fleet_id', s.fleet_id,
             'fleet', s.fleet,
             'port', case when pc.id is not null then jsonb_build_object('code', pc.code, 'name', pc.name) end,
             'from', case when oc.id is not null then jsonb_build_object('code', oc.code, 'name', oc.name) end,
             'departed_at', s.departed_at,
             'at', least(s.at, now()),
             'nm', s.total_nm,
             'sea', coalesce((select jsonb_agg(d.kind order by d.day)
                                from (select ve.kind, min(ve.day_index) as day
                                        from public.voyage_events ve
                                       where ve.voyage_id = s.voyage_id and ve.kind not in ('CLEAR', 'CONSORT', 'LANDFALL')
                                       group by ve.kind) d), '[]'::jsonb),
             'bought', coalesce((select jsonb_agg(jsonb_build_object('good', t.good, 'qty', t.qty, 'each', round(t.total / nullif(t.qty, 0), 2),
                                                                     'total', t.total) order by t.first_at, t.good)
                                   from trades t where t.key = s.key and t.kind = 'BUY'), '[]'::jsonb),
             'sold', coalesce((select jsonb_agg(jsonb_build_object('good', t.good, 'qty', t.qty, 'each', round(t.total / nullif(t.qty, 0), 2),
                                                                   'total', t.total, 'profit', t.profit) order by t.first_at, t.good)
                                 from trades t where t.key = s.key and t.kind = 'SELL'), '[]'::jsonb),
             'money', coalesce((select jsonb_agg(jsonb_build_object('kind', m.kind, 'word', initcap(replace(lower(m.kind), '_', ' ')),
                                                                    'ducats', m.ducats) order by coalesce(w.ord, 99), m.kind)
                                  from money m left join wordmap w on w.kind = m.kind
                                 where m.key = s.key and m.ducats <> 0), '[]'::jsonb)) as j
      from s
      left join public.ports pc on pc.id = s.port_id
      left join public.ports oc on oc.id = s.from_id
  )
  select jsonb_build_object(
           'now', now(),
           'limit', v_limit,
           'stops', coalesce((select jsonb_agg(b.j order by b.at desc, b.fleet)
                                from built b
                               -- a start with nothing done there is not a stop
                               where b.kind = 'arrival' or b.j -> 'bought' <> '[]'::jsonb or b.j -> 'sold' <> '[]'::jsonb
                                  or b.j -> 'money' <> '[]'::jsonb), '[]'::jsonb),
           'next_before', case when v_more then v_next end)
    into v_out;
  return v_out;
end
$fn$;

revoke all on function world.report_log(timestamptz, int) from public, anon, service_role;
grant execute on function world.report_log(timestamptz, int) to authenticated;
comment on function world.report_log(timestamptz, int) is
  '0561: the voyage log (owner row 405): her fleets'' last stops, newest first, each with what was bought and sold there and the other money of that stop. A read. Client door.';

-- ── 2. THE HUNK, THE SELF-ASSERT, THE PROBE ──
do $m$
declare
  c_fn   constant text := 'public.client_rpc_entry_points()';
  c_new  constant text := 'world.report_log(timestamp with time zone,integer)';
  c_ua   constant uuid := '00000000-0561-4000-8000-0000000000a1';
  c_ub   constant uuid := '00000000-0561-4000-8000-0000000000b1';
  c_old  constant text := $h$      ('world',       'money_feed',            'timestamptz, int'),$h$;
  c_add  constant text := $h$      ('world',       'money_feed',            'timestamptz, int'),
      -- 0561 (owner row 405): the voyage log, the Report's one read: her fleets' last stops with what was bought and sold at each.
      ('world',       'report_log',            'timestamptz, int'),$h$;
  v_t0     timestamptz := clock_timestamp();
  v_def    text;
  v_pre    text;
  v_n      int;
  v_lived  boolean := false;
  v_note   text := '';
  v_a      uuid;
  v_b      uuid;
  v_fa     uuid;
  v_name   text;
  v_lis    uuid;
  v_to     uuid;
  v_to_code text;
  v_voy    uuid := gen_random_uuid();
  v_ev     uuid;
  v_all    jsonb;
  v_one    jsonb;
  v_old    jsonb;
  v_s      jsonb;
  v_n_ev   bigint;
  v_n_led  bigint;
begin
  -- the one hunk: once, and reversing to the pre-image
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  v_pre := v_def;
  v_n := (length(v_def) - length(replace(v_def, c_old, ''))) / length(c_old);
  if v_n <> 1 then
    raise exception '0561 self-assert FAIL: the hunk of % occurs % time(s), not once: the deployed body is not what this file was written against', c_fn, v_n;
  end if;
  execute replace(v_def, c_old, c_add);
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  if (length(v_def) - length(replace(v_def, c_add, ''))) / length(c_add) <> 1 or replace(v_def, c_add, c_old) <> v_pre then
    raise exception '0561 self-assert FAIL: % does not reverse to its pre-image', c_fn;
  end if;

  -- ── SELF-ASSERT: the catalog and the door ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid not in (c_fn::regprocedure, c_new::regprocedure)) is distinct from (select pre.fns from pre_0561 pre) then
    raise exception '0561 self-assert FAIL: another function moved';
  end if;
  if (select md5(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text)
        from pg_proc q where q.oid = c_fn::regprocedure) is distinct from (select pre.meta from pre_0561 pre) then
    raise exception '0561 self-assert FAIL: the grants, volatility, definer, search path or owner of the registry moved';
  end if;
  if (select p.provolatile from pg_proc p where p.oid = c_new::regprocedure) <> 's'
     or not (select p.prosecdef from pg_proc p where p.oid = c_new::regprocedure)
     or (select count(*) from public.client_rpc_entry_points() e
          where (e.schema_name, e.function_name, e.arg_types) = ('world', 'report_log', 'timestamptz, int')
            and e.fn = c_new::regprocedure and has_function_privilege('authenticated', e.fn, 'execute')
            and not has_function_privilege('anon', e.fn, 'execute') and not has_function_privilege('service_role', e.fn, 'execute')) <> 1
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0561 self-assert FAIL: the read is not STABLE, or is not registered for authenticated alone';
  end if;

  -- ── THE PROBE, rolled back by a raised sentinel ──
  begin
    select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    select p.id, p.code into v_to, v_to_code from public.ports p where p.kind = 'HARBOUR' and p.code <> 'LIS' order by p.code limit 1;
    v_a := public.new_house(c_ua, 'Casa do Diario 0561', 'PRT');
    v_b := public.new_house(c_ub, 'Casa Alheia 0561', 'PRT');
    select f.id, f.name into v_fa, v_name from public.fleets f where f.player_id = v_a;
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null, created_at = now() - interval '3 hours' where id = v_fa;
    perform public.credit(v_a, 'PROBE_0561', 1000, null);   -- a purse to spend from (a PROBE_ row is never served)
    -- AT THE START (no voyage yet): 10 Salt bought at Lisbon
    v_ev := public.emit_event(v_a, 'BOUGHT', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Salt', 'qty', 10, 'avg_price', 5, 'total', 50));
    perform public.credit(v_a, 'BUY', -50, v_ev);
    -- THE VOYAGE: Lisbon to the other harbour, arrived an hour ago; a gale and raiders on the way
    insert into public.voyages (id, fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id, created_at)
    values (v_voy, v_fa, v_a, '[]', 100, '{}', now() - interval '2 hours', now() - interval '1 hour', 'ARRIVED', v_lis, v_to, now() - interval '2 hours');
    insert into public.voyage_events (voyage_id, day_index, kind) values (v_voy, 1, 'CLEAR'), (v_voy, 2, 'STORM'), (v_voy, 3, 'PIRATES'), (v_voy, 4, 'STORM');
    update public.fleets set port_id = v_to where id = v_fa;
    v_ev := public.emit_event(v_a, 'VOYAGE_REPORT', jsonb_build_object('fleet', v_name, 'voyage_id', v_voy, 'from', 'LIS', 'to', v_to_code));
    perform public.credit(v_a, 'PORT_FEE', -7, v_ev);
    v_ev := public.emit_event(v_a, 'SOLD', jsonb_build_object('port', v_to_code, 'fleet', v_name, 'good', 'Salt', 'qty', 10, 'avg_price', 9, 'total', 90,
                                                               'cost', 50, 'profit', 40, 'tax', 4, 'wages', 3, 'dock_fee', 7));
    perform public.credit(v_a, 'SELL', 90, v_ev);
    perform public.credit(v_a, 'TAX', -4, null);     -- as the sale writes them: no event, so no point (0284)
    perform public.credit(v_a, 'WAGES', -3, null);
    v_ev := public.emit_event(v_a, 'BOUGHT', jsonb_build_object('port', v_to_code, 'fleet', v_name, 'good', 'Wine', 'qty', 4, 'avg_price', 10, 'total', 40));
    perform public.credit(v_a, 'BUY', -40, v_ev);
    v_ev := public.emit_event(v_a, 'BOUGHT', jsonb_build_object('port', v_to_code, 'fleet', v_name, 'good', 'Wine', 'qty', 6, 'avg_price', 11, 'total', 66));
    perform public.credit(v_a, 'BUY', -66, v_ev);
    v_ev := public.emit_event(v_a, 'PROVISIONED', jsonb_build_object('fleet', v_name, 'cost', 2));
    perform public.credit(v_a, 'PROVISION', -2, v_ev);
    -- money with no fleet is no stop's
    perform public.credit(v_a, 'DIVIDEND', 1, null);

    select count(*) into v_n_ev from public.events e where e.player_id in (v_a, v_b);
    select count(*) into v_n_led from public.ledger l where l.player_id in (v_a, v_b);
    perform cmd.assume_identity(c_ua);
    v_all := world.report_log();
    -- (a) two stops, the arrival first; each with exactly its own
    v_s := v_all #> '{stops,0}';
    if jsonb_array_length(v_all -> 'stops') <> 2 or v_all ->> 'next_before' is not null or (v_all ->> 'limit')::int <> 50
       or v_s ->> 'kind' <> 'arrival' or v_s ->> 'fleet' <> v_name or v_s #>> '{port,code}' <> v_to_code or v_s #>> '{from,code}' <> 'LIS'
       or (v_s ->> 'at')::timestamptz <> now() - interval '1 hour' or (v_s ->> 'departed_at')::timestamptz <> now() - interval '2 hours'
       or v_s -> 'sea' <> '["STORM", "PIRATES"]'::jsonb
       or v_s -> 'sold' <> '[{"good": "Salt", "qty": 10, "each": 9.00, "total": 90, "profit": 40}]'::jsonb
       or v_s -> 'bought' <> '[{"good": "Wine", "qty": 10, "each": 10.60, "total": 106}]'::jsonb
       or v_s -> 'money' <> '[{"kind": "TAX", "word": "Tax", "ducats": -4}, {"kind": "PORT_FEE", "word": "Port Fee", "ducats": -7}, {"kind": "WAGES", "word": "Wages", "ducats": -3}, {"kind": "PROVISION", "word": "Provision", "ducats": -2}]'::jsonb then
      raise exception '0561 self-assert FAIL: the arrival is not bundled as written: %', v_all;
    end if;
    v_s := v_all #> '{stops,1}';
    if v_s ->> 'kind' <> 'start' or v_s #>> '{port,code}' <> 'LIS' or v_s -> 'from' <> 'null'::jsonb or v_s -> 'sea' <> '[]'::jsonb
       or v_s -> 'bought' <> '[{"good": "Salt", "qty": 10, "each": 5.00, "total": 50}]'::jsonb
       or v_s -> 'sold' <> '[]'::jsonb or v_s -> 'money' <> '[]'::jsonb then
      raise exception '0561 self-assert FAIL: the start is not bundled as written: %', v_all;
    end if;
    -- (b) a page of one: the same arrival, whole, and a cursor; the older page is the start, and a row stamped after she left is not its
    v_one := world.report_log(now(), 1);
    v_old := world.report_log((v_one ->> 'next_before')::timestamptz, 1);
    if v_one -> 'stops' <> jsonb_build_array(v_all #> '{stops,0}') or (v_one ->> 'next_before')::timestamptz <> now() - interval '1 hour'
       or (v_one ->> 'limit')::int <> 1
       or v_old -> 'stops' <> '[]'::jsonb or v_old ->> 'next_before' is not null
       or (world.report_log(null, 100000) ->> 'limit')::int <> 100 or (world.report_log(null, 0) ->> 'limit')::int <> 1 then
      raise exception '0561 self-assert FAIL: the pages are not as written: % / %', v_one, v_old;
    end if;
    -- (c) another company reads none of it; and nothing was written
    perform cmd.assume_identity(c_ub);
    if world.report_log() -> 'stops' <> '[]'::jsonb
       or (select count(*) from public.events e where e.player_id in (v_a, v_b)) <> v_n_ev
       or (select count(*) from public.ledger l where l.player_id in (v_a, v_b)) <> v_n_led then
      raise exception '0561 self-assert FAIL: another company read her log, or the read wrote something: %', world.report_log();
    end if;
    v_note := format('an arrival at %s (sold 10 Salt for 90, profit 40; bought 10 Wine for 106; tax, fee, wages, supplies; a gale and raiders on the way) over a start at Lisbon (10 Salt for 50); a page of one keeps the arrival whole; another company reads none',
                     v_to_code);
    raise exception using errcode = 'ZX561', message = 'PROBE_ROLLBACK_0561';
  exception when sqlstate 'ZX561' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa do Diario 0561', 'Casa Alheia 0561')) then
    raise exception '0561 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0561 self-assert FAIL: took %, over the 45 s budget', clock_timestamp() - v_t0;
  end if;
  raise notice '0561 self-assert ok: THE REPORT IS A VOYAGE LOG. One read, world.report_log, STABLE, registered for authenticated alone; the registry''s one hunk once and reversing; no other function moved. Probe (rolled back): %. %',
    v_note, clock_timestamp() - v_t0;
end
$m$;
