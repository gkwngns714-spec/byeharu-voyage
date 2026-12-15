import { useCallback, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// RING THIS BUTTON (0571, the guided first week) — the one way a quest points at the real button.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// `useRingButton()(to, testid, onPress)`: goes to the tab `to`, finds the first SHOWN element with that test id (it may land a moment
// after the tab does), brings it into view and rings it: a brass ring that pulses AROUND it (`[data-quest-ring]`, index.css), drawn as
// a shadow, so nothing covers the button and nothing moves. It presses NOTHING.
// THE RING HOLDS (owner's UX plan 2026-12-15 §4): it stays until she presses the ringed button (then `onPress` runs: a look step is
// passed) or the tab changes; also when another ring starts or its step leaves the line (`stopRing`). No clock takes it away. A
// button drawn anew by its screen (a list read again) is found again and rung where it stands; the page is scrolled to it only as the ring
// starts, never later under her finger.

/** How long after the press the page may still be scrolled to the button (its tab may be opening). */
const SCROLL_MS = 6_000
const LOOK_MS = 150
const ATTR = 'data-quest-ring'

let stop: (() => void) | null = null
/** The tab the ring stands on. */
let ringTab: string | null = null

function shown(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}

/** Take the ring off, whatever it stands on. */
export function stopRing(): void {
  stop?.()
}

function ring(testids: string | readonly string[], onPress?: () => void): void {
  const wanted = typeof testids === 'string' ? [testids] : testids
  stop?.()
  let el: HTMLElement | null = null
  let scrolled = false
  const started = Date.now()

  const drop = () => {
    if (!el) return
    el.removeAttribute(ATTR)
    el.removeEventListener('click', pressed, true)
    el = null
  }
  const off = () => {
    window.clearInterval(finder)
    drop()
    if (stop === off) stop = null
  }
  const pressed = () => {
    off()
    onPress?.()
  }
  const find = () => {
    if (el && el.isConnected && shown(el)) return
    drop()
    // the first test id of the list that is SHOWN (a step whose button waits behind a fold lists the press that opens it last)
    for (const testid of wanted) {
      el = [...document.querySelectorAll<HTMLElement>(`[data-testid="${CSS.escape(testid)}"]`)].find(shown) ?? null
      if (el) break
    }
    if (!el) return
    el.setAttribute(ATTR, '')
    el.addEventListener('click', pressed, true)
    if (!scrolled && Date.now() - started < SCROLL_MS) el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    scrolled = true
  }
  const finder = window.setInterval(find, LOOK_MS)
  stop = off
  find()
}

/** The ring, as a hook: `show(to, testid, onPress?)` goes to the tab and rings the button there. */
export function useRingButton(): (to: string, testid: string | readonly string[], onPress?: () => void) => void {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  useEffect(() => {
    if (ringTab !== null && ringTab !== pathname) stopRing()
  }, [pathname])
  return useCallback(
    (to: string, testid: string | readonly string[], onPress?: () => void) => {
      if (pathname !== to) navigate(to)
      ringTab = to
      ring(testid, onPress)
    },
    [navigate, pathname],
  )
}
