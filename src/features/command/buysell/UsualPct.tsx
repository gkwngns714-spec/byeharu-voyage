import { shareTone } from '../../../domain/market'
import { formatPctPoints } from '../../../lib/format'
import { useT } from '../../../lib/i18n'

// THE PRICE AS A SHARE OF ITS USUAL PRICE (owner row 406, Leg 1): "82%" in green where it helps her, red where it hurts, plain near the
// usual. Buying, cheap is good; selling, dear is. The share is the domain's (`usualShare`, two served figures divided); this only
// prints it. Nothing is drawn where the server serves no usual figure.
// `said` (2026-12-27; a newcomer read "96%" on eleven trips and never learned of what): the good's tray, where she looks at one good,
// prints the whole of it, "96% of the usual price". A list's row keeps the bare figure (its room is the price's), in the same colour.
export function UsualPct({ share, side, said = false, className = '' }: { share: number | null; side: 'buy' | 'sell'; said?: boolean; className?: string }) {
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
      {said ? t('desk.ofUsual', { pct }) : pct}
    </span>
  )
}
