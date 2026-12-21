import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, PHONE } from './appReady.fixture'

// REPORT A PROBLEM AND THE PASSWORD (0577, owner 2026-12-14). Account holds the report form and the Change password press; the sign-in
// screen holds the same form (signed out: with a name and an email) and says a forgotten password is reported there. The served build is a
// LOCAL world (no session), so a captain is signed in through `window.__BV_AUTH_FIXTURE__` (store/authStore.ts); the report goes to the
// local server's own door, `cmd.report_problem`. Measured at a phone and a desk: nothing runs off the glass.

for (const glass of [PHONE, { width: 1440, height: 900 }]) {
  test.describe(`Report a problem at ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass })

    const fixture = (page: Page) =>
      page.addInitScript(() => {
        ;(window as unknown as { __BV_AUTH_FIXTURE__?: { email: string } }).__BV_AUTH_FIXTURE__ = { email: 'captain@example.test' }
      })

    const noScroll = async (page: Page) =>
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'the page scrolls sideways').toBe(true)

    test('Account: the form sends, the password press is there', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await fixture(page)
      await page.goto('profile')
      await ready(page)
      await expect(page.getByTestId('report')).toBeVisible()
      await expect(page.getByTestId('password-change')).toBeVisible()
      await expect(page.getByTestId('report-name')).toHaveCount(0)
      const send = page.getByTestId('report-send')
      await expect(send).toBeDisabled()
      await page.getByTestId('report-text').fill('The map will not open.')
      await send.click()
      await expect(page.getByTestId('report-answer')).toContainText('Sent')
      await page.getByTestId('password-change').click()
      await expect(page.getByTestId('password-page')).toBeVisible()
      await noScroll(page)
    })

    test('the sign-in screen: the forgotten-password line, and a signed-out report with a name and an email', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await fixture(page)
      await page.goto('profile')
      await ready(page)
      await page.getByTestId('sign-out').click()
      await page.getByTestId('sign-out').click()
      await expect(page.getByTestId('auth')).toBeVisible()
      await expect(page.getByTestId('auth-forgot')).toContainText('reset by hand')
      await expect(page.locator('[data-paper]')).toHaveCount(1) // the front keeps its one paper
      await page.getByTestId('report-open').click()
      await page.getByTestId('report-text').fill('I forgot my password.')
      await page.getByTestId('report-name').fill('Ana')
      await page.getByTestId('report-email').fill('ana@example.com')
      await page.getByTestId('report-send').click()
      await expect(page.getByTestId('report-answer')).toContainText('Sent')
      await noScroll(page)
    })

    // THE LIVE GAME'S COLD START (launch 2026-12-22): a visitor who never signed in, so no world was opened and no server was chosen yet.
    // The report answered E_NO_BACKEND and was never sent: the only way to ask for a forgotten password did nothing. The leg above
    // never saw it, because signing in first had already chosen the server.
    test('the sign-in screen, nobody ever signed in: the report is sent, and it asks for the email', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await page.addInitScript(() => {
        ;(window as unknown as { __BV_AUTH_FIXTURE__?: { email: null } }).__BV_AUTH_FIXTURE__ = { email: null }
      })
      await page.goto('auth')
      await expect(page.getByTestId('auth')).toBeVisible({ timeout: 60_000 })
      await page.getByTestId('report-open').click()
      await page.getByTestId('report-text').fill('I forgot my password.')
      const send = page.getByTestId('report-send')
      await expect(send).toBeDisabled() // the reply goes to the email: no email, no send
      await expect(page.getByTestId('report-email')).toHaveAttribute('placeholder', 'Email (for the reply)')
      await page.getByTestId('report-email').fill('ana@example.com')
      await send.click()
      await expect(page.getByTestId('report-answer')).toContainText('Sent', { timeout: 300_000 })
      await noScroll(page)
    })
  })
}
