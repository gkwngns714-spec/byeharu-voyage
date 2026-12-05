import { useId, useMemo, type ReactNode } from 'react'
import { fleetSceneArt, skyPhaseOf, type ShipKind } from './portArt'
import { Scene } from './Scene'

// A HARBOUR, AS THE PICTURE A SCREEN LEADS WITH (2026-12-04, docs/design/renewal-2026-12-03/b-port.md "the picture (top): the place").
//
// The roadstead off a city at the game's hour: the sky, the town under its castle, the water, and whatever ships lie at anchor
// there. It is the SAME art a fleet's card is drawn on (`fleetSceneArt`, portArt.ts): this is that roadstead with no fleet's
// plate, for the screens whose subject is not one fleet (the company, the account, the front of the game). A FLEET is still
// `FleetPicture` and nothing else. `children` are the plates hung on it: a picture never carries loose words (Plate.tsx).
//   strip  a phone's width, a low band        wide  a desktop's width        gate  the front of the game, tall enough to be a place

const FRAME = {
  strip: { w: 390, h: 168, wl: 148, maxS: 1.25 },
  wide: { w: 1364, h: 216, wl: 190, maxS: 1.6 },
  gate: { w: 390, h: 260, wl: 232, maxS: 1.9 },
} as const

export function HarbourScene({
  hour,
  kinds = [],
  size = 'strip',
  label,
  children,
  className = '',
  ...rest
}: {
  /** The game's hour, for the sky. */
  hour: number
  /** The hulls at anchor, the first in front. None: an empty roadstead with its buoy. */
  kinds?: readonly ShipKind[]
  size?: keyof typeof FRAME
  /** What the picture shows, for assistive tech. */
  label: string
  /** Plates, placed by the caller inside the picture. */
  children?: ReactNode
  className?: string
} & { 'data-testid'?: string }) {
  const id = useId().replace(/:/g, '')
  const frame = FRAME[size]
  const sky = skyPhaseOf(hour)
  const key = kinds.join()
  // the hulls are read by their joined kinds, so a new array of the same hulls redraws nothing
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const art = useMemo(() => fleetSceneArt({ id, sky, mode: 'idle', kinds, ...frame }), [id, sky, key, frame])
  return (
    <Scene w={frame.w} h={frame.h} art={art} label={label} className={className} data-scene="harbour" {...rest}>
      {children}
    </Scene>
  )
}
