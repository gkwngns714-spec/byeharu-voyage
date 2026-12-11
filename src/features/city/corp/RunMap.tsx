import { useMemo } from 'react'
import { SmallChart, type PathStop } from '../../../chart'
import { useT } from '../../../lib/i18n'
import type { FleetView } from '../../../lib/rpc'
import { useCompanyFog } from '../../../live/useChartFog'
import { useMapSquares } from '../../../live/useMapSquares'
import { useSailLegs } from '../../../live/useSailLegs'
import { useHqPorts } from '../../../live/useHqPorts'
import { useWorld } from '../../../live/worldStore'

// THE RUN SHE PICKED, ON A MAP IN THE ASSIGN SHEET (owner, 2026-12-01: *"when assigning things ... i want to choose, then show on map
// the route. not go to a different tab"*). A press on a run draws it here, at once: from where she lies (or is bound for) to the
// run's buying harbour, then to its selling one, by the one course author (`useSailLegs`, as the Trade map and her own sheet's map
// draw a trip). Nothing is worked out here and no straight line is drawn: a harbour with no water to it stands without a course.
// The frame holds both ends: where she starts and every harbour of the run (`considering`). Nothing picked: only her harbour. The box keeps ONE height whatever is picked, so choosing never moves the list or the press.

const NO_CODES: readonly string[] = []
const BOX = 'h-40 w-full sm:h-52'

export function RunMap({ fleet, buy, sell }: { fleet: FleetView; buy: string | null; sell: string | null }) {
  const t = useT()
  const ports = useWorld((s) => s.snapshot?.ports)
  const portByCode = useWorld((s) => s.portByCode)
  const hqPorts = useHqPorts()
  const fog = useCompanyFog()
  const { squares } = useMapSquares()
  const fleets = useMemo(() => [fleet], [fleet])
  const from = fleet.port ?? fleet.voyage?.to ?? null
  // her trip: to the buy (unless she lies there), then the sale
  const key = !sell ? '' : buy && buy !== from ? `${buy} ${sell}` : sell
  const codes = useMemo(() => (key ? key.split(' ') : NO_CODES), [key])
  const legs = useSailLegs(fleet, codes)
  const courses = useMemo(() => legs.map((l) => l.path).filter((p) => p.length > 1).map((p) => p.map(([lat, lon]) => ({ lat, lon }))), [legs])
  const onlyKey = [from, ...codes].filter((c, i, all): c is string => !!c && all.indexOf(c) === i).join(' ')
  const only = useMemo(() => (onlyKey ? onlyKey.split(' ') : NO_CODES), [onlyKey])
  const stops = useMemo<PathStop[]>(() => {
    const out: PathStop[] = []
    codes.forEach((code, i) => {
      const p = portByCode[code]
      if (p) out.push({ at: { lat: p.lat, lon: p.lon }, n: i + 1, days: null })
    })
    return out
  }, [codes, portByCode])
  if (!ports) return <div className={`${BOX} rounded-md border border-dashed border-edge`} aria-hidden />
  return (
    <div className="mb-3 min-w-0" data-testid="corp-assign-map" data-legs={courses.length} data-cities={onlyKey} data-picked={sell ?? undefined}>
      <SmallChart
        ports={ports}
        hqs={hqPorts}
        fleets={fleets}
        considering={only}
        highlight={sell}
        only={only.length > 0 ? only : undefined}
        legs={courses}
        stops={stops}
        fog={fog}
        squares={squares}
        ariaLabel={t('corp.fleetMap')}
        className={BOX}
      />
    </div>
  )
}
