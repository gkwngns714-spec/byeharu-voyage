import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'
import { detentHeight, nearestDetent, stepDetent, TRAY_PEEK, type TrayDetent } from './trayDetents'
import { scrollRegionClass, trayDockPageClass, traySideEdgeClass, traySideNextClass } from './screenLayout'
import { InTray, useTraySlot } from './trayContext'
import { useWide } from './useWide'
import { useBackLayer } from './useBackLayer'
import { useT } from '../../lib/i18n'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE TRAY — the load-bearing primitive of the whole direction
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// EVERY "unfold under the press" in this game becomes this: the quantity step, the passage check,
// the queue, a fleet's detail, a port's detail on the map, a captain's entry, a refusal's fixes.
// It retires `OverlayPanel`+`MapPanel` in the bottom slot, the `Explain`/`ExplainPanel` disclosure
// (long text opens a tray), the inline `GoodDetail` fold and `sailConfirm`, and — with them — the
// row arithmetic that existed only to place a fold safely: `inRowsOf`, `useTileCols`, `tileLayout`.
//
// ── THE OWNER'S RULE, WHICH THIS EXISTS TO KEEP ABSOLUTELY ─────────────────────────────────────
// Said three times, and built backwards twice (docs/OWNER_REQUESTS.md rows 6, 15, 25, 28, 45):
//
//     "when pressing sail, stop folding the sail … don't restruct anything."
//     "Pressing a control SELECTS. It never collapses, re-flows, replaces or destroys the surface
//      it was pressed on."
//
// A DOCKED TRAY KEEPS THAT BY CONSTRUCTION RATHER THAN BY CARE. It is `position: fixed`, so it is
// not in the grid's flow, so opening it cannot move a single tile — not the pressed tile, not its
// row-mate, not the tile above. The old answer (insert the fold after the whole row) needed to
// KNOW where a row ended, which is why the column count was computed in JavaScript in three
// places. This answer needs to know nothing. tests/primitives.geometry.spec.ts records every
// tile's offset, opens a tray, and requires the offsets to be identical.
//
// There is deliberately NO SCRIM. A scrim would say "the world behind is disabled", and it is not:
// the whole point of a peek is that you can tap the next good, or the next port, with the tray
// standing. It also means the tray can never intercept a gesture meant for the chart.
//
// ── `inline` IS THE OTHER ANSWER TO THE SAME RULE, AND IT IS BUILT ─────────────────────────────
// §7 states the open question honestly: the tray keeps the second half of the owner's rule
// absolutely, and changes the first half from *inline under the row* to *docked at the bottom
// edge*. The owner has not chosen. So both are here, as one component and one detent ladder:
//   · `mode="docked"` — `fixed` at the bottom edge of the glass. Nothing reflows, ever.
//   · `mode="inline"` — in flow, immediately after whatever the caller placed it after. What is
//     BELOW it moves down (that is what an unfold IS); nothing at or above it moves, which is the
//     half of the rule that was ever really at stake.
// The plan survives either answer because every screen composes `<Tray>` and passes a mode.
//
// ── DETENTS ────────────────────────────────────────────────────────────────────────────────────
// peek 96px · half 50% · full 100%, and the arithmetic is `trayDetents.ts` so it can be read and
// snapped to without a browser. The height is set in CSS units (`96px` / `50dvh` / `100dvh`) so
// the tray is correct before JavaScript measures anything and stays correct through a rotation;
// the JS mirror is used only while a finger is actually on the handle.
//
// ── CONTROLLED, WITH ONE PIECE OF STATE ────────────────────────────────────────────────────────
// `detent` and `onDetentChange`, and `closed` renders nothing. Not `open` + `detent`: two flags
// for one state is how a sheet ends up open at zero height, and this component is going to be
// mounted from nine screens.
//
// ── MOTION AND REACH ───────────────────────────────────────────────────────────────────────────
// The rise is `--duration-sheet` on `--ease-sheet` (240ms, §4.6), which `prefers-reduced-motion`
// already collapses to 0ms at the bottom of src/index.css — so there is no media query here and
// nothing to keep in step. The handle, the close button and the pinned action all clear 44px.

export type { TrayDetent } from './trayDetents'

/** Where a tray stands. 'side-next' slides out beside an open 'side' panel (the map's drill-down).
 *  'pane' fills a pane its caller already laid out (the COMMAND desk's ticket column, 2026-10-18): in
 *  flow, its parent's full height, no handle and no shadow — the pane is the slot, the tray its content.
 *  'fold' (renewal slice 2, the owner's law 4: HQ opens in place): in flow where the caller placed it, as tall as what it holds (no
 *  detents, no handle, no scroll box of its own), one step on the history (Back and Escape fold it), its ✕ kept. HQ's door folds use it. */
export type TrayMode = 'docked' | 'inline' | 'side' | 'side-next' | 'pane' | 'fold'

const HEIGHT: Record<Exclude<TrayDetent, 'closed'>, string> = {
  peek: `${TRAY_PEEK}px`,
  half: '50dvh',
  full: '100dvh',
}

export function Tray({
  detent,
  onDetentChange,
  title,
  mode: asked = 'docked',
  action,
  dismissible = true,
  over = false,
  children,
  className = '',
  ...rest
}: {
  detent: TrayDetent
  onDetentChange: (next: TrayDetent) => void
  /** What was tapped. `t-title`, one line, never a sentence. */
  title: ReactNode
  /** 'side' — the slide-in panel at the WINDOW's right edge, at every width (traySideEdgeClass): the map's, and the HQ's Investors drawer. */
  mode?: TrayMode
  /** The ONE primary button, pinned to the bottom edge and never inside the scroll. */
  action?: ReactNode
  /** False for a tray that is a FIXTURE of its slot rather than an answer to a tap — the basket
   *  panel beside the column on a wide glass (ManifestPanel.tsx), which has nothing to close to.
   *  The ✕ is not drawn; the caller still receives `'closed'` from a drag or the keyboard. */
  dismissible?: boolean
  /** A tray opened FROM a tray (the news card a chart's dot opens): it stands one layer over every other tray, under the toasts.
   *  Without it the card of a dot pressed in the map's good panel (a phone's `side-next`, z-50) opened behind that panel. */
  over?: boolean
  children?: ReactNode
  className?: string
} & { 'data-testid'?: string }) {
  const t = useT()
  // While a finger is on the handle the height is a number of pixels and the transition is off;
  // the rest of the time it is one of the three CSS stops above.
  const [dragHeight, setDragHeight] = useState<number | null>(null)
  const drag = useRef<{ startY: number; startHeight: number } | null>(null)
  // A SIDE PANEL SLIDES BACK OUT BEFORE IT IS GONE (owner, 2026-11-05): a close asks for the exit first and reports 'closed' when it ends.
  // THE END IS A CLOCK OF THE SLIDE'S OWN LENGTH, read off the element so index.css stays the one place it is set, and never the
  // `animationend` event: the slide is a picture of the close, not a condition of it. No animation means 0 ms, and the tray still goes.
  // While leaving it takes no tap (`pointer-events-none` below): what is under it answers, so the tap lands on the chart.
  const [leaving, setLeaving] = useState(false)
  const element = useRef<HTMLElement>(null)
  const report = useRef(onDetentChange)
  useEffect(() => {
    report.current = onDetentChange
  })
  useEffect(() => {
    if (!leaving) return
    const slide = element.current ? parseFloat(getComputedStyle(element.current).animationDuration) * 1000 : 0
    const end = window.setTimeout(() => {
      setLeaving(false)
      report.current('closed')
    }, slide || 0)
    return () => window.clearTimeout(end)
  }, [leaving])
  // ON A WIDE GLASS A DOCKED TRAY IS A SIDE PANEL (screenLayout.ts, "THE PAGE": the page-level dock, the side column's own x and width): it stands
  // beside the column at full height, so the detent ladder — a bottom-edge idea — does not apply.
  // `detent` still says open or closed; the height is the panel's.
  const wide = useWide()
  // INSIDE THE COMMAND DESK, ON A WIDE GLASS, a docked tray is not a side panel over the glass: it
  // stands in the desk's right pane, as a pane (trayContext.ts — the owner, 2026-10-19: "no pop ups or
  // no new screen"). Only `docked` is redirected; a mode the caller named is kept.
  const slot = useTraySlot()
  const slotted = slot !== null && asked === 'docked'
  const mode: TrayMode = slotted ? 'pane' : asked
  const side = mode === 'side' || mode === 'side-next' || mode === 'pane' || mode === 'fold' || (wide && mode === 'docked')
  const fold = mode === 'fold'
  // a fold is one step on the history while it stands: Back, Escape and its ✕ take that step, and the close follows
  const foldBack = useBackLayer(() => report.current('closed'), fold && detent !== 'closed')

  if (detent === 'closed') return null

  const isSidePanel = mode === 'side' || mode === 'side-next'
  const close = () => (fold ? foldBack() : change('closed'))
  const change = (next: TrayDetent) => {
    if (next === 'closed' && isSidePanel && !leaving) setLeaving(true)
    else if (!leaving) onDetentChange(next)
  }

  const container = () =>
    mode === 'docked' ? window.innerHeight : document.documentElement.clientHeight

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { startY: e.clientY, startHeight: detentHeight(detent, container()) }
    setDragHeight(detentHeight(detent, container()))
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag.current) return
    const h = drag.current.startHeight + (drag.current.startY - e.clientY)
    setDragHeight(Math.max(0, Math.min(container(), h)))
  }
  const onPointerUp = () => {
    if (!drag.current) return
    const landed = nearestDetent(dragHeight ?? drag.current.startHeight, container())
    drag.current = null
    setDragHeight(null)
    if (landed !== detent) change(landed)
  }

  const height = side ? undefined : dragHeight !== null ? `${dragHeight}px` : HEIGHT[detent]

  const tray = (
    // WHAT STANDS IN A TRAY STEPS UP ONE TONE (trayContext.ts): a tile or a grouped section on
    // this `surface` is `surface-2`, so it has a shape.
    <InTray.Provider value={true}>
    <section
      ref={element}
      // A pane (the desk's slot, the desk's ticket pane) is a region of the page, not a dialog over it.
      role={mode === 'pane' || fold ? 'region' : 'dialog'}
      aria-modal={mode === 'pane' || fold ? undefined : false}
      data-tray-slotted={slotted ? '' : undefined}
      aria-label={typeof title === 'string' ? title : undefined}
      data-tray-mode={mode}
      data-tray-detent={detent}
      style={{ height, transitionDuration: dragHeight !== null ? '0ms' : undefined }}
      className={[
        // THE LAYER ORDER OF THE TWO SIDE PANELS, the one place it is decided. From `lg` the second
        // panel ('side-next') stands to the first's LEFT and one layer UNDER it, so it slides out
        // from under the first's edge (traySideNextClass, `lg:bv-slide-out-left`). Below `lg`
        // BOTH cover the whole width at the same right edge (traySideEdgeClass /
        // traySideNextClass), so the layer alone decides which one is seen — and the one opened
        // last must be on top, or a ship pressed in her fleet's tray opens behind it, invisible
        // and unpressable (2026-10-18, every phone). Closing it gives the first panel back as it
        // stood. tests/map.shipPanel.spec.ts asks the browser which panel a finger lands on.
        over ? 'z-[55]' : mode === 'side-next' ? 'z-50 lg:z-30' : 'z-40',
        // A TRAY THAT STANDS OVER THE PAGE IS A QUERY CONTAINER OF ITS OWN (index.css, `narrow:`): its rows ask the tray, never the
        // HQ panel it was opened from. A pane stands IN a panel and asks the panel.
        mode === 'pane'
          ? 'flex flex-col overflow-hidden bg-surface'
          : fold
          ? '@container my-2 flex flex-col border-l-2 border-accent'
          : '@container flex flex-col overflow-hidden rounded-t-sheet border-t border-plate-edge bg-surface shadow-sheet',
        'transition-[height] duration-sheet ease-sheet',
        mode === 'side-next'
          ? traySideNextClass()
          : mode === 'side'
          ? traySideEdgeClass()
          : mode === 'docked'
            ? `fixed inset-x-0 bottom-0 ${trayDockPageClass()}`
            : mode === 'pane'
              ? 'relative h-full w-full'
              : fold
              ? 'relative w-full'
              : 'relative w-full',
        leaving ? 'bv-slide-to-right pointer-events-none' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {/* THE HANDLE IS THE DRAG SURFACE AND A REAL CONTROL. A grab bar that only responds to a
          pointer is unreachable from a keyboard, so it is a button: ↑ and ↓ step the detent
          ladder, which is the same ladder the drag snaps to. */}
      <div className={`flex items-center gap-2 pt-2 ${fold ? 'pb-2 pl-3' : 'px-gutter'}`}>
        {/* A side panel has nothing to drag: the handle gives way to a spacer and the close button
            keeps its place at the right. */}
        {fold ? (
          <h2 className="min-w-0 flex-1 break-words font-name text-t-heading font-bold">{title}</h2>
        ) : side ? (
          <span className="flex-1" />
        ) : (
          <button
            type="button"
            aria-label={t('ui.resize')}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={(e) => {
              if (e.key === 'ArrowUp') change(stepDetent(detent, 1))
              if (e.key === 'ArrowDown') change(stepDetent(detent, -1))
            }}
            // THE RING BELONGS TO THE HANDLE, NOT TO ITS REACH. The button is a full-width grab
            // surface on purpose, so the browser's own focus box drew an empty rectangle across
            // the whole head of the sheet (read on docs/npc-traders/merchant-sheet-full-390.png,
            // 2026-10-08). Same idiom as `.bv-range` in index.css: the control carries the reach,
            // the drawn thing carries the ring.
            className="group flex h-11 flex-1 cursor-grab touch-none items-center justify-center outline-none"
          >
            <span className="h-1 w-9 rounded-chip bg-ink-faint group-focus-visible:ring-2 group-focus-visible:ring-accent" />
          </button>
        )}
        {dismissible && (
          <button
            type="button"
            aria-label={t('ui.close')}
            data-testid="tray-close"
            onClick={close}
            className="flex h-11 w-11 items-center justify-center rounded-control text-ink-muted"
          >
            <Icon name="close" size={20} />
          </button>
        )}
      </div>

      {!fold && <h2 className="shrink-0 px-gutter pb-2 text-t-title">{title}</h2>}

      {/* The one scrolling region. The action below it never enters this box, per §6's sketch:
          "the ONE primary button, always at the bottom edge, never in the scroll". */}
      <div className={fold ? 'min-w-0 pl-3' : scrollRegionClass}>{children}</div>

      {action !== undefined && <div className={`shrink-0 pb-4 pt-2 ${fold ? 'pl-3' : 'px-gutter'}`}>{action}</div>}
    </section>
    </InTray.Provider>
  )
  return slotted ? createPortal(tray, slot.el) : tray
}
