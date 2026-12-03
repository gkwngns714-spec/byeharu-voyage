import type { ReactNode } from 'react'
import { KEEP_WORDS_CLASS } from './tileStyles'

// A NAME IS PRINTED WHOLE (2026-11-11, the full-names slice; the owner's rule, absolute: a NAME — a city, a good, a fleet, a
// ship, a captain, a house, a merchant, a route — is never cut with "…" in the game).
//
// THIS COMPONENT IS WHERE A NAME STANDS. Until 2026-11-11 it was the one place a name MIGHT be cut (a `truncate` line, read
// whole by a hover or a press). It is now the opposite, at the same address so that every place that already asked it for a
// name gets the rule at once:
//   * a name takes as many lines as it needs, and turns ONLY AT A SPACE (the design system's keeps-its-words rule,
//     `KEEP_WORDS_CLASS`, tileStyles.ts): its box is never narrower than its longest word, so no word is broken inside
//     itself, and a Korean name (no spaces) stays one word;
//   * it carries `data-name`, which is what tests/names.whole.spec.ts walks: no `data-name` element on any screen may be
//     clipped, in English or Korean, at 390 or 1,280 px.
//
// THE OLDER RULE STANDS BESIDE IT (2026-10-25, owner row 201): a SENTENCE is never cut either; it wraps (`break-words`).
//
// NOTHING IS CUT ANY MORE (2026-12-03, the port's one bar): this component once had a `cut` line for the figures of the old
// 32-px top bar (date, hour, price countdown), with a layer that opened the whole line on a press. The new bar holds its date
// and purse whole at every width, so the last caller went and the `cut` line and its layer were deleted with it.

export function Clip({ children, className = '', 'data-testid': testId }: { children: ReactNode; className?: string; 'data-testid'?: string }) {
  return (
    <span className={`block ${KEEP_WORDS_CLASS} ${className}`} data-name="" data-testid={testId}>
      {children}
    </span>
  )
}
