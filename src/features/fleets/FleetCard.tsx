import { RouteStopped } from '../../live/RouteStopped'
import { Flag } from '../../components/ui'
import { FleetRow, type FleetMeter } from '../../components/fleet'
import { fleetHoldTotal, fleetHoldUsed, fleetLine, fleetStoresSpace, worstHullFraction } from '../../domain/fleet'
import { formatInt, formatOfTotal, formatPct, formatVoyageDays } from '../../lib/format'
import { useLocale, useT } from '../../lib/i18n'
import type { FleetView, WorkerRow } from '../../lib/rpc'
import { nationNameOf, portNameOf, useWorld } from '../../live/worldStore'
import { berthOf, canSend, hullTone, repeatEnded } from './fleetBerth'
import { repeatIdleOfWorker, repeatIdleWords } from '../../domain/fleet'
import { openSend } from '../../live/openSend'
import { StormAhead } from '../../live/StormAhead'
import { WreckAhead } from '../../live/WreckAhead'
import { shown } from '../../app/launchList'

// ONE FLEET, ONE ROW (UX plan 2026-12-15, slice B8; the row itself is components/fleet/FleetRow.tsx).
//
// This file only READS: it turns a fleet and her served worker row into what the row prints (the one line, three meters) and hands the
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
  const t = useT()
  const portByCode = useWorld((s) => s.portByCode)
  const nationByCode = useWorld((s) => s.nationByCode)
  const name = (code: string) => portNameOf(portByCode, code)
  const berth = berthOf(worker)
  // her Repeat made its runs and stopped: said once, on her line, beside what else is counting
  const ended = repeatEnded(worker)
  const endedWords = ended === null ? [] : [ended.runs === null ? t('fleets.repeatEnded') : t('fleets.repeatEndedN', { n: formatInt(ended.runs), count: ended.runs })]
  // 0609: her Repeat is not working (it waits, or it stopped on a refusal): one sentence says why, in the server's own words. A
  // Repeat that made its runs is said by the line above, once.
  const locale = useLocale()
  const idle = ended === null ? repeatIdleOfWorker(worker) : null
  const used = fleetHoldUsed(fleet)
  const total = fleetHoldTotal(fleet)
  const hull = worstHullFraction(fleet)
  const stores = fleetStoresSpace(fleet)
  const hold: FleetMeter = { figure: formatOfTotal(used, total), pct: total > 0 ? (used / total) * 100 : 0, tone: fleet.free_hold <= 0 ? 'warning' : 'accent' }
  const hullMeter: FleetMeter = { figure: formatPct(hull), pct: hull * 100, tone: hullTone(hull) }
  const supplies: FleetMeter = { figure: formatVoyageDays(fleet.endurance_days), pct: stores && stores.capT > 0 ? (stores.aboardT / stores.capT) * 100 : undefined, tone: 'success' }
  const port = fleet.port ? portByCode[fleet.port] : undefined
  const send = canSend(fleet, worker)
  const line = fleetLine(fleet, name, nowMs)
  // the city she left is the worker read's (world.workers), so it stands beside the line, not in it
  const from = berth === 'sea' && worker?.progress?.from_port ? name(worker.progress.from_port) : null
  return (
    <FleetRow
      size="card"
      fleetId={fleet.id}
      name={fleet.name}
      ships={fleet.ships}
      state={berth}
      hour={hour}
      wide={wide}
      open={open}
      onOpen={onOpen}
      line={
        <>
          {line.where.kind === 'docked' && port?.nation && <Flag code={port.nation} name={nationNameOf(nationByCode, port.nation)} />} {line.text}
        </>
      }
      battle={line.battle} notes={[...line.notes, ...endedWords]}
      from={from}
      passage={berth === 'sea' ? { fraction: line.fraction } : null}
      onSend={send ? () => openSend({ fleetId: fleet.id }) : null}
      onNext={berth === 'sea' && fleet.ships.length > 0 ? () => openSend({ fleetId: fleet.id }) : null}
      under={
        berth === 'sea' ? (
          <>
            {shown('seaOrders') && <StormAhead fleetId={fleet.id} />}
            {/* 0613: a wreck she can dive (never beside a storm: the server sights none on a trip that met one) */}
            {shown('wreckDive') && <WreckAhead fleetId={fleet.id} />}
          </>
        ) : (
          <>
            <RouteStopped fleetId={fleet.id} />
            {/* a line of its own, whole on a phone (beside Send a note is one line and was cut short) */}
            {idle !== null && (
              <p className="break-words text-t-caption text-warning" role="status" data-testid="repeat-idle" data-kind={idle.kind}>
                {repeatIdleWords(t, locale, idle, nowMs)}
              </p>
            )}
          </>
        )
      }
      hold={hold}
      hull={hullMeter}
      supplies={supplies}
    />
  )
}
