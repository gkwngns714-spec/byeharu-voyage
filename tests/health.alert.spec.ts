// PURE UNIT SPEC. The alert's decisions (scripts/ci/health-alert.mjs; .github/workflows/health-alert.yml; migration 0588) on sample
// answers: what is an alert, which reports mark is kept, how often one kind of trouble alerts, and how one run hands the watch to
// the next (the watch of 2026-12-24). The owner's launch decision 5.
// No browser, no database, no network: the ask, GitHub and the clock are stand-ins.

import { test, expect } from '@playwright/test'
import {
  HEALTH_KEYS, ISSUE_TITLE, LIFE_MS, MIN_LIFE_MS, PROOF_RUN_NAME, REPEAT_MS, TICK_MS,
  alertDue, alertIssue, ask, decide, dispatchNext, handover, mayStart, newestKept, nextAskAt, parseHand, postAlert, readAnswer, readKept, watch,
  type Artifact, type Asked, type Hand, type Issue, type KeptMark, type Run,
} from '../scripts/ci/health-alert.mjs'

const well = (mark: number): Asked => ({ kind: 'answer', answer: { ok: true, clock_ok: true, cron_failed: 0, reports_mark: mark } })
const known = (mark: number): KeptMark => ({ state: 'known', mark })
const json = (o: unknown) => JSON.stringify(o)

test('an answer is read as the four keys and nothing else', () => {
  expect(HEALTH_KEYS).toEqual(['clock_ok', 'cron_failed', 'ok', 'reports_mark'])
  expect(readAnswer(200, json({ ok: true, clock_ok: true, cron_failed: 0, reports_mark: 7 }))).toEqual(well(7))
  expect(readAnswer(200, json({ ok: false, clock_ok: true, cron_failed: null, reports_mark: 0 })).kind).toBe('answer')
  // a fifth key (a leak), a missing key, a wrong type, a list, not JSON
  expect(readAnswer(200, json({ ok: true, clock_ok: true, cron_failed: 0, reports_mark: 7, email: 'a@b.c' })).kind).toBe('error')
  expect(readAnswer(200, json({ ok: true, clock_ok: true, cron_failed: 0 })).kind).toBe('error')
  expect(readAnswer(200, json({ ok: 'yes', clock_ok: true, cron_failed: 0, reports_mark: 7 })).kind).toBe('error')
  expect(readAnswer(200, json({ ok: true, clock_ok: true, cron_failed: 0, reports_mark: -1 })).kind).toBe('error')
  expect(readAnswer(200, json({ ok: true, clock_ok: true, cron_failed: 1.5, reports_mark: 7 })).kind).toBe('error')
  expect(readAnswer(200, json([{ ok: true }])).kind).toBe('error')
  expect(readAnswer(200, '<html>').kind).toBe('error')
  // no such function is told apart from every other refusal
  expect(readAnswer(404, json({ code: 'PGRST202', message: 'Could not find the function' })).kind).toBe('missing')
  expect(readAnswer(404, json({ code: 'PGRST106' })).kind).toBe('error')
  expect(readAnswer(401, json({ message: 'Invalid API key' })).kind).toBe('error')
  expect(readAnswer(503, '').kind).toBe('error')
})

test('a well game with no new report passes and keeps its mark', () => {
  expect(decide({ ask: well(7), prev: known(7) })).toEqual({ fail: false, reasons: [], kinds: [], warnings: [], keep: 7 })
})

test('a stopped clock or a failed job fails the run', () => {
  const stopped = decide({ ask: { kind: 'answer', answer: { ok: false, clock_ok: false, cron_failed: 0, reports_mark: 7 } }, prev: known(7) })
  expect(stopped.fail).toBe(true)
  expect(stopped.reasons).toHaveLength(1)
  expect(stopped.reasons[0]).toContain('clock is stopped')
  const job = decide({ ask: { kind: 'answer', answer: { ok: false, clock_ok: true, cron_failed: 3, reports_mark: 7 } }, prev: known(7) })
  expect(job.fail).toBe(true)
  expect(job.reasons).toEqual(['3 cron run(s) failed in the last 30 minutes'])
  expect(job.keep).toBe(7)
  const both = decide({ ask: { kind: 'answer', answer: { ok: false, clock_ok: false, cron_failed: 2, reports_mark: 7 } }, prev: known(7) })
  expect(both.reasons).toHaveLength(2)
  // a count never taken is not a zero; and the game's own "not ok" is believed even with nothing else to name
  expect(decide({ ask: { kind: 'answer', answer: { ok: false, clock_ok: true, cron_failed: null, reports_mark: 7 } }, prev: known(7) }).fail).toBe(true)
  expect(decide({ ask: { kind: 'answer', answer: { ok: false, clock_ok: true, cron_failed: 0, reports_mark: 7 } }, prev: known(7) }).reasons).toEqual(['the game says it is not ok'])
})

test('a new report is alerted once: the run that sees it fails and keeps the new mark, the next run passes', () => {
  const first = decide({ ask: well(9), prev: known(7) })
  expect(first.fail).toBe(true)
  expect(first.reasons).toHaveLength(1)
  expect(first.reasons[0]).toContain('a new problem report came in (mark 7 -> 9)')
  expect(first.keep).toBe(9)
  expect(decide({ ask: well(9), prev: known(first.keep!) })).toEqual({ fail: false, reasons: [], kinds: [], warnings: [], keep: 9 })
})

test('late or skipped runs miss no report and repeat none', () => {
  // The game's mark over time; a run happens only at some of the instants (a skipped or late schedule). Each report id must be
  // alerted by exactly one run: the first run at or after it.
  const marks = [3, 3, 4, 4, 4, 6, 6, 6, 6, 9, 9, 9]
  for (const runsAt of [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [0, 4, 11], [0, 2, 3, 9], [0, 11], [0, 5, 6, 7, 10]]) {
    let kept: KeptMark = { state: 'none' }
    const alerts: number[] = []
    for (const i of runsAt) {
      const v = decide({ ask: well(marks[i]), prev: kept })
      if (v.fail) alerts.push(marks[i])
      expect(v.keep).not.toBeNull()
      kept = known(v.keep!)
    }
    // the first run takes mark 3 as the start; after it, every rise seen is alerted once, and the last mark is always reached
    const seen = [...new Set(runsAt.slice(1).map((i) => marks[i]).filter((m) => m > 3))]
    expect(alerts, `runs at ${runsAt.join()}`).toEqual(seen)
    expect(kept).toEqual(known(9))
  }
})

test('the mark never goes back: a deleted report does not make the next one an old one', () => {
  const lower = decide({ ask: well(5), prev: known(7) })
  expect(lower).toEqual({ fail: false, reasons: [], kinds: [], warnings: [], keep: 7 })
  expect(decide({ ask: well(8), prev: known(lower.keep!) }).fail).toBe(true)
})

test('no kept mark: the first run takes the mark as its start and does not alert; a mark that cannot be read fails and keeps nothing', () => {
  const start = decide({ ask: well(12), prev: { state: 'none' } })
  expect(start.fail).toBe(false)
  expect(start.keep).toBe(12)
  expect(start.warnings).toHaveLength(1)
  const blind = decide({ ask: well(12), prev: { state: 'unreadable' } })
  expect(blind.fail).toBe(true)
  expect(blind.keep).toBeNull()
  // the run after it reads the older mark and alerts the report the blind run could not tell
  expect(decide({ ask: well(12), prev: known(11) }).reasons[0]).toContain('mark 11 -> 12')
})

test('before the migration is live the run passes; once the reading was seen, its absence fails', () => {
  const missing: Asked = { kind: 'missing', why: 'PostgREST knows no public.health_ping() (404 PGRST202)' }
  const early = decide({ ask: missing, prev: { state: 'none' } })
  expect(early.fail).toBe(false)
  expect(early.keep).toBeNull()
  expect(early.warnings[0]).toContain('not live yet')
  const gone = decide({ ask: missing, prev: known(4) })
  expect(gone.fail).toBe(true)
  expect(gone.keep).toBe(4)
  expect(decide({ ask: missing, prev: { state: 'unreadable' } }).fail).toBe(true)
})

test('an ask that failed fails the run and keeps the old mark; force_fail fails a well run and still keeps the mark', () => {
  const failed = decide({ ask: { kind: 'error', why: 'HTTP 503' }, prev: known(4) })
  expect(failed.fail).toBe(true)
  expect(failed.keep).toBe(4)
  expect(decide({ ask: { kind: 'error', why: 'HTTP 503' }, prev: { state: 'none' } }).keep).toBeNull()
  const forced = decide({ ask: well(9), prev: known(7), forceFail: true })
  expect(forced.fail).toBe(true)
  expect(forced.reasons).toHaveLength(2)
  expect(forced.keep).toBe(9)
  expect(decide({ ask: well(7), prev: known(7), forceFail: true }).reasons).toEqual(['force_fail was asked: this failure is the proof of the alert path'])
})

test('the ask is tried three times, with the anon key and nothing else, and the last answer stands', async () => {
  const calls: { url: string; init: Record<string, unknown> }[] = []
  const answers = [
    { status: 503, body: '' },
    { status: 200, body: json({ ok: true, clock_ok: true, cron_failed: 0, reports_mark: 2 }) },
  ]
  const fetchFn = async (url: string, init: object) => {
    calls.push({ url, init: init as Record<string, unknown> })
    const a = answers[Math.min(calls.length - 1, answers.length - 1)]
    return { status: a.status, text: async () => a.body }
  }
  expect(await ask('https://example.invalid/', 'anon-key', { waitMs: [1], fetchFn })).toEqual(well(2))
  expect(calls).toHaveLength(2)
  expect(calls[0].url).toBe('https://example.invalid/rest/v1/rpc/health_ping')
  expect(calls[0].init.method).toBe('POST')
  expect(calls[0].init.headers).toEqual({ apikey: 'anon-key', Authorization: 'Bearer anon-key', 'Content-Type': 'application/json', 'Content-Profile': 'public' })

  let n = 0
  const down = async () => { n++; throw Object.assign(new Error('fetch failed'), { name: 'TypeError' }) }
  expect((await ask('https://example.invalid', 'k', { waitMs: [1], fetchFn: down })).kind).toBe('error')
  expect(n).toBe(3)
})

// ── the kept mark ──────────────────────────────────────────────────────────────────────────────────────────────
const art = (id: number, at: string, branch = 'main', expired = false): Artifact => ({ id, expired, created_at: at, workflow_run: { head_branch: branch } })

test('the kept mark is the newest unexpired artifact of this branch, whatever order the list comes in', () => {
  const list = [art(5, '2026-12-21T10:00:00Z'), art(9, '2026-12-21T12:00:00Z', 'other'), art(7, '2026-12-21T11:00:00Z', 'main', true), art(6, '2026-12-21T10:30:00Z')]
  expect(newestKept(list, 'main')?.id).toBe(6)
  expect(newestKept([...list].reverse(), 'main')?.id).toBe(6)
  expect(newestKept(list, 'other')?.id).toBe(9)
  expect(newestKept(list, 'nobody')).toBeNull()
  expect(newestKept([], 'main')).toBeNull()
  // the same second: the higher id
  expect(newestKept([art(3, '2026-12-21T10:00:00Z'), art(4, '2026-12-21T10:00:00Z')], 'main')?.id).toBe(4)
})

test('the kept mark is read from GitHub: none, known, and unreadable are told apart', async () => {
  const dir = test.info().outputPath()
  const github = (pages: Record<number, Artifact[]>, total: number, zipStatus = 200) => {
    const asked: string[] = []
    const fetchFn = async (url: string) => {
      asked.push(url)
      const page = /[?&]page=(\d+)/.exec(url)
      const body = page ? JSON.stringify({ total_count: total, artifacts: pages[Number(page[1])] ?? [] }) : ''
      return { status: page ? 200 : zipStatus, text: async () => body, arrayBuffer: async () => new ArrayBuffer(4) }
    }
    return { asked, fetchFn }
  }
  const unzip = () => '{"mark":41}\n'
  const base = { repo: 'o/r', branch: 'main', token: 't', dir }

  const empty = github({ 1: [] }, 0)
  expect(await readKept({ ...base, fetchFn: empty.fetchFn, unzip })).toEqual({ state: 'none' })

  const one = github({ 1: [art(5, '2026-12-21T10:00:00Z'), art(6, '2026-12-21T10:30:00Z')] }, 2)
  expect(await readKept({ ...base, fetchFn: one.fetchFn, unzip })).toEqual({ state: 'known', mark: 41 })
  expect(one.asked).toEqual([
    'https://api.github.com/repos/o/r/actions/artifacts?name=health-mark&per_page=100&page=1',
    'https://api.github.com/repos/o/r/actions/artifacts/6/zip',
  ])

  // past one page the newest may be on the first page or on the last: both are read
  const oldestFirst = github({ 1: [art(1, '2026-12-01T00:00:00Z')], 4: [art(350, '2026-12-21T00:00:00Z')] }, 350)
  expect(await readKept({ ...base, fetchFn: oldestFirst.fetchFn, unzip })).toEqual({ state: 'known', mark: 41 })
  expect(oldestFirst.asked.at(-1)).toContain('/artifacts/350/zip')
  const newestFirst = github({ 1: [art(350, '2026-12-21T00:00:00Z')], 4: [art(1, '2026-12-01T00:00:00Z')] }, 350)
  await readKept({ ...base, fetchFn: newestFirst.fetchFn, unzip })
  expect(newestFirst.asked.at(-1)).toContain('/artifacts/350/zip')

  // every failure is "unreadable", never "none": a list that fails, a download that fails, a zip with no count in it, and a long
  // list whose two read pages hold nothing of this branch
  const down = async () => ({ status: 502, text: async () => '', arrayBuffer: async () => new ArrayBuffer(0) })
  expect((await readKept({ ...base, fetchFn: down, unzip })).state).toBe('unreadable')
  expect((await readKept({ ...base, fetchFn: github({ 1: [art(5, '2026-12-21T10:00:00Z')] }, 1, 404).fetchFn, unzip })).state).toBe('unreadable')
  expect((await readKept({ ...base, fetchFn: one.fetchFn, unzip: () => '{"mark":"x"}' })).state).toBe('unreadable')
  expect((await readKept({ ...base, fetchFn: one.fetchFn, unzip: () => { throw new Error('no unzip') } })).state).toBe('unreadable')
  expect((await readKept({ ...base, fetchFn: github({ 1: [art(1, '2026-12-01T00:00:00Z', 'other')], 4: [] }, 350).fetchFn, unzip })).state).toBe('unreadable')
})

// ── the hour of each kind of trouble ───────────────────────────────────────────────────────────────────────────
const MIN = 60_000
const stopped = (mark: number): Asked => ({ kind: 'answer', answer: { ok: false, clock_ok: false, cron_failed: 0, reports_mark: mark } })

test('every reason has its kind, in the same order', () => {
  expect(decide({ ask: stopped(7), prev: known(7) }).kinds).toEqual(['clock'])
  expect(decide({ ask: { kind: 'answer', answer: { ok: false, clock_ok: false, cron_failed: 2, reports_mark: 9 } }, prev: known(7) }).kinds).toEqual(['clock', 'cron', 'report'])
  expect(decide({ ask: { kind: 'answer', answer: { ok: false, clock_ok: true, cron_failed: null, reports_mark: 7 } }, prev: known(7) }).kinds).toEqual(['count'])
  expect(decide({ ask: { kind: 'answer', answer: { ok: false, clock_ok: true, cron_failed: 0, reports_mark: 7 } }, prev: known(7) }).kinds).toEqual(['notok'])
  expect(decide({ ask: { kind: 'error', why: 'HTTP 503' }, prev: { state: 'unreadable' } }).kinds).toEqual(['mark', 'ask'])
  expect(decide({ ask: { kind: 'missing', why: 'gone' }, prev: known(4) }).kinds).toEqual(['gone'])
  expect(decide({ ask: well(7), prev: known(7), forceFail: true }).kinds).toEqual(['proof'])
  const v = decide({ ask: stopped(9), prev: known(7), forceFail: true })
  expect(v.kinds).toHaveLength(v.reasons.length)
})

test('one kind of trouble alerts at most once an hour, whether it lasted or came back; another kind alerts at once', () => {
  const first = alertDue({ kinds: ['clock'], alerted: {}, now: 0 })
  expect(first).toEqual({ due: true, alerted: { clock: 0 } })
  // still stopped 15, 30, 45 minutes on: held; at 60 minutes: due again
  for (const m of [15, 30, 45]) expect(alertDue({ kinds: ['clock'], alerted: first.alerted, now: m * MIN })).toEqual({ due: false, alerted: { clock: 0 } })
  expect(alertDue({ kinds: ['clock'], alerted: first.alerted, now: 60 * MIN })).toEqual({ due: true, alerted: { clock: 60 * MIN } })
  expect(REPEAT_MS).toBe(60 * MIN)
  // it recovered and came back inside the hour: the hour still holds (a flapping clock is not a mail every half hour)
  const recovered = alertDue({ kinds: [], alerted: first.alerted, now: 15 * MIN })
  expect(recovered).toEqual({ due: false, alerted: { clock: 0 } })
  expect(alertDue({ kinds: ['clock'], alerted: recovered.alerted, now: 30 * MIN }).due).toBe(false)
  // another kind inside the clock's hour: due at once, and the alert restarts the hour of every kind it names
  expect(alertDue({ kinds: ['clock', 'cron'], alerted: first.alerted, now: 30 * MIN })).toEqual({ due: true, alerted: { clock: 30 * MIN, cron: 30 * MIN } })
  // nothing wrong: never due; an hour that is over is forgotten; an instant from the future is not believed
  expect(alertDue({ kinds: [], alerted: {}, now: 5 })).toEqual({ due: false, alerted: {} })
  expect(alertDue({ kinds: [], alerted: { clock: 0 }, now: 61 * MIN }).alerted).toEqual({})
  expect(alertDue({ kinds: ['clock'], alerted: { clock: 99 * MIN }, now: 10 * MIN }).due).toBe(true)
})

test('a new report and the proof are never held back by an hour, and have none', () => {
  expect(alertDue({ kinds: ['report'], alerted: { clock: 0 }, now: MIN })).toEqual({ due: true, alerted: { clock: 0 } })
  expect(alertDue({ kinds: ['clock', 'report'], alerted: { clock: 0 }, now: MIN })).toEqual({ due: true, alerted: { clock: MIN } })
  expect(alertDue({ kinds: ['proof'], alerted: {}, now: 0 })).toEqual({ due: true, alerted: {} })
})

// ── the chain ──────────────────────────────────────────────────────────────────────────────────────────────────
const noHand: Hand = { nextAskAt: null, alerted: {} }

test('what a run hands on is read back, and anything else is nothing', () => {
  expect(parseHand(JSON.stringify({ next_ask_at: 900_000, alerted: { clock: 5 } }))).toEqual({ nextAskAt: 900_000, alerted: { clock: 5 } })
  for (const bad of [undefined, '', 'x', '[]', '7', '{"next_ask_at":"soon","alerted":[1]}', '{"alerted":{"clock":"then"}}']) expect(parseHand(bad)).toEqual(noHand)
})

test('a new watch asks at once; a handed run asks when its predecessor said, never later than one tick on', () => {
  expect(nextAskAt({ handed: false, hand: { nextAskAt: 5000, alerted: {} }, start: 1000 })).toBe(1000)
  expect(nextAskAt({ handed: true, hand: { nextAskAt: 1000 + 14 * MIN, alerted: {} }, start: 1000 })).toBe(1000 + 14 * MIN)
  expect(nextAskAt({ handed: true, hand: { nextAskAt: 0, alerted: {} }, start: 1000 })).toBe(1000)                       // already past: now
  expect(nextAskAt({ handed: true, hand: { nextAskAt: 1000 + 9 * 60 * MIN, alerted: {} }, start: 1000 })).toBe(1000 + TICK_MS)   // nonsense: one tick
  expect(nextAskAt({ handed: true, hand: noHand, start: 1000 })).toBe(1000)
})

test('no fast loop: a handed run that ends inside five minutes dispatches nothing; every other run hands on', () => {
  expect(handover({ handed: true, livedMs: 20_000 }).dispatch).toBe(false)
  expect(handover({ handed: true, livedMs: MIN_LIFE_MS - 1 }).why).toContain('the schedule restarts it')
  expect(handover({ handed: true, livedMs: MIN_LIFE_MS })).toEqual({ dispatch: true, why: '' })
  expect(handover({ handed: true, livedMs: LIFE_MS }).dispatch).toBe(true)
  // a new watch that alerts at its first ask hands on at once: its successor is a handed run, and sleeps first
  expect(handover({ handed: false, livedMs: 8_000 }).dispatch).toBe(true)
})

test('the gate: one watch at a time, and a handover is not sent home by the net', () => {
  const run = (id: number, status = 'in_progress', display_title = 'Game health watch'): Run => ({ id, status, display_title })
  // the net's run finds the watch alive: home. It finds none (all ended): it becomes the watch.
  expect(mayStart({ runs: [run(100), run(200)], me: 200 })).toEqual({ go: false, why: 'run 100 is already watching' })
  expect(mayStart({ runs: [run(100, 'completed'), run(200)], me: 200 })).toEqual({ go: true, why: '' })
  expect(mayStart({ runs: [], me: 200 }).go).toBe(true)
  // two start at the same moment: the older watches, the newer goes home
  expect(mayStart({ runs: [run(200), run(201, 'queued')], me: 200 }).go).toBe(true)
  expect(mayStart({ runs: [run(200), run(201, 'queued')], me: 201 }).go).toBe(false)
  // a handover: 300 was dispatched by 100, which is still ending. It is not sent home by 100, nor by the net's run 250 that
  // started in between (250 goes home itself: 100 is older)
  const during = [run(100), run(250, 'queued'), run(300, 'queued')]
  expect(mayStart({ runs: during, me: 300, after: 100 }).go).toBe(true)
  expect(mayStart({ runs: during, me: 250 }).go).toBe(false)
  // a watch older than the predecessor is still obeyed; the proof (force_fail) is not a watch
  expect(mayStart({ runs: [run(50), run(100), run(300)], me: 300, after: 100 }).go).toBe(false)
  expect(mayStart({ runs: [run(150, 'in_progress', PROOF_RUN_NAME), run(200)], me: 200 }).go).toBe(true)
})

// ── the mention ────────────────────────────────────────────────────────────────────────────────────────────────
const issue = (number: number, over: Partial<Issue> = {}): Issue => ({ number, state: 'open', title: ISSUE_TITLE, user: { type: 'Bot' }, ...over })

test('the alert issue is the newest open one a bot opened under the title; a pull request or a person\'s issue is not it', () => {
  expect(alertIssue([issue(3), issue(8), issue(5)])).toBe(8)
  expect(alertIssue([issue(3, { state: 'closed' }), issue(4, { title: 'Game health alert?' }), issue(5, { pull_request: {} }), issue(6, { user: { type: 'User' } }), issue(7, { user: null })])).toBeNull()
  expect(alertIssue([])).toBeNull()
})

test('an alert comments on the open issue with a mention of the owner, or opens the issue; a refusal is tried again and never throws', async () => {
  const github = (open: Issue[], answers: number[]) => {
    const calls: { url: string; method: string; body: Record<string, string> | null }[] = []
    let posts = 0
    const fetchFn = async (url: string, init: { method?: string; body?: string }) => {
      calls.push({ url, method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) as Record<string, string> : null })
      if (!init.method) return { status: 200, text: async () => JSON.stringify(open) }
      const status = answers[Math.min(posts++, answers.length - 1)]
      return { status, text: async () => JSON.stringify({ number: 41 }) }
    }
    return { calls, fetchFn }
  }
  const base = { repo: 'o/r', token: 't', owner: 'the-owner', reasons: ['the game clock is stopped', 'a new problem report came in'], runUrl: 'https://github.com/o/r/actions/runs/9', waitMs: 1 }

  const there = github([issue(12)], [201])
  expect(await postAlert({ ...base, fetchFn: there.fetchFn })).toEqual({ ok: true, how: 'comment', number: 12 })
  expect(there.calls.map((c) => `${c.method} ${c.url}`)).toEqual([
    'GET https://api.github.com/repos/o/r/issues?state=open&sort=created&direction=desc&per_page=100',
    'POST https://api.github.com/repos/o/r/issues/12/comments',
  ])
  const body = there.calls[1].body!.body
  expect(body.startsWith('@the-owner ')).toBe(true)
  expect(body).toContain('- the game clock is stopped\n- a new problem report came in')
  expect(body).toContain('Run: https://github.com/o/r/actions/runs/9')

  const none = github([], [201])
  expect(await postAlert({ ...base, fetchFn: none.fetchFn })).toEqual({ ok: true, how: 'opened', number: 41 })
  expect(none.calls[1].url).toBe('https://api.github.com/repos/o/r/issues')
  expect(none.calls[1].body!.title).toBe(ISSUE_TITLE)
  expect(none.calls[1].body!.body.startsWith('@the-owner ')).toBe(true)

  const flaky = github([issue(12)], [502, 201])
  expect((await postAlert({ ...base, fetchFn: flaky.fetchFn })).ok).toBe(true)
  expect(flaky.calls.filter((c) => c.method === 'POST')).toHaveLength(2)
  const refused = github([issue(12)], [403])
  expect(await postAlert({ ...base, fetchFn: refused.fetchFn })).toEqual({ ok: false, why: 'the comment answered HTTP 403' })
  expect(refused.calls.filter((c) => c.method === 'POST')).toHaveLength(3)
  const down = async () => { throw new Error('fetch failed') }
  expect(await postAlert({ ...base, fetchFn: down })).toEqual({ ok: false, why: 'fetch failed' })
})

test('the successor is dispatched on this branch with what is handed on; a refusal is tried three times and never throws', async () => {
  const calls: { url: string; body: unknown }[] = []
  const answers = [500, 204]
  const fetchFn = async (url: string, init: { method?: string; body?: string }) => {
    calls.push({ url, body: JSON.parse(init.body!) })
    return { status: answers[Math.min(calls.length - 1, answers.length - 1)], text: async () => '' }
  }
  const inputs = { after: '77', hand: JSON.stringify({ next_ask_at: 5, alerted: {} }) }
  expect(await dispatchNext({ repo: 'o/r', token: 't', ref: 'main', inputs, fetchFn, waitMs: 1 })).toEqual({ ok: true })
  expect(calls).toHaveLength(2)
  expect(calls[1].url).toBe('https://api.github.com/repos/o/r/actions/workflows/health-alert.yml/dispatches')
  expect(calls[1].body).toEqual({ ref: 'main', inputs })
  let n = 0
  const refused = async () => { n++; return { status: 403, text: async () => '' } }
  expect(await dispatchNext({ repo: 'o/r', token: 't', ref: 'main', inputs, fetchFn: refused, waitMs: 1 })).toEqual({ ok: false, why: 'the dispatch answered HTTP 403' })
  expect(n).toBe(3)
})

// ── the watch, on a stand-in clock ─────────────────────────────────────────────────────────────────────────────
/** A world whose answer and kept mark are functions of the minute; the clock moves only when the watch sleeps. */
function world(answerAt: (minute: number) => Asked, kept: { mark: KeptMark }) {
  const clock = { t: 0 }
  const asks: number[] = []
  const deps = {
    now: () => clock.t,
    sleep: async (ms: number) => { clock.t += ms },
    askFn: async () => { asks.push(clock.t / MIN); return answerAt(clock.t / MIN) },
    readKeptFn: async () => kept.mark,
    log: () => {},
  }
  return { clock, asks, deps }
}

/** Run the chain as the workflow does: a run ends, keeps its mark, and its successor starts `gapMs` later with what was handed on. */
async function chain(w: ReturnType<typeof world>, kept: { mark: KeptMark }, untilMin: number, gapMs = 40_000) {
  const alerts: { at: number; reasons: string[] }[] = []
  let handed = false
  let hand: Hand = noHand
  let runs = 0
  while (w.clock.t < untilMin * MIN) {
    runs++
    const started = w.clock.t
    const r = await watch({ handed, hand, ...w.deps })
    if (r.ended === 'alert' && w.clock.t <= untilMin * MIN) alerts.push({ at: w.clock.t / MIN, reasons: r.verdict.reasons })
    if (r.verdict.keep !== null) kept.mark = known(r.verdict.keep)                        // the workflow's upload
    if (!handover({ handed, livedMs: w.clock.t - started }).dispatch) break
    hand = parseHand(JSON.stringify({ next_ask_at: r.nextAskAt, alerted: r.alerted }))    // the dispatch input, as text
    handed = true
    w.clock.t += gapMs
  }
  return { alerts, runs }
}

test('a well game: one run asks every 15 minutes for 5 hours, passes, and names the next ask', async () => {
  const kept = { mark: known(7) as KeptMark }
  const w = world(() => well(7), kept)
  const r = await watch({ handed: false, hand: noHand, ...w.deps })
  expect(r.ended).toBe('life')
  expect(r.verdict.fail).toBe(false)
  expect(w.asks).toEqual(Array.from({ length: 21 }, (_, i) => i * 15))
  expect(r.asks).toBe(21)
  expect(r.nextAskAt).toBe(315 * MIN)
  expect(r.alerted).toEqual({})
  expect(TICK_MS).toBe(15 * MIN)
  expect(LIFE_MS).toBe(300 * MIN)
})

test('a handed run sleeps to its ask first, so the chain keeps its quarters across a handover', async () => {
  const kept = { mark: known(7) as KeptMark }
  const w = world(() => well(7), kept)
  const { alerts, runs } = await chain(w, kept, 12 * 60)
  expect(alerts).toEqual([])
  expect(runs).toBe(3)
  // every quarter of 12 hours was asked, once, with no gap at the two handovers
  expect(w.asks.slice(0, 49)).toEqual(Array.from({ length: 49 }, (_, i) => i * 15))
})

test('the clock stops at 01:40 and stays stopped: an alert at the next ask, the asking goes on, and one alert an hour after it', async () => {
  const kept = { mark: known(7) as KeptMark }
  const w = world((m) => (m >= 100 ? stopped(7) : well(7)), kept)
  const { alerts, runs } = await chain(w, kept, 6 * 60)
  // asked at 105 (the first quarter after 100): alerted there, not at the end of the run's five hours
  expect(alerts.map((a) => a.at)).toEqual([105, 165, 225, 285, 345])
  expect(alerts[0].reasons[0]).toContain('clock is stopped')
  // the asking never paused: every quarter of the six hours, through five failed runs
  expect(w.asks.slice(0, 25)).toEqual(Array.from({ length: 25 }, (_, i) => i * 15))
  expect(runs).toBeGreaterThanOrEqual(5)
})

test('a new report in the middle of a watch is alerted at the next ask, exactly once, and the next run does not repeat it', async () => {
  const kept = { mark: known(7) as KeptMark }
  const w = world((m) => well(m >= 50 ? 9 : 7), kept)
  const { alerts } = await chain(w, kept, 11 * 60)
  expect(alerts).toHaveLength(1)
  expect(alerts[0].at).toBe(60)
  expect(alerts[0].reasons[0]).toContain('mark 7 -> 9')
  expect(kept.mark).toEqual(known(9))
})

test('two reports an ask apart are two alerts; a report during a stopped clock is not held back by the clock\'s hour', async () => {
  const kept = { mark: known(7) as KeptMark }
  const two = world((m) => well(m >= 20 ? (m >= 40 ? 9 : 8) : 7), kept)
  expect((await chain(two, kept, 3 * 60)).alerts.map((a) => a.at)).toEqual([30, 45])
  const kept2 = { mark: known(7) as KeptMark }
  const both = world((m) => stopped(m >= 20 ? 8 : 7), kept2)
  const r = await chain(both, kept2, 100)
  expect(r.alerts.map((a) => a.at)).toEqual([0, 30, 90])   // the clock; the report (and the clock's hour starts again); the clock
  expect(r.alerts[1].reasons).toHaveLength(2)
})

test('a mark that cannot be read alerts once an hour, keeps nothing, and is read again at every ask', async () => {
  const kept = { mark: { state: 'unreadable', why: 'HTTP 502' } as KeptMark }
  const w = world((m) => well(m >= 20 ? 12 : 11), kept)
  const first = await watch({ handed: false, hand: noHand, ...w.deps })
  expect(first.ended).toBe('alert')
  expect(first.verdict.kinds).toEqual(['mark'])
  expect(first.verdict.keep).toBeNull()
  // the successor: still unreadable at its first ask (held, inside the hour), readable at the second; the report is then told
  const hand = parseHand(JSON.stringify({ next_ask_at: first.nextAskAt, alerted: first.alerted }))
  let reads = 0
  const readKeptFn = async () => (++reads <= 1 ? kept.mark : known(11))
  const next = await watch({ handed: true, hand, ...w.deps, readKeptFn })
  expect(next.ended).toBe('alert')
  expect(next.verdict.kinds).toEqual(['report'])
  expect(w.asks).toEqual([0, 15, 30])
  expect(next.verdict.keep).toBe(12)
})

test('with no kept mark the first ask takes the mark as its start, and the same run alerts the next report', async () => {
  const kept = { mark: { state: 'none' } as KeptMark }
  const w = world((m) => well(m >= 40 ? 6 : 5), kept)
  const r = await watch({ handed: false, hand: noHand, ...w.deps })
  expect(r.ended).toBe('alert')
  expect(w.asks).toEqual([0, 15, 30, 45])
  expect(r.verdict.reasons[0]).toContain('mark 5 -> 6')
  expect(r.verdict.keep).toBe(6)
})

test('a broken successor cannot loop: an alert at once in a handed run ends the chain', async () => {
  // a handed run with nothing readable in its hand asks at once; the clock is stopped; it alerts within seconds
  const kept = { mark: known(7) as KeptMark }
  const w = world(() => stopped(7), kept)
  const r = await watch({ handed: true, hand: parseHand('garbage'), ...w.deps })
  expect(r.ended).toBe('alert')
  expect(w.clock.t).toBe(0)
  expect(handover({ handed: true, livedMs: w.clock.t }).dispatch).toBe(false)
  expect(r.alerted).toEqual({ clock: 0 })
})
