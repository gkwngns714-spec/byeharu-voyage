import { useId, useMemo, type ReactNode } from 'react'
import { FleetPicture } from './FleetPicture'
import { fleetAtBerth, fleetHullsOf, type FleetPictureShip } from './fleetHulls'
import { marketArt, skyPhaseOf, type BerthState } from './portArt'
import { Scene, type SceneSlot } from './Scene'

// THE MARKET (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: Trade's picture).
//
// The market arcade on its quay under striped awnings, goods standing on the stones, and the ship that is buying alongside
// with her gangplank down. The picture on top of Trade: it says WHERE the player is trading and WHICH fleet is filling.
//   hour   the game's hour, for the sky
//   fleet  the fleet alongside, as served (`FleetView`: name, ships), drawn by `FleetPicture` (place `quay`) laid over the water:
//          her flagship at the gangplank, the rest astern of her. Unset, the berth is empty water (no fleet is in this port)
//   tall   the composition for a wide glass's left column (400 × 262); otherwise the phone's band (390 × 134)
//   children  laid over the picture (the hold's plate in a corner): the caller places it with its own classes

const BAND = {
  w: 390, h: 134, Q: 88, wallH: 12, z: 1, sunX: 250, arcX: 14, arcW: 176, arches: 5,
  goods: [['c', 198, 11], ['c', 210, 11], ['c', 204, 10, 11], ['b', 226, 9], ['s', 238, 0.9], ['b', 252, 8]],
  berth: { x0: 215, x1: 390, y: 116, top: 6, s: 1.1 },
} as const
const TALL = {
  w: 400, h: 262, Q: 180, wallH: 18, z: 1.7, sunX: 262, arcX: 14, arcW: 226, arches: 5,
  goods: [['c', 246, 15], ['c', 262, 15], ['c', 254, 14, 15], ['b', 282, 12], ['s', 298, 1.3]],
  berth: { x0: 120, x1: 400, y: 238, top: 40, s: 1.12 },
} as const

export function MarketScene({
  hour,
  fleet,
  label,
  tall = false,
  children,
  className = '',
  ...rest
}: {
  hour: number
  fleet?: { name: string; ships: readonly FleetPictureShip[]; state: BerthState }
  /** what the picture shows: "Lisbon market" */
  label: string
  tall?: boolean
  children?: ReactNode
  className?: string
} & { 'data-testid'?: string }) {
  const id = useId().replace(/:/g, '')
  const sky = skyPhaseOf(hour)
  const F = tall ? TALL : BAND
  const B = F.berth
  const box = { x: B.x0, y: B.top, w: B.x1 - B.x0, h: F.h - B.top }
  const berth = { w: box.w, h: box.h, wl: B.y - B.top, maxS: B.s, plated: false }
  const kinds = fleet === undefined ? '' : fleetHullsOf(fleet.ships).join()
  // the gangplank goes down to her flagship, where FleetPicture lays her (`fleetAtBerth`, the one rule)
  const art = useMemo(() => {
    const ks = kinds === '' ? [] : (kinds.split(',') as ReturnType<typeof fleetHullsOf>)
    const { fit } = fleetAtBerth(ks, berth)
    return marketArt({ id, sky, ...F, plank: fit === null ? undefined : { x: B.x0 + fit.x, y: B.y, s: fit.s } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, sky, F, kinds])
  const slots: SceneSlot[] =
    fleet === undefined
      ? []
      : [
          {
            key: 'fleet',
            ...box,
            content: <FleetPicture place="quay" berth={berth} name={fleet.name} ships={fleet.ships} state={fleet.state} />,
          },
        ]
  return (
    <Scene w={F.w} h={F.h} art={art} label={label} slots={slots} className={className} data-scene="market" data-sky={sky} {...rest}>
      {children}
    </Scene>
  )
}
