// repeat-proof.mjs: one proof many times on one LOCAL world, to tell luck from fault. node scripts/ops/harness/repeat-proof.mjs 295 40
// A third and fourth argument move the world's clock: a start (ISO) and a step in seconds, so run i is at start + i x step.
// Each run is rolled back; ids are random, so every run draws its own dice. Prints how many were red, and each different reason once.
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { applyChainCached } from '../../db/apply-chain.mjs'
const [want, times = '30', from, step = '60'] = process.argv.slice(2)
const realNow = Date.now.bind(Date)
let shift = 0
Date.now = () => realNow() + shift
const out = await applyChainCached({ log: () => {} })
const db = out.db ?? out
await (await import('../../db/proof-courses.mjs')).installProofCourses(db)
await (await import('../../db/market-fixture.mjs')).installMarketFixture(db, { log: () => {} })
const file = (await readdir('scripts/db/proofs')).find((f) => f.startsWith(`${want}_`))
const sql = (await readFile(path.join('scripts/db/proofs', file), 'utf8')).replaceAll('\r', '')
const why = new Map()
let red = 0
for (let i = 0; i < Number(times); i++) {
  if (from) shift = Date.parse(from) + i * Number(step) * 1000 - realNow()
  await db.exec('begin')
  try { await db.exec(sql) } catch (e) { red++; const k = e.message.slice(0, 700); const s = k.replace(/[0-9a-f]{8}-[0-9a-f-]{27}|\d+/g, '#').slice(0, 160); const at = new Date(Date.now()).toISOString().slice(5, 19); if (!why.has(s)) why.set(s, [k, []]); why.get(s)[1].push(at) }
  await db.exec('rollback')
}
console.log(`${file}: ${red} red of ${times}`)
if (from) console.log('   last clock', (await db.query('select now()::text t')).rows[0].t)
for (const [k, at] of why.values()) console.log(`   x${at.length} at ${at.slice(0, 12).join(' ')}\n   ${k}`)
await db.close()
