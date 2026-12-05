import type { BarTone, BerthState } from '../../components/ui'
import { instantMs } from '../../lib/format'
import type { FleetView, WorkerRow } from '../../lib/rpc'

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

/** Send stands on her card only while her served row says she lies in port with NO standing job, with ships to sail (a job that waits
 *  is named on her task line instead: a second Send would only replace it). */
export function canSend(fleet: FleetView, worker: WorkerRow | null): boolean {
  return worker !== null && worker.worker_state === 'port' && worker.action === null && fleet.port !== null && fleet.ships.length > 0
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
