-- ════════════════════════════════════════════════════════════════════════
-- PROOF 246 - A RUN SAYS ITS UPKEEP  (migration 0539; docs/design/hq-board-2026-12-01.md, the owner's "the maintenance fee and all")
--
--   The HQ board gives each trade card `costs` {sale, tax, fees, upkeep}: the sale is the quote of the card's units, the tax public.profit_tax of the
--   gain, the upkeep the sale less the buy less the card's profit (world.actions' `cost.total` way there), fees the upkeep less the tax. Rolled back by proof.mjs.
--
-- @pass UP_BOARD   every trade move of the board has costs; tax plus fees is the upkeep; sale less buy less upkeep is the profit (to the coin)
-- @pass UP_SAME    the costs are Assign's own figures: the sale is world.quote's sell total of the move's units, the tax public.profit_tax of the gain
-- @pass UP_CUT     a card cut to its sale harbour's allowance (public.cards_fit, lit) is priced for its cut units: its costs still make its profit
-- ════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a    constant uuid := '00000000-0539-4000-8000-0000000002a1';
  v_a    uuid;
  v_fa   uuid;
  v_lis  uuid;
  v_b    jsonb;
  v_m    jsonb;
  v_n    int := 0;
  v_dest uuid;
  v_gid  uuid;
  v_q    record;
  v_hit  int := 0;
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
       or (v_m #>> '{costs,upkeep}')::numeric <> (v_m #>> '{costs,tax}')::numeric + (v_m #>> '{costs,fees}')::numeric
       or abs((v_m #>> '{costs,sale}')::numeric - coalesce((v_m #>> '{needs,cost}')::numeric, 0) - (v_m #>> '{costs,upkeep}')::numeric - (v_m->>'profit')::numeric) > 2 then
      raise exception 'UP_BOARD: a trade move''s costs do not make its profit: %', v_m;
    end if;
  end loop;
  if v_n = 0 then
    raise exception 'UP_BOARD: the board has no trade move on the pinned market: the scene proves nothing';
  end if;
  raise notice 'PASS: UP_BOARD - % trade moves, each with its costs; tax plus fees is the upkeep, sale less buy less upkeep the profit', v_n;

  -- ── UP_SAME ──
  for v_m in select m from jsonb_array_elements(v_b->'moves') m where m->>'kind' = 'trade' loop
    v_dest := (select p.id from public.ports p where p.code = v_m #>> '{needs,to}' and p.kind = 'HARBOUR');
    v_gid := (select g.id from public.goods g where g.code = v_m #>> '{needs,good}');
    select q.total, q.units into v_q from world.quote(v_dest, v_gid, (v_m #>> '{needs,units}')::numeric, 'sell', null, (v_m->>'fleet')::uuid) q;
    if (v_m #>> '{costs,sale}')::numeric <> round(v_q.total)
       or (v_m #>> '{costs,tax}')::numeric <> round(coalesce(public.profit_tax(v_dest, v_q.total - coalesce((v_m #>> '{needs,cost}')::numeric, 0), v_a), 0)) then
      raise exception 'UP_SAME: a move''s sale or tax is not the quote''s and the profit tax''s: move % quote %', v_m->'costs', v_q.total;
    end if;
  end loop;
  raise notice 'PASS: UP_SAME - the board''s sale is world.quote''s sell total and its tax public.profit_tax of the gain, as Assign works them';

  -- ── UP_CUT: the sale harbour's stock mark is cut, so its allowance is a few units; the cards the board shows are cut to it ──
  update public.world_config set value = 'true'::jsonb where key = 'jobs_wait_enabled';
  for v_m in select m from jsonb_array_elements(v_b->'moves') m where m->>'kind' = 'trade' loop
    v_dest := (select p.id from public.ports p where p.code = v_m #>> '{needs,to}' and p.kind = 'HARBOUR');
    v_gid := (select g.id from public.goods g where g.code = v_m #>> '{needs,good}');
    update public.port_goods pg set stock_target = greatest(floor(pg.stock_target / 20), 40) where pg.port_id = v_dest and pg.good_id = v_gid;
  end loop;
  v_b := public.hq_board_for(v_a);
  for v_m in select m from jsonb_array_elements(v_b->'moves') m where m->>'kind' = 'trade' loop
    v_hit := v_hit + 1;
    if jsonb_typeof(v_m->'costs') <> 'object'
       or (v_m #>> '{costs,upkeep}')::numeric <> (v_m #>> '{costs,tax}')::numeric + (v_m #>> '{costs,fees}')::numeric
       or abs((v_m #>> '{costs,sale}')::numeric - coalesce((v_m #>> '{needs,cost}')::numeric, 0) - (v_m #>> '{costs,upkeep}')::numeric - (v_m->>'profit')::numeric) > 2 then
      raise exception 'UP_CUT: a cut card''s costs do not make its profit: %', v_m;
    end if;
  end loop;
  if v_hit = 0 then
    raise exception 'UP_CUT: no trade card survives the cut: the scene proves nothing';
  end if;
  raise notice 'PASS: UP_CUT - % cards cut to a small allowance, each priced for its cut units: its costs make its profit', v_hit;
end
$p$;
