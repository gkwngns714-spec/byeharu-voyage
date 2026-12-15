import { useState } from 'react'
import { Bar } from '../../../components/ui'
import { shown } from '../../../app/launchList'
import { fleetCrew, fleetHoldTotal, fleetHoldUsed, fleetStoresSpace } from '../../../domain/fleet'
import { formatOfTotal, formatVoyageDays } from '../../../lib/format'
import { useT } from '../../../lib/i18n'
import type { FleetView } from '../../../lib/rpc'
import { useWorld } from '../../../live/worldStore'
import { InsuredVoyages } from '../plans/InsuredVoyages'
import { TradeMap, type OrderPick } from '../plans/TradeMap'
import { Queue } from '../Queue'
import { RouteFold } from '../RouteFold'
import { ShipInfo } from './ShipInfo'
import { MeterMark } from './TradeFleet'

// WHAT TRADE'S "MORE" FOLD HOLDS: her orders, her standing route, the insured voyages, the ship and its bars. HIDDEN AT LAUNCH (UX plan
// 2026-12-15, slice B5: "the whole More fold" goes; the ship's facts are Fleets'). TradeStrips.tsx asks the launch list (`moreShown`)
// before it draws the fold, so nothing here is mounted or read.

/** The orders' map takes no harbour press (it draws a pressed order). */
const NO_CITY = () => {}

export function TradeMore({ fleet, wide }: { fleet: FleetView; wide: boolean }) {
  // her standing route: only once the routes are open (a door that says "Not open yet" is a dead end, the review's flows finding)
  const routesOpen = useWorld((s) => s.routes?.enabled === true)
  return (
    <>
      <OrdersBody fleet={fleet} />
      {shown('jobs') && routesOpen && <RouteFold fleet={fleet} />}
      {wide && <Meters fleet={fleet} />}
    </>
  )
}

/** HER HOLD, SUPPLIES AND CREW: three thick bars on the desk, word over figure (b-port.md: brass for load, green for condition). */
function Meters({ fleet }: { fleet: FleetView }) {
  const t = useT()
  const used = fleetHoldUsed(fleet)
  const total = fleetHoldTotal(fleet)
  const crew = fleetCrew(fleet)
  // the supplies' bar is her stores space, what is in it of how much (0345); a fleet with no stores space has the figure alone
  const space = fleetStoresSpace(fleet)
  const meter = (key: string, mark: 'hold' | 'cask' | 'crew', label: string, figure: string, pct: number | null, tone: 'accent' | 'success' | 'danger') => (
    <div className="flex flex-col gap-1.5" data-testid={`trade-meter-${key}`}>
      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-t-label text-ink-muted">
          <MeterMark name={mark} />
          {label}
        </span>
        <b className="text-t-body tabular-nums text-ink">{figure}</b>
      </span>
      {pct !== null && <Bar pct={pct} tone={tone} size="tall" label={label} />}
    </div>
  )
  return (
    <div className="flex flex-col gap-3" data-testid="command-line">
      {meter('hold', 'hold', t('desk.holdRoom'), formatOfTotal(used, total), total > 0 ? (used / total) * 100 : 0, 'accent')}
      {meter('supplies', 'cask', t('desk.supplies'), formatVoyageDays(fleet.endurance_days), space && space.capT > 0 ? (space.aboardT / space.capT) * 100 : null, 'success')}
      {meter('crew', 'crew', t('desk.crewWord'), formatOfTotal(crew.aboard, crew.max), crew.max > 0 ? (crew.aboard / crew.max) * 100 : 0, crew.short > 0 ? 'danger' : 'success')}
    </div>
  )
}

/** HER ORDERS, folded open: the queue (an order pressed: its route on a small map, and its estimate, under it — row 217), the insured
 *  voyages, the ship. */
function OrdersBody({ fleet }: { fleet: FleetView }) {
  const cancel = useWorld((s) => s.cancel)
  const clearQueue = useWorld((s) => s.clear)
  const [pick, setPick] = useState<OrderPick | null>(null)
  return (
    <>
      <Queue
        fleet={fleet}
        onCancel={(position) => cancel(fleet.id, position)}
        onClear={() => clearQueue(fleet.id)}
        picked={pick?.kind === 'order' ? pick.id : pick?.kind === 'voyage' ? 'voyage' : null}
        onPick={setPick}
      />
      {pick && <TradeMap fleet={fleet} plan={null} pick={pick} onClose={() => setPick(null)} scrollOnPick={false} city={null} onCity={NO_CITY} />}
      {shown('insurance') && <InsuredVoyages />}
      <ShipInfo fleet={fleet} />
    </>
  )
}
