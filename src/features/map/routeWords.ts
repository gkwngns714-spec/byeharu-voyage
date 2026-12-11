import type { useT } from '../../lib/i18n'
import type { RouteLeg } from '../../lib/rpc'
import type { RouteHold } from './useRouteBuilder'

// A shut leg's word and Confirm's word, shared by the Map's route bar (RouteBar.tsx), the route sheet (app/RouteSheet.tsx) and the My
// route card's plan (features/city/route/WeekPlan.tsx).

/** A shut leg's reason in one or two words, from the server's code. */
export function shutWord(t: ReturnType<typeof useT>, leg: RouteLeg): string {
  switch (leg.shut?.code) {
    case 'E_LEG_TOO_FAR':
      return t('map.routeTooFar')
    case 'E_ENDURANCE':
      return t('map.routeSupplies')
    case 'E_NO_COURSE':
      return t('map.routeNoWater')
    default:
      return t('map.routeShut')
  }
}

/** What Confirm reads: its own word when the next stop may be kept, else why not. */
export function confirmWord(t: ReturnType<typeof useT>, hold: RouteHold): string {
  switch (hold.kind) {
    case 'open':
    case 'none':
      return t('map.routeConfirm')
    case 'checking':
      return t('map.routeChecking')
    case 'same':
      return t('map.routeSame')
    case 'max':
      return t('map.routeMax', { n: hold.n })
    case 'noWater':
      return t('map.routeNoWater')
    case 'via':
      return t('map.routeVia', { n: hold.stops.length })
    case 'shut':
      return shutWord(t, hold.leg)
  }
}
