import { test, expect } from '@playwright/test'
import type { Session } from '@supabase/supabase-js'
import { signedInBySignUp } from '../src/store/signUpResult'
import { reachable } from './appReady.fixture'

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

// SIGN-UP OPENS ON CREATE ACCOUNT FOR A NEW VISITOR (owner's UX plan 2026-12-15 §7). A browser someone signed in on before opens on
// Sign in (store/knownBrowser.ts).
test('a new visitor meets Create account; a browser she signed in on before meets Sign in', async ({ page, request, baseURL }) => {
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await page.goto('auth')
  const submit = page.getByTestId('auth-paper').locator('button[type="submit"]')
  await expect(submit).toHaveText('Create account', { timeout: 60_000 })
  await page.evaluate(() => localStorage.setItem('bv:signed-in', '1'))
  await page.reload()
  await expect(submit).toHaveText('Sign in', { timeout: 60_000 })
})
