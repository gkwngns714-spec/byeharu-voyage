import type { BarTone, BerthState } from '../../components/ui'
import { instantMs } from '../../lib/format'
import type { FleetView, WorkerRow } from '../../lib/rpc'
import { RUNS_DONE } from '../../domain/fleet'

// WHICH OF THE PORT'S THREE PICTURES HER CARD DRAWS (renewal 2026-12-03, b-port.md: "anchor Idle, crate Loading, sail At sea").
// NOTHING IS DERIVED HERE (CLAUDE.md: ship states go through `public.fleet_state_of`). Her one state is the served `worker_state` of
// her row in world.workers (0496: port, sea, battle, laid_up, wrecked), and whether she works is that row's served `state`:
//   sea      her served state is `sea`
//   loading  she lies in port and her served worker state is `working` (her job is buying or selling there)
//   idle     anything else, and while the read has not answered (no Send is offered until it has)

export function berthOf(worker: WorkerRow | null): BerthState {
  if (worker === null) return 'idle'
  if (worker.worker_state === 'sea') return 'sea'
  return worker.worker_state === 'port' && worker.state === 'working' ? 'loading' : 'idle'
}

/** Send stands on her card while her served row says she lies in port, with ships to sail, AND IS NOT WORKING: she has no standing
 *  job, or her job is STOPPED (the served `state`: it runs no more until she sets one again), or it WAITS (it cannot start a run now:
 *  prices low, nothing to buy, the purse; the server asks it again ten minutes on). Only a job that is working keeps the card without
 *  Send (her orders are queued: a Send from HQ's row still replaces them).
 *  IT WAS `action === null` ALONE (the play-test of 2026-12-27): a Repeat that had made its runs (0596, E_RUNS_DONE) still names its
 *  action, so her fleet lay in port for 55 minutes with no Send on Fleets, across a reload. AND THEN stopped ALONE (the play-test of
 *  2026-12-28): a Repeat that waited (the purse empty after a run; a plain plan sent over it) kept two fleets of two idle for five
 *  minutes each with no Send and no word why. Her row now says why (repeatIdle.ts), with Send beside it. */
export function canSend(fleet: FleetView, worker: WorkerRow | null): boolean {
  return worker !== null && worker.worker_state === 'port' && (worker.action === null || worker.state === 'stopped' || worker.state === 'waiting') && fleet.port !== null && fleet.ships.length > 0
}

/** HER REPEAT HAS ENDED: how many runs it made, where her served stop says so (its sentence is the server's "5 runs done": the figure
 *  is read off it, never counted here); null: it has not, or she is at sea. `runs` null: ended, the figure not served. */
export function repeatEnded(worker: WorkerRow | null): { runs: number | null } | null {
  if (worker === null || worker.worker_state !== 'port' || worker.state !== 'stopped' || worker.stop?.code !== RUNS_DONE) return null
  const n = /^(\d+)\b/.exec(worker.stop.sentence ?? '')
  return { runs: n ? Number(n[1]) : null }
}

/** EVERY FLEET IS BUSY BY HERSELF: each one with ships is at sea or working in port (her served state, `berthOf`), and there is at
 *  least one. Nothing on Fleets is hers to press then, so the tab says what she can do meanwhile (FleetsScreen). False until the
 *  workers read has answered for every fleet. */
export function allBusy(fleets: readonly FleetView[], workerOf: (id: string) => WorkerRow | null): boolean {
  const sailing = fleets.filter((f) => f.ships.length > 0)
  return sailing.length > 0 && sailing.every((f) => berthOf(workerOf(f.id)) !== 'idle')
}

/** The served stamps of her worker's bar, as a fraction now (null: no bar served). */
export function workFraction(worker: WorkerRow | null, nowMs: number): number | null {
  const from = instantMs(worker?.progress?.from ?? null)
  const to = instantMs(worker?.progress?.to ?? null)
  if (from === null || to === null || to <= from) return null
  return Math.max(0, Math.min(1, (nowMs - from) / (to - from)))
}

/** THE ONE TONE OF A HULL'S CONDITION on the Fleets tab: green sound, warning worn, danger near wrecked. */
export function hullTone(fraction: number): BarTone {
  return fraction < 0.4 ? 'danger' : fraction < 0.75 ? 'warning' : 'success'
}
