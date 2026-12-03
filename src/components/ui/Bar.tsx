import type { ReactNode } from 'react'
import { Col, type ColWidth } from './Row'

// ONE BAR — a proportion, drawn.
//
// This game had THREE spellings of "a bar" and two more of "a bar made of pips": `Meter` (a track
// and a tonal fill), `Gauge` (countable segments with a unit), the Market's `stockBar` text glyphs
// (`▓▓▓░░░` — typewriter art in a game that draws 96 hand-made SVG marks), `DangerMark` and
// `EnduranceBar`. docs/UI_DIRECTION.md §5 folds all of them into this one, and §4.5 bans the text
// glyphs outright.
//
// THE TWO FORMS ARE ONE PRIMITIVE, because they answer the same question at two resolutions:
//   · CONTINUOUS (`pct`)          — how full, as a fraction. Hull condition, hold fullness.
//   · SEGMENTED  (`of` + `value`) — how many, as things you can count. Danger pips, tries left,
//                                   stock in tenths. A player can count six boxes; nobody can
//                                   count 62% of a line.
// A caller passes one or the other. Passing `of` is what selects the segmented form.
//
// 6px TALL since 2026-11-23 (4 until then, per §4.3: "a hairline with a job"). The owner asked for progress you can feel
// (docs/design/visual-overhaul-2026-11-23.md: "satisfying progress bars", the RuneScape / Melvor skill bar), and a 4-px line
// read as a rule under the text, not as a thing filling up. The continuous fill is lit from its leading edge (the tone at
// 65 % behind, whole at the front) so the bar reads as moving toward its end. Still no border, still a pill, still tone only.
//
// THE TONE IS THE MEANING, and §4.4's rule holds here more tightly than anywhere else in the game:
// green-red on a bar ONLY ever mean cheap-dear or gain-loss. A bar that is merely *low* is
// `warning`; a bar that is merely *there* is `neutral`. The default is `accent` because the
// commonest bar in this game is one of yours.
//
// `pending` IS THE PART IN FLUX (2026-09-11, the manifest's hold gauge, QUAY_LEDGER §3 C). A
// second span, `accent` at 40 %, over the stretch of track the bar WOULD cover once a staged
// change lands: from the fill's edge outward when she takes on, back over the fill when she
// lightens. Solid is what stays either way; the wash is what the manifest moves. A tonal wash is
// this repo's whole vocabulary for "not yet" (`accent-soft`); a striped
// gradient would be a second one, and a palette literal besides.
//
// IT IS NOT THE TREND LINE. `Sparkline` draws a price's memory and stays its own component
// (index.ts keeps it); §5 names it `Bar.trend` as an eventual home, and the fold waits for the
// screen that needs both in one place.

// ── THE PORT'S BAR (2026-12-03, docs/design/renewal-2026-12-03/b-port.md; the graft from C: "thick bars that fill") ──────────
// A bar is THICK (10 px; 6 thin, 14 tall), sunk into the desk, notched in tenths, and its fill is lit along its top edge. The
// A SEGMENTED bar's empty steps keep a pale face, so "0 of 5" still reads as five steps and not as one dark slab. The
// tone is the MEANING, one word per idea: `accent` work (brass) · `info` a voyage (blue) · `success` a gain (green) ·
// `neutral` a hold (pale) · `warning` · `danger`. On paper every fill is plain ink in a ruled groove (index.css `.bv-paper`).
export type BarTone = 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'

const FILL: Record<BarTone, string> = {
  accent: 'bv-bar-fill bv-bar-brass',
  success: 'bv-bar-fill bv-bar-gain',
  warning: 'bv-bar-fill bv-bar-warn',
  danger: 'bv-bar-fill bv-bar-loss',
  info: 'bv-bar-fill bv-bar-sea',
  neutral: 'bv-bar-fill bv-bar-hold',
}

export type BarSize = 'thin' | 'md' | 'tall'

const HEIGHT: Record<BarSize, string> = { thin: 'h-1.5', md: 'h-2.5', tall: 'h-3.5' }

export function Bar({
  pct,
  value,
  of,
  pending,
  pendingTone = 'accent',
  tone = 'accent',
  size = 'md',
  figure,
  figureCol,
  label,
  className = '',
}: {
  /** CONTINUOUS form: 0–100, clamped. Ignored when `of` is given. */
  pct?: number
  /** CONTINUOUS form only: a staged CHANGE to `pct`, in points, may be negative. Drawn as a wash
   *  over the stretch between now and then; the figure beside the bar says which way. */
  pending?: number
  /** The wash's tone. Accent by default (a staged change); success or danger when the stretch
   *  MEANS a gain or a loss — the cargo bar stays accent, a profit bar goes green or red. */
  pendingTone?: BarTone
  /** SEGMENTED form: how many segments are filled. */
  value?: number
  /** SEGMENTED form: how many segments there are. Its presence chooses the form. */
  of?: number
  tone?: BarTone
  /** How thick: 10 px by default; `thin` (6) inside a row, `tall` (14) for a screen's one headline bar. */
  size?: BarSize
  /** The trailing read — normally a `<Figure size="body">`. Sits after the bar, never inside it. */
  figure?: ReactNode
  /** IN A STACK OF BARS, the figure's fixed column (Row.tsx's `Col` scale), so every track in the
   *  stack starts and ends on the same x whatever its figure reads (owner row 198). A lone bar has
   *  nothing to line up with and leaves it unset. */
  figureCol?: ColWidth
  /** Names the proportion for assistive tech ("hull"). Not painted; the caller's label is. */
  label?: string
  className?: string
}) {
  const segmented = typeof of === 'number' && of > 0
  const filled = Math.max(0, Math.min(of ?? 0, Math.round(value ?? 0)))
  const clamped = segmented
    ? (filled / (of as number)) * 100
    : Math.max(0, Math.min(100, pct ?? 0))
  // The wash: from the lower of (now, then) to the higher, both clamped to the track. Solid fill
  // stops at the lower edge, so what she keeps is solid and what the change touches is washed.
  const then = Math.max(0, Math.min(100, clamped + (pending ?? 0)))
  const washFrom = Math.min(clamped, then)
  const washTo = Math.max(clamped, then)
  const solidTo = segmented || pending === undefined ? clamped : washFrom

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div
        role="meter"
        aria-label={label}
        aria-valuenow={segmented ? filled : Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={segmented ? (of as number) : 100}
        className={`bv-bar-track flex min-w-0 flex-1 items-stretch gap-0.5 rounded-plate ${HEIGHT[size]} ${segmented || size === 'thin' ? '' : 'bv-bar-notched'}`}
        data-track
        data-bar-tone={tone}
      >
        {segmented ? (
          Array.from({ length: of as number }, (_, i) => (
            <span
              key={i}
              className={`h-full flex-1 ${i < filled ? FILL[tone] : 'bv-bar-step'}`}
            />
          ))
        ) : (
          <span className="relative block h-full w-full">
            <span
              className={`block h-full transition-[width] ${FILL[tone]}`}
              style={{ width: `${solidTo}%` }}
            />
            {pending !== undefined && washTo > washFrom && (
              <span
                data-bar-pending
                className={`absolute inset-y-0 opacity-45 ${FILL[pendingTone]}`}
                style={{ left: `${washFrom}%`, width: `${washTo - washFrom}%` }}
              />
            )}
          </span>
        )}
      </div>
      {figure !== undefined && (figureCol ? <Col w={figureCol}>{figure}</Col> : <span className="shrink-0">{figure}</span>)}
    </div>
  )
}
