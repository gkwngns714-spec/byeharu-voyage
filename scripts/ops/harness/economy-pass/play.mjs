// ═══════════════════════════════════════════════════════════════════════════════════════════════
// WHAT DOES A PLAYER EARN, AND HOW FAST? Three players, played through the real doors, before and after 0596.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// Run:  node scripts/ops/harness/economy-pass/play.mjs [--half=0.3] [--squares=250000,600000,...] [--runs=5] [--only=before|after]
//       [--nation=PRT] [--gap=0.5] [--kinds=guided,ordinary,greedy] [--quick]      (about a minute; --quick plays the first 2 hours only)
//
// THE WORLD: the chain's own (the prefix cache; the file being built is applied if it is in supabase/migrations), with the switches
// the brief names as lit on production lit here (LIT below), and the week's price list taken once with a fixed seed, so two runs of
// this file quote the same list. NOTHING here reads or writes production.
//
// HOW A TRIP IS PLAYED: every figure is the server's. She buys through cmd.do_buy (the city's list, its stock, the day's allowance,
// her purse, her hold), her fleet is put down at the sale's harbour, the trip's seconds and its wages, stores and dock fees are
// public.job_trip's, and she sells through cmd.do_sell (the week's fall, the tax). Only the sailing itself is not played: the clock
// is this file's (seconds added a trip), so a week takes seconds. At each game day of that clock her day's allowance starts again
// (her public.trade_daily rows are cleared) and the harbours she touched restock (public.tick_market_drift for that harbour, at the
// clock's time). The week does not turn inside a run: one list, one count, as in one real week.
//
// THE THREE PLAYERS (one fleet each: the starting Barca; a second fleet is not played, see the dev-log):
//   guided    does what the game hands her: sells the first cargo where it says, then every time the best paying sale within the
//             first cargo's own limit (first_cargo_max_seconds of sailing), or the nearest paying one when none is that near.
//   ordinary  reads the prices but does not know the best: one of the five best paying sales within 15 minutes' sailing, by a seeded dice.
//   greedy    the best coin an hour every time, any harbour she can reach, and presses Repeat when she leaves.
// A week: 2 hours on the first day, then 1 hour a day (greedy: 2). A map square is bought as soon as her purse holds its price and
// the 40,000 she started with (the ladder is world_config square_prices; the purse is debited, the door's other rules are not played).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
import { applyChainCached } from '../../../db/apply-chain.mjs'

const arg = (name, dflt) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : dflt
}
const QUICK = process.argv.includes('--quick')
const ONLY = arg('only', null)
const NATION = arg('nation', 'PRT')
const LIT = ['seen_prices_enabled', 'week_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled', 'first_cargo_enabled', 'first_hour_enabled', 'goods_mastery_enabled', 'sea_courses_enabled', 'map_squares_on']
const BEFORE = { name: 'before', half: 1, floor: 400, squares: [50000, 100000, 200000, 400000, 800000], runs: 0 }
const AFTER = {
  name: 'after',
  half: Number(arg('half', '0.3')),
  floor: Number(arg('floor', '2000')),
  squares: arg('squares', '50000,200000,600000,1500000,4000000').split(',').map(Number),
  runs: Number(arg('runs', '5')),
}
const RESERVE = 40000
const SECOND_FLEET = 25000
const HOUR = 3600
const DAY = 86400

const { db } = await applyChainCached({ log: () => {} })
const DEBUG = process.argv.includes("--debug")
const dbg = (...a) => DEBUG && console.error(...a)
const q = async (sql, params) => (await db.query(sql, params)).rows
const one = async (sql, params) => (await q(sql, params))[0]
const num = (v) => (v === null || v === undefined ? null : Number(v))

// a statement that may be refused, in its own savepoint: a refusal leaves the run whole
let spN = 0
async function attempt(sql, params) {
  const sp = `sp_${++spN}`
  await db.exec(`savepoint ${sp}`)
  try {
    const r = await q(sql, params)
    await db.exec(`release savepoint ${sp}`)
    return { ok: true, row: r[0] }
  } catch (e) {
    await db.exec(`rollback to savepoint ${sp}`)
    return { ok: false, error: String(e.message ?? e) }
  }
}

function dice(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ── the world, once ──
const WEEK = Number(arg('week', '0'))   // --week=N: the list of the Nth week on (the market walked N weeks with nobody trading, its own seed)
await db.query('select setseed($1)', [WEEK === 0 ? 0.596 : 0.11 * WEEK])
await db.query(`update public.world_config set value = 'true'::jsonb where key = any($1)`, [LIT])
// --floor=0.65: world_config week_list_floor before the list is taken (0611; 0 = the list as before it).
if (arg('floor', null) !== null) await db.query(`update public.world_config set value = to_jsonb($1::numeric) where key = 'week_list_floor'`, [Number(arg('floor', '0'))])
if (arg('floor', null) !== null && Number(arg('floor', '0')) <= 0) await db.query(`update public.world_config set value = '0'::jsonb where key = 'week_shelf_over'`)   // --floor=0 is the whole of 0611 off
// AN INDEPENDENT WEEK (--week over 0): every row's drift drawn afresh at the walk's own resting spread, by the week's seed.
if (WEEK > 0) await db.query(`update public.port_goods set drift_slot = public.drift_slot_of(now() + make_interval(days => ${7 * WEEK})), drift = round(greatest(-public.wc_num('drift_clamp'), least(public.wc_num('drift_clamp'), (public.wc_num('drift_sigma') / sqrt(1 - power(public.wc_num('drift_theta'), 2)))::float8 * sqrt(greatest(0::float8, -2 * ln(greatest(random(), 1e-12::float8)))) * cos(2 * pi() * random()))::numeric), 4)`)
// --terms=file.json: PRODUCTION-LIKE SHELVES. The rows of scripts/ops/harness/money-pace/prod-gaps.sql's answer (the 25 widest
// one-minute pairs read on production): each buy row and sell row is given the stock (as a multiple of its depth), glut and drift
// production's row had (the glut and the drift held to this world's own limits), before the list is taken. The chain's world has no full shelf of its own.
if (arg('terms', null)) {
  const { readFileSync } = await import('node:fs')
  const find = (o) => { if (o && typeof o === 'object') { if (o.widest) return o; for (const k of Object.keys(o)) { const r = find(o[k]); if (r) return r } } return null }
  for (const r of find(JSON.parse(readFileSync(arg('terms', ''), 'utf8'))).widest) {
    for (const [port, st, gl, dr] of [[r.buy_at, r.buy_stock, r.buy_glut, r.buy_drift], [r.sell_at, r.sell_stock, r.sell_glut, r.sell_drift]]) {
      await db.query(`update public.port_goods pg set stock = round(pg.stock_target * $3::numeric, 2), glut = round(greatest(0, least($4::numeric, public.wc_num('glut_max'))), 4), glut_at = now() + make_interval(days => $6), drift = round(greatest(-public.wc_num('drift_clamp'), least($5::numeric, public.wc_num('drift_clamp'))), 4)
                       where pg.port_id = (select p.id from public.ports p where p.code = $1) and pg.good_id = (select g.id from public.goods g where g.code = $2)`, [port, r.good, st, gl, dr, 7 * WEEK])
    }
  }
}
await db.query(`select public.tick_market_drift(now() + make_interval(days => $1), null)`, [7 * WEEK])
// --gap=0.5: THE CAPITAL'S OWN GOODS LISTED AT THIS SHARE OF THE CHAIN'S LIST. The chain's world has no merchants trading, so its
// nearby gaps are small (the best 6-minute trip from Lisbon pays about +4,500); production's Lisbon, where 870 houses unload, listed
// raw silk at 347 against 714 six minutes away on 2026-12-27 (about +40,000 a trip). This makes the list of the founding city like that.
const GAP = Number(arg('gap', '1'))
if (GAP !== 1) {
  await db.query(
    `update public.port_goods pg set list_mid = round(pg.list_mid * $2, 4)
      where pg.port_id = (select p.id from public.ports p join public.nations n on n.capital_port_code = p.code where n.code = $1 and p.kind = 'HARBOUR')
        and public.port_offers(pg.port_id, pg.good_id)`,
    [NATION, GAP],
  )
}
const GAME_DAY = num((await one(`select public.wc_num('game_day_seconds') as v`)).v)
const NEAR_S = num((await one(`select public.wc_num('first_cargo_max_seconds') as v`)).v)
await db.exec(`create table public.sim_dest (from_port uuid, port_id uuid, code text, nm numeric, stops text[], primary key (from_port, port_id))`)

async function destsOf(player, fleet, port) {
  if (!(await one(`select 1 as x from public.sim_dest where from_port = $1 limit 1`, [port]))) {
    await db.query(
      `insert into public.sim_dest
       select $3::uuid, p.id, p.code, (e->>'nm')::numeric, array(select jsonb_array_elements_text(coalesce(e->'stops', '[]'::jsonb)))
         from jsonb_array_elements(world.board_passages($1, $2, $3, (select sr.cap_nm from public.supply_reach($2) sr))) e
         join public.ports p on p.id = (e->>'port_id')::uuid
        where e->>'nm' is not null and p.id <> $3 on conflict do nothing`,
      [player, fleet, port],
    )
  }
}

// every cargo she can buy here against the harbours she can reach: the server's quotes, one statement. To keep a week to seconds the
// pairs are first cut by the two listed prices alone (the 30 widest gaps and the 30 best gaps for the time), then each is quoted whole.
async function options(c, maxSecs, part = 1) {
  await destsOf(c.player, c.fleet, c.port)
  const rows = await q(
    `with g as (
       select g.id, g.code, c.cap, pg.list_mid as home from public.port_goods pg join public.goods g on g.id = pg.good_id,
              lateral (select public.fleet_buy_capacity($1, g.id) as cap) c
        where pg.port_id = $3 and public.port_offers(pg.port_id, g.id) and coalesce((c.cap->>'max_qty')::numeric, 0) >= 1),
     pairs as (
       select g.id, g.code, g.cap, d.code as dest, d.port_id, d.stops, round(d.nm * 1.304) as secs, ps.list_mid / g.home as ratio
         from g join public.sim_dest d on d.from_port = $3 and d.nm * 1.304 <= $4
         join public.port_goods ps on ps.port_id = d.port_id and ps.good_id = g.id
        where ps.list_mid > g.home * 1.02),
     cut as (
       select * from (select p.*, row_number() over (order by p.ratio desc) as a, row_number() over (order by (p.ratio - 1) / (p.secs + 90) desc) as b from pairs p) x
        where x.a <= 30 or x.b <= 30)
     select d.code as good, d.id as good_id, d.dest, d.port_id as dest_id, d.stops, d.secs, n.n as units, b.cost, s.gross,
            coalesce(public.profit_tax(d.port_id, s.gross - b.cost, $2), 0) as tax
       from cut d
       cross join lateral (select least(greatest(floor((d.cap->>'max_qty')::numeric * $5::numeric), 1), floor(coalesce(world.daily_cap_remaining($2, d.port_id, d.id), 1e9))) as n) n
       cross join lateral (select case when n.n = (d.cap->>'max_qty')::numeric then (d.cap->>'est_total')::numeric
                                       else (select x.total from world.quote($3, d.id, n.n, 'buy', null, $1) x) end as cost) b
       cross join lateral (select x.total as gross, x.units as got from world.quote(d.port_id, d.id, n.n, 'sell', null, $1) x) s
      where n.n >= 1 and s.got >= n.n`,
    [c.fleet, c.player, c.port, maxSecs, part],
  )
  return rows.map((r) => ({ ...r, secs: num(r.secs), units: num(r.units), net: num(r.gross) - num(r.cost) - num(r.tax) }))
}

const purseOf = async (c) => num((await one(`select ducats from public.players where id = $1`, [c.player])).ducats)

// the clock moves; at a new game day her allowance starts again and the harbours she touched restock
async function clockTo(c, t) {
  const from = Math.floor(c.t / GAME_DAY)
  c.t = t
  if (Math.floor(c.t / GAME_DAY) > from) {
    await db.query(`delete from public.trade_daily where player_id = $1`, [c.player])
    for (const port of c.touched) await db.query(`select public.tick_market_drift(now() + make_interval(secs => $1), $2)`, [c.t, port])
  }
}

async function squares(c) {
  const playedNow = c.played + (c.t - c.sessionFrom)
  if (c.secondFleet === null && (await purseOf(c)) + c.spent - 40000 >= SECOND_FLEET) c.secondFleet = playedNow
  for (;;) {
    const price = c.ladder[Math.min(c.squares.length, c.ladder.length - 1)]
    if (c.squares.length >= c.ladder.length || (await purseOf(c)) < price + RESERVE) return
    await db.query(`update public.players set ducats = ducats - $2 where id = $1`, [c.player, price])
    c.squares.push({ at: c.t, played: playedNow, price, inSession: c.inSession })
    c.spent += price
  }
}

async function sail(c, destId, destCode, stops, overhead) {
  const trip = (await one(`select public.job_trip($1, $2, $3::text[], true) as j`, [c.fleet, c.port, [...(stops ?? []), destCode]])).j
  const secs = num(trip?.seconds) ?? 0
  const cost = num(trip?.total) ?? 0
  await db.query(`update public.fleets set port_id = $2 where id = $1`, [c.fleet, destId])
  await db.query(`update public.players set ducats = greatest(ducats - $2, 0) where id = $1`, [c.player, Math.round(cost)])
  c.costs += cost
  c.port = destId
  c.touched.add(destId)
  await clockTo(c, c.t + secs + overhead)
  return secs
}

// one trip: buy, sail, sell. Answers its profit, or null when the buy was refused
async function trade(c, o, overhead) {
  const before = await purseOf(c)
  const buy = await attempt(`select cmd.do_buy($1, jsonb_build_object('good', $2::uuid, 'qty', $3::numeric)) as j`, [c.fleet, o.good_id, o.units])
  if (!buy.ok) return null
  const from = c.port
  const secs = await sail(c, o.dest_id, o.dest, o.stops, overhead)
  const sell = await attempt(`select cmd.do_sell($1, jsonb_build_object('good', $2::uuid, 'qty', $3::numeric)) as j`, [c.fleet, o.good_id, num(buy.row.j.qty)])
  if (!sell.ok) c.unsold += 1
  const profit = (await purseOf(c)) - before
  dbg("trip", c.t, o.good, o.dest, profit)
  const rec = { at: c.t, good: o.good, to: o.dest, secs, profit, units: num(buy.row.j.qty), paid: num(buy.row.j.total), got: sell.ok ? num(sell.row.j.total) : 0 }
  c.trips.push(rec)
  c.curve.push({ played: c.played + (c.t - c.sessionFrom), day: Math.floor(c.t / DAY), earned: (await purseOf(c)) + c.spent - 40000, session: c.inSession })
  c.last = { ...o, from, units: rec.units, paid: rec.paid, got: rec.got }
  await squares(c)
  return profit
}

function pick(kind, opts, overhead, roll) {
  const pays = opts.filter((o) => o.net > 0)
  if (pays.length === 0) return null
  if (kind === 'greedy') return pays.reduce((a, b) => (a.net / (a.secs + overhead) >= b.net / (b.secs + overhead) ? a : b))
  if (kind === 'guided') {
    const near = pays.filter((o) => o.secs <= NEAR_S)
    if (near.length) return near.reduce((a, b) => (a.net >= b.net ? a : b))
    return pays.reduce((a, b) => (a.secs < b.secs || (a.secs === b.secs && a.net >= b.net) ? a : b))
  }
  // ordinary: she reads the prices and takes one of the five best paying, not knowing which is best
  const five = [...pays].sort((a, b) => b.net - a.net || (a.good + a.dest < b.good + b.dest ? -1 : 1)).slice(0, 5)
  return five[Math.floor(roll() * five.length)]
}

async function session(c, kind, until, roll) {
  const overhead = kind === 'greedy' ? 60 : 120
  const reach = kind === 'greedy' ? 1e9 : 900
  c.sessionFrom = c.t
  c.inSession = true
  while (c.t < until) {
    // a whole load; when no whole load pays (a small market pays less for the end of a big lot), a third of one; when nothing pays
    // here at all she sails home empty, and at home she waits ten minutes
    let o = pick(kind, await options(c, reach), overhead, roll)
    if (!o) o = pick(kind, await options(c, reach, 0.34), overhead, roll)
    dbg('options', kind, c.t, o?.good, o?.dest, o?.units, o?.net)
    if (o && (await trade(c, o, overhead)) !== null) continue
    c.waits += 1
    if (c.port !== c.home) {
      c.empty += 1
      await sail(c, c.home, c.homeCode, [], overhead)
    } else await clockTo(c, c.t + 600)
  }
  c.played += c.t - c.sessionFrom
  c.sessionFrom = c.t
  c.inSession = false
}

// REPEAT, as the standing job runs it (public.fleet_job_plan's fixed branch): back to the buy harbour, the server's quote of the run
// (public.fleet_run_quote: no profit, she waits ten minutes), her own two limits (the middle of the trip's prices), buy, sail, sell.
async function repeat(c, until, cap) {
  const j = c.last
  if (!j || !(j.got > j.paid) || !j.units) return
  const limit = (j.paid + j.got) / 2 / j.units
  const start = (await purseOf(c)) + c.spent
  const t0 = c.t
  let runs = 0
  let lastRun = c.t
  const buyCode = (await one(`select code from public.ports where id = $1`, [j.from])).code
  const back = [...(j.stops ?? [])].reverse()
  while (c.t < until && !(cap > 0 && runs >= cap)) {
    if (c.port !== j.from) await sail(c, j.from, buyCode, back, 60)
    if (c.t >= until) break
    const rq = (await one(`select public.fleet_run_quote($1, $2, $3, $4, $5, $6::text[]) as j`, [c.player, c.fleet, j.from, j.good, j.dest, [...(j.stops ?? []), j.dest, ...back, buyCode]])).j
    const units = num(rq?.units) ?? 0
    if (rq?.shut || units < 1 || !(num(rq.net) > 0) || num(rq.cost) / units > limit || num(rq.gross) / num(rq.load) < limit) {
      await clockTo(c, c.t + 600)
      continue
    }
    const p = await trade(c, { ...j, units }, 60)
    if (p === null) await clockTo(c, c.t + 600)
    else {
      runs += 1
      lastRun = c.t
    }
  }
  c.repeatRuns += runs
  c.repeatEarned += (await purseOf(c)) + c.spent - start
  c.repeatHours += (lastRun - t0) / HOUR
  c.repeats.push({ runs, earned: (await purseOf(c)) + c.spent - start, hours: +((lastRun - t0) / HOUR).toFixed(1), trade: `${j.good}>${j.dest}` })
  if (c.t < until) await clockTo(c, until)
}

let founded = 0
async function play(kind, s, seed) {
  const uid = `00000000-0596-4000-8000-${String(++founded).padStart(12, '0')}`
  await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [uid, JSON.stringify({ sub: uid })])
  const made = (await one(`select cmd.found_house($1, $2) as j`, [`Casa Prova ${founded}`, NATION])).j
  if (!made.ok) throw new Error(`founding refused: ${JSON.stringify(made)}`)
  const me = await one(`select p.id as player, f.id as fleet, f.port_id as port, p.first_cargo from public.players p join public.fleets f on f.player_id = p.id where p.auth_uid = $1`, [uid])
  const c = { ...me, home: me.port, homeCode: (await one(`select code from public.ports where id = $1`, [me.port])).code, empty: 0, t: 0, played: 0, sessionFrom: 0, inSession: true, trips: [], squares: [], ladder: s.squares, spent: 0, costs: 0, waits: 0, unsold: 0, touched: new Set([me.port]), last: null, repeatRuns: 0, repeatEarned: 0, repeatHours: 0, repeats: [], secondFleet: null, curve: [] }
  const roll = dice(seed)
  const forSale = num((await one(`select count(*) as n from jsonb_array_elements(coalesce(world.my_squares() -> 'squares', '[]'::jsonb)) e where (e ->> 'for_sale')::boolean`)).n)
  const worth = async () => (await purseOf(c)) + c.spent + num((await one(`select coalesce(sum(public.fleet_cargo_basis($1, g.code) * public.fleet_cargo_qty($1, g.code)), 0) as v from public.goods g where public.fleet_cargo_qty($1, g.code) >= 1`, [c.fleet])).v)
  // the first cargo, sold where the game says
  const fc = me.first_cargo
  if (fc?.good && fc.sell_at) {
    const before = await purseOf(c)
    const dest = await one(`select id from public.ports where code = $1`, [fc.sell_at])
    const secs = await sail(c, dest.id, fc.sell_at, [], 120)
    const sold = await attempt(`select cmd.do_sell($1, jsonb_build_object('good', (select id from public.goods where code = $2), 'qty', $3::numeric)) as j`, [c.fleet, fc.good, fc.units])
    c.first = { good: fc.good, to: fc.sell_at, secs, profit: (await purseOf(c)) - before - num(fc.paid), ok: sold.ok }
  }
  await session(c, kind, 2 * HOUR, roll)
  if (process.argv.includes('--turn')) {
    // THE WEEK TURNS ON HER: the rows she traded, their list before and after, and the terms after
    const mine = await q(`select distinct on (p.code, g.code) p.code as port, g.code as good, pg.list_mid as was from public.ledger l join public.events e on false right join public.port_goods pg on true join public.ports p on p.id = pg.port_id join public.goods g on g.id = pg.good_id where pg.port_id = any($1::uuid[]) and pg.week_sold_from is not null or (pg.port_id = any($1::uuid[]) and public.port_offers(pg.port_id, pg.good_id)) limit 400`, [[...c.touched]])
    await db.query(`select public.tick_market_drift(now() + interval '7 days', null)`)
    const rows = []
    for (const m of mine) {
      const r = await one(`select pg.list_mid as now, round(pg.stock / pg.stock_target, 2) as stock_of_depth, pg.drift, pg.glut, pg.affinity, pg.season_mod, round(pg.list_mid / g.base_value, 2) as of_base from public.port_goods pg join public.ports p on p.id = pg.port_id join public.goods g on g.id = pg.good_id where p.code = $1 and g.code = $2`, [m.port, m.good])
      rows.push({ ...m, ...r, ch: num(r.now) / num(m.was) })
    }
    rows.sort((a, b) => a.ch - b.ch)
    console.log('   THE TURN, the rows that fell most and rose most (port good was -> now, x, stock/depth, drift, glut, affinity, of base):')
    for (const r of [...rows.slice(0, 6), ...rows.slice(-4)]) console.log(`     ${r.port} ${r.good} ${Math.round(r.was)} -> ${Math.round(r.now)} x${r.ch.toFixed(2)} stock ${r.stock_of_depth} drift ${r.drift} glut ${r.glut} aff ${r.affinity} base ${r.of_base}`)
  }
  const out = { kind, forSale, first: c.first, h2: (await worth()) - 40000, h2trips: c.trips.length, h2best: c.trips.reduce((a, b) => (a && a.profit >= b.profit ? a : b), null), h2squares: c.squares.length, firstSquare: c.squares[0]?.played ?? null, secondFleet: c.secondFleet,
    h2med: [...c.trips].sort((a, b) => a.profit - b.profit)[Math.floor(c.trips.length / 2)]?.profit ?? null, h2loss: c.trips.filter((x) => x.profit < 0).length }
  if (!QUICK) {
    for (let day = 1; day < 7; day++) {
      if (kind === 'greedy') await repeat(c, day * DAY, s.runs)
      else await clockTo(c, day * DAY)
      await session(c, kind, day * DAY + (kind === 'greedy' ? 2 : 1) * HOUR, roll)
    }
    if (kind === 'greedy') await repeat(c, 7 * DAY, s.runs)
    out.week = (await worth()) - 40000
    out.weekTrips = c.trips.length
    out.weekSquares = c.squares.map((x) => ({ price: x.price, hoursPlayed: +(x.played / HOUR).toFixed(1), day: Math.floor(x.at / DAY) + 1 }))
    out.played = c.played / HOUR
    out.repeatRuns = c.repeatRuns
    out.repeatEarned = c.repeatEarned
    out.repeats = c.repeats
    out.secondFleet = c.secondFleet
    out.firstSquare = c.squares[0]?.played ?? null
  }
  // what she had earned by each quarter of an hour of play in the first two hours, and by the end of each day
  const by = (pred) => c.curve.filter(pred).reduce((m, x) => x.earned, 0)
  out.curve = [15, 30, 45, 60, 90, 120].map((m) => `${m}m ${fmt(by((x) => x.day === 0 && x.session && x.played <= m * 60))}`).join(', ')
  if (!QUICK) out.days = [0, 1, 2, 3, 4, 5, 6].map((d) => `d${d + 1} ${fmt(by((x) => x.day <= d))}`).join(', ')
  // the market rows her sales left paying less (a merchant's sale is not counted, but a merchant is paid the fallen price there too)
  out.fallen = await one(`select count(*) filter (where f.pays < 0.9) as under90, count(*) filter (where f.pays < 0.5) as under50, count(*) as sold
                            from (select public.price_fall_now(pg.week_sold, pg.week_sold_from, pg.stock_target) as pays from public.port_goods pg where pg.week_sold > 0) f`)
  out.costs = Math.round(c.costs)
  out.waits = c.waits
  out.empty = c.empty
  out.unsold = c.unsold
  const seen = new Map()
  for (const x of c.trips) seen.set(`${x.good}>${x.to}`, (seen.get(`${x.good}>${x.to}`) ?? 0) + 1)
  out.distinct = seen.size
  out.top = [...seen.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} x${n}`).join(', ')
  return out
}

const fmt = (n) => (n === null || n === undefined ? '-' : Math.round(n).toLocaleString('en-US'))
const mins = (s) => (s === null || s === undefined ? 'never' : `${Math.round(s / 60)} min`)

for (const s of [BEFORE, AFTER]) {
  if (ONLY && ONLY !== s.name) continue
  const t0 = Date.now()
  console.log(`\n══ ${s.name.toUpperCase()}: price_fall_half_share ${s.half}, price_fall_min_target ${s.floor}, square_prices [${s.squares.join(', ')}], runs a press ${s.runs || 'no limit'} (${NATION}, capital's list x${GAP}) ══`)
  const KINDS = arg('kinds', 'guided,ordinary,greedy').split(',')
  for (const [kind, seeds] of [['guided', [1]], ['ordinary', QUICK ? [11, 22, 33] : [11, 33]], ['greedy', [1]]]) {
    if (!KINDS.includes(kind)) continue
    for (const seed of seeds) {
      await db.exec('begin')
      await db.query(`update public.world_config set value = to_jsonb($1::numeric) where key = 'price_fall_half_share'`, [s.half])
      await db.query(`update public.world_config set value = to_jsonb($1::numeric) where key = 'price_fall_min_target'`, [s.floor])
      const r = await play(kind, s, seed)
      await db.exec('rollback')
      console.log(
        `${r.kind.padEnd(8)} first cargo ${r.first ? `${r.first.good}>${r.first.to} ${fmt(r.first.profit)}` : 'none'} | 2 h: +${fmt(r.h2)} in ${r.h2trips} trips (median ${fmt(r.h2med)}, ${r.h2loss} at a loss), best ${r.h2best ? `${r.h2best.good}>${r.h2best.to} ${fmt(r.h2best.profit)}` : '-'}, second fleet's 25,000 earned at ${mins(r.secondFleet)}, first square at ${mins(r.firstSquare)} of play, squares in 2 h ${r.h2squares} (${r.forSale} for sale to her at the start)` +
          (r.week === undefined ? '' : `\n         week (${r.played.toFixed(0)} h played): +${fmt(r.week)} in ${r.weekTrips} trips, squares ${r.weekSquares.length} ${JSON.stringify(r.weekSquares.map((x) => `${fmt(x.price)} at ${x.hoursPlayed} h, day ${x.day}`))}${r.kind === 'greedy' ? `, Repeat ${r.repeatRuns} runs +${fmt(r.repeatEarned)} ${JSON.stringify(r.repeats)}` : ''}`) +
          `\n         earned by ${r.curve}${r.days ? ` | by the end of ${r.days}` : ''}` +
          `\n         costs ${fmt(r.costs)}, market rows she sold into ${r.fallen.sold} (${r.fallen.under90} now pay under 90 %, ${r.fallen.under50} under half), waits ${r.waits} (${r.empty} sails home empty), unsold ${r.unsold}, ${r.distinct} different trades (${r.top})`,
      )
    }
  }
  console.log(`(${((Date.now() - t0) / 1000).toFixed(0)} s)`)
}
await db.close()
