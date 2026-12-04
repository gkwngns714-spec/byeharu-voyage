import type { ReactNode } from 'react'
import { WRAP_ROW_CLASS } from './tileStyles'

// THE PAPER (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "ONE sheet of paper holding the one decision").
//
// The one sheet a screen decides on: the good you are buying, the voyage you are sending. Cream, dark ink, a fine ink rule
// inside its edge, lying on the desk. A screen has AT MOST ONE at a time: two papers are two decisions, and that is two screens.
//
// EVERYTHING PLACED ON IT READS IN THE PAPER'S OWN INKS without being told to: index.css `.bv-paper` re-points the semantic
// tokens (ink, muted ink, gain, loss, accent, edge, hairline) inside it, so `Figure`, `FigurePair`, `Bar`, `ChoiceRows`,
// `Stepper`, `Hairline`, `Chip` and a line `Button` are the same components on paper as on the desk. Only the brass button
// keeps its brass, because the one act is brass wherever it stands.
//
// THE SLOTS, top to bottom (each optional; `children` is the body, so a caller composes what it needs):
//   lead · name · trailing   her crate or mark, the NAME (the name face, 20 px), and one figure or word at the right
//   chart                    a small paper chart, ruled into the sheet
//   children                 figure pairs, the choices, the stepper
//   foot                     the one brass button (or the refusal that stands in its place)

export function Paper({
  name,
  lead,
  trailing,
  chart,
  foot,
  children,
  label,
  className = '',
  ...rest
}: {
  /** What the sheet is about, in the name face: a good, a ship, a city. */
  name?: ReactNode
  /** Left of the name: the good's crate, a ship mark. */
  lead?: ReactNode
  /** Right of the name: one figure or one word. */
  trailing?: ReactNode
  /** A small chart, drawn across the sheet under its head. */
  chart?: ReactNode
  /** The foot of the sheet: the one act. */
  foot?: ReactNode
  children?: ReactNode
  /** Names the sheet for assistive tech when `name` is not plain words. */
  label?: string
  className?: string
} & { 'data-testid'?: string }) {
  const head = name !== undefined || lead !== undefined || trailing !== undefined
  return (
    <section aria-label={label} className={`bv-paper flex min-w-0 flex-col gap-3 p-4 ${className}`} data-paper {...rest}>
      {head && (
        <header className={`min-w-0 ${WRAP_ROW_CLASS}`}>
          {lead}
          {name !== undefined && <h2 className="min-w-0 flex-1 font-name text-t-heading font-bold break-words text-ink">{name}</h2>}
          {trailing !== undefined && <span className="shrink-0">{trailing}</span>}
        </header>
      )}
      {chart !== undefined && <ChartMount>{chart}</ChartMount>}
      {children}
      {foot !== undefined && <div className="flex min-w-0 flex-col gap-2 pt-1">{foot}</div>}
    </section>
  )
}

/** THE FRAME A SMALL CHART WEARS ON A PAPER: one recipe, for the chart at a paper's head and for one set among its figures. */
export function ChartMount({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`min-w-0 overflow-hidden rounded-paper ring-1 ring-edge ${className}`}>{children}</div>
}
