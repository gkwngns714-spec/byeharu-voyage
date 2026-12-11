import { test, expect, type Page } from '@playwright/test'
import { ready } from './appReady.fixture'
import { openMyMoney } from './desk.fixture'
import { toFace } from './deskMap.fixture'
import { formatPriceDelta } from '../src/lib/format'
import { translate } from '../src/lib/i18n'
import { LOCALES } from './korean.paused'
import { shown as launched } from '../src/app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A SALE SHOWS ITS PROFIT BEFORE THE PRESS (migration 0490; docs/design/simplify-2026-11-24.md, slice S2)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-11-24: "when i sell, i want to see the price i bought, the price i will get, how much profit earn and such."
// A new company at Lisbon buys 204 Woollen Cloth and opens its sell face. Before the press the face shows Bought (what she paid a
// unit, the cargo's served basis, and the total), Sells for, and Profit: the sale's own dry run's `trip_net` (cmd.do_sell, rolled
// back), the ONE profit (0474) the SOLD event then tells. After the press, the figure that was shown is what her purse moved and what
// Report's Today profit moved over the buy and the sale. Your cargo's "Here" prints the same served profit. The tax, wages and dock
// fee are drawn only when not 0: a scene with all three is proof 193's (scripts/db/proofs/193_a_sale_shows_its_profit_before_the_press.sql).

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const
const LANGS = ([
  { locale: 'en-US', lang: 'en' },
  { locale: 'ko-KR', lang: 'ko' },
] as const).filter((l) => LOCALES.includes(l.locale))
const GOOD = 'wool-cloth'
const UNITS = 204

/** A signed figure as drawn (commas, the coin, a minus sign U+2212 or '-'), whole ducats. */
function signed(text: string): number {
  const s = text.replace(/\s/g, '')
  const n = Number(s.replace(/[^\d]/g, ''))
  return /[−-]/.test(s) ? -n : n
}

async function reportToday(page: Page): Promise<number> {
  await openMyMoney(page)
  const total = page.getByTestId('stats-money').getByTestId('report-total')
  await expect(total).toContainText(/\d/, { timeout: 120_000 })
  return signed(await total.innerText())
}

/** The bill's own figure for a sum: signed, bare (2026-12-03, the port renewal: the coin is the purse's mark, not every figure's). */
const bare = (n: number) => formatPriceDelta(n).split(' ')[0]

/** BUY `n` of the good where she lies: its Add press, its count in the basket (the served ceiling may cut it), the basket's one press
 *  (owner row 408: buying where she lies is the basket's). Returns the units. */
async function buyHereUnits(page: Page, n: number): Promise<number> {
  const face = page.getByTestId('desk-trade')
  await toFace(face, 'buy')
  const add = face.locator(`[data-testid="basket-add"][data-good="${GOOD}"]`)
  await add.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  if ((await add.getAttribute('data-on')) === null) await add.click()
  const line = page.locator(`[data-testid="basket-line"][data-good="${GOOD}"]`)
  const figure = line.getByTestId('stepper-figure')
  await expect(figure).toBeVisible({ timeout: 60_000 })
  await figure.click()
  await figure.fill(String(n))
  await figure.press('Enter')
  const units = Number((await figure.inputValue()).replace(/\D/g, ''))
  expect(units, 'no units on the stepper').toBeGreaterThan(0)
  const act = page.getByTestId('basket-go')
  await expect(act).toBeEnabled({ timeout: 60_000 })
  const toast = page.getByTestId('trade-toast').waitFor({ state: 'visible', timeout: 60_000 })
  await act.click()
  await toast
  await expect(face.locator(`[data-testid="trade-good"][data-good="${GOOD}"]`)).toHaveAttribute('data-units', String(units), { timeout: 60_000 })
  return units
}

async function purse(page: Page): Promise<number> {
  const p = page.getByTestId('purse')
  await expect(p).toContainText(/\d/, { timeout: 120_000 })
  return signed(await p.innerText())
}

for (const { locale, lang } of LANGS) {
  for (const size of SIZES) {
    test.describe(`the sell face at ${size.width}×${size.height}, ${lang}`, () => {
      test.use({ viewport: size, locale })

      test('Bought, Sells for and Profit before the press; the profit shown is the one the sale settles', async ({ page }) => {
        test.setTimeout(900_000)
        await page.goto('command')
        await ready(page)
        // Report Today is Stats > Me's My money card: read while the launch list shows Stats (src/app/launchList.ts, owner row 410)
        const r0 = launched('stats') ? await reportToday(page) : null
        await page.goto('command')
        await ready(page)
        const p0 = await purse(page)

        // BUY 204 Woollen Cloth at Lisbon
        const board = page.getByTestId('desk-trade').getByTestId('trade-board')
        await expect(board).toHaveAttribute('data-docked', 'true', { timeout: 120_000 })
        const card = board.locator(`[data-testid="trade-good"][data-good="${GOOD}"]`)
        await expect(card).toBeVisible({ timeout: 120_000 })
        const units = await buyHereUnits(page, UNITS)

        // THE SALE: the Sell face, her hold on one bill (owner row 406, Leg 1): the good ticked at all of it, what she paid a unit on
        // its line, and the bill's Profit (or Loss), Tax and what she gets, before the press
        await toFace(page.getByTestId('desk-trade'), 'sell')
        const line = page.locator(`[data-testid="sell-line"][data-good="${GOOD}"]`)
        await expect(line).toHaveAttribute('data-qty', String(units), { timeout: 60_000 })
        const bill = page.getByTestId('sell-bill')
        const act = page.getByTestId('sell-go')
        await expect(bill).toHaveAttribute('data-profit', /^-?\d+$/, { timeout: 120_000 })
        await expect(act).toBeEnabled({ timeout: 60_000 })
        const shown = Number(await bill.getAttribute('data-profit'))
        await expect(page.getByTestId('sell-bill-profit')).toContainText(translate(lang, shown < 0 ? 'ui.loss' : 'desk.profit'))
        await expect(page.getByTestId('sell-bill-profit')).toContainText(bare(shown).replace(/^\+/, ''))
        // the one line's own gain or loss is the bill's
        await expect(line.getByTestId('sell-line-profit')).toHaveAttribute('data-profit', String(shown))
        // Paid is the cargo's served basis (FleetView.cargo_basis): Your cargo prints the same figure a unit
        const each = Number(await line.getByTestId('sell-line-paid').getAttribute('data-each'))
        expect(each, 'Paid a unit is not a price').toBeGreaterThan(0)
        // 0565: a tax on the sale says its share of the profit before the press, "Tax 12%"
        if (/[1-9]/.test(await page.getByTestId('sell-bill-tax').locator('[data-figure]').innerText())) await expect(page.getByTestId('sell-bill-tax')).toContainText(/[\d.]+%/)
        // nothing scrolls sideways
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

        // SELL
        const sold = page.getByTestId('trade-toast').waitFor({ state: 'visible', timeout: 60_000 })
        await act.click()
        await sold
        await expect(card).toHaveAttribute('data-units', '0', { timeout: 60_000 })

        // THE FIGURE SHOWN IS THE ONE SETTLED: her purse moved it over the buy and the sale, and Report's Today profit too
        await expect.poll(() => purse(page), { timeout: 60_000 }).toBe(p0 + shown)
        if (r0 !== null) expect(await reportToday(page), 'Report Today moved other than the profit shown before the press').toBe(r0 + shown)
      })
    })
  }
}

test.describe('Your cargo prints Bought beside the good', () => {
  test.use({ viewport: { width: 390, height: 844 }, locale: 'en-US' })
  test("a good aboard: what she paid a unit is on her hold's one line", async ({ page }) => {
    test.setTimeout(900_000)
    await page.goto('command')
    await ready(page)
    const board = page.getByTestId('desk-trade').getByTestId('trade-board')
    const card = board.locator(`[data-testid="trade-good"][data-good="${GOOD}"]`)
    await expect(card).toBeVisible({ timeout: 120_000 })
    await buyHereUnits(page, UNITS)

    // HER HOLD (the Sell face): what she paid a unit on the good's line, and the same figure beside the good in the other cities' list
    await toFace(page.getByTestId('desk-trade'), 'sell')
    const line = page.locator(`[data-testid="sell-line"][data-good="${GOOD}"]`)
    await expect(line.getByTestId('sell-line-paid')).toHaveAttribute('data-each', /\d/, { timeout: 120_000 })
    const each = Number(await line.getByTestId('sell-line-paid').getAttribute('data-each'))
    expect(each, 'Paid a unit is not a price').toBeGreaterThan(0)
    // ONE HOLD LIST (owner row 406, Legs 1 and 3): her hold's lines are the Sell face's own; no second list of her cargo stands under them
    // (where else it sells is the good's Prices table, opened from its line)
    await expect(page.getByTestId('desk-trade').getByTestId('cargo-best')).toHaveCount(0)
    await expect(page.getByTestId('desk-trade').getByTestId('cargo-good')).toHaveCount(0)
  })
})
