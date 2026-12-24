// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
// health-alert.mjs: ask the game how it is every 15 minutes, and alert the owner (a failed run and a mention)
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
// The owner's launch decision 5 ("Alerts", 2026-12-21). .github/workflows/health-alert.yml runs this.
//
// WHY A WATCH AND NOT A SCHEDULE (2026-12-24): GitHub ran the 15-minute schedule every 4 to 7 hours (nine runs in two days). So one
//   run now WATCHES: it asks every 15 minutes (TICK) for 5 hours (LIFE, under the 6-hour job limit), then hands the watch to a
//   successor it dispatches itself with the run's own token. The schedule is only the net that restarts a watch that broke.
//
// THE ASK: public.health_ping() (migration 0588) over PostgREST with the anon key the public client ships with. It answers
//   {ok, clock_ok, cron_failed, reports_mark}: two booleans and two counts, nothing else.
// AN ALERT IS: the game is not ok (a stopped clock, a failed job); the ask itself failed three times; the answer is not the four
//   keys; a new problem report came in; the kept mark could not be read; the check itself broke; or the watch could not be handed on.
// WHAT AN ALERT DOES, AT ONCE (never at the end of the 5 hours): (1) a comment that mentions the owner on the open issue
//   "Game health alert" (opened when there is none), and (2) the run ends FAILED; its successor is dispatched first, so the asking
//   goes on. Both, because GitHub mails a failed run only to the user who triggered it, and a run dispatched with the run's token
//   was triggered by github-actions[bot]: its failure mails nobody. The mention is the mail that works for every run of the watch.
// NOT EVERY 15 MINUTES: one KIND of trouble (clock, cron, ask, ...) alerts at most once in 60 minutes (REPEAT), whether it lasted
//   or came back. While it is still inside its hour the watch does not fail: it goes on asking. A new report is not a kind with an
//   hour: it alerts exactly once, by the mark below. The hours travel from a run to its successor in the dispatch (`hand`); a watch
//   the schedule restarted starts with none, so it alerts a lasting outage once more.
// ALERT ONCE A REPORT: `reports_mark` is the highest report id, so it only rises when a report comes in. A run keeps the mark it
//   saw as an artifact (`health-mark`, the workflow's part, when the run ends) and the next run reads the newest one. A watch
//   alerts when the game's mark is ABOVE the kept one and then keeps the new one. Nothing here is a time window, so a late or
//   skipped ask misses nothing (the mark is still above the kept one at the next ask) and repeats nothing (the kept mark has moved).
//   - No kept mark at all (the first run ever, or 30 days with no run): the mark is taken as the start, with a note and no alert.
//   - A kept mark that could not be read (GitHub's API failed): an alert, and NOTHING is kept, so the older mark still stands; the
//     watch reads it again at every ask.
//   - The ask failed: the old mark is kept again, unchanged.
// BEFORE THE MIGRATION IS LIVE: PostgREST answers 404 PGRST202 (no such function). With no kept mark (it was never seen) that is a
//   pass with a note. Once a mark is kept, the same answer is an alert: the reading was there and is gone.
//
// NEVER TWO WATCHES: the workflow's `watch` job is one concurrency group (GitHub runs one at a time), and before it the `gate`
//   (`mayStart`) sends home a run that finds an older watch alive, so the net's runs end in seconds instead of queueing.
// NO FAST LOOP: a successor first sleeps to its next ask, so the chain is one run in 15 minutes at the fastest. A run that ends
//   inside 5 minutes (MIN_LIFE) is QUICK; it still hands on (a successor that started late and alerted at once is quick and
//   healthy), but the count of quick runs in a row travels in `hand`, and the third in a row dispatches nothing (`handover`): a
//   mention says the watch stopped, and the schedule restarts it.
// A RUN THAT BREAKS BEFORE IT WATCHES (checkout, the gate, the runner's start): the workflow's `rescue` job (`rescueCommand`) tells
//   the owner and dispatches a successor, counted as a quick run. NOT COVERED: a runner GitHub loses or a run cancelled by hand
//   (no job of that run runs again), and a rescue whose own checkout fails. Then nothing asks until the schedule's next run.
// THE TELLING CAN FAIL (GitHub's issues API down for the 3 min 40 s of tries): the run still fails, but the reports mark is NOT
//   moved and the hours are not started (`settle`), so the next ask alerts the same report and the same trouble again.
// A SIDE BRANCH (not the default branch; a test): a watch there mentions nobody, and its successor asks once and hands nothing on.
// force_fail (a manual run): asks once, alerts and fails, beside the watch; it reads no mark and keeps none.
//
// THE KEPT MARK IS READ HERE (`readKept`): the repository's artifacts named `health-mark`, the newest one this branch's runs made that
//   has not expired, downloaded and unzipped. GitHub's list promises no order, so past one page the first AND the last page are read
//   and the newest is picked by its date.
//
//   node scripts/ci/health-alert.mjs gate       may this run watch? (writes go=true|false to GITHUB_OUTPUT)
//   node scripts/ci/health-alert.mjs watch      the watch (env: HEALTH_URL, HEALTH_KEY, GH_TOKEN, AFTER, HAND, LIFE_MINUTES; HEALTH_OUT a
//                                               folder for mark.json, verdict.json and handover.json)
//   node scripts/ci/health-alert.mjs handover   dispatch the successor handover.json names (after the mark is uploaded)
//   node scripts/ci/health-alert.mjs rescue     this run broke before it could watch or hand on: tell the owner, dispatch a successor
//   node scripts/ci/health-alert.mjs proof      force_fail: ask once, alert, fail
// The decisions are pure and tests/health.alert.spec.ts runs them on samples: `decide` (one answer), `alertDue` (the hour),
// `handover`, `nextAskAt`, `settle` and `rescue` (the chain), `mayStart` (the gate), `readAnswer`, `newestKept`, `alertIssue`; and `watch`, `ask`,
// `readKept`, `postAlert` and `dispatchNext` with a stand-in clock and fetch.

import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const HEALTH_KEYS = ['clock_ok', 'cron_failed', 'ok', 'reports_mark']
export const TRIES = 3
export const MARK_ARTIFACT = 'health-mark'
export const WORKFLOW_FILE = 'health-alert.yml'
export const ISSUE_TITLE = 'Game health alert'
export const PROOF_RUN_NAME = 'Game health: proof of the alert'   // the workflow's run-name for force_fail; the gate does not count it as a watch
export const TICK_MS = 15 * 60_000      // one ask every 15 minutes (the owner's decision)
export const LIFE_MS = 5 * 3_600_000    // one run watches for 5 hours (GitHub ends a job at 6), then hands on
export const REPEAT_MS = 60 * 60_000    // one kind of trouble alerts at most once in this long
export const MIN_LIFE_MS = 5 * 60_000   // a run that ends sooner is a QUICK run
export const QUICK_LIMIT = 3            // this many quick runs in a row end the chain (no fast loop)
export const WAITS_MS = [10_000, 30_000, 60_000, 120_000]   // between the five tries of a mention or a dispatch: 3 min 40 s in all
const GH_HEADERS = (token) => ({ Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' })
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
 * {state: 'unreadable'}. Returns {fail, reasons, kinds, warnings, keep}: `keep` is the mark to keep for the next run, or null to keep
 * nothing; `kinds` names each reason's kind of trouble, in the reasons' order (`alertDue` gives each kind its hour).
 */
export function decide({ ask, prev, forceFail = false }) {
  const reasons = []
  const kinds = []
  const warnings = []
  const alert = (kind, reason) => { kinds.push(kind); reasons.push(reason) }
  let keep = prev.state === 'known' ? prev.mark : null
  if (prev.state === 'unreadable') alert('mark', `the last kept mark could not be read (${prev.why || 'GitHub API'}), so a new report cannot be told from an old one`)

  if (ask.kind === 'missing') {
    if (prev.state === 'none') warnings.push(`${ask.why}: migration 0588 is not live yet (never seen), so nothing is checked`)
    else alert('gone', `the health reading is gone: ${ask.why}`)
  } else if (ask.kind === 'error') {
    alert('ask', `the health ask failed ${TRIES} times: ${ask.why}`)
  } else {
    const a = ask.answer
    if (!a.clock_ok) alert('clock', 'the game clock is stopped: no arrivals beat without an error in the last 10 minutes')
    if (a.cron_failed === null) alert('count', 'the failed jobs could not be counted (no pg_cron run table)')
    else if (a.cron_failed > 0) alert('cron', `${a.cron_failed} cron run(s) failed in the last 30 minutes`)
    if (!a.ok && a.clock_ok && a.cron_failed === 0) alert('notok', 'the game says it is not ok')
    if (prev.state === 'none') {
      warnings.push(`no kept mark: the reports mark ${a.reports_mark} is taken as the start (reports up to it are not alerted)`)
      keep = a.reports_mark
    } else if (prev.state === 'known') {
      if (a.reports_mark > prev.mark) alert('report', `a new problem report came in (mark ${prev.mark} -> ${a.reports_mark}): read it with scripts/ops/reports/new-reports.sql`)
      keep = Math.max(prev.mark, a.reports_mark)
    }
    // prev unreadable: keep nothing, so the older mark still stands and the report is alerted by the next run that reads it
  }
  if (forceFail) alert('proof', 'force_fail was asked: this failure is the proof of the alert path')
  return { fail: reasons.length > 0, reasons, kinds, warnings, keep }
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
    const headers = GH_HEADERS(token)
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


// ── the hour of each kind of trouble ───────────────────────────────────────────────────────────────────────────
const NO_HOUR = new Set(['report', 'proof'])   // a report alerts once by its mark; the proof is asked for by hand

/**
 * Is an alert due now? `kinds` are this ask's kinds of trouble, `alerted` is {kind: the instant (ms) it last alerted}. A kind alerts
 * at most once in `repeatMs`; a report and the proof are never held back. Returns {due, alerted}: the instants to carry on, with
 * the ones older than the hour dropped and, when due, every kind of this ask set to now. Pure.
 */
export function alertDue({ kinds, alerted = {}, now, repeatMs = REPEAT_MS }) {
  const held = {}
  for (const [k, at] of Object.entries(alerted)) if (Number.isFinite(at) && at <= now && now - at < repeatMs) held[k] = at
  const due = kinds.some((k) => NO_HOUR.has(k) || !(k in held))
  if (due) for (const k of kinds) if (!NO_HOUR.has(k)) held[k] = now
  return { due, alerted: held }
}

// ── the chain: one run hands the watch to the next ─────────────────────────────────────────────────────────────
/** What a predecessor handed over (the dispatch input `hand`, JSON): {nextAskAt, alerted, quick}. Anything unreadable is nothing. Pure. */
export function parseHand(text) {
  let o = null
  try { o = JSON.parse(text || 'null') } catch { /* nothing handed */ }
  const alerted = {}
  if (o && o.alerted && typeof o.alerted === 'object' && !Array.isArray(o.alerted)) {
    for (const [k, at] of Object.entries(o.alerted)) if (Number.isFinite(at)) alerted[k] = at
  }
  return { nextAskAt: o && Number.isFinite(o.next_ask_at) ? o.next_ask_at : null, alerted, quick: o && Number.isInteger(o.quick) && o.quick > 0 ? o.quick : 0 }
}

/** The dispatch input `hand`, as text. Pure. */
export const handText = ({ nextAskAt: at, alerted, quick }) => JSON.stringify({ next_ask_at: at, alerted, quick })

/** When this run asks first: at once, or (a handed run) at the instant its predecessor named, never later than one tick on. Pure. */
export function nextAskAt({ handed, hand, start, tickMs = TICK_MS }) {
  if (!handed || hand.nextAskAt === null) return start
  return Math.min(Math.max(hand.nextAskAt, start), start + tickMs)
}

/**
 * Does this run dispatch a successor when it ends? `quick` is how many runs in a row before it ended inside `minLifeMs`.
 * - A side branch (a test): the first run hands on, a handed run does not, so a test's chain is two runs.
 * - A run that lived `minLifeMs` or longer: yes, and the count starts again at 0.
 * - A quick run: yes, with the count one higher, until `quickLimit` in a row: then no (`stopped`), which is what keeps a broken
 *   chain from looping fast. A successor that started late and alerted at once is one quick run; its own successor sleeps first.
 * Returns {dispatch, quick, stopped, why}. Pure.
 */
export function handover({ handed, livedMs, quick = 0, sideBranch = false, minLifeMs = MIN_LIFE_MS, quickLimit = QUICK_LIMIT }) {
  if (sideBranch && handed) return { dispatch: false, quick: 0, stopped: false, why: 'a side branch: a handed run hands nothing on' }
  if (livedMs >= minLifeMs) return { dispatch: true, quick: 0, stopped: false, why: '' }
  const n = quick + 1
  if (n >= quickLimit) {
    return { dispatch: false, quick: n, stopped: true, why: `the watch stops here: ${n} runs in a row ended within ${Math.round(minLifeMs / 60_000)} minutes. Nothing asks the game until the schedule restarts the watch; start it by hand: gh workflow run ${WORKFLOW_FILE}` }
  }
  return { dispatch: true, quick: n, stopped: false, why: '' }
}

/**
 * After an alert was (or was not) told to the owner: what to keep and hand on. Told: the new mark and the started hours. NOT told
 * (the mention could not be posted): the mark as it was before this ask and the hours as they were, so the next ask finds the
 * same report and the same trouble and alerts again. Pure.
 */
export function settle({ told, verdict, prev, alerted, alertedBefore }) {
  if (told) return { keep: verdict.keep, alerted }
  return { keep: prev.state === 'known' ? prev.mark : verdict.keep, alerted: alertedBefore }
}

/**
 * A run that broke before it could watch or hand on (the workflow's `rescue` job): it counts as a quick run. Returns what to do:
 * {tell, reasons, dispatch, hand}. The owner is told at most once an hour (kind 'start'), and always when the chain stops. Pure.
 */
export function rescue({ hand, now, runUrl, sideBranch = false, tickMs = TICK_MS }) {
  if (sideBranch) return { tell: false, reasons: [], dispatch: false, hand: null }
  const on = handover({ handed: true, livedMs: 0, quick: hand.quick })
  const hour = alertDue({ kinds: ['start'], alerted: hand.alerted, now })
  const reasons = [`a run of the watch broke before it could ask the game or hand the watch on: ${runUrl}`, ...(on.stopped ? [on.why] : ['a successor is dispatched; it asks in 15 minutes'])]
  return { tell: hour.due || on.stopped, reasons, dispatch: on.dispatch, hand: on.dispatch ? { nextAskAt: now + tickMs, alerted: hour.alerted, quick: on.quick } : null }
}

/**
 * The gate: may run `me` watch? `runs` are this workflow's runs on this branch, `after` is the predecessor that dispatched it (or
 * null). A run goes home when an older watch is alive; a handed run takes its predecessor's place in that order, so the net's
 * runs that started beside the handover do not send it home. The proof (force_fail) is not a watch. Pure.
 */
export function mayStart({ runs, me, after = null }) {
  const place = after ?? me
  const older = runs
    .filter((r) => r && r.status !== 'completed' && r.display_title !== PROOF_RUN_NAME && r.id !== me && r.id !== after && r.id < place)
    .map((r) => r.id)
    .sort((a, b) => a - b)
  return older.length > 0 ? { go: false, why: `run ${older[0]} is already watching` } : { go: true, why: '' }
}

// ── the alert that reaches the owner whoever triggered the run: a mention on an issue ───────────────────────────
/** The open alert issue to comment on: the newest open issue with the title that a bot opened; null with none. Pure. */
export function alertIssue(issues, title = ISSUE_TITLE) {
  const mine = issues.filter((i) => i && i.state === 'open' && !i.pull_request && i.title === title && i.user && i.user.type === 'Bot')
  mine.sort((a, b) => a.number - b.number)
  return mine.length > 0 ? mine[mine.length - 1].number : null
}

const pause = (ms) => new Promise((r) => setTimeout(r, ms))

/** Comment on the open alert issue, or open it. Tried once and again after each of `waits`. Never throws: {ok, how, number} or {ok: false, why}. */
export async function postAlert({ repo, token, owner, reasons, runUrl, fetchFn = fetch, waits = WAITS_MS }) {
  const headers = { ...GH_HEADERS(token), 'Content-Type': 'application/json' }
  const body = [
    `@${owner} the game needs a look.`,
    '',
    ...reasons.map((r) => `- ${r}`),
    '',
    `Run: ${runUrl}`,
    '',
    '_One comment an alert; one kind of trouble at most once an hour. Close this issue when read: the next alert opens a new one._',
  ].join('\n')
  let why = 'never tried'
  for (let i = 0; i <= waits.length; i++) {
    if (i > 0) await pause(waits[i - 1])
    try {
      const list = await fetchFn(`https://api.github.com/repos/${repo}/issues?state=open&sort=created&direction=desc&per_page=100`, { headers, signal: AbortSignal.timeout(20000) })
      if (list.status !== 200) throw new Error(`the issue list answered HTTP ${list.status}`)
      const number = alertIssue(JSON.parse(await list.text()))
      const res = number === null
        ? await fetchFn(`https://api.github.com/repos/${repo}/issues`, { method: 'POST', headers, body: JSON.stringify({ title: ISSUE_TITLE, body }), signal: AbortSignal.timeout(20000) })
        : await fetchFn(`https://api.github.com/repos/${repo}/issues/${number}/comments`, { method: 'POST', headers, body: JSON.stringify({ body }), signal: AbortSignal.timeout(20000) })
      if (res.status !== 201) throw new Error(`the ${number === null ? 'new issue' : 'comment'} answered HTTP ${res.status}`)
      return { ok: true, how: number === null ? 'opened' : 'comment', number: number ?? JSON.parse(await res.text()).number }
    } catch (e) {
      why = String(e && e.message ? e.message : e).slice(0, 200)
    }
  }
  return { ok: false, why }
}

/** Dispatch the successor on `ref` with `inputs`. Tried once and again after each of `waits`. Never throws: {ok} or {ok: false, why}. */
export async function dispatchNext({ repo, token, ref, inputs, fetchFn = fetch, waits = WAITS_MS }) {
  let why = 'never tried'
  for (let i = 0; i <= waits.length; i++) {
    if (i > 0) await pause(waits[i - 1])
    try {
      const res = await fetchFn(`https://api.github.com/repos/${repo}/actions/workflows/${WORKFLOW_FILE}/dispatches`, {
        method: 'POST',
        headers: { ...GH_HEADERS(token), 'Content-Type': 'application/json' },
        body: JSON.stringify({ ref, inputs }),
        signal: AbortSignal.timeout(20000),
      })
      if (res.status >= 200 && res.status <= 299) return { ok: true }
      why = `the dispatch answered HTTP ${res.status}`
    } catch (e) {
      why = String(e && e.message ? e.message : e).slice(0, 200)
    }
  }
  return { ok: false, why }
}

// ── the watch ──────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * Ask every `tickMs` until an alert is due ('alert') or `lifeMs` is over ('life'). The clock, the sleep, the ask and the read of the
 * kept mark are given, so the spec runs five hours in no time. Returns {ended, verdict, asked, prev, alerted, alertedBefore, asks,
 * nextAskAt}: the last ask's verdict (its `keep` is the mark to keep when the owner was told: `settle`), the hours to hand on (and as
 * they were before the last ask), and when the successor asks.
 */
export async function watch({ handed, hand, askFn, readKeptFn, now = Date.now, sleep = pause, tickMs = TICK_MS, lifeMs = LIFE_MS, log = console.log }) {
  const start = now()
  let alerted = hand.alerted
  let prev = await readKeptFn()
  let at = nextAskAt({ handed, hand, start, tickMs })
  for (let asks = 1; ; asks++) {
    if (at > now()) await sleep(at - now())
    if (asks > 1 && prev.state === 'unreadable') prev = await readKeptFn()   // a mark that could not be read is read again at every ask
    const asked = await askFn()
    const verdict = decide({ ask: asked, prev })
    const alertedBefore = alerted
    const hour = alertDue({ kinds: verdict.kinds, alerted, now: now() })
    alerted = hour.alerted
    const next = at + tickMs
    const out = { verdict, asked, prev, alerted, alertedBefore, asks, nextAskAt: next }
    if (hour.due) return { ended: 'alert', ...out }
    log(`ask ${asks} at ${new Date(now()).toISOString()}: ${verdict.reasons.length > 0 ? `still unwell, alerted inside the hour (${verdict.kinds.join(', ')})` : 'well'}`)
    if (next > start + lifeMs) return { ended: 'life', ...out }
    if (verdict.keep !== null) prev = { state: 'known', mark: verdict.keep }
    at = next
  }
}

// ── the four commands ──────────────────────────────────────────────────────────────────────────────────────────
const env = process.env
const outDir = () => env.HEALTH_OUT || 'health-alert'
const runUrl = () => `${env.GITHUB_SERVER_URL || 'https://github.com'}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`
const askGame = () => (env.HEALTH_URL && env.HEALTH_KEY
  ? ask(env.HEALTH_URL, env.HEALTH_KEY)
  : Promise.resolve({ kind: 'error', why: 'VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is not set for this run' }))

/** Tell the owner (the mention), and say in the log whether it went. */
async function tell(reasons) {
  const sent = await postAlert({ repo: env.GITHUB_REPOSITORY, token: env.GH_TOKEN, owner: env.GITHUB_REPOSITORY_OWNER, reasons, runUrl: runUrl() })
  if (sent.ok) console.log(`the owner is told: ${sent.how === 'opened' ? 'opened' : 'a comment on'} issue #${sent.number}`)
  else console.log(`::error title=Game health alert::the mention could not be posted (${sent.why}); this failed run is the only alert`)
  return sent
}

function report(title, lines, reasons, warnings) {
  const all = [`### Game health: ${title}`, '', ...lines, ...reasons.map((r) => `- ALERT: ${r}`), ...warnings.map((w) => `- note: ${w}`)]
  console.log(all.join('\n'))
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, all.join('\n') + '\n')
  for (const w of warnings) console.log(`::warning title=Game health::${w}`)
  for (const r of reasons) console.log(`::error title=Game health alert::${r}`)
}

async function gateCommand() {
  let verdict
  try {
    const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}/actions/workflows/${WORKFLOW_FILE}/runs?branch=${encodeURIComponent(env.GITHUB_REF_NAME)}&per_page=100`,
      { headers: GH_HEADERS(env.GH_TOKEN), signal: AbortSignal.timeout(20000) })
    if (res.status !== 200) throw new Error(`the run list answered HTTP ${res.status}`)
    verdict = mayStart({ runs: JSON.parse(await res.text()).workflow_runs, me: Number(env.GITHUB_RUN_ID), after: env.AFTER ? Number(env.AFTER) : null })
  } catch (e) {
    // not knowing is not a reason to stop watching: the watch job's concurrency group still runs one at a time
    verdict = { go: true, why: `the runs could not be listed (${String(e && e.message ? e.message : e).slice(0, 200)}), so this run goes on` }
  }
  console.log(verdict.go ? `this run watches${verdict.why ? `: ${verdict.why}` : ''}` : `this run goes home: ${verdict.why}`)
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `go=${verdict.go}\n`)
}

const sideBranch = () => Boolean(env.DEFAULT_BRANCH) && env.GITHUB_REF_NAME !== env.DEFAULT_BRANCH
const dispatchInputs = (hand) => ({ after: String(env.GITHUB_RUN_ID || ''), hand: handText(hand) })

async function watchCommand() {
  const startedAt = Date.now()
  const out = outDir()
  mkdirSync(out, { recursive: true })
  const handed = Boolean(env.AFTER)
  const hand = parseHand(env.HAND)
  const side = sideBranch()
  const readKeptFn = () => (env.GH_TOKEN && env.GITHUB_REPOSITORY && env.GITHUB_REF_NAME
    ? readKept({ repo: env.GITHUB_REPOSITORY, branch: env.GITHUB_REF_NAME, token: env.GH_TOKEN, dir: out })
    : Promise.resolve({ state: 'unreadable', why: 'GH_TOKEN, GITHUB_REPOSITORY or GITHUB_REF_NAME is not set for this run' }))
  console.log(`${handed ? `handed on by run ${env.AFTER}` : 'a new watch'}${side ? ' on a side branch (a test: nobody is mentioned)' : ''}; first ask at ${new Date(nextAskAt({ handed, hand, start: startedAt })).toISOString()}`)
  // how long this run watches: 5 hours; on a side branch one ask, or the minutes a test names (the workflow's input `life_minutes`)
  const lifeMs = side ? (/^\d+$/.test(env.LIFE_MINUTES || '') && !handed ? Number(env.LIFE_MINUTES) * 60_000 : 0) : LIFE_MS

  let fail, reasons, warnings, keep, alerted, next, lines, record
  try {
    const w = await watch({ handed, hand, askFn: askGame, readKeptFn, lifeMs })
    const answer = w.asked.kind === 'answer' ? w.asked.answer : null
    fail = w.ended === 'alert'
    reasons = fail ? [...w.verdict.reasons] : []
    warnings = fail ? [...w.verdict.warnings] : [...w.verdict.warnings, ...w.verdict.reasons.map((r) => `still so at the last ask, alerted inside the hour: ${r}`)]
    let told = true
    if (fail && side) warnings.push('a side branch: the owner is not mentioned')
    else if (fail) told = (await tell(reasons)).ok
    const kept = settle({ told, verdict: w.verdict, prev: w.prev, alerted: w.alerted, alertedBefore: w.alertedBefore })
    if (!told) warnings.push('the mention could not be posted: the mark and the hours stay as they were, so the next ask alerts again')
    keep = kept.keep
    alerted = kept.alerted
    next = w.nextAskAt
    lines = [
      `- asked ${w.asks} time(s); the last answer: \`${answer ? JSON.stringify(answer) : w.asked.why}\``,
      `- kept mark before the last ask: ${w.prev.state === 'known' ? w.prev.mark : w.prev.state}${w.prev.why ? ` (${w.prev.why})` : ''}; kept now: ${keep === null ? 'nothing' : keep}`,
    ]
    record = { ended: w.ended, asks: w.asks, answer, prev: w.prev, keep }
  } catch (e) {
    // the check itself broke: the run fails; the owner is told at most once an hour, like any other kind of trouble
    const hour = alertDue({ kinds: ['crash'], alerted: hand.alerted, now: Date.now() })
    fail = true
    reasons = [`the check itself broke: ${String(e && e.stack ? e.stack : e).slice(0, 400)}`]
    warnings = []
    keep = null
    alerted = hour.due && !side && !(await tell(reasons)).ok ? hand.alerted : hour.alerted
    next = Date.now() + TICK_MS
    lines = []
    record = { ended: 'crash' }
  }
  if (keep !== null) writeFileSync(path.join(out, 'mark.json'), JSON.stringify({ mark: keep }) + '\n')

  const on = handover({ handed, livedMs: Date.now() - startedAt, quick: hand.quick, sideBranch: side })
  if (on.dispatch) {
    writeFileSync(path.join(out, 'handover.json'), JSON.stringify(dispatchInputs({ nextAskAt: next, alerted, quick: on.quick })) + '\n')
    lines.push(`- the watch is handed on; the successor asks at ${new Date(next).toISOString()}`)
  } else if (on.stopped) {
    // the chain ends here on purpose: that is an alert of its own, whatever this run's last ask said
    fail = true
    reasons.push(on.why)
    await tell([on.why])
  } else {
    warnings.push(on.why)
  }
  writeFileSync(path.join(out, 'verdict.json'), JSON.stringify({ fail, ...record, reasons, warnings, alerted }, null, 2) + '\n')
  report(fail ? 'ALERT' : 'well', lines, reasons, warnings)
  // the script reached its end: whatever it decided about the handover stands, and the `rescue` job has nothing to do
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, 'settled=true\n')
}

async function handoverCommand() {
  const file = path.join(outDir(), 'handover.json')
  if (!existsSync(file)) { console.log('nothing to hand on'); return }
  const inputs = JSON.parse(readFileSync(file, 'utf8'))
  const sent = await dispatchNext({ repo: env.GITHUB_REPOSITORY, token: env.GH_TOKEN, ref: env.GITHUB_REF_NAME, inputs })
  if (sent.ok) { console.log(`the successor is dispatched on ${env.GITHUB_REF_NAME}`); return }
  const reason = `the watch could not be handed on (${sent.why}): nothing asks the game until the schedule restarts the watch. Start it by hand: gh workflow run ${WORKFLOW_FILE}`
  console.log(`::error title=Game health alert::${reason}`)
  if (!sideBranch()) await tell([reason])
  process.exitCode = 1
}

async function rescueCommand() {
  const todo = rescue({ hand: parseHand(env.HAND), now: Date.now(), runUrl: runUrl(), sideBranch: sideBranch() })
  for (const r of todo.reasons) console.log(`::error title=Game health alert::${r}`)
  if (todo.tell) await tell(todo.reasons)
  if (!todo.dispatch) { console.log('no successor is dispatched'); return }
  const sent = await dispatchNext({ repo: env.GITHUB_REPOSITORY, token: env.GH_TOKEN, ref: env.GITHUB_REF_NAME, inputs: dispatchInputs(todo.hand) })
  if (sent.ok) { console.log(`a successor is dispatched on ${env.GITHUB_REF_NAME}`); return }
  await tell([`the watch broke and could not be restarted (${sent.why}): nothing asks the game until the schedule restarts it. Start it by hand: gh workflow run ${WORKFLOW_FILE}`])
  process.exitCode = 1
}

async function proofCommand() {
  const out = outDir()
  mkdirSync(out, { recursive: true })
  const asked = await askGame()
  // no mark is read and none is kept: the proof runs beside the watch and must not take a report's one alert from it
  const verdict = decide({ ask: asked, prev: { state: 'none' }, forceFail: true })
  writeFileSync(path.join(out, 'verdict.json'), JSON.stringify({ fail: true, ended: 'proof', reasons: verdict.reasons }, null, 2) + '\n')
  await tell(verdict.reasons)
  report('the proof of the alert', [`- the answer: \`${asked.kind === 'answer' ? JSON.stringify(asked.answer) : asked.why}\``], verdict.reasons, [])
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const commands = { gate: gateCommand, watch: watchCommand, handover: handoverCommand, rescue: rescueCommand, proof: proofCommand }
  const command = commands[process.argv[2]]
  if (!command) { console.error(`usage: node scripts/ci/health-alert.mjs ${Object.keys(commands).join(' | ')}`); process.exit(2) }
  await command()
}
