import { test, expect, type Page } from '@playwright/test'
import { authErrorKey } from '../src/store/authError'
import { fromError } from '../src/lib/rpc/result'
import { reachable, PHONE } from './appReady.fixture'

// A REFUSED SIGN-IN SPEAKS THE GAME'S WORDS (launch 2026-12-22). The auth store returned Supabase's own text, so a dropped connection read
// "Failed to fetch" on the sign-in page. Every refusal now goes through one reader (store/authError.ts) and a page prints the dictionary
// line. The served build is a LOCAL build with no auth server, so the browser legs stand a signed-out visitor at the sign-in page through
// `window.__BV_AUTH_FIXTURE__` (`email: null`) and name what the auth server answers (`refuse`): the same reader reads it.

test('the reader: no connection, wrong login, taken email, anything else', () => {
  // what supabase-js hands back when fetch itself fails (AuthRetryableFetchError, status 0), and the browser's own TypeError
  expect(authErrorKey({ name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' })).toBe('codes.E_TRANSPORT')
  expect(authErrorKey(new TypeError('Load failed'))).toBe('codes.E_TRANSPORT')
  expect(authErrorKey({ name: 'AuthApiError', status: 400, code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe('support.authWrong')
  expect(authErrorKey({ name: 'AuthApiError', status: 422, code: 'user_already_exists', message: 'User already registered' })).toBe('support.authTaken')
  expect(authErrorKey({ name: 'AuthApiError', status: 422, code: 'email_exists', message: 'x' })).toBe('support.authTaken')
  // a refusal that trying again as it is never mends says what to change, not "Try again"
  expect(authErrorKey({ name: 'AuthApiError', status: 422, code: 'same_password', message: 'New password should be different from the old password.' })).toBe('support.passwordSame')
  expect(authErrorKey({ name: 'AuthWeakPasswordError', status: 422, code: 'weak_password', message: 'Password should be at least 6 characters.' })).toBe('support.passwordShort')
  expect(authErrorKey({ name: 'AuthApiError', status: 400, code: 'email_address_invalid', message: 'Email address "a@b" is invalid' })).toBe('support.authEmail')
  expect(authErrorKey({ name: 'AuthApiError', status: 429, code: 'over_request_rate_limit', message: 'Request rate limit reached' })).toBe('support.authSlow')
  expect(authErrorKey({ name: 'AuthApiError', status: 400, code: 'toString', message: 'x' })).toBe('support.authFailed')
  expect(authErrorKey({ name: 'AuthApiError', status: 500, code: 'unexpected_failure', message: 'Database error' })).toBe('support.authFailed')
  expect(authErrorKey(null)).toBe('support.authFailed')
})

test('a game call that never reached the server says No connection, not the browser\'s words', () => {
  // PostgREST's client hands a failed fetch over as a plain object: no name, an empty code, the TypeError in the message
  const cloud = fromError({ message: 'TypeError: Failed to fetch', details: 'TypeError: Failed to fetch\n    at …', hint: '', code: '' })
  expect(cloud.code).toBe('E_TRANSPORT')
  expect(cloud.sentence).toBe('No connection. Try again.')
  expect(fromError(new TypeError('NetworkError when attempting to fetch resource.')).sentence).toBe('No connection. Try again.')
  // a server's own fault keeps its words
  expect(fromError({ code: 'XX000', message: 'boom' }).code).toBe('E_SERVER')
})

type Refuse = { name?: string; code?: string; message: string }

for (const glass of [PHONE, { width: 1440, height: 900 }]) {
  test.describe(`A refused sign-in at ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass })

    const visitor = (page: Page, refuse: Refuse, known: boolean) =>
      page.addInitScript(
        ([r, k]) => {
          ;(window as unknown as { __BV_AUTH_FIXTURE__?: { email: null; refuse: Refuse } }).__BV_AUTH_FIXTURE__ = { email: null, refuse: r as Refuse }
          if (k) localStorage.setItem('bv:signed-in', '1') // a browser someone signed in on opens on Sign in (store/knownBrowser.ts)
        },
        [refuse, known] as const,
      )

    const press = async (page: Page, button: string) => {
      await page.goto('auth')
      const paper = page.getByTestId('auth-paper')
      const submit = paper.locator('button[type="submit"]')
      await expect(submit).toHaveText(button, { timeout: 60_000 })
      await paper.locator('input[type="email"]').fill('ana@example.com')
      await paper.locator('input[type="password"]').fill('secret-word')
      await submit.click()
      return page.getByTestId('auth-error')
    }

    const noScroll = async (page: Page) =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'the page scrolls sideways').toBe(true)

    test('no connection', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await visitor(page, { name: 'AuthRetryableFetchError', message: 'Failed to fetch' }, true)
      const line = await press(page, 'Sign in')
      await expect(line).toHaveText('No connection. Try again.')
      await expect(page.getByTestId('auth')).not.toContainText('Failed to fetch')
      await noScroll(page)
    })

    test('a wrong email or password', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await visitor(page, { name: 'AuthApiError', code: 'invalid_credentials', message: 'Invalid login credentials' }, true)
      await expect(await press(page, 'Sign in')).toHaveText('Wrong email or password.')
      await noScroll(page)
    })

    test('too many tries: the line says to wait', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await visitor(page, { name: 'AuthApiError', code: 'over_request_rate_limit', message: 'Request rate limit reached' }, true)
      await expect(await press(page, 'Sign in')).toHaveText('Too many tries. Wait a minute.')
      await noScroll(page)
    })

    test('an email that has an account', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await visitor(page, { name: 'AuthApiError', code: 'user_already_exists', message: 'User already registered' }, false)
      await expect(await press(page, 'Create account')).toHaveText('That email has an account. Sign in.')
      await noScroll(page)
    })
  })
}
