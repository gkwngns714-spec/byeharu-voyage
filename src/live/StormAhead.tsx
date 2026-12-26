import { Chip, Countdown, Note } from '../components/ui'
import { useShellState } from '../app/shellState'
import { useT } from '../lib/i18n'
import { seaOptionWord } from './seaChoiceOf'
import { stormOf, stormTerms } from './stormWords'
import { chooseAtSea, litSea, useSeaChoices, useSeaPicks } from './useSeaChoices'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// STORM AHEAD, AT SEA (0597, docs/design/worthy-2026-12-27.md slice 1): a storm her fleet met, on her fleet's own row (HQ and Fleets):
//
//     Storm ahead · Push on · change until 4:10        amber
//     Shelter −1,900 · Push on 82%: 0 · 18%: −6,100
//     [ Shelter ]  [ Push on ]                          her standing answer lit; a press changes it until she lands
//
// It takes the place of HQ's old decision card (17 of 17 choices went unanswered there). The answer lit is the one she gave on the Send
// sheet, or the safe one: it is what settles the storm at her arrival if she presses nothing, so a player who is away was asked.
// ONE READ (world.sea_choices, live/useSeaChoices.ts), shared by every row; the strip is there only while a storm of THIS fleet is open.
// A press only lights a chip: the strip is the same three rows whatever is chosen. The same sentence as the Send sheet (stormWords.ts).
// ═══════════════════════════════════════════════════════════════════════════════════════════════

export function StormAhead({ fleetId, className = '' }: { fleetId: string; className?: string }) {
  const t = useT()
  const { nowMs } = useShellState()
  const sea = litSea(useSeaChoices().view)
  const busy = useSeaPicks((s) => s.pending !== null)
  const storm = sea ? stormOf(sea.open, fleetId) : null
  const refusal = useSeaPicks((s) => (storm ? (s.refused[storm.id] ?? null) : null))
  if (!storm) return null
  const answer = storm.chosen ?? storm.options.find((o) => o.safe)?.key ?? null
  const word = answer ? seaOptionWord(answer) : null
  return (
    <div
      className={`flex min-w-0 flex-col gap-1 rounded-tile border border-warning bg-warning/15 p-2.5 ${className}`}
      role="group"
      aria-label={t('hq.stormAhead')}
      data-testid="storm-ahead"
      data-fleet-id={fleetId}
      data-answer={answer ?? undefined}
      data-stake={storm.stake}
    >
      <p className="flex flex-wrap items-baseline gap-x-2 text-t-label text-warning" data-testid="storm-ahead-line">
        <span className="whitespace-nowrap font-semibold">{t('hq.stormAhead')}</span>
        {word && <span className="whitespace-nowrap">{t(word)}</span>}
        <span className="whitespace-nowrap text-ink-muted">
          {t('hq.stormUntil')} <Countdown untilMs={Date.parse(storm.deadline)} nowMs={nowMs} className="tabular-nums text-ink" />
        </span>
      </p>
      <p className="break-words text-t-caption tabular-nums text-ink" data-testid="storm-ahead-terms">
        {stormTerms(t, storm.options)}
      </p>
      <span className="mt-1 flex flex-wrap gap-2">
        {storm.options.map((o) => {
          const w = seaOptionWord(o.key)
          return (
            <Chip key={o.key} on={answer === o.key} onClick={() => (busy ? undefined : void chooseAtSea(storm.id, o.key))} className="shrink-0 whitespace-nowrap" data-testid={`storm-ahead-${o.key}`}>
              {w ? t(w) : o.key}
            </Chip>
          )
        })}
      </span>
      {refusal && (
        <Note tone="danger" code={refusal.code} figures={refusal.figures} data-testid="storm-ahead-refusal">
          {refusal.sentence}
        </Note>
      )}
    </div>
  )
}
