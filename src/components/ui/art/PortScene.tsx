import { useId, useMemo, type ReactNode } from 'react'
import type { SkylineKind } from '../skylineKinds'
import { SKYLINES } from '../skylineShapes'
import { FleetPicture } from './FleetPicture'
import type { FleetPictureShip } from './fleetHulls'
import { quayArt, skyPhaseOf, type BerthState, type DoorKind } from './portArt'
import { Scene, type SceneSlot } from './Scene'

// THE PORT SCENE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "the port is a place": HQ is a waterfront).
//
// A harbour seen from the water: the town on its hills, the quay with its DOORS (the places of the city: the hall, the market,
// production, the port office, the inn), a jetty with its BERTHS (your fleets: each FLEET moored together at her berth, loading under
// a derrick, or away with her pennant left on the boards), a lamp at the head of each berth, the sun or the moon on the water.
// A berth's ships are a `FleetPicture` (place `quay`) laid over the berth: the quay draws the jetty, never a ship.
//   kind    WHICH region's town stands on the hills: `skylineOf(culture)` (skylineKinds.ts, the one authority). `latin` is the
//           mock's own Lisbon (castle and cathedral); the other five stand their own landmarks there (skylineShapes.ts).
//   hour    the GAME's hour, 0-24: the sky is dawn, day, dusk or night (portArt.ts `skyPhaseOf`). Never the wall clock.
//   doors   up to five, left to right; each may carry a PLATE laid over its door (`plate`: a `Plate`, pressable or still).
//   berths  up to four (three read best on a phone): a fleet each, as served (`FleetView`: name, ships), in one of the port's three
//           states; her plate (state, name, ×count) is FleetPicture's, a press when `onClick` is given.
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
  /** the fleet's id: the berth's key */
  id: string
  name: string
  ships: readonly FleetPictureShip[]
  state: BerthState
  /** her plate is a press (opens her fold); `on` lights it */
  onClick?: () => void
  on?: boolean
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
  // berths: evenly along the jetty, each its own stretch of water; more than three are drawn smaller so each keeps her own
  const jetty: readonly [number, number] = wide ? [0, 1150] : [0, F.w]
  const berthS = (wide ? 1.18 : 0.88) * Math.min(1, 3 / nb)
  const berthY = wide ? 386 : 296
  const berthW = (jetty[1] - jetty[0]) / nb
  const berthX = (i: number) => jetty[0] + berthW * i
  // a berth's box for her fleet: from above the quay wall (her masts stand against the town) to the picture's foot
  const boxTop = F.Q + F.wallH - (wide ? 70 : 40)

  const doorKinds = doors.map((d) => d.kind).join()
  const berthStates = berths.map((b) => b.state).join()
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
        berths: berths.map((b, i) => ({ x0: berthX(i), x1: berthX(i) + berthW, y: berthY, state: b.state, s: berthS })),
      }),
    // the art is a pure function of these; the door and berth lists are compared by their kinds, not their identity
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, sky, wide, kind, doorKinds, berthStates],
  )

  const doorW = doorSpan / nd
  const boxH = F.h - boxTop
  const slots: SceneSlot[] = [
    ...doors.flatMap((d, i) =>
      d.plate === undefined
        ? []
        : [
            {
              key: `door-${i}`,
              x: doorAt(i) - doorW / 2,
              y: 20,
              w: doorW,
              h: F.Q + F.wallH - 22,
              content: d.plate,
              // A NARROW PHONE STAGGERS THE PLATES (owner, 2026-12-06: "the words are outside the boxes"): five plates sized to their words
              // are wider than five doors at 320-430 px, so neighbours overlapped and a word ran out of its box under the next. Every
              // other plate stands one plate higher; no word is cut or shrunk (the 13 px floor stands).
              className: !wide && nd >= 4
                ? [
                    i % 2 === 1 ? 'max-[430px]:*:-translate-y-[calc(100%+0.25rem)]' : '',
                    // the end plates keep to the picture: the first stands from its slot's left, the last to its right
                    i === 0 ? 'max-[430px]:items-start!' : i === nd - 1 ? 'max-[430px]:items-end!' : '',
                  ].join(' ')
                : undefined,
            },
          ],
    ),
    // her fleet, laid over her berth: the box's waterline is the jetty's, so her hulls lie at it
    ...berths.map((b, i) => ({
      key: `berth-${b.id}`,
      x: berthX(i) + (wide ? 30 : 2) * berthS,
      y: boxTop,
      w: berthW - (wide ? 34 : 4) * berthS,
      h: boxH,
      content: (
        <FleetPicture
          place="quay"
          berth={{ w: berthW - (wide ? 34 : 4) * berthS, h: boxH, wl: berthY - boxTop, maxS: berthS }}
          name={b.name}
          ships={b.ships}
          state={b.state}
          onClick={b.onClick}
          on={b.on}
        />
      ),
    })),
  ]
  return <Scene w={F.w} h={F.h} art={art} label={label} slots={slots} className={className} data-scene="quay" data-sky={sky} {...rest} />
}
