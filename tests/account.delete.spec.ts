import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, PHONE } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// DELETE ACCOUNT ON THE GLASS (0593; the app stores ask for it: who can sign up can delete the account inside the app). Proof 286 proves
// the server. This proves what the player sees and presses, at a phone (390) and a desk (1,440):
//   * a browser-only world (no sign-in) draws no press; signed in, Account draws it LAST, in a block of its own, not in Log out's block
//     and at least one press's height away from it; 44 px, inside the glass;
//   * the press opens a page OVER Account and moves nothing on it; the page says what goes and that it cannot be undone;
//   * the red press is dead until the company's name is typed whole; no browser dialog is ever shown;
//   * pressed twice in one breath, it asks ONCE; after it the gate stands on the sign-in page;
//   * a refusal of the server's is printed in its words, the player stays signed in, and the press can be pressed again;
//   * with no company (the founding screen) the word to type is DELETE.
// The served build is a LOCAL world, so a captain is signed in through `window.__BV_AUTH_FIXTURE__` (store/authStore.ts) and the door
// asked is the local server's own `cmd.delete_account`. The sign-in's own removal (the server function) cannot run here.

const GLASSES = [PHONE, { width: 1440, height: 900 }] as const

const signIn = (page: Page) =>
  page.addInitScript(() => {
    ;(window as unknown as { __BV_AUTH_FIXTURE__?: { email: string } }).__BV_AUTH_FIXTURE__ = { email: 'captain@example.test' }
  })
const calls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __BV_AUTH_CALLS__?: { deleteAccount?: number } }).__BV_AUTH_CALLS__?.deleteAccount ?? 0)
const box = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect()
    return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null
  }, sel)
const tall = async (page: Page, sel: string) => {
  const b = await box(page, sel)
  expect(b && b.h >= 44 && b.w >= 44, `${sel} is under 44 px: ${JSON.stringify(b)}`).toBe(true)
  expect(b && b.x >= 0 && b.x + b.w <= (page.viewportSize()?.width ?? 0), `${sel} runs off the glass: ${JSON.stringify(b)}`).toBe(true)
}
const noSideScroll = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), 'the page scrolls sideways').toBe(false)
/** No browser dialog (alert, confirm, prompt) may ever open: the first one fails the test. */
const noDialogs = (page: Page) => {
  const seen: string[] = []
  page.on('dialog', (d) => {
    seen.push(`${d.type()}: ${d.message()}`)
    void d.dismiss()
  })
  return seen
}
/** A world whose companies have no city to close in: the door refuses in the server's words (E_NO_HARBOUR) and nothing is deleted. */
const refusing = () =>
  patchedWorldImage('delete-refused', async (pg) => {
    await pg.exec(`create or replace function public.company_heir(p_player uuid) returns uuid language sql stable security definer set search_path = public, pg_temp as $f$ select null::uuid $f$`)
  })

test.beforeEach(async ({ request, baseURL }) => {
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
})

test('a browser-only world (no sign-in): Account draws no Delete account', async ({ page }) => {
  await page.setViewportSize(PHONE)
  await page.goto('profile')
  await ready(page)
  await expect(page.getByTestId('house-line')).toBeVisible({ timeout: 120_000 })
  await expect(page.getByTestId('account-delete')).toHaveCount(0)
})

for (const glass of GLASSES) {
  test(`signed in, ${glass.width}: last on Account and away from Log out; the name typed; one press asks once; then the sign-in page`, async ({ page }) => {
    await page.setViewportSize(glass)
    const dialogs = noDialogs(page)
    await signIn(page)
    await page.goto('profile')
    await ready(page)
    const open = page.getByTestId('delete-open')
    await expect(open).toBeVisible({ timeout: 120_000 })
    await expect(open).toHaveText('Delete account')
    await open.scrollIntoViewIfNeeded()
    await tall(page, '[data-testid="delete-open"]')
    // its own block, the last on the page, and not beside Log out
    const place = await page.evaluate(() => {
      const del = document.querySelector('[data-testid="delete-open"]')!
      const out = document.querySelector('[data-testid="sign-out"]')!
      const d = del.getBoundingClientRect()
      const o = out.getBoundingClientRect()
      const blocks = [...document.querySelectorAll('[data-testid="profile"] [data-desk-block], [data-testid="profile"] [data-paper]')]
      const mine = del.closest('[data-desk-block]')
      const after = blocks.filter((b) => b !== mine && !mine?.contains(b) && b.getBoundingClientRect().top >= d.bottom - 1)
      return { sameBlock: !!out.closest('[data-desk-block]')?.contains(del), gap: Math.round(d.top - o.bottom), after: after.length }
    })
    expect(place.sameBlock, 'Delete account stands in the block of Log out').toBe(false)
    expect(place.gap, `Delete account is ${place.gap} px under Log out`).toBeGreaterThanOrEqual(44)
    expect(place.after, 'a block stands under Delete account').toBe(0)
    const name = (await page.getByTestId('house-line').locator('h2').innerText()).trim()

    // the page opens OVER Account: nothing behind it moves
    const behind = ['[data-testid="house-line"]', '[data-testid="profile-account"]', '[data-testid="report"]', '[data-testid="account-delete"]']
    const before = await Promise.all(behind.map((s) => box(page, s)))
    await open.click()
    await expect(page.getByTestId('delete-page')).toBeVisible()
    expect(await Promise.all(behind.map((s) => box(page, s))), 'Account moved when the Delete page opened').toEqual(before)
    await noSideScroll(page)
    await expect(page.getByTestId('delete-warning')).toContainText('email')
    await expect(page.getByTestId('delete-warning')).toContainText('company')
    await expect(page.getByTestId('delete-no-undo')).toHaveText('This cannot be undone.')

    // dead until the name is typed whole
    const press = page.getByTestId('delete-press')
    await expect(press).toBeDisabled()
    await expect(press).toHaveText('Delete forever')
    await page.getByTestId('delete-confirm').fill(name.slice(0, -1))
    await expect(press).toBeDisabled()
    await page.getByTestId('delete-confirm').fill('DELETE')
    await expect(press).toBeDisabled()
    await page.getByTestId('delete-confirm').fill(name)
    await expect(press).toBeEnabled()
    await tall(page, '[data-testid="delete-press"]')
    const pressAt = await box(page, '[data-testid="delete-press"]')
    await page.screenshot({ path: `test-results/delete-account/ready-${glass.width}.png` })

    // two taps in one breath ask once; the gate then stands on the sign-in page
    await press.dblclick()
    await expect(page.getByTestId('auth')).toBeVisible({ timeout: 120_000 })
    expect(await calls(page), 'the delete was asked more or less than once').toBe(1)
    expect(pressAt, 'the press was not measured').not.toBeNull()
    expect(dialogs, 'a browser dialog opened').toEqual([])
  })

  test(`signed in, ${glass.width}: the server's refusal is printed, nothing is deleted, the press stands where it was`, async ({ page }) => {
    await page.setViewportSize(glass)
    const dialogs = noDialogs(page)
    await signIn(page)
    await serveWorldImage(page, await refusing())
    await page.goto('profile')
    await ready(page)
    await expect(page.getByTestId('delete-open')).toBeVisible({ timeout: 120_000 })
    const name = (await page.getByTestId('house-line').locator('h2').innerText()).trim()
    await page.getByTestId('delete-open').click()
    await page.getByTestId('delete-confirm').fill(name)
    const press = page.getByTestId('delete-press')
    await expect(press).toBeEnabled()
    const before = await box(page, '[data-testid="delete-press"]')
    await press.click()
    await expect(page.getByTestId('delete-answer')).toContainText('no capital to close in', { timeout: 120_000 })
    await expect(press).toBeEnabled()
    expect(await box(page, '[data-testid="delete-press"]'), 'the refusal moved the press').toEqual(before)
    await noSideScroll(page)
    await page.screenshot({ path: `test-results/delete-account/refused-${glass.width}.png` })
    expect(await calls(page), 'a refused delete closed the session').toBe(0)
    // still signed in, the company as it was
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('delete-page')).toBeHidden()
    await expect(page.getByTestId('house-line').locator('h2')).toHaveText(name)
    expect(dialogs, 'a browser dialog opened').toEqual([])
  })

  test(`no company yet, ${glass.width}: the founding screen has the press, and the word to type is DELETE`, async ({ page }) => {
    await page.setViewportSize(glass)
    await signIn(page)
    await page.goto('ui/gates/found')
    await ready(page)
    const open = page.getByTestId('delete-open')
    await expect(open).toBeVisible({ timeout: 120_000 })
    await open.scrollIntoViewIfNeeded()
    await tall(page, '[data-testid="delete-open"]')
    await open.click()
    await expect(page.getByTestId('delete-page')).toBeVisible()
    await expect(page.getByTestId('delete-page')).toContainText('Type DELETE to confirm')
    await expect(page.getByTestId('delete-warning')).toHaveText('Your account is deleted: your email and your sign-in.')
    const press = page.getByTestId('delete-press')
    await page.getByTestId('delete-confirm').fill('delete')
    await expect(press).toBeDisabled()
    await page.getByTestId('delete-confirm').fill('DELETE')
    await expect(press).toBeEnabled()
    await noSideScroll(page)
    await page.screenshot({ path: `test-results/delete-account/bare-${glass.width}.png` })
  })
}
