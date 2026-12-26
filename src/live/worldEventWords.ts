import { categoryLabel } from '../components/ui'
import { formatClock, formatRealShort, instantMs } from '../lib/format'
import type { WorldEvent } from '../lib/rpc'
import type { useT } from '../lib/i18n'

// THE WORDS OF A WORLD EVENT (0469; named a day ahead since 0599), from what the server served: where, which goods, how much more
// they pay, when and for how long, and, while it runs, the time left and how much of the city's want is still open.
// Used by ./WorldEventLine.tsx (Trade) and features/city/route/WeekPaperLines.tsx (HQ's week paper). Information only: no line here
// says what to carry from where (owner row 411).

type T = ReturnType<typeof useT>

/** THE ONE EVENT A SINGLE LINE TELLS (HQ's paper, Trade's strip): the one running (the soonest to end), else the next to start. */
export function leadEvent(events: readonly WorldEvent[]): WorldEvent | null {
  const at = (e: WorldEvent) => instantMs(e.live ? e.ends_at : e.starts_at) ?? Number.MAX_SAFE_INTEGER
  const by = (a: WorldEvent, b: WorldEvent) => Number(b.live) - Number(a.live) || at(a) - at(b)
  return [...events].sort(by)[0] ?? null
}

/** What the event does, in one short line: "Food, Grain it does not sell: ×2", "Fees +20%". The goods are the served kinds
 *  (`categories`), named as every good's kind is named; the city pays the event's price only for goods it does not sell itself. */
export function eventEffectWords(e: WorldEvent, t: T): string {
  if (e.effect === 'TOLL') return t('events.toll', { pct: String(Number(e.toll_pct ?? 0)) })
  return t('events.pays', { goods: e.categories.map(categoryLabel).join(', '), mult: String(Number(e.mult ?? 1)) })
}

/** The day of an instant against now, on the reader's own calendar: "Today 21:00", "Tomorrow 12:00", else the time until it. */
export function eventDayWords(atMs: number, nowMs: number, t: T): string {
  // the count of whole days on the reader's own clock (her zone's offset at that instant)
  const day = (ms: number) => Math.floor((ms - new Date(ms).getTimezoneOffset() * 60_000) / 86_400_000)
  const ahead = day(atMs) - day(nowMs)
  if (ahead === 0) return t('events.today', { at: formatClock(atMs) })
  if (ahead === 1) return t('events.tomorrow', { at: formatClock(atMs) })
  return t('events.inTime', { t: formatRealShort(atMs - nowMs) })
}

/** WHEN: announced, the day and hour it starts and how long it lasts ("Tomorrow 12:00 · 6h"); running, the time left ("4h 12m left"). */
export function eventWhenWords(e: WorldEvent, nowMs: number, t: T): string {
  const start = instantMs(e.starts_at) ?? nowMs
  const end = instantMs(e.ends_at) ?? nowMs
  if (e.live) return t('events.left', { t: formatRealShort(end - nowMs) })
  return t('events.ahead', { day: eventDayWords(start, nowMs, t), t: formatRealShort(end - start) })
}

/** WHAT IS LEFT OF THE CITY'S WANT while it runs (the server's figure): "64% still wanted", or, filled, when it wants more.
 *  Null while announced, for a toll, on a server that does not say, and while nothing of it is sold yet. */
export function eventLeftWords(e: WorldEvent, t: T): string | null {
  if (!e.live || e.left_pct === undefined || e.left_pct === null) return null
  const pct = Math.round(Number(e.left_pct))
  // all of it still wanted is the usual case and says nothing: the words stand once some of it is sold
  if (pct >= 100) return null
  if (pct > 0) return t('events.wanted', { pct: String(pct) })
  const more = instantMs(e.more_at)
  return more === null ? t('events.filled') : t('events.filledUntil', { at: formatClock(more) })
}
