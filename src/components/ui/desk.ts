import { createContext, createElement, useContext, type ReactNode } from 'react'

// THE DESK (renewal 2026-12-03, docs/design/renewal-2026-12-03/b-port.md "the desk: figures with no boxes around them, split by brass
// hairlines"; "Go: Card as the page's building block"). A page that stands on the desk wraps itself in `Desk`, and every `Card`,
// `ListPanel look="card"` and `StatStrip` inside it is drawn as a BAND OF THE DESK: no box, no fill, no corner, its head over a brass
// hairline, its figures on the bare desk. HQ is drawn that way by hand; the Menu screens (Stats, Rank, History) by this one switch of
// look, so a screen moved to the renewal changes one line and not forty cards. The shape of each block is the same either way.

const DeskContext = createContext(false)

/** True inside a page drawn on the desk. */
export function useDesk(): boolean {
  return useContext(DeskContext)
}

/** The page stands on the desk: its cards are bands parted by brass hairlines. */
export function Desk({ children }: { children: ReactNode }) {
  return createElement(DeskContext.Provider, { value: true }, children)
}
