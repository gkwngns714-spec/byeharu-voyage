// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
// health-alert.mjs: ask the game how it is, and decide whether the run fails (GitHub then emails the owner)
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
// The owner's launch decision 5 ("Alerts", 2026-12-21). .github/workflows/health-alert.yml runs this every 15 minutes.
//
// THE ASK: public.health_ping() (migration 0589) over PostgREST with the anon key the public client ships with. It answers
//   {ok, clock_ok, cron_failed, reports_mark}: two booleans and two counts, nothing else.
// THE RUN FAILS WHEN: the game is not ok (a stopped clock, a failed job); the ask itself failed three times; the answer is not the
//   four keys; a new problem report came in; the last mark could not be read; or `force_fail` was asked (the proof of the alert path).
// ALERT ONCE A REPORT: `reports_mark` is the highest report id, so it only rises when a report comes in. Each run keeps the mark it
//   saw as an artifact (`health-mark`, the workflow's part) and the next run reads the newest one. A run alerts when the game's mark
//   is ABOVE the kept one and then keeps the new one. Nothing here is a time window, so a late or skipped run misses nothing (the mark
//   is still above the kept one when the next run comes) and repeats nothing (the kept mark has moved).
//   - No kept mark at all (the first run ever, or 90 days with no run): the mark is taken as the start, with a warning and no alert.
//   - A kept mark that could not be read (GitHub's API failed): the run fails and keeps NOTHING, so the older mark still stands.
//   - The ask failed: the old mark is kept again, unchanged.
// BEFORE THE MIGRATION IS LIVE: PostgREST answers 404 PGRST202 (no such function). With no kept mark (it was never seen) that is a
//   pass with a warning, so the workflow cannot fail between its merge and a push that is late. Once a mark is kept, the same answer
//   is a failure: the reading was there and is gone.
//
// THE KEPT MARK IS READ HERE (`readKept`): the repository's artifacts named `health-mark`, the newest one this branch's runs made that
//   has not expired, downloaded and unzipped. GitHub's list promises no order, so past one page the first AND the last page are read
//   and the newest is picked by its date.
//
//   node scripts/ci/health-alert.mjs            (env: HEALTH_URL, HEALTH_KEY, GH_TOKEN, GITHUB_REPOSITORY, GITHUB_REF_NAME, FORCE_FAIL,
//                                                HEALTH_OUT a folder for mark.json and verdict.json; GITHUB_STEP_SUMMARY)
// The decision (`decide`), the reading of an answer (`readAnswer`) and the pick of the kept mark (`newestKept`) are pure:
// tests/health.alert.spec.ts runs them on sample answers, and `ask` and `readKept` with a stand-in fetch.

import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const HEALTH_KEYS = ['clock_ok', 'cron_failed', 'ok', 'reports_mark']
export const TRIES = 3
export const MARK_ARTIFACT = 'health-mark'
const PER_PAGE = 100

const isCount = (v) => Number.isInteger(v) && v >= 0

/** One HTTP answer, read. `kind`: 'answer' (with the four keys), 'missing' (no such function: not live yet, or gone), 'error'. */
export function readAnswer(status, text) {
  let body = null
  try { body = JSON.parse(text) } catch { /* not JSON: an error below */ }
  if (status === 404 && body && body.code === 'PGRST202') return { kind: 'missing', why: 'PostgREST knows no public.health_ping() (404 PGRST202)' }
  if (status < 200 || status > 299) {
    const code = body && typeof body.code === 'string' ? ` ${body.code}` : ''
    return { kind: 'error', why: `HTTP ${status}${code}` }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { kind: 'error', why: 'the answer is not a JSON object' }
  const keys = Object.keys(body).sort()
  if (keys.join() !== HEALTH_KEYS.join()) return { kind: 'error', why: `the answer's keys are [${keys.join(', ')}], not [${HEALTH_KEYS.join(', ')}]` }
  if (typeof body.ok !== 'boolean' || typeof body.clock_ok !== 'boolean' || !(body.cron_failed === null || isCount(body.cron_failed)) || !isCount(body.reports_mark)) {
    return { kind: 'error', why: 'the answer is not two booleans and two counts' }
  }
  return { kind: 'answer', answer: body }
}

/**
 * The verdict. `ask` is readAnswer's result for the last try; `prev` is the kept mark: {state: 'none'} | {state: 'known', mark} |
 * {state: 'unreadable'}. Returns {fail, reasons, warnings, keep}: `keep` is the mark to keep for the next run, or null to keep nothing.
 */
export function decide({ ask, prev, forceFail = false }) {
  const reasons = []
  const warnings = []
  let keep = prev.state === 'known' ? prev.mark : null
  if (prev.state === 'unreadable') reasons.push(`the last kept mark could not be read (${prev.why || 'GitHub API'}), so a new report cannot be told from an old one`)

  if (ask.kind === 'missing') {
    if (prev.state === 'none') warnings.push(`${ask.why}: migration 0589 is not live yet (never seen), so nothing is checked`)
    else reasons.push(`the health reading is gone: ${ask.why}`)
  } else if (ask.kind === 'error') {
    reasons.push(`the health ask failed ${TRIES} times: ${ask.why}`)
  } else {
    const a = ask.answer
    if (!a.clock_ok) reasons.push('the game clock is stopped: no arrivals beat without an error in the last 10 minutes')
    if (a.cron_failed === null) reasons.push('the failed jobs could not be counted (no pg_cron run table)')
    else if (a.cron_failed > 0) reasons.push(`${a.cron_failed} cron run(s) failed in the last 30 minutes`)
    if (!a.ok && a.clock_ok && a.cron_failed === 0) reasons.push('the game says it is not ok')
    if (prev.state === 'none') {
      warnings.push(`no kept mark: the reports mark ${a.reports_mark} is taken as the start (reports up to it are not alerted)`)
      keep = a.reports_mark
    } else if (prev.state === 'known') {
      if (a.reports_mark > prev.mark) reasons.push(`a new problem report came in (mark ${prev.mark} -> ${a.reports_mark}): read it with scripts/ops/reports/new-reports.sql`)
      keep = Math.max(prev.mark, a.reports_mark)
    }
    // prev unreadable: keep nothing, so the older mark still stands and the report is alerted by the next run that reads it
  }
  if (forceFail) reasons.push('force_fail was asked: this failure is the proof of the alert path')
  return { fail: reasons.length > 0, reasons, warnings, keep }
}

/** Ask the door, TRIES times at most. A 'missing' or 'error' answer is asked again; the last one stands. */
export async function ask(url, key, { tries = TRIES, waitMs = [5000, 15000], timeoutMs = 10000, fetchFn = fetch } = {}) {
  let last = { kind: 'error', why: 'never asked' }
  for (let i = 0; i < tries; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, waitMs[Math.min(i - 1, waitMs.length - 1)]))
    try {
      const res = await fetchFn(`${url.replace(/\/+$/, '')}/rest/v1/rpc/health_ping`, {
        method: 'POST',
        headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Content-Profile': 'public' },
        body: '{}',
        signal: AbortSignal.timeout(timeoutMs),
      })
      last = readAnswer(res.status, await res.text())
    } catch (e) {
      last = { kind: 'error', why: `no answer (${e && e.name ? e.name : 'error'})` }
    }
    if (last.kind === 'answer') return last
    console.log(`try ${i + 1} of ${tries}: ${last.why}`)
  }
  return last
}

/** The newest unexpired artifact this branch's runs made, of the listed ones; null with none. Pure. */
export function newestKept(artifacts, branch) {
  const mine = artifacts.filter((a) => a && a.expired === false && a.workflow_run && a.workflow_run.head_branch === branch)
  mine.sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id - b.id))
  return mine.length > 0 ? mine[mine.length - 1] : null
}

const unzipMark = (zip) => execFileSync('unzip', ['-p', zip, 'mark.json'], { encoding: 'utf8' })

/** The kept mark: {state: 'none'} | {state: 'known', mark} | {state: 'unreadable', why}. Never throws. */
export async function readKept({ repo, branch, token, dir, fetchFn = fetch, unzip = unzipMark }) {
  try {
    const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
    const page = async (n) => {
      const res = await fetchFn(`https://api.github.com/repos/${repo}/actions/artifacts?name=${MARK_ARTIFACT}&per_page=${PER_PAGE}&page=${n}`, { headers, signal: AbortSignal.timeout(20000) })
      if (res.status !== 200) throw new Error(`the artifact list answered HTTP ${res.status}`)
      const body = JSON.parse(await res.text())
      if (!body || !Array.isArray(body.artifacts) || !Number.isInteger(body.total_count)) throw new Error('the artifact list is not a list')
      return body
    }
    const first = await page(1)
    const pages = Math.ceil(first.total_count / PER_PAGE)
    const last = pages > 1 ? await page(pages) : { artifacts: [] }
    const kept = newestKept([...first.artifacts, ...last.artifacts], branch)
    if (kept === null) {
      // nothing of this branch on the two pages read: "none" only when those pages are the whole list
      return pages <= 2 ? { state: 'none' } : { state: 'unreadable', why: `no ${MARK_ARTIFACT} of ${branch} on the first or last of ${pages} pages` }
    }
    const res = await fetchFn(`https://api.github.com/repos/${repo}/actions/artifacts/${kept.id}/zip`, { headers, signal: AbortSignal.timeout(20000) })
    if (res.status !== 200) throw new Error(`the artifact download answered HTTP ${res.status}`)
    const zip = path.join(dir, 'kept.zip')
    writeFileSync(zip, Buffer.from(await res.arrayBuffer()))
    const mark = JSON.parse(unzip(zip)).mark
    if (!isCount(mark)) throw new Error('the kept mark is not a count')
    return { state: 'known', mark }
  } catch (e) {
    return { state: 'unreadable', why: String(e && e.message ? e.message : e).slice(0, 200) }
  }
}

async function main() {
  const env = process.env
  const out = env.HEALTH_OUT || 'health-alert'
  mkdirSync(out, { recursive: true })
  const prev = env.GH_TOKEN && env.GITHUB_REPOSITORY && env.GITHUB_REF_NAME
    ? await readKept({ repo: env.GITHUB_REPOSITORY, branch: env.GITHUB_REF_NAME, token: env.GH_TOKEN, dir: out })
    : { state: 'unreadable', why: 'GH_TOKEN, GITHUB_REPOSITORY or GITHUB_REF_NAME is not set for this run' }
  const asked = env.HEALTH_URL && env.HEALTH_KEY
    ? await ask(env.HEALTH_URL, env.HEALTH_KEY)
    : { kind: 'error', why: 'VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is not set for this run' }
  const verdict = decide({ ask: asked, prev, forceFail: env.FORCE_FAIL === 'true' })
  const answer = asked.kind === 'answer' ? asked.answer : null
  writeFileSync(path.join(out, 'verdict.json'), JSON.stringify({ ...verdict, answer, prev }, null, 2) + '\n')
  if (verdict.keep !== null) writeFileSync(path.join(out, 'mark.json'), JSON.stringify({ mark: verdict.keep }) + '\n')
  const lines = [
    `### Game health: ${verdict.fail ? 'ALERT' : 'well'}`,
    '',
    `- answer: \`${answer ? JSON.stringify(answer) : asked.why}\``,
    `- kept mark before: ${prev.state === 'known' ? prev.mark : prev.state}${prev.why ? ` (${prev.why})` : ''}; kept now: ${verdict.keep === null ? 'nothing' : verdict.keep}`,
    ...verdict.reasons.map((r) => `- ALERT: ${r}`),
    ...verdict.warnings.map((w) => `- note: ${w}`),
  ]
  console.log(lines.join('\n'))
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n')
  for (const w of verdict.warnings) console.log(`::warning title=Game health::${w}`)
  for (const r of verdict.reasons) console.log(`::error title=Game health alert::${r}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
