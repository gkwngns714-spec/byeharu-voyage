// ═══════════════════════════════════════════════════════════════════════════════════════════════
// LABEL PLACEMENT — decluttering as a RULE, not as two nudged labels.
//
// THE DEFECT THIS EXISTS TO FIX. Rendered at 390×844 with the sample data, labels were pinned to
// a fixed offset right of their glyph and drawn unconditionally. They overprinted: "Gaivota" and
// "Sevilla" came out as `Gaivotaa illa`, "Marseille" and "Levante" as `MarseiLlevante`, and
// "Napoli" ran off the right edge as `Napol`. At 1280×800 the same code reads perfectly — so this
// is a density problem, and the fix has to be a rule that holds at every width, not a hand-placed
// exception that holds at two.
//
// THE RULE, in three parts:
//
//   1. PRIORITY. Labels are placed in order of how much the player needs them, and a label already
//      placed is never moved for a later one. The order (the coordinator's, mapped onto what this
//      chart actually knows):
//          fleet at sea      > destination port > port your fleet lies in
//        > that fleet's name > port on a route  > every other port
//      A SELECTED thing is placed first and unconditionally: whatever you just tapped is named.
//
//   2. ALTERNATE ANCHORS. Each label tries right, left, above, below — in that order — and then
//      the four diagonals, and takes the first that fits: inside the viewport, clear of every
//      glyph, clear of every label already placed. The four diagonals are not decoration. With the
//      cardinal four alone, MEASURED at 390×844, "Aurora" — the highest-priority label on the
//      chart, a fleet at sea — was boxed in on all four sides by the marks for Lisboa and Sevilla
//      and dropped. Eight positions is what makes the priority table mean anything in a crowd.
//
//      2b. NO STEPPING OUT, NO LEADERS (2026-12-14, the owner's before-launch map order: *"hide crowded labels until
//      zoom/tap"*). From 2026-10-20 a name with no snug place was set two rings further out on a hairline back to its
//      mark; on a phone that read as names stranded from their cities (Tangier, Gibraltar under Seville). It is gone:
//      a name sits beside its own mark or it is not drawn at this zoom, and it comes back as the glass comes in. The
//      collision test keeps `LABEL_CLEARANCE_PX` of air between two names, so two names never touch. The tapped port
//      and the player's own ports are the highest priorities (`LABEL_PRIORITY`), and a tapped thing is forced.
//
//   3. KEEP OUT. A label may not be placed inside a rectangle the screen has declared opaque —
//      its zoom column, its corner panels. THE DEFECT, measured at 390×844: the chart drew
//      `Saint-Malo` from x=309 while the zoom buttons ran from x=334, so the player read `Sain`;
//      `Nantes` began at x=347, entirely under the column, and the 7 px that escaped past its right
//      edge rendered as a bare `s`. The names were not clipped by the viewport — nothing was, and
//      the edge rule above was doing its job — they were BEHIND AN OPAQUE BUTTON, which is a worse
//      failure than dropping them: half a name cannot be told from another port's whole one, so the
//      reader cannot know whether that is Saint-Malo or Santander.
//
//      The rectangles arrive as a PARAMETER, in chart units. This layer must never learn where a
//      screen puts its buttons (src/chart/index.ts's standing rule) — and it must not, because two
//      screens draw this chart and only one of them has any chrome at all. `useChartSurface`
//      measures them off the `CHART_CHROME` marker the gesture handlers already respect, so
//      "opaque chrome over the chart" is declared ONCE and both the gestures and the names read the
//      same declaration.
//
//   4. DROP. If no side fits on any ring, the label is not drawn. It is never drawn badly. The glyph stays
//      exactly where it was and stays tappable, and the detail panel names it — so a dropped label
//      costs a tap, never information. This is why keep-out binds even a FORCED label: a name
//      printed under a button is not a name that was placed, it is a name that was hidden while the
//      chart believed it had been printed.
//
// MEASURING TEXT WITHOUT A DOM. Every label on this chart is set in `font-mono`, and every font in
// that stack is MONOSPACE, so a label's width is `characters × advance × fontSize` exactly — no
// canvas, no measurement pass, and the same answer in a Node test as in a browser. JetBrains Mono's
// advance is 600/1000 em; ADVANCE_EM carries a small margin on top so a fallback face that is a
// touch wider still cannot overlap.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

import { project, type Point, type ViewBox } from '../lib/geo'
import type { ChartModel, PortRole } from './chartModel'
import { GREAT_PORT_TIER } from './chartView'
import { GLYPH } from './glyphs'
import type { MapPort, MapSelection } from './mapTypes'

/** What a label is FOR, which is also how it is coloured. `sea` (row 90) is a water's name set on
 *  the water itself — ground, not a place to go, and drawn under every other name. `region`
 *  (row 93) is a region's name on its tint, only while the regions filter is on: ground too. */
export type LabelTone = 'fleet' | 'port-active' | 'port-quiet' | 'sea' | 'region' | 'zone'

/** Which side of the glyph a label ended up on. Tried in this order: the cardinals the map reads
 *  most naturally, then the diagonals as a last resort before dropping it. */
export const LABEL_SIDES = [
  'right',
  'left',
  'above',
  'below',
  'right-above',
  'right-below',
  'left-above',
  'left-below',
] as const
/** `centre` is the one placement a CENTRED request has (see `LabelRequest.placement`): the
 *  name sits on its anchor, and if that does not fit, it is not drawn. */
export type LabelSide = (typeof LABEL_SIDES)[number] | 'centre'

/** AIR BETWEEN TWO NAMES, in pixels: the collision test grows every name's box by this much, so names never touch. */
export const LABEL_CLEARANCE_PX = 4

/** A rectangle in chart units. */
export interface Rect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface LabelRequest {
  readonly id: string
  readonly text: string
  /** The glyph this label belongs to, in chart units. */
  readonly at: Point
  /** Higher is placed first and never gives way. See LABEL_PRIORITY. */
  readonly priority: number
  readonly tone: LabelTone
  /** Placed even if it collides — used for the selected thing, which must always be named.
   *  It still has to fit inside the viewport; nothing is ever drawn off the edge. */
  readonly force?: boolean
  /**
   * ROW 90 — how the label is SET, when it is not the default beside-a-glyph name:
   *   `sizePx`     its own type size, in CSS pixels (a great harbour and an ocean are set larger;
   *                default `fontSizePx`).
   *   `spacingEm`  letter-spacing, in em, added to every glyph's advance so the measured box is
   *                the drawn box (default 0).
   *   `placement`  `'beside'` (default) tries the eight sides of a glyph; `'centred'` has NO
   *                glyph — a sea's name sits on its anchor, and it is that one box or nothing.
   *                A centred request registers no glyph obstacle, because there is no glyph.
   */
  readonly sizePx?: number
  readonly spacingEm?: number
  readonly placement?: 'beside' | 'centred'
  /**
   * ROW 105 — how far a CENTRED name may step off its anchor to be set at all, in lines of its
   * own height: 0 (the default, a sea's name) is that one box or nothing; a region's name asks
   * 3, so it is tried on its anchor, then one line up, one down, two up, two down, three up,
   * three down — still at the region's centre to the eye, and no longer dropped for the one
   * harbour mark that happened to stand under its middle (measured at the world view with the
   * names at the marks' priority: 8 of 25 set; with three lines of give, all 25).
   */
  readonly slackLines?: number
  /**
   * 2026-10-18 (the owner: "beside the name show flag") — the NATION CODE whose flag is drawn
   * at the name's outer end (LabelsLayer.tsx) (a harbour's holder, `usePortFlags`). The planned box is widened by
   * FLAG_ADVANCE_EM so the flag is inside the box the collision rule kept clear.
   */
  readonly flag?: string
  /**
   * 2026-11-15 (the owner: *"the names of the cities as well as regions, countries, flags, should be bigger"*, and the
   * detail kept as long as possible): when the name with its flag cannot be set anywhere it may go, try the FLAG ALONE
   * in the same places, a box `FLAG_ADVANCE_EM` wide. A country's capital asks it, so the widest view still shows whose
   * every capital is (./chartModel.ts `MapPort.capital`). Tried in the first pass, before any name steps out; a flag
   * alone may take a side of its mark even past a coast (`centredOnMark`), being too small to lie across another country.
   */
  readonly flagOnlyFallback?: boolean
  /**
   * 2026-11-15 (the Seas filter) — A SECOND, SMALLER LINE under a CENTRED name: a sea zone's ask
   * ("Title 3 · Wave resistance 6"). The planned box holds both lines, so the planner keeps the ask clear too.
   */
  readonly note?: string
  readonly noteSizePx?: number
}

/** A label's flag, in ems of its own type size: the flag's height (its width is 1.5 × that, the
 *  design system's 3:2 box) and the gap after it, before the name. LabelsLayer draws exactly this
 *  box, flag first. 1.25 em is a 13 px flag beside a 10.5 px name (15 px beside a great harbour's
 *  12 px) — at 0.95 em the owner read a 10 px flag as a blank chip; the gap is ~3.5–4 px. */
export const FLAG_HEIGHT_EM = 1.25
export const FLAG_GAP_EM = 0.33
export const FLAG_ADVANCE_EM = FLAG_HEIGHT_EM * 1.5 + FLAG_GAP_EM

export interface PlacedLabel {
  readonly id: string
  readonly text: string
  readonly tone: LabelTone
  readonly side: LabelSide
  /** SVG `x`/`y` for a <text> with dominant-baseline: middle. */
  readonly x: number
  readonly y: number
  readonly anchor: 'start' | 'middle' | 'end'
  /** The box it occupies, in chart units — what the collision rule was decided on, and what a
   *  test can assert against. */
  readonly box: Rect
  /** How it is set — carried through so the layer draws exactly the box that was planned. */
  readonly sizePx: number
  readonly spacingEm: number
  /** The nation code whose flag stands at the name's outer end inside the box (see LabelRequest). */
  readonly flag?: string
  /** The second line (LabelRequest `note`), set centred under the name inside `box`. */
  readonly note?: string
  readonly noteSizePx?: number
}

export interface LabelLayoutOptions {
  /** The visible chart rectangle. Nothing is placed outside it. */
  readonly viewBox: ViewBox
  /** Chart units per CSS pixel — every size below is in PIXELS and converted with this, so labels
   *  stay the same size on screen at every zoom. */
  readonly unitsPerPx: number
  readonly fontSizePx?: number
  /** Clearance between a glyph's centre and its label. */
  readonly gapPx?: number
  /** Half the size of the square a glyph is treated as occupying. */
  readonly glyphRadiusPx?: number
  /** Keep-out margin at the viewport edge. */
  readonly edgeInsetPx?: number
  /**
   * RECTANGLES A NAME MAY NOT BE PLACED IN, in chart units — the screen's own opaque chrome, handed
   * down. Empty by default, because a chart with nothing over it has nothing to avoid. See the
   * KEEP-OUT note in this file's header for what these are and why they arrive as a parameter.
   */
  readonly keepOut?: readonly Rect[]
  /**
   * PAST A COAST, A NAME STANDS OVER OR UNDER ITS OWN MARK, (2026-11-14, the second look pass). On a phone
   * holding a sea a name is 80 px wide and Iberia is 110: a name set beside its mark ("Bordeaux" to the left, "Genoa" to the
   * left) lay across another country. With this set, the two placements centred on the mark are tried first, then the
   * sides for a harbour a fleet of yours is using (`route` and up), and there is no other place: a name with no place at its own
   * mark is not drawn at this zoom, and comes back as the glass comes in. The lower name is the one that goes: a name gives way
   * to the marks of its equals and betters only. A fleet's name keeps the usual order (she is on open water).
   */
  readonly centredOnMark?: boolean
}

/**
 * THE PRIORITY TABLE — one place, so "which label wins" is a number you can read rather than a
 * behaviour you have to reverse-engineer from a screenshot.
 */
export const LABEL_PRIORITY = {
  /** Whatever the player just tapped. Placed first, and forced. */
  selected: 1000,
  /** A fleet at sea: the only thing on the chart that is moving. */
  fleetAtSea: 100,
  /** A port a fleet is bound for. */
  destination: 85,
  /** A port one of your fleets lies in. */
  anchorage: 80,
  /** The name of a fleet lying at anchor. */
  fleetDocked: 75,
  /** A port on a fleet's route that is neither its origin's anchorage nor its destination. */
  route: 70,
  /**
   * Everything else. When the chart is crowded, these are what goes.
   *
   * It is a BASE, not a value: a quiet port asks at `quiet + size_tier`, so where two ports matter
   * to you equally the great harbour is named before the roadstead. `size_tier` tops out at 5, so
   * the loudest quiet port scores 15 — still far below `route`, and a port your fleet is actually
   * using can therefore never lose its name to a big port your fleet is nowhere near.
   */
  quiet: 10,
  /**
   * A COUNTRY'S CAPITAL (2026-11-15, the owner's "stays as long as possible" and "flags bigger"): above every other quiet
   * harbour (`quiet + 5` at most), below a region's name and every port of yours. Was: a capital asked as any harbour of
   * its size.
   */
  capital: 16,
  /** ONE OF HER HQ CITIES (2026-11-30, `MapPort.hq`): above every capital and quiet harbour, below every port her fleets are using. */
  hq: 18,
  /**
   * A REGION'S NAME (row 93), only while the regions filter is on. ABOVE every quiet harbour's
   * name (`quiet + 5` at most) and below every port of yours: the filter was turned on to read
   * the regions, so a region's name is what the player asked for, and a quiet harbour's name is
   * what gives way — the harbour keeps its mark and its tap. Until row 105 (2026-09-18, *"adjust
   * the name of regions and make it at center of each region"*) this sat at 7, under the
   * quietest harbour, and at the world view seventeen of the twenty-five names were dropped for
   * the great harbours' names standing near their centres (measured: 8 of 25 set).
   */
  region: 20,
  /**
   * A SEA'S NAME (row 90). Below the quietest harbour: it is ground, and ground gives way to
   * every place a player might tap. Placed last, it can only ever fill water no name has claimed.
   */
  sea: 5,
  /**
   * AN OCEAN'S NAME (2026-11-15, the owner: *"some names aren't showed"*): one above a sea's, so the widest waters are set
   * before the narrow seas inside them claim their water (by id the Arabian Sea was placed before the Indian Ocean). Still
   * below the quietest harbour.
   */
  ocean: 6,
} as const

/** JetBrains Mono's advance is 0.6 em; the extra 6% is headroom for a wider fallback face. */
const ADVANCE_EM = 0.6 * 1.06

/**
 * A FULL-WIDTH LETTER IS A WHOLE EM (2026-11-12, the owner on a phone, in Korean: *"word box
 * overlapping"*). The rule above counted every character as one Latin advance, and a Hangul
 * syllable is set a full em wide in every face a phone has, so a Korean name was drawn about one
 * and a half times as wide as the box the planner had kept clear for it: `산루카르데바라메다` ran
 * across Seville's flag, `카디스` into `지브롤터`. The box is now the sum of each letter's own
 * advance: a full em for Hangul, kana, Han and the full-width forms, the Latin advance for the rest.
 */
const WIDE_EM = 1
const WIDE = /[ᄀ-ᇿ⺀-鿿가-힯豈-﫿＀-￯]/

/**
 * A PLACE'S NAME IS TALLER THAN ITS FONT SIZE (2026-11-12, the same complaint). The box kept clear was one em tall; what is drawn
 * in it is a flag 1.25 em tall (FLAG_HEIGHT_EM) and letters with a halo round them, and a Hangul syllable fills the whole em where
 * a Latin lower-case letter fills half of it. Two names on neighbouring lines therefore touched: `지브롤터 해협` stood on Ceuta's
 * flag. The box is now the flag's height (at 1.35 em five harbours lost their names at 47 %, tests/map.labels.spec.ts). A sea's or a region's name (ground, centred, no flag) is
 * one line of letters with their halo, NOTE_LINE_EM tall (2026-12-11: at one em, the founding map set "English Channel" 1 px into
 * London's name and "Black Sea" into Istanbul's, measured on the drawn text, tests/gates.design.spec.ts).
 */
const NAME_HEIGHT_EM = 1.25

/** A note's line (LabelRequest `note`), in ems of its own size: its letters and its halo. */
export const NOTE_LINE_EM = 1.2

/** The width of a name, in em, at the given letter-spacing: the planner's one measure of text. */
export function textEm(text: string, spacingEm = 0): number {
  let em = 0
  for (const ch of text) em += (WIDE.test(ch) ? WIDE_EM : ADVANCE_EM) + spacingEm
  return em
}

const DEFAULTS = { fontSizePx: 10.5, gapPx: 9, glyphRadiusPx: 7, edgeInsetPx: 4 }

/** One frozen empty list, so a chart with no chrome over it does not allocate one per frame. */
const EMPTY_KEEP_OUT: readonly Rect[] = []

function intersects(a: Rect, b: Rect, air = 0): boolean {
  return (
    a.x < b.x + b.width + air && b.x < a.x + a.width + air && a.y < b.y + b.height + air && b.y < a.y + a.height + air
  )
}

function containedBy(inner: Rect, outer: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

/** One candidate placement: where the text is set and the box it fills. */
interface Candidate {
  side: LabelSide
  x: number
  y: number
  anchor: PlacedLabel['anchor']
  box: Rect
}

/**
 * Every placement a label may take, in the order they are tried: the eight sides snug against the glyph, or — past a coast
 * (`centredFirst`) — the two centred on it first.
 */
function candidates(at: Point, width: number, height: number, gap: number, centredFirst = false, sidesToo = false): Candidate[] {
  const all = sides(at, width, height, gap)
  // over, under, then the two sides and the diagonals (`centredOnMark`)
  return centredFirst ? (sidesToo ? [all[2], all[3], all[0], all[1]] : [all[2], all[3]]) : all
}

/** Where a label of this size would sit on each side of a glyph, in the order they are tried. */
function sides(at: Point, width: number, height: number, gap: number): Candidate[] {
  const half = height / 2
  const diagonal = gap * 0.7
  return [
    {
      side: 'right',
      x: at.x + gap,
      y: at.y,
      anchor: 'start',
      box: { x: at.x + gap, y: at.y - half, width, height },
    },
    {
      side: 'left',
      x: at.x - gap,
      y: at.y,
      anchor: 'end',
      box: { x: at.x - gap - width, y: at.y - half, width, height },
    },
    {
      side: 'above',
      x: at.x,
      y: at.y - gap - half,
      anchor: 'middle',
      box: { x: at.x - width / 2, y: at.y - gap - height, width, height },
    },
    {
      side: 'below',
      x: at.x,
      y: at.y + gap + half,
      anchor: 'middle',
      box: { x: at.x - width / 2, y: at.y + gap, width, height },
    },
    // The diagonals. The offset is 0.7 × gap on each axis, so the corner clearance works out at
    // very nearly the same distance from the glyph as a cardinal placement.
    {
      side: 'right-above',
      x: at.x + diagonal,
      y: at.y - diagonal - half,
      anchor: 'start',
      box: { x: at.x + diagonal, y: at.y - diagonal - height, width, height },
    },
    {
      side: 'right-below',
      x: at.x + diagonal,
      y: at.y + diagonal + half,
      anchor: 'start',
      box: { x: at.x + diagonal, y: at.y + diagonal, width, height },
    },
    {
      side: 'left-above',
      x: at.x - diagonal,
      y: at.y - diagonal - half,
      anchor: 'end',
      box: { x: at.x - diagonal - width, y: at.y - diagonal - height, width, height },
    },
    {
      side: 'left-below',
      x: at.x - diagonal,
      y: at.y + diagonal + half,
      anchor: 'end',
      box: { x: at.x - diagonal - width, y: at.y + diagonal, width, height },
    },
  ]
}

/**
 * Place as many labels as fit, best first. PURE: same requests + same options → same layout, so a
 * test can assert "no two boxes intersect at 390×844", or "none of them lands under the zoom
 * column", and mean it.
 */
export function planLabels(
  requests: readonly LabelRequest[],
  options: LabelLayoutOptions,
): PlacedLabel[] {
  const u = options.unitsPerPx
  const gap = (options.gapPx ?? DEFAULTS.gapPx) * u
  const glyph = (options.glyphRadiusPx ?? DEFAULTS.glyphRadiusPx) * u
  const inset = (options.edgeInsetPx ?? DEFAULTS.edgeInsetPx) * u
  const keepOut = options.keepOut ?? EMPTY_KEEP_OUT
  const clearance = LABEL_CLEARANCE_PX * u
  const vb = options.viewBox
  const frame: Rect = {
    x: vb.x + inset,
    y: vb.y + inset,
    width: Math.max(0, vb.width - 2 * inset),
    height: Math.max(0, vb.height - 2 * inset),
  }

  // Every glyph is an obstacle, including glyphs whose own label was dropped: a name may never be
  // printed across another port's mark.
  //
  // EXCEPT ITS OWN. A label belongs to its glyph and is entitled to sit beside it — and the
  // diagonal placements deliberately tuck into the corner, which is inside the glyph's bounding
  // SQUARE while being outside the round mark itself (offset × √2 > radius). Counting a label's
  // own glyph against it is what silently dropped "Aurora" at 390×844 even after the diagonals
  // were added: all eight candidates were rejected, four of them by the fleet's own dot.
  //
  // A CENTRED request has no glyph (row 90: a sea's name sits on water), so it registers none.
  const glyphBoxes: { id: string; priority: number; rect: Rect }[] = requests
    .filter((r) => r.placement !== 'centred')
    .map((r) => ({
      id: r.id,
      priority: r.priority,
      rect: { x: r.at.x - glyph, y: r.at.y - glyph, width: 2 * glyph, height: 2 * glyph },
    }))

  // Highest priority first; ties broken by id so the layout is deterministic, not insertion-order
  // dependent (a chart that reshuffles its labels between frames is worse than one that drops them).
  const ordered = [...requests].sort((a, b) => b.priority - a.priority || (a.id < b.id ? -1 : 1))

  const taken: Rect[] = []
  const placed: PlacedLabel[] = []

  // ── THE PASSES ────────────────────────────────────────────────────────────────────────────────────────────────────────
  // Best first, each name beside its own mark or not at all. A capital whose name will not go is tried as its flag alone;
  // then, after every name has had its place, a name whose flag made it too wide is tried without the flag (2026-11-15, the
  // owner: *"some names aren't showed"*), so it only fills water no name with its flag wanted and nothing placed moves.
  const flagless: LabelRequest[] = []
  for (const request of ordered) {
    if (set(request)) continue
    if (request.flagOnlyFallback && request.flag && set({ ...request, text: '' })) continue
    if (request.flag && request.text) flagless.push(request)
  }
  for (const request of flagless) set({ ...request, flag: undefined })

  return placed

  /** Place one label beside its own mark (a CENTRED name — a sea's, a region's — on its anchor with its own give). Returns
   *  whether it was placed. */
  function set(request: LabelRequest): boolean {
    const centredName = request.placement === 'centred'
    const sizePx = request.sizePx ?? options.fontSizePx ?? DEFAULTS.fontSizePx
    const spacingEm = request.spacingEm ?? 0
    const size = sizePx * u
    const overMark = (options.centredOnMark ?? false) && request.tone !== 'fleet'
    // a sea zone's ask (`note`) is a second line under its name: the box holds both, so the collision rule keeps both clear
    const noteSizePx = request.note ? (request.noteSizePx ?? sizePx) : 0
    const noteSize = noteSizePx * u
    // a flag alone (`flagOnlyFallback`) is the flag's own 3:2 box, without the gap that would sit before a name
    const width = Math.max(
      textEm(request.text, spacingEm) * size + (request.flag ? (request.text ? FLAG_ADVANCE_EM : FLAG_HEIGHT_EM * 1.5) * size : 0),
      request.note ? textEm(request.note) * noteSize : 0,
    )
    const options_ = centredName
      ? centredNear(request.at, width, size * NOTE_LINE_EM + (request.note ? noteSize * NOTE_LINE_EM : 0), request.slackLines ?? 0)
      : candidates(request.at, width, size * NAME_HEIGHT_EM, gap, overMark, request.priority >= LABEL_PRIORITY.route || request.text === '')

    let chosen: (typeof options_)[number] | null = null
    for (const candidate of options_) {
      if (!containedBy(candidate.box, frame)) continue
      // Keep-out binds EVERY label, forced ones included: `force` overrides tidiness (two names
      // crowding each other), never visibility. A name under an opaque button is invisible, and a
      // chart that believes it printed a name it did not is worse than one that dropped it.
      if (keepOut.some((k) => intersects(candidate.box, k))) continue
      if (!request.force) {
        // past a coast (`centredOnMark`) a name gives way only to the marks of its equals and betters: a great harbour's name may
        // lie over a lesser harbour's mark, which is then a quiet dot under it (./chartModel.ts `quietHarbours`)
        // a capital's lone flag (`flagOnlyFallback`) gives way to the marks of its betters only: in Europe's corner of the whole
        // world its equals' marks stand closer together than a flag is wide (Hamburg between Amsterdam and Copenhagen)
        const lone = request.text === '' && request.flag !== undefined
        // (a fleet's name too, past a coast: since 2026-11-15 the middling harbours keep their marks at every span, and their
        // quiet dots boxed in the name of a fleet of yours at Lisbon on a phone holding the Atlantic)
        const wide = options.centredOnMark ?? false
        if (glyphBoxes.some((g) => g.id !== request.id && !(wide && (lone ? g.priority <= request.priority : g.priority < request.priority)) && intersects(candidate.box, g.rect))) continue
        if (taken.some((t) => intersects(candidate.box, t, clearance))) continue
      }
      chosen = candidate
      break
    }
    if (!chosen) return false

    taken.push(chosen.box)
    placed.push({
      id: request.id,
      text: request.text,
      tone: request.tone,
      side: chosen.side,
      x: chosen.x,
      // with a second line the name stands on the box's first line, the note under it
      y: request.note ? chosen.box.y + size / 2 : chosen.y,
      anchor: chosen.anchor,
      box: chosen.box,
      sizePx,
      spacingEm,
      ...(request.flag ? { flag: request.flag } : {}),
      ...(request.note ? { note: request.note, noteSizePx } : {}),
    })
    return true
  }
}

/** A centred label's placements: on its anchor, then — with `slackLines` of give — one line up,
 *  one down, two up, two down… each still centred on the anchor's x. */
function centredNear(at: Point, width: number, height: number, slackLines: number): Candidate[] {
  const out = [centred(at, width, height)]
  for (let n = 1; n <= slackLines; n++) {
    out.push(centred({ x: at.x, y: at.y - n * height * 1.2 }, width, height))
    out.push(centred({ x: at.x, y: at.y + n * height * 1.2 }, width, height))
  }
  // AND A THIRD OF ITS WIDTH ASIDE (2026-11-15, the owner: *"some names aren't showed"*): a name with give that fits on none
  // of its lines is tried a third of its own width to the left and to the right of each, so its anchor is still under its
  // letters. Measured at the whole world: the North Atlantic was dropped for The Grand Banks' name on its line, and a sea
  // whose anchor stood near the glass's edge for running off it by a few letters. Only after every centred line.
  if (slackLines > 0) {
    const lines = out.slice()
    for (const line of lines) {
      for (const dx of [-width / 3, width / 3]) {
        out.push(centred({ x: line.x + dx, y: line.y }, width, height))
      }
    }
  }
  return out
}

/** The one placement a centred label has without give: its box centred on the anchor. */
function centred(at: Point, width: number, height: number): Candidate {
  return {
    side: 'centre',
    x: at.x,
    y: at.y,
    anchor: 'middle',
    box: { x: at.x - width / 2, y: at.y - height / 2, width, height },
  }
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// WHAT THE CHART ASKS TO HAVE NAMED — the map's domain turned into placement requests.
//
// Separate from planLabels above, which knows only rectangles: this is the only part that knows
// what a fleet or a port is, and it is where LABEL_PRIORITY gets attached to real things.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const PORT_PRIORITY: Record<PortRole, number> = {
  destination: LABEL_PRIORITY.destination,
  anchorage: LABEL_PRIORITY.anchorage,
  route: LABEL_PRIORITY.route,
  // her HQ city is named as the port her fleet lies in (owner 2026-11-30)
  hq: LABEL_PRIORITY.anchorage,
}

/**
 * Every name the chart would like to print, with how badly it wants to print it.
 *
 * `ports` IS THE VISIBLE SET (chartModel.visiblePorts), not the table. That matters now that the
 * table is 214 harbours: asking to name all of them would be ~1,700 candidate placements a frame,
 * almost all of them for ports off the glass, and every one of the survivors would still have to
 * be dropped by the frame test. The set-based rule is unchanged — this just stops it being asked
 * questions whose answer is already known.
 *
 * `showQuietPorts` is the zoom rule of DESIGN §E.5 ("labels ... only for ports the player has
 * visited or has a fleet bound for"): pulled back to the world, a port nothing of yours touches
 * does not even ask. Zoomed in, it asks and usually gets one. Ports your fleets use always ask, at
 * every zoom — they are the reason the tab was opened.
 */
export function mapLabelRequests(
  model: ChartModel,
  ports: readonly MapPort[],
  selection: MapSelection,
  showQuietPorts: boolean,
  /** 0143 (docs/INFLUENCE.md D14): each harbour's holder (a NATION CODE, 2026-10-18) by port
   *  code; its flag is drawn beside the name. Null draws the bare names. */
  flags: ReadonlyMap<string, string> | null = null,
): LabelRequest[] {
  // A capital (`MapPort.capital`) asks above every other quiet harbour, and may fall back to its flag alone.
  const requests: LabelRequest[] = []

  for (const port of ports) {
    const role = model.portRoles.get(port.code)
    // ROW 90: a GREAT harbour asks for its name at every zoom, the globe included — the world
    // view drew 35 marks and named none of them, which is a picture of nowhere. Everything
    // smaller still waits for `showQuietPorts` (DESIGN §E.5's zoom rule).
    const great = port.sizeTier >= GREAT_PORT_TIER
    if (!role && !showQuietPorts && !great) continue
    const selected = selection?.kind === 'port' && selection.code === port.code
    requests.push({
      id: `port:${port.code}`,
      text: port.name,
      // The flag rides with the name at EVERY zoom, the world view included (the owner, 2026-10-18:
      // "beside the name show flag"); its cost is one <symbol> per nation (./flagSymbolStore.ts).
      // a capital no holder is recorded for wears its own nation's flag (`MapPort.capital`)
      ...(flags?.has(port.code) ? { flag: flags.get(port.code) } : port.capital ? { flag: port.capital } : {}),
      at: project(port),
      priority: selected
        ? LABEL_PRIORITY.selected
        : role
          ? PORT_PRIORITY[role]
          : port.hq !== undefined
            ? LABEL_PRIORITY.hq
            : port.capital
              ? LABEL_PRIORITY.capital
              : LABEL_PRIORITY.quiet + port.sizeTier,
      ...(port.capital ? { flagOnlyFallback: true } : {}),
      tone: role ? 'port-active' : 'port-quiet',
      force: selected,
      // The hierarchy the marks carry (glyphs.ts's two ramps) reaches the names too: a great
      // harbour's name is set a size up, so at the opening frame Lisbon reads before Setúbal.
      sizePx: great ? GLYPH.greatLabelSize : undefined,
    })
  }

  for (const fleet of model.fleets) {
    const selected = selection?.kind === 'fleet' && selection.id === fleet.fleet.id
    const atSea = fleet.dockedAtCode === null
    requests.push({
      id: `fleet:${fleet.fleet.id}`,
      text: fleet.fleet.name,
      at: project(fleet.at),
      priority: selected
        ? LABEL_PRIORITY.selected
        : atSea
          ? LABEL_PRIORITY.fleetAtSea
          : LABEL_PRIORITY.fleetDocked,
      tone: 'fleet',
      force: selected,
    })
  }

  return requests
}
