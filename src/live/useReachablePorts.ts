import { useMemo } from 'react'
import { openCities, sailLegs, passageAsk } from '../domain/passage'
import { ok, worldRouteLegs, type FleetView, type SnapshotPort } from '../lib/rpc'
import { useFleetNav } from './useFleetNav'
import { useServedRead } from './useServedRead'
import { useWorld } from './worldStore'

/**
 * THE CITIES A FLEET CAN SAIL TO IN ONE LEG, RIGHT NOW (the owner, 2026-12-01: "the only city that i can go within the boundaries of
 * navigation should show in color"), for the chart: a set of port codes, or null when nothing is known.
 *
 * "CAN GO" IS THE DIRECT LEG, NOT A CHAIN (the owner rejected the harbour-by-harbour reading: a ringed city answered "that leg is N nm
 * and your navigation carries you 1700 nm"). A city is ringed ONLY when the server's leg judge (`world.route_legs` -> `voyage.leg_refusal`:
 * her navigation, the seas, her stores) calls the leg from her harbour open.
 *
 * THE RING AND SEND ARE JUDGED ON THE SAME MEASURE. Send asks the judge about the course the one course author proposes
 * (`sailLegs`, as `live/passagePlan.ts` does). So the ring asks the same judge about the same course:
 *   1. one `world.route_legs` with no course, to every harbour: only to NARROW the cities worth drawing a course to (a leg the
 *      sailed-miles table shuts is far beyond her reach); it rings nothing;
 *   2. for those, the course Send would propose, asked of the same read: open there, and the city is ringed.
 * Nothing here measures a reach, a sea or a store.
 *
 * DECIDED BY DEFAULT: a fleet at sea or at anchor is asked nothing: no city is ringed for her. Asked once per fleet, port and her
 * levels, kept a minute; the world's beat does not re-ask it.
 */

const KEEP_MS = 60_000
const NEVER_ON_BEAT = 0

export function useReachablePorts(fleet: FleetView | null, ports: readonly SnapshotPort[]): ReadonlySet<string> | null {
  const levels = useWorld((s) => s.player?.levels)
  const portByCode = useWorld((s) => s.portByCode)
  const seaNav = useWorld((s) => s.seaNav)
  const navOf = useFleetNav() // 0514: the water this fleet may sail, the water Send plots on
  const from = fleet && fleet.status === 'DOCKED' ? fleet.port : null
  const subject = fleet && from && seaNav ? `${fleet.id}:${from}` : null
  const question = `${subject}|${fleet?.speed_kn}|${fleet?.endurance_days}|${levels ? `${levels.trading.level}.${levels.exploration.level}` : ''}`
  const harbours = useMemo(() => ports.filter((p) => p.kind === 'HARBOUR' && p.code !== from).map((p) => p.code), [ports, from])
  const read = useServedRead(
    subject && harbours.length > 0 ? subject : null,
    async () => {
      const nav = navOf(fleet!.id) ?? seaNav!
      const near = await worldRouteLegs(fleet!.id, harbours.map((to) => ({ from, to, course: null })))
      if (!near.ok) return near
      if (!near.value) return ok<string[] | null>(null)
      const legs = openCities(near.value.legs).flatMap((to) => sailLegs(fleet!, nav, portByCode, [to]))
      if (legs.length === 0) return ok<string[] | null>([])
      const judged = await worldRouteLegs(fleet!.id, passageAsk(legs))
      return judged.ok ? ok<string[] | null>(judged.value ? openCities(judged.value.legs) : null) : judged
    },
    { name: 'worldRouteLegs.cities', question, trigger: NEVER_ON_BEAT, freshMs: () => KEEP_MS },
  )
  return useMemo(() => (read.view ? new Set(read.view) : null), [read.view])
}
