import type { LatLon } from '../lib/geo'
import { useRouteSheet } from '../features/map/routeSeed'

/** OPEN THE ONE SEND (owner row 406, Leg 4; src/app/RouteSheet.tsx) from any screen: her fleet, a harbour's code, a point of open
 *  water; each may be left out and is then chosen on the sheet. A screen asks here, never another screen's store. */
export function openSend(ask: { fleetId?: string | null; port?: string | null; at?: LatLon | null }): void {
  useRouteSheet.getState().open(ask)
}
