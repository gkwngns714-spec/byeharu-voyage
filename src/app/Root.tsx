import { lazy, Suspense, useEffect, useState } from 'react'
import { FrontPage } from '../features/front/FrontPage'
import { BootSkeleton } from './BootSkeleton'
import { frontFirst } from './frontDoor'

// THE GAME IS ITS OWN SCRIPT (2026-12-24, the front page). This first script is small: the fonts, the styles, the words and the front
// page. The game (the route table, the shell, HQ, Trade and Fleets: app/App.tsx) is one script behind it, asked for on this file's
// first line of work unless the visitor is certainly new (app/frontDoor.ts), so a signed-in player waits for nothing she did not wait
// for before, and a new visitor reads the front page without the game on the wire.
const loadGame = () => import('./App').then((m) => ({ default: m.App }))
const Game = lazy(loadGame)

const FRONT_FIRST = frontFirst()
if (!FRONT_FIRST) void loadGame().catch(() => undefined)

/** A certain first visit at the root address: the front page, drawn now. Either of its presses puts the address it names in the bar and
 *  hands the tab to the game, whose router reads it (and whose own root route draws this same page if she comes Back). */
export function Root() {
  const [front, setFront] = useState(FRONT_FIRST)
  useEffect(() => {
    if (!front) return
    // the game, fetched once the page has drawn and the wire is quiet, so Play does not wait for it
    const fetchGame = () => void loadGame().catch(() => undefined)
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(fetchGame, { timeout: 4000 })
      return () => cancelIdleCallback(id)
    }
    const id = setTimeout(fetchGame, 2000)
    return () => clearTimeout(id)
  }, [front])
  if (front) {
    return (
      <FrontPage
        go={(to) => {
          window.history.pushState(null, '', `${import.meta.env.BASE_URL.replace(/\/$/, '')}${to}`)
          setFront(false)
        }}
      />
    )
  }
  return (
    <Suspense fallback={<BootSkeleton />}>
      <Game />
    </Suspense>
  )
}
