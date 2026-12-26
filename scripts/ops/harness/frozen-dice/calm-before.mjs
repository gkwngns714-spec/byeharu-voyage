// ═════════════════════════════════════════════════════════════════
// calm-before.mjs — does a frozen file's self-assert depend on the sea's dice? LOCAL ONLY (PGlite); not in CI.
// ═════════════════════════════════════════════════════════════════
//
//   node scripts/ops/harness/frozen-dice/calm-before.mjs 478            one file, by its number (about a minute)
//   ... --runs=3        applies per case (default 3)
//   ... --cache=DIR     read the prefix snapshots from DIR instead of node_modules/.cache/byeharu-chain-prefix
//
// Many self-asserts sail a probe fleet and settle her one second after the eta she left with. voyage.settle rolls every
// voyage-day on the way (hazard_p_max 0.06 a day; the voyage id is random), and a STORM or a CALM moves the eta: she has
// not arrived, and whatever the assert reads at her arrival is not there. Rare, so it reddens a from-zero night now and
// then (0019, 0486). This script makes that day on purpose, the same on every machine: in ONE transaction that is
// rolled back, on the cached world at the head before the file (never from zero; the cache is only read),
//     every sea's hazard_base 99, hazard_p_max 1, every kind's mix_base 0 but CALM's
// (the two checks in the way are lifted for that transaction), and then the WHOLE file:
//   AS WRITTEN  red  = the assert depends on the dice; its text is what a night would show. green = it does not.
//   PATCHED     (when src/lib/db/frozenAsserts.ts holds a patch for the file) must be green with its receipt.
// Exit 1 when the patched text is red, or when the file is red as written and has no patch.

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { migrationFiles, MIGRATIONS_DIR, PREFIX_CACHE_DIR, preambleVariant } from '../../../db/apply-chain.mjs'
import { applyWithPrefixCache } from '../../../db/prefix-cache.mjs'
import { sqlToApply } from '../../../../src/lib/db/frozenAsserts.ts'

const opt = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const RUNS = Number(opt('runs') ?? 3)
const NUM = String(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? '').padStart(4, '0')
const say = (...a) => console.log(...a)

const names = await migrationFiles()
const NAME = names.find((f) => f.startsWith(`2026081800${NUM}_`))
if (!NAME) throw new Error('give the number of a migration, e.g. 478')
const raw = await readFile(path.join(MIGRATIONS_DIR, NAME), 'utf8')
const patched = sqlToApply({ name: NAME, sql: raw })

const CALM = [
  "do $f$ declare c text; begin for c in select conname from pg_constraint where conrelid = 'public.seas'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%hazard_base%' loop execute format('alter table public.seas drop constraint %I', c); end loop; alter table public.voyage_event_kinds drop constraint voyage_event_kinds_mix_base_is_positive; end $f$;",
  'update public.seas set hazard_base = 99;',
  "update public.voyage_event_kinds set mix_base = case when code = 'CALM' then 1 else 0 end where in_sea_mix;",
  "update public.world_config set value = to_jsonb(1.0) where key = 'hazard_p_max';",
]

const before = []
for (const name of names.filter((f) => f < NAME)) before.push({ name, sql: await readFile(path.join(MIGRATIONS_DIR, name), 'utf8') })
const { db } = await applyWithPrefixCache({
  variant: await preambleVariant(),
  files: before,
  cacheDir: opt('cache') ?? PREFIX_CACHE_DIR,
  log: (m) => say(`   ${m}`),
  required: true,
  snapshots: false,
})

async function run(sql, pre) {
  const notices = []
  await db.exec('begin')
  try {
    for (const line of pre) await db.exec(line)
    await db.exec(sql, { onNotice: (n) => notices.push(String(n.message ?? n)) })
    return { ok: true, receipt: notices.some((l) => /self-assert ok/.test(l)) }
  } catch (err) {
    return { ok: false, message: String(err.message) }
  } finally {
    await db.exec('rollback')
  }
}
const many = async (sql, pre) => {
  const out = []
  for (let i = 0; i < RUNS; i += 1) out.push(await run(sql, pre))
  return out
}
const tell = (rs) =>
  `${rs.filter((r) => r.ok).length} of ${RUNS} green` +
  (rs.some((r) => !r.ok) ? `; red: ${[...new Set(rs.filter((r) => !r.ok).map((r) => r.message.slice(0, 220)))].join(' || ')}` : '')

say(`\n${NAME}`)
const plain = await many(raw, [])
say(`   as written, the world's own dice:  ${tell(plain)}`)
const red = await many(raw, CALM)
say(`   AS WRITTEN, a calm on every day:   ${tell(red)}`)
let bad = false
if (patched === raw) {
  say('   no patch in src/lib/db/frozenAsserts.ts')
  bad = red.some((r) => !r.ok)
} else {
  const green = await many(patched, CALM)
  say(`   PATCHED, a calm on every day:      ${tell(green)}`)
  bad = !green.every((r) => r.ok && r.receipt)
}
say(bad ? '\nFAILED' : '\nOK')
process.exit(bad ? 1 : 0)
