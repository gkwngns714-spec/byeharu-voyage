-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- PROOF 263 - A FLEET SAYS WHAT HER HOLD SELLS FOR  (migration 0560; owner row 404: "when i press gaviota, my fleet in hq below party, i
--             want to see what i have in ship (quantity), how much it bought, and how much it will sell. where it is and where it is
--             heading.")
--
--   Before 0560 her sheet under way said her cargo and what she paid, and no sale: no read priced a hold at the harbour it is bound for.
--   This proof plays world.fleet_hold through the game's own doors: a company with three goods aboard (bought, not bought, of unknown
--   cost), read where she lies, sold for real, sent to sea by a real plan (cmd.issue_lines), on a fixed job, and at a harbour that does
--   not trade a good.
--
-- @pass FH_NONE    signed out, a fleet that does not exist and another company's fleet answer {"fleet": null, "cargo": []}
-- @pass FH_HERE    docked with no job and no order: every good aboard is a row by its code, quoted where she lies by world.quote for all her units; goods bought say what she paid a unit and in all, the tax and the profit; goods not bought say paid 0; goods of unknown cost say no cost, no tax and no profit
-- @pass FH_SALE    the sale itself (cmd.do_sell of all of it, where she lies) pays the row's sale, counts the row's cost, and its profit less its tax is the row's profit, to the coin; after it the good is no row
-- @pass FH_PLAN    a real plan (SAIL, then SELL one good): she is under way, that good's row says order and the others say bound, all at her destination, each world.quote's total there
-- @pass FH_JOB     a fixed job that sells names its sell harbour for its own good alone (by job); a fixed job that brings home (end store) names none
-- @pass FH_SHUT    a harbour that does not trade a good quotes nothing for it: the row keeps its units and what she paid, and says no harbour, no sale and no profit
-- @pass FH_DOOR    the read is STABLE, registered, and authenticated alone
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

do $p$
declare
  c_a     constant uuid := '00000000-0560-4000-8000-0000000002a1';
  c_b     constant uuid := '00000000-0560-4000-8000-0000000002b1';
  c_none  constant jsonb := '{"fleet": null, "cargo": []}'::jsonb;
  v_lis   uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
  v_to    uuid;
  v_far   uuid;
  v_toc   text;
  v_farc  text;
  v_g     text[];
  v_gid   uuid[];
  v_a     uuid;
  v_b     uuid;
  v_fa    uuid;
  v_fb    uuid;
  v_ships int;
  v_units numeric;
  v_read  jsonb;
  v_row   jsonb;
  v_q     record;
  v_tax   bigint;
  v_sold  jsonb;
  v_r     jsonb;
begin
  select (array_agg(r.port_id order by r.nm, r.code))[1], (array_agg(r.port_id order by r.nm, r.code))[2] into v_to, v_far
    from voyage.reach_from(v_lis) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
   where r.nm >= 150 and public.sea_course(v_lis, r.port_id) is not null;
  select p.code into v_toc from public.ports p where p.id = v_to;
  select p.code into v_farc from public.ports p where p.id = v_far;
  select array_agg(x.code order by x.code), array_agg(x.id order by x.code) into v_g, v_gid
    from (select g.code, g.id from public.goods g
           where g.bulk > 0
             and (select count(*) from public.port_goods pg join public.ports p on p.id = pg.port_id
                   where pg.good_id = g.id and pg.port_id in (v_lis, v_to, v_far)
                     and not coalesce(public.culture_refuses(p.culture, g.culture_mask), false)) = 3
           order by g.bulk, g.code limit 3) x;
  if v_to is null or v_far is null or coalesce(array_length(v_g, 1), 0) <> 3 then
    raise exception 'PROOF 263 FAIL: the world has no two harbours with a stored course from Lisbon, or no three goods all three trade';
  end if;
  v_a := public.new_house(c_a, 'Casa do Porao 263', 'PRT');
  v_b := public.new_house(c_b, 'Casa Alheia 263', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a;
  select f.id into v_fb from public.fleets f where f.player_id = v_b;
  update public.players p set ducats = 200000 where p.id = v_a;
  update public.fleets set status = 'DOCKED', port_id = v_lis, lat = null, lon = null where id in (v_fa, v_fb);
  select count(*) into v_ships from public.ships s where s.fleet_id = v_fa;
  -- 20 bought at 500, 10 not bought, 10 of unknown cost, on every ship of hers; the other company carries the first good too
  update public.ships set water_t = 500, food_t = 500, cargo = jsonb_build_object(v_g[1], 20, v_g[2], 10, v_g[3], 10),
         cargo_basis = jsonb_build_object(v_g[1], 500, v_g[2], 0)
   where fleet_id = v_fa;
  update public.ships set cargo = jsonb_build_object(v_g[1], 20), cargo_basis = jsonb_build_object(v_g[1], 500) where fleet_id = v_fb;

  -- FH_NONE
  if world.fleet_hold(v_fa) is distinct from c_none then
    raise exception 'FH_NONE: signed out, the read answered: %', left(world.fleet_hold(v_fa)::text, 300);
  end if;
  perform cmd.assume_identity(c_a);
  if world.fleet_hold(v_fb) is distinct from c_none or world.fleet_hold(gen_random_uuid()) is distinct from c_none or world.fleet_hold(null) is distinct from c_none then
    raise exception 'FH_NONE: a fleet not hers was answered: %', left(world.fleet_hold(v_fb)::text, 300);
  end if;
  raise notice 'PASS: FH_NONE — signed out, no such fleet and another company''s laden fleet: nothing';

  -- FH_HERE
  v_read := world.fleet_hold(v_fa);
  if v_read->>'fleet' <> v_fa::text or (v_read->>'now')::timestamptz <> now() or jsonb_array_length(v_read->'cargo') <> 3
     or (select array_agg(x.r->>'good' order by x.o) from jsonb_array_elements(v_read->'cargo') with ordinality x(r, o)) <> v_g then
    raise exception 'FH_HERE: her three goods are not served by their codes: %', left(v_read::text, 600);
  end if;
  for i in 1..3 loop
    v_row := v_read->'cargo'->(i - 1);
    v_units := 10 * v_ships * (case i when 1 then 2 else 1 end);
    select * into v_q from world.quote(v_lis, v_gid[i], v_units, 'sell', null, v_fa);
    if (v_row->>'units')::numeric <> v_units or v_row->>'sell_at' <> 'LIS' or v_row->>'by' <> 'here'
       or (v_row->>'sale')::bigint <> v_q.total or (v_row->>'sale_each')::numeric <> v_q.avg_price or v_q.total <= 0 then
      raise exception 'FH_HERE: good % is not quoted where she lies to the coin: % against %', i, v_row, to_jsonb(v_q);
    end if;
  end loop;
  v_row := v_read->'cargo'->0;
  v_tax := public.profit_tax(v_lis, (v_row->>'sale')::bigint - 10000 * v_ships, v_a);
  if (v_row->>'paid_each')::numeric <> 500 or (v_row->>'paid')::bigint <> 10000 * v_ships or (v_row->>'tax')::bigint <> v_tax
     or (v_row->>'profit')::bigint <> (v_row->>'sale')::bigint - 10000 * v_ships - v_tax then
    raise exception 'FH_HERE: goods bought at 500 do not say what she paid, the tax and the profit: %', v_row;
  end if;
  v_row := v_read->'cargo'->1;
  if (v_row->>'paid_each')::numeric <> 0 or (v_row->>'paid')::bigint <> 0 or (v_row->>'tax')::bigint <> public.profit_tax(v_lis, (v_row->>'sale')::bigint, v_a)
     or (v_row->>'profit')::bigint <> (v_row->>'sale')::bigint - (v_row->>'tax')::bigint then
    raise exception 'FH_HERE: goods not bought do not say paid 0 and the whole sale less its tax: %', v_row;
  end if;
  v_row := v_read->'cargo'->2;
  if v_row ? 'paid_each' or v_row ? 'paid' or v_row ? 'tax' or v_row ? 'profit' or not v_row ? 'sale' then
    raise exception 'FH_HERE: goods of unknown cost say a cost or a profit, or no sale: %', v_row;
  end if;
  raise notice 'PASS: FH_HERE — % at Lisbon: % units fetch % (paid %, tax %, profit %); % not bought fetch % (profit %); % of unknown cost fetch % and say no profit',
    v_g[1], v_read #>> '{cargo,0,units}', v_read #>> '{cargo,0,sale}', v_read #>> '{cargo,0,paid}', v_read #>> '{cargo,0,tax}', v_read #>> '{cargo,0,profit}',
    v_g[2], v_read #>> '{cargo,1,sale}', v_read #>> '{cargo,1,profit}', v_g[3], v_read #>> '{cargo,2,sale}';

  -- FH_SALE: the sale itself, of the second good (not bought), so the first two stay aboard for what follows
  v_row := v_read->'cargo'->1;
  v_sold := cmd.do_sell(v_fa, jsonb_build_object('good', v_gid[2], 'qty_mode', 'ALL'));
  if (v_sold->>'qty')::numeric <> (v_row->>'units')::numeric or (v_sold->>'total')::bigint <> (v_row->>'sale')::bigint
     or (v_sold->>'cost')::bigint <> (v_row->>'paid')::bigint or (v_sold->>'profit')::bigint - (v_sold->>'tax')::bigint <> (v_row->>'profit')::bigint
     or (v_sold->>'avg_price')::numeric <> (v_row->>'sale_each')::numeric then
    raise exception 'FH_SALE: the sale itself is not the row: % against %', v_sold, v_row;
  end if;
  v_read := world.fleet_hold(v_fa);
  if jsonb_array_length(v_read->'cargo') <> 2 or v_read #>> '{cargo,0,good}' <> v_g[1] or v_read #>> '{cargo,1,good}' <> v_g[3] then
    raise exception 'FH_SALE: after the sale the good is still a row: %', left(v_read::text, 600);
  end if;
  raise notice 'PASS: FH_SALE — cmd.do_sell paid % for % % (cost %, tax %): the row''s sale, cost and profit to the coin; then it is no row',
    v_sold->>'total', v_sold->>'qty', v_g[2], v_sold->>'cost', v_sold->>'tax';

  -- FH_JOB: a fixed job of the first good (docked still): its sell harbour for that good alone; brought home, none
  insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at)
  values (v_fa, v_a, 'fixed', jsonb_build_object('good', v_g[1], 'buy', 'LIS', 'sell', v_farc), now(), now());
  v_read := world.fleet_hold(v_fa);
  select * into v_q from world.quote(v_far, v_gid[1], (20 * v_ships)::numeric, 'sell', null, v_fa);
  if v_read #>> '{cargo,0,by}' <> 'job' or v_read #>> '{cargo,0,sell_at}' <> v_farc or (v_read #>> '{cargo,0,sale}')::bigint <> v_q.total
     or v_read #>> '{cargo,1,by}' <> 'here' or v_read #>> '{cargo,1,sell_at}' <> 'LIS' then
    raise exception 'FH_JOB: her fixed job does not name its good''s sell harbour, or names it for another good: %', left(v_read::text, 600);
  end if;
  update public.fleet_jobs set params = params || '{"end": "store"}'::jsonb where fleet_id = v_fa;
  v_read := world.fleet_hold(v_fa);
  if v_read #>> '{cargo,0,by}' <> 'here' or v_read #>> '{cargo,0,sell_at}' <> 'LIS' then
    raise exception 'FH_JOB: a job that brings home named a sale: %', left(v_read::text, 600);
  end if;
  delete from public.fleet_jobs where fleet_id = v_fa;
  raise notice 'PASS: FH_JOB — a fixed job % LIS to %: its good is quoted at % (%), the other good where she lies; brought home, where she lies', v_g[1], v_farc, v_farc, v_q.total;

  -- FH_PLAN: a real plan, SAIL then SELL the first good
  v_r := cmd.issue_lines(v_fa, jsonb_build_array(jsonb_build_object('text', 'SAIL ' || v_toc, 'path', public.sea_course(v_lis, v_to)),
                                                 jsonb_build_object('text', format('SELL %s ALL', v_g[1]))), null);
  if (v_r->>'ok')::boolean is not true or (select f.status from public.fleets f where f.id = v_fa) <> 'SAILING'
     or not exists (select 1 from public.orders o where o.fleet_id = v_fa and o.verb = 'SELL' and o.status = 'pending') then
    raise exception 'PROOF 263 FAIL: the plan did not send her to sea with her SELL waiting: % / %', v_r,
      (select jsonb_agg(jsonb_build_object('t', o.raw_text, 's', o.status, 'e', o.error_code) order by o.seq) from public.orders o where o.fleet_id = v_fa);
  end if;
  v_read := world.fleet_hold(v_fa);
  select * into v_q from world.quote(v_to, v_gid[1], (20 * v_ships)::numeric, 'sell', null, v_fa);
  if v_read #>> '{cargo,0,by}' <> 'order' or v_read #>> '{cargo,0,sell_at}' <> v_toc or (v_read #>> '{cargo,0,sale}')::bigint <> v_q.total
     or v_read #>> '{cargo,1,by}' <> 'bound' or v_read #>> '{cargo,1,sell_at}' <> v_toc
     or (v_read #>> '{cargo,1,sale}')::bigint <> (select t.total from world.quote(v_to, v_gid[3], (10 * v_ships)::numeric, 'sell', null, v_fa) t) then
    raise exception 'FH_PLAN: under way, her goods are not quoted at her destination by order and bound: %', left(v_read::text, 600);
  end if;
  raise notice 'PASS: FH_PLAN — under way to %: % by her queued SELL fetches %, % by her course fetches %', v_toc, v_g[1], v_read #>> '{cargo,0,sale}', v_g[3], v_read #>> '{cargo,1,sale}';

  -- FH_SHUT: her destination stops trading the third good
  delete from public.port_goods pg where pg.port_id = v_to and pg.good_id = v_gid[3];
  v_read := world.fleet_hold(v_fa);
  v_row := v_read->'cargo'->1;
  if v_row->>'good' <> v_g[3] or (v_row->>'units')::numeric <> 10 * v_ships or v_row ? 'sell_at' or v_row ? 'by' or v_row ? 'sale' or v_row ? 'sale_each' or v_row ? 'profit'
     or not (v_read->'cargo'->0) ? 'sale' then
    raise exception 'FH_SHUT: a harbour that does not trade the good still quotes it, or the other good lost its quote: %', left(v_read::text, 600);
  end if;
  raise notice 'PASS: FH_SHUT — % trades no %: the row keeps its % units and says no harbour and no sale', v_toc, v_g[3], v_row->>'units';

  -- FH_DOOR
  if (select p.provolatile from pg_proc p where p.oid = 'world.fleet_hold(uuid)'::regprocedure) <> 's'
     or (select count(*) from public.client_rpc_entry_points() e
          where (e.schema_name, e.function_name, e.arg_types) = ('world', 'fleet_hold', 'uuid') and e.fn is not null
            and has_function_privilege('authenticated', e.fn, 'execute') and not has_function_privilege('anon', e.fn, 'execute')
            and not has_function_privilege('service_role', e.fn, 'execute')) <> 1 then
    raise exception 'FH_DOOR: the read is not STABLE, or not registered for authenticated alone';
  end if;
  raise notice 'PASS: FH_DOOR — world.fleet_hold(uuid) is STABLE, registered, and authenticated alone';
end
$p$;
