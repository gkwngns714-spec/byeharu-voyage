import { useEffect, useRef } from 'react'
import { useFind } from './findOpen'

// THE DESKTOP'S KEYS (owner row 406, Leg 6: "1-6 tabs, / search, Enter confirms, Escape closes").
//
//   1 to 6   the nav's first six cells, in the order they stand (the bar on a phone, the rail on a desk): the cell's own press
//   /        the one search (Find.tsx)
//   Enter    confirms: the press of the confirm button in sight (`data-confirm`: the bill's Buy or Sell, a sheet's Sail or Assign),
//            on the page opened last. Only when no control has the focus: a button, a link or a box in focus keeps its own Enter.
//   Escape   closes the thing opened last. That key is NOT here: it is the back layer's (components/ui/useBackLayer.ts), the same
//            step as the browser's Back, and one authority closes a thing.
//
// A KEY THAT IS BEING TYPED IS NEVER A COMMAND: with a box, a picker or an editable line in focus (a quantity, the search's own box,
// a fleet's name) every key here is left alone, and so is any key held with Ctrl, Alt or the command key (the browser's own).
// One listener for the whole shell, mounted by the nav (NavBar.tsx), which is the one that knows its cells.

/** The focus is in something that takes typed keys. */
function typing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select'))
}

/** The focus is on something that answers Enter itself. */
function ownsEnter(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a[href], summary, [role="button"], [role="tab"], [role="option"], [role="menuitem"]') !== null
}

/** The confirm button in sight on the page opened last (a pop-up page over the screen, else the screen), or null. */
function confirmButton(): HTMLButtonElement | null {
  const pages = document.querySelectorAll<HTMLElement>('[data-detail-page]')
  const scope: ParentNode = pages.length > 0 ? pages[pages.length - 1] : document
  const shown = [...scope.querySelectorAll<HTMLButtonElement>('button[data-confirm]:not(:disabled)')].filter((b) => b.getClientRects().length > 0)
  // two confirms in sight is two questions: Enter answers neither
  return shown.length === 1 ? shown[0] : null
}

/** Mounts the shell's keys. `onCell(i)`: the nav's i-th cell pressed (0-based; the caller ignores a cell it does not have). */
export function useShellKeys(onCell: (index: number) => void): void {
  const cell = useRef(onCell)
  useEffect(() => {
    cell.current = onCell
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat) return
      if (typing(e.target)) return
      if (e.key === '/') {
        e.preventDefault()
        useFind.getState().show()
      } else if (e.key >= '1' && e.key <= '6' && e.key.length === 1) {
        cell.current(Number(e.key) - 1)
      } else if (e.key === 'Enter' && !ownsEnter(e.target)) {
        const button = confirmButton()
        if (button === null) return
        e.preventDefault()
        button.click()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
