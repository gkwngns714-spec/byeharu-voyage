import { useMemo, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { Icon } from '../components/ui'
import {
  boundsOf,
  CHART_WIDTH,
  fitToViewBox,
  project,
  sheetCopies,
  unproject,
  WORLD_BOUNDS,
  type LatLon,
  type GeoBounds,
  type ViewBox,
} from '../lib/geo'
import type { ChartModel } from './chartModel'
import type { CoastlineData } from './coastlineBuild'
import { CoastlineLayer } from './CoastlineLayer'
import { GLYPH, shipPath, trianglePath } from './glyphs'
import type { MapPort } from './mapTypes'
import type { MapSquares } from './squares'
import { SquaresLayer } from './SquaresLayer'
import { MINIMAP_ASPECT, minimapWidth, setMinimapPrefs, useMinimapPrefs } from './minimapPrefs'
import { CHART_CHROME } from './useChartSurface'
import { useElementSize } from './useElementSize'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE MINIMAP — the whole world at a glance: your fleets on it, and the window the main chart is
// looking through.
//
// The owner, 2026-08-23: *"in map - make a small miniturized map at the corner of the map, that
// shows where my fleets are in color + symbol."* The main chart shows one region at a time; a
// fleet outside its frame is a fleet the screen says nothing about. This inset never pans and
// never zooms — showing ALL of it, always, is its entire job.
//
// ── §7B, ANSWERED BEFORE IT WAS WRITTEN ────────────────────────────────────────────────────────
// WHAT IT IS   one concept: a LOCATOR — a fixed world-wide frame with three kinds of ink on it:
//              the coast, your fleets, and the main chart's current window.
// WHERE        src/chart, because every line of it is the chart's own vocabulary — `project`,
//              the ChartModel's fleets, `CoastlineLayer`, the GLYPH metrics, `fitToViewBox` —
//              and a screen may not reach past the entrance for any of those.
// SECOND CALLER  none is plausible, and that is a decision, not an omission: the only other chart
//              surface, `SmallChart`, already re-frames itself onto the order being composed —
//              it IS a locator for the order — and an inset inside a 3/2 card would land below
//              legibility. A future second full-tab chart would mount this as MapScreen does:
//              everything it needs arrives as a parameter.
// WRONG SHAPE  a second chart: its own camera, its own port list, its own projection, its own
//              glyph language. None exist here — the frame is computed (never stored, never
//              steered), no port mark is drawn at all, the projection is `lib/geo`'s, and the
//              fleet marks are §E.5's own two symbols.
//
// ── WHY IT COMPOSES THE CHART'S PARTS AND NOT `ChartCanvas` WHOLE ──────────────────────────────
// `ChartCanvas` at a world frame was the first design, and it fails on a MEASURED fact: at the
// world span the density rules draw the 35 great ports, and on a 144 px inset 30 of those 35
// marks have a neighbour under 5 px away — 16 of them inside a 20×13 px patch of Europe. That is
// a blob of ink, not an instrument. The density rules (`PORT_TIER_BANDS`, `LABEL_SPAN_LIMIT`) are
// keyed on SPAN because they were tuned for a full-tab sheet; a 144 px surface is a regime they
// never met, and the honest answer there is that NO port mark survives. So the minimap draws the
// three things its question needs — coast, fleets, window — from the same modules the big chart
// draws them with, and nothing else.
//
// ── THE TWO STATES OF A FLEET, IN THE CHART'S OWN LANGUAGE ─────────────────────────────────────
// Colour AND symbol, both taken from the main chart rather than minted here (the rarity work
// landed the same both-channels rule: colour alone fails a colourblind player and a greyscale
// screenshot):
//   at anchor   the filled brass triangle — §E.5's "a fleet at anchor IS the loud port mark"
//   at sea      the brass dot in its sea-coloured halo — FleetsLayer's own mark
// Both are `fill-accent` because brass already means "yours" on the sheet; a new hue would be a
// second answer to a question the chart has answered. Docked fleets converging on one harbour
// draw one overlapping mark at this scale, and that is honest: they ARE in one place, and the
// main chart is the instrument that separates them.
//
// ── IT IS TAPPABLE, AND WHY THAT IS SAFE ───────────────────────────────────────────────────────
// A tap hands the tapped place to the caller (`onJump`), and MapScreen wires that to
// `surface.centreOn` — the ONE existing camera move. Nothing appears, vanishes or resizes: only
// the main chart's viewBox moves, which docs/OWNER_REQUESTS.md row 32 records as NOT a
// restructure. It is also the one minimap behaviour players of the reference game consistently
// praise (docs/UI_DIRECTION.md §3a: "tap the minimap → he walks there"). The whole inset is the
// target (well over 44 px); there is no smaller control inside it. Keyboard reach is unharmed:
// everything a jump reaches is also reachable from the fleet list and the find control, which is
// the same decision MapScreen's header records for the chart's own pan.
//
// ── WHAT IT DELIBERATELY DOES NOT DO ───────────────────────────────────────────────────────────
// No pan, no zoom, no selection, no labels, no lanes, no destination rings, no port marks. Every
// one of those is the main chart's job, done properly there. And it invents no number: fleet
// positions are the model's (`voyage.position`, the server's closed form, copied), the frame is
// `fitToViewBox` over the port table's own bounds, and the window is the surface's real viewBox.
//
// ── ITS SIZE AND ITS FOLD ARE THE PLAYER'S (owner, 2026-11-14) ─────────────────────────────────
// *"enable me to change the size of the minimap, and fold"*. A grip on its top-right corner is
// dragged (mouse or finger; the arrow keys too) to make it larger or smaller in its one shape; a
// button on its top-left folds it to a tab in the same corner, and the tab unfolds it. Both are
// kept in this browser (./minimapPrefs.ts). The grip and the buttons sit INSIDE the chrome root,
// so a drag on the grip is never a pan of the chart, and they are not the inset itself, so it is
// never a jump either. The header's "nothing resizes" above is about a TAP: that still holds.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** One arrow key on the grip. */
const KEY_STEP_PX = 16

/** A corner control: a 32 px target with a small plate drawn in its corner. */
const CONTROL = 'absolute top-0 flex h-8 w-8 touch-none select-none p-0.5 text-ink-muted hover:text-ink'
const PLATE = 'flex h-5 w-5 items-center justify-center rounded-sm bg-surface/85'

/** Breathing room around the world frame — enough that a mark on the outermost harbour
 *  (Arkhangelsk, 78°N) is not clipped by the inset's edge. */
const FRAME_PADDING = 0.05

/** Fleet marks at 0.8× the main chart's metrics. MEASURED on the 144 px inset: at 1.0× the at-sea
 *  halo is 16 px — 11% of the inset's width — which reads as a badge, not a position. At 0.8× the
 *  triangle is 8 px and the halo 12.8 px: still unmissable, no longer shouting. */
const MARK_SCALE = 0.8

/** The window rectangle never draws smaller than this on the glass. At the chart's tightest zoom
 *  (1.5° of a ~325° frame) the true rectangle is under 0.7 px — invisible, which turns the
 *  instrument back into a picture. A 6 px floor keeps it a mark; the centre stays true. */
const VIEWPORT_MIN_PX = 6

export function Minimap({
  model,
  ports,
  coast,
  viewport,
  onJump,
  ariaLabel,
  glass,
  words,
  squares = null,
  limit = null,
}: {
  /** The SAME model the main chart draws — one classification of docked/at-sea, never a second. */
  model: ChartModel
  /** The whole port table, used ONLY to bound the world frame. No port mark is drawn (see header). */
  ports: readonly MapPort[]
  /** The one backdrop, or null while it loads or when it failed — the inset works without it. */
  coast: CoastlineData | null
  /** Where the main chart is currently looking. Null before the surface is measured. */
  viewport: ViewBox | null
  /** The tapped place — the caller's one camera move (`surface.centreOn`). Omit for an inert inset. */
  onJump?: (at: LatLon) => void
  ariaLabel: string
  /** The chart's glass in CSS px: what bounds how large the player may drag it. */
  glass: { width: number; height: number }
  /** The controls' accessible names, in the viewer's language (the caller owns the dictionary). */
  words: { fold: string; open: string; size: string }
  /** 0570 (owner row 413): the map in squares (./squares.ts) and the box the main chart is locked to. Lit, the inset frames that
   *  box (not the port table) and draws the closed squares in it dark, as the main chart does. Null: the inset as it was. */
  squares?: MapSquares | null
  limit?: GeoBounds | null
}) {
  const ref = useRef<HTMLDivElement>(null)
  const size = useElementSize(ref)
  const prefs = useMinimapPrefs()
  const width = minimapWidth(prefs, glass.width, glass.height)
  /** A grip drag in progress: where the inset's fixed bottom-left corner is, and how far inside the
   *  inset's top-right corner the press landed. */
  const drag = useRef<{ left: number; bottom: number; dx: number; dy: number; from: number } | null>(null)

  const gripDown = (event: PointerEvent<HTMLButtonElement>) => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { left: rect.left, bottom: rect.bottom, dx: rect.right - event.clientX, dy: event.clientY - rect.top, from: rect.width }
  }
  const gripMove = (event: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d) return
    // The corner follows the pointer; of the two widths the pointer asks for (by its x, by its y), the one
    // that moved further from where the drag began is the one meant.
    const byX = event.clientX + d.dx - d.left
    const byY = (d.bottom - event.clientY + d.dy) * MINIMAP_ASPECT
    const want = Math.abs(byX - d.from) >= Math.abs(byY - d.from) ? byX : byY
    setMinimapPrefs({ width: minimapWidth({ width: want, folded: null }, glass.width, glass.height) })
  }
  const gripUp = () => {
    drag.current = null
  }
  const gripKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.key === 'ArrowUp' || event.key === 'ArrowRight' ? KEY_STEP_PX : event.key === 'ArrowDown' || event.key === 'ArrowLeft' ? -KEY_STEP_PX : 0
    if (step === 0) return
    event.preventDefault()
    setMinimapPrefs({ width: minimapWidth({ width: width + step, folded: null }, glass.width, glass.height) })
  }

  // The WORLD frame: the port table's own bounds, fitted once to the inset's glass. A function of
  // the world, so it never moves — the fixity is the point.
  const bounds = useMemo(() => limit ?? boundsOf(ports) ?? WORLD_BOUNDS, [limit, ports])
  const measured = size.width > 0 && size.height > 0
  const box = useMemo(
    () => (measured ? fitToViewBox(bounds, size.width / size.height, FRAME_PADDING) : null),
    [measured, bounds, size.width, size.height],
  )
  const unitsPerPx = box && measured ? box.width / size.width : 1
  const px = (n: number) => n * unitsPerPx * MARK_SCALE

  // The window, floored to stay visible (see VIEWPORT_MIN_PX). Drawn from the surface's true
  // viewBox — the same box the main chart is rendering this frame, not a copy of its state.
  // ONCE PER COPY OF THE SHEET IT TOUCHES (2026-10-14, the continuous chart): a view panned past
  // the antimeridian runs from, say, 170° to 200°, and on this one-copy inset that is a rectangle
  // at the right edge AND the rest of it at the left — `sheetCopies` (src/lib/geo), composed.
  const windowRects = useMemo(() => {
    if (!viewport || !box) return null
    const minUnits = VIEWPORT_MIN_PX * unitsPerPx
    const width = Math.max(viewport.width, minUnits)
    const height = Math.max(viewport.height, minUnits)
    const x = viewport.x + viewport.width / 2 - width / 2
    const y = viewport.y + viewport.height / 2 - height / 2
    return sheetCopies({ x, width }).map((k) => ({ k, x: x - k * CHART_WIDTH, y, width, height }))
  }, [viewport, box, unitsPerPx])

  const jump = (event: MouseEvent<HTMLDivElement>) => {
    // the picture is pointer-transparent, so a press on the inset lands on the root; one on the grip or the
    // fold button does not, and is theirs alone
    if (event.target !== event.currentTarget) return
    if (!onJump || !box) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    onJump(
      unproject({
        x: box.x + ((event.clientX - rect.left) / rect.width) * box.width,
        y: box.y + ((event.clientY - rect.top) / rect.height) * box.height,
      }),
    )
  }

  // FOLDED: a tab in the same corner, and nothing else. It is chrome like the inset it stands for.
  if (prefs.folded === true) {
    return (
      <button
        type="button"
        {...CHART_CHROME}
        onClick={() => setMinimapPrefs({ folded: false })}
        aria-label={words.open}
        aria-expanded={false}
        data-testid="map-minimap-tab"
        className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-sm border border-edge bg-surface/90 text-ink-muted hover:text-ink"
      >
        <Icon name="chart" size={18} />
      </button>
    )
  }

  return (
    <div
      ref={ref}
      // CHART_CHROME does two jobs at once, both load-bearing: a press here never pans the chart
      // underneath, and `useChromeBoxes` measures this box into `keepOut`, so a port's name is
      // never printed under the inset (the Saint-Malo defect's fix, applied by marker rather than
      // re-stated). `bg-chart-sea` paints the frame before the box is measured, exactly as the
      // big chart's `.bv-sea` does.
      {...CHART_CHROME}
      onClick={jump}
      className={`pointer-events-auto relative overflow-hidden rounded-sm border border-edge bg-chart-sea ${onJump ? 'cursor-pointer' : ''}`}
      style={{ width, height: Math.round(width / MINIMAP_ASPECT) }}
      data-testid="map-minimap"
    >
      {box && (
        <svg
          viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
          role="img"
          aria-label={ariaLabel}
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <rect
            x={box.x}
            y={box.y}
            width={box.width}
            height={box.height}
            className="fill-chart-sea"
          />
          {/* A coast, not a picture: no shallows and no relief at 144 px (CoastlineLayer's header). */}
          <CoastlineLayer coast={coast} relief={false} />

          {/* 0570: the closed squares, dark, under the window */}
          {squares && <SquaresLayer squares={squares} box={box} unitsPerPx={unitsPerPx} closedWord="" lock={false} />}

          {/* THE WINDOW — what turns a picture into an instrument. Parchment ink, because it is
              information about the VIEW, and brass on this sheet already means "yours". */}
          {windowRects?.map((w) => (
            <rect
              key={w.k}
              x={w.x}
              y={w.y}
              width={w.width}
              height={w.height}
              className="fill-ink/10 stroke-ink/80"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
              data-testid="minimap-window"
              data-sheet-copy={w.k}
            />
          ))}

          {/* THE FLEETS — §E.5's two symbols, in §E.5's one colour (see header). */}
          <g data-testid="minimap-fleets">
            {model.fleets.map((f) => {
              const { x, y } = project(f.at)
              return f.dockedAtCode !== null ? (
                <path
                  key={f.fleet.id}
                  d={trianglePath(x, y, px(GLYPH.loudPortHalfWidth), px(GLYPH.loudPortHeight))}
                  className="fill-accent stroke-chart-sea"
                  strokeWidth={GLYPH.glyphStroke}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              ) : (
                <g key={f.fleet.id}>
                  <circle
                    cx={x}
                    cy={y}
                    r={px(GLYPH.fleetHaloRadius)}
                    className="fill-chart-sea/70 stroke-accent/40"
                    strokeWidth={GLYPH.glyphStroke}
                    vectorEffect="non-scaling-stroke"
                  />
                  {/* The SAME hull the main chart draws (row 90), at the inset's mark scale, turned
                      to the same served heading — one path, every fleet, every surface. */}
                  <path
                    d={shipPath(GLYPH.shipHalfLength)}
                    transform={`translate(${x} ${y}) rotate(${f.heading ?? 0}) scale(${unitsPerPx * MARK_SCALE})`}
                    className="fill-accent"
                  />
                </g>
              )
            })}
          </g>
        </svg>
      )}
      <button
        type="button"
        onClick={() => setMinimapPrefs({ folded: true })}
        aria-label={words.fold}
        aria-expanded={true}
        data-testid="map-minimap-fold"
        className={`${CONTROL} left-0 items-start justify-start`}
      >
        <span className={PLATE}>
          <Icon name="minus" size={14} />
        </span>
      </button>
      <button
        type="button"
        onPointerDown={gripDown}
        onPointerMove={gripMove}
        onPointerUp={gripUp}
        onPointerCancel={gripUp}
        onKeyDown={gripKey}
        aria-label={words.size}
        data-testid="map-minimap-grip"
        className={`${CONTROL} right-0 cursor-nesw-resize items-start justify-end`}
      >
        <span className={PLATE}>
          <Icon name="resize" size={14} />
        </span>
      </button>
    </div>
  )
}
