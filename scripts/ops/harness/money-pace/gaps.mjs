// HOW WIDE DOES ONE WEEK'S LIST OPEN THE GAP BETWEEN NEAR HARBOURS, AND WHICH TERM OPENS IT? (the chain's world, no houses trading)
// Run: node scripts/ops/harness/money-pace/gaps.mjs [--weeks=6]
// For each seeded week: every good a harbour of an open square really sells (public.port_offers), against every harbour of an open
// square within 60 sailed miles (about a minute) whose culture takes it: the sell list over the buy list, and the terms of both rows.
import { applyChainCached } from '../../../db/apply-chain.mjs'
const WEEKS = Number((process.argv.find((a) => a.startsWith('--weeks=')) ?? '--weeks=6').slice(8))
const { db } = await applyChainCached({ log: () => {} })
const q = async (s, p) => (await db.query(s, p)).rows
await db.query(`update public.world_config set value = 'true'::jsonb where key in ('week_prices_enabled', 'price_fall_enabled', 'sea_courses_enabled', 'map_squares_on')`)
for (let w = 0; w < WEEKS; w++) {
  await db.query('select setseed($1)', [0.11 * (w + 1)])
  await db.query(`select public.tick_market_drift(now() + make_interval(days => $1), null)`, [7 * w])
  const t = (await q(`select round(min(pg.season_mod), 3) as s_lo, round(max(pg.season_mod), 3) as s_hi, round(min(pg.drift), 3) as d_lo, round(max(pg.drift), 3) as d_hi,
                             round(min(pg.stock / pg.stock_target), 2) as k_lo, round(max(pg.stock / pg.stock_target), 2) as k_hi, round(max(pg.glut), 2) as glut_hi,
                             round(min(pg.affinity), 2) as a_lo, round(max(pg.affinity), 2) as a_hi, round(min(pg.demand), 2) as dm_lo, round(max(pg.demand), 2) as dm_hi,
                             round(min(pg.list_mid / g.base_value), 2) as p_lo, round(max(pg.list_mid / g.base_value), 2) as p_hi
                        from public.port_goods pg join public.goods g on g.id = pg.good_id join public.ports p on p.id = pg.port_id
                       where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id))`))[0]
  const gaps = await q(
    `with h as (select p.id, p.code, p.culture from public.ports p where p.kind = 'HARBOUR' and not public.square_shut(public.harbour_square(p.id))),
     pairs as (
       select a.code as buy_at, b.code as sell_at, g.code as good, round(rf.nm) as nm, round(pa.list_mid) as buy, round(pb.list_mid) as sell, round(pb.list_mid / pa.list_mid, 2) as gap,
              round(pa.list_mid / g.base_value, 2) as buy_of_base, round(pb.list_mid / g.base_value, 2) as sell_of_base,
              pa.affinity as a_aff, pb.affinity as b_aff, pa.demand as a_dem, pb.demand as b_dem, pa.season_mod as a_sea, pb.season_mod as b_sea, pa.drift as a_dr, pb.drift as b_dr,
              round(pa.stock / pa.stock_target, 2) as a_stock, round(pb.stock / pb.stock_target, 2) as b_stock, g.base_value
         from h a join public.port_goods pa on pa.port_id = a.id and public.port_offers(pa.port_id, pa.good_id)
         join public.goods g on g.id = pa.good_id
         join lateral voyage.reach_from(a.id) rf on rf.nm <= 60
         join h b on b.id = rf.port_id and b.id <> a.id and not public.culture_refuses(b.culture, g.culture_mask)
         join public.port_goods pb on pb.port_id = b.id and pb.good_id = g.id)
     select * from pairs order by gap desc`)
  const g = gaps.map((r) => Number(r.gap)).sort((a, b) => a - b)
  const at = (x) => g[Math.min(g.length - 1, Math.floor(x * g.length))]
  console.log(`\nweek ${w}: ${g.length} one-minute pairs; gap median ${at(0.5)}, top tenth ${at(0.9)}, top hundredth ${at(0.99)}, widest ${g[g.length - 1]}; over 1.5: ${g.filter((x) => x >= 1.5).length}, over 2: ${g.filter((x) => x >= 2).length}`)
  console.log(`  terms in the open squares: season ${t.s_lo}..${t.s_hi}, drift ${t.d_lo}..${t.d_hi}, stock/depth ${t.k_lo}..${t.k_hi}, glut up to ${t.glut_hi}, affinity ${t.a_lo}..${t.a_hi}, demand ${t.dm_lo}..${t.dm_hi}, list/base ${t.p_lo}..${t.p_hi}`)
  for (const r of gaps.slice(0, 5)) console.log(`  ${r.good} ${r.buy_at} ${r.buy} (${r.buy_of_base} of base) -> ${r.sell_at} ${r.sell} (${r.sell_of_base}) x${r.gap}, ${r.nm} nm | affinity ${r.a_aff}/${r.b_aff} demand ${r.a_dem}/${r.b_dem} season ${r.a_sea}/${r.b_sea} drift ${r.a_dr}/${r.b_dr} stock ${r.a_stock}/${r.b_stock}`)
}
await db.close()
