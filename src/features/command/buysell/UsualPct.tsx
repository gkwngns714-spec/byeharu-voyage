import { shareTone } from '../../../domain/market'
import { formatPctPoints } from '../../../lib/format'
import { useT } from '../../../lib/i18n'

// THE PRICE AS A SHARE OF ITS USUAL PRICE (owner row 406, Leg 1): "82%" in green where it helps her, red where it hurts, plain near the
// usual. Buying, cheap is good; selling, dear is. The share is the domain's (`usualShare`, two served figures divided); this only
// prints it. Nothing is drawn where the server serves no usual figure.
export function UsualPct({ share, side, className = '' }: { share: number | null; side: 'buy' | 'sell'; className?: string }) {
  const t = useT()
  if (share === null) return null
  const tone = shareTone(share, side)
  const pct = formatPctPoints(Math.round(share * 100), 0)
  return (
    <span
      className={`whitespace-nowrap text-t-caption font-bold tabular-nums ${tone === 'good' ? 'text-success' : tone === 'bad' ? 'text-danger' : 'text-ink-muted'} ${className}`}
      title={t('desk.ofUsual', { pct })}
      aria-label={t('desk.ofUsual', { pct })}
      data-testid="usual-pct"
      data-share={share.toFixed(3)}
      data-tone={tone}
    >
      {pct}
    </span>
  )
}
