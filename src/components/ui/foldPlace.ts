import { createContext, useContext, useState } from 'react'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ OPENS IN PLACE (owner, 2026-12-01: *"everything in hq goes to a new tab, i don't like this. make it foldable or something, no new
// page/tab"*). On HQ a pop-up page (`DetailPage`) does not stand over the glass: it UNFOLDS right under what was pressed, and HQ stays
// in view above and below it. Every other screen keeps the pop-up page (the owner's law of 2026-10-31, Detail.tsx) until the owner says
// otherwise: the fold is HQ's, by the provider HQ mounts (`DetailFolds`).
//
// WHERE A FOLD STANDS. A part of HQ that may open something marks itself a FOLD AREA (`FoldArea`: its content, then an empty SLOT). The
// press that opens a page is remembered (a capture listener of the provider: the element pressed last); the page opened goes into the
// slot of the NEAREST area round that press, so Assign unfolds under her own worker row, Records under While away, More under Best
// moves. A page opened with no press inside an area (a link's sheet, an arrival) goes into HQ's top slot. A fold is an area itself: a
// page opened from inside a fold unfolds at that fold's foot.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** True under HQ's provider: a page unfolds in place. */
export const DetailFoldContext = createContext(false)

/** Is this control under HQ's provider: does what it opens unfold in place (so it wears the fold mark)? */
export function useFolds(): boolean {
  return useContext(DetailFoldContext)
}

/** The element pressed last under the provider (set by its capture listener; read when a page mounts). */
let lastPress: Element | null = null
/** Where the page that holds the press stood AT the press (its scroller, its scrollTop): what a fold opened by it gives back. */
let pressScroll: { scroller: HTMLElement; top: number } | null = null
/** A pointer or key went down and its click has not come yet: the click is the same press, and reads no second scroll. */
let downPending = false
/** How many times she has scrolled the page herself (wheel, touch, scroll keys): a fold's close never undoes her own scroll. */
let ownScrolls = 0

/** The box that scrolls round `el` (HQ's page), or the document's. */
export function scrollerOf(el: Element): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const y = getComputedStyle(p).overflowY
    if ((y === 'auto' || y === 'scroll') && p.scrollHeight > p.clientHeight) return p
  }
  return document.scrollingElement as HTMLElement
}

const SCROLL_KEYS = new Set(['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown'])

/** THE PRESS, NOTED SYNCHRONOUSLY BEFORE ANYTHING ANSWERS IT (HQ's capture listeners, Fold.tsx DetailFolds): the element, and where its
 *  page stood. Read at pointerdown (or the key's keydown); the click that ends the same press reads nothing again, so a page shifted
 *  between the two (a box inserted, a read landing) is never taken for where she was. A click with no down before it (an assistive
 *  tech's) is a press of its own. Her own scrolling (wheel, touch, the scroll keys) drops the note: what she scrolled to is hers. */
export function notePress(e: Event): void {
  if (e.type === 'wheel' || e.type === 'touchmove' || (e.type === 'keydown' && SCROLL_KEYS.has((e as KeyboardEvent).key))) {
    pressScroll = null
    ownScrolls++
    return
  }
  const target = e.target
  if (!(target instanceof Element)) return
  lastPress = target
  if (e.type === 'click' && downPending) {
    downPending = false
    return
  }
  downPending = e.type !== 'click'
  const scroller = scrollerOf(target)
  pressScroll = { scroller, top: scroller.scrollTop }
}

/** WHERE `scroller` STOOD AT THE LAST PRESS IN IT (2026-12-04, hq.inplace market-buy at 390 on CI): a fold read the page's scroll in
 *  its own first commit, after the box just put in had shifted the page 16 px, and its close gave back that moved place. Null: no
 *  press in this page since she last scrolled it herself (a link's sheet): the fold reads the page then. */
export function scrollAtPress(scroller: HTMLElement): number | null {
  return pressScroll && pressScroll.scroller === scroller ? pressScroll.top : null
}

/** Her own scrolls so far (a fold's close compares the count before giving its scroll back a second time). */
export function ownScrollCount(): number {
  return ownScrolls
}

/** THE CONTROL THAT OPENED A FOLD (the one the player pressed last, or what holds it): the one that wears the fold mark (`FOLD`,
 *  Fold.tsx), or null when the press was no marked control (a link's sheet, an arrival). */
export function pressedTrigger(): HTMLElement | null {
  return lastPress?.isConnected ? lastPress.closest<HTMLElement>('[data-fold-trigger]') : null
}

/** THE FOLD MARK'S ONE SET OF PROPS: spread on every control that opens a fold. `aria-expanded` is false here and is flipped to true
 *  by the fold itself while it stands (Fold.tsx `useTriggerLit`); the chevron is `FoldMark`, the lit look is index.css. */
export const FOLD = { 'data-fold-trigger': '', 'aria-expanded': false } as const

const TOP = '[data-fold-slot="top"]'

/** The slot a page opened now unfolds into: the nearest fold area's round the last press, else the top slot; null off HQ. */
function findSlot(): HTMLElement | null {
  const area = lastPress?.isConnected ? lastPress.closest('[data-fold-area]') : null
  const own = area ? (Array.from(area.children).find((c) => c.hasAttribute('data-fold-slot')) as HTMLElement | undefined) : undefined
  return own ?? document.querySelector<HTMLElement>(TOP)
}

/** Where this page unfolds: a slot on HQ, or null (a pop-up page, as everywhere else). ONCE FOLDED IT STAYS A FOLD: a named area that
 *  is drawn again (its row re-drawn by a read) is found again by its name, else HQ's top slot. It never turns into a page mid-way (the
 *  CI run of 2026-12-02: the worker list re-drew under an open Assign and the fold flashed up as a full page). */
export function useFoldSlot(): HTMLElement | null {
  const folding = useContext(DetailFoldContext)
  const [first] = useState(() => {
    const el = folding ? findSlot() : null
    return el ? { el, name: el.getAttribute('data-fold-slot') ?? '' } : null
  })
  if (!first) return null
  if (first.el.isConnected) return first.el
  const again = first.name ? document.querySelector<HTMLElement>(`[data-fold-slot="${CSS.escape(first.name)}"]`) : null
  return again ?? document.querySelector<HTMLElement>(TOP) ?? first.el
}
