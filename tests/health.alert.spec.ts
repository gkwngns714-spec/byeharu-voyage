// PURE UNIT SPEC. The alert's decision (scripts/ci/health-alert.mjs; .github/workflows/health-alert.yml; migration 0589) on sample
// answers: when the run fails (GitHub emails the owner), and which reports mark is kept for the next run. The owner's launch decision 5.
// No browser, no database, no network: the ask is given a stand-in fetch.

import { test, expect } from '@playwright/test'
import { HEALTH_KEYS, ask, decide, newestKept, readAnswer, readKept, type Artifact, type Asked, type KeptMark } from '../scripts/ci/health-alert.mjs'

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
  expect(decide({ ask: well(7), prev: known(7) })).toEqual({ fail: false, reasons: [], warnings: [], keep: 7 })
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
  expect(decide({ ask: well(9), prev: known(first.keep!) })).toEqual({ fail: false, reasons: [], warnings: [], keep: 9 })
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
  expect(lower).toEqual({ fail: false, reasons: [], warnings: [], keep: 7 })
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
