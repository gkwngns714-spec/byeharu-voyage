// measure.mjs: HOW OFTEN, AND BY HOW MUCH, THE DAY'S WEATHER DELAYS A COMPANY'S TRIP, before and after 0602 (LOCAL PGlite only; not in CI).
//   node scripts/ops/harness/short-weather/measure.mjs [trips a length]
// One company's Barca sails from Lisbon to the harbour nearest to 1, 5, 15 and 60 real minutes off, again and again (each departure is
// a new voyage, so a new seed), and the game's own predicted arrival (voyage.arrival_at, which rolls every day as voyage.settle will and
// writes nothing) is read twice for the SAME voyage: with hazard_delay_max_share at 1000 (the rule before 0602) and at 0.25. Each
// departure is taken back. The seas, their dice and the kinds' mix are the world's own.
import { applyChainCached } from '../../../db/apply-chain.mjs'
const N = Number(process.argv[2] ?? 4000)
const { db } = await applyChainCached({ log: () => {} })
const one = async (sql, p) => (await db.query(sql, p)).rows[0]
await db.exec('begin')
await db.exec(`update public.world_config set value = 'false'::jsonb where key = 'sea_choices_enabled'`)
const uid = '00000000-0602-4000-8000-0000000051a1'
const player = (await one(`select public.new_house($1::uuid, 'Casa da Medida 0602', 'PRT') as id`, [uid])).id
const fleet = (await one(`select id from public.fleets where player_id = $1`, [player])).id
const lis = (await one(`select id from public.ports where code = 'LIS'`)).id
await db.query(`update public.ships set water_t = 500, food_t = 500 where fleet_id = $1`, [fleet])
const out = []
for (const minutes of [1, 5, 15, 60]) {
  // a first departure to the nearest harbour gives her seconds a mile; the harbour whose trip is nearest to the length asked is taken
  const cands = (await db.query(`select b.id, b.code, r.nm from voyage.reach_from($1::uuid) r join public.ports b on b.id = r.port_id and b.kind = 'HARBOUR'
                                  where public.sea_course($1::uuid, b.id) is not null order by r.nm`, [lis])).rows
  let best = null
  for (const c of cands) {
    await db.exec('savepoint s')
    await db.query(`update public.fleets set status = 'DOCKED', port_id = $2 where id = $1`, [fleet, lis])
    const v = (await one(`select voyage.depart($1::uuid, voyage.segments_from_course(public.sea_course($2::uuid, $3::uuid)), $2::uuid, $3::uuid, now()) as v`, [fleet, lis, c.id])).v
    const secs = Number((await one(`select extract(epoch from eta - departed_at) as s from public.voyages where id = $1`, [v])).s)
    await db.exec('rollback to savepoint s')
    if (best === null || Math.abs(secs - minutes * 60) < Math.abs(best.secs - minutes * 60)) best = { ...c, secs }
    if (secs > minutes * 60 * 1.6) break
  }
  const rows = []
  for (let i = 0; i < N; i++) {
    await db.exec('savepoint s')
    await db.query(`update public.fleets set status = 'DOCKED', port_id = $2 where id = $1`, [fleet, lis])
    const v = (await one(`select voyage.depart($1::uuid, voyage.segments_from_course(public.sea_course($2::uuid, $3::uuid)), $2::uuid, $3::uuid, now()) as v`, [fleet, lis, best.id])).v
    await db.exec(`update public.world_config set value = to_jsonb(1000) where key = 'hazard_delay_max_share'`)
    const a = Number((await one(`select extract(epoch from voyage.arrival_at($1::uuid, now() + interval '900 days') - departed_at) as s from public.voyages where id = $1`, [v])).s)
    await db.exec(`update public.world_config set value = to_jsonb(0.25) where key = 'hazard_delay_max_share'`)
    const b = Number((await one(`select extract(epoch from voyage.arrival_at($1::uuid, now() + interval '900 days') - departed_at) as s from public.voyages where id = $1`, [v])).s)
    rows.push([a, b])
    await db.exec('rollback to savepoint s')
  }
  const stat = (k) => {
    const late = rows.map((r) => r[k] - best.secs).filter((d) => d > 1).sort((x, y) => x - y)
    const early = rows.filter((r) => r[k] < best.secs - 1).length
    const q = (p) => (late.length ? Math.round(late[Math.min(late.length - 1, Math.floor(late.length * p))]) : 0)
    return { delayed: late.length, share: +(late.length / N * 100).toFixed(2), median_s: q(0.5), p90_s: q(0.9), worst_s: late.length ? Math.round(late[late.length - 1]) : 0,
             mean_added_s: +(late.reduce((n, d) => n + d, 0) / N).toFixed(2), early }
  }
  const row = { minutes, to: best.code, nm: Number(best.nm), trip_s: Math.round(best.secs), trips: N, before: stat(0), after: stat(1) }
  out.push(row)
  console.log(JSON.stringify(row))
}
await db.exec('rollback')
process.exit(0)
