import { useId, useMemo, type ReactNode } from 'react'
import type { SkylineKind } from '../skylineKinds'
import { SKYLINES } from '../skylineShapes'
import { quayArt, skyPhaseOf, type BerthState, type DoorKind, type ShipKind } from './portArt'
import { Scene, type SceneSlot } from './Scene'

// THE PORT SCENE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "the port is a place": HQ is a waterfront).
//
// A harbour seen from the water: the town on its hills, the quay with its DOORS (the places of the city: the hall, the market,
// production, the port office, the inn), a jetty with its BERTHS (your fleets: moored, loading under a derrick, or away with her
// pennant left on the boards), a lamp at the head of each berth, the sun or the moon on the water.
//   kind    WHICH region's town stands on the hills: `skylineOf(culture)` (skylineKinds.ts, the one authority). `latin` is the
//           mock's own Lisbon (castle and cathedral); the other five stand their own landmarks there (skylineShapes.ts).
//   hour    the GAME's hour, 0-24: the sky is dawn, day, dusk or night (portArt.ts `skyPhaseOf`). Never the wall clock.
//   doors   up to five, left to right; each may carry a PLATE laid over its door (`plate`: a `Plate`, pressable or still).
//   berths  up to four (three read best on a phone); each may carry a plate laid over her berth.
//   wide    the long composition for a wide glass (1,364 × 404 in the art's units); otherwise the phone's (390 × 372).
// The picture scales to the width it is given and keeps its shape; a plate stays over its door at every width (art/Scene.tsx).
// THE ROOM A PLATE HAS: on a phone five doors stand 78 px apart at 390 px (64 at 320), so a door's plate holds ONE short word
// over one figure. A longer word belongs on the desk under the picture.

export interface PortDoor {
  kind: DoorKind
  /** laid over the door, at the quay's edge: a `Plate` */
  plate?: ReactNode
}
export interface PortBerth {
  hull: ShipKind
  state: BerthState
  /** laid over her berth, under her hull: a `Plate` */
  plate?: ReactNode
}

const PHONE = { w: 390, h: 372, Q: 150, wallH: 46, sunX: 300, skyEnd: 112 }
const WIDE = { w: 1364, h: 404, Q: 214, wallH: 50, sunX: 1130, skyEnd: 196, hillX: 600, hillW: 250, hillAmp: 1.55 }

export function PortScene({
  kind,
  hour,
  label,
  doors,
  berths,
  wide = false,
  className = '',
  ...rest
}: {
  kind: SkylineKind
  hour: number
  /** what the picture shows: "Lisbon port" */
  label: string
  doors: readonly PortDoor[]
  berths: readonly PortBerth[]
  wide?: boolean
  className?: string
} & { 'data-testid'?: string }) {
  const id = useId().replace(/:/g, '')
  const sky = skyPhaseOf(hour)
  const F = wide ? WIDE : PHONE
  const nd = Math.max(1, doors.length)
  const nb = Math.max(1, berths.length)
  // doors: evenly along the quay (the wide glass keeps its right third for the harbour mouth, as the mock does)
  const doorSpan = wide ? 940 : F.w
  const doorX0 = wide ? 36 : 0
  const doorS = wide ? 1.45 : 0.9
  const doorAt = (i: number) => doorX0 + (doorSpan * (i + 0.5)) / nd
  // berths: evenly along the jetty; more than three are drawn smaller so each keeps her own water
  const jetty: readonly [number, number] = wide ? [0, 1150] : [0, F.w]
  const berthS = (wide ? 1.18 : 0.88) * Math.min(1, 3 / nb)
  const berthY = wide ? 386 : 296
  const berthAt = (i: number) => jetty[0] + ((jetty[1] - jetty[0] - (wide ? 10 : 0)) * (i + 0.5)) / nb + 3

  const doorKinds = doors.map((d) => d.kind).join()
  const berthKinds = berths.map((b) => `${b.hull}:${b.state}`).join()
  const art = useMemo(
    () =>
      quayArt({
        id,
        sky,
        ...F,
        landmarks: kind === 'latin' ? undefined : SKYLINES[kind],
        jetty,
        ...(wide && kind === 'latin' ? { belemX: 1262, belemS: 1.5 } : {}),
        doors: doors.map((d, i) => ({ k: d.kind, cx: doorAt(i), s: doorS })),
        berths: berths.map((b, i) => ({ cx: berthAt(i), y: berthY, kind: b.hull, state: b.state, s: berthS })),
      }),
    // the art is a pure function of these; the door and berth lists are compared by their kinds, not their identity
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, sky, wide, kind, doorKinds, berthKinds],
  )

  const doorW = doorSpan / nd
  const berthW = (jetty[1] - jetty[0]) / nb
  const shipHalf = 70 * berthS
  const slots: SceneSlot[] = [
    ...doors.flatMap((d, i) =>
      d.plate === undefined ? [] : [{ key: `door-${i}`, x: doorAt(i) - doorW / 2, y: 20, w: doorW, h: F.Q + F.wallH - 22, content: d.plate }],
    ),
    ...berths.flatMap((b, i) =>
      b.plate === undefined
        ? []
        : wide
          ? // the wide frame has no water under the jetty: her plate hangs BESIDE her, in the gap before the next berth, never over her hull
            [{ key: `berth-${i}`, x: berthAt(i) + shipHalf, y: F.Q + F.wallH + 8, w: berthW - 2 * shipHalf, h: F.h - F.Q - F.wallH - 12, content: b.plate }]
          : [{ key: `berth-${i}`, x: berthAt(i) - 3 - berthW / 2, y: F.Q + F.wallH + 8, w: berthW, h: F.h - F.Q - F.wallH - 12, content: b.plate }],
    ),
  ]
  return <Scene w={F.w} h={F.h} art={art} label={label} slots={slots} className={className} data-scene="quay" data-sky={sky} {...rest} />
}
