import { Button, Countdown } from '../components/ui'
import { useShellState } from '../app/shellState'
import { useT } from '../lib/i18n'
import { canDive, canTake, laterWreck, wreckOf, wreckPile, wreckTerms } from './wreckWords'
import { diveWreck, litWrecks, takeWreck, useWreckPresses, useWrecks } from './useWrecks'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A WRECK, AT SEA (0613): a wreck her fleet sighted, on her fleet's own row (HQ and Fleets), where a storm stands (never both: the
// server sights no wreck on a trip that met a storm):
//
//     Wreck · until 4:10
//     Pile 5 Abalone
//     Dive 75%: +5 Abalone · 25%: lose pile, 5% damage
//     [ Dive ]  [ Take it ]
//
// FOUR ROWS, ALWAYS: the wreck and until when, the pile, the next dive (or what ended it; two lines of room, which it takes on a
// phone and in the desk's narrow column), the two presses. A press changes the words and never the
// rows: nothing under her thumb moves when a dive answers, and a wreck taken or lost stays on the row, its presses unlit, until she
// lands. The odds and the cost of a failure are the server's own reading of the NEXT dive; nothing says which press is wise.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

export function WreckAhead({ fleetId, className = '' }: { fleetId: string; className?: string }) {
  const t = useT()
  const { nowMs } = useShellState()
  const lit = litWrecks(useWrecks().view)
  const served = lit ? wreckOf(lit.open, fleetId, nowMs) : null
  const pressed = useWreckPresses((s) => (served ? (s.pressed[served.id] ?? null) : null))
  const busy = useWreckPresses((s) => s.pending !== null)
  const refusal = useWreckPresses((s) => (served ? (s.refused[served.id] ?? null) : null))
  const wreck = laterWreck(served, pressed)
  if (!wreck) return null
  const tone = wreck.state === 'lost' ? 'text-danger' : wreck.state === 'taken' ? 'text-success' : 'text-ink'
  const terms = refusal ? refusal.sentence : wreckTerms(t, wreck)
  return (
    <div
      className={`flex min-w-0 flex-col gap-1 rounded-tile border border-accent bg-accent-soft p-2.5 ${className}`}
      role="group"
      aria-label={t('hq.seaWreck')}
      data-testid="wreck-ahead"
      data-fleet-id={fleetId}
      data-state={wreck.state}
      data-pile={wreck.pile}
      data-dives={wreck.dives}
      data-next={wreck.next?.n ?? undefined}
      data-p={wreck.next?.p ?? undefined}
      data-units={wreck.next?.units ?? undefined}
    >
      <p className="flex flex-wrap items-baseline gap-x-2 text-t-label" data-testid="wreck-ahead-line">
        <span className="whitespace-nowrap font-semibold text-ink">{t('hq.seaWreck')}</span>
        <span className="whitespace-nowrap text-ink-muted">
          {t('hq.wreckUntil')} <Countdown untilMs={Date.parse(wreck.deadline)} nowMs={nowMs} className="tabular-nums text-ink" />
        </span>
      </p>
      <p className={`break-words text-t-label tabular-nums ${tone}`} data-testid="wreck-ahead-pile" role="status">
        {wreckPile(t, wreck)}
      </p>
      {/* two lines of room, always: the next dive takes them, and what ended the wreck takes one, so the presses stand still */}
      <p className={`min-h-[2.5rem] break-words text-t-caption tabular-nums ${refusal ? 'text-danger' : wreck.state === 'lost' ? 'text-danger' : 'text-ink'}`} data-testid="wreck-ahead-terms">
        {terms}
      </p>
      <span className="flex flex-wrap gap-2">
        <Button size="md" variant="primary" className="min-w-24 shrink-0 whitespace-nowrap" disabled={busy || !canDive(wreck)} onClick={() => void diveWreck(wreck.id, wreck.next?.n ?? wreck.dives + 1)} data-testid="wreck-ahead-dive">
          {t('hq.sea_dive')}
        </Button>
        <Button size="md" variant="secondary" className="min-w-24 shrink-0 whitespace-nowrap" disabled={busy || !canTake(wreck)} onClick={() => void takeWreck(wreck.id)} data-testid="wreck-ahead-take">
          {t('hq.wreckTake')}
        </Button>
      </span>
    </div>
  )
}
