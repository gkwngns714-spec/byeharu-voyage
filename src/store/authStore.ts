import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import { hasCloud, supabase } from '../lib/supabase'
import { signedInBySignUp } from './signUpResult'
import { markKnownBrowser } from './knownBrowser'

/**
 * Where this session's authority lives.
 *
 * - `cloud`  — a Supabase project. Sign-in is real; the server is the authority.
 * - `local`  — no project configured. The game runs against the local chain (D6) and there is
 *              nobody to sign in as, so the gate opens for a single local captain.
 *
 * There is ONE authority for "may this player see the game": `authed`. Every gate reads that
 * field and nothing else, so the two modes cannot drift apart.
 */
export type AuthMode = 'cloud' | 'local'

interface AuthState {
  mode: AuthMode
  session: Session | null
  user: User | null
  /** The one gate. True when the player may see the game, in either mode. */
  authed: boolean
  /** True until the initial session check completes. Guards routing. */
  loading: boolean
  /** `signedIn` is true when the sign-up itself opened a session (the account is ready and the gate opens). */
  signUp: (email: string, password: string) => Promise<{ error: string | null; signedIn: boolean }>
  signIn: (email: string, password: string) => Promise<{ error: string | null; signedIn: boolean }>
  signOut: () => Promise<void>
  /** Change the signed-in account's password (Account). */
  changePassword: (password: string) => Promise<{ error: string | null }>
  /** Wire up auth listening. Call once on app mount. */
  init: () => () => void
}

/**
 * THE TEST'S SIGNED-IN CAPTAIN (tests/menu.logout.spec.ts, owner row 409). The served build the specs run against is a LOCAL build:
 * there is no session there, so the Log out press is (rightly) dead and its confirm step and its way out could never be proved. A
 * spec that sets `window.__BV_AUTH_FIXTURE__` before the app loads gets a session-shaped state in a local build: mode `cloud`, a user
 * with that email, the gate open. `signOut` then closes it exactly as a real session's end does (`authed` false, so the gate lands on
 * the sign-in page) and counts the call in `__BV_AUTH_CALLS__`. It is read ONLY when no cloud is configured: a cloud build (the
 * live game) never looks at it. The same shape as the battle gallery's `__BV_BATTLE_FIXTURE__`.
 */
interface AuthFixtureWindow {
  __BV_AUTH_FIXTURE__?: { email: string }
  __BV_AUTH_CALLS__?: { signOut: number }
}
const authFixture = () => (typeof window === 'undefined' ? undefined : (window as AuthFixtureWindow).__BV_AUTH_FIXTURE__)

const NO_CLOUD = 'This build has no online server configured, so there is nothing to sign in to.'

export const useAuthStore = create<AuthState>((set) => ({
  mode: hasCloud ? 'cloud' : 'local',
  session: null,
  user: null,
  authed: false,
  loading: true,

  signUp: async (email, password) => {
    if (!supabase) return { error: NO_CLOUD, signedIn: false }
    const { data, error } = await supabase.auth.signUp({ email, password })
    return { error: error?.message ?? null, signedIn: !error && signedInBySignUp(data.session) }
  },

  signIn: async (email, password) => {
    if (!supabase) return { error: NO_CLOUD, signedIn: false }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error?.message ?? null, signedIn: !error }
  },

  changePassword: async (password) => {
    if (!supabase) return { error: NO_CLOUD }
    const { error } = await supabase.auth.updateUser({ password })
    return { error: error?.message ?? null }
  },

  /**
   * End the cloud session. IN LOCAL MODE THIS DOES NOTHING, AND CANNOT: the gate was never opened
   * by a session (see `init` below), so there is none to close.
   *
   * That silence was rendered as an enabled "Sign out" on Profile which did nothing when tapped —
   * no navigation, no state change, no message. The fix is NOT here: making this throw, or sign
   * the local captain out of a world they cannot get back into, would break a mode that is working
   * as designed. It is on the caller, and `features/profile/ProfileScreen.tsx` now disables the
   * control in local mode and prints why. Any future caller owes the same.
   */
  signOut: async () => {
    if (!supabase) {
      if (authFixture() === undefined) return
      const w = window as AuthFixtureWindow
      w.__BV_AUTH_CALLS__ = { signOut: (w.__BV_AUTH_CALLS__?.signOut ?? 0) + 1 }
      w.__BV_AUTH_FIXTURE__ = undefined
      set({ session: null, user: null, authed: false, loading: false })
      return
    }
    await supabase.auth.signOut()
  },

  init: () => {
    if (!supabase) {
      // Local mode: there is no session to wait for. Open the gate immediately rather than
      // leaving the app on its boot skeleton forever.
      const fx = authFixture()
      if (fx !== undefined) {
        markKnownBrowser()
        set({ mode: 'cloud', session: null, user: { email: fx.email } as User, authed: true, loading: false })
        return () => {}
      }
      set({ mode: 'local', session: null, user: null, authed: true, loading: false })
      return () => {}
    }

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) markKnownBrowser()
      set({
        session: data.session,
        user: data.session?.user ?? null,
        authed: Boolean(data.session),
        loading: false,
      })
    })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) markKnownBrowser()
      set({
        session,
        user: session?.user ?? null,
        authed: Boolean(session),
        loading: false,
      })
    })

    return () => sub.subscription.unsubscribe()
  },
}))
