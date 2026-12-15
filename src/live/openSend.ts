import { useGoTo } from '../chart'
import type { LatLon } from '../lib/geo'
import { useRouteSheet } from '../features/map/routeSeed'

/** OPEN THE ONE SEND (src/app/RouteSheet.tsx: the tray on the Map) from any screen. Everything may be left out and is then chosen on
 *  the Map: `fleetId` her fleet, `port` one city's code or `stops` several in order, `at` a point of open sea (the last stop).
 *  `keep`: nothing is sold at the stops named (a delivery); without it every stop sells all. The Map tab is brought up when it is not
 *  the one on the glass. A screen asks here, never another screen's store. */
export function openSend(ask: {
  fleetId?: string | null
  port?: string | null
  stops?: readonly string[]
  at?: LatLon | null
  keep?: boolean
}): void {
  const { fleetId = null, port = null, stops = port === null ? [] : [port], at = null, keep = false } = ask
  useRouteSheet.getState().open({ fleetId, stops: [...stops], at, keep })
  const { charts, openMap } = useGoTo.getState()
  if (charts === 0 && openMap) openMap()
}
