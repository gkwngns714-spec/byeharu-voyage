import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { BAR_PLACE_CLASS, Clip, Figure, TOP_BAR_CLASS } from '../components/ui'
import { useWorld } from '../live/worldStore'
import { tabWord } from './navTabs'
import { useShellState } from './shellState'
import { COIN, formatDucatsDelta, formatGameClock, formatGameToday, formatInt, instantMs } from '../lib/format'
import { useLocale, useT } from '../lib/i18n'

// THE TOP BAR (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "ONE top bar, the same on every tab, never changing shape").
//
// THREE THINGS, ALWAYS THE SAME THREE, IN THE SAME PLACES:
//   the PLACE    left, in the name face: where the player is. A screen puts its own name here (`BarPlace`, which `Sheet` mounts
//                for its title); a screen that mounts none (the Map, a screen still opening) leaves the slot empty and the bar
//                prints the tab's word, so the bar is never blank and never a different height.
//   the DATE     the game's date and its hour: THE ONE CLOCK. Both are pure functions of the one served clock (lib/format/time.ts).
//   the PURSE    right, the figure every screen is true of.
// Beside the purse, only when they are true: what is owed, a gift just received, and (from `sm`) the reputation.
//
// WHAT WAS DELETED, and why (docs/design/ui-review-2026-12-03.md "one clock"; b-port.md "Deleted"):
//   · the Korea wall clock ("KST 14:02:11"): a second clock beside the game's. The phone's own status bar says the hour.
//   · the prices' countdown: it appeared on two tabs only, so the bar changed shape between tabs. It is Trade's own fact and it
//     stands in Trade's own content now (features/command/PricesClock.tsx).
//
// WHAT DOES NOT FIT GIVES WAY WHOLE (2026-11-14, owner row 318; kept). The right side is ONE WRAPPING LINE written from the right:
// the purse, what is owed, the gift, the date, the reputation. Whatever does not fit goes to a second line, and the box is one
// line high, so it is not drawn: nothing is ever cut in half. The NAME outranks the date (a place is never cut for a clock): the
// name takes its own width first, and is cut (through `Clip`) only when the name and the purse alone do not fit the glass.
// The first child of the right side is a strut: it makes the line the bar's own height, so the rest are centred in the bar.
//
// THE DOCUMENT'S TITLE follows the route ("Trade · Byeharu Voyage"): it never changed before, so every tab of a browser, every
// history entry and every screen reader's page announcement read the same two words.

/** 0241: how long the capital's gift shows beside the purse. */
const GIFT_SHOW_MS = 2 * 60_000

/** The site's own name, as index.html wrote it: the tail of every route's title. */
const SITE = typeof document === 'undefined' ? '' : document.title

export function TopBar({ placeRef }: { placeRef: (el: HTMLElement | null) => void }) {
  const t = useT()
  const locale = useLocale()
  const { pathname } = useLocation()
  const { nowMs } = useShellState()
  const ducats = useWorld((s) => s.ducats)
  const owed = useWorld((s) => s.player?.owed ?? 0)
  const reputation = useWorld((s) => s.player?.reputation?.balance ?? null)
  // The newest capital gift in the feed, as ONE primitive (a selector must return a stable value): "at|ducats", or null.
  const giftKey = useWorld((s) => {
    const e = s.events.find((x) => x.kind === 'CAPITAL_GIFT')
    return e ? `${e.at}|${typeof e.payload.ducats === 'number' ? e.payload.ducats : (e.ducats_delta ?? 0)}` : null
  })
  const [giftAt, giftDucats] = giftKey ? giftKey.split('|') : [null, null]
  const giftMs = instantMs(giftAt)
  const showGift = giftMs !== null && nowMs - giftMs >= 0 && nowMs - giftMs < GIFT_SHOW_MS

  const word = tabWord(locale, pathname)
  useEffect(() => {
    document.title = SITE ? `${word} · ${SITE}` : word
    return () => {
      document.title = SITE
    }
  }, [word])

  return (
    <header className={TOP_BAR_CLASS} data-testid="top-bar">
      {/* THE PLACE. The slot is where a screen's own <h1> is portalled (BarPlace); only its newest is drawn. Empty, the tab's
          word stands in its place in the same voice, as the <h1> (hidden, it is out of the accessibility tree: a page has ONE <h1>, and it
          is always here in the bar). */}
      <div className="flex min-w-0 shrink items-center">
        <div ref={placeRef} className="peer flex min-w-0 items-center [&>*:not(:last-child)]:hidden" data-testid="bar-place" />
        <h1 className={`hidden peer-empty:block ${BAR_PLACE_CLASS}`} data-testid="bar-tab-word">
          <Clip>{word}</Clip>
        </h1>
      </div>
      <div
        className="flex h-[var(--bar-h)] min-w-min flex-1 flex-row-reverse flex-wrap content-start items-center gap-x-3 overflow-hidden"
        data-testid="top-bar-right"
      >
        <span aria-hidden className="-ml-3 h-[var(--bar-h)] w-0" />
        {/* The purse. NOT hidden while the world opens: a dash holds the column, so the bar does not jump when the first read lands. */}
        <span data-testid="purse" className="shrink-0">
          <Figure value={ducats === null ? '—' : formatInt(ducats)} unit={COIN} className="text-[1.0625rem] font-bold [&>span:first-child]:text-[1.0625rem]" />
        </span>
        {owed > 0 && (
          <span data-testid="owed" className="shrink-0 text-t-caption text-warning">
            {t('shell.owed')} {formatInt(owed)}
          </span>
        )}
        {showGift && (
          <span data-testid="gift-toast" className="shrink-0 text-t-caption text-success">
            {t('shell.gift')} {formatDucatsDelta(Number(giftDucats))}
          </span>
        )}
        {/* THE ONE CLOCK: the world's date and its hour, as one unit that stays or goes whole. */}
        <span className="shrink-0 text-t-caption text-ink-muted" aria-label={t('shell.gameDate')} data-testid="bar-date">
          <span data-testid="game-date">{formatGameToday(nowMs)}</span>
          {' · '}
          <span data-testid="game-clock" className="tabular-nums">
            {formatGameClock(nowMs)}
          </span>
        </span>
        {/* 0352: Reputation, from `sm` up; on a phone it stands on the You tab and on the arrival card. */}
        {reputation !== null && (
          <span data-testid="reputation" data-value={reputation} className="hidden shrink-0 sm:inline">
            <Figure value={formatInt(reputation)} unit={t('shell.reputation')} />
          </span>
        )}
      </div>
    </header>
  )
}
