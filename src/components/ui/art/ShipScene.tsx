import { useId, useMemo, type ReactNode } from 'react'
import { ship, shipSceneArt, skyPhaseOf, type BerthState, type ShipKind } from './portArt'
import { Scene } from './Scene'

// HER PICTURE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: Fleets is "ships at their berths": each fleet is a
// picture of her flagship in the state she is in).
//
// ONE SHIP, LARGE, AND THE STATE IS THE PICTURE:
//   idle     moored off the town, sails furled, on her anchor cable
//   loading  alongside the quay under a derrick, crates on the stones
//   sea      under full sail on open water, a bow wave and a wake, gulls
// and `empty` is a berth with no ship: her buoy and a brass pennant (the "add a fleet" tile's picture).
//   hull   WHICH ship: three drawn hulls. `hullOfTier` (portArt.ts) folds the game's four tiers (the served class's tier) onto them.
//   size   `band` across a phone's card (358 × 112) or `tall` in a wide column (340 × 300)

// her size in each frame (the mock's own: the nau is the biggest hull, so she is drawn a step smaller to fit the same frame)
const BAND_S: Record<ShipKind, number> = { nau: 0.9, caravel: 0.98, pinnace: 0.98 }
const TALL_S: Record<ShipKind, number> = { nau: 2.15, caravel: 2.35, pinnace: 2.5 }
const BAND_X: Record<BerthState, number> = { loading: 232, sea: 170, idle: 196 }
const TALL_X: Record<BerthState, number> = { loading: 196, sea: 160, idle: 176 }

export function ShipScene({
  hull,
  state,
  hour,
  label,
  size = 'band',
  empty = false,
  children,
  className = '',
  ...rest
}: {
  hull: ShipKind
  state: BerthState
  hour: number
  /** what the picture shows: "Gaivota, moored" */
  label: string
  size?: 'band' | 'tall'
  empty?: boolean
  children?: ReactNode
  className?: string
} & { 'data-testid'?: string }) {
  const id = useId().replace(/:/g, '')
  const sky = skyPhaseOf(hour)
  const tall = size === 'tall'
  const w = tall ? 340 : 358
  const h = tall ? 300 : 112
  const art = useMemo(
    () =>
      shipSceneArt(
        empty
          ? { id, sky, w, h, mode: 'idle', kind: hull, s: tall ? 2.2 : 0.9, sx: w / 2, wl: tall ? 262 : 96, empty: true }
          : { id, sky, w, h, mode: state, kind: hull, s: (tall ? TALL_S : BAND_S)[hull], sx: (tall ? TALL_X : BAND_X)[state], wl: tall ? 266 : 98 },
      ),
    [id, sky, w, h, tall, hull, state, empty],
  )
  return (
    <Scene w={w} h={h} art={art} label={label} className={className} data-scene="ship" data-ship-state={empty ? 'empty' : state} data-sky={sky} {...rest}>
      {children}
    </Scene>
  )
}

// ── THE SMALL SHIP MARK ─────────────────────────────────────────────────────────────────────────────────────────────────
// The same drawn hull, small, with no sea and no sky: beside her name in a row, on a paper (`ink` outlines her sails so they
// read on cream), on a chart. `sails` set means under way. Decoration unless `label` names it.
export function ShipMark({
  hull,
  sails = 'furled',
  size = 44,
  ink = false,
  label,
  className = '',
  ...rest
}: {
  hull: ShipKind
  sails?: 'furled' | 'set'
  /** her box, in px (a square) */
  size?: number
  ink?: boolean
  label?: string
  className?: string
} & { 'data-testid'?: string }) {
  const art = useMemo(() => ship(hull, { x: 0, y: 0, sails, ink }), [hull, sails, ink])
  return (
    <svg
      viewBox="-64 -112 128 128"
      width={size}
      height={size}
      role={label === undefined ? undefined : 'img'}
      aria-label={label}
      aria-hidden={label === undefined ? true : undefined}
      className={`shrink-0 ${className}`}
      data-ship-mark={hull}
      dangerouslySetInnerHTML={{ __html: art }}
      {...rest}
    />
  )
}
