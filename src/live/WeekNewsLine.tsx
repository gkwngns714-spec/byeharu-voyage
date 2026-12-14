import { Icon } from '../components/ui'
import { useLocale, useT } from '../lib/i18n'
import { newsHeadline } from './newsWords'
import { useWeekNews } from './useWeek'
import { useWorld } from './worldStore'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE WEEK'S NEWS LINES (0575; owner row 413 R2: "one or two short news lines that explain a real price move of that week")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// The server owns them: public.week_turn posts, at each weekly turn, the pair whose listed price rose most and the one that fell most,
// from the two lists themselves; world.week_news serves those rows. This prints them, worded as every news headline is (newsWords.ts).
// HQ tells both (under My route); Trade tells the one at the city in hand (`port` is that city's code) and nothing else.
// Dark, before the second list, or with nothing at this city, it draws NOTHING (no element, no space).

export function WeekNewsLine({ port = null, className = '' }: { port?: string | null; className?: string }) {
  const t = useT()
  const locale = useLocale()
  const portById = useWorld((s) => s.portById)
  const items = useWeekNews().filter((i) => port === null || (i.port_id !== null && portById[i.port_id]?.code === port))
  if (items.length === 0) return null
  return (
    <ul className={`flex min-w-0 flex-col gap-1 ${className}`} aria-label={t('week.news')} data-testid="week-news">
      {items.map((i) => (
        <li key={i.id} className="flex min-w-0 items-center gap-2 text-t-caption text-ink" data-testid="week-news-line" data-port={i.port_id ?? undefined}>
          <Icon name="wreath" size={14} />
          <span className="min-w-0">{newsHeadline(i, locale)}</span>
        </li>
      ))}
    </ul>
  )
}
