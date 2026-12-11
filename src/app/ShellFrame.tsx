import { useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { BarPlaceContext, railSlotClass, shellColumnClass, shellFrameClass } from '../components/ui'
import { useT } from '../lib/i18n'
import { ErrorBoundary } from './ErrorBoundary'
import { Find } from './Find'
import { NavBar } from './NavBar'
import { QuestBar } from './QuestBar'
import { useQuestInBar } from './questPlace'
import { TopBar } from './TopBar'

// THE SHELL'S FRAME — the one spelling of "status strip, page, nav" (2026-11-11, the remaster's S9).
//
// Two routes draw the game's chrome: AppShell (every tab) and the HQ (`/city`, which stands outside AppShell because it keeps its
// own clock and world beat — CityScreen.tsx says why). Each used to lay the chrome out itself, and the HQ had drawn no status strip
// at all: the one screen without the purse and the clock on top. Both now draw THIS frame, so the strip, the page and the nav
// stand the same way on every screen, and the bar-or-rail decision is screenLayout.ts's (THE SHELL), made once.
//
//   phone   the strip over the page, the 56-px bar at the foot — unchanged
//   lg      the rail down the window's left edge, the strip over the page beside it
//
// `nav` is false where there is nothing to navigate to yet (AppShell's register door). `navTestId` names the nav's slot on a screen
// whose specs read its rail by its own name (the HQ's `city-rail`).

export function ShellFrame({
  nav = true,
  navTestId,
  children,
  overlay,
  ...rest
}: {
  nav?: boolean
  navTestId?: string
  /** The page: what stands under the strip, beside the rail. */
  children: ReactNode
  /** A fixed layer over the frame (the arrival card) — outside the column, never in its flow. */
  overlay?: ReactNode
  'data-world'?: string
  'data-testid'?: string
}) {
  const t = useT()
  const { pathname } = useLocation()
  // the top bar's place slot, handed to every screen under it (BarPlace, Sheet)
  const [place, setPlace] = useState<HTMLElement | null>(null)
  // the quest line's one place (questPlace.ts): in the top bar, or above the tab bar
  const questInBar = useQuestInBar()
  return (
    <BarPlaceContext.Provider value={place}>
    <div className={`bv-sea text-ink ${shellFrameClass()}`} {...rest}>
      {/* THE SKIP LINK (2026-12-03): the first stop of the keyboard, drawn only when it has the focus. It jumps the bar and
          lands on the page; on a phone the nav is after the page already. */}
      <a
        href="#page"
        className="absolute top-2 left-2 z-[90] -translate-y-[300%] rounded-control bg-brass px-4 py-3 font-bold text-brass-ink focus:translate-y-0"
        data-testid="skip-link"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('page')?.focus()
        }}
      >
        {t('shell.skip')}
      </a>
      <div className={shellColumnClass()}>
        {/* The persistent game chrome: a 32-px STATUS STRIP — the purse, the clocks, and the market countdown on a trade screen
            (TopBar.tsx carries what it dropped and why). */}
        <TopBar placeRef={setPlace} quest={nav && questInBar} />
        {/* THE PAGE, and its net: a screen that throws is a plain refusal HERE, with the bar above and the nav beside it still
            alive (ErrorBoundary.tsx). Another tab pressed clears it (`resetKey`). */}
        <div id="page" tabIndex={-1} className="flex min-h-0 flex-1 flex-col outline-none" data-shell-page="">
          <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>
        </div>
        {/* THE QUEST BAR (0571, the guided first week): the column's foot, so on a phone held upright it stands just above the tab
            bar; beside the rail and on a phone on its side it stands in the top bar instead (questPlace.ts). Only
            where there is a nav to point along (not the register door). */}
        {nav && !questInBar && <QuestBar />}
      </div>
      {nav && (
        <div className={railSlotClass()} data-testid={navTestId}>
          <NavBar />
        </div>
      )}
      {overlay}
      {/* the one search, over any screen of the frame (Find.tsx): opened by the bar's button or `/` */}
      {nav && <Find />}
    </div>
    </BarPlaceContext.Provider>
  )
}
