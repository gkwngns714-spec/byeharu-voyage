// WHAT DO A BARCA'S FIRST, SECOND AND THIRD HOLD OF THE SAME GOOD AT THE SAME CITY FETCH IN ONE WEEK? (0596, the knob price_fall_half_share)
// Run: node scripts/ops/harness/economy-pass/holds.mjs [--nation=PRT]
// For every good the capital offers and every harbour within 15 minutes' sailing: the share of the city's list a hold is paid, by the
// one rule (public.price_fall_at, a step every trade_step_tuns units, half = price_fall_half_share x greatest(the row's depth, price_fall_min_target)), at six settings of those two knobs,
// for a full hold (180 t / the good's bulk) and for what 40,000 coins buy of it. The chain's world; nothing reads production.
import { applyChainCached } from '../../../db/apply-chain.mjs'
const NATION = (process.argv.find((a) => a.startsWith('--nation=')) ?? '--nation=PRT').slice(9)
const { db } = await applyChainCached({ log: () => {} })
await db.exec('select setseed(0.596)')
await db.query(`update public.world_config set value = 'true'::jsonb where key in ('week_prices_enabled', 'price_fall_enabled', 'sea_courses_enabled', 'map_squares_on')`)
await db.query(`select public.tick_market_drift(now(), null)`)
const rows = (
  await db.query(
    `with home as (select p.id from public.ports p join public.nations n on n.capital_port_code = p.code where n.code = $1 and p.kind = 'HARBOUR'),
     pairs as (
       select g.code as good, d.code as city, ps.stock_target as depth,
              floor(180 / g.bulk) as full_hold, least(floor(180 / g.bulk), floor(40000 / nullif(ph.list_mid, 0))) as starter
         from home join public.port_goods ph on ph.port_id = home.id and public.port_offers(ph.port_id, ph.good_id)
         join public.goods g on g.id = ph.good_id
         join public.ports d on d.kind = 'HARBOUR' and d.id <> home.id and not public.square_shut(public.harbour_square(d.id))
         join lateral voyage.reach_from(home.id) rf on rf.port_id = d.id and rf.nm * 1.304 <= 900
         join public.port_goods ps on ps.port_id = d.id and ps.good_id = g.id),
     k as (select * from (values (1, 400), (0.2, 400), (0.4, 2000), (0.3, 2000), (0.25, 2000), (0.2, 2000), (0.2, 3000)) v(share, floor_units)),
     sized as (select p.*, s.size, case s.size when 'full hold' then p.full_hold else p.starter end as units from pairs p cross join (values ('full hold'), ('40,000 coins')) s(size)),
     held as (
       select z.size, k.share || ' x max(depth, ' || k.floor_units || ')' as share, h.n, z.good, z.city,
              (select avg(public.price_fall_at(u::numeric, public.wc_num('trade_step_tuns'), k.share * greatest(z.depth, k.floor_units), public.wc_num('price_fall_power'), public.wc_num('price_fall_floor')))
                 from generate_series(((h.n - 1) * z.units)::int, (h.n * z.units)::int - 1) u) as paid
         from sized z cross join k cross join generate_series(1, 4) h(n) where z.units >= 1)
     select size, share, n as hold, count(*) as rows, round(percentile_cont(0.1) within group (order by paid)::numeric * 100) as p10,
            round(percentile_cont(0.5) within group (order by paid)::numeric * 100) as median, round(percentile_cont(0.9) within group (order by paid)::numeric * 100) as p90
       from held group by 1, 2, 3 order by 1, 2, 3`,
    [NATION],
  )
).rows
console.log('share of the list a hold is paid (per cent): size | half share | hold | rows | shallowest tenth | median row | deepest tenth')
for (const r of rows) console.log(`${r.size.padEnd(13)} ${String(r.share).padEnd(24)} hold ${r.hold}  ${String(r.rows).padStart(4)}  ${String(r.p10).padStart(3)}  ${String(r.median).padStart(3)}  ${String(r.p90).padStart(3)}`)
await db.close()
