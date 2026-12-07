import { formatInt } from '../lib/format'
import { useT, type TKey } from '../lib/i18n'
import type { RaidEnd } from './raidEndOf'

// A RAID ON THE ARRIVAL CARD (0554, owner row 402): one line saying what happened, in the server's own end and coin: "Pirates: paid
// 1,200", "Pirates: took 1,674", "Pirates: Driven off". It prints the raided company's BATTLE_REPORT (raidEndOf.ts) and adds nothing.

export function ArrivalPirates({ r }: { r: RaidEnd }) {
  const t = useT()
  return (
    <p className="mt-1 text-t-body" data-testid="arrival-pirates" data-outcome={r.outcome} data-lost={r.lost}>
      {r.lost > 0
        ? t(r.outcome === 'RANSOM' ? 'battle.raidPaid' : 'battle.raidTook', { n: formatInt(r.lost) })
        : t('battle.raidEnd', { end: t(`battle.out_${r.outcome}` as TKey) })}
    </p>
  )
}
