import { test, expect, type Page } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'

// LOG OUT ON THE MENU (owner row 409, 2026-12-08: "i want a log out button on menu too").
//
// The Menu's Log out is THE SAME press as Profile's (src/app/SignOutPress.tsx): live only with a session, two presses (Log out, then
// Confirm) with a Cancel between, and the way out is the store's `signOut`, after which the gate lands the player on the sign-in page.
// The served build is a LOCAL build (no session), so the live legs sign a captain in through `window.__BV_AUTH_FIXTURE__`
// (store/authStore.ts), which a cloud build never reads. Measured at 320 and 1,440: the word whole on one line, at least 13 px, the
// press at least 44 px and inside the Menu's tray.

const GLASSES = [
  { width: 320, height: 568 },
  { width: 1440, height: 900 },
]

const signIn = (page: Page) =>
  page.addInitScript(() => {
    ;(window as unknown as { __BV_AUTH_FIXTURE__?: { email: string } }).__BV_AUTH_FIXTURE__ = { email: 'captain@example.test' }
  })

const signOutCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __BV_AUTH_CALLS__?: { signOut: number } }).__BV_AUTH_CALLS__?.signOut ?? 0)

async function openMenu(page: Page) {
  // History (a Menu member the launch list shows: src/app/launchList.ts, owner row 410; this was Rank, hidden at launch)
  await page.goto('ledger')
  await ready(page)
  await page.getByTestId('nav-cell-cabin').click()
  await expect(page.getByTestId('nav-group-panel')).toBeVisible()
}

/** The press is whole: its word on one line and unclipped, 13 px or more, 44 px or more each way, and inside the tray. */
async function measure(page: Page, testid: string) {
  return page.getByTestId(testid).evaluate((el) => {
    const b = el.getBoundingClientRect()
    const tray = document.querySelector('[data-testid="nav-group-panel"]')?.getBoundingClientRect() ?? null
    const font = parseFloat(getComputedStyle(el).fontSize)
    const line = parseFloat(getComputedStyle(el).lineHeight) || font * 1.5
    const words = el.textContent?.trim() ?? ''
    return {
      words,
      w: b.width,
      h: b.height,
      font,
      clipped: el.scrollWidth > el.clientWidth + 1,
      lines: (() => {
        const r = document.createRange()
        r.selectNodeContents(el)
        return new Set([...r.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))).size
      })(),
      tallerThanALine: b.height > Math.max(44, line * 2) + 1,
      inTray: tray !== null && b.left >= tray.left - 0.5 && b.right <= tray.right + 0.5 && b.top >= tray.top - 0.5 && b.bottom <= tray.bottom + 0.5,
      inGlass: b.left >= 0 && b.right <= window.innerWidth,
    }
  })
}

function laws(where: string, m: Awaited<ReturnType<typeof measure>>, word: string) {
  expect(m.words, `${where}: the press is not worded "${word}"`).toBe(word)
  expect(m.font, `${where}: the word is ${m.font} px`).toBeGreaterThanOrEqual(13)
  expect(m.h, `${where}: the press is ${m.h} px tall`).toBeGreaterThanOrEqual(44)
  expect(m.w, `${where}: the press is ${m.w} px wide`).toBeGreaterThanOrEqual(44)
  expect(m.clipped, `${where}: the word is clipped`).toBe(false)
  expect(m.lines, `${where}: the word wraps`).toBe(1)
  expect(m.tallerThanALine, `${where}: the press is taller than one line`).toBe(false)
  expect(m.inTray, `${where}: the press stands outside the Menu`).toBe(true)
  expect(m.inGlass, `${where}: the press runs off the glass`).toBe(true)
}

for (const glass of GLASSES) {
  test.describe(`Log out on the Menu at ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass })

    test('no session (a local world): the Menu shows Log out, dead, exactly as Profile does', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await openMenu(page)
      const press = page.getByTestId('menu-sign-out')
      await expect(press).toBeVisible()
      await expect(press).toBeDisabled()
      laws(`local @${glass.width}`, await measure(page, 'menu-sign-out'), 'Log out')
      await page.keyboard.press('Escape')
      await page.goto('profile')
      await ready(page)
      await expect(page.getByTestId('sign-out')).toBeDisabled()
      await expect(page.getByTestId('sign-out')).toHaveText('Log out')
    })

    test('signed in: Log out, then Cancel keeps you in; Log out, then Confirm signs you out to the sign-in page', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await signIn(page)
      await openMenu(page)
      const where = `signed in @${glass.width}`
      const press = page.getByTestId('menu-sign-out')
      await expect(press).toBeEnabled()
      laws(where, await measure(page, 'menu-sign-out'), 'Log out')

      // the first press arms it: Confirm, with Cancel before it; nothing is signed out yet
      await press.click()
      await expect(press).toHaveAttribute('data-armed', 'true')
      laws(`${where} armed`, await measure(page, 'menu-sign-out'), 'Confirm')
      laws(`${where} cancel`, await measure(page, 'menu-sign-out-cancel'), 'Cancel')
      expect(await signOutCalls(page), `${where}: the first press signed out`).toBe(0)

      // Cancel: back to Log out, still in the game, the Menu still open
      await page.getByTestId('menu-sign-out-cancel').click()
      await expect(press).toHaveAttribute('data-armed', 'false')
      await expect(press).toHaveText('Log out')
      await expect(page.getByTestId('menu-sign-out-cancel')).toHaveCount(0)
      await expect(page).toHaveURL(/\/ledger$/)
      await expect(page.getByTestId('nav-group-panel')).toBeVisible()
      expect(await signOutCalls(page), `${where}: Cancel signed out`).toBe(0)

      // Log out, then Confirm: the session ends and the gate lands on the sign-in page
      await press.click()
      await page.getByTestId('menu-sign-out').click()
      await expect(page).toHaveURL(/\/auth$/, { timeout: 30_000 })
      await expect(page.getByTestId('auth-paper')).toBeVisible()
      expect(await signOutCalls(page), `${where}: Confirm did not sign out once`).toBe(1)
    })

    test("signed in: Profile's Log out is the same press, with the same confirm", async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await signIn(page)
      await page.goto('profile')
      await ready(page)
      const press = page.getByTestId('sign-out')
      await expect(press).toHaveText('Log out')
      await press.click()
      await expect(press).toHaveText('Confirm')
      await page.getByTestId('sign-out-cancel').click()
      await expect(press).toHaveText('Log out')
      await expect(page).toHaveURL(/\/profile$/)
      await press.click()
      await press.click()
      await expect(page).toHaveURL(/\/auth$/, { timeout: 30_000 })
      expect(await signOutCalls(page)).toBe(1)
    })
  })
}
