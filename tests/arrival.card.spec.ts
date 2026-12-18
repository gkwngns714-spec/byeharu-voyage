import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { openMyMoney } from './desk.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { buyHere, findCarry, sailAndSell } from './deskMap.fixture'
import { serveRaidWorld } from './raidWorld.fixture'
import { hiddenAtLaunch } from './launchList.fixture'
import { shown } from '../src/app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE ARRIVAL CARD (owner row 307, S3; src/app/ArrivalCard.tsx). A new company buys at Lisbon and presses
// Sail & sell, then SITS ON ANOTHER TAB (HQ, the one home). When the fleet comes in and sells, one card appears over that tab:
// the port, what was sold with the server's profit, and what the server's reads say moved (a new port, a level). Its
// profit is the Report's own figure; it is an overlay (the page does not move, nothing scrolls sideways); Next lands
// on Trade and clears it. Phone and desktop, DPR 2.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

test.use({ locale: 'en-US', deviceScaleFactor: 2 })

const SIZES = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const

for (const size of SIZES) {
  test.describe(`the arrival card at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('a sale landing on another tab shows one card with the Report profit; Next opens Trade', async ({ page, request, baseURL }) => {
      // the sea may delay any voyage: the wait and its arithmetic are tests/arrivalWait.fixture.ts
      test.setTimeout(LANDING_TEST_TIMEOUT_MS)
      test.skip(
        !(await reachable(request, baseURL ?? '')),
        `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
      )
      await page.goto('command')
      await ready(page)
      const { code, city } = await findCarry(page)
      await buyHere(page, code)
      await sailAndSell(page, code, city)

      // sit on another tab while she sails: HQ, the one home. HQ stands inside the shared shell (UX plan 2026-12-15, slice B6), so
      // the shell's one arrival card shows there too (HQ had its own frame and drew none: an arrival was announced on four tabs
      // and not on HQ)
      await page.goto('city')
      await ready(page)
      await expect(page.getByTestId('hq-route-row').first()).toBeVisible({ timeout: 120_000 })
      await expect(page.getByTestId('arrival-card')).toHaveCount(0)
      const main = page.locator('main')
      const before = await main.boundingBox()

      const card = await arrivalCard(page, `the arrival card at ${size.width}×${size.height}`)
      await expect(page.getByTestId('arrival-card')).toHaveCount(1)
      await expect(page.getByTestId('arrival-sale').first()).toContainText(/^Sold \d/)
      const net = Number(await card.getAttribute('data-net'))
      expect(Number.isFinite(net)).toBe(true)

      // an overlay: the page did not move, nothing scrolls sideways, the card sits inside the glass
      expect(await main.boundingBox()).toEqual(before)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      const box = (await card.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(size.width)
      const figures = (await page.getByTestId('arrival-sale').allInnerTexts()).join(' ')
      console.log(`arrival card: ${JSON.stringify((await card.innerText()).replace(/\s+/g, ' '))}`)

      // Next: Trade, and the card is gone
      await page.getByTestId('arrival-next').click()
      await expect(page).toHaveURL(/\/command/)
      await expect(page.getByTestId('desk-trade')).toBeVisible()
      await expect(card).toHaveCount(0)

      // the same figure the Report's Trade and Crew lines show together (the one trip this company has made: the sale, its
      // profit tax and dock fee are Trade, the wages it paid are Crew). Since 0474 the card says the trip's net (`trip_net`),
      // the Buy & sell sheet's figure. Not the Report's total: since 0454/0459 a trip buys its stores at departure, and the
      // total takes those (Supplies) too (main's red on 9636db6c: card +1 vs total 0, card +43 vs total +35).
      // (while the launch list shows Stats, src/app/launchList.ts, owner row 410: My money is on Stats > Me)
      if (!shown('stats')) return
      await openMyMoney(page) // the profit by section is Stats > Me's My money card since 2026-12-07 (owner row 405: the Report is the voyage log)
      await expect(page.getByTestId('report-total')).toBeVisible()
      const amount = (s: string) => Number(s.replace(/[^\d−+-]/g, '').replace(/[−-]/, '-').replace('+', ''))
      // The Report is a read that follows the sale by a moment. Read once, straight after Next, it
      // can still show the purchase alone (run 47736004565: card −573, Trade −4,130 — the buy without
      // the sale; the suite then ran without a trace slowing each step). So the same equality is
      // asked until it holds, for 30 s at most — it must still hold, to the ducat.
      await expect(async () => {
        const sections = (await page.getByTestId('report-sections').innerText()).replace(/\s+/g, ' ')
        const trade = amount(await page.getByTestId('report-section-trade').innerText())
        const crew = (await page.getByTestId('report-section-crew').count()) ? amount(await page.getByTestId('report-section-crew').innerText()) : 0
        expect(trade + crew, `card ${figures} vs the Report's Trade and Crew (${sections})`).toBe(net)
      }).toPass({ timeout: 30_000 })
    })
  })
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A RAID ON THE PASSAGE (0353, owner row 315; docs/COMBAT_LOG.md 1.5): the card says one line for the raid, and Log
// unfolds the fight's log INSIDE the card, scrolling within it. A card hides after 20 s; a log needs longer, so the
// card WAITS while a log is open and its clock starts again when the log is folded. The world is the one raid of
// fixed facts (tests/raidWorld.fixture.ts): given Flee through the real door, she sails 30 seconds and is raided.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
test.describe('the arrival card with a raid at 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('one raid line; Log unfolds the log in the card; the card waits while it is open', async ({ page, request, baseURL }) => {
    hiddenAtLaunch('combat')
    test.setTimeout(600_000)
    expect(await reachable(request, baseURL ?? ''), `nothing served at ${baseURL}: run a preview (or set PLAYWRIGHT_BASE_URL)`).toBe(true)
    await serveRaidWorld(page)
    await page.goto('fleets')
    await ready(page)
    await page.getByTestId('fleet-row').first().click()
    await page.getByTestId('fleet-more').click() // 2026-11-14 (#679, owner: "when pressed a fleet, show only ships"): the picker is one row further
    await page.getByTestId('raid-order-FLEE').click()
    await expect(page.getByTestId('raid-order')).toHaveAttribute('data-order', 'FLEE')
    await page.keyboard.press('Escape')
    const main = page.locator('main')
    const before = await main.boundingBox()

    // NOT the shared wait: this passage is the fixture's pinned 30 seconds and its one day's roll is the raid, so no
    // calm or storm can delay it (tests/raidWorld.fixture.ts)
    const card = page.getByTestId('arrival-card')
    await expect(card).toBeVisible({ timeout: 300_000 })
    // she sold nothing: the card is the port, the raid, and what the server's reads say moved
    await expect(page.getByTestId('arrival-sale')).toHaveCount(0)
    await expect(page.getByTestId('arrival-raid')).toHaveCount(1)
    await expect(page.getByTestId('arrival-raid')).toContainText('Raid: Fled · Hull −17%')
    await expect(card.getByTestId('fight-log')).toHaveCount(0)

    // Log: the log unfolds inside the card, a line at a time, to its result
    const press = page.getByTestId('arrival-raid-log')
    await expect(press).toHaveText('Log')
    await expect(press).toHaveAttribute('aria-expanded', 'false')
    const opened = Date.now()
    await press.click()
    await expect(press).toHaveAttribute('aria-expanded', 'true')
    const log = card.getByTestId('fight-log')
    await expect(log).toBeVisible()
    await expect(log.getByTestId('fight-log-result')).toHaveText('Result Fled, round 6', { timeout: 30_000 })
    await expect(log.getByTestId('fight-log-round')).toHaveCount(6)
    await expect(log.getByTestId('fight-log-lost')).toHaveText('Lost Hull −68 (17%) · Crew 0 · Cargo 0')
    // it scrolls inside the card, never the page: the card is an overlay, the page did not move, nothing scrolls sideways
    expect(await log.evaluate((el) => getComputedStyle(el).overflowY)).toBe('auto')
    expect(await log.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    expect(await main.boundingBox()).toEqual(before)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    const box = (await card.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
    expect(box.y, 'the card with a log open stands inside the glass').toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(844)

    // THE CARD WAITS: 24 s after the log was opened (the card's own clock is 20 s) it still stands
    await page.waitForTimeout(Math.max(0, 24_000 - (Date.now() - opened)))
    await expect(card).toBeVisible()
    await expect(log).toBeVisible()
    // folded, the clock starts again and the card goes by itself
    await press.click()
    await expect(card.getByTestId('fight-log')).toHaveCount(0)
    await expect(card).toBeVisible()
    await expect(card).toHaveCount(0, { timeout: 30_000 })
  })
})
