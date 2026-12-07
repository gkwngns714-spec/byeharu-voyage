-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (the server half of Trade's two faces; its screens come after)
-- 0564 - A BASKET ANSWERS EACH LINE, AND A PRICE SAYS WHAT IS USUAL  (a new door, a new key on a read; no switch, no knob, no table, no cron job)
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-07 (row 406, docs/design/ux-convenience-2026-12-07/PLAN.md, Leg 1 "Trade in one visit"): Sell opens on the hold,
--   every good ticked, one bill, "Sell all"; "a line that cannot sell stays with its reason, the rest go through". Buy is a basket, one
--   Buy. "Each good shows price as % of its usual price with colour; cheap goods first under Good buys."
-- WHAT WAS THERE (read on the head world, 0555):
--   the order queue   cmd.issue_lines queues a plan whole or not at all, a line refused as it runs cancels the rest of its plan
--                     (cmd.release_failed, 0186), a plan that bought and is then refused is taken back whole (0555), and a queue holds
--                     order_queue_max lines. It is for a plan. It cannot answer each line of a basket.
--   the basket        cmd.trade_basket / cmd.preview_basket (0083) run several {side, good, qty} lines at one quay through
--                     cmd.run_manifest, the one runner (the locks in one order, sells first, cmd.do_sell / cmd.do_buy, one receipt).
--                     It is all or none: the first line refused takes every line back, and a dry run with one refused line has no
--                     figures at all. So a hold with one good the city will not take could not be sold in one press, nor its bill shown.
--   the price         world.market serves buy, sell, mid and range_lo / range_hi (how far the price can travel from where it stands).
--                     Nothing says what the good USUALLY costs here. The price record (price_history*) is kept only for goods a city
--                     sells or a company watches, so an average of it would leave a carried good with no figure.
-- WHAT:
--   cmd.trade_each(fleet, lines, expected_version, dry)   NEW, a client door. The same lines as cmd.trade_basket, through the same runner,
--                     but EACH LINE ANSWERS ON ITS OWN. It hands the basket to cmd.run_manifest; when the runner refuses a line, that line
--                     is set aside with the runner's own refusal (code, sentence, figures, fixes) and the rest is handed over again, until
--                     the runner takes what is left or nothing is left. No rule of the trade is written here: the shape of a line, one
--                     line per good, the locks, the verbs, the receipt and every figure in it are cmd.run_manifest's.
--                       answers  {ok true, dry, receipt, refused, version}
--                         receipt  cmd.run_manifest's receipt for the lines that went through (each line's `index` is its place in what
--                                  SHE sent), or null when none did;
--                         refused  [{index, side, good, name, qty, error_code, error_message, figures, fixes}] in her order.
--                       refused whole (nothing moved): E_NO_SUCH_FLEET; E_MANIFEST_EMPTY (no lines); E_MANIFEST_LONG (over 40 lines);
--                         E_STALE (expected_version is not her fleet's; a second tap trades once, as cmd.trade_basket); a refusal no
--                         line caused (E_BUSY: the quay's rows are held).
--                       dry true: the same run, rolled back (the bill before the press; the version is not asked).
--                       nothing went through: nothing stands, her fleet's version with it.
--   world.usual_mid   NEW, server only, immutable: the one price expression (world.mid_from_terms) with the market's own swing at rest:
--                     the stock at its normal level, no drift, no season, no glut. What is left is what does not pass: the good's base,
--                     the haul, the city's affinity and taste, its development, the band.
--   world.market      one hunk: each goods row gains `usual` (world.usual_mid of the row's own terms, the knobs read once a quay as
--                     range_lo / range_hi's are). `mid` against `usual` is how dear or cheap the good is here NOW. A fact about this good
--                     at this quay, as the range is (0071); it names no other city.
--   cmd.run_manifest  one hunk: a line of its receipt forwards four more keys of what the verb itself answered: `net` (the coin after
--                     tax and wages), `dock_fee` (this call's), `trip_net` (THE ONE PROFIT of the trip, 0490: profit - tax - wages -
--                     dock fee; what the arrival card and the Report print) and `debt_paid`. It forwarded tax and wages already
--                     (0315). Nothing is worked out here: they are cmd.do_sell's own figures; null on a bought line. So the Sell
--                     face's bill (cmd.trade_each, dry or pressed) and every other receipt of the runner (cmd.trade_basket,
--                     cmd.preview_basket, cmd.fulfil) say the same profit the SOLD event says. No total, no rule and no row moved.
-- NOT CHANGED: cmd.trade_basket, cmd.preview_basket, cmd.do_sell, cmd.do_buy, cmd.issue_lines (0555 stands: a BUY ... SAIL plan that
--   cannot sail is refused whole); cmd.run_manifest but for those four keys; any price, tax, knob, grant or other function; every
--   other key of world.market.
-- LOAD: cmd.trade_each is a press of hers (and its dry run, when the Sell face or the basket opens or changes). With no line refused it
--   costs what cmd.trade_basket costs: one pass of the runner. Each refused line costs one more pass (the runner reads her progress
--   once a pass, public.player_progress, and runs the verbs up to the refused line); 40 lines at most. world.market: one immutable
--   arithmetic call more a row (a quay shows a handful to a dozen rows); no read, no table.
-- THE HUNKS (3, each once in its live body, each reverses): public.client_rpc_entry_points (the door's row), world.market (`usual`),
--   cmd.run_manifest (a line of the receipt forwards the sale's own net, dock_fee, trip_net and debt_paid).
-- ROWS: none new. A basket writes what its lines write (the BOUGHT / SOLD events and ledger rows of cmd.do_buy / cmd.do_sell).
-- budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: CREATE FUNCTION x2, CREATE OR REPLACE x3 by one hunk each. TIME: a second or two (the probe). BUDGET: statement_timeout 60 s,
--   lock_timeout 5 s; fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED (the wrappers ship here; no screen calls them yet).
-- ROLLBACK (forward): scripts/ops/harness/ux-trade/rollback-0564.md (the three hunks reversed, the two functions dropped).
-- SELF-ASSERT: each of the three hunks once and reversing; no other function or knob moved; the cut bodies' grants, volatility, definer, search path and
--   owner kept; the door authenticated alone and among the client's entry points, world.usual_mid server only; THE PROBE (its own
--   company where a new house founds; rolled back): a dry basket of two buys, an unknown good and a second line for one good answers two
--   lines and two refusals and moves nothing; pressed, the two are bought to the coin of the dry run, the two refused with their own
--   codes, the version moved; the same version again is E_STALE; a Sell all with one line that cannot sell (a good not aboard) sells the rest and keeps that
--   line with its reason, and the sold line says its SOLD event's own trip_net, dock fee, tax and profit; a basket none of whose lines can go leaves everything as it was, the version too; one good line answers
--   cmd.preview_basket's own receipt; a stranger's fleet, no lines and 41 lines are refused whole; every row of the quay carries `usual`,
--   equal to the one expression at rest, and a row put at rest is priced at its `usual`.
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.client_rpc_entry_points()', 'world.market(uuid)', 'cmd.run_manifest(uuid,jsonb)'];
  c_new    constant text[] := array['cmd.trade_each(uuid,jsonb,integer,boolean)',
                                    'world.usual_mid(numeric,numeric,numeric,numeric,numeric,integer,numeric,numeric,numeric,numeric)'];
  c_door   constant text := 'cmd.trade_each(uuid,jsonb,integer,boolean)';
  c_usual  constant text := 'world.usual_mid(numeric,numeric,numeric,numeric,numeric,integer,numeric,numeric,numeric,numeric)';
  c_uid    constant uuid := '00000000-0564-4000-8000-0000000000a1';
  c_name   constant text := 'Casa Cesto 0564';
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
  v_p      uuid;
  v_f      uuid;
  v_here   uuid;
  v_g1     text;
  v_g2     text;
  v_g3     text;
  v_id1    uuid;
  v_lines  jsonb;
  v_d      jsonb;
  v_r      jsonb;
  v_b      jsonb;
  v_s0     text;
  v_s1     text;
  v_ver    int;
  v_purse  bigint;
  v_bad    int;
  v_rows   int;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('cmd.run_manifest(uuid,jsonb)') is null or to_regprocedure('cmd.manifest_refused(uuid,text,text,text,text)') is null
     or to_regprocedure('cmd.preview_basket(uuid,jsonb)') is null or to_regprocedure('cmd.trade_basket(uuid,jsonb,integer)') is null
     or to_regprocedure('world.mid_from_terms(numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric,numeric,integer,numeric,numeric,numeric,numeric)') is null
     or to_regprocedure('world.market(uuid)') is null or to_regprocedure('public.client_rpc_entry_points()') is null
     or to_regprocedure('public.premium_lift()') is null then
    raise exception '0564 refuses: the basket''s runner, the price expression or the market read is not in this world';
  end if;
  if to_regprocedure(c_door) is not null or to_regprocedure(c_usual) is not null then
    raise exception '0564 refuses: its functions are already here';
  end if;
  if exists (select 1 from public.players p where p.company_name = c_name) then
    raise exception '0564 refuses: the probe''s company name is taken';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0564 (fn text primary key, def text) on commit drop;
  insert into pre_0564 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
  select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
    into v_fn_before
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
     and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
    into v_meta from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)));
  select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key))
    into v_cfg_before from public.world_config c;

  -- ── 2. THE NEW BODIES ──
  execute $f$
create function world.usual_mid(p_base numeric, p_affinity numeric, p_demand numeric, p_haul numeric, p_stock_target numeric, p_dev integer,
                                p_elasticity numeric, p_dev_discount numeric, p_band_lo numeric, p_band_hi numeric)
returns numeric
language sql
immutable parallel safe
as $body$
  -- 0564: THE USUAL PRICE of a good at a city: the one expression (world.mid_from_terms) with the market's own swing at rest: the stock
  -- at its normal level, no drift, no season, no glut. The terms that stay are the ones that do not pass (base, affinity, taste, haul,
  -- development, the band). Server only: world.market serves it as `usual`.
  select world.mid_from_terms(p_base, p_affinity, p_demand, p_haul, 0, p_stock_target, p_stock_target, 0, 0, p_dev,
                              p_elasticity, p_dev_discount, p_band_lo, p_band_hi)
$body$
  $f$;

  execute $f$
create function cmd.trade_each(p_fleet uuid, p_lines jsonb, p_expected_version integer default null, p_dry boolean default false)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $body$
-- 0564: A BASKET WHOSE EVERY LINE ANSWERS ON ITS OWN (owner row 406, Leg 1: Sell all of the hold in one press, a Buy basket in one
-- press). The lines are cmd.trade_basket's ({side, good, qty}) and the runner is its runner, cmd.run_manifest: the shape of a line, one
-- line per good, the locks, sells before buys, cmd.do_sell / cmd.do_buy and the receipt are all its own. This door only asks it again
-- without the line it refused: that line is answered with the runner's own refusal, the rest go through.
--   {ok true, dry, receipt (the runner's, for the lines that went through; `index` = the place in what she sent; null when none did),
--    refused [{index, side, good, name, qty, error_code, error_message, figures, fixes}], version}
-- Refused whole, nothing moved: E_NO_SUCH_FLEET, E_MANIFEST_EMPTY, E_MANIFEST_LONG, E_STALE, and a refusal no line caused (E_BUSY).
-- p_dry: the same run, rolled back. Nothing went through: nothing stands, the version with it.
declare
  c_max     constant int := 40;
  v_player  uuid := public.current_player_id();
  f         public.fleets%rowtype;
  v_dry     boolean := coalesce(p_dry, false);
  v_n       int;
  v_idx     int[];               -- the places (zero-based, in what she sent) of the lines still in the basket, ascending
  v_at      int;
  v_go      jsonb;
  v_rec     jsonb;
  v_ref     jsonb;
  v_whole   jsonb;
  v_line    jsonb;
  v_refused jsonb := '[]'::jsonb;
  v_out     jsonb;
  v_det     text;
  v_hint    text;
  v_state   text;
  v_now     int;
begin
  select * into f from public.fleets where id = p_fleet;
  if f.id is null or v_player is null or f.player_id is distinct from v_player then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_SUCH_FLEET',
                              'error_message', 'That fleet is not yours.', 'fixes', '[]'::jsonb);
  end if;
  if p_lines is null or jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) < 1 then
    return jsonb_build_object('ok', false, 'error_code', 'E_MANIFEST_EMPTY',
                              'error_message', 'the manifest has no lines', 'fixes', '[]'::jsonb);
  end if;
  v_n := jsonb_array_length(p_lines);
  if v_n > c_max then
    return jsonb_build_object('ok', false, 'error_code', 'E_MANIFEST_LONG',
                              'error_message', format('a basket takes at most %s lines', c_max),
                              'figures', jsonb_build_object('have', v_n, 'need', c_max, 'unit', 'lines'), 'fixes', '[]'::jsonb);
  end if;

  -- Bring the fleet up to date BEFORE judging the basket (as cmd.trade_basket and cmd.issue do).
  perform voyage.settle(p_fleet);
  v_idx := array(select g from generate_series(0, v_n - 1) g);

  begin
    -- THE VERSION GUARD, checked and bumped under one row lock, as cmd.trade_basket's: two taps trade once. A dry run asks no version.
    if not v_dry then
      update public.fleets set version = version + 1
       where id = p_fleet and (p_expected_version is null or version = p_expected_version);
      if not found then
        select version into v_now from public.fleets where id = p_fleet;
        return jsonb_build_object('ok', false, 'error_code', 'E_STALE',
          'error_message', format('This fleet has moved on since you looked (you have version %s, it is at %s).',
                                  p_expected_version, v_now),
          'fixes', cmd.fixes('E_STALE', p_fleet), 'version', v_now);
      end if;
    end if;

    -- THE RUNNER, ASKED AGAIN WITHOUT THE LINE IT REFUSED. Each asking is its own sub-transaction: a refused asking moved nothing.
    while cardinality(v_idx) > 0 loop
      select jsonb_agg(p_lines->i order by i) into v_go from unnest(v_idx) i;
      begin
        v_rec := cmd.run_manifest(p_fleet, v_go);
        exit;
      exception when others then
        get stacked diagnostics v_state = returned_sqlstate, v_det = pg_exception_detail, v_hint = pg_exception_hint;
        v_ref := cmd.manifest_refused(p_fleet, v_state, sqlerrm, v_det, v_hint);
        v_at  := v_idx[(v_ref->>'line')::int + 1];
        if v_at is null then   -- no line caused it (the quay's rows are held, E_BUSY): the basket is refused whole
          v_whole := v_ref;
          raise exception using errcode = 'ZW564', message = 'WHOLE_REFUSAL_0564';
        end if;
        v_line := p_lines->v_at;
        v_refused := v_refused || ((v_ref - 'ok' - 'line') || jsonb_build_object(
          'index', v_at, 'side', lower(btrim(v_line->>'side')), 'good', v_line->>'good',
          'name', (select g.name from public.goods g where g.code = v_line->>'good'),
          'qty', case when jsonb_typeof(v_line) = 'object' then v_line->'qty' end));
        v_idx := array_remove(v_idx, v_at);
      end;
    end loop;

    -- the runner numbers its lines by their place in what it was handed: said again as the place in what SHE sent
    if v_rec is not null then
      v_rec := jsonb_set(v_rec, '{lines}', coalesce((
        select jsonb_agg(l.e || jsonb_build_object('index', v_idx[(l.e->>'index')::int + 1]) order by l.o)
          from jsonb_array_elements(v_rec->'lines') with ordinality l(e, o)), '[]'::jsonb));
    end if;
    v_out := jsonb_build_object('ok', true, 'dry', v_dry, 'receipt', v_rec,
               'refused', (select coalesce(jsonb_agg(r.e order by (r.e->>'index')::int), '[]'::jsonb)
                             from jsonb_array_elements(v_refused) r(e)));
    if v_dry or v_rec is null then   -- a dry run, or nothing went through: nothing stands, the version bump with it
      raise exception using errcode = 'ZT564', message = 'TAKEN_BACK_0564';
    end if;
  exception
    when sqlstate 'ZT564' then null;
    when sqlstate 'ZW564' then
      return v_whole || jsonb_build_object('version', (select version from public.fleets where id = p_fleet));
  end;

  return v_out || jsonb_build_object('version', (select version from public.fleets where id = p_fleet));
end
$body$
  $f$;

  execute format('revoke all on function %s from public, anon, authenticated, service_role', c_usual);
  execute format('revoke all on function %s from public, anon', c_door);
  execute format('grant execute on function %s to authenticated', c_door);
  execute format('comment on function %s is %L', c_usual,
    '0564: the usual price of a good at a city: world.mid_from_terms with the stock at its normal level and no drift, season or glut. Server only: world.market serves it as `usual`.');
  execute format('comment on function %s is %L', c_door,
    '0564: a basket whose every line answers on its own (cmd.run_manifest asked again without the line it refused). {ok, dry, receipt, refused, version}. Client door.');

  -- ── 3. THE HUNKS ──
  create temp table hunks_0564 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0564 values
  ('public.client_rpc_entry_points()', 1,
$h$      ('cmd',         'preview_basket',      'uuid, jsonb'),$h$,
$h$      ('cmd',         'preview_basket',      'uuid, jsonb'),
      -- 0564: the basket whose every line answers on its own (and its dry run: p_dry)
      ('cmd',         'trade_each',          'uuid, jsonb, int, boolean'),$h$),
  ('world.market(uuid)', 1,
$h$        'stock', pg.stock, 'stock_target', pg.stock_target,
        'stock_band', round(least(1.0, pg.stock / pg.stock_target) * 6),$h$,
$h$        -- 0564 USUAL: what this good usually costs at this quay: the ONE expression with the market's own swing at rest (the stock at
        -- its normal level, no drift, no season, no glut; world.usual_mid). `mid` against it is how dear or cheap it is here NOW.
        'usual', world.usual_mid(g.base_value * case when g.premium_port_id is null then 1 else public.premium_lift() end,   -- world.mid_terms' own base
                   pg.affinity, pg.demand, pg.haul, pg.stock_target, pr.dev_commerce, k.e, k.dd, k.blo, k.bhi),
        'stock', pg.stock, 'stock_target', pg.stock_target,
        'stock_band', round(least(1.0, pg.stock / pg.stock_target) * 6),$h$),
  ('cmd.run_manifest(uuid,jsonb)', 1,
$h$        'tax', v_r->'tax', 'wages', v_r->'wages');   -- 0315: a merchant's lap books them$h$,
$h$        'tax', v_r->'tax', 'wages', v_r->'wages',   -- 0315: a merchant's lap books them
        -- 0564: the rest of what the sale itself answered (cmd.do_sell: the coin after tax and wages, the dock fee of this call, THE ONE
        -- PROFIT of the trip, 0490's trip_net, and a debt it paid), forwarded as said, so a bill of several lines reads the figures
        -- the arrival card and the Report read. Null on a bought line, as tax and wages are.
        'net', v_r->'net', 'dock_fee', v_r->'dock_fee', 'trip_net', v_r->'trip_net', 'debt_paid', v_r->'debt_paid');$h$);

  for x in select distinct h.fn from hunks_0564 h loop
    v_pre := (select p.def from pre_0564 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0564 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0564 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0564 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0564 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0564 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 4. THE PROBE (her own company where a new house founds; rolled back) ──
  begin
    v_p := public.new_house(c_uid, c_name, 'PRT');
    select f.id, f.port_id into v_f, v_here from public.fleets f where f.player_id = v_p;
    update public.players set ducats = 50000 where id = v_p;
    perform cmd.assume_identity(c_uid);
    select min(q.code), max(q.code) into v_g1, v_g2
      from (select g.code from public.goods g
             where public.port_offers(v_here, g.id) and (public.fleet_buy_capacity(v_f, g.id)->>'max_qty')::numeric >= 6
             order by g.code limit 2) q;
    select g.id into v_id1 from public.goods g where g.code = v_g1;
    if v_f is null or v_here is null or v_g1 is null or v_g2 is null or v_g1 = v_g2
       or (select f.status from public.fleets f where f.id = v_f) <> 'DOCKED' then
      raise exception '0564 self-assert FAIL: the probe has no docked fleet or no two goods to buy (fleet %, goods % %)', v_f, v_g1, v_g2;
    end if;

    -- (a) A DRY BUY BASKET: two good lines, an unknown good, a second line for the first good. Two answered, two refused; nothing moved.
    v_lines := jsonb_build_array(jsonb_build_object('side', 'buy', 'good', v_g1, 'qty', 3),
                                 jsonb_build_object('side', 'buy', 'good', 'no-such-good-0564', 'qty', 1),
                                 jsonb_build_object('side', 'buy', 'good', v_g2, 'qty', 3),
                                 jsonb_build_object('side', 'buy', 'good', v_g1, 'qty', 1));
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p), coalesce(public.fleet_cargo_qty(v_f, v_g1), 0),
                     coalesce(public.fleet_cargo_qty(v_f, v_g2), 0), (select f.version from public.fleets f where f.id = v_f),
                     (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p),
                     (select count(*) from public.orders o where o.fleet_id = v_f),
                     (select pg.stock::text from public.port_goods pg where pg.port_id = v_here and pg.good_id = v_id1))
      into v_s0;
    v_d := cmd.trade_each(v_f, v_lines, null, true);
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p), coalesce(public.fleet_cargo_qty(v_f, v_g1), 0),
                     coalesce(public.fleet_cargo_qty(v_f, v_g2), 0), (select f.version from public.fleets f where f.id = v_f),
                     (select count(*) from public.events e where e.player_id = v_p), (select count(*) from public.ledger l where l.player_id = v_p),
                     (select count(*) from public.orders o where o.fleet_id = v_f),
                     (select pg.stock::text from public.port_goods pg where pg.port_id = v_here and pg.good_id = v_id1))
      into v_s1;
    if (v_d->>'ok')::boolean is not true or (v_d->>'dry')::boolean is not true
       or jsonb_array_length(v_d #> '{receipt,lines}') <> 2 or jsonb_array_length(v_d->'refused') <> 2
       or (v_d #>> '{receipt,lines,0,index}')::int <> 0 or v_d #>> '{receipt,lines,0,good}' <> v_g1
       or (v_d #>> '{receipt,lines,1,index}')::int <> 2 or v_d #>> '{receipt,lines,1,good}' <> v_g2
       or (v_d #>> '{refused,0,index}')::int <> 1 or v_d #>> '{refused,0,error_code}' <> 'E_NO_SUCH_GOOD'
       or (v_d #>> '{refused,1,index}')::int <> 3 or v_d #>> '{refused,1,error_code}' <> 'E_MANIFEST_DUPLICATE'
       or v_d #>> '{refused,1,good}' <> v_g1 or v_d #>> '{refused,1,side}' <> 'buy' or (v_d #>> '{refused,1,qty}')::numeric <> 1
       or coalesce(v_d #>> '{refused,0,error_message}', '') = '' or jsonb_typeof(v_d #> '{refused,0,fixes}') <> 'array'
       or jsonb_typeof(v_d #> '{receipt,lines,0,trip_net}') <> 'null' or jsonb_typeof(v_d #> '{receipt,lines,0,dock_fee}') <> 'null'
       or (v_d #>> '{receipt,totals,bought}')::numeric <= 0 then
      raise exception '0564 self-assert FAIL: a dry basket did not answer each line: %', left(v_d::text, 900);
    end if;
    if v_s1 is distinct from v_s0 or v_s0 is null then
      raise exception '0564 self-assert FAIL: a dry basket moved something: before % / after %', v_s0, v_s1;
    end if;

    -- (b) PRESSED: the two are bought to the coin of the dry run, the two refused as the dry run said, the version moved
    select f.version into v_ver from public.fleets f where f.id = v_f;
    select p.ducats into v_purse from public.players p where p.id = v_p;
    v_r := cmd.trade_each(v_f, v_lines, v_ver, false);
    if (v_r->>'ok')::boolean is not true or (v_r->>'dry')::boolean is not false
       or v_r #> '{receipt,totals}' is distinct from v_d #> '{receipt,totals}' or v_r->'refused' is distinct from v_d->'refused'
       or coalesce(public.fleet_cargo_qty(v_f, v_g1), 0) <> 3 or coalesce(public.fleet_cargo_qty(v_f, v_g2), 0) <> 3
       or v_purse - (select p.ducats from public.players p where p.id = v_p) <> (v_r #>> '{receipt,totals,bought}')::bigint
       or (v_r #>> '{receipt,purse,before}')::bigint <> v_purse
       or (v_r #>> '{receipt,purse,after}')::bigint <> (select p.ducats from public.players p where p.id = v_p)
       or (select count(*) from public.events e where e.player_id = v_p and e.kind = 'BOUGHT') <> 2
       or (v_r->>'version')::int <= v_ver or (v_r->>'version')::int <> (select f.version from public.fleets f where f.id = v_f) then
      raise exception '0564 self-assert FAIL: the pressed basket did not do what its dry run said: % / dry %', left(v_r::text, 700), left(v_d::text, 400);
    end if;
    -- the same version again: a second tap trades once
    v_b := cmd.trade_each(v_f, v_lines, v_ver, false);
    if (v_b->>'ok')::boolean is not false or v_b->>'error_code' <> 'E_STALE' or coalesce(public.fleet_cargo_qty(v_f, v_g1), 0) <> 3 then
      raise exception '0564 self-assert FAIL: a second tap on the same version was not refused E_STALE: %', left(v_b::text, 400);
    end if;

    -- (c) SELL ALL, ONE LINE CANNOT SELL (a good she carries none of): the other is sold, that line stays with its reason
    select p.ducats into v_purse from public.players p where p.id = v_p;
    select g.code into v_g3 from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_here
     where g.code not in (v_g1, v_g2) and coalesce(public.fleet_cargo_qty(v_f, g.code), 0) = 0 order by g.code limit 1;
    if v_g3 is null then
      raise exception '0564 self-assert FAIL: the probe has no third good at the quay';
    end if;
    v_r := cmd.trade_each(v_f, jsonb_build_array(jsonb_build_object('side', 'sell', 'good', v_g3, 'qty', 2),
                                                 jsonb_build_object('side', 'sell', 'good', v_g1, 'qty', 3)), null, false);
    if (v_r->>'ok')::boolean is not true or jsonb_array_length(v_r #> '{receipt,lines}') <> 1 or jsonb_array_length(v_r->'refused') <> 1
       or (v_r #>> '{receipt,lines,0,index}')::int <> 1 or v_r #>> '{receipt,lines,0,good}' <> v_g1 or v_r #>> '{receipt,lines,0,side}' <> 'sell'
       or (v_r #>> '{refused,0,index}')::int <> 0 or v_r #>> '{refused,0,good}' <> v_g3 or v_r #>> '{refused,0,error_code}' not like 'E\_%'
       or coalesce(v_r #>> '{refused,0,error_message}', '') = ''
       or coalesce(public.fleet_cargo_qty(v_f, v_g1), 0) <> 0 or coalesce(public.fleet_cargo_qty(v_f, v_g2), 0) <> 3
       or (select p.ducats from public.players p where p.id = v_p) <= v_purse
       or (v_r #>> '{receipt,purse,after}')::bigint <> (select p.ducats from public.players p where p.id = v_p)
       or (select count(*) from public.events e where e.player_id = v_p and e.kind = 'SOLD') <> 1 then
      raise exception '0564 self-assert FAIL: a Sell all with one line that cannot sell did not sell the rest: %', left(v_r::text, 900);
    end if;
    -- the sold line says the sale's own figures: the trip's one profit, the wages, the dock fee and the tax of its SOLD event
    select e.payload into v_b from public.events e where e.player_id = v_p and e.kind = 'SOLD';
    if jsonb_typeof(v_r #> '{receipt,lines,0,trip_net}') <> 'number'
       or (v_r #>> '{receipt,lines,0,trip_net}')::numeric is distinct from (v_b->>'trip_net')::numeric
       or (v_r #>> '{receipt,lines,0,dock_fee}')::numeric is distinct from (v_b->>'dock_fee')::numeric
       or (v_r #>> '{receipt,lines,0,tax}')::numeric is distinct from (v_b->>'tax')::numeric
       or (v_r #>> '{receipt,lines,0,profit}')::numeric is distinct from (v_b->>'profit')::numeric
       or (v_r #>> '{receipt,lines,0,trip_net}')::numeric is distinct from
          (v_r #>> '{receipt,lines,0,profit}')::numeric - (v_r #>> '{receipt,lines,0,tax}')::numeric
          - (v_b->>'wages')::numeric - (v_r #>> '{receipt,lines,0,dock_fee}')::numeric
       or jsonb_typeof(v_r #> '{receipt,lines,0,net}') <> 'number' or jsonb_typeof(v_r #> '{receipt,lines,0,wages}') <> 'number' then
      raise exception '0564 self-assert FAIL: a sold line does not say its SOLD event''s own trip_net, dock fee, tax and profit: % / event %',
        v_r #> '{receipt,lines,0}', v_b;
    end if;
    v_note := format('buy %s 3 + %s 3 with an unknown good and a second line: 2 bought for %s, 2 refused (E_NO_SUCH_GOOD, E_MANIFEST_DUPLICATE), dry = pressed; the same version again E_STALE; Sell all: %s sold, %s not aboard stays with its reason (%s)',
                     v_g1, v_g2, v_d #>> '{receipt,totals,bought}', v_g1, v_g3, v_r #>> '{refused,0,error_code}');

    -- (d) NOTHING CAN GO: everything as it was, the version too
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p), coalesce(public.fleet_cargo_qty(v_f, v_g2), 0),
                     (select f.version from public.fleets f where f.id = v_f), (select count(*) from public.events e where e.player_id = v_p),
                     (select count(*) from public.ledger l where l.player_id = v_p))
      into v_s0;
    v_r := cmd.trade_each(v_f, jsonb_build_array(jsonb_build_object('side', 'sell', 'good', v_g1, 'qty', 5),
                                                 jsonb_build_object('side', 'steal', 'good', v_g2, 'qty', 1)),
                          (select f.version from public.fleets f where f.id = v_f), false);
    select concat_ws('|', (select p.ducats from public.players p where p.id = v_p), coalesce(public.fleet_cargo_qty(v_f, v_g2), 0),
                     (select f.version from public.fleets f where f.id = v_f), (select count(*) from public.events e where e.player_id = v_p),
                     (select count(*) from public.ledger l where l.player_id = v_p))
      into v_s1;
    if (v_r->>'ok')::boolean is not true or jsonb_typeof(v_r->'receipt') <> 'null' or jsonb_array_length(v_r->'refused') <> 2
       or v_r #>> '{refused,1,error_code}' <> 'E_MANIFEST_LINE' or v_s1 is distinct from v_s0 or v_s0 is null then
      raise exception '0564 self-assert FAIL: a basket none of whose lines can go left something behind: % (before % / after %)', left(v_r::text, 600), v_s0, v_s1;
    end if;

    -- (e) ONE GOOD LINE IS THE BASKET'S OWN RECEIPT (cmd.preview_basket, the all-or-none door, through the same runner)
    v_lines := jsonb_build_array(jsonb_build_object('side', 'sell', 'good', v_g2, 'qty', 3));
    v_d := cmd.trade_each(v_f, v_lines, null, true);
    v_b := cmd.preview_basket(v_f, v_lines);
    if (v_b->>'ok')::boolean is not true or v_d->'receipt' is distinct from v_b->'estimate' or jsonb_array_length(v_d->'refused') <> 0 then
      raise exception '0564 self-assert FAIL: one good line is not the basket''s own receipt: % / %', left(v_d::text, 500), left(v_b::text, 500);
    end if;

    -- (f) REFUSED WHOLE: a fleet not hers, no lines, 41 lines
    v_r := cmd.trade_each(gen_random_uuid(), v_lines, null, false);
    if (v_r->>'ok')::boolean is not false or v_r->>'error_code' <> 'E_NO_SUCH_FLEET' then
      raise exception '0564 self-assert FAIL: a fleet not hers was not refused: %', v_r;
    end if;
    v_r := cmd.trade_each(v_f, '[]'::jsonb, null, false);
    if (v_r->>'ok')::boolean is not false or v_r->>'error_code' <> 'E_MANIFEST_EMPTY' then
      raise exception '0564 self-assert FAIL: a basket of no lines was not refused: %', v_r;
    end if;
    v_r := cmd.trade_each(v_f, (select jsonb_agg(v_lines->0) from generate_series(1, 41)), null, false);
    if (v_r->>'ok')::boolean is not false or v_r->>'error_code' <> 'E_MANIFEST_LONG' or coalesce(public.fleet_cargo_qty(v_f, v_g2), 0) <> 3 then
      raise exception '0564 self-assert FAIL: a basket of 41 lines was not refused: %', v_r;
    end if;

    -- (g) THE USUAL PRICE: every row of the quay carries it, equal to the one expression at rest; a row put at rest is priced at it
    v_r := world.market(v_here);
    select count(*), count(*) filter (where
             jsonb_typeof(e->'usual') is distinct from 'number' or (e->>'usual')::numeric <= 0
             or (e->>'usual')::numeric is distinct from world.mid_from_terms(
                  g.base_value * case when g.premium_port_id is null then 1 else public.premium_lift() end,
                  pg.affinity, pg.demand, pg.haul, 0, pg.stock_target, pg.stock_target, 0, 0, pr.dev_commerce,
                  public.wc_num('price_elasticity'), public.wc_num('mid_dev_discount'), public.wc_num('price_band_lo'), public.wc_num('price_band_hi')))
      into v_rows, v_bad
      from jsonb_array_elements(v_r->'goods') e
      join public.goods g on g.id = (e->>'good_id')::uuid
      join public.port_goods pg on pg.port_id = v_here and pg.good_id = g.id
      join public.ports pr on pr.id = v_here;
    if v_rows < 2 or v_bad <> 0 then
      raise exception '0564 self-assert FAIL: % of the quay''s % rows carry no usual price, or not the expression at rest', v_bad, v_rows;
    end if;
    update public.port_goods set stock = stock_target, drift = 0, season_mod = 0, glut = 0 where port_id = v_here and good_id = v_id1;
    v_r := world.market(v_here);
    if (select (e->>'mid')::numeric is distinct from (e->>'usual')::numeric from jsonb_array_elements(v_r->'goods') e where e->>'code' = v_g1) is not false then
      raise exception '0564 self-assert FAIL: a row at rest is not priced at its usual price: %',
        (select e from jsonb_array_elements(v_r->'goods') e where e->>'code' = v_g1);
    end if;
    v_note := v_note || format('; nothing can go: all as it was; one line = the basket''s receipt; %s rows of the quay carry `usual`, a row at rest is priced at it', v_rows);

    raise exception using errcode = 'ZX564', message = 'PROBE_ROLLBACK_0564';
  exception when sqlstate 'ZX564' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name = c_name) then
    raise exception '0564 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0564 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0564 self-assert FAIL: the grants, volatility, definer, search path or owner of a cut body moved';
  end if;
  if has_function_privilege('anon', c_door, 'execute') or not has_function_privilege('authenticated', c_door, 'execute')
     or has_function_privilege('authenticated', c_usual, 'execute') or has_function_privilege('anon', c_usual, 'execute')
     or has_function_privilege('service_role', c_usual, 'execute') then
    raise exception '0564 self-assert FAIL: the door is not authenticated alone, or world.usual_mid is not server only';
  end if;
  if not exists (select 1 from public.client_rpc_entry_points() e where e.schema_name = 'cmd' and e.function_name = 'trade_each' and e.fn is not null) then
    raise exception '0564 self-assert FAIL: the door is not among the client''s entry points';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0564 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0564 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0564 self-assert ok: A BASKET ANSWERS EACH LINE, AND A PRICE SAYS WHAT IS USUAL. Three hunks, each once and reversing (public.client_rpc_entry_points, world.market, cmd.run_manifest); two functions new (cmd.trade_each, world.usual_mid); no other function, grant or knob moved. Probe: %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0564;
  drop table pre_0564;
end $m$;
