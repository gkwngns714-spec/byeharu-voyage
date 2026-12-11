// ═══════════════════════════════════════════════════════════════════════════════════════════════
// launch-skips.mjs — which skips in a Playwright JSON report are THE LAUNCH LIST's, and which are not
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// THE LAUNCH LIST (owner rows 410 / 413, src/app/launchList.ts) is the ONE table of what a player sees. A spec about a hidden part
// calls `hiddenAtLaunch(part)` (tests/launchList.fixture.ts), which asks that table and skips while the part is hidden. Those skips are
// not "the app was not served": they are the table's own answer, and they run again the day the part is shown.
//
// THE NO-SKIPS FLOOR STAYS WHOLE FOR EVERYTHING ELSE (.github/actions/acceptance-pool, .github/workflows/acceptance.yml). A skip is
// the launch list's only when EVERY skip annotation on the test was raised by tests/launchList.fixture.ts: Playwright records the
// file a `test.skip` was called from in the annotation's `location`, so the mark is where the skip came from, not a word in its reason
// that any other skip could copy. No second list of hidden specs is kept anywhere: the fixture reads the launch list, and this reads
// the fixture's skips.
//
// USAGE   node scripts/ci/launch-skips.mjs <playwright-results.json>
// PRINTS  one JSON line: {"hidden": <launch-list skips>, "other": <every other skip>, "hiddenTitles": [...], "otherTitles": [...]}

import { readFileSync } from 'node:fs'

const FIXTURE = 'tests/launchList.fixture.ts'

const file = process.argv[2]
if (!file) {
  console.error('usage: node scripts/ci/launch-skips.mjs <playwright-results.json>')
  process.exit(2)
}
const report = JSON.parse(readFileSync(file, 'utf8'))

const fromFixture = (a) => a?.type === 'skip' && typeof a.location?.file === 'string' && a.location.file.replace(/\\/g, '/').endsWith(`/${FIXTURE}`)

const out = { hidden: 0, other: 0, hiddenTitles: [], otherTitles: [] }
const walk = (suite, path) => {
  for (const spec of suite.specs ?? []) {
    for (const t of spec.tests ?? []) {
      // a test counts as skipped the way Playwright's own `stats.skipped` counts it: its outcome
      if (t.status !== 'skipped') continue
      const skips = [...(t.annotations ?? []), ...(t.results ?? []).flatMap((r) => r.annotations ?? [])].filter((a) => a?.type === 'skip')
      const title = `${spec.file}:${spec.line} › ${[...path, spec.title].join(' › ')}`
      if (skips.length > 0 && skips.every(fromFixture)) {
        out.hidden++
        out.hiddenTitles.push(`${title} (${skips[0].description ?? ''})`)
      } else {
        out.other++
        out.otherTitles.push(title)
      }
    }
  }
  for (const child of suite.suites ?? []) walk(child, child.title ? [...path, child.title] : path)
}
for (const s of report.suites ?? []) walk(s, [])

// THE SUM IS PLAYWRIGHT'S OWN: a count that disagrees with `stats.skipped` means this read missed a test, and is refused.
const total = report.stats?.skipped ?? 0
if (out.hidden + out.other !== total) {
  console.error(`launch-skips: read ${out.hidden} launch-list + ${out.other} other skip(s), but the report counts ${total}`)
  process.exit(1)
}
console.log(JSON.stringify(out))
