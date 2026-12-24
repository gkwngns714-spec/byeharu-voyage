import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import { hasCloud, supabase } from '../lib/supabase'
import { signedInBySignUp } from './signUpResult'
import { markKnownBrowser } from './knownBrowser'
import { authErrorKey, type AuthErrorKey } from './authError'
import { cmdDeleteAccount } from '../lib/rpc'
import { fromError, fromPayload, type RpcResult } from '../lib/rpc/result'
import type { AccountDeleted } from '../lib/rpc/types'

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
  /** `error` is a dictionary key (store/authError.ts): a page prints the game's line, never Supabase's text. */
  signUp: (email: string, password: string) => Promise<{ error: AuthErrorKey | null; signedIn: boolean }>
  signIn: (email: string, password: string) => Promise<{ error: AuthErrorKey | null; signedIn: boolean }>
  signOut: () => Promise<void>
  /** Change the signed-in account's password (Account). */
  changePassword: (password: string) => Promise<{ error: AuthErrorKey | null }>
  /** Delete the signed-in account for good (0593). `confirm` is the company's name, typed (DELETE with no company). */
  deleteAccount: (confirm: string) => Promise<RpcResult<AccountDeleted>>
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
 *
 * A SIGNED-OUT VISITOR (tests/auth.errors.spec.ts, launch 2026-12-22): `email: null` is the live game's cold start, nobody signed in and
 * no world opened, so the gate stays shut on the sign-in page. `refuse` is what the auth server answers a sign-in, a sign-up or a
 * password change there, handed through the same reader a real refusal goes through (store/authError.ts).
 */
interface AuthFixtureWindow {
  __BV_AUTH_FIXTURE__?: { email: string | null; refuse?: { name?: string; code?: string; message: string } }
  __BV_AUTH_CALLS__?: { signOut: number; deleteAccount?: number }
}
const authFixture = () => (typeof window === 'undefined' ? undefined : (window as AuthFixtureWindow).__BV_AUTH_FIXTURE__)

/** No server is configured (a local build): the fixture's refusal when a spec set one, else "No server." */
const noCloud = (): AuthErrorKey => {
  const refuse = authFixture()?.refuse
  return refuse ? authErrorKey(refuse) : 'support.authNoServer'
}

/** What a delete that the server's function could not answer says (not deployed, or it failed before its own answer). */
const DELETE_FAULT_SENTENCE = 'That did not work. Nothing was deleted. Try again.'

export const useAuthStore = create<AuthState>((set) => ({
  mode: hasCloud ? 'cloud' : 'local',
  session: null,
  user: null,
  authed: false,
  loading: true,

  signUp: async (email, password) => {
    if (!supabase) return { error: noCloud(), signedIn: false }
    const { data, error } = await supabase.auth.signUp({ email, password })
    return { error: error ? authErrorKey(error) : null, signedIn: !error && signedInBySignUp(data.session) }
  },

  signIn: async (email, password) => {
    if (!supabase) return { error: noCloud(), signedIn: false }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error ? authErrorKey(error) : null, signedIn: !error }
  },

  changePassword: async (password) => {
    if (!supabase) return { error: noCloud() }
    const { error } = await supabase.auth.updateUser({ password })
    return { error: error ? authErrorKey(error) : null }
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

  /**
   * DELETE THE ACCOUNT (0593; the app stores ask for it: who can sign up can delete the account inside the app).
   *
   * Two things end, in this order: the game's side (`cmd.delete_account`: the company closes by the one way a company closes, and what
   * names the player is removed, in one transaction), then the sign-in itself. A database function may not remove a sign-in: Supabase
   * removes one through its admin call, which needs the service key, and that key is never in a browser. So signed in to a server this
   * asks the server's own `delete-account` function (supabase/functions/delete-account), which calls the door WITH THIS SESSION (the
   * account is the session's; no id is sent) and then removes the sign-in. Its answer is the door's own envelope, read by the one reader.
   *
   * After it the session in this browser is closed without asking the server (there is none left to ask), `authed` goes false and the
   * gate lands on the sign-in page. A refusal changes nothing here and is handed back to be printed.
   *
   * NO SERVER (a local build): there is no sign-in to remove. The door alone is asked, and only a spec's signed-in captain
   * (`__BV_AUTH_FIXTURE__`) has a gate to close; the screens do not draw the press for a browser-only world.
   */
  deleteAccount: async (confirm) => {
    if (!supabase) {
      const r = await cmdDeleteAccount(confirm)
      if (r.ok && authFixture() !== undefined) {
        const w = window as AuthFixtureWindow
        w.__BV_AUTH_CALLS__ = { signOut: w.__BV_AUTH_CALLS__?.signOut ?? 0, deleteAccount: (w.__BV_AUTH_CALLS__?.deleteAccount ?? 0) + 1 }
        w.__BV_AUTH_FIXTURE__ = undefined
        set({ session: null, user: null, authed: false, loading: false })
      }
      return r
    }
    let r: RpcResult<AccountDeleted>
    try {
      const { data, error } = await supabase.functions.invoke<unknown>('delete-account', { body: { confirm } })
      if (error) throw error
      r = fromPayload<AccountDeleted>(data)
    } catch (err) {
      // no connection says so (the one reader); any other fault of the function is not a player's words
      const fault = fromError(err)
      return { ok: false, refusal: fault.code === 'E_TRANSPORT' ? fault : { ...fault, code: 'E_SERVER', sentence: DELETE_FAULT_SENTENCE } }
    }
    // the sign-in is gone on the server: close this browser's copy of the session without asking it
    if (r.ok) await supabase.auth.signOut({ scope: 'local' })
    return r
  },

  init: () => {
    if (!supabase) {
      // Local mode: there is no session to wait for. Open the gate immediately rather than
      // leaving the app on its boot skeleton forever.
      const fx = authFixture()
      if (fx !== undefined) {
        if (fx.email === null) {
          set({ mode: 'cloud', session: null, user: null, authed: false, loading: false })
          return () => {}
        }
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
