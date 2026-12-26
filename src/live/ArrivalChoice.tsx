import { Icon } from '../components/ui'
import { formatDucatsDelta, formatInt } from '../lib/format'
import { useT, type TKey } from '../lib/i18n'
import { SEA_KIND_ICON, SEA_KIND_WORD, seaOptionWord, type SeaEnd } from './seaChoiceOf'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A CHOICE AT SEA ON THE ARRIVAL CARD (0486; 0597 "Storm ahead"): what happened, in one line. It prints the server's SEA_CHOICE event
// (seaChoiceOf.ts) and adds nothing:
//
//     Storm · Pushed on · held              the gamble came good: no coin moved
//     Storm · Pushed on        −6,100       it did not
//     Storm · Sheltered        −1,900       the sure loss
//     Storm · Pushed on · owes 5,000  −1,100   her purse paid what it held; the rest is owed
//
// THE COIN IS IN HER TRIP'S PROFIT TOO (0597): the sale on this card is told after the storm's loss (the SOLD event's `trip_net`), as
// it is after the dock fee and the wages, so Profit is what her purse moved and what the week's Earned and her place count.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** What she did, said as done ("Pushed on"); another option reads its own word. */
const DONE: Record<string, TKey> = { shelter: 'hq.sea_did_shelter', push: 'hq.sea_did_push' }

export function ArrivalChoice({ s }: { s: SeaEnd }) {
  const t = useT()
  const word = DONE[s.option] ?? seaOptionWord(s.option)
  // a gamble that came good moved no coin: the line says so in a word, not in a bare zero
  const held = s.good && s.amount === 0 && s.option !== 'shelter'
  return (
    <p className="mt-1 flex justify-between gap-3 text-t-body" data-testid="arrival-sea" data-kind={s.kind} data-by={s.by} data-amount={s.amount} data-good={s.good}>
      <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 break-words">
        <Icon name={SEA_KIND_ICON[s.kind]} size={16} aria-hidden />
        <span>{t(SEA_KIND_WORD[s.kind])}</span>
        <span>· {word ? t(word) : s.option}</span>
        {held && <span className="text-success">· {t('hq.seaHeld')}</span>}
        {/* 0597: what her purse could not pay is owed: her next sales pay it out of their profit */}
        {s.owed > 0 && (
          <span className="text-warning" data-testid="arrival-sea-owed" data-owed={s.owed}>
            · {t('hq.seaOwes', { n: formatInt(s.owed) })}
          </span>
        )}
      </span>
      {s.amount !== 0 && (
        <span className={`shrink-0 font-semibold tabular-nums ${s.amount < 0 ? 'text-danger' : 'text-success'}`}>{formatDucatsDelta(s.amount)}</span>
      )}
    </p>
  )
}
