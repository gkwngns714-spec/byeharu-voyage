import { formatDucats } from '../../../lib/format'
import { useT } from '../../../lib/i18n'

// A RUN'S MONEY IN ONE LINE (owner, 2026-12-01: "how much gold one gain, the maintenance fee and all"): what it sells for, what the cargo
// is bought for, and the upkeep (tax, wages, supplies, dock fees, the sail back: the server's one figure, world.actions `cost.total`).
// Assign's foot and a fleet's sheet say it the same way; nothing is worked out here.

export function RunMoney({ sale, buy, upkeep, className = '' }: { sale: number; buy: number; upkeep: number | undefined; className?: string }) {
  const t = useT()
  return (
    <span className={`tabular-nums ${className}`} data-testid="corp-assign-money" data-sale={sale} data-buy={buy} data-upkeep={upkeep ?? undefined}>
      {[`${t('corp.sale')} ${formatDucats(sale)}`, `${t('corp.buy')} ${formatDucats(buy)}`, upkeep !== undefined ? `${t('corp.upkeep')} ${formatDucats(upkeep)}` : null]
        .filter(Boolean)
        .join(' · ')}
    </span>
  )
}
