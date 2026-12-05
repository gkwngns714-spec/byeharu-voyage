import { useState, type ReactNode } from 'react'
import { Icon } from './Icon'
import { formatInt } from '../../lib/format'
import { useT } from '../../lib/i18n'

// THE STEPPER — how much, and the gauge the owner asked for by name.
//
// docs/OWNER_REQUESTS.md row 63, quoted in §7: *"make a gauge … the gauge max will be the stock"*.
// That is kept exactly and it is the reason this control has TWO ceilings rather than one:
//
//   `max`  the slider's END — what is THERE. The stock on the quay, the berths in the inn, the
//          tuns in the hold. The gauge spans the world's number, so the player can see how much of
//          it they are taking.
//   `cap`  the SERVER'S ceiling — what may be taken. The hold's room, the purse, the crew limit.
//          Drawn as a TICK on the track and used as the clamp. It is a served figure
//          (`buy_capacity`, `free_hold`) and it is never recomputed here: this game has already
//          had SEVEN answers to "how much fits in this hull" and one of them was wrong from the
//          day it was written (tests/duplication.spec.ts:17-21).
//
// A single `max` would have to be `min(stock, capacity)`, which is a rule — and a rule in a
// control is a rule in the wrong place. With both, the control draws the world and enforces the
// server, and the caller passes two served numbers and no arithmetic.
//
// `min` IS THE FLOOR, and it exists because a caller already owned one the control ignored:
// COMMAND's HIRE cannot sign on nobody and REPAIR cannot mend a hull DOWN, and StepQuestion has
// carried both floors in its `Bound.min` since it was written — while this control let `−` walk
// to "Hire 0" and "Mend to 40 %" on a hull at 60 %, leaving the server's dry run to say no. It
// defaults to 0, which the trade tray means literally (nought tuns, and the button goes dead), and
// it clamps exactly like `cap` does: the caller passes a number, never a rule.
//
// IT REPLACES `QtyPicker`, `NumberPicker`, `PricePicker` and the −/+ pairs written inline in
// `SendFleet` and the galley presets. The `−` and `+` are `Icon`s, not the text glyphs §4.5 bans.
//
// THE FIGURE IS THE SUBJECT. `t-figure`, tabular, with the unit beside it — the whole reason to
// touch this control is to read the number it is making, so nothing else on it is louder.
//
// ── THE FIGURE IS TYPED, THE THUMB IS BIG, AND ONE MEANS ONE (2026-09-14) ──────────────────────
// The owner: *"the marker when selling unit is shitty. and it only moves in like 10? wtf. i should
// be able to sell only 1. make it so that i can type the quantity, and also scroll but better than
// this."* Three things, in this control and not in any caller:
//   · THE FIGURE IS AN INPUT. Tap it, type, Enter or leave commits, clamped to the floor and the
//     ceiling; empty or nonsense reverts to the last good figure. `inputMode="numeric"` raises the
//     number pad on a phone. The slider does not move while a figure is being typed — the draft is
//     local until it commits — so the thumb cannot jitter under the finger.
//   · THE SLIDER IS ONE `<input type="range">` (keyboard and screen reader for free), dressed by
//     `.bv-range` (index.css): a thumb 28 px across, a visible track with the fill drawn under it,
//     `touch-action: pan-y` so a sideways drag moves it and an up-down drag still scrolls the tray.
//     A wheel over it steps by one (the listener is non-passive, bound here, so the page does not
//     scroll while the pointer is on the slider and only then). Arrows step by one, Home and End
//     go to the floor and the ceiling (native, then clamped), PageUp and PageDown step by the LOT —
//     the caller's round quantity (the trade's repricing step), when it passes one.
//   · THE STEP IS THE CALLER'S, and the trade trays pass 1: the server reprices every ten but takes
//     any count (TradeTray.tsx, UNIT_STEP).

// ── 2026-12-03, "THE PORT IS A PLACE": THE SLIDER IS GONE (docs/design/renewal-2026-12-03/b-port.md "Deleted": "the slider next
// to the stepper"). A quantity had THREE ways in (the − / + squares, the typed figure, a slider) and the slider was the one that
// could not be used with care on a phone: 390 px of track for 4,000 tuns is ten tuns a pixel. What stands now is one line:
//   [ − ]   the figure (typed, or the arrow keys)   [ + ]   [ Max ]
// MAX IS THE STEPPER'S OWN: with no `presets` it draws ONE press, "Max", that goes to the ceiling. A caller that passes
// `presets` (a keep-level, "All", its own word for the most) REPLACES it, so a quantity never has two Max presses.
// THE KEYS the slider owned are the figure's: ↑ ↓ one step, PageUp / PageDown one lot, Home the floor, End the ceiling.
// The line never re-flows as the figure grows: the figure's cell takes the room between the squares.
export function Stepper({
  value,
  onChange,
  max,
  cap,
  min = 0,
  step = 1,
  lot,
  unit,
  presets,
  label,
  className = '',
  ...rest
}: {
  value: number
  onChange: (next: number) => void
  /** What is THERE (stock, berths, tuns). */
  max: number
  /** The server's ceiling: what may be TAKEN. The clamp, and where Max goes. Defaults to `max`. */
  cap?: number
  /** The floor: the least that means anything (one hand to hire; a hull mended no lower than it
   *  stands). Defaults to 0. */
  min?: number
  /** What `−`, `+` and the arrows move by. Defaults to 1. */
  step?: number
  /** A round quantity: PageUp / PageDown move by it. Defaults to `step`. */
  lot?: number
  unit?: ReactNode
  /** The presses after `+`: a keep-level, a common quantity, the caller's own word for the most. Unset: one "Max". */
  presets?: readonly { label: ReactNode; value: number }[]
  /** Names the quantity for assistive tech ("tuns of aniseed"). Not drawn. */
  label: string
  className?: string
} & { 'data-testid'?: string }) {
  const t = useT()
  const ceiling = Math.min(cap ?? max, max)
  const floor = Math.max(0, Math.min(min, ceiling))
  const clamp = (n: number) => Math.max(floor, Math.min(ceiling, n))
  const leap = Math.max(step, lot ?? step)

  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    if (draft === null) return
    const n = Number.parseInt(draft, 10)
    if (Number.isFinite(n)) onChange(clamp(n))
    setDraft(null)
  }
  /** A key that moves the quantity: the typed draft is dropped, the figure shows the new value selected. */
  const move = (next: number) => {
    onChange(clamp(next))
    setDraft(null)
  }
  const jumps = presets !== undefined && presets.length > 0 ? presets : [{ label: t('ui.max'), value: ceiling }]
  const SQUARE =
    'flex h-11 w-11 shrink-0 items-center justify-center rounded-control border-[1.5px] border-plate-edge text-accent transition hover:bg-accent-soft disabled:cursor-not-allowed disabled:border-edge disabled:text-ink-faint'

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`} data-stepper data-value={value} {...rest}>
      <button type="button" aria-label={t('ui.less')} onClick={() => onChange(clamp(value - step))} disabled={value <= floor} className={SQUARE}>
        <Icon name="minus" size={20} strokeWidth={2} />
      </button>
      <div className="flex flex-1 basis-20 items-baseline justify-center gap-1">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          role="spinbutton"
          aria-label={label}
          aria-valuenow={value}
          aria-valuemin={floor}
          aria-valuemax={ceiling}
          value={draft ?? formatInt(value)}
          onFocus={(e) => {
            setDraft(String(value))
            e.currentTarget.select()
          }}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commit()
              e.currentTarget.blur()
            } else if (e.key === 'Escape') {
              setDraft(null)
              e.currentTarget.blur()
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              move(value + (e.key === 'ArrowUp' ? step : -step))
            } else if (e.key === 'PageUp' || e.key === 'PageDown') {
              e.preventDefault()
              move(value + (e.key === 'PageUp' ? leap : -leap))
            } else if (e.key === 'Home' || e.key === 'End') {
              e.preventDefault()
              move(e.key === 'Home' ? floor : ceiling)
            }
          }}
          // as wide as its digits (tabular: 1ch each), so the unit stands right behind the figure; NEVER NARROWER THAN FOUR DIGITS
          // (review 2026-12-06, desktop #19: at 1280 px the bill's column squeezed the figure and "200" read "20("): the cell keeps room
          // for "1,000" and does not shrink under it
          style={{ width: `calc(${Math.max(4, (draft ?? formatInt(value)).length)}ch + 0.75rem)` }}
          className="h-11 shrink-0 rounded-control bg-transparent px-1 text-center text-t-figure tabular-nums text-ink outline-none focus:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent"
          data-testid="stepper-figure"
        />
        {unit !== undefined && <span className="text-t-caption text-ink-muted">{unit}</span>}
      </div>
      <button type="button" aria-label={t('ui.more')} onClick={() => onChange(clamp(value + step))} disabled={value >= ceiling} className={SQUARE}>
        <Icon name="plus" size={20} strokeWidth={2} />
      </button>
      {jumps.map((p, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onChange(clamp(p.value))}
          disabled={clamp(p.value) === value}
          className={`${SQUARE} w-auto! min-w-14 px-2 text-t-label font-bold`}
          data-stepper-jump
        >
          {p.label}
        </button>
      ))}
    </div>
  )
}
