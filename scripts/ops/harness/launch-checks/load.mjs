// TASK A — 20 new players found a company and trade at once, LOCAL PGlite only.
// PGlite is ONE backend / ONE connection: every transaction below queues on its mutex. Numbers are therefore
// per-call latency under queueing ("total" = submit -> done, "service" = time inside the transaction).
// Usage: node load.mjs [players=20] [rounds=3]
import { loadWorld } from './world.mjs'
const N = Number(process.argv[2] ?? 20)
const ROUNDS = Number(process.argv[3] ?? 3)
const db = await loadWorld()
const { installProofCourses } = await import('../../../db/proof-courses.mjs')
await installProofCourses(db, { log: () => {} })

const uid = (i) => `00000000-aaaa-4000-8000-${String(i + 1).padStart(12, '0')}`
const samples = [] // {door, total, service, player}
const sqlErrors = []
const refusals = [] // door returned ok:false
const quant = (a, q) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0 }

/** one door call = one transaction as `authenticated` with this player's JWT claims, as PostgREST does */
async function door(i, name, sql, params = []) {
  const t0 = performance.now()
  let t1
  try {
    const r = await db.transaction(async (tx) => {
      t1 = performance.now()
      await tx.query(`select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true)`, [JSON.stringify({ sub: uid(i), role: 'authenticated' }), uid(i)])
      await tx.query('set local role authenticated')
      const q = await tx.query(sql, params)
      return q.rows[0]?.result
    })
    const t2 = performance.now()
    samples.push({ door: name, total: t2 - t0, service: t2 - t1, player: i })
    if (r && typeof r === 'object' && r.ok === false) refusals.push({ player: i, door: name, code: r.error_code, msg: r.error_message })
    return r
  } catch (e) {
    const t2 = performance.now()
    samples.push({ door: name + ' [SQL ERROR]', total: t2 - t0, service: t2 - (t1 ?? t0), player: i })
    sqlErrors.push({ player: i, door: name, code: e.code, msg: e.message })
    return null
  }
}
/** test-only superuser helper (not a client door, not counted in the door numbers) */
const su = (sql, params = []) => db.query(sql, params)

// ---- pick routes once per nation (a company starts at its nation's home port), with pilot houses (unmeasured) ----
const CAND = ['PRT', 'ESP', 'ENG', 'FRA', 'NLD', 'OTT', 'MNG', 'JPN', 'MUG', 'PER', 'RUS', 'POL']
const plans = {} // nation -> {home, homeId, picks}
for (const code of CAND) {
  const pu = `00000000-bbbb-4000-8000-0000000000${String(Object.keys(plans).length + 10)}`
  const f = await db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claims',$1,true), set_config('request.jwt.claim.sub',$2,true)`, [JSON.stringify({ sub: pu, role: 'authenticated' }), pu])
    await tx.query('set local role authenticated')
    return (await tx.query(`select cmd.found_house('Pilot ${code}',$1) as result`, [code])).rows[0].result
  })
  if (!f?.ok) { console.log(`pilot ${code}: ${f?.error_code}`); continue }
  const info = (await su(`select f.id fid, f.player_id pid, p.id portid, p.code pcode from public.fleets f join public.ports p on p.id=f.port_id join public.players pl on pl.id=f.player_id where pl.auth_uid=$1 limit 1`, [pu])).rows[0]
  const picks = []
  await db.transaction(async (tx) => {
    await tx.query('select cmd.assume_identity($1)', [pu])
    const routes = (await tx.query(`select world.trade_routes($1,$2,600,null) r`, [info.portid, info.fid])).rows[0].r.routes
    for (const e of routes) {
      const g = (await tx.query(`select bulk from public.goods where code=$1`, [e.code])).rows[0]
      if (!g || g.bulk > 1) continue
      const gate = (await tx.query(`select public.passage_gate($1,$2,null,$3::uuid,proof.course($5,$4)) g`, [info.pid, info.fid, e.to.id, e.to.code, info.pcode])).rows[0].g
      if (gate !== null) continue
      const home = (await tx.query(`select world.trade_routes($1::uuid,null,null,null,$2::uuid) r`, [e.to.id, info.portid])).rows[0].r.routes
      const back = home.find((h) => Number(h.qty) >= 1 && Number(h.outlay) / Number(h.qty) * Math.min(20, Math.floor(h.qty)) * 1.15 < 40000)
      if (!back) continue
      picks.push({ out: e.code, qty: Math.floor(e.qty * 0.85), destCode: e.to.code, destId: e.to.id, back: back.code, backQty: Math.min(20, Math.floor(back.qty)) })
      if (picks.length >= 5) break
    }
  })
  if (picks.length) plans[code] = { home: info.pcode, homeId: info.portid, picks }
  console.log(`pilot ${code}: home ${info.pcode}, routes ${picks.map((p) => `${p.out}->${p.destCode}->${p.back}`).join(', ') || 'none'}`)
  if (Object.keys(plans).length >= 5) break
}
const NATIONS = Object.keys(plans)
if (!NATIONS.length) throw new Error('no usable nation/route')

async function sail(i, fleet, from, to) {
  const course = (await su(`select proof.course($1,$2) c`, [from, to])).rows[0].c
  return door(i, 'cmd.issue(SAIL)', `select cmd.issue($1::uuid,$2,null,$3::jsonb) as result`, [fleet, `SAIL TO ${to}`, course == null ? null : JSON.stringify(course)])
}
const warp = (fleet) => su(`update public.voyages set departed_at = departed_at - (eta - now()) - interval '1 minute', eta = now() - interval '1 minute' where fleet_id=$1 and status='SAILING'`, [fleet])
const issue = (i, fleet, text) => door(i, 'cmd.issue(' + text.split(' ')[0] + ')', `select cmd.issue($1::uuid,$2) as result`, [fleet, text])

const outcome = []
async function player(i) {
  const nat = NATIONS[i % NATIONS.length], plan = plans[nat], pick = plan.picks[Math.floor(i / NATIONS.length) % plan.picks.length], HOME = plan.home, lis = plan.homeId
  const f = await door(i, 'cmd.found_house', `select cmd.found_house($1,$2) as result`, [`Load Co ${i + 1}`, nat])
  if (!f?.ok) { outcome.push({ i, founded: false }); return }
  await door(i, 'world.player', `select world.player() as result`)
  await door(i, 'world.snapshot', `select world.snapshot() as result`)
  const fl = await door(i, 'world.fleets', `select world.fleets() as result`)
  const fleet = (await su(`select f.id from public.fleets f join public.players p on p.id=f.player_id where p.auth_uid=$1 limit 1`, [uid(i)])).rows[0].id
  await door(i, 'world.market', `select world.market($1::uuid) as result`, [lis])
  await door(i, 'world.first_cargo', `select world.first_cargo() as result`)
  await issue(i, fleet, 'PROVISION FULL')
  let at = 'LIS'
  for (let r = 0; r < ROUNDS; r++) {
    await issue(i, fleet, `BUY ${pick.out} ${pick.qty}`)
    await sail(i, fleet, HOME, pick.destCode); await warp(fleet)
    await door(i, 'world.fleets', `select world.fleets() as result`)   // the read is the catch-up
    await door(i, 'world.market', `select world.market($1::uuid) as result`, [pick.destId])
    await issue(i, fleet, `SELL ${pick.out} ALL`)
    await issue(i, fleet, `BUY ${pick.back} ${pick.backQty}`)
    await sail(i, fleet, pick.destCode, HOME); await warp(fleet)
    await door(i, 'world.fleets', `select world.fleets() as result`)
    await issue(i, fleet, `SELL ${pick.back} ALL`)
    await door(i, 'world.ledger', `select world.ledger() as result`)
    await door(i, 'world.cargo', `select world.cargo() as result`)
    await door(i, 'world.report_log', `select world.report_log(null,20) as result`)
  }
  await door(i, 'world.needs_me', `select world.needs_me() as result`)
  const led = await door(i, 'world.ledger', `select world.ledger() as result`)
  outcome.push({ i, founded: true, ducats: Number(led?.ducats), reconciles: led ? Number(led.ducats) === Number(led.ledger_sum) : null })
}

const wall0 = performance.now()
await Promise.all(Array.from({ length: N }, (_, i) => player(i)))
const wall = (performance.now() - wall0) / 1000

console.log(`\nENGINE: ${(await su('select version() v')).rows[0].v.split(',')[0]} — single connection; ${N} players x ${ROUNDS} round trips run as concurrent async sessions, serialised by the engine`)
console.log(`wall ${wall.toFixed(1)} s, ${samples.length} door calls`)
const by = {}
for (const s of samples) (by[s.door] ??= []).push(s)
const row = (name, a) => `${name.padEnd(28)} n=${String(a.length).padStart(4)}  total p50 ${quant(a.map((x) => x.total), .5).toFixed(0).padStart(6)} p95 ${quant(a.map((x) => x.total), .95).toFixed(0).padStart(6)} max ${Math.max(...a.map((x) => x.total)).toFixed(0).padStart(6)} ms | service p50 ${quant(a.map((x) => x.service), .5).toFixed(0).padStart(5)} p95 ${quant(a.map((x) => x.service), .95).toFixed(0).padStart(5)} max ${Math.max(...a.map((x) => x.service)).toFixed(0).padStart(5)} ms`
for (const k of Object.keys(by).sort()) console.log(row(k, by[k]))
console.log(row('ALL DOORS', samples))
console.log('\nSQL ERRORS:', sqlErrors.length)
const grp = (a, f) => { const m = {}; for (const x of a) { const k = f(x); m[k] = (m[k] ?? 0) + 1 } return m }
console.log(JSON.stringify(grp(sqlErrors, (e) => `${e.door} | ${e.code} | ${e.msg}`), null, 1))
console.log('DOOR REFUSALS (ok:false):', refusals.length)
console.log(JSON.stringify(grp(refusals, (e) => `${e.door} | ${e.code} | ${(e.msg ?? '').slice(0, 110)}`), null, 1))
console.log('founded', outcome.filter((o) => o.founded).length, '/', N, ' ledger reconciles', outcome.filter((o) => o.reconciles).length, ' purses', outcome.map((o) => o.ducats).sort((a, b) => a - b).join(','))
const chk = (await su(`select (select count(*) from public.players where company_name like 'Load Co%') as players, (select count(*) from public.port_goods where stock < 0) as negstock`)).rows[0]
console.log('post-check', JSON.stringify(chk))
await db.close()
