-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none
-- 0593 - AN EVENT MAY HAVE TWO MONEY LINES  (one function re-cut, two hunks; no table, no knob, no cron job, no grant)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- WHY: the owner's coins never loaded in the top bar (2026-12-26). world.ledger answered 500 on every ask: it reads an event's money
--   with a scalar subquery on public.ledger.ref_event_id, and an arrival's VOYAGE_REPORT may carry two lines, a PORT_FEE and a
--   DIVIDEND ("more than one row returned by a subquery", 21000). While such an event is on the page asked for, the whole read fails:
--   no purse in the bar, no History. Read on production that day: 26 such events since 2026-12-01, one company with an account.
-- WHAT: 'ducats_delta' is the SUM of the event's lines, and 'balance_after' the purse after the last of them (the line no other line of
--   the event starts from; then the newest; then the id, so the answer is always the same). An event with one line, or none, reads as before.
-- NOT CHANGED: who writes the lines, the money itself, the paging, `ducats`, `ledger_sum`, the owner, grants and settings.
-- ROWS: none. budget: no table, no index, no cron job, no autovacuum or fillfactor setting; the same index (ledger_ref_event_id) is read.
-- LOCKS: one CREATE OR REPLACE FUNCTION; lock_timeout 5 s. TIME: under a second. BUDGET: statement_timeout 60 s.
-- ROLLBACK (forward): the two hunks the other way round.
-- SELF-ASSERT: each hunk stands once and reverses to the pre-image; the owner, grants, volatility and settings stand. THE PROBE (rolled
--   back): a company of its own with one event of two lines: the old body fails with 21000, the new one reads the sum and the last purse,
--   and the founding (one line) reads as before.
-- VERSION: 0593 (0592 is the head; this file leans on 0009 only).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_read constant text := 'world.ledger(timestamp with time zone,integer)';
  c_old1 constant text := $h$(select l.ducats_delta from public.ledger l where l.ref_event_id = e.id)$h$;
  c_new1 constant text := $h$(select sum(l.ducats_delta)::bigint from public.ledger l where l.ref_event_id = e.id)$h$;
  c_old2 constant text := $h$(select l.balance_after from public.ledger l where l.ref_event_id = e.id)$h$;
  c_new2 constant text := $h$(select l.balance_after from public.ledger l where l.ref_event_id = e.id
                                order by exists (select 1 from public.ledger n
                                                  where n.ref_event_id = e.id and n.id <> l.id
                                                    and n.balance_after - n.ducats_delta = l.balance_after),
                                         l.created_at desc, l.id
                                limit 1)$h$;
  c_uid  constant uuid := '00000000-0593-4000-8000-000000000001';
  v_pre   text;
  v_def   text;
  v_meta  text;
  v_p     uuid;
  v_ev    uuid;
  v_start bigint;
  v_r     jsonb;
  v_e     jsonb;
  v_failed boolean := false;
  v_lived  boolean := false;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD, AND THE READ AS FOUND ──
  if to_regprocedure(c_read) is null then
    raise exception '0593 refuses: world.ledger is not in this world';
  end if;
  v_pre := replace(pg_get_functiondef(c_read::regprocedure), E'\r', '');
  if (length(v_pre) - length(replace(v_pre, c_old1, ''))) / length(c_old1) <> 1
     or (length(v_pre) - length(replace(v_pre, c_old2, ''))) / length(c_old2) <> 1 then
    raise exception '0593 refuses: a hunk does not stand exactly once in the deployed read';
  end if;
  select concat_ws('|', p.proowner, p.proacl::text, p.provolatile, p.prosecdef, p.proconfig::text) into v_meta from pg_proc p where p.oid = c_read::regprocedure;
  v_def := replace(replace(v_pre, c_old1, c_new1), c_old2, c_new2);
  if replace(replace(v_def, c_new2, c_old2), c_new1, c_old1) <> v_pre then
    raise exception '0593 self-assert FAIL: the hunks do not reverse to the pre-image';
  end if;

  -- ── 1. THE PROBE (rolled back): the old body fails on an event of two lines, the new one reads it ──
  begin
    v_p := public.new_house(c_uid, 'Casa Prova 0593', 'PRT');
    select p.ducats into v_start from public.players p where p.id = v_p;
    v_ev := public.emit_event(v_p, 'VOYAGE_REPORT', '{}'::jsonb);
    perform public.credit(v_p, 'DIVIDEND', 1275, v_ev);
    perform public.credit(v_p, 'PORT_FEE', -28, v_ev);
    perform cmd.assume_identity(c_uid);
    begin
      v_r := world.ledger(null, 50);
    exception when cardinality_violation then
      v_failed := true;
    end;
    execute v_def;
    v_r := world.ledger(null, 50);
    select x into v_e from jsonb_array_elements(v_r -> 'events') x where x ->> 'id' = v_ev::text;
    if not v_failed or (v_e ->> 'ducats_delta')::bigint is distinct from 1247 or (v_e ->> 'balance_after')::bigint is distinct from v_start + 1247
       or (v_r ->> 'ducats')::bigint is distinct from v_start + 1247 or v_r -> 'ledger_sum' is distinct from v_r -> 'ducats' then
      raise exception '0593 self-assert FAIL: old body failed %, the event reads %, the purse % of %', v_failed, v_e, v_r -> 'ducats', v_start + 1247;
    end if;
    select x into v_e from jsonb_array_elements(v_r -> 'events') x where x ->> 'kind' = 'FOUNDED';
    if (v_e ->> 'ducats_delta')::bigint is distinct from v_start or (v_e ->> 'balance_after')::bigint is distinct from v_start then
      raise exception '0593 self-assert FAIL: the founding (one line) no longer reads %: %', v_start, v_e;
    end if;
    raise exception using errcode = 'ZX593', message = 'PROBE_ROLLBACK_0593';
  exception when sqlstate 'ZX593' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.auth_uid = c_uid) then
    raise exception '0593 self-assert FAIL: the probe did not run to its end, or left its company behind';
  end if;

  -- ── 2. THE HUNKS ──
  execute v_def;
  if replace(pg_get_functiondef(c_read::regprocedure), E'\r', '') <> v_def
     or (select concat_ws('|', p.proowner, p.proacl::text, p.provolatile, p.prosecdef, p.proconfig::text) from pg_proc p where p.oid = c_read::regprocedure) is distinct from v_meta then
    raise exception '0593 self-assert FAIL: the read is not the one meant, or its owner, grants, volatility or settings moved';
  end if;
  raise notice '0593 self-assert ok: AN EVENT MAY HAVE TWO MONEY LINES. The old read failed on it, the new one reads their sum.';
end $m$;
