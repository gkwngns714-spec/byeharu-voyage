-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (the server's half: nothing changes until a client writes the word)
-- 0605 - DELIVER IS A CHOICE ON THE ROUTE  (a queued sale may deliver a ship job: `SELL <good> ALL DELIVER`; two functions new,
--        seven hunks in four live bodies; no table, no knob, no switch, no cron job; with no client sending the word, nothing moves)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE PLAY-TEST, 2026-12-27 (docs/dev-log/2026-12-27-no-dead-ends.md, "Send for a job loses the bonus"): a job said "Pays 27,292"; she
--   bought the goods, opened Send, and the stop said "Sell all · Planned +2,841". On arrival the cargo was sold at the city's plain
--   price, no bonus was paid, and the job stood open with its whole budget until its clock ran out.
-- WHY: a stop's "Sell all" is a queued SELL. cmd.execute_order runs it through cmd.do_sell_answering (0315), which for a company goes
--   straight to cmd.do_sell (only a merchant's route sale answers a request, and a merchant is never offered a hold job, 0466). The
--   bonus is paid by cmd.run_fulfil alone (0598), which only Trade's Deliver press reached.
-- WHAT THIS DOES:
--   D1. THE WORD. cmd.parse reads `SELL <good> <quantity> DELIVER` (args: `deliver` true). Any other line parses as before.
--   D2. THE SALE THAT DELIVERS. cmd.do_sell_answering hands a company's line that carries the word to cmd.do_sell_delivering (new;
--       server only). Lying in a harbour that has an OPEN HOLD JOB FOR THAT GOOD whose clock has not run out
--       (public.hold_job_at, new: the one reading of "that good's open job at that harbour, at that hour"; the best bonus a unit
--       where a harbour ever had two), she delivers through THE delivery door, cmd.run_fulfil: the sale and the bonus, once, as
--       Trade's Deliver press pays them (0598: the bonus is in the sale's trip_net and told as `bonus` on its SOLD event).
--       MORE ON BOARD THAN THE JOB ASKS: the rest stays on board, as it does on Trade's Deliver press (cmd.run_fulfil, 0311: "cut;
--       the rest stays aboard, no plain-price sale of the excess"). The answer says `delivered` true, `bonus` and the job's id.
--   D3. THE JOB IS GONE WHEN SHE LANDS (its clock ran out, another company took it, the city has none for that good, or the delivery
--       itself is refused): SHE SELLS PLAIN, the whole line as written, through cmd.do_sell, and the sale's SOLD event says so
--       (`job_missed`: the code, E_NO_JOB or the delivery's own refusal). THE ROUTE NEVER STOPS FOR THE JOB: only the plain sale's
--       own refusal is the order's, as for any SELL.
--   D4. PLANNED COUNTS THE BONUS. world.sale_totals is asked each planned sale with what the plan knows (0600); a sale asked with
--       `deliver` true is answered, through public.plan_nets, with the job's `bonus` on the units it will take (`delivers`), and its
--       `net` has the bonus in it BY THE ONE DEFINITION, public.trip_net_of (0600), the same call cmd.do_sell makes. The job is read
--       at the hour she will arrive (`in_s`): a job whose clock will have run out answers no bonus, and the sale is counted plain.
--       Where the job asks fewer units than the sale would sell, the sale is counted for the units delivered (its total and its cost
--       in that share), as D2 sells them. world.sale_totals itself is not hunked.
-- DARK BEHIND NOTHING, AND NOTHING NEEDED: no client writes the word today (the Send tray's third choice on a stop ships later, after
--   its own builder's change). Until one does, no order carries `deliver`, no ask of world.sale_totals does, and every sale, every
--   event and every answer is to the letter what it was (asserted: a plain SELL at a harbour with an open job for its good sells
--   plain, pays no bonus and leaves the job open).
-- THE HUNKS (each once in its live body and reversing; this file supersedes no rule of 0315, 0598 or 0600):
--   cmd.parse                  H1 D1 (in the loop that reads what follows the quantity).
--   cmd.do_sell_answering      H1 D2 (before its first line: a company's delivering line goes to cmd.do_sell_delivering).
--   cmd.do_sell                H1 D3 (`job_missed` on the SOLD event, beside 0598's `bonus`; absent on every other sale).
--   public.plan_nets           H1 declare; H2 D4 the job read and the share; H3 D4 the bonus in trip_net_of; H4 D4 `bonus` on the row.
--   0603 (another builder's, a route's buys, in work) hunks cmd.parse, world.sale_totals and public.plan_nets too. Its hunks are the
--   parser's HALF line, six lines of world.sale_totals and public.plan_nets' profit line; this file's are other lines, and it applies
--   after 0603 or without it. Where 0603's `takes` (a sale the day's limit cuts) is on a sale, the delivered share is taken of it.
-- NOT CHANGED: cmd.run_fulfil, cmd.fulfil, what a delivery or a sale pays and to whom, a merchant's route sale, a company's plain
--   SELL, cmd.preview (a dry run of the line shows the plain sale), the jobs' posting, world.contracts, any knob.
-- ROWS: none new. A delivering line writes what Trade's Deliver press writes (the sale's rows, a PREMIUM row, a FULFILLED event).
--   -- budget: none (no table, no job, no index, no cron schedule, no knob; two functions new, seven hunks).
-- LOCKS: CREATE FUNCTION x2, CREATE OR REPLACE x4 by hunks. TIME: under a second.
--   BUDGET: statement_timeout 45 s, lock_timeout 5 s; fails above 30 s.
-- ROLLBACK (forward, owner only): QUICK: none is needed while no client writes the word. Full: a new migration reversing the seven
--   hunks (their OLD texts are below verbatim) and dropping the two functions; an order already queued with the word then parses
--   its args as a plain SELL (cmd.do_sell reads no `deliver`).
-- SELF-ASSERT: each hunk once and reversing; no other function moved; the hunked bodies' grants, volatility, definer, search path and
--   owner unmoved; the two new functions server only. THE PROBE (rolled back; the jobs lit, a probe company founded
--   out of a purse this file fills, a hold job of this file's own for a good Lisbon buys): the word parses and a line without it
--   parses as before; a plain SELL sells plain and leaves the job open; the delivering line pays the bonus once, puts it in the
--   sale's trip_net, leaves the rest on board and spends the job; the same line again (the job gone) sells plain and its event says
--   `job_missed`. Proof 299 plays the plan's figures, a job that runs out before she lands, a merchant's line and the money.
-- VERSION: 0605 (after 0604; 0603 is another builder's: see THE HUNKS).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['cmd.parse(uuid,uuid,text)', 'cmd.do_sell_answering(uuid,jsonb,uuid)', 'cmd.do_sell(uuid,jsonb)',
                                    'public.plan_nets(uuid,uuid,jsonb,jsonb)'];
  c_new    constant text[] := array['public.hold_job_at(uuid,uuid,timestamp with time zone)', 'cmd.do_sell_delivering(uuid,jsonb)'];
  c_uid    constant uuid := '00000000-0605-4000-8000-000000000001';
  v_t0        timestamptz := clock_timestamp();
  v_h         record;
  x           record;
  v_def       text;
  v_pre       text;
  v_n         int;
  v_fn_before text;
  v_meta      text;
  v_note      text := '';
  v_me        uuid;
  v_f         uuid;
  v_port      uuid;
  v_good      uuid;
  v_code      text;
  v_mid       numeric;
  v_job       uuid;
  v_r         jsonb;
  v_ev        jsonb;
  v_p0        bigint;
  v_p1        bigint;
begin
  perform set_config('statement_timeout', '45s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('cmd.do_sell_delivering(uuid,jsonb)') is not null or to_regprocedure('public.hold_job_at(uuid,uuid,timestamp with time zone)') is not null then
    raise exception '0605 refuses: it has been applied once';
  end if;
  if to_regprocedure('cmd.do_sell_answering(uuid,jsonb,uuid)') is null or to_regprocedure('cmd.run_fulfil(uuid,uuid)') is null
     or to_regprocedure('public.plan_nets(uuid,uuid,jsonb,jsonb)') is null
     or to_regprocedure('public.trip_net_of(numeric,numeric,numeric,numeric,numeric,numeric)') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'trade_contracts' and column_name = 'size') then
    raise exception '0605 refuses: 0315 (a queued sale answers), 0466 (hold jobs), 0598 (the bonus in the trip) or 0600 (the plan''s nets) is not in this world';
  end if;

  -- ── 1. THE PRE-IMAGE ──
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));

  -- ── 2. THE TWO NEW FUNCTIONS ──
  execute $f$
create function public.hold_job_at(p_port uuid, p_good uuid, p_at timestamptz)
returns table (id uuid, per numeric, units numeric)
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0605: THAT GOOD'S OPEN SHIP JOB AT THAT HARBOUR, AT THAT HOUR: the hold-sized request (0466) for the good, open, with budget for
  -- a unit or more, whose clock (the first second of its expires_day, as world.contracts serves it) has not run out by p_at; the best
  -- bonus a unit where there are two. Its id, its bonus a unit, the units it still wants. No row: none. The one reading: the queued
  -- sale that delivers (cmd.do_sell_delivering, at now) and the plan that counts its bonus (public.plan_nets, at her arrival) ask this.
  select c.id, c.premium_per_unit, floor(c.premium_ducats / c.premium_per_unit)
    from public.trade_contracts c
   where c.port_id = p_port and c.good_id = p_good and c.size = 'hold' and c.status = 'open'
     and c.premium_per_unit > 0 and c.premium_ducats >= c.premium_per_unit
     and public.clock_start('game_day', c.expires_day) > coalesce(p_at, now())
   order by c.premium_per_unit desc, c.id
   limit 1
$body$
  $f$;

  execute $f$
create function cmd.do_sell_delivering(p_fleet uuid, p_args jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0605: A QUEUED SALE THAT DELIVERS (`SELL <good> ALL DELIVER`; called by cmd.do_sell_answering for a company's line that carries the
-- word). Her fleet lying in a harbour with an open ship job for the good (public.hold_job_at, now): THE delivery door, cmd.run_fulfil:
-- the sale and the bonus, once, as Trade's Deliver press pays them; what she carries beyond the job stays on board (run_fulfil's own
-- cut). The answer is the delivery's sale line (the shape cmd.do_sell answers) with `delivered` true, `bonus` and `requests` [the job].
-- THE JOB IS GONE (none open for the good, its clock run out, or the delivery refused: another took it, the city cannot pay): the line
-- is sold plain, whole, by cmd.do_sell, which is told why (a setting of this transaction, cleared right after) and writes `job_missed`
-- on its SOLD event; the answer carries `job_missed` too. Only the plain sale's own refusal is raised: the route never stops for the
-- job. A merchant's line, or a fleet not in port: cmd.do_sell, as if the word were not there.
declare
  f      public.fleets%rowtype;
  v_good uuid := (p_args ->> 'good')::uuid;
  v_args jsonb := p_args - 'deliver';
  j      record;
  v_r    jsonb;
  v_miss text;
begin
  select * into f from public.fleets where id = p_fleet;
  if f.id is null or f.status <> 'DOCKED' or f.port_id is null
     or exists (select 1 from public.players p where p.id = f.player_id and p.is_npc) then
    return cmd.do_sell(p_fleet, v_args);
  end if;
  select h.id, h.per, h.units into j from public.hold_job_at(f.port_id, v_good, now()) h;
  if j.id is null then
    v_miss := 'E_NO_JOB';
  else
    begin
      v_r := cmd.run_fulfil(p_fleet, j.id);
    exception when others then
      if sqlerrm !~ '^E_[A-Z0-9_]+:' then raise; end if;
      v_miss := substring(sqlerrm from '^(E_[A-Z0-9_]+):');
      v_r := null;
    end;
  end if;
  if v_r is not null then
    return (v_r -> 'lines' -> 0)
        || jsonb_build_object('delivered', true, 'bonus', (v_r -> 'contract' ->> 'premium')::bigint, 'requests', jsonb_build_array(j.id));
  end if;
  -- the job is gone: the plain sale, which says so on its own event
  perform set_config('byeharu.job_missed', v_miss, true);
  begin
    v_r := cmd.do_sell(p_fleet, v_args);
  exception when others then
    perform set_config('byeharu.job_missed', '', true);
    raise;
  end;
  perform set_config('byeharu.job_missed', '', true);
  return v_r || jsonb_build_object('job_missed', v_miss);
end
$body$
  $f$;
  revoke all on function public.hold_job_at(uuid, uuid, timestamptz) from public, anon, authenticated;
  revoke all on function cmd.do_sell_delivering(uuid, jsonb) from public, anon, authenticated;
  comment on function public.hold_job_at(uuid, uuid, timestamptz) is
    '0605: that good''s open ship job at that harbour at that hour (id, bonus a unit, units wanted). Read by cmd.do_sell_delivering and public.plan_nets. Server only.';
  comment on function cmd.do_sell_delivering(uuid, jsonb) is
    '0605: a queued SELL that carries DELIVER: the open ship job for the good is delivered through cmd.run_fulfil (the bonus once); the job gone, the plain sale, whose event says job_missed. Called by cmd.do_sell_answering. Server only.';

  -- ── 3. THE HUNKS (each occurs exactly once in the live body, and reverses) ──
  create temp table hunks_0605 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0605 values
  ('cmd.parse(uuid,uuid,text)', 1,
$h$      if v_tok in ('AT', '<=', '>=', 'FOR', 'FROM') then i := i + 1; continue; end if;
$h$,
$h$      -- 0605: `SELL <good> <quantity> DELIVER`: the sale delivers the harbour's ship job for the good, if one is open when she lands
      if v_tok = 'DELIVER' and v_verb = 'SELL' then
        v_args := v_args || jsonb_build_object('deliver', true);
        i := i + 1;
        continue;
      end if;
      if v_tok in ('AT', '<=', '>=', 'FOR', 'FROM') then i := i + 1; continue; end if;
$h$),
  ('cmd.do_sell_answering(uuid,jsonb,uuid)', 1,
$h$  if p_lap is null or p_args->>'qty' is not null then
    return cmd.do_sell(p_fleet, p_args);
  end if;
$h$,
$h$  -- 0605: A COMPANY'S LINE THAT CARRIES `DELIVER` delivers the harbour's open ship job for the good (cmd.do_sell_delivering: through
  -- cmd.run_fulfil, the bonus once; the job gone, the plain sale). A line without the word: as before, to the letter.
  if p_args -> 'deliver' = 'true'::jsonb then
    return cmd.do_sell_delivering(p_fleet, p_args);
  end if;
  if p_lap is null or p_args->>'qty' is not null then
    return cmd.do_sell(p_fleet, p_args);
  end if;
$h$),
  ('cmd.do_sell(uuid,jsonb)', 1,
$h$      || case when v_bonus is not null then jsonb_build_object('bonus', v_bonus) else '{}'::jsonb end));$h$,
$h$      || case when v_bonus is not null then jsonb_build_object('bonus', v_bonus) else '{}'::jsonb end
      -- 0605: a sale that was to deliver a ship job and found it gone says why (cmd.do_sell_delivering names it for this one sale)
      || case when nullif(current_setting('byeharu.job_missed', true), '') is not null
              then jsonb_build_object('job_missed', current_setting('byeharu.job_missed', true)) else '{}'::jsonb end));$h$),
  ('public.plan_nets(uuid,uuid,jsonb,jsonb)', 1,
$h$  v_net    bigint;
begin$h$,
$h$  v_net    bigint;
  v_bonus  bigint;    -- 0605: the job's bonus on a sale that delivers
  v_have   numeric;   -- 0605: the units the sale's total is for
  v_del    numeric;   -- 0605: the units the job takes of them
  j        record;    -- 0605: the job (public.hold_job_at)
begin$h$),
  ('public.plan_nets(uuid,uuid,jsonb,jsonb)', 2,
$h$    v_net := null;
$h$,
$h$    v_net := null;
    -- 0605: A SALE THAT DELIVERS (asked with `deliver` true: the route's `SELL <good> ALL DELIVER`). The harbour's open ship job for
    -- the good AT THE HOUR SHE ARRIVES (`in_s`; public.hold_job_at, the reading cmd.do_sell_delivering makes when she lands) pays its
    -- bonus on the units it takes, and no more are sold (the rest stays on board): the sale is counted for that share of its total
    -- and of its cost. No job by then: no bonus, and the sale is counted plain, as it will be sold.
    v_bonus := null;
    if e.a -> 'deliver' = 'true'::jsonb and jsonb_typeof(e.s -> 'units') = 'number' then
      select h.id, h.per, h.units into j
        from public.ports p
        join public.goods g on g.code = e.s ->> 'good'
       cross join lateral public.hold_job_at(p.id, g.id,
               now() + make_interval(secs => least(greatest(case when jsonb_typeof(e.a -> 'in_s') = 'number' then (e.a ->> 'in_s')::numeric else 0 end, 0), 2592000)::double precision)) h
       where p.code = e.s ->> 'port' and p.kind = 'HARBOUR';
      v_have := case when jsonb_typeof(e.s -> 'takes') = 'number' then (e.s ->> 'takes')::numeric else (e.s ->> 'units')::numeric end;
      v_del  := least(floor(v_have), j.units);
      if j.id is not null and v_del >= 1 then
        v_bonus := ceil(j.per * v_del)::bigint;
        if v_del < v_have then
          if jsonb_typeof(e.s -> 'total') = 'number' then
            e.s := e.s || jsonb_build_object('total', round((e.s ->> 'total')::numeric * v_del / v_have));
          end if;
          if jsonb_typeof(e.a -> 'cost') = 'number' then
            e.a := e.a || jsonb_build_object('cost', (e.a ->> 'cost')::numeric * v_del / v_have);
          end if;
        end if;
        e.s := e.s || jsonb_build_object('delivers', v_del);
      end if;
    end if;
$h$),
  ('public.plan_nets(uuid,uuid,jsonb,jsonb)', 3,
$h$      v_net    := public.trip_net_of(v_profit, v_tax, v_due, v_dock, null, null);$h$,
$h$      v_net    := public.trip_net_of(v_profit, v_tax, v_due, v_dock, null, v_bonus);   -- 0605: with the job's bonus, by the one definition$h$),
  ('public.plan_nets(uuid,uuid,jsonb,jsonb)', 4,
$h$    v_out := v_out || jsonb_build_array(e.s || jsonb_build_object('net', v_net));$h$,
$h$    v_out := v_out || jsonb_build_array(e.s || jsonb_build_object('net', v_net)
                                        || case when v_bonus is not null then jsonb_build_object('bonus', v_bonus) else '{}'::jsonb end);   -- 0605$h$);

  for v_h in select h.fn from hunks_0605 h group by h.fn order by h.fn loop
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    v_pre := v_def;
    for x in select * from hunks_0605 h where h.fn = v_h.fn order by h.ord loop
      v_n := (length(v_def) - length(replace(v_def, x.old, ''))) / length(x.old);
      if v_n <> 1 then
        raise exception '0605 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', x.ord, x.fn, v_n;
      end if;
      v_def := replace(v_def, x.old, x.new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(v_h.fn::regprocedure), E'\r', '');
    for x in select * from hunks_0605 h where h.fn = v_h.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, x.new, ''))) / length(x.new) <> 1 then
        raise exception '0605 self-assert FAIL: hunk % of % is not in the new body once', x.ord, x.fn;
      end if;
      v_def := replace(v_def, x.new, x.old);
    end loop;
    if v_def <> v_pre then
      raise exception '0605 self-assert FAIL: % does not reverse to its pre-image', v_h.fn;
    end if;
  end loop;

  -- ── 4. SELF-ASSERT: the catalog ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0605 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0605 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if exists (select 1 from unnest(c_new) u(q) where has_function_privilege('authenticated', u.q, 'execute') or has_function_privilege('anon', u.q, 'execute')) then
    raise exception '0605 self-assert FAIL: a new function is reachable by a client';
  end if;

  -- ── 5. THE PROBE (rolled back): the jobs lit; a probe company founded out of a purse this file fills, lying at Lisbon
  --       with 30 of a good Lisbon buys and does not sell; this file's own hold job there for 20 of it ──
  begin
    update public.world_config set value = 'true'::jsonb where key = 'hold_requests_enabled';
    insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
    update public.port_treasury set ducats = greatest(ducats, 50000000);
    select p.id into v_port from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    v_me := public.new_house(c_uid, 'Casa Prova 0605', 'PRT');
    select f.id into v_f from public.fleets f where f.player_id = v_me;
    perform cmd.assume_identity(c_uid);
    -- a good the harbour takes and does not sell, its deepest market (the day's allowance holds 30 units)
    select g.id, g.code into v_good, v_code
      from public.port_goods pg join public.goods g on g.id = pg.good_id join public.ports p on p.id = pg.port_id
     where pg.port_id = v_port and not public.port_offers(v_port, g.id) and not public.culture_refuses(p.culture, g.culture_mask) and g.bulk > 0 and g.bulk <= 1
       and world.daily_cap_remaining(v_me, v_port, g.id) >= 30
     order by pg.stock_target desc, g.code limit 1;
    if v_port is null or v_f is null or v_good is null or (select f.port_id from public.fleets f where f.id = v_f) is distinct from v_port then
      v_note := 'the probe judged nothing: no Lisbon, or no good Lisbon buys, does not sell and takes 30 of today';
      raise exception sqlstate 'BV605';
    end if;
    select round(q.mid, 2) into v_mid from world.price(v_port, v_good) q;
    delete from public.trade_contracts t where t.port_id = v_port and t.good_id = v_good;   -- this probe's own room, rolled back
    insert into public.trade_contracts (port_id, good_id, posted_day, seq, qty, premium_pct, mid_at_post, premium_per_unit, premium_ducats, expires_day, status, escrow, size)
    values (v_port, v_good, world.game_day(), 199, 20, 0.15, v_mid, round(v_mid * 0.15, 2), ceil(round(v_mid * 0.15, 2) * 20), world.game_day() + 2, 'open', 0, 'hold')
    returning id into v_job;
    update public.ships s set cargo = jsonb_build_object(v_code, 30), cargo_basis = jsonb_build_object(v_code, round(v_mid * 0.5, 2)) where s.fleet_id = v_f;

    -- THE WORD: parsed on a SELL; a line without it parses as before
    if (cmd.parse(v_me, v_f, format('SELL %s ALL DELIVER', v_code)) #>> '{args,deliver}') is distinct from 'true'
       or cmd.parse(v_me, v_f, format('SELL %s ALL', v_code)) #> '{args}' ? 'deliver'
       or (cmd.parse(v_me, v_f, format('SELL %s ALL DELIVER', v_code)) #>> '{args,qty_mode}') is distinct from 'ALL' then
      raise exception '0605 self-assert FAIL: the word is not parsed: %', cmd.parse(v_me, v_f, format('SELL %s ALL DELIVER', v_code));
    end if;

    -- A PLAIN SELL IS AS IT WAS: 5 units sold plain, no bonus, the job as open as before
    select pl.ducats into v_p0 from public.players pl where pl.id = v_me;
    v_r := cmd.do_sell_answering(v_f, jsonb_build_object('good', v_good, 'qty', 5), null);
    if v_r ? 'bonus' or v_r ? 'delivered' or v_r ? 'job_missed'
       or exists (select 1 from public.ledger l where l.player_id = v_me and l.kind = 'PREMIUM')
       or (select t.premium_ducats from public.trade_contracts t where t.id = v_job) <> ceil(round(v_mid * 0.15, 2) * 20) then
      raise exception '0605 self-assert FAIL: a plain SELL moved the job: %', v_r;
    end if;

    -- THE LINE THAT DELIVERS: 20 of her 25 are delivered, the bonus once and in the sale's trip figure, 5 stay on board, the job is spent
    v_r := cmd.do_sell_answering(v_f, jsonb_build_object('good', v_good, 'qty_mode', 'ALL', 'deliver', true), null);
    select ev.payload into v_ev from public.ledger l join public.events ev on ev.id = l.ref_event_id and ev.kind = 'SOLD'
     where l.player_id = v_me and l.kind = 'SELL' and (ev.payload ->> 'qty')::numeric = 20;
    if (v_r ->> 'delivered')::boolean is distinct from true or (v_r ->> 'qty')::numeric <> 20
       or (v_r ->> 'bonus')::bigint is distinct from ceil(round(v_mid * 0.15, 2) * 20)::bigint
       or (select count(*) from public.ledger l where l.player_id = v_me and l.kind = 'PREMIUM' and l.ducats_delta = (v_r ->> 'bonus')::bigint) <> 1
       or (v_ev ->> 'bonus')::bigint is distinct from (v_r ->> 'bonus')::bigint
       or (v_ev ->> 'trip_net')::bigint is distinct from public.trip_net_of((v_ev ->> 'profit')::numeric, (v_ev ->> 'tax')::numeric, (v_ev ->> 'wages')::numeric,
                                                                            (v_ev ->> 'dock_fee')::numeric, (v_ev ->> 'sea')::numeric, (v_ev ->> 'bonus')::numeric)
       or public.fleet_cargo_qty(v_f, v_code) <> 5
       or (select t.status from public.trade_contracts t where t.id = v_job) <> 'spent' then
      raise exception '0605 self-assert FAIL: the delivering line: answer %, event %, % on board, the job %', v_r, v_ev,
        public.fleet_cargo_qty(v_f, v_code), (select t.status from public.trade_contracts t where t.id = v_job);
    end if;
    v_note := format('a delivering line: 20 of 25 %s delivered, bonus %s once, in the sale''s trip_net %s, 5 on board, the job spent',
                     v_code, v_r ->> 'bonus', v_ev ->> 'trip_net');

    -- THE JOB GONE: the same line sells the 5 plain, and its event says so
    v_r := cmd.do_sell_answering(v_f, jsonb_build_object('good', v_good, 'qty_mode', 'ALL', 'deliver', true), null);
    select ev.payload into v_ev from public.ledger l join public.events ev on ev.id = l.ref_event_id and ev.kind = 'SOLD'
     where l.player_id = v_me and l.kind = 'SELL' and ev.payload ? 'job_missed';
    if v_r ->> 'job_missed' is distinct from 'E_NO_JOB' or v_r ? 'bonus' or (v_r ->> 'qty')::numeric <> 5
       or v_ev ->> 'job_missed' is distinct from 'E_NO_JOB' or v_ev ? 'bonus' or public.fleet_cargo_qty(v_f, v_code) <> 0
       or (select count(*) from public.ledger l where l.player_id = v_me and l.kind = 'PREMIUM') <> 1
       or coalesce(current_setting('byeharu.job_missed', true), '') <> '' then
      raise exception '0605 self-assert FAIL: the job gone: answer %, event %', v_r, v_ev;
    end if;
    v_note := v_note || '; the job gone: the same line sold the 5 plain, its event says job_missed E_NO_JOB, no second bonus; a plain SELL beside an open job sold plain and left it open';
    raise exception sqlstate 'BV605';
  exception when sqlstate 'BV605' then null;
  end;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0605 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0605 self-assert ok: DELIVER IS A CHOICE ON THE ROUTE. % hunks once each and reversing; grants and volatility unmoved; no other function moved; two functions new, server only. %; % ms.',
    (select count(*) from hunks_0605), v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0605;
end $m$;
