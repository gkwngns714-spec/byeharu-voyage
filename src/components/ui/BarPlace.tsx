import { useContext, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { BAR_PLACE_CLASS, BarPlaceContext } from './barPlaceContext'

// THE PLACE IN THE TOP BAR (2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "ONE top bar, the same on every tab: the
// place or the tab's name in the name face, the game date, the purse").
//
// A screen says WHERE THE PLAYER IS once, and it says it in the bar: `<BarPlace>Trade</BarPlace>` (the tab's word, which is
// what `Sheet` mounts for its `title`), or a flag and a city. It is the screen's ONE <h1>.
//
// WHAT STANDS HERE IS PRINTED WHOLE (the owner's rule, absolute: a name is never cut with "…"). The bar gives it the room the
// date and the purse leave, on up to TWO lines on a phone (the bar is 52 px there, and the name's line is 24), turning only at
// a space (`BAR_PLACE_CLASS`). Measured 2026-12-03 at 320 px with a nine-digit purse: the longest harbour names of the world
// (data/ports.json: "Santa Cruz de Tenerife", "Machilipatnam") stand whole (tests/nav.geometry.spec.ts).
//   A TAB'S WORD  goes in as it is: `<BarPlace>{title}</BarPlace>`.
//   A NAME        (a city, a fleet) goes in through `Clip`, as a name does everywhere: `<BarPlace><Clip>{city}</Clip></BarPlace>`,
//                 so it wears `data-name` and tests/names.whole.spec.ts reads it.
// A screen that mounts none (the Map, a screen still loading) leaves the slot empty and the bar prints the tab's own word
// (src/app/TopBar.tsx). Outside the shell there is no bar: this draws nothing, and `Sheet` prints its title at the head of the
// page instead.

export function BarPlace({ children }: { children: ReactNode }) {
  const slot = useContext(BarPlaceContext)
  if (slot === null) return null
  return createPortal(
    <h1 className={BAR_PLACE_CLASS} data-testid="page-title">
      {children}
    </h1>,
    slot,
  )
}
