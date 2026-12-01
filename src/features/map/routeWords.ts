import type { useT } from '../../lib/i18n'
import type { RouteLeg } from '../../lib/rpc'

// A shut leg's word, shared by the Map's route bar (RouteBar.tsx) and the route sheet (app/RouteSheet.tsx).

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
