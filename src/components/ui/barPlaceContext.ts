import { createContext } from 'react'

// THE TOP BAR'S PLACE SLOT (2026-12-03, "the port is a place"): the DOM node in the shell's top bar where the screen's name is
// drawn. The shell (src/app/ShellFrame.tsx) provides it; `BarPlace` (BarPlace.tsx) and `Sheet` portal the screen's ONE <h1> into
// it. Outside the shell (the /ui gallery, sign-in) there is no bar and the value is null. Kept apart from the component so the
// component file exports components only (react-refresh's rule).
export const BarPlaceContext = createContext<HTMLElement | null>(null)

/** The name's voice in the bar: the name face, one line, 22 px (18 px on a glass under 24 rem, where the date and the purse leave
 *  it the least room). The bar's own stand-in word wears it too (src/app/TopBar.tsx). */
export const BAR_PLACE_CLASS = 'min-w-0 font-name text-[1.125rem] min-[24rem]:text-[1.375rem] leading-7 font-bold text-ink'
