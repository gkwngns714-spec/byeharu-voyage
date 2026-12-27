import { create } from 'zustand'
import {
  cmdBringHome,
  cmdClearFleetJob,
  cmdFleetJobsSeen,
  cmdSetFleetJob,
  cmdStartFleetJob,
  worldAwayDone,
  worldAwayReport,
  type AwayDone,
  type BringHome,
  type FleetJobsReport,
  type FleetJobKind,
  type FleetJobParams,
  type Refusal,
  type RpcResult,
} from '../lib/rpc'
import { SESSION_MS } from '../store/resourceCache'
import { sayJobSet, sayJobStopped } from './jobSaid'
import { useServedRead, type ServedRead } from './useServedRead'
import { useWorld } from './worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// STANDING FLEET JOBS (0481, docs/design/hq-command-2026-11-23.md v2) — world.away_report(): each of her fleets' standing jobs and what it
// did since she last read it. ONE READ, asked when HQ opens, when one of her fleets acts (a new version is a new question) and when she
// changes a job here; never on the beat. Dark it answers {on: false} after one knob read, kept a minute.
// The three doors (set, clear, seen) go through this file, so a press re-asks the read and its refusal stands where it was pressed.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** How long a dark answer is kept: the switch is the owner's, thrown rarely. */
const DARK_MS = 60_000
/** How long a lit answer is kept when nothing of hers moved: a run of the job is a fleet's new version, which asks again anyway. */
const LIT_MS = 120_000

interface JobEdits {
  /** Moves on every committed press, so the read is asked again. */
  edits: number
  /** The press on the wire, by fleet (or 'seen'). */
  pending: string | null
  /** The server's refusal, by fleet (or 'seen'). */
  refused: Record<string, Refusal>
  done: (key: string, refusal: Refusal | null) => void
  start: (key: string) => void
}

export const useJobEdits = create<JobEdits>()((set) => ({
  edits: 0,
  pending: null,
  refused: {},
  start: (key) => set({ pending: key }),
  done: (key, refusal) =>
    set((s) => {
      const refused = { ...s.refused }
      if (refusal) refused[key] = refusal
      else delete refused[key]
      return { pending: null, refused, edits: refusal ? s.edits : s.edits + 1 }
    }),
}))

async function press<T>(key: string, r: () => Promise<RpcResult<T>>): Promise<boolean> {
  return (await pressFor(key, r)) !== null
}

/** The one press: its refusal stands at `key`, a done press re-asks the report and the world. The server's answer, or null. */
async function pressFor<T>(key: string, r: () => Promise<RpcResult<T>>): Promise<T | null> {
  const s = useJobEdits.getState()
  if (s.pending !== null) return null
  s.start(key)
  const done = await r()
  useJobEdits.getState().done(key, done.ok ? null : done.refusal)
  if (!done.ok) return null
  await useWorld.getState().refresh()
  return done.value
}

/** 0568 (owner row 408): BRING A CITY'S STORAGE HOME, at one press: the nearest free fleet is sent (a standing job of kind `fetch`, one
 *  trip, started at once). Its refusal stands at `key`; set, it is said in one line as every job is (jobSaid.ts). The server's answer
 *  (which fleet), or null. */
export async function bringHome(portId: string, key: string): Promise<BringHome | null> {
  const sent = await pressFor(key, () => cmdBringHome(portId))
  if (sent) sayJobSet(sent.fleet, 'fetch', sent.params)
  return sent
}

/** Give her fleet a standing job, and start its first run at once (0544). `key`: where its refusal stands (default her fleet's row; a card's Repeat names its own).
 *  Set, it is SAID IN ONE LINE (jobSaid.ts; owner row 406, Leg 5): `said` is what the caller knows of it (she had a job: changed; the run's served coin an hour). */
export async function setFleetJob(
  fleetId: string,
  kind: FleetJobKind,
  params: FleetJobParams = {},
  key: string = fleetId,
  said: { changed?: boolean; perHour?: number | null } = {},
): Promise<boolean> {
  const ok = await setJob(fleetId, kind, params, key)
  if (ok) sayJobSet(fleetId, kind, params, said)
  return ok
}

function setJob(fleetId: string, kind: FleetJobKind, params: FleetJobParams, key: string): Promise<boolean> {
  return press(key, async () => {
    const set = await cmdSetFleetJob(fleetId, kind, params)
    // 0544: HER JOB STARTS WHEN SHE PRESSES, not at the server's next sweep (every 2 minutes, 60 s on average, drawn "Loading" meanwhile).
    // The server's own tick still starts it if this door is refused or finds nothing due; its refusal is not hers to see.
    if (set.ok) await cmdStartFleetJob(fleetId)
    return set
  })
}

/** Take her fleet's standing job away; said in one line (jobSaid.ts). */
export async function clearFleetJob(fleetId: string, key: string = fleetId): Promise<boolean> {
  const ok = await press(key, () => cmdClearFleetJob(fleetId))
  if (ok) sayJobStopped(fleetId)
  return ok
}

/** She has read the away report. */
export function seenAwayReport(): Promise<boolean> {
  return press('seen', () => cmdFleetJobsSeen())
}

/** The away report, lit for her company; else null (dark, signed out, a merchant, unread). */
export function litAway(v: FleetJobsReport | null): Extract<FleetJobsReport, { company: true }> | null {
  return v && v.on && v.company ? v : null
}

/** WHAT HER FLEETS DID IN ONE WINDOW (0609, world.away_done): the While away card's Done lines and its records, over the very window
 *  its Money line is for (since this device last saw the game, until it came back). Asked once a window: a closed window never
 *  changes. Null until it answers, with no window, or from a server before 0609 (nothing is then drawn). */
export function useAwayDone(sinceMs: number | null, untilMs: number | null): AwayDone | null {
  const company = useWorld((s) => s.player?.id ?? null)
  const subject = company !== null && sinceMs !== null && untilMs !== null ? `${company}:${sinceMs}:${untilMs}` : null
  const { view } = useServedRead<AwayDone>(subject, () => worldAwayDone(new Date(sinceMs ?? 0).toISOString(), new Date(untilMs ?? 0).toISOString()), {
    name: 'away_done',
    trigger: 0,
    freshMs: SESSION_MS,
  })
  return subject === null ? null : (view ?? null)
}

export function useAwayReport(): ServedRead<FleetJobsReport> {
  const company = useWorld((s) => s.player?.id ?? null)
  const fleets = useWorld((s) => s.fleets)
  const edits = useJobEdits((s) => s.edits)
  const question = company === null ? null : `${company}:${edits}:${fleets.map((f) => `${f.id}.${f.version}`).join(',')}`
  return useServedRead<FleetJobsReport>(company, () => worldAwayReport(), {
    question,
    trigger: 0,
    name: 'away_report',
    freshMs: (v: FleetJobsReport) => (v.on && v.company ? LIT_MS : DARK_MS),
  })
}
