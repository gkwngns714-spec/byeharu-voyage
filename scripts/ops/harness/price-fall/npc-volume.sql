-- 0589, the default "merchants' sales are not counted" (price_fall_npc_share 0): how much do merchants sell against companies?
-- Read-only, one statement: the SOLD events of the last 2 hours (a merchant's events are kept about 3 hours), through the partial
-- index events_trades_window. `week_x` = 84 (two hours to a week). Read: `merchant_pairs_over_half` is how many city-goods merchants
-- alone would push past the units at which the city pays half (0.2 x greatest(stock_target, 400)) within ONE week if they were counted.
-- If that is a large share of `merchant_pairs`, the default stands; if it is near 0, price_fall_npc_share may be raised.
begin transaction read only;
set local statement_timeout = '15s';
with s as materialized (
  select e.payload ->> 'port' as port, e.payload ->> 'good' as good, pl.is_npc, sum((e.payload ->> 'qty')::numeric) as units, count(*) as sales
    from public.events e join public.players pl on pl.id = e.player_id
   where e.kind = 'SOLD' and e.created_at > now() - interval '2 hours'
   group by 1, 2, 3
), m as materialized (
  select s.port, s.good, s.units, s.sales, 0.2 * greatest(pg.stock_target, 400) as half
    from s join public.ports p on p.code = s.port and p.kind = 'HARBOUR'
    join public.goods g on g.name = s.good
    join public.port_goods pg on pg.port_id = p.id and pg.good_id = g.id
   where s.is_npc
)
select (select jsonb_build_object('sales', coalesce(sum(s.sales), 0), 'units', coalesce(sum(s.units), 0), 'pairs', count(*)) from s where s.is_npc) as merchants_2h,
       (select jsonb_build_object('sales', coalesce(sum(s.sales), 0), 'units', coalesce(sum(s.units), 0), 'pairs', count(*)) from s where not s.is_npc) as companies_2h,
       (select count(*) from m) as merchant_pairs,
       (select count(*) from m where m.units * 84 > m.half) as merchant_pairs_over_half,
       (select count(*) from m where m.units * 84 > 3 * m.half) as merchant_pairs_at_floor,
       (select percentile_disc(array[0.5, 0.9, 0.99]) within group (order by round(m.units * 84 / m.half, 1)) from m) as week_units_over_half_pct,
       (select jsonb_agg(x) from (select m.port, m.good, m.units as units_2h, round(m.units * 84) as week_x, round(m.half) as half from m order by m.units desc limit 10) x) as top_sinks;
rollback;
