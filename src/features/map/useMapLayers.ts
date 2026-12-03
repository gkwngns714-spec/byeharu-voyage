import { useEffect, useMemo, useRef } from 'react'
import { unproject, type Point } from '../../lib/geo'
import { useMapLayer, zoneShapes, type MapSelection, type ZonesOnChart } from '../../chart'
import { seaName, seaWallAsks } from '../../components/ui'
import { useCommandDraft } from '../../domain/order'
import { zoneAt } from '../../domain/seas'
import { usePortFlags } from '../../live/usePortFlags'
import { useShutSeas } from '../../live/useFleetNav'
import { litRace, useNationRace } from '../../live/useNationRace'
import { useSeaRows, useSeaZoneCells } from '../../live/useSeas'
import { useLocale } from '../../lib/i18n'

// THE MAP'S LAYERS (src/chart/regionsFilter.ts): off, Regions, Seas or Race, one at a time, and what each one hands the chart.
//   · Seas (owner, 2026-11-15: "have option to see seas"): each zone's border and name, from the server's raster; a press on the
//     water opens the sea it lies in. The sea limits are off (owner, 2026-11-23), so a name carries no ask unless a sea is shut.
//   · Regions (row 93): the tints, handed to the picture.
//   · Race (0484): every contested city someone leads this week carries its LEADER's flag (the rest keep their holder's).
// Every harbour's name carries the flag of the nation that holds it, at every zoom (owner, 2026-10-18).

export function useMapLayers(selection: MapSelection, firstFleetId: string | undefined) {
  const locale = useLocale()
  const layer = useMapLayer()
  const seasOn = layer === 'seas'
  const regionsOn = layer === 'regions'
  const seas = useSeaRows()
  const seaCells = useSeaZoneCells(seasOn)
  const race = litRace(useNationRace().view)
  const raceOn = layer === 'race' && race !== null

  const zoneCode = seasOn && selection?.kind === 'zone' ? selection.code : null
  // 0514: while the seas bite, a sea closed to the fleet in hand says under its name what it asks that she does not hold
  const shutSeas = useShutSeas()
  const handFleet = useCommandDraft((s) => s.fleetId)
  const shutHere = shutSeas.of(handFleet ?? firstFleetId)
  const zones = useMemo<ZonesOnChart | null>(() => {
    if (!seasOn || !seaCells) return null
    const shape = zoneShapes(seaCells)
    const labels = seas.rows.flatMap((r) => {
      const at = shape.anchors.get(r.zone.code)
      if (!at || at.length === 0) return []
      const wall = shutHere[r.zone.code]
      return [{ code: r.zone.code, name: seaName(locale, { zoneName: r.zone.name }), at, selected: r.zone.code === zoneCode, ...(wall ? { note: seaWallAsks(locale, wall) } : {}) }]
    })
    return { outline: shape.outline, labels }
  }, [seasOn, seaCells, seas.rows, locale, zoneCode, shutHere])
  const zoneRow = zoneCode !== null ? (seas.rows.find((r) => r.zone.code === zoneCode) ?? null) : null

  /** A press on the water while Seas is on: the zone under it. Null otherwise (the chart's tap reads it). */
  const zoneTap = useRef<((at: Point) => string | null) | null>(null)
  useEffect(() => {
    zoneTap.current =
      seasOn && seaCells
        ? (at: Point) => {
            const ll = unproject(at)
            return zoneAt(seaCells, ll.lat, ll.lon)
          }
        : null
  }, [seasOn, seaCells])

  const heldFlags = usePortFlags(true)
  const portFlags = useMemo(
    () => (raceOn && race ? new Map([...(heldFlags ?? []), ...race.cities.map((c) => [c.port, c.nation] as const)]) : heldFlags),
    [raceOn, race, heldFlags],
  )

  return { regionsOn, seas, seaCells, race, raceOn, zones, zoneRow, zoneTap, portFlags }
}

export type MapLayers = ReturnType<typeof useMapLayers>
