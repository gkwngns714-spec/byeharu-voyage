import { Icon } from '../components/ui'
import { useLocale, useT } from '../lib/i18n'
import { newsHeadline } from './newsWords'
import type { NewsItem } from '../lib/rpc'
import { useWeekToldAt } from './useWeek'

// ═════════════════════════════════════════════════════════════════════════════════════════
// THE WEEK'S LINES (0576; owner row 413 R2: "one or two short news lines that explain a real price move of that week"; 0599: the rumour)
// ═════════════════════════════════════════════════════════════════════════════════════════
// The server owns them: public.week_turn posts, at each weekly turn, the pair whose listed price rose most and the one that fell most,
// from the two lists themselves, and how last week's rumours turned out; public.week_rumour posts Saturday's rumour; world.week_news
// serves those rows. This prints them, worded as every news headline is (newsWords.ts).
// `WeekLineRow` is the one row (HQ's week paper draws its lines with it: features/city/route/WeekPaperLines.tsx). `WeekNewsLine` is
// Trade's: the ONE line about the city in hand (`port` is that city's code), the rumour about it before the turn's news of it.
// Dark, before the second list, or with nothing at this city, it draws NOTHING (no element, no space).

/** One line of the week, as a list row: a rumour (`week-rumour-line`) or a line of the turn's news (`week-news-line`). */
export function WeekLineRow({ item }: { item: NewsItem }) {
  const locale = useLocale()
  return (
    <li
      className="flex min-w-0 items-center gap-2 text-t-caption text-ink"
      data-testid={item.kind.startsWith('WEEK_RUMOUR') ? 'week-rumour-line' : 'week-news-line'}
      data-kind={item.kind}
      data-port={item.port_id ?? undefined}
    >
      <Icon name="wreath" size={14} className="shrink-0" />
      <span className="min-w-0">{newsHeadline(item, locale)}</span>
    </li>
  )
}

export function WeekNewsLine({ port, className = '' }: { port: string; className?: string }) {
  const t = useT()
  const item = useWeekToldAt(port)[0]
  if (item === undefined) return null
  return (
    <ul className={`flex min-w-0 flex-col gap-1 ${className}`} aria-label={t('week.news')} data-testid="week-news">
      <WeekLineRow item={item} />
    </ul>
  )
}
