import { useMemo } from 'react'
import { SmallChart } from '../../../chart'
import { useT } from '../../../lib/i18n'
import type { FleetView } from '../../../lib/rpc'
import { useCompanyFog } from '../../../live/useChartFog'
import { useMapSquares } from '../../../live/useMapSquares'
import { useSailLegs } from '../../../live/useSailLegs'
import { useHqPorts } from '../../../live/useHqPorts'
import { useWorld } from '../../../live/worldStore'
import type { WorkerAction } from './workerRows'

// A FLEET'S SMALL MAP, in her sheet (owner, 2026-12-01: Best moves "should have a small map ... Same for fleet"). The same composition
// the Trade tab's map draws for a voyage pressed (features/command/plans/TradeMap.tsx): `SmallChart`, her fleet, her served course
// (`voyage.course`), and only the harbours that concern her. It pans and zooms as that one does. Lying docked between two runs of a
// fixed job, her next trip's legs are the chart's one course author's (`useSailLegs`, as the Trade map draws a queued trip): from where
// she lies through her job's harbours. No straight line is ever drawn; with no voyage and no fixed job only her harbour stands.

const NO_CODES: readonly string[] = []

export function FleetMap({ fleet, action }: { fleet: FleetView; action: WorkerAction }) {
  const t = useT()
  const ports = useWorld((s) => s.snapshot?.ports)
  const hqPorts = useHqPorts()
  const fog = useCompanyFog()
  const { squares } = useMapSquares()
  const fleets = useMemo(() => [fleet], [fleet])
  const course = fleet.voyage?.course
  // docked on a fixed job: the harbours of her next trip, from where she lies (at her buying harbour: the sale's; else the buy, then the sale)
  const buy = action.kind === 'fixed' ? action.buy : null
  const sell = action.kind === 'fixed' ? action.sell : null
  const nextKey = course || !buy || !sell ? '' : fleet.port === buy ? sell : fleet.port === sell ? buy : `${buy} ${sell}`
  const next = useSailLegs(course ? null : fleet, useMemo(() => (nextKey ? nextKey.split(' ') : NO_CODES), [nextKey]))
  const legs = useMemo(
    () => (course && course.length > 1 ? [course] : next.map((l) => l.path)).filter((p) => p.length > 1).map((p) => p.map(([lat, lon]) => ({ lat, lon }))),
    [course, next],
  )
  const onlyKey = [fleet.port, fleet.voyage?.to, action.kind === 'fixed' ? action.buy : null, action.kind === 'fixed' ? action.sell : null]
    .filter((c, i, all): c is string => !!c && all.indexOf(c) === i)
    .join(' ')
  const only = useMemo(() => (onlyKey ? onlyKey.split(' ') : NO_CODES), [onlyKey])
  const to = fleet.voyage?.to ?? null
  const considering = useMemo(() => (to ? [to] : NO_CODES), [to])
  if (!ports) return <div className="mb-3 h-44 w-full rounded-md border border-dashed border-edge" aria-hidden />
  return (
    <div className="mb-3" data-testid="corp-fleet-map" data-legs={legs.length} data-course={course ? 'voyage' : nextKey ? 'next' : 'none'} data-cities={onlyKey}>
      <SmallChart
        ports={ports}
        hqs={hqPorts}
        fleets={fleets}
        considering={considering}
        highlight={null}
        only={only.length > 0 ? only : undefined}
        legs={legs}
        fog={fog}
        squares={squares}
        ariaLabel={t('corp.fleetMap')}
        className="h-44 w-full"
      />
    </div>
  )
}
