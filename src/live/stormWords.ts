import { formatDucatsDelta, formatInt } from '../lib/format'
import type { T } from '../lib/i18n'
import type { SeaChoice, SeaOption } from '../lib/rpc'
import { seaOptionWord } from './seaChoiceOf'

// STORM AHEAD (0597, docs/design/worthy-2026-12-27.md slice 1): WHAT A STORM COSTS, IN ONE SENTENCE, the same on the Send sheet (before
// she sails) and on her fleet's row (once a storm is met):
//
//     Shelter −1,900 · Push on 82%: 0 · 18%: −6,100
//
// NOTHING IS WORKED OUT HERE. Every figure is the server's one table (public.sea_choice_options through world.sea_orders and
// world.sea_choices): a sure answer prints its one coin; a gamble prints the odds of each end and its coin. No answer is marked as the
// better one and no expected coin is printed (owner row 411: the game gives no answers).

/** One option, as the sentence says it. */
function termOf(t: T, o: SeaOption): string {
  const key = seaOptionWord(o.key)
  const word = key ? t(key) : o.key
  if (o.p >= 1 || o.win === o.lose) return `${word} ${formatDucatsDelta(o.win)}`
  const pct = Math.round(o.p * 100)
  return `${word} ${formatInt(pct)}%: ${formatDucatsDelta(o.win)} · ${formatInt(100 - pct)}%: ${formatDucatsDelta(o.lose)}`
}

/** The whole sentence: each option in the server's order. */
export function stormTerms(t: T, options: readonly SeaOption[]): string {
  return options.map((o) => termOf(t, o)).join(' · ')
}

/** Her fleet's open storm among the served choices at sea, or null. */
export function stormOf(open: readonly SeaChoice[], fleetId: string): SeaChoice | null {
  return open.find((c) => c.fleet === fleetId && c.kind === 'storm') ?? null
}
