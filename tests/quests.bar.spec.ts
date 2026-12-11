import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'

// THE GUIDED FIRST WEEK (0571; owner rows 412 slice 5 and 413 R1b; docs/design/open-world-start-2026-12-08/PLAN.md §7).
// A new company, on a phone (390×844, DPR 2) and a desk (1440×900):
//   Q1  THE BAR stands above the tab bar on every shell screen: "Quest 2/10 · Look at your port" (found is done), Show me and Skip;
//       nothing scrolls sideways.
//   Q2  SHOW ME goes to HQ and rings the Market's plate; it presses nothing (the plate is not open). Her own press on the plate
//       passes the look step: the bar says "Read the prices".
//   Q3  SKIP passes a step: the bar says "Buy your first cargo".
//   Q4  HIDE in Menu takes the bar away (the server's flag; proof 274 holds it on the server); SHOW brings it back.

for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const) {
  test.describe(`${size.width}`, () => {
    test.use({ locale: 'en-US', viewport: size, deviceScaleFactor: 2 })

    test('the quest bar points at the real button, ticks a look step, skips, and hides in Menu', async ({ page, request, baseURL }, info) => {
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await page.goto('command')
      await ready(page)
      const bar = page.getByTestId('quest-bar')
      await expect(bar).toBeVisible({ timeout: 120_000 })

      // Q1
      await expect(bar.getByTestId('quest-count')).toHaveText('Quest 2/10')
      await expect(bar.getByTestId('quest-title')).toHaveText('Look at your port')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'sideways').toBe(true)
      if (size.width < 1024) {
        const b = await bar.boundingBox()
        const nav = await page.getByTestId('nav-bar').boundingBox()
        expect(b && nav && Math.abs(b.y + b.height - nav.y) <= 1, 'the bar stands on the tab bar').toBe(true)
      }
      await page.screenshot({ path: info.outputPath(`quest-bar-${size.width}.png`) })

      // Q2
      await bar.getByTestId('quest-show').click()
      await expect(page).toHaveURL(/\/city$/)
      const plate = page.getByTestId('city-building-market')
      await expect(plate).toHaveAttribute('data-quest-ring', '', { timeout: 60_000 })
      await page.screenshot({ path: info.outputPath(`quest-ring-${size.width}.png`) })
      await plate.click()
      await expect(plate).not.toHaveAttribute('data-quest-ring')
      await expect(bar.getByTestId('quest-title')).toHaveText('Read the prices')

      // Q3
      await bar.getByTestId('quest-skip').click()
      await expect(bar.getByTestId('quest-title')).toHaveText('Buy your first cargo')

      // Q4
      await page.keyboard.press('Escape')
      await page.goto('command')
      await ready(page)
      await page.getByTestId('nav-bar').getByText('Menu').click()
      await page.getByTestId('menu-quests').click()
      await expect(page.getByTestId('quest-bar')).toHaveCount(0)
      // another tab: still hidden (the server's flag, asked again there)
      await page.getByTestId('nav-bar').getByText('Fleets').click()
      await expect(page).toHaveURL(/\/fleets$/)
      await expect(page.getByTestId('quest-bar')).toHaveCount(0)
      await page.getByTestId('nav-bar').getByText('Menu').click()
      await expect(page.getByTestId('menu-quests')).toHaveText('Show quests')
      await page.getByTestId('menu-quests').click()
      await expect(page.getByTestId('quest-bar')).toBeVisible({ timeout: 30_000 })
      await expect(page.getByTestId('quest-title')).toHaveText('Look at your port')
    })
  })
}
