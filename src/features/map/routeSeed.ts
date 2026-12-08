// A TRIP HANDED TO THE MAP'S ROUTE BUILDER FROM OUTSIDE THE MAP (S3 of docs/SECOND_SHIP.md, 2026-11-13).
//
// The build yard's sheet knows which harbours sell what a hull still lacks (world.yard_sources); the Map's route
// builder is the one place a trip of several stops is drawn, judged leg by leg by the server and queued
// (useRouteBuilder.ts). "Plan trip" hands the first to the second: a fleet and a list of harbour codes wait here, and
// the map screen (the one holder of the route mode) takes them when it is up, as it takes a go-to (chart/goTo.ts).
// Nothing is sent: the stops arrive as a draft she can undo, and Final is still her press.

import { create } from 'zustand'
import type { LatLon } from '../../lib/geo'

interface RouteSeedState {
  /** The trip not yet taken by the map. */
  readonly request: { readonly fleetId: string; readonly stops: readonly string[] } | null
  plan: (fleetId: string, stops: readonly string[]) => void
  take: () => { readonly fleetId: string; readonly stops: readonly string[] } | null
}

export const useRouteSeed = create<RouteSeedState>((set, get) => ({
  request: null,
  plan: (fleetId, stops) => set({ request: stops.length > 0 ? { fleetId, stops: [...stops] } : null }),
  take: () => {
    const r = get().request
    if (r) set({ request: null })
    return r
  },
}))

// THE ROUTE, SHOWN WHERE SHE CHOSE IT (owner, 2026-12-01: *"when assigning things, or doing something, i want to choose, then show on
// map the route. not go to a different tab. i want going to different tab to be minimum"*). A press that plans a trip ("Plan trip",
// a request's Deliver, the first voyage's Deliver) asks HERE: the shell's route sheet (src/app/RouteSheet.tsx) opens over the screen
// she is on, draws the trip on a small map with the server's judgement of each leg, and sails it with the Map's own Final
// (useRouteBuilder). Only its "Map" press goes on to the Map tab, handing the same stops to the route builder there (`plan` above).

// THE ONE SEND (owner row 406, Leg 4, docs/design/ux-convenience-2026-12-07/PLAN.md "Send sheet"): the same sheet is what a city's
// name ("Sail here"), a fleet's row (Fleets: Send) and the Map's city panel (Send fleet) open. `send` is that asking: her fleet when
// the press names one, the city (or the point of open water) when it names one; what is not named is chosen on the sheet. A trip of
// SEVERAL stops (Plan trip, a Deliver by way of another harbour) is `trip`, the route builder's form of the same sheet; `show` with
// one stop is a Send to that city.

interface RouteSheetState {
  /** A trip of several stops on show; null: none. */
  readonly trip: { readonly fleetId: string; readonly stops: readonly string[] } | null
  /** The Send on show: the fleet and the place the press named (null: chosen on the sheet). `n` tells one asking from the next. */
  readonly send: { readonly fleetId: string | null; readonly port: string | null; readonly at: LatLon | null; readonly n: number } | null
  show: (fleetId: string, stops: readonly string[]) => void
  /** Open the Send: `port` a harbour's code, `at` a point of open water, `fleetId` her fleet; each may be left out. */
  open: (ask: { fleetId?: string | null; port?: string | null; at?: LatLon | null }) => void
  close: () => void
}

export const useRouteSheet = create<RouteSheetState>((set, get) => ({
  trip: null,
  send: null,
  show: (fleetId, stops) => {
    if (stops.length === 1) get().open({ fleetId, port: stops[0] })
    else set({ send: null, trip: stops.length > 0 ? { fleetId, stops: [...stops] } : null })
  },
  open: ({ fleetId = null, port = null, at = null }) => set((s) => ({ trip: null, send: { fleetId, port, at, n: (s.send?.n ?? 0) + 1 } })),
  close: () => set({ trip: null, send: null }),
}))
