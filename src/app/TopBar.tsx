import { GAME_NAME } from './gameName'
import { useEffect } from 'react'
import { QuestBar } from './QuestBar'
import type { QuestLine } from './questLine'
import { useLocation } from 'react-router-dom'
import { BAR_PLACE_CLASS, Figure, ICON_BUTTON_CLASS, Icon, TOP_BAR_CLASS, TOP_BAR_ROW_CLASS, Wait } from '../components/ui'
import { useWorld } from '../live/worldStore'
import { tabWord } from './navTabs'
import { shown } from './launchList'
import { useShellState } from './shellState'
import { useFind } from './findOpen'
import { COIN, formatDucatsDelta, formatInt, instantMs } from '../lib/format'
import { useWeekLeft } from '../live/useWeek'
import { useLocale, useT } from '../lib/i18n'

// THE TOP BAR (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "ONE top bar, the same on every tab, never changing shape").
//
// THREE THINGS, ALWAYS THE SAME THREE, IN THE SAME PLACES:
//   the PLACE    left, in the name face, whole: where the player is. A screen puts its own name here (`BarPlace`, which `Sheet` mounts
//                for its title); a screen that mounts none (the Map, a screen still opening) leaves the slot empty and the bar
//                prints the tab's word, so the bar is never blank and never a different height.
//   the WEEK     the time left to the week's turn, "5d 13h left": THE ONE CLOCK (UX plan 2026-12-15, slice B7; live/useWeek.ts
//                `useWeekLeft`, the same HQ's "This week" paper prints). The game's date and hour stood here; the week is what a
//                player plans by, and a second clock beside it read as two clocks that disagree.
//   the PURSE    right, the figure every screen is true of.
//   the SEARCH   (owner row 406, Leg 6) at the right end, a 44-px button that opens the one search (Find.tsx). It is not drawn
//                for a captain with no house.
// Left of the week, only when they are true: what is owed, a gift just received, and (from `sm`) the reputation. And the guided first
// week's quest line: the bar's SECOND line on a phone held upright; beside the rail or on a phone on its side it stands on this line,
// right after the place (questPlace.ts).
//
// WHAT WAS DELETED, and why (docs/design/ui-review-2026-12-03.md "one clock"; b-port.md "Deleted"):
//   · the Korea wall clock ("KST 14:02:11"): a second clock beside the game's. The phone's own status bar says the hour.
//   · the prices' countdown: it appeared on two tabs only, so the bar changed shape between tabs. It is Trade's own fact and it
//     stands in Trade's own content now (features/command/PricesClock.tsx).
//
// THE WEEK AND THE PURSE TAKE THEIR ROOM FIRST, THE NAME GETS THE REST, AND NOTHING IS CUT (2026-12-03, the review of this bar:
// with the name first, the week wrapped out of sight on Logbook and Account and stayed on Trade, so the bar's content changed
// between tabs). The week and the purse are one block that never shrinks and never wraps: they end at the same x on every tab,
// whatever the screen is called.
//   UNDER 640 PX (the bar is 52 px): the purse stands OVER the week ("5d 13h left"), so the block is as wide as the
//     wider of the two and the name has all the rest, on up to two lines of 24 px. A name is never cut (the owner's rule):
//     at 320 px with a nine-digit purse the world's longest harbour names stand whole (tests/nav.geometry.spec.ts).
//   FROM 640 PX (the bar is 36 px): one line, the week and then the purse.
//
// WHAT IS ONLY SOMETIMES TRUE GIVES WAY WHOLE (2026-11-14, owner row 318; kept): what is owed, a gift, the reputation stand
// BETWEEN the name and the week, on ONE WRAPPING LINE written from the right. Whatever does not fit goes to a second line, and
// the box is one line high, so it is not drawn: nothing is ever cut in half, and nothing here ever moves the week or the purse.
// The first child of that line is a strut: it makes the line the bar's own height, so the rest are centred in the bar.
//
// THE DOCUMENT'S TITLE follows the route ("Trade · Byeharu Voyage"): it never changed before, so every tab of a browser, every
// history entry and every screen reader's page announcement read the same two words.

/** 0241: how long the capital's gift shows beside the purse. */
const GIFT_SHOW_MS = 2 * 60_000

/** The title index.html wrote (the name and what the game is): put back when the shell leaves. A route's own title ends with the name alone. */
const SITE_TITLE = typeof document === 'undefined' ? '' : document.title

/** `quest`: what the quest line says (questLine.ts; null: no line). `questInBar`: it stands on the bar's own line, not under it. */
export function TopBar({ placeRef, quest, questInBar }: { placeRef: (el: HTMLElement | null) => void; quest: QuestLine | null; questInBar: boolean }) {
  return (
    <header className={TOP_BAR_CLASS} data-testid="top-bar">
      <BarRow placeRef={placeRef} quest={questInBar ? quest : null} />
      {quest && !questInBar && <QuestBar line={quest} />}
    </header>
  )
}

/** The bar's first line: the place, the week left, the purse, the search. */
function BarRow({ placeRef, quest }: { placeRef: (el: HTMLElement | null) => void; quest: QuestLine | null }) {
  const t = useT()
  const locale = useLocale()
  const { pathname } = useLocation()
  const { nowMs } = useShellState()
  // THE ONE WEEK CLOCK: null until the week is served (a moving placeholder holds its room), and for a captain with no house
  const weekLeft = useWeekLeft(nowMs)
  const ducats = useWorld((s) => s.ducats)
  // the search is for a house that has things to find (the register door draws none)
  const canFind = useWorld((s) => s.phase === 'ready' && s.fleets.length > 0)
  const showFind = useFind((s) => s.show)
  const wait = t('ui.waiting')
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
    document.title = `${word} · ${GAME_NAME}`
    return () => {
      document.title = SITE_TITLE
    }
  }, [word])

  return (
    <div className={TOP_BAR_ROW_CLASS} data-testid="top-bar-row">
      {/* THE PLACE. The slot is where a screen's own <h1> is portalled (BarPlace); only its newest is drawn. Empty, the tab's
          word stands in its place in the same voice, as the <h1> (hidden, it is out of the accessibility tree: a page has ONE <h1>, and it
          is always here in the bar). */}
      <div className="flex min-w-min shrink items-center">
        <div ref={placeRef} className="peer flex min-w-min items-center [&>*:not(:last-child)]:hidden" data-testid="bar-place" />
        <h1 className={`hidden peer-empty:block ${BAR_PLACE_CLASS}`} data-testid="bar-tab-word">
          {word}
        </h1>
      </div>
      {/* THE QUEST LINE, where the frame puts it here (ShellFrame, questPlace.ts): after the place, before what is only
          sometimes true; it gives way (its words turn onto a second line) before the week and the purse, and the extras give way before it */}
      {quest && <QuestBar line={quest} inBar />}
      <div
        className="flex h-[var(--bar-row)] min-w-0 flex-1 flex-row-reverse flex-wrap content-start items-center gap-x-3 overflow-hidden"
        data-testid="top-bar-extras"
      >
        <span aria-hidden className="-ml-3 h-[var(--bar-row)] w-0" />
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
        {/* 0352: Reputation, from `sm` up; on a phone it stands on the You tab and on the arrival card. */}
        {shown('levels') && reputation !== null && (
          <span data-testid="reputation" data-value={reputation} className="hidden shrink-0 sm:inline">
            <Figure value={formatInt(reputation)} unit={t('shell.reputation')} />
          </span>
        )}
      </div>
      {/* THE WEEK AND THE PURSE: written week first (the order every reader and spec walks). Under 640 px the purse is drawn over
          the week, both ending at the bar's right edge; from 640 px they are one line. */}
      <div className="flex shrink-0 flex-col-reverse items-end sm:flex-row sm:items-center sm:gap-3" data-testid="top-bar-right">
        {/* THE ONE CLOCK: the week left, on one line. Until the week has landed, a moving placeholder as wide as it (owner row 406,
            Leg 6: a wait is not a dash). */}
        <span className="flex shrink-0 items-baseline text-t-caption whitespace-nowrap text-ink-muted" aria-label={t('shell.weekLeft')} data-testid="bar-week">
          <span className="tabular-nums">{weekLeft !== null ? t('week.left', { t: weekLeft }) : <Wait ch={11} label={wait} />}</span>
        </span>
        {/* The purse. NOT hidden while the world opens: a moving placeholder holds the column, so the bar does not jump when the first read lands. */}
        <span data-testid="purse" className="shrink-0">
          {ducats === null ? (
            <Wait ch={6} label={wait} className="text-[1.0625rem]" />
          ) : (
            <Figure value={formatInt(ducats)} unit={COIN} className="text-[1.0625rem] font-bold [&>span:first-child]:text-[1.0625rem]" />
          )}
        </span>
      </div>
      {/* THE SEARCH (owner row 406, Leg 6): the bar's fourth thing, at its right end on every screen, phone and desk: one 44-px
          button that opens the one search (Find.tsx). It never moves the week or the purse: they end where it starts. */}
      {canFind && (
        <button
          type="button"
          onClick={showFind}
          aria-label={t('shell.search')}
          title={t('shell.search')}
          className={`-mx-2 ${ICON_BUTTON_CLASS} transition hover:text-ink`}
          data-testid="find-open"
        >
          <Icon name="search" size={20} />
        </button>
      )}
    </div>
  )
}
