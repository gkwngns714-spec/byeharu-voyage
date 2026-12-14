// ═══════════════════════════════════════════════════════════════════════════════════════════════
// PAN AND ZOOM — the whole of the map's interaction model, as pure arithmetic.
//
// DESIGN §E.5: "This tab has no interactive elements except pan, zoom and folding the two corner
// panels. There is no command, no drag, no target, no context menu." So this file is the complete
// list of things a gesture on the chart can do. Nothing here returns an action, an order or a
// mutation — every function takes a view and returns a view.
//
// The view is stored as CENTRE + HORIZONTAL SPAN rather than as a viewBox, because the surface
// resizes (phone rotates, window drags) and a centre survives that while a box does not: the
// height is re-derived from the new aspect ratio and the player keeps looking at the same water.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

import {
  CHART_HEIGHT,
  CHART_WIDTH,
  WORLD_BOUNDS,
  boundsOf,
  fitToViewBox,
  type GeoBounds,
  type LatLon,
  type ViewBox,
} from '../lib/geo'

/** Where the chart is looking. `spanX` is the width of the view in chart units (degrees of longitude). */
export interface ChartView {
  readonly cx: number
  readonly cy: number
  readonly spanX: number
}

/** The tightest zoom the chart allows: 1.5° of longitude across the surface, roughly a harbour
 *  approach. THIS NUMBER AND THE COAST'S DATA ARE ONE DECISION (2026-11-14): at 1.5° the 110m world
 *  file is 52 px of error on a phone and 171 on a desktop, so close in the coast is drawn from finer
 *  tiles (./fineCoastBuild.ts). tests/map.fineCoast.spec.ts (6) fails if this limit is moved past
 *  what the finest tiles can show; move it only together with the data. */
export const MIN_SPAN_X = 1.5

/** The loosest: the whole world. */
export const MAX_SPAN_X = CHART_WIDTH

/**
 * THE LOOSEST VIEW THIS GLASS ALLOWS (owner, 2026-11-14: *"fix the graphics overall, especially map. it is
 * weird"*). On a glass wider than it is tall that is the whole world, as it always was. On a PORTRAIT glass
 * (a phone) the whole world across the width is a strip a quarter of the glass tall with nothing above or
 * below it, which is the weird picture: there the loosest view is the one whose HEIGHT is the world's, pole
 * to pole, and the rest of the world is a pan east or west away (the sheet has no edge there) and on the
 * minimap. `clampView` and `zoomAt` both read this, so no gesture, button or fit can pass it.
 */
export function maxSpanX(aspect: number): number {
  if (!Number.isFinite(aspect) || aspect <= 0 || aspect >= 1) return MAX_SPAN_X
  return Math.max(MIN_SPAN_X, Math.min(MAX_SPAN_X, CHART_HEIGHT * aspect))
}

/**
 * THE WIDE SHEET'S TWO RUNGS, IN DEGREES OF SPAN — not in pixels per degree (owner row 125).
 *
 * The first cut keyed both on `unitsPerPx`, which is a DENSITY, and that is right for deciding how
 * big a glyph should be and wrong for deciding what KIND of sheet this is. Measured: the whole
 * world on a 390 px phone is 0.92 °/px and on a 1440 px desktop 0.25 °/px, so a threshold in
 * density made the wide sheet appear on a phone and NOT on a desktop at the very same zoom — the
 * owner, fully zoomed out on a wide screen, would have been handed back the hybrid they had just
 * rejected. "When I zoom out" is a statement about how much WORLD is on the glass, and that is the
 * span. Screen-independent, and the same number the zoom readout prints.
 *
 * `LANE_SPAN_DEG` (45°, ~38% on the readout) is where the major fleets' lanes come up.
 * `DOT_SPAN_DEG` (135°, ~18%) is where every harbour is its dot and nothing else — and, on the
 * night side of the terminator, its light. They were `NIGHT_SPAN_DEG` and `PURE_LIGHT_SPAN_DEG`
 * until 2026-10-14, when night stopped being a zoom and became the Sun's (./sun.ts): the rungs
 * are density rules and keep their values; only the names stopped claiming to be the night.
 * `DOT_SPAN_DEG` was 135 until 2026-11-15 (the owner: *"when i zoom out, the details of the map
 * disappears, make it so that it stays as long as possible"*): the marks now stay to 180°, half the
 * world, and the globe is still the lights alone.
 */
export const LANE_SPAN_DEG = 45
export const DOT_SPAN_DEG = 180

/**
 * HOW FAR IN THE CHART IS, 0..100 (owner, 2026-10-12: *"show me in map how much i zoomed in and
 * zoomed out in percentage"*). 0% is the whole world on the glass; 100% is `MIN_SPAN_X`, the
 * tightest the chart allows.
 *
 * LOGARITHMIC, because zoom is. A press of + divides the span by `ZOOM_STEP`, so the range is
 * multiplicative — 360° down to 1.5° is a factor of 240 — and a LINEAR reading would sit under 1%
 * for the first eight presses and then leap, which is a number that tells the reader nothing about
 * where they are. On a log scale every press is the same step, ~8.6% of the ladder, so the figure
 * moves evenly and "half way" means half the presses.
 */
export function zoomPercent(spanX: number): number {
  if (!Number.isFinite(spanX) || spanX <= 0) return 0
  const span = Math.min(MAX_SPAN_X, Math.max(MIN_SPAN_X, spanX))
  return Math.round((Math.log(MAX_SPAN_X / span) / Math.log(MAX_SPAN_X / MIN_SPAN_X)) * 100)
}

/** The span the zoom readout prints as `pct` — `zoomPercent`'s inverse, unrounded. */
export function spanAtZoomPercent(pct: number): number {
  return MAX_SPAN_X / Math.pow(MAX_SPAN_X / MIN_SPAN_X, pct / 100)
}

/** Row 193: the readout figure from which EVERY harbour is drawn full and named (the owner's 47 %). */
export const ALL_NAMES_ZOOM_PCT = 47

/** The span at which the readout first prints `ALL_NAMES_ZOOM_PCT` — half a point under it, because
 *  the readout rounds, so every view that reads "47%" is inside the rung (~28.2°). */
export const ALL_NAMES_SPAN = spanAtZoomPercent(ALL_NAMES_ZOOM_PCT - 0.5)

/** One press of + or −. A step this size takes ~7 presses to cross the full zoom range, which is
 *  few enough to be usable and many enough not to lose your place. */
export const ZOOM_STEP = 1.6

/** How soft a wheel notch or a +/− press lands: the zoom still owed decays with this time
 *  constant (ms), so a step is ~95% there in three of them. useChartSurface's glide. */
export const ZOOM_GLIDE_MS = 70

/** THE GO-TO GLIDE (./goTo.ts): the same decay as the zoom glide, slowed threefold, because it
 *  carries the eye across the sheet rather than a notch deeper — a jump would lose the reader. */
export const GOTO_GLIDE_MS = ZOOM_GLIDE_MS * 3

/**
 * THE HULL'S GLIDE (./underway.ts, owner row 169: *"I want the ship movement to be smooth, not by
 * ticks"*) — how fast the ship drawn on the glass closes on the ship the served figures put there.
 *
 * It is a lag and a correction at once, which is why one number does both jobs. A hull chases her
 * served place with this decay, so she trails it by about this much time — 200 ms of her own
 * passage, which is a pixel at the tightest zoom this chart allows and nothing at all at the
 * others — and a read that disagrees with where she was drawn is therefore absorbed over ~600 ms
 * instead of landing as a jump. Shorter and a correction becomes a dart; longer and she swims
 * behind her own position.
 */
export const UNDERWAY_GLIDE_MS = 200

/**
 * The share of what a glide still owes that ONE animation frame pays, for a decay of time constant
 * `tau` ms — the zoom's notch, the go-to's flight and a hull's chase of her served place, which are
 * three readings of one piece of arithmetic (./useChartSurface.ts, ./underway.ts).
 *
 * The elapsed time is floored at one frame: a rAF timestamp is the frame's START, which can be
 * EARLIER than the `performance.now()` a wheel handler read moments before, and a negative elapsed
 * made the first frame of a notch pay a NEGATIVE share — a zoom-in that first zoomed out, which at
 * the world view (already fully out) clamped to no change at all: the wheel "did not zoom"
 * (tests/map.marks.spec.ts, tests/map.perf.spec.ts, red on main 2026-10-16). Every frame of a glide
 * moves toward where it is going, starting with the first.
 */
export function glideShare(t: number, last: number, tau: number): number {
  return 1 - Math.exp(-Math.max(t - last, 1000 / 60) / tau)
}

/**
 * THE GO-TO'S READABLE BAND — how close a go-to (./goTo.ts) lands, decided HERE and nowhere else.
 *
 * The owner, on the live site after #128: the glide "zooms in too close — only water is visible".
 * Measured on a local build (2026-10-16): from the opening frame the go-to landed at 12° and read
 * well, but the rule was `min(current, 12)` — so a reader already zoomed in kept their zoom, down to
 * `MIN_SPAN_X` (1.5°, 100%), a harbour approach on which the place lands alone: one dot, a sliver of
 * coast, no neighbour. A go-to is asked for in order to SEE a place, so it lands inside a band in
 * which a harbour stands among its neighbours:
 *
 *   GOTO_SPAN_MAX_DEG  12°  never wider — a reader further out is brought IN to it: a coast's
 *                           width, the band in which every harbour is drawn ("a coast", below).
 *   GOTO_CLEAR_MIN_DEG  6°  never narrower ACROSS THE CLEAR GLASS — a reader zoomed in closer is
 *                           brought back OUT to it: Lisboa with Setúbal and the Tagus coast.
 *
 * Inside the band the reader's own zoom is kept. The floor is measured on the CLEAR glass (the part
 * the side panels leave open) because that is all the reader sees: a 39rem panel over half a
 * desktop glass would turn 6° of span into 3° seen. The floor never passes the ceiling.
 */
export const GOTO_SPAN_MAX_DEG = 12
export const GOTO_CLEAR_MIN_DEG = 6

/** The span (chart units across the WHOLE glass) a go-to lands at, from the reader's current span
 *  and the share of the glass's width the side panels leave clear (1 = all of it). Pure. */
export function goToSpan(currentSpanX: number, clearShare = 1): number {
  const share = Number.isFinite(clearShare) && clearShare > 0 ? Math.min(1, clearShare) : 1
  const floor = Math.min(GOTO_SPAN_MAX_DEG, GOTO_CLEAR_MIN_DEG / share)
  const current = Number.isFinite(currentSpanX) && currentSpanX > 0 ? currentSpanX : GOTO_SPAN_MAX_DEG
  return Math.min(GOTO_SPAN_MAX_DEG, Math.max(floor, current))
}

/** The shortest signed run from `a` to `b` around the sheet — the continuous chart wraps. */
function wrapDelta(d: number): number {
  return d - CHART_WIDTH * Math.round(d / CHART_WIDTH)
}

/** One frame of a glide toward `to`: `share` of what is left, the zoom in log space (so a deep
 *  zoom does not race at the end), the centre the short way round the globe. Pure. */
export function approachView(from: ChartView, to: ChartView, share: number): ChartView {
  const logSpan = Math.log(from.spanX) + (Math.log(to.spanX) - Math.log(from.spanX)) * share
  return {
    cx: from.cx + wrapDelta(to.cx - from.cx) * share,
    cy: from.cy + (to.cy - from.cy) * share,
    spanX: Math.exp(logSpan),
  }
}

/** Close enough that the next frame would not move a pixel the eye could see. */
export function viewArrived(at: ChartView, to: ChartView): boolean {
  const tol = to.spanX * 0.002
  return (
    Math.abs(wrapDelta(to.cx - at.cx)) < tol &&
    Math.abs(to.cy - at.cy) < tol &&
    Math.abs(Math.log(to.spanX / at.spanX)) < 0.004
  )
}

/** The viewBox a view describes on a surface of the given pixel aspect ratio (width / height). */
export function viewBoxOf(view: ChartView, aspect: number): ViewBox {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1
  const width = view.spanX
  const height = width / safeAspect
  return { x: view.cx - width / 2, y: view.cy - height / 2, width, height }
}

/** The view that shows exactly a viewBox. */
export function viewOf(box: ViewBox): ChartView {
  return { cx: box.x + box.width / 2, cy: box.y + box.height / 2, spanX: box.width }
}

/** The view that frames a lat/lon rectangle on a surface of the given aspect — the initial view,
 *  and what the "fit" control returns to. Goes through the ONE projection (`fitToViewBox`). */
export function fitView(bounds: GeoBounds, aspect: number, padding = FIT_PADDING): ChartView {
  return viewOf(fitToViewBox(bounds, aspect, padding))
}

/**
 * Keep a view legal: the span inside [MIN_SPAN_X, MAX_SPAN_X], and the visible box inside the
 * world NORTH–SOUTH. A view taller than the world is CENTRED on it rather than clamped, so zooming
 * out past the globe parks the world in the middle instead of jamming it against an edge.
 *
 * EAST–WEST THERE IS NO EDGE (owner, 2026-10-14: *"the map is not continuous from left to right. i
 * want it to be continuous"*). The sheet repeats every 360° (`sheetCopies`, src/lib/geo), so a pan
 * past 180° simply continues; the centre is kept in [−180, 180) with `wrapLon` so the numbers stay
 * bounded, and a view whose centre wraps is the SAME view — every consumer reads the box through
 * the copies, so nothing on the paper moves when the number does. Until this date the centre was
 * clamped so the view never left [−180, 180], which is what put a wall at the antimeridian.
 */
export function clampView(view: ChartView, aspect: number, limit: GeoBounds | null = null): ChartView {
  if (limit) return clampToLimit(view, aspect, limit)
  const spanX = Math.min(maxSpanX(aspect), Math.max(MIN_SPAN_X, view.spanX))
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1
  const spanY = spanX / safeAspect

  const cx = wrapCentre(view.cx)

  const halfY = spanY / 2
  const cy =
    spanY >= CHART_HEIGHT
      ? 0
      : Math.min(CHART_HEIGHT / 2 - halfY, Math.max(-CHART_HEIGHT / 2 + halfY, view.cy))

  return { cx, cy, spanX }
}

/**
 * THE CHART LOCKED TO THE OPEN SQUARES (owner row 413, 0570: "only open part at start"). `limit` is the open squares'
 * box with its margin (./squares.ts `squaresLimit`, the one reading): the view stays inside it. No zoom wider than the
 * widest view that fits inside it on this glass, no pan past it, and no wrap (the sheet has an edge there).
 */
export function limitMaxSpanX(aspect: number, limit: GeoBounds): number {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1
  const w = limit.maxLon - limit.minLon
  const h = limit.maxLat - limit.minLat
  return Math.max(MIN_SPAN_X, Math.min(maxSpanX(aspect), Math.min(w, h * safeAspect)))
}

function clampToLimit(view: ChartView, aspect: number, limit: GeoBounds): ChartView {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1
  const spanX = Math.min(limitMaxSpanX(aspect, limit), Math.max(MIN_SPAN_X, view.spanX))
  const spanY = spanX / safeAspect
  const fit = (c: number, half: number, lo: number, hi: number) =>
    !Number.isFinite(c) ? (lo + hi) / 2 : 2 * half >= hi - lo ? (lo + hi) / 2 : Math.min(hi - half, Math.max(lo + half, c))
  // chart y is minus the latitude
  const cx = fit(view.cx, spanX / 2, limit.minLon, limit.maxLon)
  const cy = fit(view.cy, spanY / 2, -limit.maxLat, -limit.minLat)
  return { cx, cy, spanX }
}

/** A view centre brought back into [−180, 180): the same place on the next copy of the sheet. */
function wrapCentre(cx: number): number {
  if (!Number.isFinite(cx)) return 0
  return cx - CHART_WIDTH * Math.floor((cx + CHART_WIDTH / 2) / CHART_WIDTH)
}

/**
 * Zoom by `factor` (>1 closer) about a fixed point on the surface, given as fractions of its width
 * and height. The chart point under the pointer stays under the pointer — the property that makes
 * a pinch feel like it is holding the paper rather than moving it.
 */
export function zoomAt(view: ChartView, aspect: number, factor: number, u: number, v: number, limit: GeoBounds | null = null): ChartView {
  const before = viewBoxOf(view, aspect)
  const anchorX = before.x + u * before.width
  const anchorY = before.y + v * before.height

  const spanX = Math.min(limit ? limitMaxSpanX(aspect, limit) : maxSpanX(aspect), Math.max(MIN_SPAN_X, view.spanX / factor))
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1
  const spanY = spanX / safeAspect

  const x = anchorX - u * spanX
  const y = anchorY - v * spanY
  return clampView({ cx: x + spanX / 2, cy: y + spanY / 2, spanX }, aspect, limit)
}

/** Drag the chart by a distance in CHART UNITS. Positive dx moves the paper right, so the view
 *  centre moves left — the caller converts pixels to units with `unitsPerPixel`. */
export function panBy(view: ChartView, aspect: number, dxUnits: number, dyUnits: number, limit: GeoBounds | null = null): ChartView {
  return clampView({ cx: view.cx - dxUnits, cy: view.cy - dyUnits, spanX: view.spanX }, aspect, limit)
}

/**
 * THE COAST'S SHEET — how much of the world the coast layer is drawn over while the chart RESTS or
 * PANS, as a fraction of the view's width and height added on EACH side. See `paperOf`.
 */
export const PAPER_MARGIN = 0.25

/** How long after the last zoom the coast's sheet grows from the view to `paperOf` it — long
 *  enough that a wheel or a pinch in progress is never interrupted by the wider repaint. */
export const PAPER_SETTLE_MS = 250

/**
 * THE RECTANGLE THE COAST IS PAINTED OVER for a view at rest or in a pan (owner, 2026-09-27:
 * "check the map lag").
 *
 * MEASURED: a pan re-rasterised the whole coast on every frame — three 40/22/10 px shallows, the
 * body, the relief and the line, 3,251–6,111 points each — because every pointermove changed the
 * viewBox and a viewBox change repaints everything under it. Taking the coast off the chart left a
 * pan at the display's 16.7 ms; with it a frame cost 18–36 ms of GPU raster (docs/MAP_ATMOSPHERE.md
 * §10). The coast is therefore its own composited sheet (ChartCanvas, `CoastSheet`), drawn over
 * THIS rectangle: while the view stays inside it a pan only MOVES the sheet, which costs the
 * compositor nothing.
 *
 * A PURE FUNCTION OF THE VIEW, snapped to a grid half a view wide: the sheet is the view grown by
 * `PAPER_MARGIN` on each side, centred on the grid point nearest the view's centre. Every view whose
 * centre rounds to the same grid point gets the IDENTICAL rectangle (same numbers — nothing re-renders)
 * and is covered by it, since the centre is at most a quarter-view from the grid point and the sheet
 * reaches a quarter-view past the view's edge. So the coast is re-painted once per half a glass of
 * travel and never on the frames in between.
 */
export function paperOf(box: ViewBox): ViewBox {
  const stepX = box.width * 2 * PAPER_MARGIN
  const stepY = box.height * 2 * PAPER_MARGIN
  const width = box.width * (1 + 2 * PAPER_MARGIN)
  const height = box.height * (1 + 2 * PAPER_MARGIN)
  if (!(stepX > 0) || !(stepY > 0)) return box
  const cx = Math.round((box.x + box.width / 2) / stepX) * stepX
  const cy = Math.round((box.y + box.height / 2) / stepY) * stepY
  return { x: cx - width / 2, y: cy - height / 2, width, height }
}

/**
 * WHICH SHEET THE COAST IS ON — the wide one (`paperOf`) or, just after a zoom, the view itself.
 *
 * A zoom repaints the coast whatever it is drawn over (a new scale is new pixels), and the repaint
 * costs what the sheet's AREA costs: measured, the wide sheet (2.25× the glass) took 39–53 ms of GPU
 * a zoom step against 12–15 ms for the view alone — a wheel or a pinch fell from 60 to 20 fps. So a
 * zoom draws the coast over exactly the view (`narrow`), which is what it cost before the sheet
 * existed, and the sheet grows back to `paperOf` either when the view first MOVES (a pan wants the
 * margin at once) or `PAPER_SETTLE_MS` after the zoom (the caller's timer, `settleCoastPaper`), when
 * nobody is waiting on the frame.
 *
 * `null` in, the opening frame: wide. Returns `prev` itself when nothing changes, so a caller that
 * keeps it in state sets state only on a real transition.
 */
export interface CoastPaper {
  /** The view width the coast was last drawn for — a different width is a zoom. */
  readonly width: number
  /** The view at the zoom, while the coast is drawn over just that; null = the wide sheet. */
  readonly narrow: ViewBox | null
}

export function nextCoastPaper(prev: CoastPaper | null, box: ViewBox): CoastPaper {
  if (!prev) return { width: box.width, narrow: null }
  if (box.width !== prev.width) return { width: box.width, narrow: box }
  const n = prev.narrow
  if (n && (box.x !== n.x || box.y !== n.y || box.height !== n.height)) return { width: box.width, narrow: null }
  return prev
}

/** The zoom has settled: the wide sheet again. */
export function settleCoastPaper(prev: CoastPaper | null): CoastPaper | null {
  return prev && prev.narrow ? { width: prev.width, narrow: null } : prev
}

/** The rectangle the coast is drawn over in a state. */
export function coastPaperBox(state: CoastPaper, box: ViewBox): ViewBox {
  return state.narrow ?? paperOf(box)
}

/** Chart units per CSS pixel at this view — the number that keeps glyphs and labels a constant
 *  size on screen while the paper under them scales. */
export function unitsPerPixel(view: ChartView, pixelWidth: number): number {
  return pixelWidth > 0 ? view.spanX / pixelWidth : 1
}

/**
 * How many degrees of longitude are on screen, which is what decides whether a port NOTHING of
 * yours touches asks for a label. DESIGN §E.5 wants labels only once the chart is zoomed in and
 * only for ports that matter, so the world view stays a clean coastline with a few glyphs on it.
 * Above this span, only the ports your fleets are using are named.
 *
 * 70 UNTIL 2026-11-15, NOW NO LIMIT (the owner: *"when i zoom out, the details of the map disappears,
 * make it so that it stays as long as possible"*). A fixed zoom past which a city may not ask for its
 * name is the cut-off the owner saw as detail disappearing. Every harbour that wears its full mark
 * (`PORT_TIER_BANDS`) asks at every zoom, and the planner (./labels.ts) decides by COLLISION which are
 * set: in the priority order (yours first, then the capitals, then by size), a name is hidden only
 * when it would touch a name or a mark already placed. Kept as a constant so the rule stays one place.
 */
export const LABEL_SPAN_LIMIT = Number.POSITIVE_INFINITY

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// 224 PORTS ON ONE SHEET — the zoom decides which of them wear their FULL mark.
//
// The world is no longer twelve Iberian harbours; it is 224 of them, from Arkhangelsk to Nagasaki.
// Drawn full, all of it, all the time, that is not a chart — it is a texture. So the sheet gets
// coarser as you pull back, by ONE rule keyed on ONE column:
//
//   the world   (> 45° across)   the 35 great ports          size_tier 5
//   a sea       (> ~28° across)  + the 79 middling ones       size_tier 3
//   a coast     (≤ ~28° across)  + all the small ones         size_tier 2
//
// (2026-11-15, pushed out: the middling ones at every span, the small ones to 45°, and the names
// hidden by collision rather than by span — `PORT_TIER_BANDS` below.)
//
// THE COAST RUNG IS THE OWNER'S 47 % (row 193, 2026-10-25: *"i want to see the city info on map at
// zoom 47%, name and flag. do not make it overlapping with other cities"*). It was 12°, about 62 %
// on the readout, so at 47 % every tier-2 harbour was a bare dot and asked for no name. The rung is
// now the span the readout calls 47 % (`ALL_NAMES_SPAN`), so from there in every harbour wears its
// mark and asks for its name and flag; the planner (./labels.ts) still sets each one only where it
// overlaps nothing (a name with no place beside its mark waits for more zoom). MEASURED with the real
// table, a frame centred on each of the 214 harbours at 47 %: on 1280×800, 2,923 of the 2,926 marks
// inside the frame are named (Middelburg in the Scheldt cluster and Lübeck at the top edge are the 3); on a 390 px phone the same
// 27° of world is a third the pixels and 806 of 5,702 still cannot be set without overlapping, so a
// phone needs a step or two more zoom for the densest coasts (tests/map.labels.spec.ts).
//
// Until row 94 (2026-09-14) a port below the band was NOT DRAWN. The owner: *"all the ports in
// the game when i zoom out, it can be a dot, then once zoomed in i will be able to see the
// marker"* — so a port below the band is a DOT now, and these bands are the ladder it climbs
// to become the marker (`portMarks`, ./chartModel.ts). The counts are the real ones: 35 ports at
// tier 5, 79 at tier 3, the rest at tier 2. YOUR ports are full at every zoom — an anchorage or a
// destination wears its mark whatever size it is, because it is the reason the tab was opened.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** The widest span at which EVERY tier wears its full mark and asks for its name (2026-11-15; it was
 *  `ALL_NAMES_SPAN`, the owner's 47 %, which stays the readout's figure for row 193). */
export const ALL_NAMES_FULL_SPAN = 45

/** Span (degrees of longitude on screen) → the smallest `size_tier` that earns its FULL mark at
 *  it (below: a dot). Ordered tightest first; the first row whose `maxSpanX` covers the view wins.
 *
 *  2026-11-15 (the owner: *"when i zoom out, the details of the map disappears, make it so that it
 *  stays as long as possible"*), the rungs pushed out: every tier full to 45° (was `ALL_NAMES_SPAN`,
 *  ~28°), the middling tier 3 full at EVERY span (was to 45°; the great tier 5 alone beyond). With
 *  `LABEL_SPAN_LIMIT` gone, being full is what lets a harbour ask for its name, and the planner hides
 *  the ones that do not fit: past a coast's zoom an unnamed full harbour is a quiet dot
 *  (./chartModel.ts `quietHarbours`), and past `DOT_SPAN_DEG` every harbour is its dot and light
 *  whatever its band. The small tiers stay dots (with their lights) beyond 45°: a phone holding an
 *  ocean has no room for their names, and their lights are the picture there. */
export const PORT_TIER_BANDS: readonly { readonly maxSpanX: number; readonly minTier: number }[] = [
  { maxSpanX: ALL_NAMES_FULL_SPAN, minTier: 1 },
  { maxSpanX: Infinity, minTier: 3 },
]

/** The smallest port drawn FULL at this zoom; smaller ones are dots (row 94). */
export function minTierForSpan(spanX: number): number {
  for (const band of PORT_TIER_BANDS) if (spanX <= band.maxSpanX) return band.minTier
  return PORT_TIER_BANDS[PORT_TIER_BANDS.length - 1].minTier
}

/**
 * A GREAT HARBOUR (row 90): the tier that wears a ring round its mark and asks for its name at
 * EVERY zoom, the globe included. The same column and the same top band as `PORT_TIER_BANDS`
 * — the 35 ports the world view already draws are the 35 it now also names and rings — so this
 * is the existing rule made visible, not a second idea of importance.
 */
export const GREAT_PORT_TIER = 5

/**
 * WHERE THE SEAS ARE NAMED (row 90). An OCEAN's name is set at every zoom; a SEA's only once the
 * frame is this narrow, so the globe carries six words and a coast carries the waters around it.
 * 110 UNTIL 2026-11-15, NOW NO LIMIT (the owner's "stays as long as possible"): a sea's name is
 * asked for at every zoom, at the lowest priority, so it is set only on water no place's name wants.
 */
export const SEA_NAME_SPAN_LIMIT = Number.POSITIVE_INFINITY


/**
 * THE FLOOR ON THE OPENING FRAME, in degrees of longitude.
 *
 * A brand-new house is one Barca lying at Lisboa (§K.1) — ONE point. Framing one point gives a
 * degenerate box, which `clampView` then opens to MIN_SPAN_X: 1.5°, a harbour approach, on which
 * the player sees their own quay and no water, no neighbour and nowhere to go. 12° is about 700 nm
 * across — Lisboa with Porto, Cádiz, Sevilla and the Straits on one sheet, which is the first
 * voyage the game is asking for. It only ever WIDENS a frame; fleets spread wider keep their own.
 */
export const OPENING_MIN_SPAN_DEG = 12

/**
 * The width below which the chart is treated as a phone rather than a small desktop.
 *
 * Matches Tailwind's `sm` breakpoint, which is where the design system already switches (the nav
 * bar goes from 4×2 to 8×1 at the same point), so the map does not introduce a second idea of
 * "narrow". Below it the fleet list opens folded and the panels shrink to fit their content: a
 * corner panel that covers 60% of a 390×844 screen is not a corner panel.
 */
export const COMPACT_WIDTH_PX = 640

/**
 * THE CAPTION BAR'S BAND — one height, two consumers, and no guessing between them.
 *
 * The permanent caption (time scale · read age — the "view only · orders on Command" span between
 * them was deleted 2026-08-23 with the behaviour it described) runs the full width of the chart's
 * bottom edge, so anything anchored to a bottom CORNER has to clear it. That clearance used to be
 * guessed twice, and differently: the detail panel carried a magic `bottom-11` while the
 * coastline-unavailable note carried `bottom-9`, and the bar itself was whatever its padding made
 * it — so neither number was right, only slack. Now the bar IS `barClass` tall and the chrome
 * layer stops `clearClass` short of the bottom edge, which makes them the same fact stated once.
 *
 * They are literal Tailwind classes rather than a computed number because the JIT scanner reads
 * source text: a class assembled at runtime is a class that never reaches the stylesheet.
 */
export const CHART_CAPTION = { barClass: 'h-8', clearClass: 'bottom-8' } as const

/**
 * How much bigger than its contents a view is allowed to be before the frame is judged wasteful.
 *
 * MEASURED, at 390×844. The ports of a working house are a wide east–west strip and a phone
 * is a tall narrow rectangle, so fitting the strip without distortion forces the view to grow in
 * LATITUDE until the aspect matches — and the screenshot showed the result: a chart running from
 * Norway to Sierra Leone with every port squeezed into a band across the middle and the bottom
 * half empty Sahara. The arithmetic:
 *
 *   all your things (24.4° × 16.3°) on a phone → view 30.2° × 65.4°  = 4.0× over-covered
 *   what is moving  (11.6° ×  9.7°) on a phone → view 14.4° × 31.1°  = 3.2× over-covered
 *   all your things (24.4° × 16.3°) on a desktop → view 32.3° × 20.2° = 1.3× over-covered
 *
 * A limit of 2.2 therefore falls back to the action on a phone (halving the span, so everything is
 * ~2× larger) and changes NOTHING on a desktop, where the wide frame was already right.
 */
export const OVER_COVERAGE_LIMIT = 2.2

/** The padding `fitView` and `openingBounds` agree on. */
export const FIT_PADDING = 0.12

/** How many times larger than `bounds` the fitted view would be, on its worst axis. */
function overCoverage(bounds: GeoBounds, aspect: number): number {
  const box = fitToViewBox(bounds, aspect, FIT_PADDING)
  const contentWidth = Math.max(bounds.maxLon - bounds.minLon, 0.05)
  const contentHeight = Math.max(bounds.maxLat - bounds.minLat, 0.05)
  return Math.max(box.width / contentWidth, box.height / contentHeight)
}

/** Widen a rectangle about its centre until it is at least `minSpan` across (and half that tall,
 *  which is the same ground north–south). Never narrows one. */
function atLeast(bounds: GeoBounds, minSpan: number): GeoBounds {
  const growX = Math.max(0, minSpan - (bounds.maxLon - bounds.minLon)) / 2
  const growY = Math.max(0, minSpan / 2 - (bounds.maxLat - bounds.minLat)) / 2
  return {
    minLon: bounds.minLon - growX,
    maxLon: bounds.maxLon + growX,
    minLat: bounds.minLat - growY,
    maxLat: bounds.maxLat + growY,
  }
}

/**
 * A FRAME WITH NO LAND IN IT IS NOT A CHART — the opening view's last rule.
 *
 * ── THE DEFECT (found in a browser drive of production, 2026-08-25) ────────────────────────────
 * The Map tab opened on the player's fleet and showed **a featureless dark field with a handful of
 * floating port names on it** — no coastline, nothing separating sea from shore. The map was fine:
 * two presses of zoom-out drew Iberia, France and Britain correctly. The OPENING VIEW was wrong,
 * and it is the first thing a player sees on the tab.
 *
 * It was reachable by construction, not by accident. `atLeast` guarantees the frame is 12° across;
 * it guarantees nothing about what is IN it, and free-coordinate anchoring (0039, OWNER_REQUESTS
 * row 42) puts fleets in open water on purpose. A fleet riding at anchor in the middle of an ocean
 * therefore opened on 12° of water — a correct frame of nothing. In a game whose one spatial law
 * is *"i don't want the fleet to ever touch land"* (row 41), the screen that exists to show where
 * the water is opened showing nothing else.
 *
 * ── HOW LAND IS FOUND WITHOUT THE COASTLINE ───────────────────────────────────────────────────
 * The coast is FETCHED (280 KB, ./useCoastline.ts) and arrives after the frame is already fixed at
 * mount, so the frame cannot wait on it and must not: a backdrop may never be what makes the map
 * wait. It does not have to. **A harbour is where land meets water** — 214 of them are in the
 * snapshot the chart already holds, and they are already this function's `world` argument. So the
 * frame widens, about its own centre and keeping its own shape, until the nearest harbour is on
 * it. One harbour on the sheet is one coast on the sheet.
 *
 * ── MID-OCEAN, WHICH IS THE CASE THAT MADE THE RULE ───────────────────────────────────────────
 * Whatever it costs. A fleet anchored in the middle of the Pacific opens on a frame wide enough to
 * reach the nearest harbour, which may be an ocean across — and that IS the honest picture of
 * where she is. `clampView` caps it at the world, so the worst case is the globe, which is a map.
 * The alternative — a tight frame of empty water — is the defect this rule exists to remove.
 *
 * It only ever WIDENS, exactly like `atLeast`, so no frame that already held a coast is moved.
 */
function withCoastInView(bounds: GeoBounds, world: readonly LatLon[]): GeoBounds {
  const cx = (bounds.minLon + bounds.maxLon) / 2
  const cy = (bounds.minLat + bounds.maxLat) / 2
  const halfX = (bounds.maxLon - bounds.minLon) / 2
  const halfY = (bounds.maxLat - bounds.minLat) / 2
  if (world.length === 0 || halfX <= 0 || halfY <= 0) return bounds

  // The CHEAPEST harbour to reach: the one needing the least growth, measured in frames rather
  // than in degrees — a port 5° north of a tall frame is nearer to being on it than one 5° east
  // of a narrow one, and it is the frame that has to grow, not the crow that has to fly.
  let growth = Infinity
  for (const p of world) {
    const overX = Math.abs(p.lon - cx) / halfX
    const overY = Math.abs(p.lat - cy) / halfY
    const over = Math.max(overX, overY)
    if (over <= 1) return bounds // a harbour is already in frame; nothing to do
    if (over < growth) growth = over
  }
  if (!Number.isFinite(growth)) return bounds

  // Grown uniformly, so the frame keeps the shape `atLeast` and the glass gave it and the chosen
  // harbour lands exactly on the edge — where `fitView`'s own FIT_PADDING then brings it inside.
  // No second padding is invented here.
  return {
    minLon: cx - halfX * growth,
    maxLon: cx + halfX * growth,
    minLat: cy - halfY * growth,
    maxLat: cy + halfY * growth,
  }
}

/**
 * THE OPENING FRAME — WHAT THE PLAYER HAS, not the globe, and never a frame of empty water.
 *
 * Everything of yours if the surface can hold it without drowning it in empty water; otherwise
 * just what is moving. Aspect-aware on purpose: the same port set is a good frame on a laptop and a
 * bad one on a phone, and the difference is the shape of the glass, not the data.
 *
 * With 214 ports in the table this is the difference between opening on your own water and opening
 * on the whole Earth. `everything` and `motion` come from ChartModel (focusPoints / motionPoints);
 * `world` is every harbour there is. It has TWO uses and they are the same fact — a harbour is a
 * place on the coast: it is the frame of last resort when nothing of yours exists to frame, and it
 * is the LAND REFERENCE that `withCoastInView` widens the chosen frame onto.
 */
export function openingBounds(
  everything: readonly LatLon[],
  motion: readonly LatLon[],
  world: readonly LatLon[],
  aspect: number,
): GeoBounds {
  const mine = boundsOf(everything)
  if (!mine) return boundsOf(world) ?? WORLD_BOUNDS
  const wide = atLeast(mine, OPENING_MIN_SPAN_DEG)
  if (overCoverage(wide, aspect) <= OVER_COVERAGE_LIMIT) return withCoastInView(wide, world)
  const moving = boundsOf(motion)
  return withCoastInView(moving ? atLeast(moving, OPENING_MIN_SPAN_DEG) : wide, world)
}
