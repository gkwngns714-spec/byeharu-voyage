import { create } from 'zustand'
import { formatDucats } from '../lib/format'
import { t } from '../lib/i18n'
import type { FleetJobKind, FleetJobParams } from '../lib/rpc'
import { goodWordOf, portNameOf, useWorld } from './worldStore'

// A JOB STARTED, CHANGED OR STOPPED IS SAID IN ONE LINE (owner row 406, Leg 5: "a started / changed / stopped job confirms in one
// line"; the plan: "a line that names the fleet, the run and its coin per hour"). THE ONE PLACE it is said from is the door every
// job goes through (live/useAwayReport.ts `setFleetJob`, `clearFleetJob`), so Assign, a fleet's Send, the arrival card's Repeat and a
// row's Stop all say it the same way, on any tab. app/JobLine.tsx draws the line over the glass; it goes by itself.

interface JobSaidState {
  /** The line, and a count that moves with every new line (so the same words said twice are two lines). */
  line: { text: string; n: number } | null
  say: (text: string) => void
  clear: () => void
}

export const useJobSaid = create<JobSaidState>()((set) => ({
  line: null,
  say: (text) => set((s) => ({ line: { text, n: (s.line?.n ?? 0) + 1 } })),
  clear: () => set({ line: null }),
}))

/** The run in a few words, from the job as the door takes it: a fixed run's good and its two harbours, else the job's own name. */
function runWords(kind: FleetJobKind, params: FleetJobParams): string | null {
  const p = params as Record<string, unknown>
  const { portByCode } = useWorld.getState()
  if (kind === 'fixed' && typeof p.good === 'string' && typeof p.buy === 'string' && typeof p.sell === 'string')
    return t('feed.repeatTrip', { good: goodWordOf(p.good), buy: portNameOf(portByCode, p.buy), sell: portNameOf(portByCode, p.sell) })
  if (kind === 'best') return t(p.within !== undefined ? 'corp.near' : 'corp.bestRun')
  if (kind === 'land') return t('corp.haul')
  if (kind === 'fetch') return typeof p.from === 'string' ? `${t('hq.jobFetch')} · ${portNameOf(portByCode, p.from)}` : t('hq.jobFetch')
  return null
}

const nameOf = (fleetId: string) => useWorld.getState().fleets.find((f) => f.id === fleetId)?.name ?? null

/** Her job was set: started, or changed when she had one. `perHour`: the run's served coin an hour, when the caller has it. */
export function sayJobSet(fleetId: string, kind: FleetJobKind, params: FleetJobParams, said: { changed?: boolean; perHour?: number | null } = {}): void {
  const name = nameOf(fleetId)
  if (name === null) return
  const what = [runWords(kind, params), typeof said.perHour === 'number' ? t('needs.perHour', { coin: formatDucats(Math.round(said.perHour)) }) : null].filter(Boolean).join(' · ')
  const line = t(said.changed ? 'needs.jobChanged' : 'needs.jobStarted', { name })
  useJobSaid.getState().say(what ? t('needs.jobWhat', { line, what }) : line)
}

/** Her job was taken away. */
export function sayJobStopped(fleetId: string): void {
  const name = nameOf(fleetId)
  if (name !== null) useJobSaid.getState().say(t('needs.jobStopped', { name }))
}
