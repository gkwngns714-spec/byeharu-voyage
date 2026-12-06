-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 252 - STORED GOODS ARE SOLD AT THEIR CITY'S MARKET  (migration 0548; owner 2026-12-07, row 401: "if it is in storage, i should
--             be able to sell this")
--
--   Before 0548 what a company kept in a city's Storage reached the market only through a fleet lying there (TAKE, then SELL). This proof
--   plays the door that sells it where it lies: a Land line (kept at a cost of 0) and a bought line, the dry run, the day's allowance, the
--   refusals, and that the market moves as it does for the same units sold from a ship.
--
-- @pass SS_DRY      the dry run answers the sale (units, total, cost 0 for a Land line, profit the whole sale) and moves nothing: Storage, purse, market, events
-- @pass SS_SELL     the sale moves exactly what the dry run said: units out of Storage, total less tax into her purse, one SOLD event (from storage, no fleet), a SELL ledger row, the day's count
-- @pass SS_COST     a bought line sells at the Storage's own cost (units x basis); a line with no known cost sells with cost and profit null; nothing is invented
-- @pass SS_MARKET   the market moves as for a ship: the same units sold from a hold leave the same stock and the same market value (mid_total)
-- @pass SS_DAY      no count = all she keeps, cut to the day's allowance; a count over the allowance is refused whole (E_DAILY_CAP) and nothing moves
-- @pass SS_DOORS    a company that keeps none is E_NONE_STORED and another's Storage is untouched; an unknown city E_NO_SUCH_PORT; a city that does not trade the good E_UNAVAILABLE; anon cannot call the door and nobody the body
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0548-4000-8000-0000000002a1';
  c_b     constant uuid := '00000000-0548-4000-8000-0000000002b1';
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_cul   text := (select p.culture from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_land  uuid;
  v_paid  uuid;
  v_none  uuid;
  v_lcode text;
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_r     jsonb;
  v_d     jsonb;
  v_ev    jsonb;
  v_p0    bigint;
  v_p1    bigint;
  v_s0    numeric;
  v_s1    numeric;
  v_s2    numeric;
  v_mid1  numeric;
  v_mid2  numeric;
  v_cap   numeric;
  v_n     int;
begin
  select g.id, g.code into v_land, v_lcode from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
   where not public.culture_refuses(v_cul, g.culture_mask) order by (g.code = 'coal') desc, g.code limit 1;
  select g.id into v_paid from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_lis
   where g.id <> v_land and not public.culture_refuses(v_cul, g.culture_mask) order by g.code limit 1;
  select g.id into v_none from public.goods g
   where not exists (select 1 from public.port_goods pg where pg.port_id = v_lis and pg.good_id = g.id) order by g.code limit 1;
  v_a := public.new_house(c_a, 'Casa Armazem 252', 'PRT');
  v_b := public.new_house(c_b, 'Casa Vazia 252', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  perform public.storage_put(v_a, v_lis, v_land, 40, 0);   -- a Land haul's own writer and cost (public.land_settle)
  perform public.storage_put(v_a, v_lis, v_paid, 6, 9);
  perform cmd.assume_identity(c_a);

  -- SS_DRY
  select pl.ducats into v_p0 from public.players pl where pl.id = v_a;
  select pg.stock into v_s0 from public.port_goods pg where pg.port_id = v_lis and pg.good_id = v_land;
  v_d := cmd.sell_stored(v_lis, v_land, 10, true);
  if (v_d->>'ok')::boolean is not true or (v_d #>> '{estimate,qty}')::numeric <> 10 or (v_d #>> '{estimate,total}')::numeric <= 0
     or (v_d #>> '{estimate,cost}')::numeric <> 0 or (v_d #>> '{estimate,profit}')::numeric <> (v_d #>> '{estimate,total}')::numeric
     or (v_d #>> '{estimate,wages}')::numeric <> 0 or (v_d #>> '{estimate,dock_fee}')::numeric <> 0
     or (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_land) <> 40
     or (select pl.ducats from public.players pl where pl.id = v_a) <> v_p0
     or (select pg.stock from public.port_goods pg where pg.port_id = v_lis and pg.good_id = v_land) <> v_s0
     or exists (select 1 from public.events e where e.player_id = v_a and e.kind = 'SOLD')
     or exists (select 1 from public.trade_daily td where td.player_id = v_a) then
    raise exception 'SS_DRY: the dry run did not answer the sale, or moved something: %', v_d;
  end if;
  raise notice 'PASS: SS_DRY — 10 of a Land line: total %, cost 0, profit the whole sale; Storage, purse, market and events untouched', v_d #>> '{estimate,total}';

  -- SS_SELL
  v_r := cmd.sell_stored(v_lis, v_land, 10, false);
  select pl.ducats into v_p1 from public.players pl where pl.id = v_a;
  select pg.stock into v_s1 from public.port_goods pg where pg.port_id = v_lis and pg.good_id = v_land;
  select e.payload into v_ev from public.events e where e.player_id = v_a and e.kind = 'SOLD';
  v_mid1 := (v_r #>> '{result,mid_total}')::numeric;
  if (v_r->>'ok')::boolean is not true or (v_r->'result') - 'stored_here' <> (v_d->'estimate') - 'stored_here'
     or (v_r #>> '{result,stored_here}')::numeric <> 30
     or (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_land) <> 30
     or v_p1 - v_p0 <> (v_r #>> '{result,total}')::numeric - (v_r #>> '{result,tax}')::numeric
     or v_s1 = v_s0
     or (select count(*) from public.events e where e.player_id = v_a and e.kind = 'SOLD') <> 1
     or v_ev->>'from' <> 'storage' or v_ev ? 'fleet' or v_ev->>'port' <> 'LIS' or (v_ev->>'qty')::numeric <> 10 or (v_ev->>'cost')::numeric <> 0
     or (v_ev->>'total')::numeric <> (v_r #>> '{result,total}')::numeric
     or (select count(*) from public.ledger l where l.player_id = v_a and l.kind = 'SELL' and l.ducats_delta = (v_r #>> '{result,total}')::bigint) <> 1
     or (select td.qty from public.trade_daily td where td.player_id = v_a and td.port_id = v_lis and td.good_id = v_land) <> 10 then
    raise exception 'SS_SELL: the sale did not move what the dry run said: % / dry % / event % / purse % -> %', v_r, v_d, v_ev, v_p0, v_p1;
  end if;
  raise notice 'PASS: SS_SELL — 10 units left Storage (30 kept), her purse took % less tax %, one SOLD event from storage with no fleet, one SELL ledger row, 10 on the day''s count',
    v_r #>> '{result,total}', v_r #>> '{result,tax}';

  -- SS_COST
  v_r := cmd.sell_stored(v_lis, v_paid, 4, false);
  if (v_r->>'ok')::boolean is not true or (v_r #>> '{result,cost}')::numeric <> 36 or (v_r #>> '{result,profit}')::numeric <> (v_r #>> '{result,total}')::numeric - 36 then
    raise exception 'SS_COST: a bought line did not sell at the Storage''s cost (4 x 9): %', v_r;
  end if;
  update public.player_storage ps set basis = null where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_paid;   -- a line with no known cost (a courier's)
  v_d := cmd.sell_stored(v_lis, v_paid, 2, true);
  if (v_d->>'ok')::boolean is not true or (v_d #>> '{estimate,qty}')::numeric <> 2 or v_d #> '{estimate,cost}' <> 'null'::jsonb or v_d #> '{estimate,profit}' <> 'null'::jsonb
     or (v_d #>> '{estimate,tax}')::numeric <> 0 then
    raise exception 'SS_COST: a line with no known cost did not sell with cost and profit null: %', v_d;
  end if;
  raise notice 'PASS: SS_COST — 4 of a bought line cost 36 (4 x 9), profit total - 36; a line with no known cost: cost and profit null, no tax; a Land line: cost 0';

  -- SS_MARKET: the same 10 units of the Land good, from a hold (a rolled-back block), leave the same stock and market value
  begin
    update public.port_goods pg set stock = v_s0, glut = 0 where pg.port_id = v_lis and pg.good_id = v_land;
    delete from public.trade_daily td where td.player_id = v_a;
    if public.fleet_load(v_fa, v_lcode, 10, 0) <> 10 then
      raise exception 'SS_MARKET: the probe''s hold did not take 10';
    end if;
    v_r := cmd.issue(v_fa, 'SELL ' || v_lcode || ' 10', null, null);
    select pg.stock into v_s2 from public.port_goods pg where pg.port_id = v_lis and pg.good_id = v_land;
    v_mid2 := (v_r #>> '{order,result,mid_total}')::numeric;
    if (v_r->>'ok')::boolean is not true or (v_r #>> '{order,result,qty}')::numeric <> 10 then
      raise exception 'SS_MARKET: the ship''s sale did not run: %', v_r;
    end if;
    raise exception using errcode = 'ZX252', message = 'BACK';
  exception when sqlstate 'ZX252' then
    null;
  end;
  if v_s2 is distinct from v_s1 or v_mid2 is distinct from v_mid1 then
    raise exception 'SS_MARKET: the market moved differently for Storage and for a ship: stock % / %, mid_total % / %', v_s1, v_s2, v_mid1, v_mid2;
  end if;
  raise notice 'PASS: SS_MARKET — 10 units from Storage and 10 from a hold leave the same stock (% -> %) and the same market value (%)', v_s0, v_s1, v_mid1;

  -- SS_DAY
  v_cap := floor(world.daily_cap_remaining(v_a, v_lis, v_land));
  perform public.storage_put(v_a, v_lis, v_land, 3, 0);   -- 33 kept
  update public.trade_daily td set qty = td.qty + (v_cap - 5) where td.player_id = v_a and td.port_id = v_lis and td.good_id = v_land;   -- 5 left of the day
  v_r := cmd.sell_stored(v_lis, v_land, 6, false);
  if (v_r->>'ok')::boolean is not false or v_r->>'error_code' <> 'E_DAILY_CAP'
     or (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_land) <> 33 then
    raise exception 'SS_DAY: a count over the day''s allowance was not refused whole: %', v_r;
  end if;
  v_r := cmd.sell_stored(v_lis, v_land, null, false);
  if (v_r->>'ok')::boolean is not true or (v_r #>> '{result,qty}')::numeric <> 5 or (v_r #>> '{result,stored_here}')::numeric <> 28 then
    raise exception 'SS_DAY: all she keeps was not cut to the day''s allowance (5): %', v_r;
  end if;
  raise notice 'PASS: SS_DAY — with 5 left of the day: a count of 6 refused E_DAILY_CAP and nothing moved; no count sold 5 and 28 stay';

  -- SS_DOORS
  perform cmd.assume_identity(c_b);
  v_r := cmd.sell_stored(v_lis, v_land, 1, false);
  if v_r->>'error_code' is distinct from 'E_NONE_STORED'
     or (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_land) <> 28
     or exists (select 1 from public.events e where e.player_id = v_b and e.kind = 'SOLD') then
    raise exception 'SS_DOORS: a company that keeps none was not refused, or another''s Storage moved: %', v_r;
  end if;
  v_r := cmd.sell_stored(gen_random_uuid(), v_land, 1, false);
  if v_r->>'error_code' is distinct from 'E_NO_SUCH_PORT' then
    raise exception 'SS_DOORS: an unknown city was not refused E_NO_SUCH_PORT: %', v_r;
  end if;
  if v_none is not null then
    perform cmd.assume_identity(c_a);
    insert into public.player_storage (player_id, port_id, good_id, qty, basis) values (v_a, v_lis, v_none, 2, 0);
    v_r := cmd.sell_stored(v_lis, v_none, 1, false);
    if v_r->>'error_code' is distinct from 'E_UNAVAILABLE'
       or (select ps.qty from public.player_storage ps where ps.player_id = v_a and ps.port_id = v_lis and ps.good_id = v_none) <> 2 then
      raise exception 'SS_DOORS: a good the city does not trade was not refused E_UNAVAILABLE: %', v_r;
    end if;
  end if;
  select count(*) into v_n from (values ('anon'), ('authenticated'), ('service_role')) r(role)
   where has_function_privilege(r.role, 'public.storage_sale_for(uuid,uuid,uuid,numeric)', 'execute');
  if v_n <> 0 or has_function_privilege('anon', 'cmd.sell_stored(uuid,uuid,numeric,boolean)', 'execute')
     or not has_function_privilege('authenticated', 'cmd.sell_stored(uuid,uuid,numeric,boolean)', 'execute') then
    raise exception 'SS_DOORS: the door is not authenticated alone, or the body is not server only';
  end if;
  raise notice 'PASS: SS_DOORS — none kept E_NONE_STORED (another''s Storage untouched), an unknown city E_NO_SUCH_PORT, a good the city does not trade E_UNAVAILABLE; the door authenticated alone, the body server only';
end
$p$;
