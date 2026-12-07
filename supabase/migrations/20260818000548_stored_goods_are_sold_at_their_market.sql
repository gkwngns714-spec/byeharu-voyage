-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (a new press on HQ's Storage says it)
-- 0548 - STORED GOODS ARE SOLD AT THEIR CITY'S MARKET  (a new door; no switch, no knob, no table, no cron job)
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-07 (row 401): "if it is carried on ship, it shouldn't have ability to sell, since it is outside city. if it is in
--   storage, i should be able to sell this."
-- WHAT WAS THERE (read on prod, head 0547): her Land party's haul lands in her Storage at its harbour (public.land_settle through
--   public.storage_put, at a cost of 0). The only way to coin was TAKE onto a fleet lying there (cmd.do_take: what fits her hold) and then
--   SELL (cmd.do_sell). A company with no fleet in that city, or a full hold, could not sell what it kept: her 589 Sea Coal lay in
--   Lisbon's Storage beside a hold filled by another cargo, and her TAKE of 625 moved 47.
-- WHAT: cmd.sell_stored(port, good, units, dry) (a client door: her own Storage, no fleet asked) sells what she keeps in that city's
--   Storage to that city's market at the market's own bid. public.storage_sale_for(player, port, good, units) is the one body (server
--   only). It is cmd.do_sell's market half, step for step and through the same authorities, with nothing that belongs to a fleet:
--     the quote      world.quote(port, good, units, 'sell') with NO fleet: the quay's bid, the slide of a lot, the city's want price; no
--                    captain's share, no bargain, no premium (those are a fleet's);
--     the day        world.daily_cap_remaining (the same allowance a company, city and good; units null = all she keeps, cut to the
--                    day's allowance as SELL ALL is; a count over it is refused whole, E_DAILY_CAP);
--     the city       refused where the city does not trade the good (E_UNAVAILABLE); lit, the empty-purse rule as cmd.do_sell has it
--                    (the want premium dropped first, then the lot shrunk to what the purse pays, else E_CITY_BROKE);
--     the goods      public.storage_take (the one remover); her stored line is held (FOR UPDATE) first, so two sales never sell one unit;
--     the market     port_goods' stock and mark, trade_daily, city_want_fills: cmd.do_sell's own statements;
--     the coin       public.city_pays 'SELL' on a SOLD event (port, good, qty, avg_price, total, basis, cost, profit, tax, net; `from`
--                    'storage', no fleet; wages 0 and dock fee 0: no crew sailed it, no ship called), the profit tax (public.profit_tax,
--                    public.pay_city 'TAX'), her debts to the cities (public.port_fee_collect), her capital's gift (public.player_gift);
--     the records    the logbook, goods mastery, the country race, the live stats, the news of a big sale, Trade Seals, Reputation.
--   THE COST IS WHAT THE STORAGE KNOWS (player_storage.basis, 0081): goods from the Land are kept at 0, so their cost is 0 and the profit
--   is the whole sale; nothing is invented. A line with no known cost (null) sells with cost and profit null, as a hold's does.
--   dry true: the same sale run and rolled back; answers {ok, estimate}. A refusal: {ok false, error_code, error_message, figures}.
-- NOT CHANGED: cmd.do_sell, cmd.do_take, cmd.do_store, any price, tax, knob, grant or other function; a fleet's sale is as it was.
-- LOAD: a press of hers: one quote without a fleet (no captain is read: public.crew_terms and public.player_progress are not called) and
--   the sale's writes. No read on the beat calls it.
-- THE HUNK (1: public.client_rpc_entry_points, the door's row; once in the live body, reverses). NEW: public.storage_sale_for (server
--   only), cmd.sell_stored (authenticated).
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: CREATE FUNCTION x2, CREATE OR REPLACE x1. TIME: a second or two (the probe). BUDGET: statement_timeout 60 s, lock_timeout 5 s;
--   fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED: the client's Storage tray calls the door (until the push lands its Sell is refused
--   E_NO_SUCH_RPC and says so; Take is as before).
-- ROLLBACK (forward): a migration dropping the two functions and reversing the hunk.
-- SELF-ASSERT: the hunk once and reversing; no other function or knob moved; the door authenticated alone, the body server only; THE PROBE
--   (rolled back): a new company at Lisbon keeping a Land good (cost 0) and a bought good in Storage: a dry run moves nothing; a sale of
--   some moves exactly those units, pays the quote's total less the tax, writes one SOLD event (cost 0, profit the total); "all" empties
--   the line; then nothing is left to sell (E_NONE_STORED); a company that keeps none is refused; only the probe's own rows are counted.
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.client_rpc_entry_points()'];
  c_new    constant text[] := array['public.storage_sale_for(uuid,uuid,uuid,numeric)', 'cmd.sell_stored(uuid,uuid,numeric,boolean)'];
  c_a      constant uuid := '00000000-0548-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0548-4000-8000-0000000000b1';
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
  v_land  uuid;
  v_paid  uuid;
  v_a     uuid;
  v_b     uuid;
  v_r     jsonb;
  v_d     jsonb;
  v_p0    bigint;
  v_p1    bigint;
  v_ev    jsonb;
  v_st    numeric;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('cmd.do_sell(uuid,jsonb)') is null or to_regprocedure('public.storage_take(uuid,uuid,uuid,numeric)') is null
     or to_regprocedure('public.storage_put(uuid,uuid,uuid,numeric,numeric)') is null
     or to_regprocedure('world.quote(uuid,uuid,numeric,text,numeric,uuid)') is null
     or to_regprocedure('public.city_pays(uuid,uuid,text,bigint,uuid)') is null
     or to_regprocedure('public.client_rpc_entry_points()') is null or v_lis is null then
    raise exception '0548 refuses: the sale, the Storage or Lisbon is not in this world';
  end if;
  if to_regprocedure('cmd.sell_stored(uuid,uuid,numeric,boolean)') is not null or to_regprocedure('public.storage_sale_for(uuid,uuid,uuid,numeric)') is not null then
    raise exception '0548 refuses: its functions are already here';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0548 (fn text primary key, def text) on commit drop;
  insert into pre_0548 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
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
create function public.storage_sale_for(p_player uuid, p_port uuid, p_good uuid, p_qty numeric)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0548: THE ONE BODY OF A SALE FROM STORAGE (server only; cmd.sell_stored is the door). What company p_player keeps of p_good in the
-- Storage of harbour p_port is sold to that harbour's market: cmd.do_sell's market half, step for step and through the same authorities
-- (world.quote with no fleet, world.daily_cap_remaining, the empty-purse rule, public.storage_take, port_goods' stock and mark,
-- trade_daily, city_want_fills, public.city_pays on a SOLD event, public.profit_tax, public.port_fee_collect, public.player_gift, and the
-- records a sale keeps). Nothing that belongs to a fleet is here: no captain's share, no bargain, no premium, no wages, no dock fee.
-- p_qty null: all she keeps, cut to the day's allowance (SELL ALL's rule); a count over the allowance is refused whole. The cost is what
-- the Storage knows (player_storage.basis: 0 for goods from the Land, null when unknown). Raises E_ refusals; answers the sale's figures.
declare
  g        public.goods%rowtype;
  v_code   text;
  v_culture text;
  v_have   numeric;
  v_basis  numeric;
  v_qty    numeric;
  v_cap    numeric;
  q        record;
  v_bal    bigint;
  v_need   bigint;
  v_fit    numeric;
  v_haul   numeric;
  v_demand bigint;
  v_cost   bigint;
  v_profit bigint;
  v_tax    bigint := 0;
  v_debt   bigint := 0;
  v_gift   jsonb;
begin
  if p_player is null or coalesce((select pl.is_npc from public.players pl where pl.id = p_player), true) then
    raise exception 'E_NO_HOUSE: found a house first' using errcode = 'P0001';
  end if;
  select p.code, p.culture into v_code, v_culture from public.ports p where p.id = p_port and p.kind = 'HARBOUR';
  if v_code is null then
    raise exception 'E_NO_SUCH_PORT: there is no such city' using errcode = 'P0001';
  end if;
  select * into g from public.goods where id = p_good;
  if g.id is null then
    raise exception 'E_NO_SUCH_GOOD: nothing is called that' using errcode = 'P0001';
  end if;
  -- HER STORED LINE, HELD: one sale of it at a time (whole units are sold; a fraction of a unit stays)
  select floor(ps.qty), ps.basis into v_have, v_basis from public.player_storage ps
   where ps.player_id = p_player and ps.port_id = p_port and ps.good_id = g.id
     for update;
  if coalesce(v_have, 0) <= 0 then
    raise exception 'E_NONE_STORED: you keep no % in this city', g.name using errcode = 'P0001';
  end if;
  if p_qty is not null and floor(p_qty) <= 0 then
    raise exception 'E_NO_QTY: nothing is sold' using errcode = 'P0001';
  end if;
  if public.culture_refuses(v_culture, g.culture_mask)
     or not exists (select 1 from public.port_goods pg where pg.port_id = p_port and pg.good_id = g.id) then
    raise exception 'E_UNAVAILABLE: % is not traded in this port', g.name using errcode = 'P0001';
  end if;

  v_qty := least(coalesce(floor(p_qty), v_have), v_have);
  v_cap := world.daily_cap_remaining(p_player, p_port, g.id);
  -- cmd.do_sell's rule (0096): all sells what the day's allowance takes; an explicit count over it is refused whole
  if v_qty > v_cap and floor(v_cap) > 0 and p_qty is null then
    v_qty := floor(v_cap);
  end if;
  if v_qty > v_cap then
    perform cmd.refuse('E_DAILY_CAP', format('the day''s allowance of %s is spent', g.name),
      cmd.figures(greatest(floor(v_cap), 0), v_qty, 't'));
  end if;

  select * into q from world.quote(p_port, g.id, v_qty, 'sell', null, null);
  if coalesce(q.units, 0) <= 0 then
    raise exception 'E_UNAVAILABLE: % is not bought in this port today', g.name using errcode = 'P0001';
  end if;

  -- 0122: THE EMPTY-PURSE RULE, as cmd.do_sell has it (lit: the want premium dropped first, then the lot shrunk to what the purse pays)
  if public.city_treasury_on() then
    v_bal := public.treasury_balance(p_port);
    v_haul := public.cargo_haul(p_port, g.id);
    if public.economy_closed() then v_haul := 1; end if;
    if round(q.total / v_haul) > v_bal
       and exists (select 1 from world.want_left(p_port, g.id) w where w.left_units > 0) then
      perform set_config('byeharu.want_off', 'on', true);
      select * into q from world.quote(p_port, g.id, v_qty, 'sell', null, null);
      if q.units <= 0 then
        perform set_config('byeharu.want_off', '', true);
        perform cmd.refuse('E_CITY_BROKE',
          format('%s cannot pay for cargo today', (select p.name from public.ports p where p.id = p_port)),
          cmd.figures(greatest(v_bal, 0), greatest(v_bal, 0) + 1, 'ducats'));
      end if;
    end if;
    if round(q.total / v_haul) > v_bal then
      v_need := round(q.total / v_haul);
      v_fit  := floor(greatest(v_bal, 0) * v_haul / nullif(q.avg_price, 0) / public.wc_num('trade_step_tuns'))
                * public.wc_num('trade_step_tuns');
      loop
        exit when coalesce(v_fit, 0) < public.wc_num('trade_step_tuns');
        select * into q from world.quote(p_port, g.id, v_fit, 'sell', null, null);
        exit when round(q.total / v_haul) <= v_bal;
        v_fit := v_fit - public.wc_num('trade_step_tuns');
      end loop;
      if coalesce(v_fit, 0) < public.wc_num('trade_step_tuns') or q.units <= 0 or round(q.total / v_haul) > v_bal then
        if current_setting('byeharu.want_off', true) = 'on' then
          perform set_config('byeharu.want_off', '', true);
        end if;
        perform cmd.refuse('E_CITY_BROKE',
          format('%s cannot pay for cargo today', (select p.name from public.ports p where p.id = p_port)),
          cmd.figures(greatest(v_bal, 0), v_need, 'ducats'));
      end if;
    end if;
  end if;

  -- what these units COST is what the Storage knows (0081); the profit is realised here, against it. Goods from the Land: 0.
  v_cost   := round(v_basis * q.units)::bigint;
  v_profit := q.total - v_cost;
  v_tax    := coalesce(public.profit_tax(p_port, v_profit, p_player), 0);
  if public.storage_take(p_player, p_port, g.id, q.units) <> q.units then
    raise exception 'E_NONE_STORED: you keep no % in this city', g.name using errcode = 'P0001';
  end if;
  update public.port_goods set stock = q.end_stock, updated_at = now(),
         glut_at = now(),
         glut = case when public.price_impact_lit()
                     then public.press_after(glut, q.units, stock_target, 'sell',
                                             public.wc_num('glut_per_depth'), public.wc_num('glut_max'))
                     else round(least(public.wc_num('glut_max'),
                            glut + public.wc_num('glut_per_depth') * q.units / greatest(stock_target, 1)), 4) end
   where port_id = p_port and good_id = g.id;
  insert into public.trade_daily (player_id, port_id, good_id, game_day, qty)
  values (p_player, p_port, g.id, world.game_day(), q.units)
  on conflict (player_id, port_id, good_id, game_day) do update set qty = public.trade_daily.qty + excluded.qty;
  insert into public.city_want_fills (port_id, good_id, period, units)
  select p_port, g.id, public.want_period(now()), least(q.units, w.left_units)
    from world.want_left(p_port, g.id) w
   where w.left_units > 0
  on conflict (port_id, good_id, period) do update set units = public.city_want_fills.units + excluded.units;
  if current_setting('byeharu.want_off', true) = 'on' then
    perform set_config('byeharu.want_off', '', true);
  end if;

  -- 0174: the townsfolk's premium, as cmd.do_sell posts it
  if v_haul is not null then
    v_demand := q.total - round(q.total / v_haul)::bigint;
    if v_demand > 0 then
      perform public.treasury_post(p_port, 'IMPORT_DEMAND', v_demand, null, null);
    end if;
  end if;
  perform public.city_pays(p_port, p_player, 'SELL', q.total,
    public.emit_event(p_player, 'SOLD', jsonb_build_object(
      'port', v_code, 'from', 'storage', 'good', g.name, 'qty', q.units, 'avg_price', q.avg_price, 'total', q.total,
      'haggled', false, 'concession', 0,
      'basis', v_basis, 'cost', v_cost, 'profit', v_profit, 'tax', v_tax, 'net', q.total - v_tax,
      'wages', 0, 'dock_fee', 0, 'trip_net', v_profit - v_tax,
      'mid_total', q.mid_total, 'tax_total', q.tax_total, 'spread_total', q.spread_total,
      'haggle_saved', q.haggle_saved)
      || public.logbook_sale(p_player, g.id)
      || public.goods_mastery_sale(p_player, g.id, q.units)
      || public.nation_race_sale(p_player, p_port, q.total)));
  perform public.stats_live_add(jsonb_build_object('trades', 1, 'units', q.units, 'sold', round(q.total)::bigint));
  if q.total >= nullif(public.wc_num('news_big_trade'), 0) then
    perform public.news_big_trade('BIG_SALE', p_player, p_port, g.id, q.units, q.total);
  end if;
  perform public.promotion_credit(p_player, p_port, 'trading', q.total / public.wc_num('fame_ducats_per_point'));
  perform public.reputation_sale(p_player, v_profit, jsonb_build_object('port', p_port, 'good', g.code));
  if v_tax > 0 then
    perform public.pay_city(p_player, p_port, 'TAX', v_tax, null);
  end if;
  v_debt := public.port_fee_collect(p_player, p_port, q.total - v_tax);
  v_gift := public.player_gift(p_player, now());

  return jsonb_build_object('good', g.code, 'port', v_code, 'qty', q.units, 'total', q.total, 'avg_price', q.avg_price,
                            'basis', v_basis, 'cost', v_cost, 'profit', v_profit,
                            'tax', v_tax, 'wages', 0, 'net', q.total - v_tax, 'dock_fee', 0, 'trip_net', v_profit - v_tax,
                            'mid_total', q.mid_total, 'tax_total', q.tax_total, 'spread_total', q.spread_total,
                            'stored_here', coalesce((select ps.qty from public.player_storage ps
                                                      where ps.player_id = p_player and ps.port_id = p_port and ps.good_id = g.id), 0))
      || case when v_debt > 0 then jsonb_build_object('debt_paid', v_debt) else '{}'::jsonb end
      || coalesce(v_gift, '{}'::jsonb);
end
$body$
  $f$;

  execute $f$
create function cmd.sell_stored(p_port uuid, p_good uuid, p_qty numeric default null, p_dry boolean default false)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0548: SELL WHAT SHE KEEPS IN A CITY'S STORAGE TO THAT CITY'S MARKET (a client door; her own Storage, no fleet asked, no player id taken).
-- public.storage_sale_for is the one body. p_qty null: all of it. p_dry true: the same sale run and rolled back (as cmd.preview runs an
-- order): {ok, estimate}. Sold: {ok, result}. Refused (the sale's own E_ code and sentence; nothing moved): {ok false, error_code,
-- error_message, figures, fixes}.
declare
  v_player uuid := public.current_player_id();
  v_res    jsonb;
  v_msg    text;
  v_det    text;
  v_ref    jsonb;
begin
  if v_player is null then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_HOUSE', 'error_message', 'Found a house first.', 'fixes', '[]'::jsonb);
  end if;
  begin
    v_res := public.storage_sale_for(v_player, p_port, p_good, p_qty);
    if coalesce(p_dry, false) then
      raise exception '__PREVIEW_ROLLBACK__' using errcode = 'P0001';
    end if;
  exception when others then
    if sqlerrm = '__PREVIEW_ROLLBACK__' then
      return jsonb_build_object('ok', true, 'estimate', v_res);
    end if;
    v_msg := sqlerrm;
    get stacked diagnostics v_det = pg_exception_detail;
    v_ref := cmd.refusal_caught(v_msg, v_det);
    return jsonb_build_object('ok', false, 'error_code', coalesce(v_ref->>'code', 'E_REFUSED'), 'error_message', v_ref->>'sentence',
                              'figures', v_ref->'figures', 'fixes', '[]'::jsonb);
  end;
  return jsonb_build_object('ok', true, 'result', v_res);
end
$body$
  $f$;

  execute 'revoke all on function public.storage_sale_for(uuid,uuid,uuid,numeric) from public, anon, authenticated, service_role';
  execute 'revoke all on function cmd.sell_stored(uuid,uuid,numeric,boolean) from public, anon';
  execute 'grant execute on function cmd.sell_stored(uuid,uuid,numeric,boolean) to authenticated';
  comment on function public.storage_sale_for(uuid,uuid,uuid,numeric) is
    '0548: a sale from a company''s Storage to that city''s market (cmd.do_sell''s market half, no fleet). Server only: cmd.sell_stored is the door.';
  comment on function cmd.sell_stored(uuid,uuid,numeric,boolean) is
    '0548: sell what she keeps in a city''s Storage at that city''s market (units null = all; dry = run and rolled back). Client door.';

  -- ── 3. THE HUNK ──
  create temp table hunks_0548 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0548 values
  ('public.client_rpc_entry_points()', 1,
$h$      ('cmd',         'start_fleet_job',       'uuid'),$h$,
$h$      ('cmd',         'start_fleet_job',       'uuid'),
      -- 0548: what she keeps in a city's Storage is sold at that city's market
      ('cmd',         'sell_stored',           'uuid, uuid, numeric, boolean'),$h$);

  for x in select distinct h.fn from hunks_0548 h loop
    v_pre := (select p.def from pre_0548 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0548 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0548 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0548 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0548 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0548 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 4. THE PROBE (rolled back): a company at Lisbon keeping a Land good (cost 0) and a bought good in Storage ──
  begin
    select g.id into v_land from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
     where g.code = 'coal' and not public.culture_refuses((select p.culture from public.ports p where p.id = v_lis), g.culture_mask);
    if v_land is null then
      select g.id into v_land from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
       where not public.culture_refuses((select p.culture from public.ports p where p.id = v_lis), g.culture_mask)
       order by g.code limit 1;
    end if;
    select g.id into v_paid from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
     where g.id <> v_land and not public.culture_refuses((select p.culture from public.ports p where p.id = v_lis), g.culture_mask)
     order by g.code limit 1;
    if v_land is null or v_paid is null then
      raise exception '0548 self-assert FAIL: Lisbon trades no two goods the probe can keep';
    end if;
    v_a := public.new_house(c_a, 'Casa Armazem 0548', 'PRT');
    v_b := public.new_house(c_b, 'Casa Vazia 0548', 'PRT');
    -- a Land haul's own writer and cost (public.land_settle: public.storage_put at 0), and a bought line at 7 a unit
    perform public.storage_put(v_a, v_lis, v_land, 30, 0);
    perform public.storage_put(v_a, v_lis, v_paid, 5, 7);

    -- (a) a dry run answers the sale and moves nothing
    perform cmd.assume_identity(c_a);
    select pl.ducats into v_p0 from public.players pl where pl.id = v_a;
    v_d := cmd.sell_stored(v_lis, v_land, 10, true);
    if (v_d->>'ok')::boolean is not true or (v_d #>> '{estimate,qty}')::numeric <> 10 or (v_d #>> '{estimate,cost}')::numeric <> 0
       or (v_d #>> '{estimate,total}')::numeric <= 0
       or (v_d #>> '{estimate,profit}')::numeric <> (v_d #>> '{estimate,total}')::numeric
       or (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_land) <> 30
       or (select pl.ducats from public.players pl where pl.id = v_a) <> v_p0
       or exists (select 1 from public.events e where e.player_id = v_a and e.kind = 'SOLD') then
      raise exception '0548 self-assert FAIL: the dry run did not answer the sale, or it moved something: %', v_d;
    end if;
    -- (b) the sale: exactly those units leave, the purse takes the total less the tax, one SOLD event (cost 0, profit the whole sale)
    v_r := cmd.sell_stored(v_lis, v_land, 10, false);
    select pl.ducats into v_p1 from public.players pl where pl.id = v_a;
    select e.payload into v_ev from public.events e where e.player_id = v_a and e.kind = 'SOLD';
    if (v_r->>'ok')::boolean is not true or (v_r #>> '{result,qty}')::numeric <> 10
       or (v_r #>> '{result,total}')::numeric <> (v_d #>> '{estimate,total}')::numeric
       or (v_r #>> '{result,tax}')::numeric <> (v_d #>> '{estimate,tax}')::numeric
       or (v_r #>> '{result,stored_here}')::numeric <> 20
       or (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_land) <> 20
       or v_p1 - v_p0 <> (v_r #>> '{result,total}')::numeric - (v_r #>> '{result,tax}')::numeric - coalesce((v_r #>> '{result,debt_paid}')::numeric, 0)
       or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'SOLD') <> 1
       or v_ev->>'from' <> 'storage' or v_ev ? 'fleet' or (v_ev->>'cost')::numeric <> 0 or (v_ev->>'qty')::numeric <> 10
       or (v_ev->>'profit')::numeric <> (v_ev->>'total')::numeric
       or (select count(*) from public.ledger l where l.player_id = v_a and l.kind = 'SELL' and l.ducats_delta = (v_r #>> '{result,total}')::bigint) <> 1
       or (select coalesce(sum(td.qty), 0) from public.trade_daily td where td.player_id = v_a and td.port_id = v_lis and td.good_id = v_land) <> 10 then
      raise exception '0548 self-assert FAIL: the sale from Storage did not move what it answered: % / % / purse % -> %', v_r, v_ev, v_p0, v_p1;
    end if;
    -- (c) a bought line: its cost is the Storage's (5 x 7), all of it sold with no count; then nothing is left
    v_r := cmd.sell_stored(v_lis, v_paid, null, false);
    if (v_r->>'ok')::boolean is not true or (v_r #>> '{result,qty}')::numeric <> 5 or (v_r #>> '{result,cost}')::numeric <> 35
       or (v_r #>> '{result,profit}')::numeric <> (v_r #>> '{result,total}')::numeric - 35
       or exists (select 1 from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_paid) then
      raise exception '0548 self-assert FAIL: a bought line did not sell whole at its own cost: %', v_r;
    end if;
    v_r := cmd.sell_stored(v_lis, v_paid, null, false);
    if (v_r->>'ok')::boolean is not false or v_r->>'error_code' <> 'E_NONE_STORED' then
      raise exception '0548 self-assert FAIL: a line sold out was not refused E_NONE_STORED: %', v_r;
    end if;
    -- (d) a count above what she keeps sells what she keeps; a company that keeps none is refused, and A's Storage is not hers
    v_r := cmd.sell_stored(v_lis, v_land, 5000, true);
    if (v_r->>'ok')::boolean is not true or (v_r #>> '{estimate,qty}')::numeric <> 20 then
      raise exception '0548 self-assert FAIL: a count above her line was not cut to it: %', v_r;
    end if;
    perform cmd.assume_identity(c_b);
    v_r := cmd.sell_stored(v_lis, v_land, 1, false);
    select ps.qty into v_st from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_land;
    if (v_r->>'ok')::boolean is not false or v_r->>'error_code' <> 'E_NONE_STORED' or v_st <> 20
       or exists (select 1 from public.events e where e.player_id = v_b and e.kind = 'SOLD') then
      raise exception '0548 self-assert FAIL: a company that keeps none sold something: % (A keeps %)', v_r, v_st;
    end if;
    v_note := format('a Land line of 30 at cost 0: dry run of 10 moved nothing, 10 sold for %s (tax %s, profit the whole sale), 20 left; a bought line of 5 at 7 sold whole at cost 35; sold out and a stranger refused E_NONE_STORED',
                     v_ev->>'total', v_ev->>'tax');
    raise exception using errcode = 'ZX548', message = 'PROBE_ROLLBACK_0548';
  exception when sqlstate 'ZX548' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Armazem 0548', 'Casa Vazia 0548')) then
    raise exception '0548 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0548 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0548 self-assert FAIL: the grants, volatility, definer, search path or owner of the cut body moved';
  end if;
  if has_function_privilege('anon', 'cmd.sell_stored(uuid,uuid,numeric,boolean)', 'execute')
     or not has_function_privilege('authenticated', 'cmd.sell_stored(uuid,uuid,numeric,boolean)', 'execute')
     or has_function_privilege('authenticated', 'public.storage_sale_for(uuid,uuid,uuid,numeric)', 'execute')
     or has_function_privilege('anon', 'public.storage_sale_for(uuid,uuid,uuid,numeric)', 'execute')
     or has_function_privilege('service_role', 'public.storage_sale_for(uuid,uuid,uuid,numeric)', 'execute') then
    raise exception '0548 self-assert FAIL: the door is not authenticated alone, or the body is not server only';
  end if;
  if not exists (select 1 from public.client_rpc_entry_points() e where e.schema_name = 'cmd' and e.function_name = 'sell_stored' and e.fn is not null) then
    raise exception '0548 self-assert FAIL: the door is not among the client''s entry points';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0548 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0548 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0548 self-assert ok: STORED GOODS ARE SOLD AT THEIR CITY''S MARKET. One hunk once and reversing (public.client_rpc_entry_points); two functions new; no other function, grant or knob moved. Probe: %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0548;
  drop table pre_0548;
end $m$;
