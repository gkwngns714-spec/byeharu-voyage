-- ═════════════════════════════════════════════════════════════════════════════════════════════════
-- 0579 - THE REPORT TELLS THE ONE PROFIT  (world.report_log: a sale's "profit" is the server's trip_net; no table, knob, job or write)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-14 (play audit): one sale showed +4,136 on the arrival card and +4,322 on the Report.
-- WHY: 0474 made `trip_net` (profit - tax - wages - dock fee: what her purse moved for the trip) the ONE profit: the Buy & sell sheet, the
--   arrival card and HQ's While away print it. 0561's voyage log kept printing the SOLD event's own `profit` (before tax, wages and dock fee)
--   and listed the tax and the wages beneath: the same sale under two figures with one word, "Profit".
-- WHAT: world.report_log's sold line `profit` is the event's `trip_net` when it has one, else its `profit` (an event before 0474). A sale whose
--   net is told has its tax, wages and dock fee inside it, so the stop's money no longer tells those three again (the dock fee is given back to
--   the PORT_FEE line it was charged on). A sale with no net (old events) is unchanged: its gross profit, its tax and wages lines.
--   The client is unchanged: it prints `profit` as it did. HQ's "Trading +N" is the ledger's 24-hour sum of what was bought and sold by
--   category (company_rate), a statement that stands beside Tax and Wages lines; it is not a profit and is not touched.
-- THIS SUPERSEDES 0561's world.report_log (a re-cut of its whole body, same signature, same grants), because the sale's profit and the stop's
--   money must change together in one function. It is a no-op for an event with no trip_net (an event before 0474 reads as 0561 read it).
-- NOT CHANGED: any other function, grant, table, knob, index or cron job. LOAD: none written; the same read as 0561.
-- ROLLBACK (forward, owner only): re-create the 0561 body (this file's function with the two 0579 hunks put back).
-- SELF-ASSERT: no other function moved; the read STABLE, registered, authenticated alone; a rolled-back probe: a sale with a net (profit
--   40, tax 4, wages 3, dock fee 7, net 26) reads profit 26 and tells no tax, wages or fee; an old sale (no net) keeps its profit and lines.
-- news: none
-- ═════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

do $g$
begin
  if to_regprocedure('world.report_log(timestamp with time zone,integer)') is null then
    raise exception '0579 refuses: 0561 (world.report_log) is not in this world';
  end if;
  create temp table pre_0579 on commit drop as
    select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) as fns
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
       and p.oid <> 'world.report_log(timestamp with time zone,integer)'::regprocedure;
end
$g$;

-- ── THE READ ──
create or replace function world.report_log(p_before timestamptz default null, p_limit int default 50)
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
           -- 0579: THE ONE PROFIT. A sale's profit is the server's `trip_net` (0474: its profit less its tax, wages and dock fee: what her
           -- purse moved for the trip, the figure of the Buy & sell sheet and of the arrival card), else the event's own `profit` (an event
           -- before 0474 has no net). A sale whose net is told has its tax, wages and dock fee INSIDE it, so they are not told again below.
           sum(case when jsonb_typeof(r.payload -> 'trip_net') = 'number' then (r.payload ->> 'trip_net')::numeric
                    when jsonb_typeof(r.payload -> 'profit') = 'number' then (r.payload ->> 'profit')::numeric end) as profit,
           sum(case when jsonb_typeof(r.payload -> 'trip_net') = 'number' then 0
                    when jsonb_typeof(r.payload -> 'tax') = 'number' then (r.payload ->> 'tax')::numeric end) as tax,
           sum(case when jsonb_typeof(r.payload -> 'trip_net') = 'number' then 0
                    when jsonb_typeof(r.payload -> 'wages') = 'number' then (r.payload ->> 'wages')::numeric end) as wages,
           sum(case when jsonb_typeof(r.payload -> 'trip_net') = 'number' and jsonb_typeof(r.payload -> 'dock_fee') = 'number'
                    then (r.payload ->> 'dock_fee')::numeric end) as fee_in,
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
            select t.key, 'WAGES', -t.wages from trades t where t.kind = 'SELL' and t.wages > 0
            union all
            -- the dock fee a sale's net already holds is given back to the fee row it was charged on (the row stays; the line says it once)
            select t.key, 'PORT_FEE', t.fee_in from trades t where t.kind = 'SELL' and t.fee_in > 0) u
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
  '0561/0579: the voyage log (owner row 405): her fleets'' last stops, newest first, each with what was bought and sold there (a sale''s profit is its trip_net, the one profit) and the other money of that stop. A read. Client door.';


do $m$
declare
  c_new  constant text := 'world.report_log(timestamp with time zone,integer)';
  c_ua   constant uuid := '00000000-0579-4000-8000-0000000000a1';
  v_t0     timestamptz := clock_timestamp();
  v_lived  boolean := false;
  v_a      uuid;
  v_fa     uuid;
  v_name   text;
  v_lis    uuid;
  v_to     uuid;
  v_to_code text;
  v_voy    uuid := gen_random_uuid();
  v_ev     uuid;
  v_s      jsonb;
begin
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> c_new::regprocedure) is distinct from (select pre.fns from pre_0579 pre) then
    raise exception '0579 self-assert FAIL: another function moved';
  end if;
  if (select p.provolatile from pg_proc p where p.oid = c_new::regprocedure) <> 's'
     or not (select p.prosecdef from pg_proc p where p.oid = c_new::regprocedure)
     or (select count(*) from public.client_rpc_entry_points() e
          where (e.schema_name, e.function_name, e.arg_types) = ('world', 'report_log', 'timestamptz, int')
            and e.fn = c_new::regprocedure and has_function_privilege('authenticated', e.fn, 'execute')
            and not has_function_privilege('anon', e.fn, 'execute') and not has_function_privilege('service_role', e.fn, 'execute')) <> 1 then
    raise exception '0579 self-assert FAIL: the read is not STABLE, or is not registered for authenticated alone';
  end if;

  begin
    select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    select p.id, p.code into v_to, v_to_code from public.ports p where p.kind = 'HARBOUR' and p.code <> 'LIS' order by p.code limit 1;
    v_a := public.new_house(c_ua, 'Casa do Lucro 0579', 'PRT');
    select f.id, f.name into v_fa, v_name from public.fleets f where f.player_id = v_a;
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null, created_at = now() - interval '3 hours' where id = v_fa;
    insert into public.voyages (id, fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id, created_at)
    values (v_voy, v_fa, v_a, '[]', 100, '{}', now() - interval '2 hours', now() - interval '1 hour', 'ARRIVED', v_lis, v_to, now() - interval '2 hours');
    update public.fleets set port_id = v_to where id = v_fa;
    v_ev := public.emit_event(v_a, 'VOYAGE_REPORT', jsonb_build_object('fleet', v_name, 'voyage_id', v_voy, 'from', 'LIS', 'to', v_to_code));
    perform public.credit(v_a, 'PORT_FEE', -7, v_ev);
    -- a sale with its net told (0474): profit 40, tax 4, wages 3, dock fee 7 -> net 26
    v_ev := public.emit_event(v_a, 'SOLD', jsonb_build_object('port', v_to_code, 'fleet', v_name, 'good', 'Salt', 'qty', 10, 'avg_price', 9, 'total', 90,
                                                               'cost', 50, 'profit', 40, 'tax', 4, 'wages', 3, 'dock_fee', 7, 'trip_net', 26));
    perform public.credit(v_a, 'SELL', 90, v_ev);
    -- an old sale (no net): its gross profit and its own tax and wages lines
    v_ev := public.emit_event(v_a, 'SOLD', jsonb_build_object('port', v_to_code, 'fleet', v_name, 'good', 'Wool', 'qty', 2, 'avg_price', 10, 'total', 20,
                                                               'cost', 15, 'profit', 5, 'tax', 1, 'wages', 1));
    perform public.credit(v_a, 'SELL', 20, v_ev);
    v_ev := public.emit_event(v_a, 'PROVISIONED', jsonb_build_object('fleet', v_name, 'cost', 2));
    perform public.credit(v_a, 'PROVISION', -2, v_ev);
    perform cmd.assume_identity(c_ua);
    v_s := world.report_log() #> '{stops,0}';
    if v_s -> 'sold' <> '[{"good": "Salt", "qty": 10, "each": 9.00, "total": 90, "profit": 26}, {"good": "Wool", "qty": 2, "each": 10.00, "total": 20, "profit": 5}]'::jsonb
       or v_s -> 'money' <> '[{"kind": "TAX", "word": "Tax", "ducats": -1}, {"kind": "WAGES", "word": "Wages", "ducats": -1}, {"kind": "PROVISION", "word": "Provision", "ducats": -2}]'::jsonb then
      raise exception '0579 self-assert FAIL: the stop does not tell the one profit as written: %', v_s;
    end if;
    raise exception using errcode = 'ZX575', message = 'PROBE_ROLLBACK_0579';
  exception when sqlstate 'ZX575' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = 'Casa do Lucro 0579') then
    raise exception '0579 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;
  raise notice '0579 self-assert ok: THE REPORT TELLS THE ONE PROFIT (a sale with a net reads its net and tells no tax, wages or fee again; an old sale is unchanged). %', clock_timestamp() - v_t0;
end
$m$;
