import { test, expect } from '@playwright/test'
import { PHONE, reachable, ready } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { buyHere, findCarry, sailAndSell, toFace } from './deskMap.fixture'
import { HOME_TAB } from '../src/app/navTabs'
import { LAUNCH_HOME } from '../src/app/launchList'

// THE ONE HOME IS HQ (UX plan 2026-12-15, slice B6: `navTabs.HOME_TAB` and `launchList.LAUNCH_HOME` are one address, /city). The root
// opens HQ, the week; Trade and its buy buttons are one press away (the root opened Trade from 2026-11-11, S1, until then).
// The bar's second cell is worded Trade,
// and Stats lives in the Menu on a phone — still one tray away — and is its own cell on the wide rail, with You
// (owner, 2026-11-14: "make you, stats on the left side like hq, trade etc."). It names navTabs.ts so CI's rule N selects it.
for (const size of [PHONE, { width: 1280, height: 800 }]) {
  test(`a fresh world lands on HQ, Trade and its buy buttons are one press away, and the Menu is the launch list's @${size.width}`, async ({ page, request, baseURL }) => {
    test.setTimeout(420_000)
    expect(await reachable(request, baseURL ?? ''), `nothing served at ${baseURL}`).toBe(true)
    await page.setViewportSize(size)
    await page.goto('/')
    await expect(page).toHaveURL(/\/city$/)
    await ready(page)
    await expect(page.getByTestId('hq-route-row').first(), 'HQ does not show her fleet').toBeVisible({ timeout: 120_000 })
    // an address no route names opens the same home
    expect(HOME_TAB).toBe(LAUNCH_HOME)

    const bar = page.getByTestId('nav-bar')
    await expect(bar.getByTestId('nav-label-/command')).toHaveText('Trade')
    const onRail = size.width >= 1024
    const labels = (await bar.locator('[data-testid^="nav-label-"]').allInnerTexts()).map((s) => s.trim())
    // THE LAUNCH LIST (owner row 410, src/app/launchList.ts): the five screens and the Menu, on the phone's bar and the wide rail alike
    expect(labels).toEqual(['HQ', 'Trade', 'Cargo', 'Fleets', 'Map', 'Menu'])
    await bar.getByTestId('nav-cell-/command').click()
    await expect(page).toHaveURL(/\/command$/)
    await expect(page.locator('[data-testid="trade-good"][data-buy]').first(), 'no good to buy on Trade').toBeVisible({ timeout: 120_000 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'sideways scroll').toBe(true)

    // THE LAUNCH LIST's Menu (owner row 410): History and Account, with Log out under them; no hidden part is a tile
    await bar.getByTestId('nav-cell-cabin').click()
    const panel = page.getByTestId('nav-group-panel')
    await expect(panel.getByRole('link')).toHaveCount(2)
    await expect(panel.locator('a[href$="/you"], a[href$="/stats"], a[href$="/rank"], a[href$="/compendium"]')).toHaveCount(0)
    await expect(panel.getByTestId('menu-sign-out')).toBeVisible()
    if (onRail) {
      await bar.getByTestId('nav-cell-cabin').click()
      await expect(panel).toHaveCount(0)
      // the rail fits its cells: the Menu's foot is inside the window
      const foot = await bar.getByTestId('nav-cell-cabin').evaluate((e) => Math.round(e.getBoundingClientRect().bottom))
      expect(foot, 'the Menu cell is cut off the rail').toBeLessThanOrEqual(size.height)
      await bar.getByTestId('nav-cell-cabin').click()
    }
    await panel.getByRole('link', { name: 'Account', exact: true }).click()
    await expect(page).toHaveURL(/\/profile$/)
    await expect(page.getByTestId('profile')).toBeVisible({ timeout: 120_000 })
  })
}

// AFTER AN ARRIVAL WITH NO CARGO THE BUY FACE IS OPEN (UX plan 2026-12-15, slice B5: "Opens on Sell with cargo, on Buy with none, after
// every arrival and sale"). She buys, turns Trade to Sell herself and is sent to a near city, where the stop sells her hold. Landed with
// the hold empty, Trade stands on that city's Buy face with goods to buy: no empty Sell paper and no dead press.
test('landed with her hold sold, Trade opens on Buy at the city she lies in', async ({ page, request, baseURL }) => {
  test.setTimeout(LANDING_TEST_TIMEOUT_MS)
  expect(await reachable(request, baseURL ?? ''), `nothing served at ${baseURL}`).toBe(true)
  await page.setViewportSize(PHONE)
  await page.goto('command')
  await ready(page)
  const face = page.getByTestId('desk-trade')
  const board = page.getByTestId('trade-board')
  const tabs = page.getByTestId('trade-face')

  const { code, city, home } = await findCarry(page)
  await buyHere(page, code)
  // her own choice before she sails: Sell, so the Buy face after the landing is the arrival's doing
  await toFace(face, 'sell')
  await sailAndSell(page, code, city)
  await expect(tabs, 'leaving port turned the face').toHaveAttribute('data-face', 'sell')

  await arrivalCard(page, `${code} from ${home} to ${city}`)
  await page.getByTestId('arrival-close').click()
  await expect(board).toHaveAttribute('data-city', city, { timeout: 60_000 })
  await expect(board).toHaveAttribute('data-docked', 'true')
  await expect(tabs, 'landed with an empty hold, Trade is not on Buy').toHaveAttribute('data-face', 'buy')
  await expect(face.locator('[data-testid="trade-good"][data-buy]').first(), 'no good to buy after the landing').toBeVisible({ timeout: 120_000 })
  await expect(page.getByTestId('sell-empty'), 'the empty Sell paper is drawn').toHaveCount(0)
  await expect(page.getByTestId('sell-go'), 'a dead Sell press is drawn').toHaveCount(0)
})
