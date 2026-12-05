import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { DEAD_INK_CLASS } from './dead'
import { TRAIL_FIGURE_CLASS } from './typography'

// THE CHOICE ROWS (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: the "sell at" list on the paper).
//
// ONE OF A FEW, EACH WITH ITS OWN FIGURE: where to sell (a city and what it pays), which hull, which course. A radio group drawn
// as ruled rows: a ring, the words, the figure at the right. The chosen row has the dot, a wash and a 3-px bar on its left edge.
//   · CHOOSING MOVES NOTHING: every row is the same height in both states (the bar is an inset shadow, the weight never changes),
//     so the list under the finger stays where it was (the owner's law: a press only selects).
//   · a row is at least 44 px; the arrows move the choice, as a radio group's do.
//   · `grid`: more than a handful of short choices (the countries) stand two to a line, three from the desk, on the same rules.
// On the desk the marks are brass; on paper they are ink (index.css `.bv-paper`). Chips are for filters; this is for a decision.

export interface ChoiceOption<V extends string> {
  value: V
  /** What it is: a city, a hull. */
  label: ReactNode
  /** Its figure, at the right: what it pays, how far. */
  figure?: ReactNode
  /** One short line under the label. */
  hint?: ReactNode
  disabled?: boolean
  /** The row's own id for a browser spec. */
  testid?: string
}

export function ChoiceRows<V extends string>({
  label,
  value,
  onChange,
  rows,
  grid = false,
  className = '',
  ...rest
}: {
  /** Names the choice for assistive tech ("Sell at"). */
  label: string
  value: V | null
  onChange: (next: V) => void
  rows: readonly ChoiceOption<V>[]
  /** Two to a line, three from the desk: for many short choices. Default one a line. */
  grid?: boolean
  className?: string
} & { 'data-testid'?: string }) {
  const root = useRef<HTMLDivElement>(null)
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    const open = rows.filter((r) => !r.disabled)
    if (open.length === 0) return
    e.preventDefault()
    const at = open.findIndex((r) => r.value === value)
    const next = open[(at + step + open.length) % open.length]
    onChange(next.value)
    root.current?.querySelector<HTMLElement>(`[data-choice="${CSS.escape(next.value)}"]`)?.focus()
  }
  const tabStop = rows.some((r) => r.value === value && !r.disabled) ? value : (rows.find((r) => !r.disabled)?.value ?? null)
  return (
    <div ref={root} role="radiogroup" aria-label={label} onKeyDown={onKey} className={`${grid ? 'grid grid-cols-2 gap-x-3 lg:grid-cols-3' : 'flex flex-col'} min-w-0 ${className}`} {...rest}>
      {rows.map((r) => {
        const on = r.value === value
        return (
          <button
            key={r.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={r.disabled}
            tabIndex={r.value === tabStop ? 0 : -1}
            onClick={() => onChange(r.value)}
            data-choice={r.value}
            data-testid={r.testid}
            className={`flex min-h-11 min-w-0 items-start gap-3 border-b border-edge px-2 py-[0.6875rem] text-left transition ${DEAD_INK_CLASS} ${
              on ? 'bg-accent-soft shadow-[inset_3px_0_0_var(--color-accent)]' : 'hover:bg-accent-soft/50'
            }`}
          >
            <span
              aria-hidden="true"
              className={`mt-[0.1875rem] flex h-4 w-4 shrink-0 items-center justify-center rounded-chip border-[1.5px] ${on ? 'border-accent' : 'border-ink-muted'}`}
            >
              {on && <span className="h-2 w-2 rounded-chip bg-accent" />}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="min-w-0 text-t-body break-words text-ink">{r.label}</span>
              {r.hint !== undefined && <span className="min-w-0 text-t-caption break-words text-ink-muted">{r.hint}</span>}
            </span>
            {r.figure !== undefined && <span className={TRAIL_FIGURE_CLASS}>{r.figure}</span>}
          </button>
        )
      })}
    </div>
  )
}
