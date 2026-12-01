-- ════════════════════════════════════════════════════════════════════════
-- PROOF 246 - A RUN SAYS ITS UPKEEP  (migration 0539; docs/design/hq-board-2026-12-01.md, the owner's "the maintenance fee and all")
--
--   The HQ board gives each trade card `costs` {sale, tax, wages, stores, dock_fee, upkeep} from the card's own figures (world.board_sell), and a
--   card cut to its sale harbour's allowance (public.sale_fit) carries the cut load's own sale and tax. Rolled back by proof.mjs.
--
-- @pass UP_BOARD   every trade move of the board has costs; upkeep is the sum of its four parts; sale less buy less upkeep is the profit (to the coin)
-- @pass UP_SAME    the costs are the card's own keys: world.best_sales' proceeds, profit_tax, wages, supplies.cost and dock_fee, as the board's move is built
-- @pass UP_CUT     a card cut to a harbour's allowance carries the cut load's proceeds and tax: its profit is its proceeds less its buy, tax and the card's own fees
-- ════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a    constant uuid := '00000000-0539-4000-8000-0000000002a1';
  v_a    uuid;
  v_fa   uuid;
  v_lis  uuid;
  v_bs   jsonb;
  v_b    jsonb;
  v_m    jsonb;
  v_n    int := 0;
  v_c    jsonb;
  v_dest uuid;
  v_gid  uuid;
  v_left numeric;
  v_u    numeric;
  v_g0   numeric;
  v_b0   numeric;
  v_t0   numeric;
  v_big  jsonb;
  v_fit  jsonb;
begin
  if (proof.pin_market('00000000-0539-4000-8000-000000000246'::uuid, 'proof-246') ->> 'nonzero')::int < 14000 then
    raise exception 'PROOF 246: the market was not pinned';
  end if;
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
  v_a := public.new_house(c_a, 'Casa do Custo 246', 'PRT');
  select f.id, f.port_id into v_fa, v_lis from public.fleets f where f.player_id = v_a;
  update public.players p set ducats = 5000000 where p.id = v_a;
  update public.world_config set value = 'true'::jsonb where key in ('sea_courses_enabled', 'hq_board_enabled');
  perform cmd.assume_identity(c_a);

  -- ── UP_BOARD ──
  v_b := public.hq_board_for(v_a);
  for v_m in select m from jsonb_array_elements(v_b->'moves') m where m->>'kind' = 'trade' loop
    v_n := v_n + 1;
    if jsonb_typeof(v_m->'costs') <> 'object'
       or (v_m #>> '{costs,upkeep}')::numeric <> (v_m #>> '{costs,tax}')::numeric + (v_m #>> '{costs,wages}')::numeric + (v_m #>> '{costs,stores}')::numeric + (v_m #>> '{costs,dock_fee}')::numeric
       or abs((v_m #>> '{costs,sale}')::numeric - coalesce((v_m #>> '{needs,cost}')::numeric, 0) - (v_m #>> '{costs,upkeep}')::numeric - (v_m->>'profit')::numeric) > 2 then
      raise exception 'UP_BOARD: a trade move''s costs do not make its profit: %', v_m;
    end if;
  end loop;
  if v_n = 0 then
    raise exception 'UP_BOARD: the board has no trade move on the pinned market: the scene proves nothing';
  end if;
  raise notice 'PASS: UP_BOARD - % trade moves, each with its costs; sale less buy less upkeep is the profit', v_n;

  -- ── UP_SAME ──
  v_bs := world.best_sales(v_fa, v_lis);
  for v_m in select m from jsonb_array_elements(v_b->'moves') m where m->>'kind' = 'trade' loop
    select g.e into v_c from jsonb_array_elements(v_bs->'goods') g(e)
     where g.e->>'good' = v_m #>> '{needs,good}' and g.e->>'port' = v_m #>> '{needs,to}' limit 1;
    if v_c is null or (v_m #>> '{costs,sale}')::numeric <> round((v_c->>'proceeds')::numeric)
       or (v_m #>> '{costs,tax}')::numeric <> round(coalesce((v_c->>'profit_tax')::numeric, 0))
       or (v_m #>> '{costs,wages}')::numeric <> round(coalesce((v_c->>'wages')::numeric, 0))
       or (v_m #>> '{costs,stores}')::numeric <> round(coalesce((v_c->'supplies'->>'cost')::numeric, 0))
       or (v_m #>> '{costs,dock_fee}')::numeric <> round(coalesce((v_c->>'dock_fee')::numeric, 0)) then
      raise exception 'UP_SAME: a move''s costs are not its card''s own figures: move % card %', v_m->'costs', v_c;
    end if;
  end loop;
  raise notice 'PASS: UP_SAME - the board''s costs are world.best_sales'' own keys, rounded to the coin';

  -- ── UP_CUT: a card for more units than its sale harbour takes today (the allowance is a share of its stock mark) ──
  select g.e into v_c from jsonb_array_elements(v_bs->'goods') g(e)
   where (g.e->>'pays')::boolean and g.e->>'port' is not null and (g.e->>'profit')::numeric > 0 and g.e->>'basis' is distinct from 'on_board'
   order by (g.e->>'profit')::numeric desc, g.e->>'good' limit 1;
  v_dest := (select p.id from public.ports p where p.code = v_c->>'port' and p.kind = 'HARBOUR');
  v_gid := (select g.id from public.goods g where g.code = v_c->>'good');
  update public.port_goods pg set stock_target = greatest(pg.stock_target, 400) where pg.port_id = v_dest and pg.good_id = v_gid;
  v_left := world.daily_cap_remaining(v_a, v_dest, v_gid);
  if v_left is null or v_left < 1 then
    raise exception 'UP_CUT: no allowance to cut to (%): the scene proves nothing', v_left;
  end if;
  v_u := floor(v_left) + 3;
  select q.total into v_b0 from world.quote(v_lis, v_gid, v_u, 'buy', null, v_fa) q;
  select q.total into v_g0 from world.quote(v_dest, v_gid, v_u, 'sell', null, v_fa) q;
  v_t0 := coalesce(public.profit_tax(v_dest, v_g0 - v_b0, v_a), 0);
  v_big := v_c || jsonb_build_object('units', v_u, 'cost', v_b0, 'proceeds', v_g0, 'profit_tax', v_t0, 'wages', 10, 'dock_fee', 7,
                                     'supplies', jsonb_build_object('cost', 5), 'profit', v_g0 - v_b0 - v_t0 - 22);
  v_fit := public.sale_fit(v_a, v_fa, v_lis, v_big);
  if v_fit is null then
    raise exception 'UP_CUT: the cut load leaves no profit on this market: the scene proves nothing (card %)', v_big;
  end if;
  if (v_fit->>'cut')::boolean is not true or (v_fit->>'units')::numeric <> floor(v_left)
     or jsonb_typeof(v_fit->'proceeds') <> 'number' or jsonb_typeof(v_fit->'profit_tax') <> 'number'
     or (v_fit->>'proceeds')::numeric = v_g0
     or abs((v_fit->>'proceeds')::numeric - (v_fit->>'cost')::numeric - (v_fit->>'profit_tax')::numeric - 22 - (v_fit->>'profit')::numeric) > 1 then
    raise exception 'UP_CUT: the cut card''s sale, buy and tax do not make its profit: % from %', v_fit, v_big;
  end if;
  raise notice 'PASS: UP_CUT - % units cut to %: sale %, buy %, tax %, fees 22, profit %', v_u, v_fit->>'units', v_fit->>'proceeds', v_fit->>'cost', v_fit->>'profit_tax', v_fit->>'profit';
end
$p$;
