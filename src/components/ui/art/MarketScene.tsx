import { useId, useMemo, type ReactNode } from 'react'
import { marketArt, skyPhaseOf, type ShipKind } from './portArt'
import { Scene } from './Scene'

// THE MARKET (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: Trade's picture).
//
// The market arcade on its quay under striped awnings, goods standing on the stones, and the ship that is buying alongside
// with her gangplank down. The picture on top of Trade: it says WHERE the player is trading and WHICH ship is filling.
//   hour   the game's hour, for the sky
//   hull   the ship alongside; unset, the berth is empty water (no fleet is in this port)
//   tall   the composition for a wide glass's left column (400 × 262); otherwise the phone's band (390 × 134)
//   children  laid over the picture (the hold's plate in a corner): the caller places it with its own classes

const BAND = {
  w: 390, h: 134, Q: 88, wallH: 12, z: 1, sunX: 250, arcX: 14, arcW: 176, arches: 5,
  goods: [['c', 198, 11], ['c', 210, 11], ['c', 204, 10, 11], ['b', 226, 9], ['s', 238, 0.9], ['b', 252, 8]],
  ship: { x: 322, y: 116, s: 0.86 },
} as const
const TALL = {
  w: 400, h: 262, Q: 180, wallH: 18, z: 1.7, sunX: 262, arcX: 14, arcW: 226, arches: 5,
  goods: [['c', 246, 15], ['c', 262, 15], ['c', 254, 14, 15], ['b', 282, 12], ['s', 298, 1.3]],
  ship: { x: 322, y: 238, s: 1.12 },
} as const

export function MarketScene({
  hour,
  hull,
  label,
  tall = false,
  children,
  className = '',
  ...rest
}: {
  hour: number
  hull?: ShipKind
  /** what the picture shows: "Lisbon market" */
  label: string
  tall?: boolean
  children?: ReactNode
  className?: string
} & { 'data-testid'?: string }) {
  const id = useId().replace(/:/g, '')
  const sky = skyPhaseOf(hour)
  const F = tall ? TALL : BAND
  const art = useMemo(() => marketArt({ id, sky, ...F, ship: hull === undefined ? undefined : { kind: hull, ...F.ship } }), [id, sky, F, hull])
  return (
    <Scene w={F.w} h={F.h} art={art} label={label} className={className} data-scene="market" data-sky={sky} {...rest}>
      {children}
    </Scene>
  )
}
