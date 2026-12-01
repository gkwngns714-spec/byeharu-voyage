import { useMemo } from 'react'
import { SmallChart } from '../../../chart'
import { useT } from '../../../lib/i18n'
import type { FleetView } from '../../../lib/rpc'
import { useCompanyFog } from '../../../live/useChartFog'
import { useHqPorts } from '../../../live/useHqPorts'
import { useWorld } from '../../../live/worldStore'
import type { WorkerAction } from './workerRows'

// A FLEET'S SMALL MAP, in her sheet (owner, 2026-12-01: Best moves "should have a small map ... Same for fleet"). The same composition
// the Trade tab's map draws for a voyage pressed (features/command/plans/TradeMap.tsx): `SmallChart`, her fleet, her served course
// (`voyage.course`), and only the harbours that concern her. It pans and zooms as that one does. Nothing is invented: with no voyage
// under way no line is drawn, only her harbour and, for a fixed run, the two harbours of her job.

const NO_CODES: readonly string[] = []

export function FleetMap({ fleet, action }: { fleet: FleetView; action: WorkerAction }) {
  const t = useT()
  const ports = useWorld((s) => s.snapshot?.ports)
  const hqPorts = useHqPorts()
  const fog = useCompanyFog()
  const fleets = useMemo(() => [fleet], [fleet])
  const course = fleet.voyage?.course
  const legs = useMemo(() => (course && course.length > 1 ? [course.map(([lat, lon]) => ({ lat, lon }))] : []), [course])
  const onlyKey = [fleet.port, fleet.voyage?.to, action.kind === 'fixed' ? action.buy : null, action.kind === 'fixed' ? action.sell : null]
    .filter((c, i, all): c is string => !!c && all.indexOf(c) === i)
    .join(' ')
  const only = useMemo(() => (onlyKey ? onlyKey.split(' ') : NO_CODES), [onlyKey])
  const to = fleet.voyage?.to ?? null
  const considering = useMemo(() => (to ? [to] : NO_CODES), [to])
  if (!ports) return <div className="mb-3 h-44 w-full rounded-md border border-dashed border-edge" aria-hidden />
  return (
    <div className="mb-3" data-testid="corp-fleet-map" data-legs={legs.length} data-cities={onlyKey}>
      <SmallChart
        ports={ports}
        hqs={hqPorts}
        fleets={fleets}
        considering={considering}
        highlight={null}
        only={only.length > 0 ? only : undefined}
        legs={legs}
        fog={fog}
        ariaLabel={t('corp.fleetMap')}
        className="h-44 w-full"
      />
    </div>
  )
}
