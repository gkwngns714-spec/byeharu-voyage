-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- 0560 - A FLEET SAYS WHAT HER HOLD SELLS FOR  (one small read, world.fleet_hold(fleet): every good aboard her own fleet with its units,
--        what she paid, and what selling it would fetch at the harbour it is bound for, at that harbour's price now. No switch: a read
--        that changes no play; her sheet on HQ asks it once when it opens)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- THE OWNER, 2026-12-07 (row 404): "when i press gaviota, my fleet in hq below party, i want to see what i have in ship (quantity), how
--   much it bought, and how much it will sell. where it is and where it is heading."
-- WHY A READ: her fleet's sheet already has her cargo, what she paid a unit (world.fleets `cargo_basis`), where she lies, where she is
--   bound and her job (world.fleets, world.workers). It has NO sale: world.workers asks no quote, world.actions prices a run only from
--   the harbour she lies in, and world.good_board prices one good at every city (seconds on prod). So under way the sheet left the sale
--   out (#939's report). This read is the one missing figure, for all her goods at once, each at ONE harbour.
-- WHAT (DECIDED BY DEFAULT; the owner may reverse any of it).
--   world.fleet_hold(fleet) (STABLE; no player id: her own fleet). Signed out, or not her fleet: {"fleet": null, "cargo": []}. Else
--   {fleet, now, cargo: [row]}, a row a good aboard, by the good's code:
--     good, units   the good's code and the units of it in her ships
--     paid_each     what she paid a unit (public.fleet_cargo_basis, to two places, as world.fleets serves it); absent when unknown; 0
--                   for goods that were not bought (a Land haul, spoils)
--     paid          round(that x units), cmd.do_sell's own `cost` for a sale of all of it; absent when unknown
--     sell_at, by   the harbour it is sold at (a port CODE) and how that is known:
--                     order   her queue holds a SELL of this good: the harbour of the last SAIL before it (none: where she is bound,
--                             or lies)
--                     job     her standing job is a fixed run of this good that ends in a sale: the job's sell harbour
--                     bound   she is under way: her destination
--                     here    she lies in a harbour: that harbour
--                   Both absent when no harbour is known, or that harbour does not trade the good.
--     sale_each, sale   world.quote(that harbour, the good, all her units, 'sell', her fleet): the average a unit and the total, at the
--                   harbour's stock and price NOW. It is the same function cmd.do_sell pays by. NOT A PROMISE: the price moves before
--                   she arrives; the day's allowance and the city's purse may cut a real sale short; neither is judged here.
--     tax           public.profit_tax on (sale - paid), her own rate there; absent when her cost is unknown
--     profit        sale - paid - tax. The trip's wages and dock fee are not in it (they belong to the trip, not to a good).
-- ONE AUTHORITY EACH: the price, world.quote; her cost, public.fleet_cargo_basis; the tax, public.profit_tax. Nothing is priced here.
-- NOT CHANGED: every other function (asserted), every table, every knob, every price. Nothing is written.
-- LOAD (expected extra rows a minute): none written. One call when a fleet's sheet opens on HQ (and once more when her hold or her place
--   changes while it stands); never on the beat. A call reads her fleet, her ships, her queue, her job and her voyage by their keys and
--   asks ONE world.quote a good aboard (a 10-unit step each: 90 steps for 900 units). A fleet carries a handful of goods.
--   -- retention: none (no table)
--   -- budget: no table, no cron job, no autovacuum or fillfactor change
-- LOCKS: CREATE FUNCTION x1, CREATE OR REPLACE x1 by one hunk (public.client_rpc_entry_points: the register). TIME: under a second.
--   BUDGET: statement_timeout 60 s, lock_timeout 5 s; fails above 30 s.
-- THIS NEEDS A db push BEFORE ITS CLIENT IS MERGED: until the push lands the read is refused and her sheet draws her cargo with what she
--   paid and no sale, as before.
-- ROLLBACK (forward, owner only): scripts/ops/harness/fleet-sheet/rollback-0560.md (drop the function, reverse the one hunk). The client
--   needs no change first.
-- SELF-ASSERT: the hunk once and reversing; no other function moved; the register's grants, volatility, definer, search path and owner
--   unmoved; no knob moved; the read STABLE, registered, authenticated alone. THE PROBE (rolled back; one transaction): signed out and a
--   fleet not hers answer nothing; docked, each good is quoted where she lies, to the coin of world.quote and of cmd.do_sell's own dry
--   sale; goods not bought say paid 0; goods of unknown cost say no paid and no profit; a fixed job names its sell harbour for its good;
--   a queued SELL names the harbour of the SAIL before it; under way the rest is quoted at her destination. Proof 263 plays the rest.
-- VERSION: 0560 (0555-0559 are other open PRs'; the one hunk here adds a line after the register's 0348 row and touches no line of theirs).
-- news: none (her fleet's sheet on HQ says it; a player sees the sheet, not an update)
-- ══════════════════════════════════════════════════════════════════════════════════════════════════════════════

set local statement_timeout = '60s';
set local lock_timeout = '5s';

-- ── 0. GUARD, AND THE PRE-IMAGE (every function this file does not hunk or create: it must not move) ──
do $g$
begin
  if to_regprocedure('world.fleet_hold(uuid)') is not null then
    raise exception '0560 refuses: it has been applied once';
  end if;
  if to_regprocedure('world.quote(uuid,uuid,numeric,text,numeric,uuid)') is null or to_regprocedure('public.fleet_cargo_basis(uuid,text)') is null
     or to_regprocedure('public.profit_tax(uuid,numeric,uuid)') is null or to_regprocedure('public.culture_refuses(text,text[])') is null
     or to_regprocedure('public.client_rpc_entry_points()') is null or to_regprocedure('public.current_player_id()') is null
     or to_regclass('public.fleet_jobs') is null or to_regclass('public.orders') is null or to_regclass('public.voyages') is null then
    raise exception '0560 refuses: 0022, 0081, 0122 or 0481 is not in this world';
  end if;
  create temp table pre_0560 on commit drop as
    select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text)) as fns,
           (select md5(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text)
              from pg_proc q where q.oid = 'public.client_rpc_entry_points()'::regprocedure) as meta,
           (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c) as cfg
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
       and p.oid <> 'public.client_rpc_entry_points()'::regprocedure;
end
$g$;

-- ── 1. THE READ ──
create function world.fleet_hold(p_fleet uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $body$
-- 0560: WHAT HER HOLD SELLS FOR (owner row 404; her fleet's sheet on HQ, asked once when it opens). Signed out or not her fleet:
-- {"fleet": null, "cargo": []}. Else {fleet, now, cargo: [{good, units, paid_each, paid, sell_at, by, sale_each, sale, tax, profit}]}, a
-- row a good aboard by its code; a key not known is absent.
--   paid_each, paid   public.fleet_cargo_basis (to two places) and round(it x units), cmd.do_sell's own cost; 0: not bought
--   sell_at, by       the harbour it is sold at: order (her queued SELL of it: the harbour of the SAIL before it, else where she is bound
--                     or lies), job (her fixed job's sell harbour, for the job's good), bound (her destination), here (where she lies)
--   sale_each, sale   world.quote there for all her units, at the harbour's stock and price now (the price cmd.do_sell pays by); the
--                     day's allowance and the city's purse are not judged
--   tax, profit       public.profit_tax on sale - paid at her rate there; profit = sale - paid - tax (no wages, no dock fee)
-- Writes nothing; prices nothing itself.
declare
  v_me    uuid := public.current_player_id();
  f       public.fleets%rowtype;
  j       public.fleet_jobs%rowtype;
  v_bound uuid;
  v_rows  jsonb := '[]'::jsonb;
  c       record;
  q       record;
  v_seq   int;
  v_sail  record;
  v_port  uuid;
  v_by    text;
  v_basis numeric;
  v_paid  bigint;
  v_sale  bigint;
  v_each  numeric;
  v_tax   bigint;
begin
  if v_me is not null then
    select * into f from public.fleets x where x.id = p_fleet and x.player_id = v_me;
  end if;
  if f.id is null then
    return jsonb_build_object('fleet', null, 'cargo', '[]'::jsonb);
  end if;
  select x.dest_port_id into v_bound from public.voyages x where x.fleet_id = f.id and x.status = 'SAILING' order by x.departed_at desc limit 1;
  select * into j from public.fleet_jobs x where x.fleet_id = f.id;
  for c in
    select g.id, g.code, g.culture_mask, sum((e.value)::numeric) as units
      from public.ships s
     cross join lateral jsonb_each_text(s.cargo) e
      join public.goods g on g.code = e.key
     where s.fleet_id = f.id and (e.value)::numeric > 0
     group by g.id, g.code, g.culture_mask
     order by g.code
  loop
    -- WHERE IT IS SOLD
    v_port := null; v_by := null; v_seq := null;
    select o.seq into v_seq from public.orders o
     where o.fleet_id = f.id and o.status in ('pending', 'active') and o.verb = 'SELL' and o.args->>'good' = c.id::text
     order by o.seq limit 1;
    if v_seq is not null then
      v_by := 'order';
      select o.seq, nullif(o.args->>'dest', '')::uuid as dest into v_sail from public.orders o
       where o.fleet_id = f.id and o.status in ('pending', 'active') and o.verb = 'SAIL' and o.seq < v_seq
       order by o.seq desc limit 1;
      v_port := case when v_sail.seq is not null then v_sail.dest else coalesce(v_bound, f.port_id) end;
    elsif j.kind = 'fixed' and j.params->>'good' = c.code and coalesce(j.params->>'end', 'sell') = 'sell' then
      v_by := 'job';
      select p.id into v_port from public.ports p where p.code = j.params->>'sell';
    elsif v_bound is not null then
      v_by := 'bound'; v_port := v_bound;
    elsif f.port_id is not null then
      v_by := 'here'; v_port := f.port_id;
    end if;
    -- WHAT SHE PAID (cmd.do_sell's own cost: the unrounded average times the units)
    v_basis := public.fleet_cargo_basis(f.id, c.code);
    v_paid  := round(v_basis * c.units)::bigint;
    -- WHAT IT FETCHES THERE NOW (world.quote, the price a sale is paid by); a harbour that does not trade it quotes nothing
    v_sale := null; v_each := null; v_tax := null;
    if v_port is not null
       and exists (select 1 from public.port_goods pg where pg.port_id = v_port and pg.good_id = c.id)
       and not coalesce(public.culture_refuses((select p.culture from public.ports p where p.id = v_port), c.culture_mask), false) then
      select * into q from world.quote(v_port, c.id, c.units, 'sell', null, f.id);
      if q.units > 0 then
        v_sale := q.total;
        v_each := q.avg_price;
        if v_paid is not null then
          v_tax := public.profit_tax(v_port, v_sale - v_paid, v_me);
        end if;
      end if;
    end if;
    v_rows := v_rows || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'good', c.code, 'units', c.units, 'paid_each', round(v_basis, 2), 'paid', v_paid,
      'sell_at', case when v_sale is not null then (select p.code from public.ports p where p.id = v_port) end,
      'by', case when v_sale is not null then v_by end,
      'sale_each', v_each, 'sale', v_sale, 'tax', v_tax, 'profit', v_sale - v_paid - v_tax)));
  end loop;
  return jsonb_build_object('fleet', f.id, 'now', now(), 'cargo', v_rows);
end
$body$;

-- the grant: authenticated alone (service_role too is refused: the platform grants execute on a new function by default, 0484's refusal)
revoke all on function world.fleet_hold(uuid) from public, anon, service_role;
grant execute on function world.fleet_hold(uuid) to authenticated;
comment on function world.fleet_hold(uuid) is
  '0560: her own fleet''s hold: every good aboard with its units, what she paid, and what selling it fetches now at the harbour it is bound for (world.quote). A read. Client door.';

-- ── 2. THE HUNK, THE SELF-ASSERT, THE PROBE ──
do $m$
declare
  c_fn     constant text := 'public.client_rpc_entry_points()';
  c_old    constant text := $h$      ('world',       'best_sales',            'uuid, uuid'),$h$;
  c_new    constant text := $h$      ('world',       'best_sales',            'uuid, uuid'),
      -- 0560: her fleet's hold and what it sells for where it is bound (her sheet on HQ, asked once when it opens)
      ('world',       'fleet_hold',            'uuid'),$h$;
  c_ua     constant uuid := '00000000-0560-4000-8000-0000000000a1';
  v_t0     timestamptz := clock_timestamp();
  v_def    text;
  v_pre    text;
  v_n      int;
  v_lived  boolean := false;
  v_note   text := '';
  v_day    timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_a      uuid;
  v_fa     uuid;
  v_lis    uuid;
  v_to     uuid;
  v_far    uuid;
  v_g      text[];
  v_gid    uuid[];
  v_ships  int;
  v_units  numeric;
  v_read   jsonb;
  v_row    jsonb;
  v_q      record;
  v_tax    bigint;
  v_sold   jsonb;
  v_real   text := 'not compared';
begin
  perform set_config('statement_timeout', '60s', true);
  perform set_config('lock_timeout', '5s', true);

  -- ── THE HUNK (it occurs exactly once in the live body, and reverses) ──
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  v_pre := v_def;
  v_n := (length(v_def) - length(replace(v_def, c_old, ''))) / length(c_old);
  if v_n <> 1 then
    raise exception '0560 self-assert FAIL: the hunk of % occurs % time(s), not once: the deployed body is not what this file was written against', c_fn, v_n;
  end if;
  execute replace(v_def, c_old, c_new);
  v_def := replace(pg_get_functiondef(c_fn::regprocedure), E'\r', '');
  if (length(v_def) - length(replace(v_def, c_new, ''))) / length(c_new) <> 1 or replace(v_def, c_new, c_old) <> v_pre then
    raise exception '0560 self-assert FAIL: % does not reverse to its pre-image', c_fn;
  end if;

  -- ── SELF-ASSERT: the catalog, the knobs, the door ──
  if (select md5(string_agg(p.oid::regprocedure::text || ':' || md5(replace(pg_get_functiondef(p.oid), E'\r', '')) || ':' || coalesce(p.proacl::text, ''), ',' order by p.oid::regprocedure::text))
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname in ('public', 'cmd', 'world', 'voyage') and p.prokind in ('f', 'p')
         and p.oid not in (c_fn::regprocedure, 'world.fleet_hold(uuid)'::regprocedure)) is distinct from (select pre.fns from pre_0560 pre) then
    raise exception '0560 self-assert FAIL: another function moved';
  end if;
  if (select md5(q.oid::regprocedure::text || ':' || coalesce(q.proacl::text, '') || ':' || q.provolatile::text || q.prosecdef::text || coalesce(q.proconfig::text, '') || ':' || q.proowner::text)
        from pg_proc q where q.oid = c_fn::regprocedure) is distinct from (select pre.meta from pre_0560 pre) then
    raise exception '0560 self-assert FAIL: the grants, volatility, definer, search path or owner of the register moved';
  end if;
  if (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c)
       is distinct from (select pre.cfg from pre_0560 pre) then
    raise exception '0560 self-assert FAIL: a knob moved';
  end if;
  if (select p.provolatile from pg_proc p where p.oid = 'world.fleet_hold(uuid)'::regprocedure) <> 's'
     or (select count(*) from public.client_rpc_entry_points() e
          where (e.schema_name, e.function_name, e.arg_types) = ('world', 'fleet_hold', 'uuid')
            and e.fn is not null and has_function_privilege('authenticated', e.fn, 'execute') and not has_function_privilege('anon', e.fn, 'execute')
            and not has_function_privilege('service_role', e.fn, 'execute')) <> 1
     or (select count(*) from public.client_write_grants()) <> 0 then
    raise exception '0560 self-assert FAIL: the read is not STABLE, or not registered for authenticated alone';
  end if;

  -- ── THE PROBE, rolled back by a raised sentinel ──
  begin
    select p.id into v_lis from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR';
    -- the two nearest harbours 150 miles off or more with a stored course from Lisbon: her destination, and her job's sale
    select (array_agg(r.port_id order by r.nm, r.code))[1], (array_agg(r.port_id order by r.nm, r.code))[2] into v_to, v_far
      from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
     where r.nm >= 150 and public.sea_course(v_lis, r.port_id) is not null;
    -- three goods all three harbours trade
    select array_agg(x.code order by x.code), array_agg(x.id order by x.code) into v_g, v_gid
      from (select g.code, g.id from public.goods g
             where g.bulk > 0
               and (select count(*) from public.port_goods pg join public.ports p on p.id = pg.port_id
                     where pg.good_id = g.id and pg.port_id in (v_lis, v_to, v_far)
                       and not coalesce(public.culture_refuses(p.culture, g.culture_mask), false)) = 3
             order by g.bulk, g.code limit 3) x;
    if v_lis is null or v_to is null or v_far is null or coalesce(array_length(v_g, 1), 0) <> 3 then
      raise exception '0560 self-assert FAIL: the world has no two harbours with a stored course from Lisbon, or no three goods all three trade';
    end if;
    v_a := public.new_house(c_ua, 'Casa do Porao 0560', 'PRT');
    select f.id into v_fa from public.fleets f where f.player_id = v_a;
    update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id = v_fa;
    select count(*) into v_ships from public.ships s where s.fleet_id = v_fa;
    -- 20 bought at 500, 10 not bought (cost 0), 10 of unknown cost: on every ship of hers
    update public.ships set water_t = 500, food_t = 500, cargo = jsonb_build_object(v_g[1], 20, v_g[2], 10, v_g[3], 10),
           cargo_basis = jsonb_build_object(v_g[1], 500, v_g[2], 0)
     where fleet_id = v_fa;

    -- (a) SIGNED OUT, AND A FLEET NOT HERS: nothing
    if world.fleet_hold(v_fa) is distinct from '{"fleet": null, "cargo": []}'::jsonb then
      raise exception '0560 self-assert FAIL: signed out, the read answered: %', left(world.fleet_hold(v_fa)::text, 300);
    end if;
    perform cmd.assume_identity(c_ua);
    if world.fleet_hold(gen_random_uuid()) is distinct from '{"fleet": null, "cargo": []}'::jsonb or world.fleet_hold(null) is distinct from '{"fleet": null, "cargo": []}'::jsonb
       or exists (select 1 from public.fleets f where f.player_id <> v_a and world.fleet_hold(f.id)->>'fleet' is not null limit 1) then
      raise exception '0560 self-assert FAIL: a fleet not hers was answered';
    end if;

    -- (b) DOCKED, NO JOB, NO ORDER: each good where she lies, to the coin of world.quote; what she paid; the tax and the profit
    v_read := world.fleet_hold(v_fa);
    if v_read->>'fleet' <> v_fa::text or jsonb_array_length(v_read->'cargo') <> 3
       or (select array_agg(r->>'good' order by o) from jsonb_array_elements(v_read->'cargo') with ordinality x(r, o)) <> v_g then
      raise exception '0560 self-assert FAIL: docked, her three goods are not served by their codes: %', left(v_read::text, 600);
    end if;
    for i in 1..3 loop
      v_row := v_read->'cargo'->(i - 1);
      v_units := 10 * v_ships * (case i when 1 then 2 else 1 end);
      select * into v_q from world.quote(v_lis, v_gid[i], v_units, 'sell', null, v_fa);
      if (v_row->>'units')::numeric <> v_units or v_row->>'sell_at' <> 'LIS' or v_row->>'by' <> 'here'
         or (v_row->>'sale')::bigint <> v_q.total or (v_row->>'sale_each')::numeric <> v_q.avg_price then
        raise exception '0560 self-assert FAIL: docked, good % is not quoted where she lies to the coin: % against %', i, v_row, to_jsonb(v_q);
      end if;
    end loop;
    v_row := v_read->'cargo'->0;
    v_tax := public.profit_tax(v_lis, (v_row->>'sale')::bigint - 10000 * v_ships, v_a);
    if (v_row->>'paid_each')::numeric <> 500 or (v_row->>'paid')::bigint <> 10000 * v_ships or (v_row->>'tax')::bigint <> v_tax
       or (v_row->>'profit')::bigint <> (v_row->>'sale')::bigint - 10000 * v_ships - v_tax then
      raise exception '0560 self-assert FAIL: goods bought at 500 do not say what she paid, the tax and the profit: %', v_row;
    end if;
    v_row := v_read->'cargo'->1;
    if (v_row->>'paid_each')::numeric <> 0 or (v_row->>'paid')::bigint <> 0
       or (v_row->>'profit')::bigint <> (v_row->>'sale')::bigint - (v_row->>'tax')::bigint
       or (v_row->>'tax')::bigint <> public.profit_tax(v_lis, (v_row->>'sale')::bigint, v_a) then
      raise exception '0560 self-assert FAIL: goods not bought do not say paid 0 and the whole sale less its tax: %', v_row;
    end if;
    v_row := v_read->'cargo'->2;
    if v_row ? 'paid_each' or v_row ? 'paid' or v_row ? 'tax' or v_row ? 'profit' or not v_row ? 'sale' then
      raise exception '0560 self-assert FAIL: goods of unknown cost say a cost or a profit, or no sale: %', v_row;
    end if;
    -- the sale itself, run and rolled back: its total, its cost and its profit less tax are the row's (skipped where today's world refuses it)
    begin
      v_sold := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid[1], 'qty_mode', 'ALL'));
      raise exception using errcode = 'ZX561', message = v_sold::text;
    exception
      when sqlstate 'ZX561' then
        v_sold := sqlerrm::jsonb;
        v_row := v_read->'cargo'->0;
        if (v_sold->>'qty')::numeric = (v_row->>'units')::numeric then
          if (v_sold->>'total')::bigint <> (v_row->>'sale')::bigint or (v_sold->>'cost')::bigint <> (v_row->>'paid')::bigint
             or (v_sold->>'profit')::bigint - (v_sold->>'tax')::bigint <> (v_row->>'profit')::bigint then
            raise exception '0560 self-assert FAIL: the sale itself is not the row: % against %', v_sold, v_row;
          end if;
          v_real := 'the sale itself agrees to the coin';
        end if;
      when others then
        if sqlerrm ~ '^0560 self-assert FAIL' or sqlerrm !~ '^E_[A-Z0-9_]+' then raise; end if;
        v_real := 'the sale itself refused today (' || split_part(sqlerrm, ':', 1) || ')';
    end;

    -- (c) HER FIXED JOB names the sell harbour of its good; the other goods stay where she lies
    insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at)
    values (v_fa, v_a, 'fixed', jsonb_build_object('good', v_g[1], 'buy', 'LIS', 'sell', (select p.code from public.ports p where p.id = v_far)), now(), now());
    v_read := world.fleet_hold(v_fa);
    select * into v_q from world.quote(v_far, v_gid[1], (20 * v_ships)::numeric, 'sell', null, v_fa);
    if v_read #>> '{cargo,0,by}' <> 'job' or v_read #>> '{cargo,0,sell_at}' <> (select p.code from public.ports p where p.id = v_far)
       or (v_read #>> '{cargo,0,sale}')::bigint <> v_q.total or v_read #>> '{cargo,1,by}' <> 'here' or v_read #>> '{cargo,2,by}' <> 'here' then
      raise exception '0560 self-assert FAIL: her fixed job does not name its good''s sell harbour: %', left(v_read::text, 600);
    end if;

    -- (d) A QUEUED SELL names the harbour of the SAIL before it (none before it: where she lies), and comes before her job
    insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status) values
      (v_fa, v_a, 900, 'SELL (0560 probe)', 'SELL', jsonb_build_object('good', v_gid[3], 'qty_mode', 'ALL'), 'pending'),
      (v_fa, v_a, 901, 'SAIL (0560 probe)', 'SAIL', jsonb_build_object('dest', v_to), 'pending'),
      (v_fa, v_a, 902, 'SELL (0560 probe)', 'SELL', jsonb_build_object('good', v_gid[1], 'qty_mode', 'ALL'), 'pending'),
      (v_fa, v_a, 903, 'SELL (0560 probe)', 'SELL', jsonb_build_object('good', v_gid[2], 'qty_mode', 'ALL'), 'pending');
    v_read := world.fleet_hold(v_fa);
    select * into v_q from world.quote(v_to, v_gid[2], (10 * v_ships)::numeric, 'sell', null, v_fa);
    if v_read #>> '{cargo,0,by}' <> 'order' or v_read #>> '{cargo,0,sell_at}' <> (select p.code from public.ports p where p.id = v_to)
       or v_read #>> '{cargo,1,by}' <> 'order' or v_read #>> '{cargo,1,sell_at}' <> (select p.code from public.ports p where p.id = v_to)
       or (v_read #>> '{cargo,1,sale}')::bigint <> v_q.total
       or v_read #>> '{cargo,2,by}' <> 'order' or v_read #>> '{cargo,2,sell_at}' <> 'LIS' then
      raise exception '0560 self-assert FAIL: a queued SELL does not name the harbour of the SAIL before it: %', left(v_read::text, 600);
    end if;
    delete from public.orders o where o.fleet_id = v_fa and o.seq >= 900;
    delete from public.fleet_jobs x where x.fleet_id = v_fa;

    -- (e) UNDER WAY: every good at her destination
    perform voyage.depart(v_fa, voyage.segments_from_course(public.sea_course(v_lis, v_to)), v_lis, v_to, v_day + interval '1 hour');
    v_read := world.fleet_hold(v_fa);
    select * into v_q from world.quote(v_to, v_gid[1], (20 * v_ships)::numeric, 'sell', null, v_fa);
    if (select count(*) from jsonb_array_elements(v_read->'cargo') r
         where r->>'by' = 'bound' and r->>'sell_at' = (select p.code from public.ports p where p.id = v_to)) <> 3
       or (v_read #>> '{cargo,0,sale}')::bigint <> v_q.total then
      raise exception '0560 self-assert FAIL: under way, her goods are not quoted at her destination: %', left(v_read::text, 600);
    end if;
    v_note := format('%s ship(s), goods %s; Lisbon here, the job''s harbour, a queued SELL''s harbour, her destination; %s', v_ships, array_to_string(v_g, ' '), v_real);
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claims', '{}', true);
    raise exception using errcode = 'ZX560', message = 'PROBE_ROLLBACK_0560';
  exception when sqlstate 'ZX560' then
    v_lived := true;
  end;
  if not v_lived then
    raise exception '0560 self-assert FAIL: the probe did not run to its end';
  end if;
  if exists (select 1 from public.players p where p.company_name = 'Casa do Porao 0560' or p.auth_uid = c_ua)
     or exists (select 1 from public.orders o where o.raw_text like '%(0560 probe)')
     or (select md5(string_agg(c.key || ':' || c.value::text || ':' || coalesce(c.description, ''), ',' order by c.key)) from public.world_config c)
          is distinct from (select pre.cfg from pre_0560 pre)
     or public.current_player_id() is not null then
    raise exception '0560 self-assert FAIL: the probe left something behind';
  end if;

  if clock_timestamp() - v_t0 > interval '30 seconds' then
    raise exception '0560 self-assert FAIL: the file took % (budget 30 s)', clock_timestamp() - v_t0;
  end if;
  raise notice '0560 self-assert ok: A FLEET SAYS WHAT HER HOLD SELLS FOR. One read (world.fleet_hold: STABLE, registered, authenticated alone); the register''s one hunk once and reversing; no other function, grant or knob moved. Probe (rolled back): signed out and a fleet not hers answer nothing; %. % ms.',
    v_note, round(extract(epoch from clock_timestamp() - v_t0) * 1000);
end $m$;
