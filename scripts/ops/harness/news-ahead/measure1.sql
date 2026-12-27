do $$ begin if inet_server_addr() is not null then raise exception 'local PGlite world only: this scene writes'; end if; end $$;
update public.world_config set value = 'true'::jsonb where key in ('map_squares_on', 'world_events_enabled', 'week_prices_enabled', 'economy_closed', 'price_fall_enabled', 'seen_prices_enabled');
update public.world_config set value = '1'::jsonb where key = 'price_fall_half_share';
select public.week_turn(now());
do $s$
declare
  c_a constant uuid := '00000000-0599-4000-8000-0000000000a1';
  c_n constant uuid := '00000000-0599-4000-8000-0000000000c1';
  v_p uuid; v_code text; v_a uuid; v_n uuid; v_fa uuid; v_fn uuid; v_ship uuid; v_shipn uuid;
  v_x uuid; v_xc text; v_y uuid; v_yc text; v_tgt numeric; r record; v_q record; v_q0 record; v_r jsonb; v_bal numeric; v_coin0 numeric; v_coin1 numeric;
begin
  -- how many open harbours could hold an event under the new rule (>= 3 goods of the kind the city does not sell)
  raise notice 'eligible: %', (select jsonb_build_object(
    'famine_notoffered3', count(*) filter (where nf >= 3), 'festival_notoffered3', count(*) filter (where nv >= 3),
    'offered_food_avg', round(avg(of), 1), 'offered_food_max', max(of), 'offered_fest_avg', round(avg(ov), 1), 'offered_fest_max', max(ov))
    from (select p.id,
            (select count(*) from public.port_goods pg join public.goods g on g.id = pg.good_id where pg.port_id = p.id and g.category in ('food','grain') and not public.port_offers(pg.port_id, pg.good_id) and pg.stock_target > 0) nf,
            (select count(*) from public.port_goods pg join public.goods g on g.id = pg.good_id where pg.port_id = p.id and g.category in ('drink','gems','art') and not public.port_offers(pg.port_id, pg.good_id) and pg.stock_target > 0) nv,
            (select count(*) from public.port_goods pg join public.goods g on g.id = pg.good_id where pg.port_id = p.id and g.category in ('food','grain') and public.port_offers(pg.port_id, pg.good_id)) of,
            (select count(*) from public.port_goods pg join public.goods g on g.id = pg.good_id where pg.port_id = p.id and g.category in ('drink','gems','art') and public.port_offers(pg.port_id, pg.good_id)) ov
            from public.ports p where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id))) z);
  select p.id, p.code into v_p, v_code from public.ports p where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id)) and p.code in ('SEV','SVQ','CAD','OPO','LIS') order by case p.code when 'SEV' then 0 when 'SVQ' then 1 when 'CAD' then 2 else 3 end limit 1;
  raise notice 'port %', v_code;
  -- the whole want of a famine there, a want-period: the units and the extra coin at x2 (the bid, the week's list)
  for r in select k.code, k.categories, public.want_mult_of(k.magnitude_pct) m, k.duration_seconds from public.buff_kinds k where k.code in ('FAMINE','FESTIVAL') loop
    raise notice '% at %: %', r.code, v_code, (select jsonb_build_object('goods', count(*), 'goods_not_offered', count(*) filter (where not o),
        'cap_units_period', round(sum(cap)), 'cap_units_period_not_offered', round(sum(cap) filter (where not o)),
        'extra_coin_period_all', round(sum(cap * bid * (r.m - 1))), 'extra_coin_period_not_offered', round(sum(cap * bid * (r.m - 1)) filter (where not o)),
        'periods', ceil(r.duration_seconds / public.wc_num('want_period_seconds')), 'median_target', percentile_cont(0.5) within group (order by tgt), 'median_bid', round(percentile_cont(0.5) within group (order by bid)::numeric, 1))
      from (select public.port_offers(pg.port_id, pg.good_id) o, round(0.25 * pg.stock_target, 2) cap, pg.stock_target tgt, (select pr.bid from world.price(pg.port_id, pg.good_id) pr) bid
              from public.port_goods pg join public.goods g on g.id = pg.good_id where pg.port_id = v_p and g.category = any (r.categories) and pg.stock_target > 0) z);
  end loop;
  begin v_bal := public.treasury_balance(v_p); exception when others then v_bal := null; end;
  raise notice 'purse of %: %', v_code, v_bal;

  v_a := public.new_house(c_a, 'Casa da Fome 599', 'PRT');
  v_n := public.new_house(c_n, 'Casa Mercante 599', 'PRT');
  select f.id into v_fa from public.fleets f where f.player_id = v_a order by f.id limit 1;
  select f.id into v_fn from public.fleets f where f.player_id = v_n order by f.id limit 1;
  update public.players set is_npc = true, auth_uid = null where id = v_n;
  update public.fleets set status = 'DOCKED', port_id = v_p, lat = null, lon = null where id in (v_fa, v_fn);
  update public.ships set water_t = 0, food_t = 0, cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb where fleet_id in (v_fa, v_fn);
  select s.id into v_ship from public.ships s where s.fleet_id = v_fa order by s.id limit 1;
  select s.id into v_shipn from public.ships s where s.fleet_id = v_fn order by s.id limit 1;
  perform cmd.assume_identity(c_a);
  -- X: a food the city does not sell, of middling depth; Y: a food it sells
  select pg.good_id, g.code, pg.stock_target into v_x, v_xc, v_tgt from public.port_goods pg join public.goods g on g.id = pg.good_id
   where pg.port_id = v_p and g.category = 'food' and not public.port_offers(pg.port_id, pg.good_id) and pg.stock_target between 500 and 900 order by g.code limit 1;
  select pg.good_id, g.code into v_y, v_yc from public.port_goods pg join public.goods g on g.id = pg.good_id
   where pg.port_id = v_p and g.category in ('food','grain') and public.port_offers(pg.port_id, pg.good_id) and pg.stock >= 80 order by g.code limit 1;
  raise notice 'X % (depth %), Y %', v_xc, v_tgt, v_yc;
  select * into v_q0 from world.quote(v_p, v_x, 72, 'sell', null, v_fa);
  raise notice 'plain: 72 X fetch %, 300 fetch %', v_q0.total, (select q.total from world.quote(v_p, v_x, 300, 'sell', null, v_fa) q);
  -- THE HOLE TODAY: buy Y here, the famine starts, sell it back
  if v_y is not null then
    v_r := cmd.do_buy(v_fa, jsonb_build_object('good', v_y, 'qty', 72));
    raise notice 'bought 72 Y for %', v_r->>'total';
  end if;
  insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
    values ('FAMINE', v_p, null, now() - interval '1 minute', now() + interval '6 hours', 'event:measure-599');
  update public.port_goods pg set want_period = coalesce(pg.want_period, public.want_period(now())) from public.goods g where g.id = pg.good_id and pg.port_id = v_p and g.category in ('food','grain');
  if v_y is not null then
    raise notice 'TODAY: selling the 72 Y back in the famine would fetch % (want %)', (select q.total from world.quote(v_p, v_y, 72, 'sell', null, v_fa) q), (select to_jsonb(w) from world.want_left(v_p, v_y) w);
  end if;
  -- the famine price under the week's list and the fall, half share 1 and 0.2
  raise notice 'want X: %', (select to_jsonb(w) from world.want_left(v_p, v_x) w);
  raise notice 'famine, half 1: 72 X fetch %, 144 %, 300 %', (select q.total from world.quote(v_p, v_x, 72, 'sell', null, v_fa) q), (select q.total from world.quote(v_p, v_x, 144, 'sell', null, v_fa) q), (select q.total from world.quote(v_p, v_x, 300, 'sell', null, v_fa) q);
  update public.world_config set value = '0.2'::jsonb where key = 'price_fall_half_share';
  raise notice 'famine, half 0.2: 72 X fetch %, 144 %, 300 % (plain 72: %, 300: %)', (select q.total from world.quote(v_p, v_x, 72, 'sell', null, v_fa) q), (select q.total from world.quote(v_p, v_x, 144, 'sell', null, v_fa) q), (select q.total from world.quote(v_p, v_x, 300, 'sell', null, v_fa) q),
     (select q.total from (select set_config('byeharu.want_off','on',true)) s, world.quote(v_p, v_x, 72, 'sell', null, v_fa) q), (select q.total from world.quote(v_p, v_x, 300, 'sell', null, v_fa) q);
  perform set_config('byeharu.want_off','',true);
  update public.world_config set value = '1'::jsonb where key = 'price_fall_half_share';
  -- a house sells into it today: paid the famine price, and it fills the tally
  update public.ships set cargo = jsonb_build_object(v_xc, 72) where id = v_shipn;
  v_r := cmd.do_sell(v_fn, jsonb_build_object('good', v_x, 'qty_mode', 'ALL'));
  raise notice 'TODAY: a house sells 72 X for % (plain %); want left after: %', v_r->>'total', v_q0.total, (select to_jsonb(w) from world.want_left(v_p, v_x) w);
  -- a company's storage sale into it
  perform public.storage_put(v_a, v_p, v_x, 100, 10);
  v_r := public.storage_sale_for(v_a, v_p, v_x, 72);
  raise notice 'storage sale of 72 X: %', v_r;
end $s$;
select 1 as done;
