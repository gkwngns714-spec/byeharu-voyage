import { useCallback, useMemo } from 'react'
import { legsFrame, SmallChart } from '../../chart'
import { Clip, Row } from '../../components/ui'
import { hasBuilding } from '../../domain/port'
import { properName, useT } from '../../lib/i18n'
import type { FleetView, SnapshotNation } from '../../lib/rpc'
import { PortFlag } from '../../live/PortFlag'
import { useMapSquares } from '../../live/useMapSquares'
import { useWorld } from '../../live/worldStore'

// THE COUNTRY, CHOSEN ON THE MAP (owner row 412 slice 2, remaster row 413 R1; docs/design/open-world-start-2026-12-08/PLAN.md §3).
// The founding page's first step: the chart, each foundable country's CAPITAL on it (only those harbours, framed together), the one
// chosen lit as her HQ. A tap on a capital chooses its country; the country list under the chart chooses the same value (the list
// stays for a small glass and for a reader who would rather read a name). Under the chart, the chosen capital's card: the capital (her
// HQ), its sea, and whether it repairs ships (its Repair face: `hasBuilding(port, 'shipyard')`, the one answer), all three read off `world.snapshot()`: nothing here is invented or kept a second time.
//
// THE FRAME is the chart's own opening rule over the capitals (`considering`), not a clamp of its own: the locked open area (R0, "map
// in squares") is the chart's, and this chart takes it from there when it lands. No second open-area list is kept here.

const NO_FLEETS: readonly FleetView[] = []

/** The foundable countries with a capital the world serves, for the chart (pure: the caller keeps its own list order). */
function capitalsOf(nations: readonly SnapshotNation[]): readonly { nation: string; capital: string }[] {
  return nations.filter((n) => n.capital !== null).map((n) => ({ nation: n.code, capital: n.capital as string }))
}

export function FoundingMap({ nations, value, onChange }: { nations: readonly SnapshotNation[]; value: string; onChange: (code: string) => void }) {
  const t = useT()
  const ports = useWorld((s) => s.snapshot?.ports)
  const { squares } = useMapSquares()
  const portByCode = useWorld((s) => s.portByCode)
  const capitals = useMemo(() => capitalsOf(nations), [nations])
  const codes = useMemo(() => capitals.map((c) => c.capital), [capitals])
  const chosen = capitals.find((c) => c.nation === value)?.capital ?? null
  // the chosen capital wears her HQ's flag on the chart (slot 1: her first HQ city)
  const hqs = useMemo(() => (chosen ? new Map([[chosen, 1]]) : null), [chosen])
  // each capital wears its country's flag beside its name (the Map tab's capital marks: `MapPort.capital`)
  const flags = useMemo(() => new Map(capitals.map((c) => [c.capital, c.nation])), [capitals])
  // THE OPENING: every capital on the glass (the chart's own frame rule for a set of places, `legsFrame`); the reader may pan and zoom
  const points = useMemo(() => codes.flatMap((c) => (portByCode[c] ? [{ lat: portByCode[c].lat, lon: portByCode[c].lon }] : [])), [codes, portByCode])
  // The chart's buttons stand down its east edge (ViewControls): the frame keeps a fifth of its width east of the easternmost capital
  // clear for them, so no capital opens under a button (Istanbul did, at 390).
  const opening = useCallback(
    (aspect: number) => {
      if (points.length === 0) return legsFrame(points, aspect)
      const east = points.reduce((a, p) => (p.lon > a.lon ? p : a))
      const span = Math.max(...points.map((p) => p.lon)) - Math.min(...points.map((p) => p.lon))
      return legsFrame([...points, { lat: east.lat, lon: east.lon + span / 5 }], aspect)
    },
    [points],
  )
  const pick = (code: string) => {
    const c = capitals.find((x) => x.capital === code)
    if (c) onChange(c.nation)
  }
  const port = chosen ? (portByCode[chosen] ?? null) : null
  return (
    <div data-testid="found-map" data-chosen={chosen ?? ''}>
      {ports ? (
        <SmallChart
          ports={ports}
          hqs={hqs}
          capitals={flags}
          fleets={NO_FLEETS}
          considering={codes}
          highlight={chosen}
          only={codes}
          wholeWorld
          opening={opening}
          squares={squares}
          onPort={pick}
          ariaLabel={t('found.mapLabel')}
          className="aspect-[3/2] w-full overflow-hidden rounded-tile lg:aspect-[16/9]"
        />
      ) : (
        <div className="aspect-[3/2] w-full rounded-tile border border-dashed border-edge lg:aspect-[16/9]" aria-hidden />
      )}
      {/* THE CHOSEN CAPITAL: three rows of one line each, the same shape for every country, so a choice moves nothing under it */}
      <div className="mt-2" data-testid="found-capital" data-port={chosen ?? ''}>
        <Row
          label={t('found.hq')}
          value={
            <span className="flex min-w-0 items-center justify-end gap-2">
              {chosen && <PortFlag code={chosen} size="body" />}
              <Clip className="font-semibold">{port?.name ?? '—'}</Clip>
            </span>
          }
          data-testid="found-capital-hq"
        />
        <Row label={t('found.sea')} value={<Clip>{port ? properName('sea', port.sea, port.sea) : '—'}</Clip>} data-testid="found-capital-sea" />
        <Row
          label={t('found.yard')}
          value={port ? t(hasBuilding(port, 'shipyard') ? 'found.yardYes' : 'found.yardNo') : '—'}
          hairline={false}
          data-testid="found-capital-yard"
        />
      </div>
    </div>
  )
}
