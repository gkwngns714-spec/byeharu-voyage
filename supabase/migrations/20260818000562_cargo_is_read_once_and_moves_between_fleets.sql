-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- news: none (the Cargo tab, when it lands, says it)
-- 0562 - CARGO IS READ ONCE, AND MOVES BETWEEN TWO FLEETS IN ONE PORT  (a new read and a new door; no switch, no knob, no table, no cron job)
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-07 (row 406, the convenience plan, Leg 2 "Cargo"; docs/design/ux-convenience-2026-12-07/PLAN.md): "there is well
--   organized tabs such as inventory, buy and sell, moving of cargo -> station". His decisions: Cargo is its OWN TAB; cargo from fleet to
--   fleet is SAME PORT, FREE, AT ONCE.
-- WHAT WAS THERE (head 0555): no read lists what a company holds. world.warehouse takes one city; world.fleets serves each hold's cost
--   map; nothing says what any of it is worth. Cargo passes from one fleet to another only by way of the city's Storage (STORE, then
--   TAKE), which a city with no warehouse does not have.
-- WHAT (the server half; the Cargo tab itself comes after Leg 0):
--   world.cargo()  (a READ, STABLE, no argument, no player id; one call when the Cargo tab opens). Her purse; each fleet (name, status,
--     state by public.fleet_state, the port she lies in or the voyage she is on: from, to, arrival; her hold: cap, cargo, stores, free;
--     each good aboard: units, paid each, cost, the bid, value); each city's Storage (cap, used, each good: units, paid each, cost, the
--     bid, value); her ships' worth; and Worth = coin + cargo + storage + ships.
--       THE VALUE OF A LINE is units x THE CITY'S BID NOW: world.price's own bid (world.mid_from_terms on the market row's terms,
--       world.price_terms once a city, world.price_sides), read for every line in ONE statement. A hold is valued at the port she lies
--       in; a fleet at sea at the port she sails for. Where there is no such bid (no port, the city does not trade the good or refuses
--       it) the line is valued at what it cost (`value_by` 'paid'), and at 0 when the cost is not known ('none'). It is the board's
--       bid, not a sale's: no slide of a lot, no day's allowance, no tax on the profit, no captain's share.
--       A SHIP'S WORTH is her class's build price (public.ship_classes.build_cost: the design price of a new hull of her class; the
--       one price a hull has that is not asked of a yard). Decided by default, as data.
--       ONE AUTHORITY EACH: the hold's cap is public.ship_hold_capacity (once a hull), her cargo public.ship_cargo_tuns, her stores
--       public.stores_in_hold, the free room public.fleet_free_hold's own arithmetic; what was paid is public.fleet_cargo_basis and
--       player_storage.basis; Storage's cap and use are public.storage_cap and public.storage_used; her state is public.fleet_state.
--       It does NOT settle a voyage (world.fleets does, and is read after every press): a fleet whose arrival is due reads at sea
--       with an arrival in the past until the next world.fleets.
--   cmd.move_cargo(from_fleet, to_fleet, good, units)  (a client door; no player id; units null = all she carries). public.cargo_move_for
--     is the one body (server only). Both fleets are hers, both lie alongside (public.fleet_alongside: the rule STORE and TAKE ask) in
--     THE SAME port. Free, at once. The units go through THE ONE CARGO MOVERS (public.fleet_load into the taker, by the stowing rule,
--     so her hold's cap is the rule's; public.fleet_unload out of the giver) and what they cost goes with them (public.fleet_cargo_basis
--     of the giver, blended into the taker's as a TAKE blends it). As a TAKE, she takes what fits and the rest stays; nothing fits:
--     E_HOLD_FULL. Refused in plain sentences, nothing moved: E_SAME_FLEET, E_NO_SUCH_FLEET, E_NOT_DOCKED, E_NOT_SAME_PORT,
--     E_NO_SUCH_GOOD, E_NO_QTY, E_NO_CARGO, E_HOLD_FULL. One CARGO_MOVED event (from, to, port, good, qty, basis). The two fleets'
--     rows are held (FOR UPDATE, in id order) for the move, so an order of either waits its turn.
--   Between a fleet and a Storage the doors stay STORE and TAKE (cmd.do_store, cmd.do_take); a Storage is sold by cmd.sell_stored (0548).
-- NOT CHANGED: cmd.do_store, cmd.do_take, cmd.sell_stored, world.fleets, world.warehouse, any price, knob, grant or other function.
-- LOAD: world.cargo is one statement over her own rows (her fleets, ships, Storage lines by key; the market rows of her lines by key;
--   world.price_terms once a city she holds goods in). No quote, no walk of a lot; her captains are read only through
--   public.ship_hold_capacity (once a hull, as world.fleets reads it). Asked when the Cargo tab opens; no read on the beat calls it.
--   cmd.move_cargo is a press: two fleet rows held, her ships' cargo rewritten, one event.
-- THE HUNK (1: public.client_rpc_entry_points, the two rows; once in the live body, reverses). NEW: world.cargo (authenticated),
--   public.cargo_move_for (server only), cmd.move_cargo (authenticated).
-- ROWS: none. budget: no table, no cron job, no autovacuum or fillfactor change. -- retention: none.
-- LOCKS: CREATE FUNCTION x3, CREATE OR REPLACE x1. TIME: a second or two (the probe). BUDGET: statement_timeout 60 s, lock_timeout 5 s;
--   fails above 45 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED: nothing calls the two yet (the wrappers are in src/lib/rpc; no face reads them).
-- ROLLBACK (forward): a migration dropping the three functions and reversing the hunk (scripts/ops/harness/ux-cargo/rollback-0562.md).
-- SELF-ASSERT: the hunk once and reversing; no other function or knob moved; the read and the door authenticated alone, the body
--   server only, the read STABLE; THE PROBE (rolled back): a new company at Lisbon with two fleets, a cargo aboard and two lines in
--   Storage: the read's figures are the authorities' to the digit (bid, hold, Storage, purse, ships, the sum); a move carries the
--   units and their cost and conserves both; all = all; what does not fit stays; the refusals move nothing; a fleet at sea reads her
--   voyage and is refused; a stranger is refused; only the probe's own rows are counted.
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $m$
declare
  c_hunked constant text[] := array['public.client_rpc_entry_points()'];
  c_new    constant text[] := array['world.cargo()', 'public.cargo_move_for(uuid,uuid,uuid,uuid,numeric)', 'cmd.move_cargo(uuid,uuid,uuid,numeric)'];
  c_a      constant uuid := '00000000-0562-4000-8000-0000000000a1';
  c_b      constant uuid := '00000000-0562-4000-8000-0000000000b1';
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
  v_cul   text := (select p.culture from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_else  uuid;
  v_gx    public.goods%rowtype;
  v_gy    public.goods%rowtype;
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_fb    uuid;
  v_c     jsonb;
  v_c2    jsonb;
  v_r     jsonb;
  v_line  jsonb;
  v_fl    jsonb;
  v_st    jsonb;
  v_bid   numeric;
  v_free  numeric;
  v_fit   numeric;
  v_ms    numeric;
  v_t1    timestamptz;
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── 0. GUARD ──
  if to_regprocedure('public.fleet_load(uuid,text,numeric,numeric)') is null or to_regprocedure('public.fleet_unload(uuid,text,numeric)') is null
     or to_regprocedure('public.fleet_alongside(uuid)') is null or to_regprocedure('public.fleet_cargo_basis(uuid,text)') is null
     or to_regprocedure('public.fleet_free_hold(uuid)') is null or to_regprocedure('public.ship_hold_capacity(uuid)') is null
     or to_regprocedure('public.fleet_state(uuid)') is null or to_regprocedure('world.price_terms(uuid)') is null
     or to_regprocedure('world.price_sides(numeric,numeric,numeric,numeric)') is null or to_regprocedure('world.price(uuid,uuid)') is null
     or to_regprocedure('cmd.sell_stored(uuid,uuid,numeric,boolean)') is null
     or to_regprocedure('public.client_rpc_entry_points()') is null or v_lis is null then
    raise exception '0562 refuses: the cargo movers, the price, the Storage sale or Lisbon is not in this world';
  end if;
  if to_regprocedure('world.cargo()') is not null or to_regprocedure('cmd.move_cargo(uuid,uuid,uuid,numeric)') is not null
     or to_regprocedure('public.cargo_move_for(uuid,uuid,uuid,uuid,numeric)') is not null then
    raise exception '0562 refuses: its functions are already here';
  end if;

  -- ── 1. THE PRE-IMAGES ──
  create temp table pre_0562 (fn text primary key, def text) on commit drop;
  insert into pre_0562 select f, replace(pg_get_functiondef(f::regprocedure), E'\r', '') from unnest(c_hunked) f;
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
create function world.cargo()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0562: EVERYTHING SHE HOLDS, AND WHAT IT IS WORTH (the Cargo tab's one read; the caller's own company, no argument). Her purse; each
-- fleet with where she is, her hold and each good aboard; each city's Storage with each good; her ships' worth; Worth = coin + cargo +
-- storage + ships. A line's value is units x the city's bid NOW (world.price's bid: world.mid_from_terms on the market row,
-- world.price_terms once a city, world.price_sides), for every line in this ONE statement: a hold at the port she lies in, a fleet at
-- sea at the port she sails for; with no such bid, what the line cost (`value_by` 'paid'), or 0 when that is not known ('none'). It is
-- the board's bid: no slide of a lot, no day's allowance, no tax, no captain's share. A ship's worth is her class's build price.
-- The hold is public.ship_hold_capacity, public.ship_cargo_tuns and public.stores_in_hold once a hull (free room as
-- public.fleet_free_hold counts it); what was paid is public.fleet_cargo_basis and player_storage.basis; her state is
-- public.fleet_state. Settles no voyage; writes nothing.
declare
  v_player uuid := public.current_player_id();
  v_out    jsonb;
begin
  if v_player is null then
    raise exception 'E_NO_PLAYER: there is no company signed in' using errcode = 'P0001';
  end if;
  with
  fl as materialized (
    select f.id, f.name, f.status, f.port_id, f.created_at,
           public.fleet_state(f.id) as state, public.fleet_alongside(f.id) as alongside,
           v.origin_port_id, v.dest_port_id, v.departed_at, v.eta,
           coalesce(f.port_id, v.dest_port_id) as at_port   -- where her cargo is valued: where she lies, else where she sails for
      from public.fleets f
      left join public.voyages v on v.fleet_id = f.id and v.status = 'SAILING'
     where f.player_id = v_player),
  sh as materialized (
    select s.id, s.fleet_id, s.cargo, c.build_cost, h.cap,
           public.ship_cargo_tuns(s.id) as cargo_t, public.stores_in_hold(s.water_t + s.food_t) as stores_t
      from public.ships s
      join public.ship_classes c on c.id = s.class_id
     cross join lateral (select public.ship_hold_capacity(s.id) as cap offset 0) h   -- once a hull
     where s.player_id = v_player),
  hold as (
    select sh.fleet_id, count(*)::int as ships, coalesce(sum(sh.build_cost), 0) as ships_worth,
           coalesce(sum(sh.cap), 0) as cap, coalesce(sum(sh.cargo_t), 0) as cargo_t, coalesce(sum(sh.stores_t), 0) as stores_t,
           coalesce(sum(greatest(0, sh.cap - sh.cargo_t - sh.stores_t)), 0) as free   -- public.fleet_free_hold's own arithmetic
      from sh where sh.fleet_id is not null group by sh.fleet_id),
  aboard as (
    select sh.fleet_id, e.key as code, sum((e.value)::text::numeric) as qty
      from sh cross join lateral jsonb_each(sh.cargo) e
     where sh.fleet_id is not null and jsonb_typeof(e.value) = 'number' and (e.value)::text::numeric > 0
     group by sh.fleet_id, e.key),
  lines as materialized (
    select 'fleet'::text as kind, a.fleet_id as place, fl.at_port as port_id, g.id as good_id, a.qty,
           public.fleet_cargo_basis(a.fleet_id, a.code) as basis
      from aboard a
      join fl on fl.id = a.fleet_id
      join public.goods g on g.code = a.code
    union all
    select 'storage', ps.port_id, ps.port_id, ps.good_id, ps.qty, ps.basis
      from public.player_storage ps
     where ps.player_id = v_player and ps.qty > 0),
  pt as materialized (   -- what each quay adds to a mid, once a city
    select d.port_id, p.culture, p.dev_commerce, t.spread, t.tax, t.bid_factor
      from (select distinct l.port_id from lines l where l.port_id is not null) d
      join public.ports p on p.id = d.port_id
     cross join lateral world.price_terms(d.port_id) t),
  priced as materialized (
    select l.kind, l.place, l.good_id, l.qty, l.basis, g.code, g.name, g.category, g.bulk,
           case when pg.port_id is not null and pt.port_id is not null and not public.culture_refuses(pt.culture, g.culture_mask) then
             (world.price_sides(
                world.mid_from_terms(g.base_value * case when g.premium_port_id is null then 1 else (select public.premium_lift()) end,   -- world.mid_terms' own base
                                     pg.affinity, pg.demand, pg.haul, pg.glut, pg.stock_target, pg.stock, pg.drift, pg.season_mod, pt.dev_commerce,
                                     (select public.wc_num('price_elasticity')), (select public.wc_num('mid_dev_discount')),   -- the four knobs, each read once
                                     (select public.wc_num('price_band_lo')), (select public.wc_num('price_band_hi'))),
                pt.spread, pt.tax, pt.bid_factor)).bid end as bid
      from lines l
      join public.goods g on g.id = l.good_id
      left join pt on pt.port_id = l.port_id
      left join public.port_goods pg on pg.port_id = l.port_id and pg.good_id = l.good_id),
  valued as materialized (
    select p.kind, p.place, p.name,
           case when p.bid is not null then round(p.qty * p.bid) when p.basis is not null then round(p.qty * p.basis) else 0 end::bigint as value,
           case when p.basis is not null then round(p.qty * p.basis)::bigint end as cost,
           jsonb_build_object(
             'good_id', p.good_id, 'good', p.code, 'name', p.name, 'category', p.category, 'bulk', p.bulk,
             'qty', p.qty, 'tuns', round(p.qty * p.bulk, 2),
             'paid', round(p.basis, 2), 'cost', case when p.basis is not null then round(p.qty * p.basis)::bigint end,
             'bid', p.bid,
             'value', case when p.bid is not null then round(p.qty * p.bid) when p.basis is not null then round(p.qty * p.basis) else 0 end::bigint,
             'value_by', case when p.bid is not null then 'bid' when p.basis is not null then 'paid' else 'none' end) as line
      from priced p),
  byplace as (
    select v.kind, v.place, coalesce(sum(v.value), 0)::bigint as value, coalesce(sum(v.cost), 0)::bigint as cost,
           jsonb_agg(v.line order by v.name) as goods
      from valued v group by v.kind, v.place),
  fleets_out as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', fl.id, 'name', fl.name, 'status', fl.status, 'state', fl.state, 'alongside', fl.alongside,
             'port', case when fl.port_id is not null then (select jsonb_build_object('id', p.id, 'code', p.code, 'name', p.name) from public.ports p where p.id = fl.port_id) end,
             'voyage', case when fl.eta is not null then jsonb_build_object(
                 'from', (select jsonb_build_object('id', p.id, 'code', p.code, 'name', p.name) from public.ports p where p.id = fl.origin_port_id),
                 'to', (select jsonb_build_object('id', p.id, 'code', p.code, 'name', p.name) from public.ports p where p.id = fl.dest_port_id),
                 'departed_at', fl.departed_at, 'eta', fl.eta) end,
             'valued_at', (select p.code from public.ports p where p.id = fl.at_port),
             'hold', jsonb_build_object('cap', coalesce(h.cap, 0), 'cargo', coalesce(h.cargo_t, 0), 'stores', coalesce(h.stores_t, 0), 'free', coalesce(h.free, 0)),
             'ships', coalesce(h.ships, 0), 'ships_worth', round(coalesce(h.ships_worth, 0))::bigint,
             'cost', coalesce(b.cost, 0), 'value', coalesce(b.value, 0),
             'goods', coalesce(b.goods, '[]'::jsonb)) order by fl.created_at, fl.name, fl.id), '[]'::jsonb) as j
      from fl
      left join hold h on h.fleet_id = fl.id
      left join byplace b on b.kind = 'fleet' and b.place = fl.id),
  storage_out as (
    select coalesce(jsonb_agg(jsonb_build_object(
             'port_id', p.id, 'port', p.code, 'name', p.name,
             'cap', public.storage_cap(p.id), 'used', public.storage_used(v_player, p.id),
             'cost', b.cost, 'value', b.value, 'goods', b.goods) order by p.name, p.id), '[]'::jsonb) as j
      from byplace b join public.ports p on p.id = b.place
     where b.kind = 'storage'),
  w as (
    select coalesce((select pl.ducats from public.players pl where pl.id = v_player), 0)::bigint as coin,
           coalesce((select sum(b.value) from byplace b where b.kind = 'fleet'), 0)::bigint as cargo,
           coalesce((select sum(b.value) from byplace b where b.kind = 'storage'), 0)::bigint as storage,
           round(coalesce((select sum(sh.build_cost) from sh), 0))::bigint as ships)
  select jsonb_build_object(
           'at', now(),
           'worth', jsonb_build_object('coin', w.coin, 'cargo', w.cargo, 'storage', w.storage, 'ships', w.ships,
                                       'total', w.coin + w.cargo + w.storage + w.ships),
           'fleets', (select fo.j from fleets_out fo),
           'storage', (select so.j from storage_out so))
    into v_out
    from w;
  return v_out;
end
$body$
  $f$;

  execute $f$
create function public.cargo_move_for(p_player uuid, p_from uuid, p_to uuid, p_good uuid, p_qty numeric)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0562: THE ONE BODY OF A MOVE OF CARGO BETWEEN TWO FLEETS (server only; cmd.move_cargo is the door). Company p_player's fleet p_from
-- hands p_qty units of p_good (null: all she carries) to her fleet p_to. Both lie alongside (public.fleet_alongside: the rule STORE
-- and TAKE ask) in THE SAME port. Free, at once. The units go through the one cargo movers: public.fleet_load into the taker (the
-- stowing rule, so her hold's cap is the rule's; what the units cost, public.fleet_cargo_basis of the giver, is blended into hers)
-- and public.fleet_unload out of the giver. As a TAKE: she takes what fits and the rest stays; nothing fits: E_HOLD_FULL. The two
-- fleets' rows are held in id order, so an order of either waits. Raises E_ refusals; answers what moved.
declare
  f1      public.fleets%rowtype;
  f2      public.fleets%rowtype;
  g       public.goods%rowtype;
  v_have  numeric;
  v_qty   numeric;
  v_basis numeric;
  v_took  numeric;
  v_free  numeric;
begin
  if p_player is null or coalesce((select pl.is_npc from public.players pl where pl.id = p_player), true) then
    raise exception 'E_NO_HOUSE: found a house first' using errcode = 'P0001';
  end if;
  if p_from is null or p_to is null then
    raise exception 'E_NO_SUCH_FLEET: that fleet is not yours' using errcode = 'P0001';
  end if;
  if p_from = p_to then
    raise exception 'E_SAME_FLEET: choose two different fleets' using errcode = 'P0001';
  end if;
  -- BOTH HELD, in id order (two moves the other way round never wait on each other)
  perform 1 from public.fleets f where f.id in (p_from, p_to) and f.player_id = p_player order by f.id for update;
  select * into f1 from public.fleets f where f.id = p_from and f.player_id = p_player;
  select * into f2 from public.fleets f where f.id = p_to and f.player_id = p_player;
  if f1.id is null or f2.id is null then
    raise exception 'E_NO_SUCH_FLEET: that fleet is not yours' using errcode = 'P0001';
  end if;
  if not public.fleet_alongside(f1.id) then
    raise exception 'E_NOT_DOCKED: % is not in port: cargo moves between two fleets lying in one port', f1.name using errcode = 'P0001';
  end if;
  if not public.fleet_alongside(f2.id) then
    raise exception 'E_NOT_DOCKED: % is not in port: cargo moves between two fleets lying in one port', f2.name using errcode = 'P0001';
  end if;
  if f1.port_id is distinct from f2.port_id then
    raise exception 'E_NOT_SAME_PORT: % lies in % and % in %: cargo moves between two fleets lying in one port',
      f1.name, (select p.name from public.ports p where p.id = f1.port_id),
      f2.name, (select p.name from public.ports p where p.id = f2.port_id) using errcode = 'P0001';
  end if;
  select * into g from public.goods where id = p_good;
  if g.id is null then
    raise exception 'E_NO_SUCH_GOOD: nothing is called that' using errcode = 'P0001';
  end if;
  if p_qty is not null and p_qty <= 0 then
    raise exception 'E_NO_QTY: nothing is moved' using errcode = 'P0001';
  end if;
  v_have := public.fleet_cargo_qty(f1.id, g.code);
  if v_have <= 0 then
    raise exception 'E_NO_CARGO: % carries no %', f1.name, g.name using errcode = 'P0001';
  end if;
  v_qty := least(coalesce(p_qty, v_have), v_have);

  -- THE ONE CARGO MOVERS. Nothing here writes ships.cargo. What the units cost goes with them (0081), blended into the taker's.
  v_basis := public.fleet_cargo_basis(f1.id, g.code);
  v_free  := public.fleet_free_hold(f2.id);
  v_took  := public.fleet_load(f2.id, g.code, v_qty, v_basis);
  if v_took <= 0 then
    perform cmd.refuse('E_HOLD_FULL', format('%s has no room for %s', f2.name, g.name),
      cmd.figures(greatest(v_free, 0), round(v_qty * g.bulk, 2), 't'));
  end if;
  if public.fleet_unload(f1.id, g.code, v_took) <> v_took then
    raise exception 'E_NO_CARGO: % carries no %', f1.name, g.name using errcode = 'P0001';
  end if;

  perform public.emit_event(p_player, 'CARGO_MOVED', jsonb_build_object(
    'from', f1.name, 'to', f2.name, 'port', (select p.code from public.ports p where p.id = f1.port_id),
    'good', g.name, 'qty', v_took, 'basis', v_basis));

  return jsonb_build_object('good', g.code, 'from', f1.id, 'to', f2.id,
                            'port', (select p.code from public.ports p where p.id = f1.port_id),
                            'asked', v_qty, 'qty', v_took, 'basis', v_basis,
                            'left', public.fleet_cargo_qty(f1.id, g.code),
                            'aboard', public.fleet_cargo_qty(f2.id, g.code),
                            'from_free', public.fleet_free_hold(f1.id), 'to_free', public.fleet_free_hold(f2.id));
end
$body$
  $f$;

  execute $f$
create function cmd.move_cargo(p_from uuid, p_to uuid, p_good uuid, p_qty numeric default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $body$
-- 0562: CARGO FROM ONE OF HER FLEETS TO ANOTHER, IN ONE PORT (a client door; her own fleets, no player id taken). Free, at once.
-- public.cargo_move_for is the one body. p_qty null: all she carries of it. Both fleets are brought up to date first (voyage.settle,
-- as cmd.issue does before it judges an order). Moved: {ok, result}. Refused (the move's own E_ code and sentence; nothing moved):
-- {ok false, error_code, error_message, figures, fixes}.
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
  if not exists (select 1 from public.fleets f where f.id = p_from and f.player_id = v_player)
     or not exists (select 1 from public.fleets f where f.id = p_to and f.player_id = v_player) then
    return jsonb_build_object('ok', false, 'error_code', 'E_NO_SUCH_FLEET', 'error_message', 'That fleet is not yours.', 'fixes', '[]'::jsonb);
  end if;
  perform voyage.settle(p_from);
  if p_to <> p_from then
    perform voyage.settle(p_to);
  end if;
  begin
    v_res := public.cargo_move_for(v_player, p_from, p_to, p_good, p_qty);
  exception when others then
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

  execute 'revoke all on function world.cargo() from public, anon';
  execute 'grant execute on function world.cargo() to authenticated';
  execute 'revoke all on function public.cargo_move_for(uuid,uuid,uuid,uuid,numeric) from public, anon, authenticated, service_role';
  execute 'revoke all on function cmd.move_cargo(uuid,uuid,uuid,numeric) from public, anon';
  execute 'grant execute on function cmd.move_cargo(uuid,uuid,uuid,numeric) to authenticated';
  comment on function world.cargo() is
    '0562: everything the caller''s company holds (each fleet''s hold, each city''s Storage) with its value at the city''s bid, her ships'' worth and Worth. A read; one statement.';
  comment on function public.cargo_move_for(uuid,uuid,uuid,uuid,numeric) is
    '0562: cargo from one fleet of a company to another lying in the same port (free, at once; the cost goes with the units). Server only: cmd.move_cargo is the door.';
  comment on function cmd.move_cargo(uuid,uuid,uuid,numeric) is
    '0562: move cargo between two of her fleets lying in one port (units null = all; she takes what fits). Client door.';

  -- ── 3. THE HUNK ──
  create temp table hunks_0562 (fn text, ord int, old text, new text) on commit drop;
  insert into hunks_0562 values
  ('public.client_rpc_entry_points()', 1,
$h$      ('cmd',         'sell_stored',           'uuid, uuid, numeric, boolean'),$h$,
$h$      ('cmd',         'sell_stored',           'uuid, uuid, numeric, boolean'),
      -- 0562: everything she holds with its worth (a read), and cargo between two of her fleets in one port
      ('world',       'cargo',                 ''),
      ('cmd',         'move_cargo',            'uuid, uuid, uuid, numeric'),$h$);

  for x in select distinct h.fn from hunks_0562 h loop
    v_pre := (select p.def from pre_0562 p where p.fn = x.fn);
    v_def := v_pre;
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0562 h where h.fn = x.fn order by h.ord loop
      if (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old) <> 1 then
        raise exception '0562 self-assert FAIL: hunk % of % occurs % time(s), not once: the deployed body is not what this file was written against', v_n, x.fn,
          (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
      end if;
      v_def := replace(v_def, v_old, v_new);
    end loop;
    execute v_def;
    v_def := replace(pg_get_functiondef(x.fn::regprocedure), E'\r', '');
    for v_old, v_new, v_n in select h.old, h.new, h.ord from hunks_0562 h where h.fn = x.fn order by h.ord desc loop
      if (length(v_def) - length(replace(v_def, v_new, ''))) / length(v_new) <> 1 then
        raise exception '0562 self-assert FAIL: hunk % of % is not in the new body once', v_n, x.fn;
      end if;
      v_def := replace(v_def, v_new, v_old);
    end loop;
    if v_def <> v_pre then
      raise exception '0562 self-assert FAIL: % does not reverse to its pre-image', x.fn;
    end if;
  end loop;

  -- ── 4. THE PROBE (rolled back): a company at Lisbon with two fleets, a cargo aboard and two lines in Storage ──
  begin
    select g.* into v_gx from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
     where not public.culture_refuses(v_cul, g.culture_mask) order by (g.code = 'coal') desc, g.code limit 1;
    select g.* into v_gy from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
     where g.id <> v_gx.id and not public.culture_refuses(v_cul, g.culture_mask) order by g.code limit 1;
    select p.id into v_else from public.ports p where p.kind = 'HARBOUR' and p.id <> v_lis order by p.code limit 1;
    if v_gx.id is null or v_gy.id is null or v_else is null then
      raise exception '0562 self-assert FAIL: Lisbon trades no two goods the probe can hold, or there is no second harbour';
    end if;
    v_a := public.new_house(c_a, 'Casa Carga 0562', 'PRT');
    v_b := public.new_house(c_b, 'Casa Alheia 0562', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    -- a second fleet of hers in the same port: her first, copied with its hull
    insert into public.fleets
    select (jsonb_populate_record(null::public.fleets, to_jsonb(f) || jsonb_build_object('id', gen_random_uuid(), 'name', 'Segunda 0562', 'version', 1))).*
      from public.fleets f where f.id = v_fa;
    select f.id into v_fb from public.fleets f where f.player_id = v_a and f.name = 'Segunda 0562';
    insert into public.ships
    select (jsonb_populate_record(null::public.ships, to_jsonb(s) || jsonb_build_object('id', gen_random_uuid(), 'name', 'Nau 0562', 'fleet_id', v_fb))).*
      from public.ships s where s.fleet_id = v_fa;
    if public.fleet_load(v_fa, v_gx.code, 20, 7) <> 20 then
      raise exception '0562 self-assert FAIL: the probe''s hold did not take 20';
    end if;
    perform public.storage_put(v_a, v_lis, v_gy.id, 5, 9);
    perform public.storage_put(v_a, v_lis, v_gx.id, 30, 0);

    -- (a) THE READ: every figure is its authority's, to the digit
    perform cmd.assume_identity(c_a);
    v_t1 := clock_timestamp();
    v_c := world.cargo();
    v_ms := round(extract(epoch from clock_timestamp() - v_t1) * 1000);
    select e into v_fl from jsonb_array_elements(v_c->'fleets') e where e->>'id' = v_fa::text;
    select e into v_line from jsonb_array_elements(v_fl->'goods') e where e->>'good' = v_gx.code;
    select b.bid into v_bid from world.price(v_lis, v_gx.id) b;
    if jsonb_array_length(v_c->'fleets') <> 2 or v_fl is null or v_line is null
       or (v_line->>'qty')::numeric <> 20 or (v_line->>'paid')::numeric <> 7 or (v_line->>'cost')::numeric <> 140
       or (v_line->>'good_id')::uuid <> v_gx.id or v_line->>'value_by' <> 'bid'
       or (v_line->>'bid')::numeric is distinct from v_bid or (v_line->>'value')::numeric <> round(20 * v_bid)
       or (v_fl->>'value')::numeric <> round(20 * v_bid) or (v_fl->>'cost')::numeric <> 140
       or v_fl->>'state' is distinct from public.fleet_state(v_fa) or (v_fl->>'alongside')::boolean is not true
       or v_fl #>> '{port,code}' <> 'LIS' or v_fl->>'valued_at' <> 'LIS' or v_fl->'voyage' <> 'null'::jsonb
       or (v_fl #>> '{hold,free}')::numeric <> public.fleet_free_hold(v_fa)
       or (v_fl #>> '{hold,cap}')::numeric <> (select sum(public.ship_hold_capacity(s.id)) from public.ships s where s.fleet_id = v_fa)
       or (v_fl #>> '{hold,cargo}')::numeric <> 20 * v_gx.bulk
       or (v_fl->>'ships')::int <> 1 then
      raise exception '0562 self-assert FAIL: the read of her hold is not the authorities'': % (bid %)', v_fl, v_bid;
    end if;
    select e into v_st from jsonb_array_elements(v_c->'storage') e where e->>'port' = 'LIS';
    select e into v_line from jsonb_array_elements(v_st->'goods') e where e->>'good' = v_gy.code;
    if jsonb_array_length(v_c->'storage') <> 1 or v_st is null or v_line is null or jsonb_array_length(v_st->'goods') <> 2
       or (v_line->>'qty')::numeric <> 5 or (v_line->>'paid')::numeric <> 9 or (v_line->>'cost')::numeric <> 45
       or (v_line->>'bid')::numeric is distinct from (select b.bid from world.price(v_lis, v_gy.id) b)
       or (v_line->>'value')::numeric <> round(5 * (select b.bid from world.price(v_lis, v_gy.id) b))
       or (v_st->>'value')::numeric <> round(5 * (select b.bid from world.price(v_lis, v_gy.id) b)) + round(30 * v_bid)
       or (v_st->>'cost')::numeric <> 45
       or (v_st->>'cap')::numeric <> public.storage_cap(v_lis) or (v_st->>'used')::numeric <> public.storage_used(v_a, v_lis) then
      raise exception '0562 self-assert FAIL: the read of her Storage is not the authorities'': %', v_st;
    end if;
    if (v_c #>> '{worth,coin}')::bigint <> (select pl.ducats from public.players pl where pl.id = v_a)
       or (v_c #>> '{worth,cargo}')::bigint <> (v_fl->>'value')::bigint
       or (v_c #>> '{worth,storage}')::bigint <> (v_st->>'value')::bigint
       or (v_c #>> '{worth,ships}')::numeric <> (select sum(k.build_cost) from public.ships s join public.ship_classes k on k.id = s.class_id where s.player_id = v_a)
       or (v_c #>> '{worth,ships}')::bigint <= 0
       or (v_c #>> '{worth,total}')::bigint <> (v_c #>> '{worth,coin}')::bigint + (v_c #>> '{worth,cargo}')::bigint
                                               + (v_c #>> '{worth,storage}')::bigint + (v_c #>> '{worth,ships}')::bigint then
      raise exception '0562 self-assert FAIL: Worth is not coin + cargo + storage + ships: %', v_c->'worth';
    end if;

    -- (b) A MOVE: the units and their cost go over, both are conserved, one event
    v_r := cmd.move_cargo(v_fa, v_fb, v_gx.id, 8);
    if (v_r->>'ok')::boolean is not true or (v_r #>> '{result,qty}')::numeric <> 8 or (v_r #>> '{result,left}')::numeric <> 12
       or (v_r #>> '{result,aboard}')::numeric <> 8
       or public.fleet_cargo_qty(v_fa, v_gx.code) <> 12 or public.fleet_cargo_qty(v_fb, v_gx.code) <> 8
       or public.fleet_cargo_basis(v_fa, v_gx.code) <> 7 or public.fleet_cargo_basis(v_fb, v_gx.code) <> 7
       or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'CARGO_MOVED') <> 1
       or (select pl.ducats from public.players pl where pl.id = v_a) <> (v_c #>> '{worth,coin}')::bigint then
      raise exception '0562 self-assert FAIL: a move of 8 did not carry the units and their cost, or it cost coin: %', v_r;
    end if;
    -- the read after it: the same cargo worth in two holds
    v_c2 := world.cargo();
    if (v_c2 #>> '{worth,cargo}')::bigint not between (v_c #>> '{worth,cargo}')::bigint - 1 and (v_c #>> '{worth,cargo}')::bigint + 1
       or (v_c2 #>> '{worth,total}')::bigint not between (v_c #>> '{worth,total}')::bigint - 1 and (v_c #>> '{worth,total}')::bigint + 1 then
      raise exception '0562 self-assert FAIL: a move changed her Worth: % -> %', v_c->'worth', v_c2->'worth';
    end if;
    -- (c) no count = all she carries
    v_r := cmd.move_cargo(v_fa, v_fb, v_gx.id, null);
    if (v_r->>'ok')::boolean is not true or (v_r #>> '{result,qty}')::numeric <> 12
       or public.fleet_cargo_qty(v_fa, v_gx.code) <> 0 or public.fleet_cargo_qty(v_fb, v_gx.code) <> 20
       or exists (select 1 from public.ships s where s.fleet_id = v_fa and (s.cargo ? v_gx.code or s.cargo_basis ? v_gx.code)) then
      raise exception '0562 self-assert FAIL: all of it did not move: %', v_r;
    end if;
    -- (d) the refusals move nothing: none carried, the same fleet, a stranger, a fleet not hers
    v_r := cmd.move_cargo(v_fa, v_fb, v_gx.id, 1);
    if v_r->>'error_code' is distinct from 'E_NO_CARGO' then
      raise exception '0562 self-assert FAIL: an empty hold was not refused E_NO_CARGO: %', v_r;
    end if;
    v_r := cmd.move_cargo(v_fb, v_fb, v_gx.id, 1);
    if v_r->>'error_code' is distinct from 'E_SAME_FLEET' then
      raise exception '0562 self-assert FAIL: a fleet to herself was not refused E_SAME_FLEET: %', v_r;
    end if;
    perform cmd.assume_identity(c_b);
    v_r := cmd.move_cargo(v_fb, (select f.id from public.fleets f where f.player_id = v_b), v_gx.id, 1);
    if v_r->>'error_code' is distinct from 'E_NO_SUCH_FLEET' or public.fleet_cargo_qty(v_fb, v_gx.code) <> 20 then
      raise exception '0562 self-assert FAIL: a stranger moved her cargo: %', v_r;
    end if;
    if jsonb_array_length(world.cargo()->'fleets') <> 1 or world.cargo() #>> '{worth,cargo}' <> '0' then
      raise exception '0562 self-assert FAIL: a stranger''s read holds another company''s cargo: %', world.cargo();
    end if;
    perform cmd.assume_identity(c_a);
    -- (e) what does not fit stays: her hold is filled but for one unit's room, then more is asked
    perform public.fleet_load(v_fa, v_gy.code, 1000000, 1);
    perform public.fleet_unload(v_fa, v_gy.code, 1);
    v_free := public.fleet_free_hold(v_fa);
    v_fit  := floor(v_free / v_gx.bulk);
    v_r := cmd.move_cargo(v_fb, v_fa, v_gx.id, 20);
    if v_fit >= 1 and v_fit < 20 then
      if (v_r->>'ok')::boolean is not true or (v_r #>> '{result,qty}')::numeric <> v_fit or (v_r #>> '{result,asked}')::numeric <> 20
         or public.fleet_cargo_qty(v_fb, v_gx.code) <> 20 - v_fit or public.fleet_cargo_qty(v_fa, v_gx.code) <> v_fit then
        raise exception '0562 self-assert FAIL: a hold with room for % did not take exactly that: %', v_fit, v_r;
      end if;
      v_r := cmd.move_cargo(v_fb, v_fa, v_gx.id, 5);
    end if;
    if public.fleet_free_hold(v_fa) < v_gx.bulk
       and (v_r->>'error_code' is distinct from 'E_HOLD_FULL' or public.fleet_cargo_qty(v_fb, v_gx.code) + public.fleet_cargo_qty(v_fa, v_gx.code) <> 20
            or exists (select 1 from public.ships s where s.fleet_id = v_fa and public.ship_cargo_tuns(s.id) > public.ship_hold_capacity(s.id))) then
      raise exception '0562 self-assert FAIL: a full hold was not refused E_HOLD_FULL, or a hold was filled over its cap: %', v_r;
    end if;
    -- (f) a fleet at sea reads her voyage and is refused; two ports are refused
    update public.fleets f set status = 'SAILING', port_id = null where f.id = v_fb;
    insert into public.voyages (fleet_id, player_id, path, total_nm, speed_profile, departed_at, eta, status, origin_port_id, dest_port_id)
    values (v_fb, v_a, '[]'::jsonb, 100, '{}'::jsonb, now() - interval '1 minute', now() + interval '1 hour', 'SAILING', v_lis, v_else);
    select e into v_fl from jsonb_array_elements(world.cargo()->'fleets') e where e->>'id' = v_fb::text;
    if v_fl->'port' <> 'null'::jsonb or v_fl #>> '{voyage,from,code}' <> 'LIS'
       or v_fl #>> '{voyage,to,code}' <> (select p.code from public.ports p where p.id = v_else)
       or (v_fl #>> '{voyage,eta}')::timestamptz <= now() or (v_fl->>'alongside')::boolean is not false
       or v_fl->>'state' is distinct from public.fleet_state(v_fb)
       or v_fl->>'valued_at' <> (select p.code from public.ports p where p.id = v_else) then
      raise exception '0562 self-assert FAIL: a fleet at sea does not read her voyage: %', v_fl;
    end if;
    update public.voyages v set status = 'ARRIVED' where v.fleet_id = v_fb;   -- no arrival is due while the door looks (it settles first)
    v_r := cmd.move_cargo(v_fb, v_fa, v_gx.id, 1);
    if v_r->>'error_code' is distinct from 'E_NOT_DOCKED' then
      raise exception '0562 self-assert FAIL: a fleet at sea was not refused E_NOT_DOCKED: %', v_r;
    end if;
    update public.fleets f set status = 'DOCKED', port_id = v_else where f.id = v_fb;
    v_r := cmd.move_cargo(v_fb, v_fa, v_gx.id, 1);
    if v_r->>'error_code' is distinct from 'E_NOT_SAME_PORT' then
      raise exception '0562 self-assert FAIL: two ports were not refused E_NOT_SAME_PORT: %', v_r;
    end if;
    v_note := format('her hold of 20 at 7 read at Lisbon''s bid %s (value %s), Storage of two lines, Worth %s = coin + cargo + storage + ships (read in %s ms); 8 moved with their cost, then all; a hold with room for %s took that and no more; empty, herself, a stranger, at sea and two ports refused',
                     v_bid, round(20 * v_bid), v_c #>> '{worth,total}', v_ms, v_fit);
    raise exception using errcode = 'ZX562', message = 'PROBE_ROLLBACK_0562';
  exception when sqlstate 'ZX562' then
    v_lived := true;
  end;
  if not v_lived or exists (select 1 from public.players p where p.company_name in ('Casa Carga 0562', 'Casa Alheia 0562')) then
    raise exception '0562 self-assert FAIL: the probe did not run to its end, or left something behind';
  end if;

  -- ── 5. THE SELF-ASSERT: the catalog, the grants, the knobs ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))
         and p.oid <> all (array(select u.q::regprocedure::oid from unnest(c_new) u(q)))) <> v_fn_before then
    raise exception '0562 self-assert FAIL: another function moved';
  end if;
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || coalesce(p.proacl::text, '') || ':' || p.provolatile::text || p.prosecdef::text || coalesce(p.proconfig::text, '') || ':' || p.proowner::text, ',' order by p.oid::regprocedure::text))
        from pg_proc p where p.oid = any (array(select u.q::regprocedure::oid from unnest(c_hunked) u(q)))) <> v_meta then
    raise exception '0562 self-assert FAIL: the grants, volatility, definer, search path or owner of the cut body moved';
  end if;
  if has_function_privilege('anon', 'cmd.move_cargo(uuid,uuid,uuid,numeric)', 'execute')
     or not has_function_privilege('authenticated', 'cmd.move_cargo(uuid,uuid,uuid,numeric)', 'execute')
     or has_function_privilege('anon', 'world.cargo()', 'execute')
     or not has_function_privilege('authenticated', 'world.cargo()', 'execute')
     or has_function_privilege('authenticated', 'public.cargo_move_for(uuid,uuid,uuid,uuid,numeric)', 'execute')
     or has_function_privilege('anon', 'public.cargo_move_for(uuid,uuid,uuid,uuid,numeric)', 'execute')
     or has_function_privilege('service_role', 'public.cargo_move_for(uuid,uuid,uuid,uuid,numeric)', 'execute') then
    raise exception '0562 self-assert FAIL: the read and the door are not authenticated alone, or the body is not server only';
  end if;
  if (select p.provolatile from pg_proc p where p.oid = 'world.cargo()'::regprocedure) <> 's' then
    raise exception '0562 self-assert FAIL: world.cargo is not STABLE';
  end if;
  if (select count(*) from public.client_rpc_entry_points() e
       where (e.schema_name, e.function_name) in (('world', 'cargo'), ('cmd', 'move_cargo')) and e.fn is not null) <> 2 then
    raise exception '0562 self-assert FAIL: the read and the door are not among the client''s entry points';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) <> v_cfg_before then
    raise exception '0562 self-assert FAIL: a knob moved';
  end if;
  if clock_timestamp() - v_t0 > interval '45 seconds' then
    raise exception '0562 self-assert FAIL: the file took % (budget 45 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0562 self-assert ok: CARGO IS READ ONCE, AND MOVES BETWEEN TWO FLEETS IN ONE PORT. One hunk once and reversing (public.client_rpc_entry_points); three functions new; no other function, grant or knob moved. Probe: %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
  drop table hunks_0562;
  drop table pre_0562;
end $m$;
