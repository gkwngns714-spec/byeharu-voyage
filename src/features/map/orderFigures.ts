import type { FleetView } from '../../lib/rpc'
import { sailEstimate } from '../../domain/order'
import { canGo } from './sendRules'
import type { SendFlow } from './useSendFleet'

// THE ORDER'S FIGURES, read off the send flow (./OrderDetail.tsx prints them): every one the server's.

/** What the order says of her passage, read off the flow: the figures, or nothing while it is being checked. */
export function orderFigures(f: FleetView, flow: SendFlow) {
  const pressable = canGo(flow.standingOf(f))
  const v = flow.verdicts[f.id]
  const plan = pressable ? flow.planOf(f) : null
  const sails = pressable && (v?.kind === 'ok' || v?.kind === 'chain')
  const trip = sails && plan?.kind === 'open' ? plan.trip : null
  // ONE AUTHORITY PER FIGURE (2026-12-04): on an open passage the time and the cost are the PLANNER'S (`plan.trip`, wages and dock fee in);
  // until it has answered they are unknown (a dash), never the dry run's earlier estimate, which read 6m / 127 for a moment and then 7m / 139.
  const days = !sails ? null : plan?.kind === 'open' ? (trip?.days ?? null) : v?.kind === 'ok' ? sailEstimate(v.result.estimate).days : v?.kind === 'chain' ? v.plan.days : null
  const nm = !sails ? null : v?.kind === 'ok' ? sailEstimate(v.result.estimate).nm : v?.kind === 'chain' ? v.plan.legs.reduce((sum, l) => sum + l.nm, 0) : null
  const supplies = trip?.supplies ?? null
  const cost = trip?.total ?? null
  return { pressable, verdict: v, plan, sails, trip, days, nm, supplies, cost, checking: pressable && v === undefined && f.voyage == null }
}
