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
  const days = !sails ? null : (trip?.days ?? (v?.kind === 'ok' ? sailEstimate(v.result.estimate).days : v?.kind === 'chain' ? v.plan.days : null))
  const nm = !sails ? null : v?.kind === 'ok' ? sailEstimate(v.result.estimate).nm : v?.kind === 'chain' ? v.plan.legs.reduce((sum, l) => sum + l.nm, 0) : null
  const supplies = !sails ? null : (trip?.supplies ?? (plan?.kind === 'open' ? plan.cost : null))
  const cost = trip?.total ?? supplies
  return { pressable, verdict: v, plan, sails, trip, days, nm, supplies, cost, checking: pressable && v === undefined && f.voyage == null }
}
