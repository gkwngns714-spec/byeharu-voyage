import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// RING THIS BUTTON (0571, the guided first week) — the one way a quest points at the real button.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// `useRingButton()(to, testid, onPress)`: goes to the tab `to`, finds the first SHOWN element with that test id (it may land a moment
// after the tab does), brings it into view and rings it: a brass ring that pulses AROUND it (`[data-quest-ring]`, index.css), drawn as
// a shadow, so nothing covers the button and nothing moves. It presses NOTHING. The ring comes off when she presses the button (then
// `onPress` runs: a look step is passed), when another ring starts, or after RING_MS. Every tab is reached the same way: no tab
// builds its own guide.

const FIND_MS = 6_000
const RING_MS = 12_000
const ATTR = 'data-quest-ring'

let stop: (() => void) | null = null

function shown(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}

function ring(testids: string | readonly string[], onPress?: () => void): void {
  const wanted = typeof testids === 'string' ? [testids] : testids
  stop?.()
  let el: HTMLElement | null = null
  let finder: number | null = null
  let ender: number | null = null
  const started = Date.now()

  const off = () => {
    if (finder !== null) window.clearInterval(finder)
    if (ender !== null) window.clearTimeout(ender)
    if (el) {
      el.removeAttribute(ATTR)
      el.removeEventListener('click', pressed, true)
    }
    finder = null
    ender = null
    el = null
    if (stop === off) stop = null
  }
  const pressed = () => {
    off()
    onPress?.()
  }
  const find = () => {
    // the first test id of the list that is SHOWN (a step whose button waits behind a fold lists the press that opens it last)
    let found: HTMLElement | null = null
    for (const testid of wanted) {
      found = [...document.querySelectorAll<HTMLElement>(`[data-testid="${CSS.escape(testid)}"]`)].find(shown) ?? null
      if (found) break
    }
    if (found) {
      if (finder !== null) window.clearInterval(finder)
      finder = null
      el = found
      el.setAttribute(ATTR, '')
      el.addEventListener('click', pressed, true)
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      ender = window.setTimeout(off, RING_MS)
    } else if (Date.now() - started > FIND_MS) {
      off()
    }
  }
  stop = off
  finder = window.setInterval(find, 150)
  find()
}

/** The ring, as a hook: `show(to, testid, onPress?)` goes to the tab and rings the button there. */
export function useRingButton(): (to: string, testid: string | readonly string[], onPress?: () => void) => void {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return useCallback(
    (to: string, testid: string | readonly string[], onPress?: () => void) => {
      if (pathname !== to) navigate(to)
      ring(testid, onPress)
    },
    [navigate, pathname],
  )
}
