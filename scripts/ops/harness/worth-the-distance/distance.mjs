// DOES SAILING FAR PAY? The best profit after all costs, per trip and per minute, against sailing time. (0606)
// Run: node scripts/ops/harness/worth-the-distance/distance.mjs [--weeks=6] [--nations=PRT,ESP,ENG,NLD,FRA] [--set=key:value,...]
//
// The chain's world, lit like production (LIT below), never production. For each of several WEEKS' PRICE LISTS (the market is
// walked on a week and the list turned, with a fixed seed a week), each START HARBOUR (a founding country's capital) and two
// fleets (a newcomer's one Barca with 40,000; three Barcas with 400,000), every cargo the harbour offers is quoted to the harbours
// she can reach, by the server's own figures: what she can buy (public.fleet_buy_capacity: hold, stock, the day's limit, purse), cut
// to the sale harbour's day limit (world.daily_cap_remaining), the buy and the sale (world.quote, so the fall of a big lot is in it),
// the tax (public.profit_tax), and the trip's seconds, wages, stores and dock fees (public.job_trip). Holds 2 and 3 are the same lot
// sold again in the week (world.quote of 2 and 3 lots, less the lots before). A minute is of sailing plus 60 s in port.
// --set moves knobs after the lighting and before the lists are drawn (to measure a change before it is a migration).
import { applyChainCached } from '../../../db/apply-chain.mjs'
const arg = (n, d) => (process.argv.find((a) => a.startsWith(`--${n}=`)) ?? `--${n}=${d}`).slice(n.length + 3)
const WEEKS = Number(arg('weeks', '6'))
const NATIONS = arg('nations', 'PRT,ESP,ENG,NLD,FRA').split(',')
const SET = arg('set', '').split(',').filter(Boolean).map((s) => s.split(':'))
const LIT = ['seen_prices_enabled', 'week_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled', 'first_hour_enabled', 'goods_mastery_enabled', 'sea_courses_enabled', 'map_squares_on', 'run_guard_enabled', 'jobs_wait_enabled']
const BANDS = [[0, 60, 'under 1 min'], [60, 180, '1 to 3 min'], [180, 480, '3 to 8 min'], [480, 1200, '8 to 20 min'], [1200, 1e9, 'over 20 min']]
const { db } = await applyChainCached({ log: () => {} })
const q = async (s, p) => (await db.query(s, p)).rows
const num = (v) => (v === null || v === undefined ? null : Number(v))
await db.query(`update public.world_config set value = 'true'::jsonb where key = any($1)`, [LIT])
for (const [k, v] of SET) await db.query(`update public.world_config set value = $2::jsonb where key = $1`, [k, v])
// a haul knob moved: the stored hauls are filled again from the one derivation (world.haul_rows), as a migration that moves one does
if (SET.some(([k]) => k.startsWith('haul_'))) {
  await db.query(`update public.port_goods pg set haul_nm = r.haul_nm, haul = r.haul from world.haul_rows() r where r.port_id = pg.port_id and r.good_id = pg.good_id and (pg.haul is distinct from r.haul or pg.haul_nm is distinct from r.haul_nm)`)
}
const out = []
let founded = 0
for (let w = 0; w < WEEKS; w++) {
  await db.query(`select setseed($1)`, [0.11 * (w + 1)])
  await db.query(`select public.tick_market_drift(now() + make_interval(days => $1), null)`, [7 * w])
  await db.exec('begin')
  for (const nation of NATIONS) {
    const uid = `00000000-0606-4000-8000-${String(++founded).padStart(12, '0')}`
    await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [uid, JSON.stringify({ sub: uid })])
    const made = (await q(`select cmd.found_house($1, $2) as j`, [`Casa Longe ${founded}`, nation]))[0].j
    if (!made.ok) { console.error('founding refused', nation, JSON.stringify(made).slice(0, 200)); continue }
    const me = (await q(`select p.id as player, f.id as fleet, f.port_id as port, pt.code from public.players p join public.fleets f on f.player_id = p.id join public.ports pt on pt.id = f.port_id where p.auth_uid = $1`, [uid]))[0]
    for (const fleet of ['one Barca, 40,000', 'three Barcas, 400,000']) {
      if (fleet.startsWith('three')) {
        await db.exec(`set local session_replication_role = replica`)   // the house's ship limit is a trigger: this fleet is a measure, not a purchase
        await db.query(`insert into public.ships select (jsonb_populate_record(null::public.ships, to_jsonb(s) || jsonb_build_object('id', gen_random_uuid(), 'is_flagship', false, 'name', s.name || ' ' || n))).* from public.ships s, generate_series(1, 2) n where s.fleet_id = $1 and s.is_flagship`, [me.fleet])
        await db.exec(`set local session_replication_role = origin`)
        await db.query(`update public.players set ducats = 400000 where id = $1`, [me.player])
      }
      const rows = await q(
        `with g as (
           select g.id, g.code, c.cap, pg.list_mid as home from public.port_goods pg join public.goods g on g.id = pg.good_id,
                  lateral (select public.fleet_buy_capacity($1, g.id) as cap) c
            where pg.port_id = $3 and public.port_offers(pg.port_id, g.id) and coalesce((c.cap->>'max_qty')::numeric, 0) >= 1),
         d as (select p.id as port_id, p.code, (e->>'nm')::numeric as nm, array(select jsonb_array_elements_text(coalesce(e->'stops', '[]'::jsonb))) as stops
                 from jsonb_array_elements(world.board_passages($2, $1, $3, (select sr.cap_nm from public.supply_reach($1) sr))) e
                 join public.ports p on p.id = (e->>'port_id')::uuid where e->>'nm' is not null and p.id <> $3),
         pairs as (
           select g.id, g.code, g.cap, d.code as dest, d.port_id, d.stops, d.nm, ps.list_mid / g.home as ratio,
                  case when d.nm * 1.304 < 60 then 0 when d.nm * 1.304 < 180 then 1 when d.nm * 1.304 < 480 then 2 when d.nm * 1.304 < 1200 then 3 else 4 end as band
             from g cross join d join public.port_goods ps on ps.port_id = d.port_id and ps.good_id = g.id where ps.list_mid > g.home),
         cut as (select * from (select p.*, row_number() over (partition by p.band order by p.ratio desc) as r from pairs p) x where x.r <= 10)
         select c.code as good, c.dest, c.nm, c.ratio, n.n as units, b.cost, s1.t as g1, s2.t as g2, s3.t as g3, tr.j as trip,
                coalesce(public.profit_tax(c.port_id, s1.t - b.cost, $2), 0) as tax
           from cut c
           cross join lateral (select least((c.cap->>'max_qty')::numeric, floor(coalesce(world.daily_cap_remaining($2, c.port_id, c.id), 1e9))) as n) n
           cross join lateral (select case when n.n = (c.cap->>'max_qty')::numeric then (c.cap->>'est_total')::numeric else (select x.total from world.quote($3, c.id, n.n, 'buy', null, $1) x) end as cost) b
           cross join lateral (select x.total as t from world.quote(c.port_id, c.id, n.n, 'sell', null, $1) x) s1
           cross join lateral (select x.total as t from world.quote(c.port_id, c.id, n.n * 2, 'sell', null, $1) x) s2
           cross join lateral (select x.total as t from world.quote(c.port_id, c.id, n.n * 3, 'sell', null, $1) x) s3
           cross join lateral (select public.job_trip($1, $3, c.stops || c.dest, true) as j) tr
          where n.n >= 1`,
        [me.fleet, me.player, me.port],
      )
      for (const [lo, hi, name] of BANDS) {
        const band = rows.map((r) => {
          const secs = num(r.trip?.seconds), fee = num(r.trip?.total) ?? 0
          const net = num(r.g1) - num(r.cost) - num(r.tax) - fee
          return { secs, net, perMin: net / ((secs + 60) / 60), net2: num(r.g2) - num(r.g1) - num(r.cost) - fee, net3: num(r.g3) - num(r.g2) - num(r.cost) - fee, fee, cost: num(r.cost), ratio: num(r.ratio), good: r.good, dest: r.dest, tax: num(r.tax) }
        }).filter((r) => r.secs !== null && r.secs >= lo && r.secs < hi)
        const best = band.reduce((a, b) => (a && a.net >= b.net ? a : b), null)
        const fast = band.reduce((a, b) => (a && a.perMin >= b.perMin ? a : b), null)
        out.push({ week: w, start: me.code, fleet, band: name, n: band.length, best, fast })
      }
    }
  }
  await db.exec('rollback')
}
const med = (xs) => { const s = xs.filter((x) => x !== null && Number.isFinite(x)).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null }
const f = (n) => (n === null ? '-' : Math.round(n).toLocaleString('en-US'))
for (const fleet of ['one Barca, 40,000', 'three Barcas, 400,000']) {
  console.log(`\n== ${fleet}: the best trade of each sailing time, the median over ${WEEKS} weeks' lists x ${NATIONS.length} start harbours ==`)
  console.log('sailing time   | cases with a gain | best per trip (lowest, median, highest) | that trip a minute | hold 2 | hold 3 | best per minute | sails (s) | gap (sell list / buy list) | fees a trip')
  for (const [, , name] of BANDS) {
    const c = out.filter((o) => o.fleet === fleet && o.band === name)
    const g = c.filter((o) => o.best && o.best.net > 0)
    const nets = g.map((o) => o.best.net)
    console.log(`${name.padEnd(14)} | ${g.length} of ${c.length} | ${f(Math.min(...nets))}, ${f(med(nets))}, ${f(Math.max(...nets))} | ${f(med(g.map((o) => o.best.perMin)))} | ${f(med(g.map((o) => o.best.net2)))} | ${f(med(g.map((o) => o.best.net3)))} | ${f(med(g.map((o) => o.fast.perMin)))} | ${f(med(g.map((o) => o.best.secs)))} | ${med(g.map((o) => o.best.ratio))?.toFixed(2)} | ${f(med(g.map((o) => o.best.fee)))}`)
  }
  // who wins a minute, case by case
  const cases = new Map()
  for (const o of out.filter((x) => x.fleet === fleet && x.fast && x.fast.perMin > 0)) {
    const k = `${o.week}/${o.start}`
    if (!cases.has(k) || cases.get(k).fast.perMin < o.fast.perMin) cases.set(k, o)
  }
  const wins = {}
  for (const o of cases.values()) wins[o.band] = (wins[o.band] ?? 0) + 1
  console.log(`the best coin a minute is in: ${BANDS.map(([, , n]) => `${n} ${wins[n] ?? 0}`).join(', ')} (of ${cases.size} cases)`)
  const trip = new Map()
  for (const o of out.filter((x) => x.fleet === fleet && x.best && x.best.net > 0)) {
    const k = `${o.week}/${o.start}`
    if (!trip.has(k) || trip.get(k).best.net < o.best.net) trip.set(k, o)
  }
  const tw = {}
  for (const o of trip.values()) tw[o.band] = (tw[o.band] ?? 0) + 1
  console.log(`the best coin a trip is in:   ${BANDS.map(([, , n]) => `${n} ${tw[n] ?? 0}`).join(', ')}`)
}
if (process.argv.includes('--rows')) for (const o of out) if (o.best) console.log(o.week, o.start, o.fleet.slice(0, 5), o.band, o.best.good, o.best.dest, f(o.best.net), f(o.best.perMin), o.best.secs, o.best.ratio.toFixed(2))
await db.close()
