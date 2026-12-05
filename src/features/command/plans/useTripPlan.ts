import { useEffect } from 'react'
import type { PlanDraft } from '../../../domain/plan'
import type { FleetView } from '../../../lib/rpc'
import { useDeskPlan } from './planDraft'
import { useTripBoard } from './useTripBoard'

// THE ONE PLAN-SYNC (2026-12-03, the port renewal; docs/design/ui-review-2026-12-03.md "Spaghetti": the effect was copied between
// app/HqSheet.tsx and buysell/Trade.tsx). A bill that is a trip WANTS a plan (good, buy city, sell city); the desk's one plan store
// (planDraft.ts) is opened on it when it holds another, and the trip's board is read for the plan only once the store holds it. The
// units, the insurance and the second good the bill writes later stay the store's: only the three keys are compared.

/** The same trip: the same good bought and sold at the same places. */
export function samePlan(p: PlanDraft | null, w: PlanDraft): boolean {
  return p !== null && p.good === w.good && p.buyAt === w.buyAt && p.sellAt === w.sellAt
}

export function useTripPlan(fleet: FleetView, want: PlanDraft | null) {
  const plan = useDeskPlan((s) => s.plan)
  const openPlan = useDeskPlan((s) => s.open)
  const held = want && samePlan(plan, want) ? plan : null
  useEffect(() => {
    if (want && !samePlan(plan, want)) openPlan(want)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `want` is rebuilt every render; its three keys are the dependency
  }, [want?.good, want?.buyAt, want?.sellAt, plan, openPlan])
  const trip = useTripBoard(fleet, held)
  return { plan: held, trip }
}
