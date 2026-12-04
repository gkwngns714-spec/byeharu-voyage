import { useState, type MouseEvent } from 'react'
import { FOLD } from '../../components/ui'

// A CODEX ROW OPENS IN PLACE (renewal 2026-12-03, docs/design/renewal-2026-12-03/b-port.md: "a row unfolds in place", the owner's
// laws 1 and 4). A press on a good, a hull or a captain opens its facts as a FOLD directly under the line of the list it stands in,
// across every column of that list: the pressed row and everything above it stay where they were. Pressing the open row again, its
// close, Escape and the browser's Back each close it, one history step (useBackLayer). Closed, the page's scroll is given back as it
// was at the press (DetailFold). There is no tray: nothing covers the page or the tab bar.
//
// WHERE THE FOLD STANDS. A list lays its rows out in as many columns as it has room for (ListPanel `columns="fit"`), so the fold goes
// after the LAST row of the pressed row's line, never between two rows of one line (that would move the neighbour). How many columns
// the list had is read off the list at the press (its grid's tracks), once.

/** The one open item of a face, by key, and the columns its list stood in at the press. */
export function useCodexFold() {
  const [open, setOpen] = useState<{ key: string; cols: number } | null>(null)
  /** The press of a row: opens its fold, or closes it when it is the one open (the fold's own back: one history step). */
  const press = (key: string) => (e: MouseEvent<HTMLElement>) => {
    // the row is lit while its fold stands (DetailFold sets `aria-expanded` on the control that opened it): only then is the press a close.
    // An item filtered out of the list and back is not open any more, whatever was kept.
    if (open?.key === key && e.currentTarget.getAttribute('aria-expanded') === 'true') {
      window.history.back()
      return
    }
    const body = e.currentTarget.closest('[data-list-body]')
    const tracks = body ? getComputedStyle(body).gridTemplateColumns.split(' ').filter(Boolean).length : 1
    setOpen({ key, cols: Math.max(1, tracks) })
  }
  /** Does the fold stand after row `i` of a run of `n` rows (a group under one heading), whose keys `keyOf` gives? */
  const after = (i: number, n: number, keyOf: (i: number) => string): boolean => {
    if (open === null) return false
    const first = Math.floor(i / open.cols) * open.cols
    const last = Math.min(n - 1, first + open.cols - 1)
    if (i !== last) return false
    for (let k = first; k <= last; k++) if (keyOf(k) === open.key) return true
    return false
  }
  return { open: open?.key ?? null, press, after, close: () => setOpen(null) }
}

/** The props a row that opens a fold wears: the fold mark's (its chevron turns while the fold stands) and its press. */
export const foldRow = (onClick: (e: MouseEvent<HTMLElement>) => void) => ({ ...FOLD, chevron: true, onClick })
