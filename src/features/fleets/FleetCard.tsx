import { Flag } from '../../components/ui'
import { FleetRow, type FleetMeter } from '../../components/fleet'
import { fleetHoldTotal, fleetHoldUsed, fleetStoresSpace, inBattle, voyageFraction, whereabouts, whereLine, worstHullFraction } from '../../domain/fleet'
import { formatOfTotal, formatPct, formatVoyageDays } from '../../lib/format'
import type { FleetView, WorkerRow } from '../../lib/rpc'
import { nationNameOf, portNameOf, useWorld } from '../../live/worldStore'
import { berthOf, canSend, hullTone } from './fleetBerth'
import { fleetDue } from './fleetLine'
import { openSend } from '../../live/openSend'

// ONE FLEET, ONE ROW (UX plan 2026-12-15, slice B8; the row itself is components/fleet/FleetRow.tsx).
//
// This file only READS: it turns a fleet and her served worker row into what the row prints (where, when, three meters) and hands the
// Send press to `openSend`. Her state is the served one (fleetBerth.ts: `public.fleet_state_of`); nothing is derived a second way.
// Her ships, her top cargo and her income an hour are not on the row (PLAN section 7: Fleets); her ships are in her tray (FleetFold.tsx).

export function FleetCard({
  fleet,
  worker,
  hour,
  wide,
  nowMs,
  open,
  onOpen,
}: {
  fleet: FleetView
  /** Her served row of world.workers; null until it answers. */
  worker: WorkerRow | null
  hour: number
  wide: boolean
  nowMs: number
  /** Her tray is open. */
  open: boolean
  onOpen: () => void
}) {
  const portByCode = useWorld((s) => s.portByCode)
  const nationByCode = useWorld((s) => s.nationByCode)
  const name = (code: string) => portNameOf(portByCode, code)
  const berth = berthOf(worker)
  const used = fleetHoldUsed(fleet)
  const total = fleetHoldTotal(fleet)
  const hull = worstHullFraction(fleet)
  const stores = fleetStoresSpace(fleet)
  const hold: FleetMeter = { figure: formatOfTotal(used, total), pct: total > 0 ? (used / total) * 100 : 0, tone: fleet.free_hold <= 0 ? 'warning' : 'accent' }
  const hullMeter: FleetMeter = { figure: formatPct(hull), pct: hull * 100, tone: hullTone(hull) }
  const supplies: FleetMeter = { figure: formatVoyageDays(fleet.endurance_days), pct: stores && stores.capT > 0 ? (stores.aboardT / stores.capT) * 100 : undefined, tone: 'success' }
  const port = fleet.port ? portByCode[fleet.port] : undefined
  const to = fleet.voyage?.to ?? null
  const send = canSend(fleet, worker)
  return (
    <FleetRow
      fleetId={fleet.id}
      name={fleet.name}
      ships={fleet.ships}
      state={berth}
      hour={hour}
      wide={wide}
      open={open}
      onOpen={onOpen}
      where={
        <>
          {port?.nation && <Flag code={port.nation} name={nationNameOf(nationByCode, port.nation)} />}
          <span className="min-w-0 break-words">{fleet.port ? name(fleet.port) : whereLine(whereabouts(fleet), name)}</span>
        </>
      }
      sea={berth === 'sea' ? { from: worker?.progress?.from_port ? name(worker.progress.from_port) : null, to: to ? name(to) : whereLine(whereabouts(fleet), name), fraction: voyageFraction(fleet) } : null}
      due={fleetDue(fleet, nowMs)}
      battle={inBattle(fleet)}
      onSend={send ? () => openSend({ fleetId: fleet.id }) : null}
      hold={hold}
      hull={hullMeter}
      supplies={supplies}
    />
  )
}
