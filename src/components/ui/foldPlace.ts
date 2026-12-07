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
/** The fold control that held that press, kept by itself: what was pressed INSIDE it may be drawn anew by the press's own answer (a
 *  fleet card's picture), and a press that is no longer in the page named no control, so its fold was never brought onto the glass
 *  (owner row 406, Leg 0: a fleet's fold opened 260 px under the glass's foot). */
let lastTrigger: HTMLElement | null = null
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
  lastTrigger = target.closest<HTMLElement>('[data-fold-trigger]')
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

/** A FOLD THAT TOOK THE PLACE OF THE ONE IT WAS OPENED FROM IS READ FROM ITS HEAD (her sheet's Change opens Assign and her sheet goes;
 *  owner row 406, Leg 0: the view was left on a blank part of the new sheet's middle, where Change had stood). Once it is laid out, a
 *  head that stands above the glass, or under its foot, is brought to the glass's top. Only for that press: any other fold keeps the
 *  law (opened where she can see it, nothing moves). */
export function showFoldHead(selector: string): void {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(selector)
      if (!el) return
      const scroller = scrollerOf(el)
      const glass = glassOf(scroller)
      const top = el.getBoundingClientRect().top
      if (top >= glass.top && top + HEAD_PX <= glass.bottom) return
      scroller.scrollTo({ top: scroller.scrollTop + Math.round(top - glass.top - EDGE_PX), behavior: 'auto' })
    }),
  )
}

/** THE CONTROL THAT OPENED A FOLD (the one the player pressed last, or what holds it): the one that wears the fold mark (`FOLD`,
 *  Fold.tsx), or null when the press was no marked control (a link's sheet, an arrival). */
export function pressedTrigger(): HTMLElement | null {
  if (lastPress?.isConnected) return lastPress.closest<HTMLElement>('[data-fold-trigger]')
  return lastTrigger?.isConnected ? lastTrigger : null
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

/** The name of the nearest NAMED slot round `slot` (the area a nameless fold's own slot stands in), or ''. */
function outerName(slot: HTMLElement): string {
  for (let area = slot.parentElement?.closest('[data-fold-area]')?.parentElement?.closest('[data-fold-area]'); area; area = area.parentElement?.closest('[data-fold-area]')) {
    const own = Array.from(area.children).find((c) => c.hasAttribute('data-fold-slot'))
    const name = own?.getAttribute('data-fold-slot')
    if (name && name !== 'top') return name
  }
  return ''
}

/** Where this page unfolds: a slot on HQ, or null (a pop-up page, as everywhere else). ONCE FOLDED IT STAYS A FOLD: a named area that
 *  is drawn again (its row re-drawn by a read) is found again by its name, else HQ's top slot. It never turns into a page mid-way (the
 *  CI run of 2026-12-02: the worker list re-drew under an open Assign and the fold flashed up as a full page). */
export function useFoldSlot(): HTMLElement | null {
  const folding = useContext(DetailFoldContext)
  const [first] = useState(() => {
    const el = folding ? findSlot() : null
    return el ? { el, name: el.getAttribute('data-fold-slot') ?? '', outer: outerName(el) } : null
  })
  if (!first) return null
  if (first.el.isConnected) return first.el
  // A PAGE THAT TAKES THE PLACE OF THE FOLD IT WAS OPENED FROM (her sheet's Change opens Assign, and her sheet goes): the slot it
  // was given went with that fold. It stands where that fold stood, in the named area round it (her own row's), not at HQ's head
  // (owner row 406, Leg 0: Change landed on a blank part of a sheet that had opened over the desk).
  const named = first.name || first.outer
  const again = named ? document.querySelector<HTMLElement>(`[data-fold-slot="${CSS.escape(named)}"]`) : null
  return again ?? document.querySelector<HTMLElement>(TOP) ?? first.el
}

/** How much of a fold's head must stand on the glass for it to count as seen (or all of it, when it is shorter). */
const HEAD_PX = 120
/** The gap kept between the glass's edges and what is brought onto it. */
const EDGE_PX = 8

/** THE GLASS A FOLD OPENS ON: its scroller's box within the window, less the phone's tab bar where the bar stands over its foot. */
function glassOf(scroller: HTMLElement): { top: number; bottom: number } {
  const own = scroller === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : scroller.getBoundingClientRect()
  const top = Math.max(0, own.top)
  let bottom = Math.min(window.innerHeight, own.bottom)
  const bar = document.querySelector('[data-testid="nav-bar"]')?.getBoundingClientRect()
  // the phone's bar stands across the glass's foot; from `lg` the nav is a rail down the side (its top is the window's), never the foot
  if (bar && bar.height > 0 && bar.top > (top + bottom) / 2 && bar.top < bottom && bar.bottom >= bottom - 1) bottom = bar.top
  return { top, bottom }
}

/** A FOLD OPENED OUT OF SIGHT IS BROUGHT ONTO THE GLASS (the play reviews of 2026-12-06, desktop 11 and phone 10: Invest, Report, Orders
 *  and New fleet opened under the glass's foot, or behind the tab bar, and only the chevron turned, so the press looked dead). The law
 *  of 2026-12-03 stands (a fold that opens where she can see it scrolls NOTHING; the page is hers to scroll): only when the fold's head
 *  is not on the glass is the page scrolled, by the least that shows it (as `scrollIntoView` 'nearest': its foot onto the glass, never
 *  past its head), and NEVER SO FAR THAT THE CONTROL SHE PRESSED LEAVES THE GLASS. Smooth, unless she asked for less motion. This scroll
 *  is not hers: the fold's close still gives back the page as it stood at the press (Fold.tsx `useScrollBack`).
 *  Returns the pixels it scrolled (0: nothing). */
export function revealOpened(el: HTMLElement, trigger: HTMLElement | null): number {
  if (!trigger?.isConnected || !el.isConnected) return 0
  // A CONTROL THAT MUST STAND STILL (`data-fold-still`: a fleet's picture on Fleets, tests/fleets.design.spec.ts law h: a press on her
  // picture moves nothing at or above it). Its fold opens under her card and the page is not scrolled for it; the control itself
  // shows that it is open (its mark turns), and the page is hers to scroll.
  if (trigger.hasAttribute('data-fold-still')) return 0
  const scroller = scrollerOf(el)
  const glass = glassOf(scroller)
  const box = el.getBoundingClientRect()
  // its head is on the glass: nothing moves
  if (glass.bottom - box.top >= Math.min(box.height, HEAD_PX)) return 0
  const need = Math.min(box.bottom - (glass.bottom - EDGE_PX), box.top - (glass.top + EDGE_PX))
  const room = trigger.getBoundingClientRect().top - (glass.top + EDGE_PX)
  const by = Math.round(Math.min(need, room))
  if (by <= 0) return 0
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  scroller.scrollTo({ top: scroller.scrollTop + by, behavior: still ? 'auto' : 'smooth' })
  return by
}
