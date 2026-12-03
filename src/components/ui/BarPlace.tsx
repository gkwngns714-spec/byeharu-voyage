import { useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { BAR_PLACE_CLASS, BarPlaceContext } from './barPlaceContext'
import { Clip } from './Clip'

// THE PLACE IN THE TOP BAR (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "ONE top bar, the same on every tab: the
// place or the tab's name in the name face, the game date, the purse").
//
// A screen says WHERE THE PLAYER IS once, and it says it in the bar: `<BarPlace>Lisbon</BarPlace>`, or a flag and a city, or
// the tab's word. It is the screen's ONE <h1>. The bar never changes shape for it: the slot is one line, the name takes the
// room the date and the purse leave, and a name longer than that is CUT with `…` (`Clip cut`: its full text stays readable by
// hover or press). It is the one name in the game that is cut and not wrapped: the bar is one line high on every screen.
// A screen that mounts none (the Map, a screen still loading) leaves the slot empty and the bar prints the tab's own word
// (src/app/TopBar.tsx). `Sheet` mounts one for its `title`, so every Menu screen is named in the bar with no code of its own.
// Outside the shell there is no bar: this draws nothing, and `Sheet` prints its title at the head of the page instead.

export function BarPlace({ children }: { children: ReactNode }) {
  const slot = useContext(BarPlaceContext)
  if (slot === null) return null
  return createPortal(
    <h1 className={BAR_PLACE_CLASS} data-testid="page-title">
      <Clip cut>{children}</Clip>
    </h1>,
    slot,
  )
}
