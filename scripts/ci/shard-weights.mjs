// ═══════════════════════════════════════════════════════════════════════════════════════════════
// shard-weights.mjs — re-measure tests/shard-weights.json from real acceptance runs
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// WHY: scripts/ci/shard-plan.mjs deals the spec files onto the shards by the seconds this file
// gives each one. The suite grows every day and the weights do not: on 2026-12-07 the file still
// held the 2026-11-13 measurement (223 summed test-minutes for the plain pool) while main's runs
// measured 575, and the six "even" shards took 34 to 77 minutes. The slowest shard is the run.
//
// WHAT IT READS: the list reporter's own line for every test (`✓ 12 [chromium] › tests/x.spec.ts:
// 1:1 › title (34.8s)`) in the log of every `acceptance-shard (...)` job of the runs named. A
// file's weight is the SUM of its tests' durations, and the MEDIAN of that over the runs given —
// one runner in three is 20-50 % slower than the others (same tests: 78 and 118 summed minutes on
// two runs), so one run alone would bake that runner's luck into the plan. Tests of the files
// under `splitFiles` get a weight each, the same way.
//
// USAGE   node scripts/ci/shard-weights.mjs <run-id> [<run-id> ...]        (needs `gh`, logged in)
//         node scripts/ci/shard-weights.mjs --logs <dir>                    (logs already on disk,
//                                                                           named <run-id>_<anything>.log)
//   Give it three recent GREEN runs of main (`gh run list --workflow=acceptance.yml --branch main`).
//   It rewrites tests/shard-weights.json and prints, per run, each shard's summed minutes against
//   its clock minutes — their ratio is what the workers bought on that runner.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const WEIGHTS = path.join(ROOT, 'tests', 'shard-weights.json')

const seconds = (s) => {
  const m = /^([\d.]+)(ms|s|m|h)$/.exec(s)
  return Number(m[1]) * { ms: 0.001, s: 1, m: 60, h: 3600 }[m[2]]
}

/** One shard job's log → its tests' durations, and how long the suite step took on the clock. */
export function readShardLog(text) {
  const tests = {}
  let start = null
  let end = null
  let workers = null
  for (const line of text.split(/\r?\n/)) {
    let m
    if ((m = /Running \d+ tests? using (\d+) workers?/.exec(line))) {
      start = Date.parse(line.slice(0, 28))
      workers = Number(m[1])
    } else if (/^\S+\s+\d+ passed \(/.test(line)) {
      end = Date.parse(line.slice(0, 28))
    } else if ((m = /^\S+\s+(?:✓|ok)\s+\d+ (?:\[[^\]]+\] › )?(?:tests[\\/])?([^:]+\.spec\.ts):\d+:\d+ › (.*) \(([\d.]+(?:ms|s|m|h))\)\s*$/.exec(line))) {
      tests[`${m[1]} › ${m[2]}`] = seconds(m[3])
    }
  }
  return { tests, workers, wallSeconds: start && end ? (end - start) / 1000 : null }
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const args = process.argv.slice(2)
  /** run id → [{ name, text }] */
  const runs = new Map()
  if (args[0] === '--logs') {
    for (const f of readdirSync(args[1]).filter((x) => x.endsWith('.log'))) {
      const run = f.split('_')[0]
      runs.set(run, [...(runs.get(run) ?? []), { name: f, text: readFileSync(path.join(args[1], f), 'utf8') }])
    }
  } else {
    const gh = (a) => execFileSync('gh', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
    for (const run of args) {
      const jobs = JSON.parse(gh(['api', `repos/{owner}/{repo}/actions/runs/${run}/jobs?per_page=100`])).jobs
      runs.set(run, jobs.filter((j) => j.name.startsWith('acceptance-shard')).map((j) => ({ name: j.name, text: gh(['api', `repos/{owner}/{repo}/actions/jobs/${j.id}/logs`]) })))
    }
  }
  if (runs.size === 0) {
    console.error('usage: node scripts/ci/shard-weights.mjs <run-id> [<run-id> ...]   |   --logs <dir>')
    process.exit(2)
  }

  const old = JSON.parse(readFileSync(WEIGHTS, 'utf8'))
  const split = new Set(old.splitFiles ?? [])
  const perFile = new Map() // file → [summed seconds, one per run]
  const perTest = new Map() // `file › title` (split files only) → [seconds, one per run]
  for (const [run, shards] of runs) {
    const files = {}
    for (const { name, text } of shards) {
      const { tests, workers, wallSeconds } = readShardLog(text)
      const sum = Object.values(tests).reduce((a, b) => a + b, 0)
      console.log(`run ${run}  ${name.padEnd(42)} ${String(Object.keys(tests).length).padStart(4)} test(s)  summed ${(sum / 60).toFixed(1)} min  clock ${wallSeconds ? (wallSeconds / 60).toFixed(1) : '?'} min  ${workers ?? '?'} worker(s)  ratio ${wallSeconds ? (sum / wallSeconds).toFixed(2) : '?'}`)
      for (const [id, s] of Object.entries(tests)) {
        const file = id.slice(0, id.indexOf(' › '))
        files[file] = (files[file] ?? 0) + s
        if (split.has(file)) perTest.set(id, [...(perTest.get(id) ?? []), s])
      }
    }
    for (const [file, s] of Object.entries(files)) perFile.set(file, [...(perFile.get(file) ?? []), s])
  }
  if (perFile.size === 0) {
    console.error('shard-weights: no test line was read from any log — refusing to write an empty file')
    process.exit(1)
  }

  const round = (s) => Math.max(1, Math.round(s))
  const files = Object.fromEntries(
    [...perFile].filter(([f]) => !split.has(f)).map(([f, xs]) => [f, round(median(xs))]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)),
  )
  const tests = Object.fromEntries([...perTest].map(([t, xs]) => [t, round(median(xs))]).sort((a, b) => (a[0] < b[0] ? -1 : 1)))
  const next = {
    source: `re-measured by scripts/ci/shard-weights.mjs on ${new Date().toISOString().slice(0, 10)} from acceptance run(s) ${[...runs.keys()].join(', ')}: each file's weight is the SUM of its tests' durations from the list reporter, the MEDIAN over those runs (seconds). Do not edit by hand — run the script again on three recent green runs of main.`,
    splitFiles: old.splitFiles ?? [],
    defaultFileSeconds: round(median(Object.values(files))),
    files,
    tests,
  }
  writeFileSync(WEIGHTS, `${JSON.stringify(next, null, 2)}\n`)
  const total = Object.values(files).reduce((a, b) => a + b, 0) + Object.values(tests).reduce((a, b) => a + b, 0)
  console.log(`\nwrote ${path.relative(ROOT, WEIGHTS)}: ${Object.keys(files).length} file(s) + ${Object.keys(tests).length} split test(s), ${(total / 60).toFixed(0)} summed test-minutes; a file with no entry is planned at ${next.defaultFileSeconds} s (the median file)`)
}
