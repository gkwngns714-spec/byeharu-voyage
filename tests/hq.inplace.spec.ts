import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { LOCALES } from './korean.paused'
import { shown } from '../src/app/launchList'
import { hiddenAtLaunch } from './launchList.fixture'

hiddenAtLaunch('hqBooks', 'plates')  // HQ's folds (worker rows, Ledger, plates) are hidden at launch (UX plan 2026-12-15, slice B6): no press on HQ opens a fold

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ IN PLACE (2026-11-24, docs/design/simplify-2026-11-24.md S1)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-11-24: *"when i press HQ - city, a whole new tab shows up then i cannot go back to the previous page … i can make
// trade in HQ, or trade in trade tab. it routes to trade tab."*
//
// THE LAW: from HQ scrolled to the board, every press opens its activity IN PLACE — the URL stays `/city` — as a sheet with a visible
// back; its back arrow (or ✕), Escape and the browser's back EACH close it; and after the close HQ's scroll and its open plate are
// exactly as they were. HQ draws no City door (`city-office-city`: the second city on the Office, with no way back). Nothing scrolls
// sideways. At 390 × 844 and 1440 × 900, in English and in Korean.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const
const OUT = 'test-results/hq-in-place'
const WAYS = ['arrow', 'escape', 'back'] as const
type Way = (typeof WAYS)[number]

/** What a press must leave as it was: the URL, HQ's scroll, the open plate. */
async function hqState(page: Page) {
  return {
    url: page.url(),
    scrollTop: await page.getByTestId('city-page').evaluate((el) => Math.round(el.scrollTop)),
    plate: await page.evaluate(() => document.querySelector('[data-testid="city-buildings"] [aria-pressed="true"]')?.getAttribute('data-testid') ?? null),
  }
}

/** HQ at rest: a read landing late above the press (the bridge's rate line) re-flows the page by itself; a press is read against a
 *  page that has stopped moving for a second. */
async function atRest(page: Page) {
  const height = () => page.getByTestId('city-page').evaluate((el) => el.scrollHeight)
  await expect
    .poll(
      async () => {
        const a = await height()
        await page.waitForTimeout(1000)
        return a === (await height())
      },
      { timeout: 60_000 },
    )
    .toBe(true)
}

/** The sheet's own close: a DetailPage's back arrow, else a tray's ✕. */
async function closeBy(page: Page, way: Way, layer: unknown, sheet: Locator) {
  if (way === 'escape') await page.keyboard.press('Escape')
  else if (way === 'back') await page.goBack()
  else {
    // the sheet's OWN back: its arrow, or a tray's ✕ (a sheet unfolds inside the door's fold it was pressed in, whose arrow closes
    // the door and everything in it)
    const own = sheet.locator('[data-detail-back]')
    if ((await own.count()) > 0) await own.first().click()
    else await page.getByTestId('tray-close').last().click()
  }
  // the history entry the sheet pushed is taken back before the next press: HQ is back on the layer it stood on (none, or the door's
  // fold a sheet was opened from, 2026-12-03: a trade pressed in the Market fold returns to it)
  // (the door's fold stands again on a step of its own: whether a layer stands is compared, not its token)
  await page
    .waitForFunction((was) => Boolean((history.state as Record<string, unknown> | null)?.bvLayer) === Boolean(was), layer, { timeout: 30_000 })
    .catch(async (e) => {
      const now = await page.evaluate(() => JSON.stringify({ state: history.state, pages: [...document.querySelectorAll('[data-detail-page]')].map((p) => p.getAttribute('data-testid')) }))
      throw new Error(`${way}: HQ is not back on the layer it stood on (${String(layer)}): ${now}; ${String(e)}`)
    })
}

/** Open a sheet by `press`, and close it each of the three ways; nothing of HQ moves. */
async function inPlace(page: Page, what: string, opener: Locator, sheet: Locator, size: { width: number }) {
  for (const way of WAYS) {
    await opener.scrollIntoViewIfNeeded()
    await atRest(page)
    const before = await hqState(page)
    const layer = await page.evaluate(() => (history.state as Record<string, unknown> | null)?.bvLayer ?? null)
    await opener.click()
    await expect(sheet, `${what}: no sheet opened`).toBeVisible({ timeout: 60_000 })
    expect(page.url(), `${what}: the press left HQ`).toBe(before.url)
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(sideways, `${what} scrolls sideways`).toBe(false)
    if (way === 'arrow') await page.screenshot({ path: `${OUT}/${what}-${size.width}.png` })
    await closeBy(page, way, layer, sheet)
    await expect(sheet, `${what}: ${way} did not close it`).toHaveCount(0)
    await page.waitForTimeout(300)
    expect(await hqState(page), `${what}: ${way} left HQ other than it was`).toEqual(before)
  }
}

for (const size of SIZES)
  for (const locale of LOCALES)
    test.describe(`${locale}`, () => {
      test.use({ locale })
      test(`HQ @${size.width} ${locale}: every press opens in place, and back, Escape and its arrow each close it with HQ as it was (S1)`, async ({
        page,
        request,
        baseURL,
      }) => {
        test.setTimeout(900_000)
        test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
        await page.setViewportSize(size)
        await page.goto('city')
        await ready(page)
        await expect(page.getByTestId('city-picture')).toBeVisible({ timeout: 300_000 })
        await expect(page.getByTestId('hq-route-fleets')).toBeVisible({ timeout: 300_000 })
        await expect(page.locator('.animate-pulse')).toHaveCount(0, { timeout: 120_000 })
        await expect(page.getByTestId('city-office-city'), 'HQ still draws the City door').toHaveCount(0)

        // FROM THE WORKER LIST: a fleet's row (the standing jobs dark in this world, so her press is her own sheet). A served card commits its move at the press and opens nothing (hire.offerLeaves, hq.board); a dark board has no cards.
        await inPlace(page, 'fleet-row', page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first(), page.getByTestId('hq-sheet-fleet'), size)

        // THE DOORS: Invest, and the Report (the Ledger's own door, 2026-12-03)
        // Invest, while the launch list shows investing (src/app/launchList.ts, owner row 410)
        if (shown('invest')) await inPlace(page, 'invest', page.getByTestId('city-office-invest'), page.getByTestId('hq-sheet-invest'), size)
        await inPlace(page, 'report', page.getByTestId('corp-ledger-open'), page.getByTestId('hq-sheet-report'), size)

        // THE PLATES: each opens its panel where it stands (the URL unmoved); a building's own page opens over HQ
        for (const plate of (['hall', 'market', 'port', 'inn'] as const).filter((p) => p !== 'hall' || shown('townHall'))) {
          const url = page.url()
          await page.getByTestId(`city-building-${plate}`).click()
          await expect(page.getByTestId(`city-building-${plate}`)).toHaveAttribute('aria-pressed', 'true')
          expect(page.url(), `the ${plate} plate left HQ`).toBe(url)
          if (plate === 'market') {
            await expect(page.getByTestId('city-market-buy')).toBeVisible({ timeout: 60_000 })
            const buy = page.locator('[data-testid="city-market-buy"] [data-testid="trade-good"]').nth(1).getByRole('button', { name: /^(buy|사기)/i }).first()
            await inPlace(page, 'market-buy', buy, page.getByTestId('good-detail'), size)
          }
          if (plate === 'port') await inPlace(page, 'port-yard', page.getByTestId('city-port-yard'), page.getByTestId('city-port-yard-page'), size)
          if (plate === 'inn') await inPlace(page, 'inn-crew', page.getByTestId('city-inn-crew'), page.getByTestId('city-inn-page'), size)
        }
        // ONE FOLD AT A TIME (2026-12-03, HQ is a place: app/hqPlace.ts holds one ask): with a door open (the inn), a fleet row's press
        // selects her; her sheet stands and the door's fold gives way, and Escape leaves HQ with nothing open
        await expect(page.getByTestId('city-building-inn')).toHaveAttribute('aria-pressed', 'true')
        await page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first().click()
        await expect(page.getByTestId('hq-sheet-fleet')).toBeVisible({ timeout: 60_000 })
        await expect(page.getByTestId('city-building-inn')).toHaveAttribute('aria-pressed', 'false')
        await page.keyboard.press('Escape')
        await expect(page.getByTestId('hq-sheet-fleet')).toHaveCount(0)

        // A NAVIGATION OVER A SHEET lands where it was pressed and stays there: the sheet takes no step back on its way out, and its
        // step is replaced by the new page's, so the browser's back from there is HQ (the rail stands beside a sheet from `lg`)
        if (size.width >= 1024) {
          await page.getByTestId('corp-ledger-open').click()
          await expect(page.getByTestId('hq-sheet-report')).toBeVisible({ timeout: 60_000 })
          await page.getByTestId('nav-cell-/map').first().click()
          await expect(page).toHaveURL(/\/map$/)
          await expect(page.getByTestId('map-chart')).toBeVisible({ timeout: 120_000 })
          await page.waitForTimeout(1500)
          await expect(page, 'the map bounced back').toHaveURL(/\/map$/)
          await page.goBack()
          await expect(page).toHaveURL(/\/city/)
          await expect(page.getByTestId('city-picture')).toBeVisible({ timeout: 120_000 })
          await expect(page.getByTestId('hq-sheet-report')).toHaveCount(0)
        }
        // A SHEET CLOSED BY ITS ARROW, THEN A NAVIGATION AT ONCE: the navigation lands (no back left to fire after it)
        await page.getByTestId('corp-ledger-open').scrollIntoViewIfNeeded()
        await page.getByTestId('corp-ledger-open').click()
        await expect(page.getByTestId('hq-sheet-report')).toBeVisible({ timeout: 60_000 })
        await page.locator('[data-detail-page] [data-detail-back]').last().click()
        await page.goto('fleets')
        await expect(page).toHaveURL(/\/fleets$/)
        await expect(page.getByTestId('fleets')).toBeVisible({ timeout: 120_000 })
        await page.waitForTimeout(1500)
        await expect(page, 'the goto was bounced').toHaveURL(/\/fleets$/)
      })
    })
