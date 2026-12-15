import type { ReactNode } from 'react'
import { Icon } from './Icon'
import type { IconName } from './icons'
import { TileGrid } from './TileGrid'
import { tileCellClass, type ChoiceColumns, type WordColumns } from './tileStyles'

// THE CHIP, AND THE SEGMENTED CONTROL — one token in a set, and one set of faces.
//
// THEY ARE TWO THINGS, and the tree proved it by drawing them with one recipe and getting both
// wrong. A CHIP is a token you turn on and off in a set where any number may be on — a filter, a
// preset, a rarity. A SEGMENTED control is 2–5 FACES of one thing where exactly one is on — buy or
// sell, ships or cargo or stores, the seven faces of a port. `buttonClasses('chip'|'chip-on')`,
// the Market's private `Chip`, `PortChip` and `TabRow` were all reaching for one or the other, and
// every caller added an `extra` override, so a chip had no one look (§3 rule 4).
//
// ── WHAT THE SEGMENTED CONTROL FIXES ON SIGHT ──────────────────────────────────────────────────
// PORT once drew seven faces as a `TabRow` that wrapped to two rows, and a bare row of buttons did
// not say there was more. A segmented control is ONE set of faces on a `surface-2` track, the
// selected face a raised `surface` pill — the shape a phone has used for "which side of this am I
// looking at" for fifteen years, read without a label. The owner's law (2026-10-30): NOTHING scrolls
// sideways, so a face set that outgrows one line WRAPS to the next (`flex-wrap`), never `overflow-x-auto`.
//
// BOTH CLEAR 44px. The reach floor does not care how small a control looks — `Input.tsx` learned
// that in August and the same sentence applies.
//
// NO UPPERCASE, NO LETTER-SPACING (§4.1). `TabRow` set its faces in `font-mono text-xs uppercase
// tracking-wider`, which is §2 item 15's "the label voice is louder than the content voice".

export function Chip({
  on = false,
  onClick,
  children,
  className = '',
  ...rest
}: {
  on?: boolean
  onClick?: () => void
  children: ReactNode
  className?: string
} & { 'data-testid'?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={[
        // 2026-12-03, the port's chip: a ruled pill on the desk; lit, a brass edge and a brass wash. The edge is 1 px and the weight is
        // the same in both states, so lighting a chip moves nothing in a wrapping row (the owner's law: a press only selects).
        'inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-chip border px-3.5 text-t-label transition',
        on ? 'border-accent bg-accent-soft text-ink' : 'border-ink/20 bg-surface text-ink-muted hover:text-ink',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  )
}

export interface SegmentSpec<T extends string> {
  id: T
  label: ReactNode
  /** THE FACE'S MARK (2026-11-23, visual pass 3: "the tabs are words only"): its glyph over its word, the word kept short under it. The
   *  glyph is decorative (the word is the tab's name), and the cell stays the 44-px line. */
  icon?: IconName
  /** The segment's own test id (the quest ring finds a face by it). */
  testid?: string
}

// THE SET OF FACES STAND ON THE CHOICE GRID (owner, 2026-10-31: *"make it into square and allign
// properly orderly. this applies to all the places throughout the game."*). Before this a face
// bar was a row of shrink-wrapped pills whose widths were their own words; the grid gives every
// face one column width, one 44-px line and left edges on the column lines. The base cell recipe
// is `TileGrid`'s (`tileCellClass`), so a face and a filter cannot drift apart; only the state
// skin differs — a selected face is the raised `surface` on the track, a selected filter is the
// accent wash.
//
// COLUMNS: the caller may name them; otherwise the set itself decides — up to five faces share
// one row, and a longer set (eight buildings, ten hull filters) takes four columns and wraps.
export function Segmented<T extends string>({
  segments,
  value,
  onChange,
  label,
  fill = false,
  columns,
  words,
  className = '',
}: {
  segments: readonly SegmentSpec<T>[]
  value: T
  onChange: (id: T) => void
  /** Names the set for assistive tech ("Port faces"). Not painted. */
  label: string
  /** The set shares the whole width (a fixed set of faces on a panel's top edge). */
  fill?: boolean
  /** Fixed column count; default: the set's own size up to five, four beyond it. */
  columns?: ChoiceColumns
  /** THE SEGMENTS ARE NAMES SOMEONE CHOSE (fleets): the grid that keeps its words (TileGrid `words`), this many columns. A name
   *  turns only at a space and a cell is never narrower than its longest word. It replaces `columns`. */
  words?: WordColumns
  className?: string
}) {
  // SIX IS THREE OVER THREE ON A PHONE (owner, 2026-11-12: four over two left a ragged second row), and one row of six from 640 px.
  const six = columns === undefined && segments.length === 6
  const cols: ChoiceColumns = columns ?? (six ? 3 : segments.length <= 5 ? (Math.max(2, segments.length) as 2 | 3 | 4 | 5) : 4)
  return (
    <TileGrid
      role="tablist"
      label={label}
      columns={cols}
      words={words}
      className={['rounded-control bg-night-deep/60 p-1 ring-1 ring-inset ring-hairline', six && !words ? 'sm:grid-cols-6' : '', fill ? 'w-full' : 'w-fit max-w-full', className].filter(Boolean).join(' ')}
    >
      {segments.map((s) => {
        const on = s.id === value
        return (
          <button
            key={s.id}
            role="tab"
            type="button"
            aria-selected={on}
            data-testid={s.testid}
            onClick={() => onChange(s.id)}
            className={`${tileCellClass()} min-w-11 ${s.icon ? 'flex-col gap-0.5 py-1' : ''} ${on ? 'bg-accent-soft text-ink ring-1 ring-inset ring-plate-edge' : 'text-ink-muted hover:text-ink'}`}
            data-face-mark={s.icon}
          >
            {s.icon && <Icon name={s.icon} size={18} strokeWidth={on ? 1.9 : 1.5} className={on ? 'text-accent' : ''} />}
            {s.icon ? <span className="block min-w-0 break-keep">{s.label}</span> : s.label}
          </button>
        )
      })}
    </TileGrid>
  )
}
