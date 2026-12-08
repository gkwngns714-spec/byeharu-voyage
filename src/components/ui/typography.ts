// Design-system TYPE RECIPES — pure class builders, the `tableLayout.ts` idiom
// applied to the text treatments this game repeats most.
//
// ── WHY THESE ARE FUNCTIONS AND NOT A COMMENT SAYING "USE THESE CLASSES" ───────────────────────
// An audit on 2026-08-22 counted `font-mono text-[11px] text-ink-faint` written out THIRTY times
// across fourteen files, and the tappable row link written three times in three different
// spellings — `min-h-11 text-left font-mono text-sm text-accent underline-offset-4 hover:underline`
// on the fleet roster, the same without `font-mono` two hundred lines below it, and
// `block text-sm text-accent underline-offset-4 hover:underline` on the Market table. Nothing was
// broken; that is the point. A voice spelt thirty times is a voice nobody can retune, and three
// spellings of one link is three things that will keep drifting apart one class at a time.
//
// The same audit is why `buttonClasses` existed (twelve hand-rolled chips) and why `scrollTableClass`
// exists. This is that rule reaching the text.
//
// ── THE BOUNDARY BETWEEN THEM ──────────────────────────────────────────────────────────────────
//   fineClass    the FINE PRINT voice: a figure, a caption, a footnote under a table. Mono because
//                it is nearly always numeric, faint because it is never the thing being read.
//   rowLinkClass a piece of text that is a TAP TARGET inside a row — a fleet name that loads an
//                order, a good that hands a BUY to Command. It carries the colour and the
//                underline and nothing else, because the 44 px floor belongs to the <button>
//                around it and differs by row (see the callers, which pass `min-h-11 text-left`).
//   inlineFigureClass
//                the READ FIGURE inside a row — full-strength ink, mono, tabular. `fineClass` is
//                the number you may ignore; this is the number the row exists to show, sitting
//                beside the bar that draws it rather than above the block as its headline (that
//                is `HeroFigure`, and it is `text-2xl` and a `<p>` for exactly that reason).
//
// `extra` is appended, never merged: Tailwind's later-class-wins is by stylesheet order, not by
// string order, so a caller that needs a different size passes the size and gets it.

/** The fine-print voice — mono, 11px, faint. The one place it is spelt. */
export function fineClass(extra = ''): string {
  return `font-mono text-[11px] text-ink-faint${extra ? ` ${extra}` : ''}`
}


// rowLinkClass, inlineFigureClass and headRowClass stood here until step 10. All three were
// written for the OLD screens — a tap-target inside a table row, the figure beside a Meter, the
// head row of a Card — and all three lost their last caller when the twelve landed: `Row` owns
// the tappable row, `Figure` owns the read figure, and `Sheet` owns the head. Deleted rather
// than kept "in case", per NO_SPAGHETTI §5: a recipe with no cook is a second authority waiting.

/** THE TRAILING FIGURE of a line: the one number the line ends on (a fold's head, a detail's title, a choice row, a fleet's
 *  loading line), body size, semibold, tabular, never shrinking. Written out in four places before 2026-12-04
 *  (tests/duplication.spec.ts); this is the one spelling. */
export const TRAIL_FIGURE_CLASS = 'shrink-0 text-t-body font-semibold tabular-nums text-ink'

// FOUR RECIPES THAT WERE WRITTEN TWICE (tests/duplication.spec.ts, 2026-12-08, owner row 406 Leg 6): each has this one spelling.

/** A sheet's body column: centred, at most 2xl wide, its parts stacked with one gap (the search, a fleet's route). */
export const SHEET_COLUMN_CLASS = 'mx-auto flex w-full max-w-2xl flex-col gap-3'

/** The 44-px plate a list row leads with, holding its mark (a search answer's icon, the hold's crate). */
export const MARK_PLATE_CLASS = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-plate border border-edge text-ink-muted'

/** A whole-width pressable list row: its mark, its words, a hairline under it (a search answer, Trade's hold). */
export const PRESS_ROW_CLASS = 'flex min-h-15 w-full items-center gap-3 border-b border-edge py-2 text-left'

/** A 44-px row of a word (or two) at the left and its control at the right, wrapping under it when narrow (a land party's Repeat,
 *  Trade's prices clock beside the sort chips). */
export const SPLIT_ROW_CLASS = 'flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2'

/** A 44-px icon-only button: close, search (a tray's close, the bar's search, the new-version note's close). */
export const ICON_BUTTON_CLASS = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-ink-muted'

/** THE TRAILING FIGURES of a line: the small, muted, tabular figures a line ends on, pushed to its right end (her hold's good: what
 *  she paid and how many aboard; a report's trade: each, total, profit). Written out twice before 2026-12-08 (tests/duplication.spec.ts). */
export const TRAIL_FIGURES_CLASS = 'ml-auto flex shrink-0 items-baseline gap-x-3 text-t-caption tabular-nums text-ink-muted'
