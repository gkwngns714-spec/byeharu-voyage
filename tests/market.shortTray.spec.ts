import { test, expect, type Page } from '@playwright/test'
import { openHqPlace, tradeOnDesk } from './desk.fixture'
import { ready, reachable } from './appReady.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// S5 (2026-11-11) — A SHORT TRADE SURFACE; REDRAWN 2026-12-03 FOR THE PORT RENEWAL
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner's remaster: "make it playable, make it fun", "much more simpler, easy to handle". A playtest counted a tray of 18
// controls where a new player needs the quantity, the total and the button. The tray (TradeTray.tsx, the HQ Market's) is gone: the
// one trade surface is the BILL (features/command/buysell/Bill.tsx, b-port.md "one paper, one brass button"). Since the UX plan 2026-12-15 (slice B5) Trade itself
// has rows and a tray (tests/trade.port.spec.ts); the bill is the sheet a Buy on HQ's Market opens, over her basket. THE LAWS, there:
//   1. the bill is short: the detail (the price's past, why the price, who bought it) stands under ONE More, and one brass button
//      (the basket's Buy) stands on the sheet;
//   2. opening More moves neither the brass button nor anything above it, and scrolls nothing (a press never re-flows what is
//      above it); pressed again, More folds and the button stands where it stood;
//   3. a buy completes through the bill: the count, the button, the toast, the purse moved;
//   4. nothing scrolls sideways — at 390 and 1280, at DPR 2.

test.use({ deviceScaleFactor: 2, locale: 'en-US' })

async function openBill(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  await page.goto('command')
  await ready(page)
  await openHqPlace(page, 'market')
  await page.locator('[data-testid="trade-buy"]:enabled').first().click()
  await expect(page.getByTestId('good-detail')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('basket-go')).toBeEnabled({ timeout: 60_000 })
}

/** Where a thing stands on the glass. */
async function box(page: Page, testid: string) {
  return page.evaluate((id) => {
    const r = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect()
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }
  }, testid)
}

async function noSideways(page: Page, where: string) {
  const spill = await page.evaluate(() => {
    const out: string[] = []
    const doc = document.documentElement
    if (doc.scrollWidth > doc.clientWidth + 1) out.push(`the page: ${doc.scrollWidth} > ${doc.clientWidth}`)
    for (const el of document.querySelectorAll<HTMLElement>('[data-testid="good-detail"], [data-testid="good-detail"] *')) {
      const s = getComputedStyle(el)
      if ((s.overflowX === 'auto' || s.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1) out.push(`${el.dataset.testid ?? el.tagName}: ${el.scrollWidth} > ${el.clientWidth}`)
    }
    return out
  })
  expect(spill, `${where}: something scrolls sideways`).toEqual([])
}

for (const size of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test(`HQ Market @${size.width}: a short bill, More moves nothing, and a buy completes through it`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
    await openBill(page, size)
    const bill = page.getByTestId('good-detail')
    await noSideways(page, 'the bill')

    // 1. SHORT: the amount, the figures, one brass button; the detail is under More
    await expect(page.locator('[data-testid="basket-line"]').first()).toBeVisible()
    await expect(page.getByTestId('basket-go')).toHaveCount(1)
    await expect(page.getByTestId('trade-act')).toHaveCount(0)
    // this sheet's bill is a bill of facts (the basket holds the press), so it opens on its details (Bill.tsx): each stands inside
    // the More fold, never loose on the sheet; folded, none is left
    const more = bill.getByTestId('bill-more')
    const layer = bill.getByTestId('bill-more-fold')
    await expect(more).toHaveAttribute('aria-expanded', 'true')
    await expect(layer.getByTestId('trend-row'), 'the price\'s past is not under More').toHaveCount(1)
    await more.click()
    await expect(layer).toHaveCount(0)
    for (const detail of ['trend-row', 'sale-lines', 'plan-voyage', 'city-good-trades']) {
      await expect(bill.getByTestId(detail), `${detail} stands in the short bill — it belongs under More`).toHaveCount(0)
    }

    // 2. MORE: the detail reachable, and nothing above it moves (the press brought into view first: the driver's own scroll is not the press)
    await bill.getByTestId('bill-more').evaluate((e) => e.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(500)
    const before = { act: await box(page, 'basket-go'), more: await box(page, 'bill-more') }
    await more.click()
    await expect(layer).toBeVisible()
    await expect(layer.getByTestId('trend-row'), 'the price\'s past is not under More').toHaveCount(1)
    await page.waitForTimeout(300)
    const after = { act: await box(page, 'basket-go'), more: await box(page, 'bill-more') }
    console.log(`@${size.width}: act ${JSON.stringify(before.act)} → ${JSON.stringify(after.act)}`)
    expect(after.act, 'opening More moved the brass button').toEqual(before.act)
    expect(after.more, 'opening More moved its own press').toEqual(before.more)
    await noSideways(page, 'More')
    await page.screenshot({ path: `test-results/short-bill-more-${size.width}.png` })
    await bill.getByTestId('bill-more').click()
    await expect(layer).toHaveCount(0)
    expect(await box(page, 'basket-go'), 'closing More moved the button').toEqual(before.act)

    // 3. …and a buy of one completes through the sheet
    const purse = (await page.getByTestId('purse').first().innerText()).replace(/\s+/g, ' ')
    await tradeOnDesk(page, 1)
    await expect.poll(async () => (await page.getByTestId('purse').first().innerText()).replace(/\s+/g, ' '), { timeout: 30_000 }).not.toBe(purse)
  })
}
