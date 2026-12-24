import { hasCloud } from '../lib/cloud'
import { authFixture } from '../store/authFixture'
import { knownBrowser } from '../store/knownBrowser'

// THE FRONT DOOR (2026-12-24, owner: "there is no website for the game"). A signed-out visitor at the game's own address reads the
// front page (features/front/FrontPage.tsx); a signed-in player goes straight into the game and never sees it drawn.
//
// WHO IS SIGNED IN is the auth store's answer and nobody else's (`authed`, store/authStore.ts): the route table asks it (App.tsx,
// `FrontGate`). This file answers a narrower question that can be asked BEFORE the game's script is on the wire: is this certainly a
// first visit? Then the front page is drawn at once from the small first script, and the game is fetched behind it. Any doubt (a browser
// someone signed in on, a stored session, a local build that opens for its one captain) loads the game as before and lets the store say.

/** Paths the two front-page presses open: Play is a new account, Sign in is an old one (features/auth/AuthPage.tsx reads `mode`). */
export const PLAY_PATH = '/auth?mode=signup'
export const SIGN_IN_PATH = '/auth?mode=signin'

/** Is the address the game's own root (index.html has already turned a 404.html deep link back into its path)? */
function atRoot(): boolean {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  const path = window.location.pathname.replace(/\/$/, '')
  return path === base
}

/** A session Supabase kept in this browser, whoever's it is and however old: its own key shape (`sb-<project>-auth-token`). Read as a
 *  doubt only, never as an answer: with one here the game loads and the store decides. */
function keptSession(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) if (/^sb-.+-auth-token/.test(localStorage.key(i) ?? '')) return true
    return false
  } catch {
    return false
  }
}

/** Nobody has signed in on this browser, for certain. A local build has no accounts: only a spec's signed-out visitor counts there. */
function firstVisit(): boolean {
  if (!hasCloud) return authFixture()?.email === null && !knownBrowser()
  return !knownBrowser() && !keptSession()
}

/** Draw the front page first, before the game's script is fetched? */
export function frontFirst(): boolean {
  return atRoot() && firstVisit()
}
