import type { Session } from '@supabase/supabase-js'

/**
 * What a finished sign-up means for the player. The prod project auto-confirms accounts, so a successful sign-up hands back a
 * session: the player is already signed in and goes straight to the game. With no session the account still exists and the
 * player signs in by hand. One rule, read by the store and proved by tests/auth.signUp.spec.ts.
 */
export const signedInBySignUp = (session: Session | null | undefined): boolean => Boolean(session)
