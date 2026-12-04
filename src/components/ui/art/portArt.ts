// THE PORT'S DRAWN ART (2026-12-03, docs/design/renewal-2026-12-03/b-port.md): the pictures of direction B, as SVG markup.
//
// THIS IS THE MOCK'S OWN ART, PORTED, NOT REDRAWN. The owner chose direction B from pictures drawn by code
// (the mock's `art.mjs`); every path below is that code, typed. What changed in the port, and nothing else:
//   · each scene takes its gradient `id` from its caller (React's `useId`), so two scenes on one page never share a gradient;
//   · the SKY is a palette chosen by the game's hour (`skyPhaseOf`): the mock drew dawn only;
//   · the quay takes a region's LANDMARKS (skylineShapes.ts, the six pictures the game already had) in place of Lisbon's castle
//     and cathedral, so one quay scene serves every culture;
//   · a scene returns the INSIDE of its <svg> (the React component writes the element, its size and its accessible name).
// PICTURE ONLY. There is no text in any of it: every word on a picture is a `Plate` laid over it in HTML, so every label has
// a real, measurable size. The colours are the art's own (walls, roofs, wood, lamp light: index.css names the four that the
// rest of the UI shares); a picture is not themed by the semantic tokens, because paper turns those to ink.
//
// The markup is built from numbers this file owns and the fixed option values its React callers pass (sizes, kinds): no
// served string and no player's text ever reaches it, which is what makes writing it with `dangerouslySetInnerHTML` sound.

type N = number | string

const f = (n: number) => String(Math.round(n * 10) / 10)
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}


export type ShipKind = 'caravel' | 'nau' | 'pinnace'
export type DoorKind = 'hall' | 'market' | 'production' | 'port' | 'inn'
export type BerthState = 'idle' | 'loading' | 'sea'
export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night'

export interface ShipOpts {
  x?: number
  y?: number
  s?: number
  sails?: 'furled' | 'set'
  flip?: boolean
  /** outline the sails in ink: for a ship drawn on paper */
  ink?: boolean
  pennant?: string
  water?: string | null
  dim?: number
}
interface HouseOpts {
  seed: number
  minW: number
  maxW: number
  minH: number
  maxH: number
  fill: string
  roof: string
  lit: number
  litA?: number
}
/** A region's landmarks: SVG path data in the skyline frame (skylineShapes.ts: 320 wide, the ground at y = 54). */
export interface Landmarks {
  readonly near: readonly string[]
  readonly far: readonly string[]
}
export interface QuayArtOpts {
  id: string
  sky?: SkyPhase
  w: number
  h: number
  /** the quay's top edge, and the height of its wall above the water */
  Q: number
  wallH: number
  sunX: number
  skyEnd?: number
  hillX?: number
  hillW?: number
  hillAmp?: number
  /** unset: Lisbon's own castle and cathedral (the Latin picture) */
  landmarks?: Landmarks
  doors?: readonly { k: DoorKind; cx: number; s?: number }[]
  /** each berth's stretch of the jetty (`x0`..`x1`), its waterline `y` and scale `s`: the lamp, the crates and the derrick, the pennant
   *  of a fleet away. NO SHIP: the fleet moored there is a `FleetPicture` laid over the berth (art/FleetPicture.tsx). */
  berths?: readonly { x0: number; x1: number; y: number; state: BerthState; s: number }[]
  jetty?: readonly [number, number]
  /** a harbour tower standing in the water (the Latin picture, wide only) */
  belemX?: number
  belemS?: number
}
export interface MarketArtOpts {
  id: string
  sky?: SkyPhase
  w: number
  h: number
  Q: number
  wallH: number
  z?: number
  sunX: number
  arcX: number
  arcW: number
  arches?: number
  goods?: readonly (readonly [kind: 'c' | 'b' | 's', x: number, size: number, lift?: number])[]
  /** the gangplank down to the buying fleet's flagship (where `fleetFit` stood her); the fleet itself is a `FleetPicture` laid over */
  plank?: { x: number; y: number; s: number }
}
export interface FleetSceneArtOpts {
  id: string
  sky?: SkyPhase
  w: number
  h: number
  mode: BerthState
  /** her hulls, the flagship first (`fleetHullsOf`); none: an empty berth, her buoy and pennant */
  kinds: readonly ShipKind[]
  /** the largest she is drawn (a lone ship); a bigger fleet is drawn smaller so every hull fits the frame */
  maxS: number
  /** the waterline */
  wl: number
  /** the left part of the frame (a fraction of `w`) kept clear of her hulls: the caller's plate stands there */
  plate?: number
}

/** The game's hour (0-24) → the sky it is drawn under. */
export function skyPhaseOf(hour: number): SkyPhase {
  const h = ((hour % 24) + 24) % 24
  if (h < 5 || h >= 20.5) return 'night'
  if (h < 8) return 'dawn'
  if (h < 17) return 'day'
  return 'dusk'
}

/** The game's hull tier (1 sloop · 2 brig · 3 frigate · 4 flagship; chart `hullTierOf`) → the drawn hull. A class no snapshot
 *  has named reads as the smallest, which claims nothing about her. */
export function hullOfTier(tier: 1 | 2 | 3 | 4 | null | undefined): ShipKind {
  return tier === 2 ? 'caravel' : tier === 3 || tier === 4 ? 'nau' : 'pinnace'
}

interface Sky {
  /** the sky, top to horizon: [offset, colour] */
  stops: readonly (readonly [number, string])[]
  /** the sun's (or the moon's) glow: core, mid, edge, and how strong */
  sun: readonly [string, string, string]
  sunA: number
  cloud: string
  /** how many stars, against dawn's */
  stars: number
  water: readonly [string, string, string]
  glitter: string
  wall: readonly [string, string, string]
  /** how strong the lamps' glow is */
  lampA: number
}
const SKIES: Record<SkyPhase, Sky> = {
  // the mock's own sky
  dawn: {
    stops: [[0, '#0b1730'], [0.38, '#21375f'], [0.66, '#6b5873'], [0.86, '#dc9263'], [1, '#f7cf8e']],
    sun: ['#fff1c9', '#ffd596', '#ffb070'],
    sunA: 0.95,
    cloud: '#ffc7a0',
    stars: 1,
    water: ['#3d5078', '#1c2e4e', '#0b1626'],
    glitter: '#ffc98f',
    wall: ['#5a6788', '#39466a', '#232d48'],
    lampA: 0.55,
  },
  day: {
    stops: [[0, '#1d4a86'], [0.45, '#3f78b4'], [0.8, '#8fbbd8'], [1, '#dcebea']],
    sun: ['#fffdf0', '#fff3c4', '#ffe9a8'],
    sunA: 0.8,
    cloud: '#ffffff',
    stars: 0,
    water: ['#3d6f9e', '#22486f', '#0f2944'],
    glitter: '#fff6d8',
    wall: ['#7682a0', '#525d7c', '#363f5a'],
    lampA: 0.25,
  },
  dusk: {
    stops: [[0, '#0c1230'], [0.4, '#3a2c58'], [0.68, '#8a4a5c'], [0.88, '#e07a4e'], [1, '#f6b867']],
    sun: ['#ffe9c0', '#ffb877', '#ff8a5c'],
    sunA: 0.95,
    cloud: '#ffb08c',
    stars: 1.4,
    water: ['#4a4470', '#231f45', '#0c1226'],
    glitter: '#ffb27a',
    wall: ['#56607f', '#353f60', '#202842'],
    lampA: 0.65,
  },
  night: {
    stops: [[0, '#040812'], [0.5, '#0a1428'], [0.85, '#13233f'], [1, '#1c3050']],
    sun: ['#f4f7ff', '#b9c9ee', '#6f86b8'],
    sunA: 0.5,
    cloud: '#8fa3c8',
    stars: 3,
    water: ['#16243f', '#0c172b', '#060b14'],
    glitter: '#cfe0ff',
    wall: ['#3b4664', '#262f4a', '#171e33'],
    lampA: 0.8,
  },
}

function skyDefs(id: string, Q: number, sky: Sky): string {
  const stops = sky.stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')
  return `<linearGradient id="${id}s" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${Q}">${stops}</linearGradient>
<radialGradient id="${id}sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${sky.sun[0]}" stop-opacity="${sky.sunA}"/><stop offset=".25" stop-color="${sky.sun[1]}" stop-opacity="${f(sky.sunA * 0.63)}"/><stop offset="1" stop-color="${sky.sun[2]}" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd58a" stop-opacity="${sky.lampA}"/><stop offset="1" stop-color="#ffd58a" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky.water[0]}"/><stop offset=".45" stop-color="${sky.water[1]}"/><stop offset="1" stop-color="${sky.water[2]}"/></linearGradient>
<linearGradient id="${id}q" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky.wall[0]}"/><stop offset=".12" stop-color="${sky.wall[1]}"/><stop offset="1" stop-color="${sky.wall[2]}"/></linearGradient>`
}

function water(sky: Sky, id: string, w: number, y0: number, y1: number, sunX: number | null | undefined, seed: number): string {
  const r = rng(seed)
  let g = `<rect x="0" y="${y0}" width="${w}" height="${y1 - y0}" fill="url(#${id}w)"/><rect x="0" y="${y0}" width="${w}" height="9" fill="rgba(4,9,18,.38)"/>`
  if (sunX != null)
    for (let y = y0 + 6; y < y1; y += 5.5) {
      const t = (y - y0) / (y1 - y0)
      const hw = 9 + t * 34 * (0.5 + r())
      g += `<rect x="${f(sunX - hw + (r() - 0.5) * 12)}" y="${f(y)}" width="${f(hw * 2)}" height="1.5" rx=".75" fill="${sky.glitter}" opacity="${f(0.42 * sky.sunA * (1 - t * 0.75))}"/>`
    }
  const n = Math.round((w * (y1 - y0)) / 900)
  for (let i = 0; i < n; i++) {
    const y = y0 + 12 + r() * (y1 - y0 - 14)
    const l = 8 + r() * 22
    g += `<rect x="${f(r() * w)}" y="${f(y)}" width="${f(l)}" height="1.2" rx=".6" fill="#cfe0ff" opacity="${f(0.05 + r() * 0.1)}"/>`
  }
  return g
}

function skyBits(sky: Sky, id: string, w: number, Q: number, sunX: number, seed: number, SE = Q): string {
  const r = rng(seed)
  let g = `<rect x="0" y="0" width="${w}" height="${Q}" fill="url(#${id}s)"/>`
  for (let i = 0; i < Math.round((w / 34) * sky.stars); i++) g += `<circle cx="${f(r() * w)}" cy="${f(r() * SE * (sky.stars > 2 ? 0.7 : 0.34))}" r="${f(0.5 + r() * 0.5)}" fill="#fff" opacity="${f(0.25 + r() * 0.4)}"/>`
  // the sun on the horizon at dawn and dusk; high and small by day; the moon by night
  const high = sky === SKIES.day || sky === SKIES.night
  g += `<circle cx="${sunX}" cy="${high ? f(SE * 0.3) : SE - 4}" r="${high ? f(Math.min(60, SE * 0.4)) : Math.min(170, SE * 0.95)}" fill="url(#${id}sun)"/>`
  for (let i = 0; i < Math.round(w / 110) + 2; i++) {
    const cw = 50 + r() * 90
    g += `<rect x="${f(r() * w - 20)}" y="${f(SE * (0.34 + r() * 0.34))}" width="${f(cw)}" height="${f(2 + r() * 3)}" rx="2" fill="${sky.cloud}" opacity="${f(0.12 + r() * 0.18)}"/>`
  }
  return g
}

/** A region's landmarks, standing with their ground on `base`: the skyline frame scaled by `s`, tiled from x0 to x1. */
function landmarkStrip(paths: readonly string[], x0: number, x1: number, base: number, s: number, fill: string): string {
  let g = ''
  for (let x = x0; x < x1; x += 320 * s) g += `<g transform="translate(${f(x)},${f(base - 54 * s)}) scale(${s})" fill="${fill}">${paths.map((d) => `<path d="${d}"/>`).join('')}</g>`
  return g
}

const LAMP = '#ffd58a'

/* ------------------------------------------------------------------ ships */

const line = (x1: N, y1: N, x2: N, y2: N, w: N, c: string, extra = '') =>
  `<path d="M${x1},${y1}L${x2},${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"${extra}/>`

/**
 * A ship in side view, bow to the right. Origin = the waterline amidships.
 * kind: caravel (lateen, Gaivota) | nau (three masts, Andorinha) | pinnace (two masts, Cegonha)
 * sails: furled | set.  ink: outline the sails (for use on parchment).
 */
export function ship(kind: ShipKind, o: ShipOpts = {}) {
  const { x = 0, y = 0, s = 1, sails = 'furled', flip = false, ink = false, pennant = '#e2b45c', water = null, dim = 1 } = o
  const H1 = '#7a5133'
  const H2 = '#4d3221'
  const W = '#d2a554'
  const M = '#2a1d14'
  const S1 = '#f3e8cf'
  const S2 = '#d2c19b'
  const st = ink ? ` stroke="#2b2015" stroke-width="1" stroke-linejoin="round"` : ''
  let g = ''
  if (kind === 'caravel') {
    g += line(6, -13, 6, -84, 2.4, M) + line(-24, -24, -24, -64, 2, M) + line(44, -19, 61, -28, 1.8, M)
    g += line(6, -84, 60, -27, 0.6, M, ' opacity=".55"') + line(6, -84, -45, -24, 0.6, M, ' opacity=".55"')
    if (sails === 'set') {
      g += `<path d="M30,-32 L-14,-84 Q-25,-50 -13,-19 Q10,-21 30,-32Z" fill="${S1}"${st}/>`
      g += `<path d="M-14,-84 Q-25,-50 -13,-19 L-6,-21 Q-15,-50 -14,-84Z" fill="${S2}"/>`
      g += `<path d="M5,-54v15M-1.5,-47h13" stroke="#a3271c" stroke-width="2.6" fill="none"/>`
      g += `<path d="M-8,-34 L-38,-66 Q-46,-46 -39,-27 Q-22,-28 -8,-34Z" fill="${S1}"${st}/>`
      g += `<path d="M-38,-66 Q-46,-46 -39,-27 L-34,-29 Q-40,-46 -38,-66Z" fill="${S2}"/>`
      g += line(30, -32, -14, -84, 1.4, M) + line(-8, -34, -38, -66, 1.2, M)
    } else {
      g += line(30, -32, -14, -84, 4.2, S1) + line(30, -33.4, -14, -85.4, 1.3, M)
      g += line(-8, -34, -38, -66, 3.4, S1) + line(-8, -35.2, -38, -67.2, 1.1, M)
    }
    g += `<path d="M6,-84 L24,-81 L15,-78 L24,-75 L6,-73Z" fill="${pennant}"/>`
    g += `<path d="M-46,-24 L-28,-24 L-27,-13 L26,-13 Q38,-14 48,-21 Q46,-6 34,3 L-36,3 Q-46,-4 -46,-24Z" fill="${H1}"/>`
    g += `<path d="M-45,-7 Q-41,3 -36,3 L34,3 Q42,-2 46,-9 Z" fill="${H2}"/>`
    g += `<path d="M-45.5,-8 L46,-10" stroke="${W}" stroke-width="1.7" fill="none"/>`
    g += `<path d="M-46,-24 L-28,-24" stroke="${W}" stroke-width="1.4" fill="none"/>`
    g += `<rect x="-42" y="-20" width="3.4" height="3.6" fill="${LAMP}"/><rect x="-36" y="-20" width="3.4" height="3.6" fill="${LAMP}"/>`
  } else if (kind === 'nau') {
    g += line(32, -27, 32, -76, 2.2, M) + line(0, -17, 0, -100, 2.8, M) + line(-40, -32, -40, -72, 2, M) + line(50, -22, 71, -35, 2, M)
    g += line(0, -100, 70, -34, 0.6, M, ' opacity=".55"') + line(0, -100, -52, -32, 0.6, M, ' opacity=".55"') + line(32, -76, 70, -34, 0.6, M, ' opacity=".55"')
    if (sails === 'set') {
      g += `<path d="M-19,-72 L19,-72 Q27,-49 21,-28 L-21,-28 Q-13,-49 -19,-72Z" fill="${S1}"${st}/>`
      g += `<path d="M-19,-72 Q-13,-49 -21,-28 L-14,-28 Q-7,-49 -12,-72Z" fill="${S2}"/>`
      g += `<path d="M3,-60v20M-6,-51h18" stroke="#a3271c" stroke-width="3" fill="none"/>`
      g += `<path d="M-11,-95 L11,-95 Q16,-85 14,-76 L-14,-76 Q-9,-85 -11,-95Z" fill="${S1}"${st}/>`
      g += `<path d="M20,-60 L44,-60 Q51,-45 47,-32 L18,-32 Q25,-45 20,-60Z" fill="${S1}"${st}/>`
      g += `<path d="M20,-60 Q25,-45 18,-32 L23,-32 Q30,-45 25,-60Z" fill="${S2}"/>`
      g += `<path d="M-28,-44 L-54,-70 Q-60,-52 -54,-36 Q-40,-38 -28,-44Z" fill="${S1}"${st}/>`
      g += line(-20, -72, 20, -72, 1.4, M) + line(-12, -95, 12, -95, 1.2, M) + line(19, -60, 45, -60, 1.3, M) + line(-28, -44, -54, -70, 1.2, M)
    } else {
      g += line(-20, -72, 20, -72, 4.4, S1) + line(-20, -73.6, 20, -73.6, 1.3, M)
      g += line(-12, -93, 12, -93, 3.6, S1) + line(-12, -94.4, 12, -94.4, 1.1, M)
      g += line(19, -58, 45, -58, 4, S1) + line(19, -59.5, 45, -59.5, 1.2, M)
      g += line(-28, -44, -54, -70, 3.4, S1) + line(-28, -45.2, -54, -71.2, 1.1, M)
    }
    g += `<path d="M0,-100 L20,-97 L10,-93.5 L20,-90 L0,-88Z" fill="${pennant}"/>`
    g += `<path d="M-54,-33 L-34,-33 L-33,-17 L24,-17 L26,-28 L44,-28 Q50,-23 55,-21 Q51,-4 38,4 L-42,4 Q-52,-4 -54,-33Z" fill="${H1}"/>`
    g += `<path d="M-52,-8 Q-47,4 -42,4 L38,4 Q47,-2 52,-10Z" fill="${H2}"/>`
    g += `<path d="M-52.5,-10 L52,-12" stroke="${W}" stroke-width="1.8" fill="none"/>`
    g += `<path d="M-54,-33 L-34,-33M26,-28 L44,-28" stroke="${W}" stroke-width="1.4" fill="none"/>`
    g += `<path d="M-33,-17 L24,-17" stroke="#93683f" stroke-width="1.2" fill="none"/>`
    g += `<rect x="-50" y="-28" width="3.6" height="4" fill="${LAMP}"/><rect x="-44" y="-28" width="3.6" height="4" fill="${LAMP}"/><rect x="-50" y="-20" width="3.6" height="4" fill="${LAMP}"/>`
  } else {
    g += line(22, -12, 22, -60, 2, M) + line(-6, -12, -6, -78, 2.4, M) + line(40, -17, 58, -27, 1.8, M)
    g += line(-6, -78, 57, -26, 0.6, M, ' opacity=".55"') + line(-6, -78, -39, -20, 0.6, M, ' opacity=".55"')
    if (sails === 'set') {
      g += `<path d="M-23,-58 L11,-58 Q18,-40 13,-22 L-25,-22 Q-18,-40 -23,-58Z" fill="${S1}"${st}/>`
      g += `<path d="M-23,-58 Q-18,-40 -25,-22 L-19,-22 Q-12,-40 -17,-58Z" fill="${S2}"/>`
      g += `<path d="M-16,-76 L4,-76 Q8,-68 6,-62 L-18,-62 Q-14,-68 -16,-76Z" fill="${S1}"${st}/>`
      g += `<path d="M13,-46 L33,-46 Q39,-34 35,-22 L11,-22 Q17,-34 13,-46Z" fill="${S1}"${st}/>`
      g += `<path d="M24,-58 L55,-25 L26,-24Z" fill="${S1}"${st}/>`
      g += line(-24, -58, 12, -58, 1.3, M) + line(-17, -76, 5, -76, 1.1, M) + line(12, -46, 34, -46, 1.2, M)
    } else {
      g += line(-24, -58, 12, -58, 4, S1) + line(-24, -59.5, 12, -59.5, 1.2, M)
      g += line(12, -44, 34, -44, 3.6, S1) + line(12, -45.4, 34, -45.4, 1.1, M)
    }
    g += `<path d="M-6,-78 L12,-75 L3,-72 L12,-69 L-6,-67Z" fill="${pennant}"/>`
    g += `<path d="M-40,-21 L-26,-21 L-25,-12 L26,-12 Q36,-13 45,-19 Q42,-4 32,3 L-32,3 Q-40,-3 -40,-21Z" fill="${H1}"/>`
    g += `<path d="M-39,-6 Q-36,3 -32,3 L32,3 Q39,-1 43,-8Z" fill="${H2}"/>`
    g += `<path d="M-39.5,-7 L43,-9" stroke="${W}" stroke-width="1.6" fill="none"/>`
    g += `<rect x="-36" y="-17" width="3.2" height="3.4" fill="${LAMP}"/>`
  }
  if (water) {
    let d = 'M-70,2.5'
    for (let i = 0; i < 14; i++) d += ' q5,-2.6 10,0'
    g += `<path d="${d} V12 H-70Z" fill="${water}"/>`
    g += `<path d="${d}" stroke="rgba(255,255,255,.45)" stroke-width="1" fill="none"/>`
  }
  const t = `translate(${f(x)},${f(y)}) scale(${flip ? -s : s},${s})`
  return `<g transform="${t}" opacity="${dim}">${g}</g>`
}

/* ------------------------------------------------------------------ fleets */

// A FLEET IS NEVER ONE SHIP (owner 2026-12-03: "the picture portraits as ships, but it is fleet - multiple ships").
// THE ONE ARRANGEMENT of a fleet's hulls, used by every picture that draws one (art/FleetPicture.tsx, and through it the quay, the
// market, the card and the chart's mark): her FLAGSHIP in front at full size, and every other ship of hers astern of her and
// behind, in rows of four that stand further off (smaller, higher on the water) and step half a place astern, so each hull keeps
// her own masts in view. Every hull is drawn in her own class (`kinds`, flagship first). Pure and seeded by nothing: the same
// fleet is the same picture on every render.

/** One hull of a fleet, where it stands against the flagship (in the flagship's units) and how large. */
export interface FleetHullAt {
  readonly kind: ShipKind
  readonly dx: number
  readonly dy: number
  readonly k: number
  readonly lead: boolean
}
/** Each hull's own extent around her waterline origin, sails set or furled: [left, right, top, bottom]. */
const HULL_BOX: Record<ShipKind, readonly [number, number, number, number]> = {
  caravel: [-48, 62, -86, 4],
  nau: [-62, 72, -102, 5],
  pinnace: [-42, 59, -80, 4],
}
const ROW = 4

/** Her hulls in DRAWING order (the farthest first, the flagship last). */
export function fleetLayout(kinds: readonly ShipKind[]): FleetHullAt[] {
  if (kinds.length === 0) return []
  const back: FleetHullAt[] = kinds.slice(1).map((kind, i) => {
    const r = Math.floor(i / ROW)
    const c = i % ROW
    return { kind, dx: -(62 + 50 * c) - 25 * r, dy: -(5 + 12 * r), k: 0.8 * 0.82 ** r, lead: false }
  })
  back.sort((a, b) => a.dy - b.dy || a.dx - b.dx)
  return [...back, { kind: kinds[0], dx: 0, dy: 0, k: 1, lead: true }]
}

/** The box her hulls stand in, in the flagship's units (her waterline origin at 0,0). */
export function fleetBounds(kinds: readonly ShipKind[]): { x0: number; x1: number; y0: number; y1: number } {
  const at = fleetLayout(kinds)
  if (at.length === 0) return { x0: -40, x1: 40, y0: -60, y1: 4 }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const h of at) {
    const [l, r, t, b] = HULL_BOX[h.kind]
    x0 = Math.min(x0, h.dx + l * h.k)
    x1 = Math.max(x1, h.dx + r * h.k)
    y0 = Math.min(y0, h.dy + t * h.k)
    y1 = Math.max(y1, h.dy + b * h.k)
  }
  return { x0, x1, y0, y1 }
}

/** Where a fleet stands in a stretch of water: the scale that fits her every hull between `x0` and `x1` and under `top`, never over
 *  `maxS`, and her flagship's x with the whole fleet centred in the stretch. */
export function fleetFit(kinds: readonly ShipKind[], o: { x0: number; x1: number; wl: number; top: number; maxS: number }) {
  const b = fleetBounds(kinds)
  const s = Math.max(0.05, Math.min(o.maxS, (o.x1 - o.x0) / (b.x1 - b.x0), (o.wl - o.top) / -b.y0))
  const x = (o.x0 + o.x1) / 2 - ((b.x0 + b.x1) / 2) * s
  return { s, x, left: x + b.x0 * s, right: x + b.x1 * s, top: o.wl + b.y0 * s }
}

/**
 * Her hulls, drawn: each one a `<g data-fleet-hull="kind">` (the flagship's marked `data-flagship`), so a page can count them.
 * `water` lays the sea's colour over each hull's keel, so a ship astern sits IN the water behind the one in front of her.
 */
export function fleetArt(kinds: readonly ShipKind[], o: { x: number; y: number; s: number; sails?: 'furled' | 'set'; ink?: boolean; water?: string | null }): string {
  let g = ''
  for (const h of fleetLayout(kinds)) {
    const sh = ship(h.kind, { x: o.x + h.dx * o.s, y: o.y + h.dy * o.s, s: h.k * o.s, sails: o.sails, ink: o.ink, water: o.water ?? null })
    g += `<g data-fleet-hull="${h.kind}"${h.lead ? ' data-flagship=""' : ''}>${sh}</g>`
  }
  return g
}

/* ------------------------------------------------------- small quay things */

function crate(x: number, y: number, z = 10) {
  return `<g transform="translate(${f(x)},${f(y)})"><rect x="0" y="${-z}" width="${z}" height="${z}" fill="#9a6e40" stroke="#5a3b21" stroke-width="1"/><path d="M0,${-z}L${z},0M${z},${-z}L0,0" stroke="#5a3b21" stroke-width=".9"/></g>`
}
function barrel(x: number, y: number, w = 9, h = 12) {
  return `<g transform="translate(${f(x)},${f(y)})"><path d="M1,${-h} H${w - 1} Q${w + 1.5},${-h / 2} ${w - 1},0 H1 Q-1.5,${-h / 2} 1,${-h}Z" fill="#7d5332" stroke="#4a2f1b" stroke-width=".8"/><path d="M-.2,${-h * 0.72}H${w + 0.2}M-.2,${-h * 0.28}H${w + 0.2}" stroke="#d2a554" stroke-width="1.1"/></g>`
}
function sack(x: number, y: number, z = 1) {
  return `<path transform="translate(${f(x)},${f(y)}) scale(${z})" d="M0,0 Q-2,-7 2,-10 L3.5,-12.5 L7.5,-12.5 L9,-10 Q13,-7 11,0Z" fill="#cfbb90" stroke="#8c7850" stroke-width=".8"/>`
}

/* --------------------------------------------------------------- buildings */

const WALL = '#42567c'
const WALL2 = '#506690'
const ROOF = '#b06b4f'
const ROOF2 = '#8a5140'
const DARK = '#1a2740'
const glow = (x: number, y: number, r: number, id: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`
const arch = (x: number, w: number, hh: number, fill: string) => `<path d="M${x - w / 2},0 V${-hh + w / 2} A${w / 2},${w / 2} 0 0 1 ${x + w / 2},${-hh + w / 2} V0Z" fill="${fill}"/>`
const win = (x: number, y: number, w = 6, h = 9, lit = true) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${lit ? LAMP : '#24344f'}"/>`

/** The five HQ doors. Origin = the middle of the door sill, on the quay. */
const doors: Record<DoorKind, (gid: string) => string> = {
  hall(gid: string) {
    let g = glow(0, -8, 26, gid)
    g += `<rect x="-9" y="-100" width="18" height="44" fill="${WALL2}"/><path d="M-12,-100 L0,-118 L12,-100Z" fill="${ROOF}"/>`
    g += line(0, -118, 0, -134, 1.2, '#2a1d14') + `<path d="M0,-134 L15,-131 L8,-128.5 L15,-126 L0,-124Z" fill="#e2b45c"/>`
    g += `<circle cx="0" cy="-87" r="5.4" fill="${LAMP}" stroke="${DARK}" stroke-width="1"/><path d="M0,-87V-91M0,-87H3" stroke="${DARK}" stroke-width="1"/>`
    g += `<rect x="-31" y="-58" width="62" height="58" fill="${WALL}"/><path d="M-35,-58 L-24,-72 L24,-72 L35,-58Z" fill="${ROOF}"/><rect x="-31" y="-58" width="62" height="3" fill="${WALL2}"/>`
    g += `<rect x="23" y="-58" width="8" height="58" fill="rgba(255,196,130,.16)"/>`
    for (const x of [-26, -15, 9, 20]) g += win(x, -48, 6, 10, x !== 9)
    g += win(-26, -26, 6, 10, true) + win(20, -26, 6, 10, false)
    g += arch(0, 15, 25, LAMP) + `<path d="M0,-24V0" stroke="#b8862f" stroke-width="1"/>` + `<rect x="-13" y="-1.5" width="26" height="3" fill="#6a7694"/>`
    return g
  },
  market(gid: string) {
    let g = glow(0, -8, 30, gid)
    g += `<rect x="-5" y="-70" width="10" height="12" fill="${WALL2}"/><path d="M-8,-70 L0,-80 L8,-70Z" fill="${ROOF}"/><rect x="-2" y="-67" width="4" height="6" fill="${LAMP}"/>`
    g += `<path d="M-40,-44 L-30,-58 L30,-58 L40,-44Z" fill="${ROOF}"/><rect x="-36" y="-44" width="72" height="44" fill="${WALL}"/>`
    g += `<rect x="28" y="-44" width="8" height="44" fill="rgba(255,196,130,.16)"/>`
    g += arch(-23, 17, 24, '#e9bd72') + arch(0, 17, 24, LAMP) + arch(23, 17, 24, '#e9bd72')
    for (let i = 0; i < 9; i++) g += `<path d="M${-36 + i * 8},-41 h8 l-2,10 h-8Z" fill="${i % 2 ? '#b0483c' : '#f3e8cf'}"/>`
    g += `<path d="M-38,-31 H34" stroke="${DARK}" stroke-width=".8" opacity=".5"/>`
    g += crate(-33, 0, 8) + crate(-25, 0, 7) + crate(-31, -8, 7) + barrel(27, 0, 7, 10) + sack(17, 0, 0.75)
    return g
  },
  production(gid: string) {
    let g = glow(0, -8, 26, gid)
    g += `<circle cx="20" cy="-96" r="5" fill="rgba(236,226,214,.34)"/><circle cx="26" cy="-107" r="7" fill="rgba(236,226,214,.26)"/><circle cx="35" cy="-120" r="9" fill="rgba(236,226,214,.18)"/>`
    g += `<rect x="13" y="-90" width="10" height="40" fill="${WALL2}"/><rect x="12" y="-92" width="12" height="4" fill="${ROOF2}"/>`
    g += `<rect x="-28" y="-46" width="56" height="46" fill="${WALL}"/><path d="M-32,-46 L0,-70 L32,-46Z" fill="${ROOF}"/>`
    g += `<rect x="20" y="-46" width="8" height="46" fill="rgba(255,196,130,.16)"/>`
    g += `<circle cx="0" cy="-54" r="4.6" fill="${LAMP}"/>`
    g += `<rect x="-11" y="-25" width="22" height="25" fill="${LAMP}"/><path d="M-11,-25h22M0,-25V0" stroke="#b8862f" stroke-width="1"/>`
    g += `<path d="M-5,-5 h10 v-2.5 h-3.4 v-3 h4.4 v-2.6 h-12 v2.6 h4.4 v3 h-3.4Z" fill="${DARK}"/>`
    g += `<circle cx="-34" cy="-13" r="12" fill="none" stroke="#7d5332" stroke-width="2.4"/><path d="M-34,-25V-1M-46,-13H-22M-42.5,-21.5L-25.5,-4.5M-25.5,-21.5L-42.5,-4.5" stroke="#7d5332" stroke-width="1.3"/><circle cx="-34" cy="-13" r="2.2" fill="#d2a554"/>`
    g += win(17, -34, 6, 9, true)
    return g
  },
  port(gid: string) {
    let g = glow(-4, -10, 30, gid)
    g += `<rect x="-36" y="-38" width="64" height="38" fill="#22314c"/>`
    g += `<circle cx="-4" cy="-29" r="3" fill="${LAMP}"/>`
    g += `<path d="M-26,-3 Q-22,-23 -4,-23 Q14,-23 18,-3Z" fill="none" stroke="#b98a55" stroke-width="2"/><path d="M-16,-3V-19M-10,-3V-22M-4,-3V-23M2,-3V-22M8,-3V-19M-25,-10H17" stroke="#b98a55" stroke-width="1.2"/>`
    g += `<path d="M-42,-38 L-4,-60 L34,-38Z" fill="${ROOF}"/><rect x="-37" y="-38" width="4" height="38" fill="${WALL2}"/><rect x="25" y="-38" width="4" height="38" fill="${WALL2}"/>`
    g += line(38, 0, 38, -78, 3, '#6a4a2e') + line(38, -72, 58, -92, 2.4, '#6a4a2e') + line(38, -52, 52, -86, 1.2, '#6a4a2e') + line(58, -92, 58, -62, 0.9, '#d7c9a6')
    g += `<g transform="translate(53,-52)">${crate(0, 0, 10)}</g>`
    return g
  },
  inn(gid: string) {
    let g = glow(0, -8, 26, gid)
    g += `<rect x="-19" y="-86" width="7" height="18" fill="${WALL2}"/>`
    g += `<rect x="-24" y="-54" width="48" height="54" fill="${WALL}"/><path d="M-28,-54 L0,-86 L28,-54Z" fill="${ROOF}"/>`
    g += `<rect x="16" y="-54" width="8" height="54" fill="rgba(255,196,130,.16)"/>`
    g += `<path d="M-24,-30H24" stroke="${DARK}" stroke-width="1" opacity=".45"/>`
    g += win(-18, -46, 9, 11) + win(9, -46, 9, 11) + win(-4.5, -70, 9, 9) + win(-18, -22, 8, 10) + win(10, -22, 8, 10, false)
    g += arch(0, 13, 22, LAMP)
    g += line(24, -38, 40, -38, 1.4, '#2a1d14') + `<rect x="30" y="-36" width="12" height="13" rx="2" fill="#e2b45c"/><path d="M33.5,-32h4.5v5.5h-4.5zM38,-31h1.6v3.4H38" fill="none" stroke="#2a1d14" stroke-width="1"/>`
    return g
  },
}

/* ---------------------------------------------------------------- townscape */

function houses(x0: number, x1: number, base: (x: number) => number, o: HouseOpts) {
  const r = rng(o.seed)
  let out = ''
  let x = x0
  while (x < x1) {
    const w = o.minW + r() * (o.maxW - o.minW)
    const h = o.minH + r() * (o.maxH - o.minH)
    const b = base(x + w / 2)
    out += `<rect x="${f(x)}" y="${f(b - h)}" width="${f(w + 0.6)}" height="${f(h + 40)}" fill="${o.fill}"/>`
    if (r() < 0.6) out += `<path d="M${f(x - 0.8)},${f(b - h)} L${f(x + w / 2)},${f(b - h - w * 0.42)} L${f(x + w + 0.8)},${f(b - h)}Z" fill="${o.roof}"/>`
    else out += `<rect x="${f(x - 0.6)}" y="${f(b - h - 1.6)}" width="${f(w + 1.2)}" height="1.8" fill="${o.roof}"/>`
    const cols = Math.max(1, Math.floor(w / 4.2))
    const rows = Math.max(1, Math.floor(h / 6))
    for (let c = 0; c < cols; c++)
      for (let q = 0; q < rows; q++)
        if (r() < o.lit) out += `<rect x="${f(x + 1.6 + c * 4)}" y="${f(b - h + 2.4 + q * 5.6)}" width="1.7" height="2.6" fill="${LAMP}" opacity="${o.litA || 0.85}"/>`
    x += w
  }
  return out
}

function cathedral(x: number, b: number, s: number, fill: string) {
  let g = `<g transform="translate(${f(x)},${f(b)}) scale(${s})">`
  g += `<rect x="-16" y="-40" width="11" height="44" fill="${fill}"/><rect x="5" y="-40" width="11" height="44" fill="${fill}"/><rect x="-6" y="-26" width="12" height="30" fill="${fill}"/><path d="M-7,-26 L0,-34 L7,-26Z" fill="${fill}"/>`
  for (const tx of [-16, 5]) g += `<path d="M${tx},-40 v-4 h2.6 v2.4 h1.6 v-2.4 h2.6 v2.4 h1.6 v-2.4 h2.6 v4Z" fill="${fill}"/>`
  g += `<circle cx="0" cy="-19" r="3" fill="${LAMP}" opacity=".9"/><rect x="-12" y="-33" width="2.4" height="5" fill="${LAMP}" opacity=".8"/><rect x="9.6" y="-33" width="2.4" height="5" fill="${LAMP}" opacity=".8"/>`
  return g + '</g>'
}
function castle(x: number, b: number, s: number, fill: string) {
  let g = `<g transform="translate(${f(x)},${f(b)}) scale(${s})">`
  let d = 'M-30,4 V-10'
  for (let i = 0; i < 10; i++) d += ` h3 v${i % 2 ? 3 : -3}`
  d += ' H30 V4Z'
  g += `<path d="${d}" fill="${fill}"/>`
  for (const tx of [-32, 24]) g += `<path d="M${tx},4 V-20 h2.4 v2.4 h1.8 v-2.4 h2.4 v2.4 h1.4 V4Z" fill="${fill}"/>`
  g += `<path d="M-7,4 V-28 h3 v2.6 h2.6 v-2.6 h3 v2.6 h2.6 v-2.6 h3 V4Z" fill="${fill}"/><rect x="-1.2" y="-18" width="2.4" height="4" fill="${LAMP}" opacity=".8"/>`
  g += line(0, -28, 0, -38, 0.8, fill) + `<path d="M0,-38 l7,1.6 l-7,2.2Z" fill="#e2b45c"/>`
  return g + '</g>'
}
function belem(x: number, b: number, s: number) {
  // Torre de Belem, standing in the river mouth
  const c = '#4b5f8a'
  let g = `<g transform="translate(${f(x)},${f(b)}) scale(${s})">`
  g += `<path d="M-22,0 V-14 h3 v-3 h3 v3 h3 v-3 h3 v3 h3 v-3 h3 v3 h4 V0Z" fill="${c}"/>`
  g += `<rect x="-3" y="-44" width="18" height="44" fill="${c}"/><path d="M-5,-44 v-4 h3.4 v2.4 h2.6 v-2.4 h3.4 v2.4 h2.6 v-2.4 h3.4 v2.4 h2.6 v-2.4 h3.4 v4Z" fill="${c}"/>`
  g += `<rect x="1" y="-56" width="10" height="10" fill="${c}"/><path d="M0,-56 L6,-63 L12,-56Z" fill="${ROOF2}"/>`
  g += `<rect x="3" y="-36" width="3" height="5" fill="${LAMP}"/><rect x="9" y="-24" width="3" height="5" fill="${LAMP}"/><rect x="-14" y="-9" width="2.6" height="4" fill="${LAMP}"/>`
  g += `<rect x="11" y="-44" width="4" height="44" fill="rgba(255,196,130,.18)"/>`
  return g + '</g>'
}




/**
 * Lisbon's waterfront. The five doors stand on the quay; the berths are in the water in front.
 * o: {w,h,Q,wallH, doors:[{k,cx,s}], berths:[{cx,y,kind,state,s}], sunX, hillX, belemX}
 */
export function quayArt(o: QuayArtOpts): string {
  const { w, h, Q, wallH } = o
  const id = o.id
  const sky = SKIES[o.sky ?? 'dawn']
  const hx = o.hillX ?? w * 0.6
  const hw = o.hillW ?? w * 0.22
  const amp = o.hillAmp ?? 1
  const SE = o.skyEnd ?? Q
  const gA = (x: number) => Q - 26 * amp - 56 * amp * Math.exp(-(((x - hx) / hw) ** 2)) - 14 * amp * Math.exp(-(((x - hx * 0.3) / (hw * 0.9)) ** 2))
  const gB = (x: number) => Q - 12 * amp - 30 * amp * Math.exp(-(((x - hx) / (hw * 1.2)) ** 2)) - 8 * amp * Math.exp(-(((x - hx * 0.3) / hw) ** 2))
  let s = `<defs>${skyDefs(id, SE, sky)}</defs>`
  s += skyBits(sky, id, w, Q, o.sunX, 7, SE)
  // far hills
  let d = `M0,${Q}`
  for (let x = 0; x <= w; x += 6) d += ` L${x},${f(gA(x) - 14 * amp - 8 * Math.sin(x / 47) * amp)}`
  s += `<path d="${d} L${w},${Q}Z" fill="#273a5f" opacity=".85"/>`
  if (o.landmarks) s += landmarkStrip(o.landmarks.far, hx - 160 * 2 * amp, hx, gA(hx) - 6 * amp, 2 * amp, '#33486f')
  else s += castle(hx, gA(hx) - 15 * amp, 1.05 * amp, '#33486f')
  d = `M0,${Q}`
  for (let x = 0; x <= w; x += 6) d += ` L${x},${f(gA(x) - 2)}`
  s += `<path d="${d} L${w},${Q}Z" fill="#1c2a47"/>`
  s += houses(-4, w, gA, { seed: 11, minW: 6, maxW: 12, minH: 7, maxH: 15, fill: '#22314f', roof: '#4f4258', lit: 0.1, litA: 0.6 })
  if (o.landmarks) s += landmarkStrip(o.landmarks.near, -20 * amp, w, Q, 1.9 * amp, '#283a5e')
  else s += cathedral(hx * 0.42, gB(hx * 0.42) - 4, 0.95 * amp, '#283a5e')
  s += houses(-4, w, gB, { seed: 23, minW: 8, maxW: 15, minH: 9, maxH: 19, fill: '#293b5f', roof: '#6d4a4c', lit: 0.16 })
  s += houses(-4, w, () => Q, { seed: 37, minW: 10, maxW: 18, minH: 12, maxH: 26, fill: '#30446b', roof: '#8a5548', lit: 0.2 })
  // quay wall
  s += `<rect x="0" y="${Q}" width="${w}" height="${wallH}" fill="url(#${id}q)"/><rect x="0" y="${Q}" width="${w}" height="2" fill="#8794b6"/>`
  for (let x = 13; x < w; x += 26) s += `<path d="M${x},${Q + 3}V${Q + wallH}" stroke="#141c30" stroke-width="1" opacity=".22"/>`
  // the doors
  for (const dd of o.doors || []) s += `<g transform="translate(${dd.cx},${Q}) scale(${dd.s || 1})">${doors[dd.k](id + 'glow')}</g>`
  // water
  const y0 = Q + wallH
  s += water(sky, id, w, y0, h, o.sunX, 5)
  for (const dd of o.doors || []) s += `<rect x="${dd.cx - 5}" y="${y0 + 3}" width="10" height="${Math.min(40, h - y0 - 8)}" fill="${LAMP}" opacity=".10"/>`
  if (o.belemX) {
    s += `<ellipse cx="${o.belemX}" cy="${y0 + 30}" rx="${46 * (o.belemS || 1)}" ry="5" fill="#050a14" opacity=".35"/>` + belem(o.belemX, y0 + 30, o.belemS || 1)
  }
  // the jetty the berths lie along: a boardwalk on piles, the ships alongside it
  if ((o.berths || []).length) {
    const z = (o.berths ?? [])[0].s
    const jy = (o.berths ?? [])[0].y
    const [jx0, jx1] = o.jetty || [0, w]
    const dk = jy - 15 * z
    s += `<rect x="${jx0}" y="${f(jy - 1)}" width="${jx1 - jx0}" height="${f(11 * z)}" fill="#050a14" opacity=".34"/>`
    for (let x = jx0 + 10 * z; x < jx1 - 4; x += 26 * z) {
      s += `<rect x="${f(x - 1.7 * z)}" y="${f(dk)}" width="${f(3.4 * z)}" height="${f(21 * z)}" fill="#33221a"/>`
      if (x + 26 * z < jx1 - 4) s += `<path d="M${f(x)},${f(dk + 4 * z)} L${f(x + 26 * z)},${f(jy + 3 * z)} M${f(x + 26 * z)},${f(dk + 4 * z)} L${f(x)},${f(jy + 3 * z)}" stroke="#33221a" stroke-width="${f(1.1 * z)}" opacity=".7"/>`
    }
    s += `<rect x="${jx0}" y="${f(dk - 1 * z)}" width="${jx1 - jx0}" height="${f(5 * z)}" fill="#8f6a41"/><rect x="${jx0}" y="${f(dk - 1 * z)}" width="${jx1 - jx0}" height="${f(1.6 * z)}" fill="#c9a172"/>`
    for (let x = jx0 + 6 * z; x < jx1; x += 9 * z) s += `<path d="M${f(x)},${f(dk + 0.6 * z)}v${f(3.4 * z)}" stroke="#5f4229" stroke-width=".8"/>`
    if (jx1 < w) s += `<rect x="${f(jx1 - 4 * z)}" y="${f(dk - 9 * z)}" width="${f(4 * z)}" height="${f(30 * z)}" fill="#33221a"/>`
  }
  for (const b of o.berths || []) {
    const z = b.s || 1
    const px = b.x0 + 22 * z
    const cx = (b.x0 + b.x1) / 2
    const dk = b.y - 16 * z
    // a lamp post at the head of each berth
    s += `<circle cx="${f(px - 12 * z)}" cy="${f(dk - 19 * z)}" r="${f(13 * z)}" fill="url(#${id}glow)"/>` + line(f(px - 12 * z), f(dk), f(px - 12 * z), f(dk - 18 * z), f(1.6 * z), '#2a1d14')
    s += `<rect x="${f(px - 14.4 * z)}" y="${f(dk - 23 * z)}" width="${f(4.8 * z)}" height="${f(5.6 * z)}" fill="${LAMP}" stroke="#2a1d14" stroke-width=".8"/>`
    if (b.state === 'sea') {
      // her fleet is away: her pennant on the jetty and a mooring buoy on the water
      s += line(f(px + 14 * z), f(dk), f(px + 14 * z), f(dk - 44 * z), f(1.8 * z), '#2a1d14')
      s += `<path d="M${f(px + 14 * z)},${f(dk - 44 * z)} l${f(28 * z)},${f(4 * z)} l${f(-9 * z)},${f(4.4 * z)} l${f(9 * z)},${f(4.4 * z)} l${f(-28 * z)},${f(3.4 * z)}Z" fill="#7db4f0"/>`
      s += `<ellipse cx="${f(cx + 14 * z)}" cy="${f(b.y + 3 * z)}" rx="${f(8 * z)}" ry="${f(5 * z)}" fill="#c9553f"/><ellipse cx="${f(cx + 14 * z)}" cy="${f(b.y + 1.4 * z)}" rx="${f(8 * z)}" ry="${f(3 * z)}" fill="#de6d55"/><rect x="${f(cx + 13 * z)}" y="${f(b.y - 9 * z)}" width="${f(2 * z)}" height="${f(9 * z)}" fill="#2a1d14"/>`
      s += `<ellipse cx="${f(cx + 14 * z)}" cy="${f(b.y + 6 * z)}" rx="${f(24 * z)}" ry="${f(2.6 * z)}" fill="none" stroke="#cfe0ff" stroke-width=".9" opacity=".32"/><ellipse cx="${f(cx + 14 * z)}" cy="${f(b.y + 7.4 * z)}" rx="${f(38 * z)}" ry="${f(4 * z)}" fill="none" stroke="#cfe0ff" stroke-width=".8" opacity=".16"/>`
    } else if (b.state === 'loading') {
      // crates on the boards and a derrick swinging one aboard
      s += crate(px - 4 * z, dk - 1 * z, 9 * z) + crate(px + 6 * z, dk - 1 * z, 8 * z) + crate(px + 1 * z, dk - 10 * z, 8 * z)
      s += line(f(px + 20 * z), f(dk), f(px + 20 * z), f(dk - 58 * z), f(2.2 * z), '#6a4a2e') + line(f(px + 20 * z), f(dk - 54 * z), f(px + 56 * z), f(dk - 66 * z), f(1.8 * z), '#6a4a2e') + line(f(px + 20 * z), f(dk - 30 * z), f(px + 40 * z), f(dk - 60 * z), f(1.2 * z), '#6a4a2e')
      s += line(f(px + 56 * z), f(dk - 66 * z), f(px + 56 * z), f(dk - 40 * z), 0.9, '#d7c9a6')
      s += crate(px + 51 * z, dk - 30 * z, 10 * z)
    }
  }
  return s
}

/** The market quay: the arcade, the goods stacked on the stones, the buying ship alongside. */
export function marketArt(o: MarketArtOpts): string {
  const { w, h, Q, wallH, z = 1 } = o
  const id = o.id
  const sky = SKIES[o.sky ?? 'dawn']
  let s = `<defs>${skyDefs(id, Q, sky)}</defs>`
  s += skyBits(sky, id, w, Q, o.sunX, 19)
  const gA = (x: number) => Q - 18 * z - 20 * z * Math.exp(-(((x - w * 0.8) / (w * 0.25)) ** 2))
  let d = `M0,${Q}`
  for (let x = 0; x <= w; x += 6) d += ` L${x},${f(gA(x) - 2)}`
  s += `<path d="${d} L${w},${Q}Z" fill="#1c2a47"/>`
  s += houses(-4, w, gA, { seed: 61, minW: 6 * z, maxW: 12 * z, minH: 7 * z, maxH: 16 * z, fill: '#22314f', roof: '#4f4258', lit: 0.1, litA: 0.6 })
  s += cathedral(w * 0.86, gA(w * 0.86) + 2, 0.8 * z, '#283a5e')
  s += houses(-4, w, () => Q, { seed: 71, minW: 10 * z, maxW: 18 * z, minH: 12 * z, maxH: 24 * z, fill: '#2c3f65', roof: '#7f5048', lit: 0.2 })
  // the long market arcade
  const ax = o.arcX
  const aw = o.arcW
  const ah = 44 * z
  s += `<circle cx="${ax + aw / 2}" cy="${Q - 12 * z}" r="${aw * 0.48}" fill="url(#${id}glow)" opacity=".8"/>`
  s += `<path d="M${ax - 5 * z},${Q - ah} L${ax + 8 * z},${Q - ah - 16 * z} L${ax + aw - 8 * z},${Q - ah - 16 * z} L${ax + aw + 5 * z},${Q - ah}Z" fill="${ROOF}"/>`
  s += `<path d="M${ax + 8 * z},${Q - ah - 16 * z} h${aw - 16 * z} v${2.4 * z} h${-(aw - 16 * z)}Z" fill="${ROOF2}"/>`
  s += `<rect x="${ax}" y="${Q - ah}" width="${aw}" height="${ah}" fill="${WALL}"/><rect x="${ax + aw - 8 * z}" y="${Q - ah}" width="${8 * z}" height="${ah}" fill="rgba(255,196,130,.16)"/>`
  const n = o.arches || 5
  const step = aw / n
  for (let i = 0; i < n; i++) {
    const cx = ax + step * (i + 0.5)
    s += `<g transform="translate(${f(cx)},${Q}) scale(${z})">${arch(0, Math.min(20, (step / z) * 0.62), 27, i % 2 ? LAMP : '#edc27a')}</g>`
  }
  const sw = aw / (n * 4)
  for (let i = 0; i < n * 4; i++) s += `<path d="M${f(ax + i * sw)},${f(Q - ah + 3 * z)} h${f(sw)} l${f(-2 * z)},${f(9 * z)} h${f(-sw)}Z" fill="${i % 2 ? '#b0483c' : '#f3e8cf'}"/>`
  // a small bell turret
  s += `<rect x="${f(ax + aw / 2 - 6 * z)}" y="${f(Q - ah - 30 * z)}" width="${12 * z}" height="${15 * z}" fill="${WALL2}"/><path d="M${f(ax + aw / 2 - 9 * z)},${f(Q - ah - 30 * z)} l${9 * z},${-11 * z} l${9 * z},${11 * z}Z" fill="${ROOF}"/><rect x="${f(ax + aw / 2 - 2 * z)}" y="${f(Q - ah - 26 * z)}" width="${4 * z}" height="${7 * z}" fill="${LAMP}"/>`
  // quay
  s += `<rect x="0" y="${Q}" width="${w}" height="${wallH}" fill="url(#${id}q)"/><rect x="0" y="${Q}" width="${w}" height="2" fill="#8794b6"/>`
  for (let x = 13; x < w; x += 26) s += `<path d="M${x},${Q + 3}V${Q + wallH}" stroke="#141c30" stroke-width="1" opacity=".22"/>`
  // goods on the stones
  for (const [k, gx, a, b] of o.goods || []) {
    if (k === 'c') s += crate(gx, Q - (b || 0), a)
    else if (k === 'b') s += barrel(gx, Q, a, a * 1.35)
    else s += sack(gx, Q, a)
  }
  const y0 = Q + wallH
  s += water(sky, id, w, y0, h, o.sunX, 9)
  if (o.plank) {
    // the gangplank from the quay down to the buying fleet's flagship (the fleet is laid over: art/FleetPicture.tsx)
    const b = o.plank
    const zz = b.s
    s += `<path d="M${f(b.x - 30 * zz)},${f(b.y - 13 * zz)} L${f(b.x - 78 * zz)},${Q + 1} l${f(-9 * zz)},0 L${f(b.x - 36 * zz)},${f(b.y - 13 * zz)}Z" fill="#8a6238"/>`
  }
  return s
}

/**
 * The roadstead: a FLEET drawn large (`fleetArt`: her flagship in front, the rest astern of her), doing what she is doing.
 * mode: idle (at anchor off the city) | loading (alongside the quay, a crate in the air) | sea (under sail)
 * No hulls: an empty berth, a buoy and a brass pennant (the "new fleet" tile's picture).
 */
export function fleetSceneArt(o: FleetSceneArtOpts): string {
  const { w, h, mode, kinds, wl } = o
  const id = o.id
  const sky = SKIES[o.sky ?? 'dawn']
  const Q = Math.round(h * (mode === 'sea' ? 0.58 : 0.64))
  const empty = kinds.length === 0
  // the quay she lies against (loading), drawn at the lone ship's scale, and the water left to her fleet
  const z = o.maxS
  const clear = Math.round(w * (o.plate ?? 0))
  const qx = mode === 'loading' && !empty ? Math.max(Math.round(w * 0.3), clear) : 0
  const fit = fleetFit(kinds, { x0: Math.max(qx, clear) + (mode === 'idle' ? 22 : 8), x1: w - 8, wl, top: Math.max(6, Q * 0.08), maxS: o.maxS })
  const fs = fit.s
  const sx = fit.x
  let s = `<defs>${skyDefs(id, Q, sky)}</defs>`
  const sunX = mode === 'sea' ? w * 0.82 : w * 0.16
  s += skyBits(sky, id, w, Q, sunX, 31 + mode.length)
  const hz = z * 0.5
  if (mode === 'idle') {
    const gA = (x: number) => Q - 10 * hz - 34 * hz * Math.exp(-(((x - w * 0.7) / (w * 0.2)) ** 2))
    let d = `M0,${Q}`
    for (let x = 0; x <= w; x += 6) d += ` L${x},${f(gA(x) - 2)}`
    s += `<path d="${d} L${w},${Q}Z" fill="#24365a"/>`
    s += castle(w * 0.7, gA(w * 0.7) - 8 * hz, 0.8 * hz + 0.3, '#24365a')
    s += houses(-4, w, gA, { seed: 15, minW: 5, maxW: 10, minH: 4, maxH: 10, fill: '#27395d', roof: '#4a4560', lit: 0.12, litA: 0.6 })
    s += houses(-4, w, () => Q, { seed: 17, minW: 6, maxW: 12, minH: 5, maxH: 13, fill: '#2b3e64', roof: '#6d4a4c', lit: 0.18, litA: 0.75 })
    s += `<rect x="0" y="${Q - 1}" width="${w}" height="3" fill="#465377"/>`
  } else if (mode === 'sea') {
    let d = `M${f(w * 0.0)},${Q}`
    for (let x = 0; x <= w * 0.46; x += 6) d += ` L${f(x)},${f(Q - 3 - 15 * hz * Math.exp(-(((x - w * 0.14) / (w * 0.13)) ** 2)) - 3 * Math.sin(x / 19))}`
    s += `<path d="${d} L${f(w * 0.46)},${Q}Z" fill="#2b3f66" opacity=".9"/>`
    // gulls
    for (const [gx, gy, gs] of [
      [0.5, 0.22, 1],
      [0.57, 0.34, 0.7],
      [0.86, 0.34, 0.8],
    ])
      s += `<path d="M${f(w * gx - 7 * gs)},${f(Q * gy)} q${f(3.5 * gs)},${f(-4 * gs)} ${f(7 * gs)},0 q${f(3.5 * gs)},${f(-4 * gs)} ${f(7 * gs)},0" stroke="#f3e8cf" stroke-width="1.3" fill="none" opacity=".8"/>`
  }
  s += water(sky, id, w, Q, h, sunX, 3 + mode.length)
  if (mode === 'sea') {
    const r = rng(77)
    for (let i = 0; i < Math.round(w / 16); i++) {
      const yy = Q + 8 + r() * (h - Q - 10)
      const xx = r() * w
      const k = 0.6 + ((yy - Q) / (h - Q)) * 1.2
      s += `<path d="M${f(xx)},${f(yy)} q${f(4 * k)},${f(-2.6 * k)} ${f(8 * k)},0 q${f(4 * k)},${f(-2.6 * k)} ${f(8 * k)},0" stroke="#dbe7ff" stroke-width="1" fill="none" opacity="${f(0.14 + r() * 0.2)}"/>`
    }
  }
  if (mode === 'loading' && !empty) {
    // the quay she lies against
    s += `<rect x="0" y="${f(wl - 22 * z)}" width="${f(qx)}" height="${f(h - wl + 22 * z)}" fill="#39466a"/><rect x="0" y="${f(wl - 22 * z)}" width="${f(qx)}" height="2" fill="#8794b6"/>`
    for (let y = wl - 12 * z; y < h; y += 9 * z) s += `<path d="M0,${f(y)}H${f(qx)}" stroke="#141c30" stroke-width="1" opacity=".2"/>`
    s += `<rect x="${f(qx - 3)}" y="${f(wl - 22 * z)}" width="3" height="${f(h - wl + 22 * z)}" fill="#232d48"/>`
    const g = wl - 22 * z
    s += crate(qx - 20 * z, g, 12 * z) + crate(qx - 34 * z, g, 12 * z) + crate(qx - 27 * z, g - 12 * z, 12 * z) + `<g>${barrel(qx - 50 * z, g, 9 * z, 13 * z)}</g>` + sack(qx - 64 * z, g, z) + crate(qx - 84 * z, g, 11 * z)
    s += line(qx - 8 * z, g, qx - 8 * z, g - 60 * z, 3 * z, '#6a4a2e') + line(qx - 8 * z, g - 55 * z, qx + 40 * z, g - 70 * z, 2.4 * z, '#6a4a2e') + line(qx - 8 * z, g - 30 * z, qx + 24 * z, g - 63 * z, 1.4 * z, '#6a4a2e')
    s += line(qx + 40 * z, g - 70 * z, qx + 40 * z, g - 40 * z, 1, '#d7c9a6')
    s += crate(qx + 34 * z, g - 27 * z, 13 * z)
  }
  if (empty) {
    const bx = w * 0.5
    s += `<ellipse cx="${f(bx)}" cy="${f(wl + 3)}" rx="46" ry="5" fill="none" stroke="#cfe0ff" stroke-width="1" opacity=".25"/><ellipse cx="${f(bx)}" cy="${f(wl + 4)}" rx="70" ry="8" fill="none" stroke="#cfe0ff" stroke-width="1" opacity=".14"/>`
    s += `<rect x="${f(bx - 2)}" y="${f(wl - 44)}" width="4" height="40" fill="#2a1d14"/><path d="M${f(bx + 2)},${f(wl - 44)} l30,5 l-10,5 l10,5 l-30,4Z" fill="#e2b45c"/><ellipse cx="${f(bx)}" cy="${f(wl)}" rx="16" ry="10" fill="#c9553f"/><ellipse cx="${f(bx)}" cy="${f(wl - 3)}" rx="16" ry="6" fill="#de6d55"/>`
    return s
  }
  const mid = (fit.left + fit.right) / 2
  const half = (fit.right - fit.left) / 2
  s += `<ellipse cx="${f(mid)}" cy="${f(wl + 7 * fs)}" rx="${f(half + 4 * fs)}" ry="${f(5 * fs)}" fill="#050a14" opacity=".4"/>`
  if (mode === 'idle') {
    // the flagship's anchor cable, and a marker buoy astern of the last of her ships
    s += `<path d="M${f(sx + 46 * fs)},${f(wl - 18 * fs)} Q${f(sx + 62 * fs)},${f(wl - 4 * fs)} ${f(sx + 70 * fs)},${f(wl + 6 * fs)}" stroke="#d7c9a6" stroke-width="1" fill="none"/>`
    const bx = Math.max(6 * fs + 2, fit.left - 12 * fs)
    s += `<ellipse cx="${f(bx)}" cy="${f(wl + 4 * fs)}" rx="${f(6 * fs)}" ry="${f(4 * fs)}" fill="#c9553f"/><rect x="${f(bx - fs)}" y="${f(wl - 5 * fs)}" width="${f(2 * fs)}" height="${f(8 * fs)}" fill="#2a1d14"/>`
  }
  s += fleetArt(kinds, { x: sx, y: wl, s: fs, sails: mode === 'sea' ? 'set' : 'furled', water: '#1a2b49' })
  s += `<rect x="${f(sx - 46 * fs)}" y="${f(wl + 6 * fs)}" width="${f(9 * fs)}" height="${f(14 * fs)}" fill="${LAMP}" opacity=".12"/>`
  let wd = `M${f(fit.left - 10 * fs)},${f(wl + 3)}`
  const n = Math.ceil((fit.right - fit.left + 20 * fs) / (10 * fs))
  for (let i = 0; i < n; i++) wd += ` q${f(5 * fs)},${f(-2.6 * fs)} ${f(10 * fs)},0`
  s += `<path d="${wd} V${f(wl + 11 * fs)} H${f(fit.left - 10 * fs)}Z" fill="#16264280"/><path d="${wd}" stroke="#dbe7ff" stroke-width="1.1" fill="none" opacity=".55"/>`
  if (mode === 'sea') {
    // the flagship's bow wave, and the fleet's wake astern
    s += `<path d="M${f(sx + 40 * fs)},${f(wl + 2)} q${f(9 * fs)},${f(-9 * fs)} ${f(16 * fs)},${f(1 * fs)} q${f(-8 * fs)},${f(-2 * fs)} ${f(-16 * fs)},${f(3 * fs)}Z" fill="#eef4ff" opacity=".85"/>`
    for (let i = 0; i < 5; i++) s += `<rect x="${f(fit.left - (8 + i * 24) * fs)}" y="${f(wl + (3 + i * 1.6) * fs)}" width="${f((20 - i * 2) * fs)}" height="${f(1.6 * fs)}" rx="1" fill="#eef4ff" opacity="${f(0.55 - i * 0.09)}"/>`
  }
  return s
}

/* ------------------------------------------------------------------- land */

/** THE LAND SITE (renewal slice 2, the Land tab's picture): her home town at the left, the road, the mountains at the right with the
 *  mine's mouth lit at their foot. A far land puts the sea across the road (the passage); the party is laid over by the caller (a
 *  Plate), at `party` along the road (0..1), or in the town. The frame is `LAND_FRAME`. */
export const LAND_FRAME = { w: 390, h: 150, ground: 118 } as const
export interface LandArtOpts {
  id: string
  sky?: SkyPhase
  /** the sea lies across the road */
  far: boolean
  /** where the party stands on the road, 0 (the town's gate) to 1 (the mine's mouth); null: at home in the town */
  party: number | null
}
/** The road, from the town's gate to the mine's mouth (a quadratic curve), in the frame's units. */
const LAND_ROAD = { x0: 112, y0: 128, cx: 200, cy: 104, x1: 300, y1: 118 } as const
/** Where a fraction of the road falls (the caller places the party's plate there). */
export function landRoadAt(t: number): { x: number; y: number } {
  const u = Math.max(0, Math.min(1, t))
  const a = (1 - u) * (1 - u)
  const b = 2 * (1 - u) * u
  const c = u * u
  const R = LAND_ROAD
  return { x: a * R.x0 + b * R.cx + c * R.x1, y: a * R.y0 + b * R.cy + c * R.y1 }
}
export function landArt(o: LandArtOpts): string {
  const { w, h, ground: G } = LAND_FRAME
  const id = o.id
  const sky = SKIES[o.sky ?? 'dawn']
  let s = `<defs>${skyDefs(id, G, sky)}</defs>`
  s += skyBits(sky, id, w, G, 190, 23)
  // the far ridge, then the mountains of the site with a snow line on the peak
  s += `<path d="M0,${G - 30} L48,${G - 52} L96,${G - 36} L150,${G - 64} L210,${G - 40} L262,${G - 70} L320,${G - 46} L${w},${G - 62} V${G} H0Z" fill="${sky.wall[2]}" opacity=".75"/>`
  s += `<path d="M206,${G} L250,${G - 50} L272,${G - 38} L318,${G - 92} L356,${G - 48} L374,${G - 60} L${w},${G - 44} V${G}Z" fill="#2c3f65"/>`
  s += `<path d="M306,${G - 70} L318,${G - 92} L332,${G - 72} L324,${G - 76} L318,${G - 69} L312,${G - 75}Z" fill="#e8eef8" opacity=".8"/>`
  s += `<path d="M250,${G - 50} L272,${G - 38} L262,${G - 30}Z" fill="#22314f"/>`
  // the ground and the road
  s += `<rect x="0" y="${G}" width="${w}" height="${h - G}" fill="#1c2a47"/><rect x="0" y="${G}" width="${w}" height="1.6" fill="#506690" opacity=".6"/>`
  const R = LAND_ROAD
  s += `<path d="M${R.x0},${R.y0} Q${R.cx},${R.cy} ${R.x1},${R.y1}" fill="none" stroke="#7a5133" stroke-width="5" stroke-linecap="round"/>`
  s += `<path d="M${R.x0},${R.y0} Q${R.cx},${R.cy} ${R.x1},${R.y1}" fill="none" stroke="#b98a55" stroke-width="1.2" stroke-dasharray="4 4" opacity=".8"/>`
  // the mine's mouth at the mountains' foot: timbers, the dark, its lamp
  s += `<circle cx="${R.x1 + 6}" cy="${G - 8}" r="26" fill="url(#${id}glow)"/>`
  s += `<path d="M${R.x1 - 8},${G} V${G - 14} A14,14 0 0 1 ${R.x1 + 20},${G - 14} V${G}Z" fill="#0b1220" stroke="#7a5133" stroke-width="3"/>`
  s += `<rect x="${R.x1 + 22}" y="${G - 26}" width="2" height="26" fill="#2a1d14"/><circle cx="${R.x1 + 23}" cy="${G - 27}" r="3" fill="${LAMP}"/>`
  s += crate(R.x1 - 22, G, 9) + crate(R.x1 - 13, G, 8) + barrel(R.x1 + 30, G, 7, 10)
  // the home town: houses, the hall's tower, its lamps
  s += houses(-4, 104, () => G, { seed: 41, minW: 10, maxW: 18, minH: 14, maxH: 30, fill: WALL, roof: ROOF, lit: 0.28 })
  s += `<rect x="40" y="${G - 58}" width="14" height="58" fill="${WALL2}"/><path d="M37,${G - 58} L47,${G - 74} L57,${G - 58}Z" fill="${ROOF}"/>`
  s += `<circle cx="47" cy="${G - 46}" r="4" fill="${LAMP}" stroke="${DARK}" stroke-width="1"/>`
  s += line(47, G - 74, 47, G - 86, 1.1, '#2a1d14') + `<path d="M47,${G - 86} l11,2 l-5,2 l5,2 l-11,1.6Z" fill="#e2b45c"/>`
  if (o.far) {
    // a far land: the sea across the road, the passage
    s += `<rect x="168" y="${G - 4}" width="64" height="${h - G + 4}" fill="url(#${id}w)"/>`
    for (let x = 174; x < 228; x += 14) s += `<rect x="${x}" y="${G + 8 + ((x / 14) % 3) * 6}" width="9" height="1.2" rx=".6" fill="${sky.glitter}" opacity=".5"/>`
  }
  // the party: a lantern and a mule's pack where it stands
  const p = o.party === null ? { x: 92, y: G } : landRoadAt(o.party)
  s += `<circle cx="${f(p.x)}" cy="${f(p.y - 6)}" r="14" fill="url(#${id}glow)"/>`
  s += `<g transform="translate(${f(p.x)},${f(p.y)})"><rect x="-7" y="-11" width="14" height="7" rx="2" fill="#7a5133"/><rect x="-5" y="-15" width="10" height="5" fill="#cfbb90"/><path d="M-6,-4V0M6,-4V0" stroke="#2a1d14" stroke-width="1.6"/><circle cx="9" cy="-13" r="2.2" fill="${LAMP}"/></g>`
  return s
}
