import { test, expect } from '@playwright/test'
import type { Session } from '@supabase/supabase-js'
import { signedInBySignUp } from '../src/store/signUpResult'

// SIGN-UP IS READY AT ONCE (launch blocker 2026-12-14). Prod auto-confirms accounts and sends no email, so the old
// "Check your email" note made friends wait for mail that never came. A sign-up that returns a session signs the player in;
// one that does not says the account is made and asks for a sign-in.

test('a sign-up that returns a session signs the player in', () => {
  expect(signedInBySignUp({ access_token: 'x' } as Session)).toBe(true)
})

test('a sign-up with no session leaves the player to sign in', () => {
  expect(signedInBySignUp(null)).toBe(false)
  expect(signedInBySignUp(undefined)).toBe(false)
})
