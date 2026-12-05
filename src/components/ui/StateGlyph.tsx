import { Icon } from './Icon'
import type { IconName } from './icons'
import { useT } from '../../lib/i18n'

// A FLEET'S STATE, AS A GLYPH AND ITS WORD (2026-12-03, docs/design/renewal-2026-12-03/b-port.md "State is a glyph and a word").
//
// The colour is never the only signal: the SHAPE says it (anchor, crate, sail) and the WORD says it again.
//   idle     an anchor, brass: she is yours and waiting, so she is the thing to act on
//   loading  a crate, white: busy at the quay
//   sea      a sail, blue: the one colour that means "at sea" everywhere (bars, map marks, this)
// WHICH state a fleet is in is the server's (`public.fleet_state_of`); this only draws the three the port shows.

export type FleetStateGlyph = 'idle' | 'loading' | 'sea'

const GLYPH: Record<FleetStateGlyph, { icon: IconName; tone: string; word: 'ui.stateIdle' | 'ui.stateLoading' | 'ui.stateSea' }> = {
  idle: { icon: 'anchor', tone: 'text-accent', word: 'ui.stateIdle' },
  loading: { icon: 'crate', tone: 'text-ink', word: 'ui.stateLoading' },
  sea: { icon: 'sailing', tone: 'text-info', word: 'ui.stateSea' },
}

export function StateGlyph({
  state,
  wordless = false,
  className = '',
}: {
  state: FleetStateGlyph
  /** The glyph alone (a crowded picture); the word is still said to assistive tech. */
  wordless?: boolean
  className?: string
}) {
  const t = useT()
  const g = GLYPH[state]
  const word = t(g.word)
  return (
    <span
      className={`inline-flex items-center gap-1 text-t-caption font-semibold whitespace-nowrap ${g.tone} ${className}`}
      data-state-glyph={state}
      role={wordless ? 'img' : undefined}
      aria-label={wordless ? word : undefined}
    >
      <Icon name={g.icon} size={16} strokeWidth={1.8} />
      {!wordless && word}
    </span>
  )
}
