-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (five faults of the play-test of 2026-12-28 mended; no price, no speed and no rule of trade moves)
-- 0609 - AN HONEST IDLE  (Make ready buys the days she needs; her Send ends her Repeat; goods are stored at once; While away
--        has one window; History adds up to the purse. Two functions new, six bodies by hunks, one knob; no table, no job, no beat step)
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE PLAY-TEST, 2026-12-28 (a tester from zero, two hours; her step log is in the PR): each fault below was read in the live bodies
--   before it was touched.
-- 1 MAKE READY FILLED THE HOLD WITH STORES. cmd.make_ready (0566) asks cmd.do_provision for FULL: public.stores_topup to the full
--   mark, store_ratio (0.45) of her hold. Production keeps stores IN the hold (ship_stores_separate false, 0508), so one press put
--   81 of 180 tons and about 300 days of water and food aboard a ship whose trips take under a day, and her next cargo was 119
--   units where she planned 150. NOW: the supplies fix asks DAYS, not FULL: the knob make_ready_days (7: a week of stores, about
--   2 tons on a starting ship; it covers a leg of five sailing days, and the SAIL of a longer leg tops her up for that leg itself,
--   as it always has: cmd.do_sail, public.supply_need). It is due only while her casks are under those days
--   (public.keep_level_met, the one judge), so stores she has are never sold or thrown away (public.stores_topup only adds). A
--   fleet whose standing job is working has no supplies line: her job buys its own way's stores first (PROVISION DAYS, 0508), and
--   a second purchase would take room her planned cargo needs. The line answers `days` (the days asked) and `hold_t` (the tons it
--   takes of her hold; 0 where stores have their own space), so the bill says both before the press.
--   THE OTHER CALLERS OF FULL (read, and left): the order PROVISION <fleet> FULL typed or pressed in the Inn's Supplies fold (her
--   own choice, with its dry run beside it); public.npc_provision_for and the crown's ships ask DAYS; cmd.do_sail and a job ask DAYS.
-- 2 A FLEET LAY IDLE UNDER "REPEAT". Two causes, both real. (a) A plain route sent over a Repeat (cmd.replace_lines, 0582) cleared
--   her orders and left her standing job: at the end of the plain trip the job was still hers, waiting. NOW: a new route sent in
--   place of what she was doing ends her standing job too (the job's row deleted, as cmd.clear_fleet_job deletes it), in the same
--   act; a route refused leaves it. (b) A Repeat that cannot start (prices low, nothing to buy, the purse) waits ten minutes
--   before it is asked again (public.job_wait_s, 0515: the wait is the database's budget, and stays). That is the screens' to
--   say: world.workers already serves `wait` (0498). No server change for (b).
-- 3 STORE GOODS DID NOTHING ON A REPEAT FLEET. The Cargo tab stored through cmd.issue: with her job's orders waiting (her minute
--   in port), the STORE was queued BEHIND them and answered ok; it ran at the far harbour, or never. NOW: cmd.move_stored, a
--   client door: STORE or TAKE for a fleet of hers, run AT ONCE by the verbs' own bodies (cmd.do_store, cmd.do_take: every rule
--   and refusal is theirs), whatever waits in her queue. No order row is written (as cmd.make_ready and cmd.trade_each).
-- 4 WHILE AWAY TOLD TWO WINDOWS. Money was the device's (since she left), Done was world.away_report's (since she last pressed
--   OK on HQ). NOW: world.away_done(since, until), a client read: for a window she names, each of her fleets with coin moved in
--   it: its sales landed (`runs`) and the coin its ledger rows came to (`earned`: the rule of public.away_report_for, over the
--   window). The window is kept inside the last 7 days. One read of the (player_id, created_at) index, asked once a card.
-- 6 HISTORY DID NOT ADD UP TO THE PURSE. History lists EVENTS, each with the ledger rows that name it. Two kinds of row named no
--   event: (a) the starter chain's rewards (world.first_voyages, 0476: VOYAGE_REWARD with no event): NOW each paid step writes one
--   event, STARTER_REWARD {step, code, ducats, reputation}, and its row names it; from now on only. (b) a sale's TAX and WAGES
--   (cmd.do_sell, public.storage_sale_for: the tester's "475 coin of costs"): NOW they name the sale's own SOLD event, so the
--   sale's line moves what the purse moved (the total less its tax and wages). No coin, kind or row is added or changed.
--   (5, the week's rows on HQ, is the screens' alone.)
-- NOT TOUCHED: any price, speed, wage, tax rate, the job tick and its waits, cmd.do_provision, cmd.issue, world.away_report,
--   world.ledger; what a player holds (no row of hers is changed or deleted by this file: a job is deleted only by her own Send).
-- LOAD: none on the beat, no job. cmd.make_ready: one knob read and one small read a fleet more. cmd.do_sell: nothing more read.
--   world.away_done: one index range read, once a While away card. cmd.move_stored: what its order cost, less the queue.
-- ROWS: one event a paid starter step (five a company, ever).   -- budget: none (no table, no cron job, no index, no autovacuum
--   or fillfactor change; one knob).   -- retention: none.
-- LOCKS: CREATE FUNCTION x2, CREATE OR REPLACE x6 by hunks, one row into world_config (lock_timeout 5 s). TIME: a second or two.
-- ROLLBACK (forward): scripts/ops/harness/honest-idle/rollback-0609.md (the hunks reversed from this file's own pre-images, the
--   two functions and the knob dropped). QUICK, for 1 alone: make_ready_days to 0 (no supplies line at all).
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED (the Cargo tab calls cmd.move_stored, the away card world.away_done).
-- SELF-ASSERT: every hunk once and reversing; no other function moved; the hunked bodies' grants, volatility, definer, search path
--   and owner kept; no other knob moved; the two new functions authenticated alone and among the client's entry points. THE PROBE
--   (its own company, rolled back; every figure it leans on is set inside it): stores in the hold, her casks at one day: the dry
--   run bills one supplies line for the knob's days and under a tenth of her hold, and moves nothing; pressed, she holds those
--   days and the bill's coin is gone; pressed again nothing is due; a ship with more stores than the knob is billed nothing and
--   keeps them; a fleet with a working job has no supplies line; goods are stored at once and taken back at once, a verb that
--   is not STORE or TAKE is refused; world.away_done names her fleet with the coin of the window and nothing for an empty
--   window; a paid starter step is one STARTER_REWARD event that its ledger row names; a sale's TAX and WAGES rows name its SOLD
--   event; a refused new route leaves her job, a sent one ends it.
-- VERSION: 0609 (0608 stands below it and is not read here; if 0608 moved a line a hunk names, this file refuses and says which).
-- ═════════════════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

do $g$
begin
  if to_regprocedure('cmd.move_stored(uuid,text,integer)') is not null or to_regprocedure('world.away_done(timestamptz,timestamptz)') is not null
     or exists (select 1 from public.world_config c where c.key = 'make_ready_days') then
    raise exception '0609 refuses: it has been applied once';
  end if;
  if to_regprocedure('cmd.make_ready(uuid,text[],boolean)') is null or to_regprocedure('cmd.replace_lines(uuid,jsonb,integer,jsonb)') is null
     or to_regprocedure('world.first_voyages()') is null or to_regprocedure('cmd.do_sell(uuid,jsonb)') is null
     or to_regprocedure('public.storage_sale_for(uuid,uuid,uuid,numeric)') is null or to_regprocedure('public.client_rpc_entry_points()') is null
     or to_regprocedure('cmd.do_store(uuid,jsonb)') is null or to_regprocedure('cmd.do_take(uuid,jsonb)') is null
     or to_regprocedure('cmd.parse(uuid,uuid,text)') is null or to_regprocedure('public.keep_level_met(uuid,numeric)') is null
     or to_regprocedure('public.ship_stores_separate()') is null or to_regprocedure('public.wreck_order_refusal(uuid,text)') is null
     or to_regprocedure('cmd.refusal_caught(text,text)') is null or to_regprocedure('cmd.fixes(text,uuid)') is null
     or to_regprocedure('cmd.queue(uuid)') is null or to_regprocedure('voyage.settle(uuid,timestamptz)') is null
     or to_regprocedure('public.capital_pays(uuid,uuid,uuid,text,bigint,uuid,boolean,jsonb)') is null then
    raise exception '0609 refuses: a body it hunks or calls is not in this world';
  end if;
end
$g$;

-- ── THE KNOB ──
insert into public.world_config (key, value, description) values
  ('make_ready_days', '7'::jsonb,
   '0609: the days of stores Make ready (cmd.make_ready) tops a fleet in port up to, and under which its supplies line is due. 7: a week, about 2 tons on a starting ship; a longer leg is topped up by its own SAIL. 0: Make ready buys no stores.');

-- ── THE TWO NEW DOORS ──
create function cmd.move_stored(p_fleet uuid, p_text text, p_expected_version integer default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $body$
-- 0609: GOODS BETWEEN HER FLEET AND THE CITY'S STORAGE, AT ONCE (the Cargo tab's Put in storage and Take). p_text is the order as
-- cmd.issue takes it ("STORE wool 49", "TAKE wool ALL"): cmd.parse reads it and cmd.do_store / cmd.do_take run it NOW, whatever
-- waits in her queue (through cmd.issue it was queued behind a standing job's orders and ran at the far harbour, or never). Every
-- rule and refusal is the verbs' own; no order row is written (as cmd.make_ready and cmd.trade_each). Answers the envelope of
-- cmd.issue: {ok, result, verb, queue, version}; refused: {ok false, error_code, error_message, figures, fixes, queue}, nothing moved.
-- Refused whole: a fleet not hers (E_NO_SUCH_FLEET), a version she no longer holds (E_STALE), any verb but STORE and TAKE (E_PARSE).
declare
  v_player uuid := public.current_player_id();
  f        public.fleets%rowtype;
  v_parsed jsonb;
  v_res    jsonb;
  v_ref    jsonb;
  v_det    text;
begin
  select * into f from public.fleets where id = p_fleet;
  if f.id is null or v_player is null or f.player_id <> v_player then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_SUCH_FLEET', 'error_message', 'That fleet is not yours.', 'fixes', '[]'::jsonb);
  end if;
  if p_expected_version is not null and p_expected_version <> f.version then
    return jsonb_build_object('ok', false, 'error_code', 'E_STALE',
      'error_message', format('This fleet has moved on since you looked (you have version %s, it is at %s).', p_expected_version, f.version),
      'fixes', cmd.fixes('E_STALE', p_fleet), 'queue', cmd.queue(p_fleet));
  end if;
  -- Bring her up to date BEFORE judging the move (as cmd.issue does).
  perform voyage.settle(p_fleet);
  begin
    v_parsed := cmd.parse(v_player, p_fleet, p_text);
    if v_parsed->>'verb' not in ('STORE', 'TAKE') or (v_parsed->>'fleet_id')::uuid is distinct from p_fleet then
      raise exception 'E_PARSE: only STORE and TAKE move goods at once, for the fleet named' using errcode = 'P0001';
    end if;
    v_ref := public.wreck_order_refusal(p_fleet, v_parsed->>'verb');   -- 0497: as cmd.issue refuses a wreck's order
    if v_ref is null then
      v_res := case v_parsed->>'verb' when 'STORE' then cmd.do_store(p_fleet, v_parsed->'args') else cmd.do_take(p_fleet, v_parsed->'args') end;
    end if;
  exception when others then
    get stacked diagnostics v_det = pg_exception_detail;
    v_ref := cmd.refusal_caught(sqlerrm, v_det);
  end;
  if v_ref is not null then
    return jsonb_build_object('ok', false, 'error_code', v_ref->>'code', 'error_message', v_ref->>'sentence', 'figures', v_ref->'figures',
                              'fixes', cmd.fixes(v_ref->>'code', p_fleet), 'queue', cmd.queue(p_fleet));
  end if;
  -- her fleet moved on: a screen holding the old version is told so (E_STALE), as after any order of hers
  update public.fleets set version = version + 1 where id = p_fleet;
  return jsonb_build_object('ok', true, 'verb', v_parsed->>'verb', 'result', v_res, 'queue', cmd.queue(p_fleet),
                            'version', (select fl.version from public.fleets fl where fl.id = p_fleet));
end
$body$;
revoke all on function cmd.move_stored(uuid, text, integer) from public, anon;
grant execute on function cmd.move_stored(uuid, text, integer) to authenticated;

create function world.away_done(p_since timestamptz, p_until timestamptz default null)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $body$
  -- 0609: WHAT HER FLEETS DID IN A WINDOW SHE NAMES (the While away card: the time this device was away, the same window as its
  -- Money line). {since, until, coin, fleets: [{fleet, fleet_name, runs, earned}]}: each fleet of hers with coin moved in
  -- (since, until]: `runs` the sales she landed (the distinct instants of her SELL rows), `earned` the coin her ledger rows came to
  -- (FOUNDING and probes left out: the rule of public.away_report_for); `coin` the same sum over every row of hers, a fleet's or
  -- not. Her fleets by their founding. The window is kept inside the last 7 days and never runs past now. Signed out: no fleets.
  -- One range of the (player_id, created_at) index. Reads; writes nothing.
  select jsonb_build_object(
           'since', w.a, 'until', w.b,
           'coin', coalesce((select sum(l.ducats_delta) from public.ledger l
                              where l.player_id = w.me and l.created_at > w.a and l.created_at <= w.b
                                and l.kind <> 'FOUNDING' and left(l.kind, 6) <> 'PROBE_'), 0)::bigint,
           'fleets', coalesce((select jsonb_agg(jsonb_build_object('fleet', x.fleet_id, 'fleet_name', x.name, 'runs', x.runs, 'earned', x.earned)
                                                order by x.created_at, x.fleet_id)
                                 from (select l.fleet_id, f.name, f.created_at,
                                              count(distinct l.created_at) filter (where l.kind = 'SELL') as runs,
                                              sum(l.ducats_delta)::bigint as earned
                                         from public.ledger l join public.fleets f on f.id = l.fleet_id
                                        where l.player_id = w.me and l.created_at > w.a and l.created_at <= w.b and l.fleet_id is not null
                                          and l.kind <> 'FOUNDING' and left(l.kind, 6) <> 'PROBE_'
                                        group by l.fleet_id, f.name, f.created_at) x), '[]'::jsonb))
    from (select public.current_player_id() as me,
                 greatest(coalesce(p_since, now()), now() - interval '7 days') as a,
                 least(coalesce(p_until, now()), now()) as b) w
$body$;
revoke all on function world.away_done(timestamptz, timestamptz) from public, anon;
grant execute on function world.away_done(timestamptz, timestamptz) to authenticated;

do $m$
declare
  c_hunked constant text[] := array['cmd.make_ready(uuid,text[],boolean)', 'cmd.replace_lines(uuid,jsonb,integer,jsonb)', 'world.first_voyages()',
                                    'cmd.do_sell(uuid,jsonb)', 'public.storage_sale_for(uuid,uuid,uuid,numeric)', 'public.client_rpc_entry_points()'];
  c_new    constant text[] := array['cmd.move_stored(uuid,text,integer)', 'world.away_done(timestamptz,timestamptz)'];
  c_uid    constant uuid := '00000000-0609-4000-8000-0000000000a1';
  c_name   constant text := 'Casa Honesta 0609';
  v_t0     timestamptz := clock_timestamp();
  x        record;
  v_def    text;
  v_pre    text;
  v_old    text;
  v_new    text;
  v_n      int;
  v_lived  boolean := false;
  v_note   text := '';
  v_p      uuid;
  v_f      uuid;
  v_here   uuid;
  v_ship   uuid;
  v_hold   numeric;
  v_rate   numeric;
  v_days   numeric;
  v_d      jsonb;
  v_r      jsonb;
  v_s0     text;
  v_s1     text;
  v_purse  bigint;
  v_good   record;
  v_ev     uuid;
  v_to     record;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 1. THE PRE-IMAGES ──
  -- (the two new functions and the knob stand already: the fingerprints below are taken with them in, and held to the end)
  create temp table pre_0609 (fn text primary key, def text, meta text) on commit drop;
  insert into pre_0609
  select f, replace(pg_get_functiondef(f::regprocedure), E'\r', ''),
         (select md5(coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text)
            from pg_proc q where q.oid = f::regprocedure)
    from unnest(c_hunked) f;
  create temp table rest_0609 on commit drop as
    select (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
              from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
               and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) as fns,
           (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) as cfg;

  -- ── 2. THE HUNKS ──
  create temp table hunks_0609 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0609 values
  -- cmd.make_ready: the days she needs, not a full hold of stores
  ('cmd.make_ready(uuid,text[],boolean)', 1,
$h$  v_name   text;
begin$h$,
$h$  v_name   text;
  v_days   numeric;   -- 0609: the days of stores the supplies fix tops her up to (world_config make_ready_days)
begin$h$),
  ('cmd.make_ready(uuid,text[],boolean)', 2,
$h$          v_verb := 'PROVISION';
          v_args := jsonb_build_object('mode', 'FULL');$h$,
$h$          v_verb := 'PROVISION';
          -- 0609: THE DAYS SHE NEEDS, NOT A FULL HOLD OF STORES. FULL is store_ratio (0.45) of her hold, and production keeps stores
          -- IN the hold (0508): one press put 300 days of stores where her cargo goes. Now DAYS make_ready_days (a week; the SAIL
          -- of a longer leg tops her up for that leg itself, cmd.do_sail). Due only while her casks are under those days
          -- (public.keep_level_met, the one judge): stores she has are never sold or thrown away. A fleet whose standing job is
          -- working has no supplies line: her job buys its own way's stores first (0508), and a second purchase would take room
          -- her planned cargo needs.
          v_days := greatest(coalesce(public.wc_num('make_ready_days'), 7), 0);
          v_args := jsonb_build_object('mode', 'DAYS', 'days', v_days);
          continue when v_days <= 0 or public.keep_level_met(r.id, v_days)
                        or exists (select 1 from public.fleet_jobs j where j.fleet_id = r.id and j.paused_reason is null);$h$),
  ('cmd.make_ready(uuid,text[],boolean)', 3,
$h$          v_lines := v_lines || jsonb_build_array(v_res || jsonb_build_object('fleet_id', r.id, 'fleet', r.name, 'fix', v_fix, 'ok', true));$h$,
$h$          v_lines := v_lines || jsonb_build_array(v_res || jsonb_build_object('fleet_id', r.id, 'fleet', r.name, 'fix', v_fix, 'ok', true)
                       -- 0609: a supplies line says the days asked and the tons it takes of her hold (0 where stores have their own space)
                       || case when v_fix = 'supplies'
                               then jsonb_build_object('days', v_days, 'hold_t', case when public.ship_stores_separate() then 0
                                      else coalesce((v_res->>'water_t')::numeric, 0) + coalesce((v_res->>'food_t')::numeric, 0) end)
                               else '{}'::jsonb end);$h$),
  -- cmd.replace_lines: her Send ends her standing job
  ('cmd.replace_lines(uuid,jsonb,integer,jsonb)', 1,
$h$  return v_res || jsonb_build_object('ok', true, 'queue', cmd.queue(p_fleet),$h$,
$h$  -- 0609: HER NEW ROUTE ENDS HER STANDING JOB TOO. The act replaced her orders and left her job (a Repeat): at the end of the new
  -- trip the job was still hers, waiting, and she lay idle under "Repeat". A route sent in place of what she was doing is in place
  -- of that as well: the job's row goes, as cmd.clear_fleet_job takes it. A refused route never comes here: her job stands.
  if v_lines then
    delete from public.fleet_jobs j where j.fleet_id = p_fleet and j.player_id = v_player;
  end if;
  return v_res || jsonb_build_object('ok', true, 'queue', cmd.queue(p_fleet),$h$),
  -- world.first_voyages: a paid step is an event, so History has its line
  ('world.first_voyages()', 1,
$h$            v_res := public.capital_pays(v_cap, v_pl.nation_id, v_me, 'VOYAGE_REWARD', v_duc, null, false, null);$h$,
$h$            -- 0609: A PAID STEP IS AN EVENT (STARTER_REWARD), named by its ledger row, so History lists it and adds up to the purse
            v_res := public.capital_pays(v_cap, v_pl.nation_id, v_me, 'VOYAGE_REWARD', v_duc, null, false,
                       jsonb_build_object('kind', 'STARTER_REWARD', 'payload',
                         jsonb_build_object('step', v_done + 1, 'code', v_code, 'ducats', v_duc, 'reputation', v_rep)));$h$),
  ('world.first_voyages()', 2,
$h$            perform public.city_pays(v_cap, v_me, 'VOYAGE_REWARD', v_duc, null);$h$,
$h$            perform public.city_pays(v_cap, v_me, 'VOYAGE_REWARD', v_duc,
                      public.emit_event(v_me, 'STARTER_REWARD',   -- 0609: the same event where the purses are dark
                        jsonb_build_object('step', v_done + 1, 'code', v_code, 'ducats', v_duc, 'reputation', v_rep)));$h$),
  -- cmd.do_sell: the sale's tax and wages name the sale's event
  ('cmd.do_sell(uuid,jsonb)', 1,
$h$  v_tax     bigint := 0;   -- 0122: the profit tax this sale pays$h$,
$h$  v_tax     bigint := 0;   -- 0122: the profit tax this sale pays
  v_sold    uuid;          -- 0609: this sale's SOLD event: its tax and its wages are rows of it$h$),
  ('cmd.do_sell(uuid,jsonb)', 2,
$h$  perform public.city_pays(f.port_id, f.player_id, 'SELL', q.total,
    public.emit_event(f.player_id, 'SOLD', jsonb_build_object($h$,
$h$  -- 0609: THE SALE'S EVENT IS KEPT (v_sold): its tax and its wages below are ledger rows of THIS event, so History's line of the
  -- sale moves what her purse moved and History adds up to the purse. The coin, the rows and their kinds are as they were.
  v_sold := (
    public.emit_event(f.player_id, 'SOLD', jsonb_build_object($h$),
  ('cmd.do_sell(uuid,jsonb)', 3,
$h$      || coalesce(nullif(current_setting('byeharu.job_said', true), '')::jsonb, '{}'::jsonb)));$h$,
$h$      || coalesce(nullif(current_setting('byeharu.job_said', true), '')::jsonb, '{}'::jsonb)));
  perform public.city_pays(f.port_id, f.player_id, 'SELL', q.total, v_sold);$h$),
  ('cmd.do_sell(uuid,jsonb)', 4,
$h$    perform public.pay_city(f.player_id, f.port_id, 'TAX', v_tax, null);$h$,
$h$    perform public.pay_city(f.player_id, f.port_id, 'TAX', v_tax, v_sold);$h$),
  ('cmd.do_sell(uuid,jsonb)', 5,
$h$  v_wages := public.pay_wages(p_fleet, f.port_id, v_profit - v_tax, null);$h$,
$h$  v_wages := public.pay_wages(p_fleet, f.port_id, v_profit - v_tax, v_sold);$h$),
  -- public.storage_sale_for: the same for a sale out of Storage
  ('public.storage_sale_for(uuid,uuid,uuid,numeric)', 1,
$h$  v_tax    bigint := 0;
  v_debt   bigint := 0;$h$,
$h$  v_tax    bigint := 0;
  v_sold   uuid;   -- 0609: this sale's SOLD event: its tax is a row of it
  v_debt   bigint := 0;$h$),
  ('public.storage_sale_for(uuid,uuid,uuid,numeric)', 2,
$h$  perform public.city_pays(p_port, p_player, 'SELL', q.total,
    public.emit_event(p_player, 'SOLD', jsonb_build_object($h$,
$h$  v_sold := (   -- 0609: the sale's event, kept (as cmd.do_sell keeps it)
    public.emit_event(p_player, 'SOLD', jsonb_build_object($h$),
  ('public.storage_sale_for(uuid,uuid,uuid,numeric)', 3,
$h$      || public.nation_race_sale(p_player, p_port, q.total)));$h$,
$h$      || public.nation_race_sale(p_player, p_port, q.total)));
  perform public.city_pays(p_port, p_player, 'SELL', q.total, v_sold);$h$),
  ('public.storage_sale_for(uuid,uuid,uuid,numeric)', 4,
$h$    perform public.pay_city(p_player, p_port, 'TAX', v_tax, null);$h$,
$h$    perform public.pay_city(p_player, p_port, 'TAX', v_tax, v_sold);$h$),
  -- public.client_rpc_entry_points: the two rows
  ('public.client_rpc_entry_points()', 1,
$h$      ('world',       'course_risk',           'text[]'),$h$,
$h$      ('world',       'course_risk',           'text[]'),
      -- 0609: goods stored and taken at once (the Cargo tab), and what her fleets did in a window she names (the While away card)
      ('cmd',         'move_stored',           'uuid, text, int'),
      ('world',       'away_done',             'timestamptz, timestamptz'),$h$);

  for x in select h.fn from hunks_0609 h group by h.fn order by h.fn loop
    v_pre := (select p.def from pre_0609 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0609 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0609 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0609 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0609 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0609 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 3. NOTHING ELSE MOVED ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) is distinct from (select r.fns from rest_0609 r) then
    raise exception '0609 self-assert FAIL: a function this file does not name moved';
  end if;
  if exists (select 1 from pre_0609 p
              where p.meta is distinct from (select md5(coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text)
                                               from pg_proc q where q.oid = p.fn::regprocedure)) then
    raise exception '0609 self-assert FAIL: the grants, volatility, definer, search path or owner of a hunked body moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c)
       is distinct from (select r.cfg from rest_0609 r)
     or (select c.value from public.world_config c where c.key = 'make_ready_days') is distinct from '7'::jsonb then
    raise exception '0609 self-assert FAIL: a knob moved, or make_ready_days is not 7';
  end if;
  if exists (select 1 from unnest(c_new) u(q) where has_function_privilege('anon', u.q, 'execute') or not has_function_privilege('authenticated', u.q, 'execute'))
     or (select p.provolatile from pg_proc p where p.oid = c_new[2]::regprocedure) <> 's'
     or (select count(*) from public.client_rpc_entry_points() e where e.fn = any (array(select u.q::regprocedure from unnest(c_new) u(q)))) <> 2 then
    raise exception '0609 self-assert FAIL: a new function is not authenticated alone, the read is not STABLE, or the two are not among the client''s entry points';
  end if;

  -- ── 4. THE PROBE (her own company where a new house founds; rolled back). Every figure it leans on is set here ──
  begin
    update public.world_config set value = 'false'::jsonb
     where key in ('ship_stores_separate', 'sea_choices_enabled', 'sea_conditions_bite', 'happenings_bite', 'map_squares_on', 'first_cargo_enabled');
    update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled', 'first_voyages_enabled');
    update public.world_config set value = '[{"code":"hull","need":1,"ducats":1000,"reputation":0}]'::jsonb where key = 'first_voyages_steps';
    -- the purses a founding, a reward and a sale draw on (production's can be thin)
    insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' and p.code = 'LIS' on conflict (port_id) do nothing;
    insert into public.port_treasury (port_id)
    select cp.id from public.nations n join public.ports cp on cp.code = n.capital_port_code and cp.kind = 'HARBOUR' where n.code = 'PRT'
    on conflict (port_id) do nothing;
    update public.port_treasury t set ducats = greatest(t.ducats, 10000000)
     where t.port_id in (select p.id from public.ports p where p.code = 'LIS'
                         union select cp.id from public.nations n join public.ports cp on cp.code = n.capital_port_code where n.code = 'PRT');
    v_p := public.new_house(c_uid, c_name, 'PRT');
    select f.id into v_f from public.fleets f where f.player_id = v_p;
    select p.id into v_here from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    update public.fleets set status = 'DOCKED', port_id = v_here, lat = null, lon = null, ready_at = null where id = v_f;
    update public.players set ducats = 500000 where id = v_p;
    perform cmd.assume_identity(c_uid);
    select s.id into v_ship from public.ships s where s.fleet_id = v_f order by s.is_flagship desc, s.id limit 1;
    -- her hold empty, her hull whole, her hands as she needs them, no grace of the old stores space; her casks at ONE day
    update public.ships s set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb, hold_grace_until = null,
                              water_t = round(s.crew * public.wc_num('water_per_crew_day'), 3), food_t = round(s.crew * public.wc_num('food_per_crew_day'), 3)
     where s.fleet_id = v_f;
    select sum(public.ship_hold_capacity(s.id)), sum(s.crew * (public.wc_num('water_per_crew_day') + public.wc_num('food_per_crew_day')))
      into v_hold, v_rate from public.ships s where s.fleet_id = v_f;
    v_days := public.wc_num('make_ready_days');
    if v_f is null or v_ship is null or coalesce(v_rate, 0) <= 0 or public.ship_stores_separate() or public.keep_level_met(v_f, v_days) then
      raise exception '0609 self-assert FAIL: the probe has no fleet at Lisbon with a crew and casks under % days (fleet %, a day eats % tons)', v_days, v_f, v_rate;
    end if;

    -- (a) THE DRY RUN: one supplies line for the knob's days, under a tenth of her hold, and nothing moved
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p),
                     (select string_agg(concat_ws(':', s.crew, s.water_t, s.food_t), ',' order by s.id) from public.ships s where s.fleet_id = v_f),
                     (select f.version from public.fleets f where f.id = v_f),
                     (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p))
      into v_s0;
    v_d := cmd.make_ready(v_f, array['supplies'], true);
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p),
                     (select string_agg(concat_ws(':', s.crew, s.water_t, s.food_t), ',' order by s.id) from public.ships s where s.fleet_id = v_f),
                     (select f.version from public.fleets f where f.id = v_f),
                     (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p))
      into v_s1;
    if (v_d->>'ok')::boolean is not true or jsonb_array_length(v_d->'lines') <> 1 or v_d #>> '{lines,0,fix}' <> 'supplies'
       or (v_d #>> '{lines,0,ok}')::boolean is not true or (v_d #>> '{lines,0,days}')::numeric <> v_days
       or (v_d #>> '{lines,0,hold_t}')::numeric <= 0 or (v_d #>> '{lines,0,hold_t}')::numeric > v_rate * v_days
       or (v_d #>> '{lines,0,hold_t}')::numeric >= v_hold * 0.1
       or (v_d #>> '{lines,0,endurance_days}')::numeric < v_days - 0.1
       or v_s1 is distinct from v_s0 or v_s0 is null then
      raise exception '0609 self-assert FAIL: the dry run did not bill % days of stores under a tenth of her hold (% tons), or moved something: % (before % / after %)',
        v_days, v_hold, left(v_d::text, 600), v_s0, v_s1;
    end if;
    -- (b) PRESSED: those days aboard, the bill's coin gone; pressed again nothing is due
    v_r := cmd.make_ready(v_f, array['supplies'], false);
    if (v_r->>'ok')::boolean is not true or (v_r->>'total')::bigint <> (v_d->>'total')::bigint
       or (select p.ducats from public.players p where p.id = v_p) <> 500000 - (v_d->>'total')::bigint
       or not public.keep_level_met(v_f, v_days)
       or (select sum(s.water_t + s.food_t) from public.ships s where s.fleet_id = v_f) > v_rate * v_days + 0.01 then
      raise exception '0609 self-assert FAIL: the press did not leave her % days of stores for the bill''s coin: %', v_days, left(v_r::text, 600);
    end if;
    v_note := format('casks at 1 day, hold %s tons: Make ready billed %s days, %s tons of hold, %s coin', v_hold, v_days, v_d #>> '{lines,0,hold_t}', v_d->>'total');
    v_r := cmd.make_ready(v_f, array['supplies'], false);
    if jsonb_array_length(v_r->'lines') <> 0 then
      raise exception '0609 self-assert FAIL: pressed again, something was still due: %', left(v_r::text, 400);
    end if;
    -- (c) STORES SHE HAS ARE KEPT: forty days aboard, no line, not a ton sold
    update public.ships s set water_t = round(s.crew * public.wc_num('water_per_crew_day') * 40, 3), food_t = round(s.crew * public.wc_num('food_per_crew_day') * 40, 3)
     where s.fleet_id = v_f;
    select string_agg(concat_ws(':', s.water_t, s.food_t), ',' order by s.id) into v_s0 from public.ships s where s.fleet_id = v_f;
    v_r := cmd.make_ready(v_f, array['supplies'], false);
    select string_agg(concat_ws(':', s.water_t, s.food_t), ',' order by s.id) into v_s1 from public.ships s where s.fleet_id = v_f;
    if jsonb_array_length(v_r->'lines') <> 0 or v_s1 is distinct from v_s0 then
      raise exception '0609 self-assert FAIL: a ship with forty days of stores was billed, or lost some: % (% / %)', left(v_r::text, 400), v_s0, v_s1;
    end if;
    -- (d) A FLEET WHOSE JOB IS WORKING HAS NO SUPPLIES LINE (her casks back at one day)
    update public.ships s set water_t = round(s.crew * public.wc_num('water_per_crew_day'), 3), food_t = round(s.crew * public.wc_num('food_per_crew_day'), 3)
     where s.fleet_id = v_f;
    insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at) values (v_f, v_p, 'best', '{}'::jsonb, now(), now());
    v_r := cmd.make_ready(v_f, array['supplies'], true);
    if jsonb_array_length(v_r->'lines') <> 0 then
      raise exception '0609 self-assert FAIL: a fleet with a working job was billed supplies: %', left(v_r::text, 400);
    end if;

    -- (e) GOODS STORED AT ONCE, AND TAKEN BACK AT ONCE; any other verb is refused
    insert into public.port_buildings (port_id, kind) select v_here, 'warehouse'
     where not exists (select 1 from public.port_buildings b where b.port_id = v_here and b.kind = 'warehouse');
    select g.id, g.code, g.name into v_good from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_here
     where g.bulk > 0 and g.bulk <= 1 order by g.code limit 1;
    update public.ships s set cargo = jsonb_build_object(v_good.code, 6), cargo_basis = jsonb_build_object(v_good.code, 1) where s.id = v_ship;
    v_r := cmd.move_stored(v_f, format('STORE %s 4', v_good.code), null);
    if (v_r->>'ok')::boolean is not true or public.fleet_cargo_qty(v_f, v_good.code) <> 2
       or (select ps.qty from public.player_storage ps where ps.player_id = v_p and ps.port_id = v_here and ps.good_id = v_good.id) <> 4 then
      raise exception '0609 self-assert FAIL: STORE did not put 4 of 6 % ashore at once: %', v_good.code, left(v_r::text, 500);
    end if;
    v_r := cmd.move_stored(v_f, format('TAKE %s 1', v_good.code), (v_r->>'version')::int);
    if (v_r->>'ok')::boolean is not true or public.fleet_cargo_qty(v_f, v_good.code) <> 3 then
      raise exception '0609 self-assert FAIL: TAKE did not bring 1 % back aboard at once: %', v_good.code, left(v_r::text, 500);
    end if;
    v_r := cmd.move_stored(v_f, format('SELL %s ALL', v_good.code), null);
    if (v_r->>'ok')::boolean is not false or v_r->>'error_code' <> 'E_PARSE' or public.fleet_cargo_qty(v_f, v_good.code) <> 3
       or (cmd.move_stored(v_f, format('STORE %s 1', v_good.code), 0)->>'error_code') is distinct from 'E_STALE' then
      raise exception '0609 self-assert FAIL: a verb that is not STORE or TAKE, or a stale version, was not refused: %', left(v_r::text, 400);
    end if;

    -- (f) THE WINDOW: her fleet with the coin of it; an empty window names nobody
    v_r := world.away_done(now() - interval '1 minute', null);
    if (v_r #>> '{fleets,0,fleet}')::uuid is distinct from v_f or jsonb_array_length(v_r->'fleets') <> 1
       or (v_r #>> '{fleets,0,earned}')::bigint <> -(v_d->>'total')::bigint
       or jsonb_array_length(world.away_done(now(), null)->'fleets') <> 0
       or jsonb_array_length(world.away_done(now() - interval '2 minutes', now() - interval '1 minute')->'fleets') <> 0 then
      raise exception '0609 self-assert FAIL: world.away_done did not name her fleet with the stores'' coin (%), or an empty window named one: %', v_d->>'total', left(v_r::text, 500);
    end if;

    -- (g) A PAID STARTER STEP IS ONE EVENT, AND ITS LEDGER ROW NAMES IT
    v_r := world.first_voyages();
    select e.id into v_ev from public.events e where e.player_id = v_p and e.kind = 'STARTER_REWARD';
    if jsonb_array_length(coalesce(v_r->'just', '[]'::jsonb)) = 1 then
      if (select count(*) from public.events e where e.player_id = v_p and e.kind = 'STARTER_REWARD') <> 1
         or (select e.payload->>'code' from public.events e where e.id = v_ev) <> 'hull'
         or (select count(*) from public.ledger l where l.player_id = v_p and l.kind = 'VOYAGE_REWARD' and l.ducats_delta = 1000 and l.ref_event_id = v_ev) <> 1 then
        raise exception '0609 self-assert FAIL: the paid step is not one STARTER_REWARD event that its ledger row names: %', left(v_r::text, 400);
      end if;
      v_note := v_note || '; a starter step paid 1,000 with its History line';
    elsif coalesce((v_r->>'waiting')::boolean, false) and v_ev is null then
      v_note := v_note || '; the starter step waits for her capital''s purse here (no event written, as it should)';
    else
      raise exception '0609 self-assert FAIL: the starter chain neither paid its step nor waits: %', left(v_r::text, 400);
    end if;

    -- (h) A SALE'S TAX AND WAGES NAME ITS SOLD EVENT (a sale the quay refuses here is said, not failed: proof 303 holds it in a set world)
    v_r := cmd.issue(v_f, format('SELL %s 2', v_good.code), null, null);
    if (v_r->>'ok')::boolean is true and v_r #>> '{order,status}' = 'done' then
      select e.id into v_ev from public.events e where e.player_id = v_p and e.kind = 'SOLD' and e.payload->>'from' is null;
      if v_ev is null or exists (select 1 from public.ledger l where l.player_id = v_p and l.kind in ('TAX', 'WAGES') and l.ref_event_id is distinct from v_ev)
         or (select count(*) from public.ledger l where l.ref_event_id = v_ev and l.kind = 'SELL') <> 1
         or (select sum(l.ducats_delta) from public.ledger l where l.ref_event_id = v_ev)
              <> (v_r #>> '{order,result,total}')::numeric - coalesce((v_r #>> '{order,result,tax}')::numeric, 0) - coalesce((v_r #>> '{order,result,wages}')::numeric, 0) then
        raise exception '0609 self-assert FAIL: the sale''s tax and wages do not name its SOLD event, or its rows are not total - tax - wages: %', left(v_r::text, 600);
      end if;
      v_note := v_note || format('; a sale of %s (tax %s, wages %s) is one History line of its net', v_r #>> '{order,result,total}', v_r #>> '{order,result,tax}', v_r #>> '{order,result,wages}');
    else
      v_note := v_note || format('; the quay took no sale here (%s)', coalesce(v_r->>'error_code', v_r #>> '{order,status}'));
    end if;

    -- (i) A REFUSED NEW ROUTE LEAVES HER JOB; A SENT ONE ENDS IT
    v_r := cmd.replace_lines(v_f, jsonb_build_array(jsonb_build_object('text', 'SAIL NO-SUCH-PLACE-0609')), null, null);
    if (v_r->>'ok')::boolean is not false or not exists (select 1 from public.fleet_jobs j where j.fleet_id = v_f) then
      raise exception '0609 self-assert FAIL: a refused route took her job away, or was not refused: %', left(v_r::text, 400);
    end if;
    select p.code, public.sea_course(v_here, r.port_id) as course into v_to
      from voyage.reach_from(v_here) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
     where r.nm between 20 and 420 and public.sea_course(v_here, r.port_id) is not null order by r.nm, p.code limit 1;
    v_r := cmd.replace_lines(v_f, jsonb_build_array(jsonb_build_object('text', format('SAIL %s', v_to.code), 'path', v_to.course)), null, null);
    if (v_r->>'ok')::boolean is true then
      if exists (select 1 from public.fleet_jobs j where j.fleet_id = v_f) then
        raise exception '0609 self-assert FAIL: a new route was sent and her standing job still stands';
      end if;
      v_note := v_note || format('; a route to %s ended her job', v_to.code);
    elsif not exists (select 1 from public.fleet_jobs j where j.fleet_id = v_f) then
      raise exception '0609 self-assert FAIL: a refused route took her job away: %', left(v_r::text, 400);
    else
      v_note := v_note || format('; the sea refused the route to %s here (%s) and her job stands', v_to.code, v_r->>'error_code');
    end if;

    raise exception using errcode = 'ZX609', message = 'PROBE_ROLLBACK_0609';
  exception when sqlstate 'ZX609' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0609 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name = c_name or p.auth_uid = c_uid) then
    raise exception '0609 self-assert FAIL: the probe left something behind';
  end if;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0609 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0609 self-assert ok: AN HONEST IDLE. 16 hunks in 6 bodies, once and reversing; two functions new (cmd.move_stored, world.away_done), one knob (make_ready_days 7); no other function, grant or knob moved. Probe (rolled back): %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
