import { test, expect } from '@playwright/test'
import { PHONE, ready, reachable } from './appReady.fixture'
import { openGood } from './deskMap.fixture'

// THE BEST SALE FROM HERE, ON EACH GOOD (2026-12-03, the port renewal) AND THE ROUTES TAB FOLDED IN (X3).
//
//   1. The "From here" line of three harbour tiles is gone with the old desk: each good's row (phone) or crate (desk) names its own best
//      sale from the city in hand (world.best_sales: the profit, the harbour, the time), and the goods stand best sale first. Pressed, the
//      good's bill opens THAT trip: sold at that harbour (its sell-at choice lit) at the same profit, to the coin.
//   2. X3: the Menu has no Routes; an old /routes link opens the Trade desk; the world's lanes stand at /lanes, behind a row on
//      Stats > Markets, with the Stats cell lit there.

test.use({ locale: 'en-US' })

test.beforeEach(async ({ request, baseURL }) => {
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
})

for (const size of [PHONE, { width: 1280, height: 800 }]) {
  test(`the best sale from here at ${size.width}: named on each good, best first, pressed opens that trip at its profit`, async ({ page }) => {
    test.setTimeout(420_000)
    await page.setViewportSize(size)
    await page.goto('command')
    await ready(page)
    const face = page.getByTestId('desk-trade')
    const paying = face.locator('[data-testid="trade-good"][data-buy]:has([data-testid="trade-good-sale"] .text-success)')
    await expect(paying.first()).toBeVisible({ timeout: 90_000 })

    // BEST FIRST: the paying goods stand in falling profit, before any good whose sale does not pay
    const figure = (t: string) => Number(t.replace(/[^0-9.−-]/g, '').replace('−', '-'))
    const profits = (await paying.locator('[data-testid="trade-good-sale"] .text-success').allInnerTexts()).map(figure)
    expect(profits.length).toBeGreaterThan(0)
    for (let i = 1; i < profits.length; i++) expect(profits[i], 'the goods are not best sale first').toBeLessThanOrEqual(profits[i - 1])
    const order = await face.locator('[data-testid="trade-good"][data-buy]').evaluateAll((els) => els.map((e) => !!e.querySelector('[data-testid="trade-good-sale"] .text-success')))
    expect(order.indexOf(false) === -1 || order.lastIndexOf(true) < order.indexOf(false), 'a good that pays stands after one that does not').toBe(true)

    // PRESSED: that trip, sold at the named harbour, at the same profit
    const good = paying.nth(Math.min(1, profits.length - 1))
    const code = (await good.getAttribute('data-good'))!
    const words = await good.getByTestId('trade-good-sale').innerText()
    const profit = await good.locator('[data-testid="trade-good-sale"] .text-success').innerText()
    await openGood(face, code, 'buy')
    const bill = page.getByTestId('good-detail')
    await expect(page.getByTestId('trade-act')).toHaveAttribute('data-act', 'buy-sell', { timeout: 60_000 })
    const sellAt = await bill.getAttribute('data-sell-at')
    expect(sellAt, 'the bill is not a trip').toBeTruthy()
    const lit = bill.locator(`[data-testid="trade-sale-choices"] [data-choice="${sellAt}"]`)
    if (await page.getByTestId('trade-sale-choices').count()) {
      await expect(lit).toHaveAttribute('aria-checked', 'true')
      const name = (await lit.locator('span.font-semibold').first().innerText()).trim()
      expect(words, `the good names ${name}, the harbour its trip sells at`).toContain(name)
    }
    await expect(bill.getByTestId('trade-profit').locator('span').last()).toHaveText(profit, { timeout: 60_000 })
  })
}

test('X3: no Routes in the Menu; /routes opens the desk; the lanes stand behind Stats > Markets', async ({ page }) => {
  await page.setViewportSize(PHONE)
  await page.goto('routes')
  await ready(page)
  await expect(page).toHaveURL(/\/command$/)

  await page.getByTestId('nav-cell-cabin').click()
  await expect(page.getByRole('link', { name: /^Routes$/ })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await page.goto('stats?face=markets')
  await ready(page)
  const door = page.getByTestId('stats-lanes-row')
  await expect(door).toBeVisible({ timeout: 60_000 })
  await door.click()
  await expect(page).toHaveURL(/\/lanes$/)
  await expect(page.getByTestId('routes')).toBeVisible()
  await expect(page.getByTestId('routes-list')).toBeVisible({ timeout: 60_000 })
})
