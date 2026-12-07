// ═══════════════════════════════════════════════════════════════════════════════════════════════
// proof-weights.mjs — re-measure scripts/db/proof-weights.json from real "Migrations — apply proof" runs
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// WHY: migrations-apply-proof.yml cuts `pglite-gate (the rest)` into parts, and scripts/db/proof.mjs
// (`--part=i/N`) deals the proofs onto the parts by the seconds this file gives each one, so the
// parts take about the same time. It reads proof.mjs's own line for every proof
// (`✓ 05_first_voyage_balance.sql  — 5/5 PASS markers in 113.1 s`) in the log of every
// `pglite-gate (...)` job of the runs named, and keeps the MEDIAN over those runs.
// A proof with no entry is dealt at the median proof's weight; nothing is ever left out for want
// of a weight (proof.mjs deals every file it lists, and says which part holds which).
//
// USAGE   node scripts/ci/proof-weights.mjs <run-id> [<run-id> ...]        (needs `gh`, logged in)
//   Give it three recent GREEN runs of main in which the legs ran
//   (`gh run list --workflow=migrations-apply-proof.yml --branch main`).
// ═══════════════════════════════════════════════════════════════════════════════════════════════

import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const OUT = path.join(ROOT, 'scripts', 'db', 'proof-weights.json')

const runs = process.argv.slice(2)
if (runs.length === 0) {
  console.error('usage: node scripts/ci/proof-weights.mjs <run-id> [<run-id> ...]')
  process.exit(2)
}
const gh = (a) => execFileSync('gh', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
const seen = new Map() // proof file → [seconds, one per run]
for (const run of runs) {
  const jobs = JSON.parse(gh(['api', `repos/{owner}/{repo}/actions/runs/${run}/jobs?per_page=100`])).jobs
  let n = 0
  let sum = 0
  for (const job of jobs.filter((j) => j.name.startsWith('pglite-gate') && j.conclusion === 'success')) {
    for (const m of gh(['api', `repos/{owner}/{repo}/actions/jobs/${job.id}/logs`]).matchAll(/✓ (\S+\.sql) {2}— \d+\/\d+ PASS markers in ([\d.]+) s/g)) {
      seen.set(m[1], [...(seen.get(m[1]) ?? []), Number(m[2])])
      n += 1
      sum += Number(m[2])
    }
  }
  console.log(`run ${run}: ${n} proof(s), ${(sum / 60).toFixed(1)} min of proofs`)
}
if (seen.size === 0) {
  console.error('proof-weights: no proof line was read from any log — refusing to write an empty file')
  process.exit(1)
}
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}
const seconds = Object.fromEntries([...seen].map(([f, xs]) => [f, Math.round(median(xs) * 10) / 10]).sort((a, b) => (a[0] < b[0] ? -1 : 1)))
const next = {
  source: `re-measured by scripts/ci/proof-weights.mjs on ${new Date().toISOString().slice(0, 10)} from "Migrations — apply proof" run(s) ${runs.join(', ')}: each proof's own wall time as proof.mjs printed it, the MEDIAN over those runs (seconds). Do not edit by hand — run the script again on three recent green runs of main.`,
  defaultSeconds: median(Object.values(seconds)),
  seconds,
}
writeFileSync(OUT, `${JSON.stringify(next, null, 2)}\n`)
console.log(`wrote ${path.relative(ROOT, OUT)}: ${seen.size} proof(s), ${(Object.values(seconds).reduce((a, b) => a + b, 0) / 60).toFixed(1)} min in all; a proof with no entry is dealt at ${next.defaultSeconds} s (the median proof)`)
