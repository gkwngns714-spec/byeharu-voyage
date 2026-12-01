import { useCallback, useMemo, useState } from 'react'
import { legsFrame, SmallChart, type PathStop } from '../../../chart'
import { Skeleton } from '../../../components/ui'
import type { LatLon } from '../../../lib/geo'
import { useT } from '../../../lib/i18n'
import type { FleetView, HqMove } from '../../../lib/rpc'
import { useCompanyFog } from '../../../live/useChartFog'
import { useHqPorts } from '../../../live/useHqPorts'
import { useWorld } from '../../../live/worldStore'
import { harbourMarks, tradeOf } from './harbourMarks'

// BEST MOVES' SMALL MAP (owner, 2026-12-01: *"Best move ... should have a small map showing the best roots [routes]"*).
// ONE map, `SmallChart` (the chart the Map and Trade tabs draw with), as a PICTURE (`still`: no zoom, no tap, nothing that could trap the
// page's scroll). It draws the course of each trade card shown and numbers each harbour a card sells at. Nothing is worked out here:
//   - a card's course is the server's own (`act.args.lines`: each SAIL line carries its stored course, 0482); a card with none marks its
//     harbour and draws no line (never a straight line between two harbours: SmallChart's own law);
//   - a harbour is where `world.snapshot()` puts it; the frame is the chart's one opening rule over the courses (`legsFrame`).
// THE NUMBERS MARK HARBOURS, NOT CARDS: two cards that sell at one harbour share its number (two discs on one point hide each other),
// and a card wears its harbour's number (`harbourMarks`, the one authority both the map and the cards read).

const NO_FLEETS: readonly FleetView[] = []

/** A card's course: each SAIL line's stored path as served; none where the server serves none. */
function courseOf(m: HqMove): LatLon[][] {
  if (m.act.rpc !== 'cmd.issue_lines') return []
  return (m.act.args.lines ?? []).flatMap((l) => (l.path && l.path.length > 1 ? [l.path.map(([lat, lon]) => ({ lat, lon }))] : []))
}

/** The glass's box: one height before the read answers and after (a skeleton while it is asked, a quiet empty box with no trade card). */
const BOX = 'h-44 w-full'

/** The trade cards, held while the same cards are served again: a read that answers with the same moves redraws nothing. The key is
 *  what the map draws of a card (its sale harbour and its course's points), not its id alone: the same id with another course is another picture. */
function useHeldTrades(moves: readonly HqMove[]): HqMove[] {
  const trades = tradeOf(moves)
  const key = trades.map((m) => `${m.id}>${m.needs.to}:${courseOf(m).map((leg) => `${leg.length}@${leg[leg.length - 1].lat},${leg[leg.length - 1].lon}`).join('+')}`).join(' ')
  const [held, setHeld] = useState({ key, trades })
  if (held.key !== key) setHeld({ key, trades })
  return held.key === key ? held.trades : trades
}

export function MovesMap({ moves, asking = false, className = BOX }: { moves: readonly HqMove[]; asking?: boolean; className?: string }) {
  const t = useT()
  const ports = useWorld((s) => s.snapshot?.ports)
  const portByCode = useWorld((s) => s.portByCode)
  const hqPorts = useHqPorts()
  const fog = useCompanyFog()
  const drawn = useHeldTrades(moves)
  const marks = useMemo(() => harbourMarks(drawn), [drawn])
  const legs = useMemo(() => drawn.flatMap(courseOf), [drawn])
  // the harbours drawn: where each card starts, buys and sells, and the stops on the way
  const only = useMemo(() => {
    const codes = new Set<string>()
    for (const m of drawn) {
      if (m.act.rpc === 'cmd.issue_lines') for (const c of [m.act.args.plan.buy_at, ...m.act.args.plan.stops]) if (c) codes.add(c)
      if (m.at) codes.add(m.at)
      if (m.needs.to) codes.add(m.needs.to)
    }
    return [...codes]
  }, [drawn])
  const considering = useMemo(() => [...marks.keys()], [marks])
  const stops = useMemo<PathStop[]>(() => {
    const out: PathStop[] = []
    for (const [code, n] of marks) {
      const p = portByCode[code]
      if (p) out.push({ at: { lat: p.lat, lon: p.lon }, n, days: null })
    }
    return out
  }, [marks, portByCode])
  const frame = useCallback(
    (aspect: number) => {
      const pts: LatLon[] = legs.flat()
      for (const code of only) {
        const p = portByCode[code]
        if (p) pts.push({ lat: p.lat, lon: p.lon })
      }
      return legsFrame(pts, aspect)
    },
    [legs, only, portByCode],
  )

  if (asking) return <Skeleton className={`${className} rounded-md`} />
  if (drawn.length === 0 || !ports) return <div className={`${className} rounded-md border border-dashed border-edge`} data-testid="hq-moves-map-empty" aria-hidden />
  return (
    <div className="h-full min-w-0" data-testid="hq-moves-map" data-cities={only.join(' ')} data-legs={legs.length} data-harbours={marks.size}>
      <SmallChart
        ports={ports}
        hqs={hqPorts}
        fleets={NO_FLEETS}
        considering={considering}
        highlight={null}
        only={only}
        legs={legs}
        stops={stops}
        still
        frame={frame}
        fog={fog}
        ariaLabel={t('corp.movesMap')}
        className={className}
      />
    </div>
  )
}
