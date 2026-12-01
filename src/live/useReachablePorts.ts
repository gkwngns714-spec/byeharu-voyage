import { useMemo } from 'react'
import { reachableOf } from '../domain/passage'
import { worldRouteLegs, type FleetView, type SnapshotPort } from '../lib/rpc'
import { useServedRead } from './useServedRead'
import { useWorld } from './worldStore'

/**
 * THE CITIES A FLEET CAN SAIL TO RIGHT NOW (the owner, 2026-12-01: "in map, i want to see the cities that i can go, marked in a
 * different color so that i may choose to visit there"), for the chart: a set of port codes, or null when nothing is known.
 *
 * ONE AUTHORITY, NOT A SECOND REACH RULE. Nothing here measures a reach, a sea or a store. One `world.route_legs` (0346) is asked
 * with a leg from where she lies to every harbour, and the SERVER's answer is read: a leg is open (`shut` null, the leg judge
 * `voyage.leg_refusal`: her navigation, the seas, her stores), or it is shut by its length or its stores and the server names
 * harbours between (`via`, `voyage.reach_passage`, the one pathfinder). That is exactly what Send does (`live/passagePlan.ts`: the
 * one leg, else the chain through `via`), so a marked city is one the Send row will accept. A city shut by a sea, by a draught, or
 * with no harbours between is not marked.
 *
 * DECIDED BY DEFAULT: a fleet at sea or at anchor is asked nothing (no harbour to leave from): no city is marked for her.
 * Asked once per fleet, port and her levels, and kept a minute; the world's beat does not re-ask it.
 */

const KEEP_MS = 60_000
const NEVER_ON_BEAT = 0

export function useReachablePorts(fleet: FleetView | null, ports: readonly SnapshotPort[]): ReadonlySet<string> | null {
  const levels = useWorld((s) => s.player?.levels)
  const from = fleet && fleet.status === 'DOCKED' ? fleet.port : null
  const subject = fleet && from ? `${fleet.id}:${from}` : null
  const question = `${subject}|${fleet?.speed_kn}|${fleet?.endurance_days}|${levels ? `${levels.trading.level}.${levels.exploration.level}` : ''}`
  const harbours = useMemo(() => ports.filter((p) => p.kind === 'HARBOUR' && p.code !== from).map((p) => p.code), [ports, from])
  const read = useServedRead(
    subject && harbours.length > 0 ? subject : null,
    () => worldRouteLegs(fleet!.id, harbours.map((to) => ({ from, to, course: null }))),
    { name: 'worldRouteLegs.cities', question, trigger: NEVER_ON_BEAT, freshMs: () => KEEP_MS },
  )
  return useMemo(() => (read.view ? new Set(reachableOf(read.view.legs)) : null), [read.view])
}
