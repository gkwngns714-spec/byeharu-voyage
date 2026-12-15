import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { openHqPlace, openHqSheet, tradeOnDesk } from './desk.fixture'
import { shown as launched } from '../src/app/launchList'
import { hiddenAtLaunch } from './launchList.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// NOTHING WAS LOST — every act PORT carried, reached from HQ (docs/COMMAND_DESK.md §2.2, slice D8; renewal slice 3, 2026-12-05)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-10-17: *"delete port tab"*; 2026-12-03: *"change everything"*. PORT went, then the Office that inherited its
// buildings. This sweep walks the verb map on HQ, at the phone and the desktop, on a local build (a fresh company docked at Lisbon),
// and requires each act's doorway to stand where the map says — and the ones a fresh company can afford, to RUN:
//
//   Trade · Buy                 HQ › Market, a good's Buy → THE trade sheet in place → Buy             RUNS
//   Trade · Sell                HQ › Market › Sell, the good on board → the sheet on Sell              opens
//   City hall                   HQ › City hall                                                          opens
//   Storage                     HQ › Production — the cargo bought above stands in Cargo               opens
//   Build · Repair · Gear ·     HQ › Port › Build / Repair / Gear / Craft, where Lisbon has them       opens
//   Craft
//   Inn (hire) · Skills         HQ › Inn › Crew; the Academy's row, where Lisbon has one               opens
//   Invest                      HQ's Invest sheet                                                       opens
//   Trade from the desk         Trade › a good's bill with its Buy                                      opens
//   Old /port and /office links land on the home tab                                                   opens

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

/** A row of an open place, if this city has it: pressed, and the page or sheet it opens is waited on, then closed. */
async function opens(page: Page, row: string, shown: string, reached: string[]): Promise<void> {
  if ((await page.getByTestId(row).count()) === 0) return
  await page.getByTestId(row).click()
  await expect(page.getByTestId(shown), row).toBeVisible({ timeout: 30_000 })
  reached.push(row)
  await page.goBack()
  await expect(page.getByTestId(shown)).toHaveCount(0, { timeout: 30_000 })
}

for (const size of SIZES) {
  test.describe(`every former PORT act from HQ at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('the sweep', async ({ page, request, baseURL }) => {
      hiddenAtLaunch('townHall')  // the town hall door is hidden at launch (UX plan s.7: town hall)
      test.setTimeout(600_000)
      test.skip(
        !(await reachable(request, baseURL ?? '')),
        `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
      )
      // Old /port and /office links open the home tab.
      await page.goto('port')
      // The first sheet's reads are waited on below: not across a drift-slot edge (appReady.fixture DRIFT_SLOT_MS).
      await ready(page, { quietMs: 90_000 })
      await expect(page).toHaveURL(/\/command$/)
      await page.goto('office')
      await expect(page).toHaveURL(/\/command$/)
      await ready(page)
      await expect(page.getByRole('navigation').getByText('Port', { exact: true })).toHaveCount(0)
      await expect(page.getByRole('navigation').getByText('Office', { exact: true })).toHaveCount(0)

      // Trade · Buy — runs: the Market's Buy opens THE trade sheet over HQ, and the buy runs there
      await page.goto('city')
      await ready(page)
      await openHqPlace(page, 'market')
      await page.locator('[data-testid="trade-buy"]:enabled').first().click()
      await tradeOnDesk(page)
      await page.goBack()
      await expect(page.getByTestId('good-detail')).toHaveCount(0, { timeout: 30_000 })

      // Trade · Sell — the good now on board: its Sell opens THE trade sheet on Sell over HQ, the URL unmoved; the browser's back closes it
      await page.getByRole('tablist', { name: 'Market' }).getByRole('tab', { name: 'Sell', exact: true }).click()
      await page.locator('[data-testid="trade-sell"]:enabled').first().click()
      await expect(page.getByTestId('good-detail')).toHaveAttribute('data-side', 'sell', { timeout: 30_000 })
      await expect(page).toHaveURL(/\/city(\?|$)/)
      await expect(page.getByTestId('trade-act')).toHaveAttribute('data-act', 'sell', { timeout: 30_000 })
      await page.goBack()
      await expect(page.getByTestId('good-detail')).toHaveCount(0)

      // City hall
      await openHqPlace(page, 'hall')
      await expect(page.getByTestId('city-hall-figures')).toBeVisible({ timeout: 30_000 })

      // Production: what was just bought stands in Cargo, to put in storage (owner, 2026-11-06)
      await openHqPlace(page, 'production')
      await expect(page.getByTestId('port-production')).toBeVisible({ timeout: 30_000 })
      if (size.width < 1024) await page.getByTestId('port-production').getByRole('tab', { name: 'Cargo', exact: true }).click()
      await expect(page.getByTestId('cargo-row').first()).toBeVisible({ timeout: 30_000 })

      // Port: Build, Repair, Gear and Craft, where Lisbon has them
      const reached: string[] = []
      await openHqPlace(page, 'port')
      await opens(page, 'city-port-yard', 'port-yard', reached)
      await opens(page, 'city-port-repair', 'port-shipyard', reached)
      await opens(page, 'city-port-gear', 'port-gear', reached)
      await opens(page, 'city-port-craft', 'port-workstation', reached)

      // Inn: hire crew; the Academy's row, where Lisbon has one
      await openHqPlace(page, 'inn')
      await opens(page, 'city-inn-crew', 'inn-crew', reached)
      await opens(page, 'city-inn-academy', 'port-academy', reached)
      console.log(`@${size.width}: reached ${reached.join(', ')}`)
      // the Gear, while the launch list shows it (src/app/launchList.ts, owner row 410)
      expect(reached).toEqual(expect.arrayContaining([...(launched('gear') ? ['city-port-gear'] : []), 'city-inn-crew']))
      if (!launched('gear')) expect(reached, 'a door the launch list hides is drawn').not.toContain('city-port-gear')

      // Invest — HQ's sheet, with the Town Hall (while the launch list shows investing)
      if (launched('invest')) {
        await openHqSheet(page, 'invest')
        await expect(page.getByTestId('invest-hall')).toBeVisible({ timeout: 30_000 })
      }

      // Trade — its own tab: the docked city's goods, priced, and a good's bill with its plain Buy (2026-12-03, the port renewal: the bill is
      // in the page — under its row on a phone, the third column on the desk; a trip's bill carries the plain Buy as its brass outline)
      await page.goto('command')
      await ready(page)
      const tradeFace = page.getByTestId('desk-trade')
      const good = tradeFace.locator('[data-testid="trade-good"][data-buy]').first()
      await expect(good).toBeVisible({ timeout: 60_000 })
      await expect(good).toContainText(/\d/)
      const code = (await good.getAttribute('data-good'))!
      if ((await good.getAttribute('data-on')) === null) await good.click()
      const bill = page.getByTestId('good-detail')
      await expect(bill).toHaveAttribute('data-good', code, { timeout: 60_000 })
      await expect(bill).toHaveAttribute('data-side', 'buy')
      // buying where she lies is the basket's (owner row 408): its Add press on the good, and the basket's one press
      await expect(tradeFace.locator(`[data-testid="basket-add"][data-good="${code}"]`)).toBeVisible({ timeout: 30_000 })
      await expect(page.getByTestId('basket-go')).toHaveCount(size.width < 1024 ? 1 : 0)

      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      await page.screenshot({ path: test.info().outputPath(`sweep-${size.width}.png`) })
    })
  })
}
