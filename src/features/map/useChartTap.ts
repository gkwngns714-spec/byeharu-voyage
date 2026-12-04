import { useEffect, type Dispatch, type RefObject, type SetStateAction } from 'react'
import { unproject, type LatLon, type Point } from '../../lib/geo'
import type { SeaNav } from '../../lib/sea'
import { snapSeaPoint } from '../../domain/passage'
import {
  dotPorts,
  fightAt,
  fightRimWins,
  fightRings,
  fightTapWins,
  GLYPH,
  hitTest,
  minTierForSpan,
  onPlacedName,
  placedNames,
  shipMarks,
  toggleSelection,
  visiblePorts,
  type MapSelection,
} from '../../chart'
import type { ChartTap, MapModel } from './useMapModel'

// THE ONLY THING A TAP ON THE CHART DOES: a selection. Nearest glyph within reach wins (the reach is src/chart/glyphs.ts's); the
// same thing again clears it; open water SELECTS that water, snapped to the nearest sailable cell (0039), on the SECOND press only
// (owner row 172: "Show coordinate when pressed twice"). A single press on the water clears what was open, or opens the sea it
// lies in while the Seas layer is on. A merchant is read, never commanded: her tap selects her and leaves the command draft alone.

export function useChartTap({
  tapRef,
  chart,
  seaNav,
  routeTap,
  zoneTap,
  selectFleet,
  setSelection,
}: {
  tapRef: RefObject<ChartTap | null>
  chart: Pick<MapModel, 'model' | 'ports' | 'fights' | 'inFight'>
  seaNav: SeaNav
  routeTap: RefObject<((code: string) => void) | null>
  zoneTap: RefObject<((at: Point) => string | null) | null>
  selectFleet: (id: string) => void
  setSelection: Dispatch<SetStateAction<MapSelection>>
}) {
  const { model, ports, fights, inFight } = chart
  useEffect(() => {
    tapRef.current = (at, unitsPerPx, view, presses) => {
      // The FULL marks answer at the full reach; the DOTS at half a touch, behind a mark as near (chartModel.ts `portMarks`).
      const minTier = minTierForSpan(view.width)
      const tappable = visiblePorts(ports, model.portRoles, view, minTier)
      const dots = dotPorts(ports, model.portRoles, view, minTier)
      // THE SHIPS THE SHEET DREW — the same thinning the picture applied, so a tap lands only on a hull that is on the paper.
      const drawn = shipMarks(model.fleets, model.traffic, view, unitsPerPx, inFight)
      const hit = hitTest(model, tappable, at, GLYPH.hitRadius * unitsPerPx, dots, GLYPH.dotHitRadius * unitsPerPx, drawn.traffic, placedNames())
      // ROUTE MODE: only a harbour answers, and it is the next stop.
      if (routeTap.current) {
        const city = hitTest({ ...model, fleets: [] }, tappable, at, GLYPH.hitRadius * unitsPerPx, dots, GLYPH.dotHitRadius * unitsPerPx, [], placedNames())
        if (city?.kind === 'port') routeTap.current(city.code)
        return
      }
      // A BATTLE'S RING (0364): the whole circle is its press target, except a city's NAME under it (the name is what the thumb
      // was on); a wide ring leaves a harbour, a merchant or a fleet not in the battle its own press (`fightTapWins`), and its
      // RIM is the fight's off the mark's own centre (`fightRimWins`).
      const onName = placedNames().some((n) => onPlacedName(n, at))
      const ring = onName ? null : fightAt(fightRings(fights, unitsPerPx), at, unitsPerPx)
      const under: LatLon | null =
        hit?.kind === 'port'
          ? ([...tappable, ...dots].find((p) => p.code === hit.code) ?? null)
          : hit?.kind === 'fleet'
            ? (model.fleets.find((f) => f.fleet.id === hit.id)?.at ?? null)
            : hit?.kind === 'merchant'
              ? (drawn.traffic.find((f) => f.fleet.id === hit.id)?.at ?? null)
              : null
      const tapWins =
        ring !== null &&
        fightTapWins(ring, hit === null ? null : hit.kind === 'port' ? { kind: 'port' } : hit.kind === 'fleet' || hit.kind === 'merchant' ? { kind: hit.kind, id: hit.id } : null)
      if (ring && (tapWins || fightRimWins(ring, at, under, unitsPerPx))) {
        // the ring opens the fight's CARD; the battle screen opens only from Watch on it (owner 2026-11-15)
        setSelection((current) => toggleSelection(current, { kind: 'fight', id: ring.id }))
        return
      }
      if (hit?.kind === 'fleet') selectFleet(hit.id)
      if (hit) {
        setSelection((current) => toggleSelection(current, hit))
        return
      }
      if (presses < 2) {
        const zone = zoneTap.current?.(at) ?? null
        setSelection((current) => (zone ? toggleSelection(current, { kind: 'zone', code: zone }) : null))
        return
      }
      const sea = snapSeaPoint(seaNav, unproject(at))
      setSelection(sea ? { kind: 'sea', at: sea } : null)
    }
  }, [tapRef, model, ports, fights, inFight, seaNav, routeTap, zoneTap, selectFleet, setSelection])
}
