import { KEEP_ALL, SELL_ALL, type StopChoice } from './weekPlan'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// SHE MOVED WHILE THE SEND TRAY STOOD OPEN — what becomes of what she had chosen (the play-test of 2026-12-28, 2 of 2: her 60 s in
// port ran out while she planned, the stop where she lay went from the tray with its buys, silently, Sail stayed lit, and it sent
// her empty for 14 minutes). ONE RULE: what the player planned is never dropped without a word. Pure: the tray (app/SendBody.tsx)
// hands it where she lay and where she lies, and keeps what it answers.
//
//   SHE LEFT THE QUAY with something chosen there (a buy, or a sale): the choice is HELD (`left`), for the tray to say in one
//     sentence and to put back when she turns back. A quay where she chose nothing is not held: nothing was lost.
//   SHE IS BACK where she lay: what she chose there stands again, and nothing is held.
//   SHE MADE HER FIRST STOP: the route's builder takes that stop off the list (she lies there), so what she chose at it is now
//     what she does where she lies, before the first SAIL. A stop she tapped sells all she carries unless she said otherwise.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** What she had chosen at the quay she left. */
export interface QuayLeft {
  readonly code: string
  readonly choice: StopChoice
}

/** The first kept stop of her route, as it was while she lay (or sailed) where she was. */
export interface QuayStop {
  readonly id: number
  readonly code: string
  readonly via: boolean
  readonly keep: boolean
}

/** A choice that does something: a buy, or a sale (anything but "keep all"). */
export const quayChose = (c: StopChoice | undefined): c is StopChoice => !!c && (Object.values(c.buy).some((n) => n > 0) || c.keep !== 'all')

/** Her choices and what is held, after she moved from `was` to `now` (harbour codes; null: not lying in a harbour). `here`: the key
 *  of where she lies among her choices; `first`: her first kept stop before she moved. */
export function quayMoved(
  was: string | null,
  now: string | null,
  first: QuayStop | null,
  choices: Readonly<Record<number, StopChoice>>,
  left: QuayLeft | null,
  here: number,
): { choices: Readonly<Record<number, StopChoice>>; left: QuayLeft | null } {
  if (was === now) return { choices, left }
  const next: Record<number, StopChoice> = { ...choices }
  const chosen = next[here]
  delete next[here]
  let held = was !== null && quayChose(chosen) ? { code: was, choice: chosen } : left
  if (now !== null) {
    if (held?.code === now) {
      next[here] = held.choice
      held = null
    } else if (first?.code === now) {
      next[here] = next[first.id] ?? (first.via || first.keep ? KEEP_ALL : SELL_ALL)
      delete next[first.id]
    }
  }
  return { choices: next, left: held }
}
