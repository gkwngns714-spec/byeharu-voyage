// Read by the auth store (./authStore.ts) and by the front door (app/frontDoor.ts), which must know a signed-out visitor before the game's
// script is fetched.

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
export interface AuthFixtureWindow {
  __BV_AUTH_FIXTURE__?: { email: string | null; refuse?: { name?: string; code?: string; message: string } }
  __BV_AUTH_CALLS__?: { signOut: number }
}
export const authFixture = () => (typeof window === 'undefined' ? undefined : (window as AuthFixtureWindow).__BV_AUTH_FIXTURE__)

