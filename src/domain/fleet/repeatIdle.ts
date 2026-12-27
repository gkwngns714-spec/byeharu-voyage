import { formatRealShort, instantMs } from '../../lib/format'
import { translateMaybe, type Locale, type TKey } from '../../lib/i18n'
import type { FleetJobRow, WorkerRow } from '../../lib/rpc'

// A REPEAT THAT IS NOT WORKING SAYS WHY (the play-test of 2026-12-28: two fleets of two lay idle for five minutes each under the word
// "Repeat", with no Send and no reason). A standing job that cannot start a run WAITS (prices low, nothing to buy, the purse: the
// server asks it again ten minutes on, 0498 / 0515) or is STOPPED (a refusal, its runs made). The server has always served the reason
// (world.workers `wait` and `stop`; world.away_report `last` and `paused`): this reads it, and one sentence says it on her row, on
// Fleets and on HQ. NOTHING IS DERIVED: the state, the reason and the instant it is asked again are the served ones.

/** The code a Repeat stops on once it has made the runs one press gives it (0596, world_config job_runs_max). */
export const RUNS_DONE = 'E_RUNS_DONE'

export interface RepeatIdle {
  /** stopped: it runs no more until she sets one again. waits: the server asks it again at `retryAt`. soon: due, the next sweep starts it. */
  kind: 'stopped' | 'waits' | 'soon'
  code: string | null
  /** The server's own words for it ("prices low", "nothing to buy now", "5 runs done"). */
  sentence: string | null
  retryAt: number | null
}

/** Her standing job as her served worker row says it (world.workers): null when she has none, it is working, or she is not in port. */
export function repeatIdleOfWorker(worker: WorkerRow | null): RepeatIdle | null {
  if (worker === null || worker.worker_state !== 'port' || worker.action === null) return null
  if (worker.state === 'stopped') return { kind: 'stopped', code: worker.stop?.code ?? null, sentence: worker.stop?.sentence ?? null, retryAt: null }
  if (worker.state !== 'waiting') return null
  if (worker.wait) return { kind: 'waits', code: worker.wait.code, sentence: worker.wait.sentence, retryAt: instantMs(worker.wait.retry_at) }
  return { kind: 'soon', code: null, sentence: null, retryAt: null }
}

/** The same of her job's row in the away report (world.away_report: HQ's one read of her jobs), on the caller's clock. */
export function repeatIdleOfJob(job: FleetJobRow | null, nowMs: number): RepeatIdle | null {
  if (job === null || job.fleet_state !== 'port') return null
  if (job.state === 'stopped') return { kind: 'stopped', code: job.paused, sentence: job.last?.sentence ?? null, retryAt: null }
  if (job.state !== 'waiting') return null
  const retryAt = instantMs(job.next_at)
  if (job.last?.wait && retryAt !== null && retryAt > nowMs)
    return { kind: 'waits', code: job.last.wait, sentence: job.last.sentence ?? (job.last.wait === 'nothing' ? 'nothing pays now' : 'waiting'), retryAt }
  return { kind: 'soon', code: null, sentence: null, retryAt: null }
}

/** ONE SENTENCE FOR IT: "Repeat waits · prices low · asks again in 8m", "Repeat stopped · Leg too far.", "Repeat · next run soon".
 *  A stop says its code's plain sentence (dict/codes.ts) where it has one, else the server's own words. */
export function repeatIdleWords(t: (key: TKey, vars?: Record<string, string | number>) => string, locale: Locale, idle: RepeatIdle, nowMs: number): string {
  if (idle.kind === 'soon') return t('fleets.repeatSoon')
  if (idle.kind === 'stopped') {
    const why = (idle.code && idle.code !== RUNS_DONE ? (translateMaybe(locale, 'codes', idle.code) ?? translateMaybe('en', 'codes', idle.code)) : null) ?? idle.sentence
    return why ? t('fleets.repeatStopped', { why }) : t('fleets.repeatStoppedBare')
  }
  const why = idle.sentence ?? ''
  return idle.retryAt !== null && idle.retryAt > nowMs ? t('fleets.repeatWaitsAgain', { why, time: formatRealShort(idle.retryAt - nowMs) }) : t('fleets.repeatWaits', { why })
}
