-- ═════════════════════════════════════════════════════════════════════════════════════════════════
-- 0583 - THE WEEK'S EARNED IS PROFIT  (world.week_prices: `earned` and `last` are her sales' trip_net; no table, knob, job or write)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER'S UX PLAN, 2026-12-15 (docs/design/ux-review-2026-12-15/PLAN.md section 5, slice B7; approved whole, owner row 414):
--   "Earned is profit, not cash: buying cargo must not show 'Earned -35,704'. PR #993 'one profit figure' is the authority and must
--   cover Earned."
-- WHY: 0572 served the week's `earned` as her ledger's coin in less coin out by fleet. A fleet that bought a cargo and had not sold it
--   yet read "Earned -35,704": the cost of goods still in her hold, told as a loss. And a sold cargo read its sale's coin less every
--   coin of the week, a figure no other screen tells.
-- WHAT: world.week_prices' `earned` (this week) and `last` (last week) are, by fleet, the sum of her SALES' `trip_net` in that week:
--   the ONE profit (0474: a sale's profit less its tax, wages and dock fee), the figure the arrival card, the sale and the Report
--   (0579) already tell. A sale before 0474 (no net) counts its `profit`. So Earned is the sum of what her arrival cards said, a
--   cargo bought and not yet sold moves nothing, and a fleet that sold nothing reads no figure (the client prints 0).
--   The sale is found the way 0579's Report finds it: the ledger's SELL row (0284 names its fleet) and the SOLD event it refers to.
--   Everything else of the read (on, now, week, next, list, turned_at, news) is as 0572 wrote it.
-- THIS SUPERSEDES 0572's world.week_prices (a re-cut of its whole body, same signature, same grants).
-- THE CLIENT is unchanged: it prints `earned` and `last` as it did (HQ's fleet rows and its Last week row).
-- NOT CHANGED: any other function, grant, table, knob, index or cron job. LOAD: none written; the read joins each SELL row of her two
--   weeks to its event by primary key (ledger_player_created, events_pkey).
-- ROLLBACK (forward, owner only): re-create the 0572 body (the two sums back to sum(l.ducats_delta) over every ledger row of the fleet).
-- SELF-ASSERT: no other function moved; the read STABLE, registered, authenticated alone; a rolled-back probe: a cargo bought (-500)
--   moves Earned by nothing; a sale with a net (profit 40, tax 4, wages 3, dock fee 7, net 26) and an old sale (profit 5, no net) read
--   31 this week and nothing under `last` (the ledger is append-only, so no probe row is dated into last week: `last` is the same sum
--   over the week before). Only the probe's own rows are read.
-- budget: no table, no index, no cron job, no autovacuum or fillfactor setting; no reader added to any tick.
-- LOCKS: CREATE OR REPLACE x1; lock_timeout 5 s. TIME: under a second (the probe). statement_timeout 60 s.
-- THE CLIENT NEEDS NOTHING NEW: the keys and their shapes are 0572's.
-- VERSION: 0583 (0582 is the head; this file leans on 0284, 0474 and 0572).
-- news: none
-- ═════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

do $g$
begin
  if to_regprocedure('world.week_prices()') is null or to_regprocedure('public.week_start(timestamp with time zone)') is null then
    raise exception '0583 refuses: 0572 (world.week_prices) is not in this world';
  end if;
  if not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'ledger' and c.column_name = 'fleet_id') then
    raise exception '0583 refuses: 0284 (ledger.fleet_id) is not in this world';
  end if;
  create temp table pre_0583 on commit drop as
    select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) as fns
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
       and p.oid <> 'world.week_prices()'::regprocedure;
end
$g$;

-- ── THE READ ──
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
  -- 0583: EARNED IS PROFIT. A fleet's figure is the sum of her sales' `trip_net` in the week (0474, the one profit: the sale's profit
  -- less its tax, wages and dock fee; a sale before 0474 counts its `profit`), found by the ledger's SELL row and the SOLD event it
  -- refers to. It was her ledger's coin in less coin out, so a cargo bought and not yet sold read as a loss.
  select jsonb_build_object('on', public.week_prices_on(), 'now', now(), 'week', w.wk, 'next', w.wk + interval '7 days',
                            'earned', coalesce((select jsonb_object_agg(e.fleet_id, e.n) from (
                                         select l.fleet_id,
                                                sum(case when jsonb_typeof(ev.payload -> 'trip_net') = 'number' then (ev.payload ->> 'trip_net')::numeric
                                                         when jsonb_typeof(ev.payload -> 'profit') = 'number' then (ev.payload ->> 'profit')::numeric
                                                         else 0 end)::bigint as n
                                           from public.ledger l join public.events ev on ev.id = l.ref_event_id and ev.kind = 'SOLD'
                                          where l.player_id = public.current_player_id() and l.kind = 'SELL' and l.created_at >= w.wk
                                            and l.fleet_id is not null
                                          group by l.fleet_id) e), '{}'::jsonb),
                            'last', coalesce((select jsonb_object_agg(e.fleet_id, e.n) from (
                                         select l.fleet_id,
                                                sum(case when jsonb_typeof(ev.payload -> 'trip_net') = 'number' then (ev.payload ->> 'trip_net')::numeric
                                                         when jsonb_typeof(ev.payload -> 'profit') = 'number' then (ev.payload ->> 'profit')::numeric
                                                         else 0 end)::bigint as n
                                           from public.ledger l join public.events ev on ev.id = l.ref_event_id and ev.kind = 'SOLD'
                                          where l.player_id = public.current_player_id() and l.kind = 'SELL'
                                            and l.created_at >= w.wk - interval '7 days' and l.created_at < w.wk and l.fleet_id is not null
                                          group by l.fleet_id) e), '{}'::jsonb))
         || coalesce((select jsonb_build_object('list', pw.week_start, 'turned_at', pw.turned_at, 'news', pw.news)
                        from public.price_weeks pw where pw.ended_at is null and public.week_prices_on()
                       order by pw.week_start desc limit 1), '{}'::jsonb)
    from (select public.week_start(now()) as wk) w
$body$;

revoke all on function world.week_prices() from public, anon, service_role;
grant execute on function world.week_prices() to authenticated;
comment on function world.week_prices() is
  '0572/0583: her week: the switch, the week''s start and next turn, her profit by fleet this week and last (the sum of her sales'' trip_net, the one profit), and the standing price list''s week and news. A read. Client door.';

do $m$
declare
  c_new  constant text := 'world.week_prices()';
  c_ua   constant uuid := '00000000-0583-4000-8000-0000000000a1';
  v_t0     timestamptz := clock_timestamp();
  v_lived  boolean := false;
  v_a      uuid;
  v_fa     uuid;
  v_name   text;
  v_ev     uuid;
  v_w      jsonb;
begin
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> c_new::regprocedure) is distinct from (select pre.fns from pre_0583 pre) then
    raise exception '0583 self-assert FAIL: another function moved';
  end if;
  if (select p.provolatile from pg_proc p where p.oid = c_new::regprocedure) <> 's'
     or not (select p.prosecdef from pg_proc p where p.oid = c_new::regprocedure)
     or (select count(*) from public.client_rpc_entry_points() e
          where (e.schema_name, e.function_name, e.arg_types) = ('world', 'week_prices', '')
            and e.fn = c_new::regprocedure and has_function_privilege('authenticated', e.fn, 'execute')
            and not has_function_privilege('anon', e.fn, 'execute') and not has_function_privilege('service_role', e.fn, 'execute')) <> 1 then
    raise exception '0583 self-assert FAIL: the read is not STABLE, or is not registered for authenticated alone';
  end if;

  begin
    v_a := public.new_house(c_ua, 'Casa da Semana 0583', 'PRT');
    select f.id, f.name into v_fa, v_name from public.fleets f where f.player_id = v_a;
    perform cmd.assume_identity(c_ua);
    -- a cargo bought and not sold: coin out, no profit told
    v_ev := public.emit_event(v_a, 'BOUGHT', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Salt', 'qty', 10, 'total', 500));
    perform public.credit(v_a, 'BUY', -500, v_ev);
    v_w := world.week_prices();
    if (select l.fleet_id from public.ledger l where l.ref_event_id = v_ev) is distinct from v_fa then
      raise exception '0583 self-assert FAIL: the probe''s ledger row does not name her fleet (0284)';
    end if;
    if v_w -> 'earned' ? v_fa::text or v_w -> 'last' ? v_fa::text then
      raise exception '0583 self-assert FAIL: a cargo bought and not sold moved Earned: %', v_w;
    end if;
    -- a sale with its net told (0474): profit 40, tax 4, wages 3, dock fee 7 -> net 26; and an old sale (no net): profit 5
    v_ev := public.emit_event(v_a, 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Salt', 'qty', 10, 'avg_price', 9, 'total', 90,
                                                               'cost', 50, 'profit', 40, 'tax', 4, 'wages', 3, 'dock_fee', 7, 'trip_net', 26));
    perform public.credit(v_a, 'SELL', 90, v_ev);
    v_ev := public.emit_event(v_a, 'SOLD', jsonb_build_object('port', 'LIS', 'fleet', v_name, 'good', 'Wool', 'qty', 2, 'avg_price', 10, 'total', 20,
                                                               'cost', 15, 'profit', 5, 'tax', 1, 'wages', 1));
    perform public.credit(v_a, 'SELL', 20, v_ev);
    perform public.credit(v_a, 'TAX', -1, null);
    v_w := world.week_prices();
    if v_w -> 'earned' is distinct from jsonb_build_object(v_fa::text, 31) or v_w -> 'last' <> '{}'::jsonb then
      raise exception '0583 self-assert FAIL: Earned is not the sum of her sales'' profit (26 + 5): %', v_w;
    end if;
    if not (v_w ? 'on' and v_w ? 'now' and v_w ? 'week' and v_w ? 'next')
       or (v_w ->> 'next')::timestamptz <> (v_w ->> 'week')::timestamptz + interval '7 days' then
      raise exception '0583 self-assert FAIL: the week''s own keys moved: %', v_w;
    end if;
    raise exception using errcode = 'ZX583', message = 'PROBE_ROLLBACK_0583';
  exception when sqlstate 'ZX583' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = 'Casa da Semana 0583') then
    raise exception '0583 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;
  raise notice '0583 self-assert ok: THE WEEK''S EARNED IS PROFIT (a cargo bought moves nothing; two sales read 26 + 5). %', clock_timestamp() - v_t0;
end
$m$;
