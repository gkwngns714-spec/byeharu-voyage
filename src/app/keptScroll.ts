import { useEffect } from 'react'

// A TAB KEEPS ITS PLACE (owner row 406, Leg 0: "scroll position is lost on leaving a tab").
//
// Each screen owns its own scroll (one `.bv-scroll` box under the shell's <main>), and a tab left is a screen unmounted: coming back
// drew it from its head. The shell now remembers where each tab's page stood (by its path) and gives it
// back when she returns. The page is drawn from reads that land a little later, so the place is given back once the page is long
// enough to hold it; her own scroll in the meantime wins, and nothing is given back after it. A link that opens something on a tab
// (a path with a question: `/city?sheet=…`) lands where that link says, not where she last stood.

//
// AND IT OUTLASTS A RELOAD (owner row 406, Leg 6: "remembered: scroll per tab"): the places are written to this browser's local
// storage as they are read, and a tab opened again starts where its page stood. A reload by the browser's own button is no press
// the page hears, so the place is read once more as the page is put away (`pagehide`).
const KEY = 'byeharu-voyage.scroll.v1'

function stored(): Map<string, number> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return new Map()
    return new Map(Object.entries(parsed).filter((e): e is [string, number] => typeof e[1] === 'number' && Number.isFinite(e[1]) && e[1] >= 0))
  } catch {
    return new Map()
  }
}

const kept = stored()

function keep(path: string, top: number): void {
  if (kept.get(path) === top) return
  kept.set(path, top)
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(kept)))
  } catch {
    // storage refused (a private window): the places hold for this visit only
  }
}

/** How long a returning page may take, once its first read has landed, to grow long enough for its place to be given back. */
const WAIT_MS = 8000
/** The most a page's first read is waited for (a world still opening shows its skeleton; a reload waits for the whole world). */
const OPEN_MS = 60_000
/** A page still drawing its first read wears this class (components/ui/Skeleton.tsx; the specs' appReady.fixture reads the same). */
const OPENING = '.animate-pulse'

export function useKeptScroll(box: HTMLElement | null, path: string, asked: boolean): void {
  useEffect(() => {
    if (!box) return
    const scroller = () => box.querySelector<HTMLElement>('.bv-scroll')
    const want = asked ? 0 : (kept.get(path) ?? 0)
    // settled: the place was given back, or there was none to give, or she scrolled herself, or the wait ran out
    let settled = want <= 0
    // THE WAIT COUNTS FROM THE PAGE'S FIRST READ, not from the shell's mount: after a reload the world opens first (a skeleton, for
    // ten seconds and more on a slow machine), and a wait that ran out under the skeleton gave nothing back (CI, 2026-12-08)
    let stop = 0
    const giveBack = () => {
      if (settled) return
      const el = scroller()
      // the first read has landed: the page scrolls, and no skeleton stands in it (an empty shell, just mounted, is not a landed page)
      if (stop === 0 && el !== null && el.scrollHeight > el.clientHeight && box.querySelector(OPENING) === null) stop = window.setTimeout(own, WAIT_MS)
      if (!el || el.scrollHeight - el.clientHeight < want) return
      el.scrollTop = want
      settled = true
    }
    // WHERE SHE STANDS IS READ AT HER OWN PRESSES, never from the page's scroll events: a tab is left by a press (the bar, a link, a
    // key, the browser's Back), and that press reads the place while the page is still whole. A page being taken down fires scroll
    // events of its own as it shrinks (its place clamped to 360, then 0), and those are not where she was.
    const read = () => {
      const el = scroller()
      if (settled && el !== null) keep(path, el.scrollTop)
    }
    const own = () => {
      settled = true
    }
    const press = () => {
      read()
      own()
    }
    window.addEventListener('pointerdown', press, true)
    window.addEventListener('keydown', press, true)
    window.addEventListener('popstate', read, true)
    window.addEventListener('pagehide', read)
    box.addEventListener('wheel', own, { capture: true, passive: true })
    box.addEventListener('touchmove', own, { capture: true, passive: true })
    const grown = new MutationObserver(giveBack)
    grown.observe(box, { childList: true, subtree: true })
    const cap = window.setTimeout(own, OPEN_MS)
    giveBack()
    return () => {
      window.clearTimeout(stop)
      window.clearTimeout(cap)
      grown.disconnect()
      window.removeEventListener('pointerdown', press, true)
      window.removeEventListener('keydown', press, true)
      window.removeEventListener('popstate', read, true)
      window.removeEventListener('pagehide', read)
      box.removeEventListener('wheel', own, true)
      box.removeEventListener('touchmove', own, true)
    }
  }, [box, path, asked])
}
