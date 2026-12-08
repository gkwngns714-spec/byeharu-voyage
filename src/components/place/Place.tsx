import type { ReactNode } from 'react'
import { Button, KEEP_WORDS_CLASS } from '../ui'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A PLACE — one city name, with the same few presses wherever it stands (owner row 406; docs/design/ux-convenience-2026-12-07/PLAN.md,
// "City name + actions (Sail here, Prices, Show on map)": the ONE home, replacing plain city text in lists as each leg reaches it)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//   PlaceName   the city's flag and its WHOLE name (never cut: it turns at a space, the flag stays with its first word).
//   Place       the name, a line of the caller's (how far, "Here"), and its presses, in one wrapping row (nothing scrolls sideways):
//                 Sail here      the trip drawn where it was chosen (the route sheet). Not offered where she already lies.
//                 Prices         that city's market.
//                 Show on map    the Map, the city ringed, its tray up.
//               A caller may put presses of its own first (`first`: the Prices table's Sell / Buy of the good at that city).
//
// THE DESIGN SYSTEM KNOWS NOTHING ABOVE IT (tests/sections.spec.ts): the name, the flag, the words and what each press opens are
// PARAMETERS. One hook fills them for a city's code, `usePlace` (src/live/usePlace.tsx): a screen writes `<Place {...usePlace(code)} />`
// and never spells a press itself. A press left out (`undefined`) is not drawn.

export interface PlaceNameFacts {
  /** The city's code (a mark on the element; the name is `name`). */
  readonly code: string
  readonly name: string
  /** The flag of the nation that holds it; absent where none does. */
  readonly flag?: ReactNode
}

export interface PlacePress {
  readonly word: string
  readonly press: () => void
}

export interface PlaceFacts extends PlaceNameFacts {
  readonly sail?: PlacePress
  readonly prices?: PlacePress
  readonly map?: PlacePress
}

/** The city's flag and whole name. */
export function PlaceName({ code, name, flag, className = '', 'data-testid': testId }: PlaceNameFacts & { className?: string; 'data-testid'?: string }) {
  return (
    <span className={`${KEEP_WORDS_CLASS} ${className}`} data-name="" data-place={code} data-testid={testId}>
      {/* the flag and the name's first word are one piece: the flag never stands alone on a line; it counts at its real width
          (`max-w-none`: a picture with a percentage max-width counts as 0 px in a box's narrowest width) */}
      {flag != null && (
        <span className="whitespace-nowrap [&_img]:max-w-none">
          {flag}
          {' '}
        </span>
      )}
      {name}
    </span>
  )
}

export function Place({
  code,
  name,
  flag,
  sail,
  prices,
  map,
  note,
  first,
  className = '',
}: PlaceFacts & {
  /** One short line beside the name: how far, or "Here". */
  note?: ReactNode
  /** The caller's own presses, before the place's. */
  first?: ReactNode
  className?: string
}) {
  const acts: [string, PlacePress | undefined][] = [
    ['sail', sail],
    ['prices', prices],
    ['map', map],
  ]
  return (
    <div className={`grid min-w-0 gap-2 ${className}`} data-testid="place" data-port={code}>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
        <PlaceName code={code} name={name} flag={flag} className="font-name text-t-body font-bold text-ink" data-testid="place-name" />
        {note != null && (
          <span className="ml-auto text-t-caption tabular-nums text-ink-muted" data-testid="place-note">
            {note}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap gap-2" data-testid="place-acts">
        {first}
        {acts.map(
          ([id, act]) =>
            act && (
              <Button key={id} size="sm" onClick={act.press} data-testid={`place-${id}`}>
                {act.word}
              </Button>
            ),
        )}
      </div>
    </div>
  )
}
