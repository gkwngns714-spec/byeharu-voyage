import { fleetFit, hullOfTier, type ShipKind } from './portArt'

// A FLEET'S HULLS AND WHERE THEY LIE AT A BERTH: the pure half of `FleetPicture` (art/FleetPicture.tsx), which every picture of a
// fleet reads (the market reads `fleetAtBerth` to lay its gangplank to her flagship).

/** A ship of hers, as `FleetView.ships` serves it (`FleetShip`): only what her picture reads. */
export interface FleetPictureShip {
  readonly id: string
  /** her class CODE (`barca`); a code no snapshot has named draws the smallest hull, which claims nothing */
  readonly class_code?: string | null
  readonly is_flagship: boolean
}
/** A berth's box in its picture's units: her water is `w` wide, her waterline `wl` down from its top, and no hull larger than `maxS`. */
export interface FleetBerth {
  readonly w: number
  readonly h: number
  readonly wl: number
  readonly maxS: number
  /** false: no plate stands beside her (the picture's own caption names her elsewhere), so her hulls take the whole water */
  readonly plated?: boolean
}

/** A served class code → her tier (1-4), or null for a code no snapshot named. The chart owns that rule (src/chart/glyphs.ts
 *  `hullTierOf`) and hands it down here: the design system stands under the chart and never imports it (tests/sections.spec.ts). */
type TierReader = (code: string | null) => 1 | 2 | 3 | 4 | null
let tierOf: TierReader = () => null
/** Called once by the chart with its `hullTierOf`. */
export function readHullTiersWith(read: TierReader): void {
  tierOf = read
}

/** Her hulls, flagship first, each the drawn hull of her served class (the chart's `hullTierOf` → `hullOfTier`). */
export function fleetHullsOf(ships: readonly FleetPictureShip[]): ShipKind[] {
  const lead = ships.findIndex((s) => s.is_flagship)
  const ordered = lead > 0 ? [ships[lead], ...ships.filter((_, i) => i !== lead)] : ships
  return ordered.map((s) => hullOfTier(tierOf(s.class_code ?? null)))
}

/** The room her plate takes when it stands beside her, at the right of the berth (picture units: about px at a phone's or a
 *  desktop's width): the widest state word and a count ("Loading ×12"). */
export const PLATE_ROOM = 132
/** Under this much water below the waterline (picture units), her plate stands beside her. */
const BELOW_ROOM = 50
/** Where her hulls lie in a berth's box (box units), and whether her plate stands under her (`below`) or beside her. One rule:
 *  the market reads it too, to lay its gangplank to her flagship. Null `fit`: no hull to draw. */
export function fleetAtBerth(kinds: readonly ShipKind[], berth: FleetBerth) {
  const below = berth.h - berth.wl >= BELOW_ROOM
  const fit = kinds.length === 0 ? null : fleetFit(kinds, { x0: 4, x1: below || berth.plated === false ? berth.w - 4 : Math.max(40, berth.w - PLATE_ROOM), wl: berth.wl, top: 2, maxS: berth.maxS })
  return { below, fit }
}

