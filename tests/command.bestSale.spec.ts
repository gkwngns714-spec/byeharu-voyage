import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready } from './appReady.fixture'
import { openGood } from './deskMap.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// EVERY CARD NAMES ITS BEST SALE (0348, owner row 307 — the remaster: "make it playable, make it fun").
// The playtest: to learn which good pays where, a player pressed 8 city chips and read 10 cards each, and
// "Max" on a good locked in a loss with no warning. A NEW company docked at Lisbon, at the desktop and the
// phone:
//   · WITHOUT PRESSING A CITY CHIP, a goods card names a city and the profit (world.best_sales, one read);
//     the card is the same height before and after the line lands;
//   · pressing that line opens THE trip — bought here, sold there (data-sell-at) — whose served profit is
//     the card's figure to the coin (same row of world.good_board, same units);
//   · a good that does not pay is marked "No gain" BEFORE any buy (a nearly full hold: a few units cannot
//     carry a voyage's wages — from her own city, else from a farther one), and its Buy tray says so above the
//     units and their Max.
// 0351 (docs/SUCCESS_PLAN.md T5): A BEST SALE A NEW PLAYER CAN USE. The sale a card names is one her purse can buy, the
// best per day, and the line says how long it takes in real time; its tray's Total is the card's cost and its button is
// NOT stopped by "No money". P1 (2026-11-22): the tray offers the best places to sell (2-3, the card's lit); another pressed
// is the same trip to that city, at the profit its row printed, and the card's sale is one press back.
// Nothing here asserts a price: the claim is that the card and the tray print the same served figure.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// 2026-12-03 (the port renewal): the goods are rows (phone) or crates (desk), each naming its best sale (`trade-good-sale`: the profit, the
// harbour, the time; green when it pays, faint when it does not), best first. A good pressed opens its bill on that trip; the plain Buy
// where she lies is the bill's brass outline. A loss is marked faint on the good and, in its bill, above the amount.

test.use({ locale: 'en-US' })

const SIZES = [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
] as const

/** A good's row / crate whose best sale pays (its profit green), or does not (faint). */
const PAYS = '[data-testid="trade-good"][data-buy]:has([data-testid="trade-good-sale"] .text-success)'
const LOSS = '[data-testid="trade-good"][data-buy]:has([data-testid="trade-good-sale"] .text-ink-faint)'
/** "59s", "7m", "1h02m" → seconds. */
const secs = (t: string) => {
  const m = t.trim().match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/)
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : NaN
}
const choices = (bill: Locator) => bill.locator('[data-testid="trade-sale-choices"] [data-choice]')
const choiceProfit = (bill: Locator, port: string) => bill.locator(`[data-testid="trade-sale-choices"] [data-choice="${port}"] [data-testid="trade-sale-choice-profit"]`)
const profitOf = (bill: Locator) => bill.getByTestId('trade-profit').locator('span').last()
const brassHere = async (page: Page) => ((await page.getByTestId('trade-act-here').count()) > 0 ? page.getByTestId('trade-act-here') : page.getByTestId('trade-act'))

for (const size of SIZES) {
  test.describe(`Best sale at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, deviceScaleFactor: 2 })

    test('a good names its best sale, opens that trip at the same figure, and a loss is marked before buying', async ({ page }) => {
      test.setTimeout(600_000)
      await page.goto('command')
      await ready(page)
      const face = page.getByTestId('desk-trade')
      const board = face.getByTestId('trade-board')
      await expect(board).toBeVisible()
      const home = await board.getAttribute('data-city')
      expect(home, 'the goods open on the city she lies at').toBeTruthy()
      await expect(board).toHaveAttribute('data-docked', 'true')

      // WITHOUT PRESSING A CITY: a good names a harbour and its profit
      const named = board.locator(PAYS)
      await expect(named.first()).toBeVisible({ timeout: 180_000 })
      await expect(board).toHaveAttribute('data-city', home!)
      const row = named.first()
      const good = (await row.getAttribute('data-good'))!
      const sale = row.getByTestId('trade-good-sale')
      const figure = (await sale.locator('.text-success').innerText()).trim()
      expect(figure).toMatch(/^\+\d/)
      await expect(sale).toContainText(/\p{L}/u) // the city's name
      const time = (await sale.innerText()).trim().split(/\s|·/).filter(Boolean).pop()!
      expect(secs(time), `the sale's time "${time}" is a real time`).toBeGreaterThan(0)

      // PRESSED: THE trip, bought here, sold there, at the good's figure to the coin
      await openGood(face, good, 'buy')
      const bill = page.getByTestId('good-detail')
      await expect(bill).toHaveAttribute('data-city', home!)
      const port = (await bill.getAttribute('data-sell-at'))!
      expect(port, 'the bill is not a trip').toBeTruthy()
      expect(port).not.toBe(home)
      await expect(page.getByTestId('trade-act')).toHaveAttribute('data-act', 'buy-sell')
      await expect(profitOf(bill)).toHaveText(figure, { timeout: 120_000 })
      await expect(bill.getByTestId('good-detail-total')).toContainText(/\d/, { timeout: 120_000 })
      const go = page.getByTestId('trade-act')
      await expect(go).toBeEnabled({ timeout: 120_000 })
      await expect(go).toHaveText('Buy & sell')

      // P1: THE PLACES TO SELL, two or three, the good's sale lit; another pressed is the same trip there at its printed profit
      await expect(choices(bill).first()).toBeVisible({ timeout: 120_000 })
      const n = await choices(bill).count()
      expect(n, 'the bill offers a choice of where to sell').toBeGreaterThanOrEqual(2)
      expect(n).toBeLessThanOrEqual(3)
      await expect(bill.locator(`[data-testid="trade-sale-choices"] [data-choice="${port}"]`)).toHaveAttribute('aria-checked', 'true')
      await expect(choiceProfit(bill, port)).toHaveText(figure)
      const ports = await choices(bill).evaluateAll((els) => els.map((e) => e.getAttribute('data-choice')))
      expect(new Set(ports).size, 'the places are different cities').toBe(n)
      const times = await bill.getByTestId('trade-sale-choice-time').allTextContents()
      expect(new Set(times).size, 'the places differ in time (near and quick against far and rich)').toBeGreaterThan(1)
      // THE ORDER IS THE MOCK'S: best profit per day first (ties, the nearer first), so the default sale, the server's best per day, is on top
      expect(ports[0], 'the default sale stands on top of the list').toBe(port)
      const to = ports.find((p) => p !== port)!
      const toFigure = (await choiceProfit(bill, to).textContent())!.trim()
      expect(toFigure).toMatch(/^\+\d/)
      await bill.locator(`[data-testid="trade-sale-choices"] [data-choice="${to}"]`).click()
      await expect(page.getByTestId('good-detail')).toHaveAttribute('data-sell-at', to)
      await expect(page.getByTestId('good-detail')).toHaveAttribute('data-good', good)
      await expect(profitOf(page.getByTestId('good-detail'))).toHaveText(toFigure, { timeout: 120_000 })
      await expect(page.getByTestId('trade-act')).toBeEnabled({ timeout: 120_000 })
      await page.getByTestId('good-detail').locator(`[data-testid="trade-sale-choices"] [data-choice="${port}"]`).click()
      await expect(page.getByTestId('good-detail')).toHaveAttribute('data-sell-at', port)
      await expect(profitOf(page.getByTestId('good-detail'))).toHaveText(figure, { timeout: 120_000 })
      if (size.width === 390) await page.screenshot({ path: 'test-results/sell-choice-390.png' })
      await expect(board).toHaveAttribute('data-city', home!)

      // A NEARLY FULL HOLD: the plain Buy here, all but five
      // the CHEAPEST good fills it: a dear one would end on the purse, not on the hold (the goods stand by profit now, not in the market's order)
      const priced = await board.locator('[data-testid="trade-good"][data-buy]').evaluateAll((els) =>
        els.map((e) => ({ good: e.getAttribute('data-good') ?? '', buy: Number(((e.textContent ?? '').match(/Buy\s*([\d,.]+)/)?.[1] ?? '').replace(/,/g, '')) })).filter((x) => x.buy > 0),
      )
      const filler = priced.sort((x, y) => x.buy - y.buy)[0].good
      await openGood(face, filler, 'buy')
      const buyBill = page.getByTestId('good-detail')
      // the PLAIN Buy: a trip's Max leaves room in the hold for its stores, and this step wants the hold full but five (Details, first line)
      if ((await buyBill.getByTestId('bill-more').count()) > 0 && (await buyBill.getByTestId('bill-more-fold').count()) === 0) await buyBill.getByTestId('bill-more').click()
      const plain = buyBill.locator('[data-testid="bill-mode"] [data-side="plain"]')
      if ((await plain.count()) > 0) await plain.click()
      const act = await brassHere(page)
      await expect(act).toHaveAttribute('data-act', 'buy')
      const max = buyBill.getByRole('button', { name: 'Max', exact: true })
      await expect(max).toBeVisible({ timeout: 60_000 })
      // a trip's bill may open at the most she can take already (Max then stands dead, it is there)
      if (await max.isEnabled()) await max.click()
      const all = Number((await buyBill.getByTestId('stepper-figure').inputValue()).replace(/\D/g, ''))
      expect(all).toBeGreaterThan(5)
      await buyBill.getByTestId('stepper-figure').fill(String(all - 5))
      await buyBill.getByTestId('stepper-figure').press('Enter')
      await expect(act).toBeEnabled({ timeout: 60_000 })
      await act.click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Bought /, { timeout: 60_000 })

      // A GOOD THAT DOES NOT PAY is marked (faint) before any buy: here, else from a farther city
      const loss = board.locator(LOSS)
      const codes = await face.getByTestId('city-chip').evaluateAll((els) => els.map((e) => e.getAttribute('data-port') ?? ''))
      await page.waitForTimeout(3_000)
      for (const code of codes.filter((c) => c !== home).reverse()) {
        if ((await loss.count()) > 0) break
        await face.locator(`[data-testid="city-chip"][data-port="${code}"]`).click()
        await expect(board).toHaveAttribute('data-city', code)
        await expect(board.locator('[data-testid="trade-good-sale"]').first()).toBeVisible({ timeout: 180_000 })
      }
      await expect(loss.first()).toBeVisible()
      await expect(loss.first().getByTestId('trade-good-sale').locator('.text-ink-faint')).toHaveText(/^[+−-]?\d/)
      const lossGood = (await loss.first().getAttribute('data-good'))!

      // ITS BILL SAYS SO, ABOVE THE AMOUNT AND ITS MAX
      await openGood(face, lossGood, 'buy')
      const lossBill = page.getByTestId('good-detail')
      const warn = lossBill.getByTestId('trade-no-gain')
      await expect(warn).toBeVisible({ timeout: 60_000 })
      await expect(warn).toContainText('No gain')
      const qty = lossBill.getByTestId('trade-tray-qty').or(lossBill.getByTestId('trade-units-none'))
      await expect(qty.first()).toBeVisible()
      expect((await warn.boundingBox())!.y).toBeLessThan((await qty.first().boundingBox())!.y)

      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })
  })
}
