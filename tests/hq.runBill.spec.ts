import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { corpWorld } from './corpWorld.fixture'
import { serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A RUN'S BILL ON HQ (owner, 2026-12-07: "when best run, or sea trade, i need to see what i buy, what i sell, how much price, how
// much earned etc."; src/features/city/corp/RunBill.tsx, billOf.ts)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// At 320 x 640, 390 x 844, 1280 x 800 and 1440 x 900, English, in the corp world with the stored courses lit (a fresh company, one barca
// at Lisbon). ONE BLOCK says a run wherever HQ says one: the good and its units, Buy (where, each, total), Sell (where, each, total),
// Upkeep (with its served parts), Profit (and the coin an hour where one is served):
//   * the Best move's paper, when its move is a trade;
//   * each trade card of Best moves (More);
//   * Assign's foot for the run picked (Sea trade), and for the sale the Best run would take now;
//   * a fleet's own sheet once she is on the run (in port: her run's quote; under way: her cargo's bill, tests/hq.fleetSheet.spec.ts).
// THE LAW: every figure drawn is the served one (the block's own data, which is the read's); the price each is the total over the
// units; where all are served, sale less buy less upkeep is the profit; a figure not served is a dash, never a zero; no word of the
// block stands outside it, and the block stands inside what holds it; nothing scrolls sideways.

const SIZES = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
] as const
const OUT = process.env.HQ_SHOTS ?? 'test-results/hq-run-bill'

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
const num = (s: string | null) => (s === null ? null : Number(s))
/** A figure as drawn, to a number ("39,440" is 39440; a dash is null). */
const drawn = (s: string) => (/\d/.test(s) ? Number(s.replace(/[^0-9.\-−]/g, '').replace('−', '-')) : null)

/** The bill as served (its data) and as drawn (its cells), and whether every cell stands inside it and it inside its holder. */
async function read(bill: Locator) {
  await expect(bill).toBeVisible({ timeout: 120_000 })
  // a line with nothing served in it is not drawn: its cells read as empty
  const cell = async (id: string) => ((await bill.getByTestId(id).count()) ? (await bill.getByTestId(id).innerText()).trim() : '')
  const served = {
    good: await bill.getAttribute('data-good'),
    units: num(await bill.getAttribute('data-units')),
    buyAt: await bill.getAttribute('data-buy-at'),
    sellAt: await bill.getAttribute('data-sell-at'),
    buy: num(await bill.getAttribute('data-buy')),
    sale: num(await bill.getAttribute('data-sale')),
    upkeep: num(await bill.getAttribute('data-upkeep')),
    profit: num(await bill.getAttribute('data-profit')),
    perHour: num(await bill.getAttribute('data-per-hour')),
  }
  const said = {
    good: await cell('run-bill-good'),
    buyAt: await cell('run-bill-buy-at'),
    buyEach: drawn(await cell('run-bill-buy-each')),
    buy: drawn(await cell('run-bill-buy')),
    sellAt: await cell('run-bill-sell-at'),
    sellEach: drawn(await cell('run-bill-sell-each')),
    sale: drawn(await cell('run-bill-sale')),
    upkeep: drawn(await cell('run-bill-upkeep')),
    profit: drawn(await cell('run-bill-profit')),
    rate: drawn(await cell('run-bill-rate')),
  }
  const out = await bill.evaluate((el) => {
    const box = el.getBoundingClientRect()
    const hold = el.parentElement!.getBoundingClientRect()
    const bad: string[] = []
    if (box.left < hold.left - 1 || box.right > hold.right + 1) bad.push(`the block ${Math.round(box.left)}..${Math.round(box.right)} stands outside its holder ${Math.round(hold.left)}..${Math.round(hold.right)}`)
    for (const c of el.querySelectorAll<HTMLElement>('span')) {
      const r = c.getBoundingClientRect()
      if (r.width === 0) continue
      if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) bad.push(`"${c.innerText}" stands outside the block`)
      if (c.scrollWidth > c.clientWidth + 1 && getComputedStyle(c).display !== 'inline') bad.push(`"${c.innerText}" is wider than its cell`)
    }
    return bad
  })
  return { served, said, out }
}

/** The law of a bill whose every figure is served. */
function whole(b: Awaited<ReturnType<typeof read>>, where: string) {
  const { served: s, said: d } = b
  expect(b.out, `${where}: words outside their boxes`).toEqual([])
  expect(s.good, `${where}: no good`).toBeTruthy()
  expect(d.good, `${where}: the good and its units are not said`).toMatch(new RegExp(`\\S+.*${s.units!.toLocaleString('en-US')} units`, 's'))
  expect(d.buyAt, `${where}: no harbour of purchase`).not.toMatch(/^—?$/)
  expect(d.sellAt, `${where}: no harbour of sale`).not.toMatch(/^—?$/)
  expect(d.buy, `${where}: the buy drawn is not the served one`).toBe(s.buy)
  expect(d.sale, `${where}: the sale drawn is not the served one`).toBe(s.sale)
  expect(d.upkeep, `${where}: the upkeep drawn is not the served one`).toBe(s.upkeep)
  expect(d.profit, `${where}: the profit drawn is not the served one`).toBe(Math.round(s.profit!))
  // the price each is the served total over the served units, to the price's own places
  expect(Math.abs(d.buyEach! - s.buy! / s.units!), `${where}: the buy price each is not the total over the units`).toBeLessThanOrEqual(0.51)
  expect(Math.abs(d.sellEach! - s.sale! / s.units!), `${where}: the sale price each is not the total over the units`).toBeLessThanOrEqual(0.51)
  expect(Math.abs(s.sale! - s.buy! - s.upkeep! - s.profit!), `${where}: sale ${s.sale} less buy ${s.buy} less upkeep ${s.upkeep} is not the profit ${s.profit}`).toBeLessThanOrEqual(2)
}

for (const size of SIZES)
  test(`HQ @${size.width}: a run's bill on the paper, a card, Assign (Sea trade, Best run) and her sheet`, async ({ page, request, baseURL }) => {
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await corpWorld({ courses: true }))
    await page.setViewportSize(size)
    await page.goto('city')
    await ready(page)

    // THE PAPER: the board's first move is a trade in this world, and its bill stands under its chart
    await expect(page.locator('[data-testid="hq-board"][data-paper-source="served"]')).toBeVisible({ timeout: 300_000 })
    const paper = page.getByTestId('hq-best')
    await expect(paper.locator('[data-kind="trade"]'), "the corp world's first move is a trade").toBeVisible()
    const onPaper = await read(paper.getByTestId('hq-best-bill'))
    whole(onPaper, 'paper')
    expect(onPaper.said.rate, 'the paper says no coin an hour').toBe(Math.round(onPaper.served.perHour!))
    // the paper says what the cargo is bought for once, in its bill
    await expect(paper).not.toContainText('Cost')
    expect(await sideways(page), 'HQ scrolls sideways').toBe(false)
    await paper.scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${OUT}/paper-${size.width}.png` })

    // BEST MOVES: every trade card holds its bill, with the tax and the fees the board serves (0539)
    await page.getByTestId('hq-moves-more').click()
    const board = page.getByTestId('hq-moves-all')
    const cards = board.locator('[data-testid="hq-move"][data-kind="trade"]')
    await expect(cards.first()).toBeVisible({ timeout: 60_000 })
    const n = await cards.count()
    for (let i = 0; i < n; i++) {
      const onCard = await read(cards.nth(i).getByTestId('hq-move-bill'))
      whole(onCard, `card ${i}`)
      expect(onCard.served.profit, 'the card bill profit is not the card profit').toBe(num(await cards.nth(i).getAttribute('data-profit')))
      const parts = cards.nth(i).getByTestId('run-bill-parts')
      expect(num(await parts.getAttribute('data-tax'))! + num(await parts.getAttribute('data-fees'))!, 'the tax and the fees are not the upkeep').toBe(onCard.served.upkeep)
      await expect(parts).toHaveText(/Tax (?:[\d.]+% )?[\d,]+ · Fees [\d,]+/)
      // 0565: a tax on a profit says its share of it, "Tax 12% 300"
      if (num(await parts.getAttribute('data-tax'))! > 0 && onCard.served.sale! > onCard.served.buy!) await expect(parts).toHaveText(/Tax [\d.]+% [\d,]+ · /)
    }
    // no card stands over another (at 1,280 three columns by the glass's width stood them over each other in HQ's middle column)
    const over = await cards.evaluateAll((els) => {
      const r = els.map((e) => e.getBoundingClientRect())
      const bad: string[] = []
      for (let a = 0; a < r.length; a++) for (let b = a + 1; b < r.length; b++) if (r[a].left < r[b].right - 1 && r[b].left < r[a].right - 1 && r[a].top < r[b].bottom - 1 && r[b].top < r[a].bottom - 1) bad.push(`${a} over ${b}`)
      for (const [i, e] of els.entries()) if (e.scrollWidth > e.clientWidth + 1) bad.push(`card ${i} is wider than its box`)
      return bad
    })
    expect(over, 'cards stand over each other').toEqual([])
    expect(await sideways(page), 'Best moves scrolls sideways').toBe(false)
    await cards.first().scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${OUT}/cards-${size.width}.png` })

    // ASSIGN, SEA TRADE: the foot's bill is the picked option's own figures
    await cards.first().click()
    const sheet = page.getByTestId('hq-sheet-assign')
    await expect(sheet).toBeVisible({ timeout: 60_000 })
    const quote = sheet.getByTestId('corp-assign-quote')
    await expect(quote).toBeVisible({ timeout: 180_000 })
    const inFoot = await read(quote.getByTestId('run-bill'))
    whole(inFoot, 'Assign')
    expect([inFoot.served.buy, inFoot.served.sale, inFoot.served.upkeep, inFoot.served.units], "the foot's bill is not the option's figures").toEqual(
      [num(await quote.getAttribute('data-buy')), num(await quote.getAttribute('data-sale')), num(await quote.getAttribute('data-costs')), num(await quote.getAttribute('data-units'))],
    )
    expect(inFoot.served.profit).toBe(num(await quote.getAttribute('data-profit')))
    // set to repeat (the sheet's own start), it says the day's coin an hour, as served
    expect(inFoot.said.rate, 'the coin an hour drawn is not the served one').toBe(num(await quote.getAttribute('data-per-hour')))
    await expect(quote.getByTestId('corp-assign-time')).toHaveText(/Time \S+/)
    expect(await sideways(page), 'Assign scrolls sideways').toBe(false)
    await page.screenshot({ path: `${OUT}/assign-trade-${size.width}.png` })

    // ASSIGN, BEST RUN: the sale it would take now, as served, and no coin an hour (none is served for it)
    await sheet.getByText('Best run', { exact: true }).first().click()
    const best = sheet.getByTestId('corp-assign-best')
    await expect(best).toBeVisible()
    const ofBest = await read(best.getByTestId('run-bill'))
    whole(ofBest, 'Best run')
    expect(ofBest.served.perHour, 'a coin an hour is said for the Best run').toBeNull()
    expect(ofBest.said.rate).toBeNull()
    expect(await sideways(page), 'Assign (Best run) scrolls sideways').toBe(false)
    await page.screenshot({ path: `${OUT}/assign-best-${size.width}.png` })

    // back to the run picked, and assign it
    await sheet.getByText('Sea trade', { exact: true }).first().click()
    await expect(quote).toBeVisible()
    await sheet.getByTestId('corp-assign-go').click()
    await expect.poll(async () => (await sheet.count()) === 0 || (await sheet.getByTestId('corp-assign-refusal').count()) > 0, { timeout: 120_000 }).toBe(true)
    expect(await sheet.count(), 'the run could not be assigned').toBe(0)

    // HER SHEET, ON THE RUN: while she lies in port, the quote of her run (the good, where it is bought and sold, every figure). Under way no
    // run is quoted (owner row 404): her cargo's own bill says the run's good, what she paid and what it sells for where it is bound
    // (tests/hq.fleetSheet.spec.ts holds that block's law)
    const hers = page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()
    await expect(hers).toHaveAttribute('data-state', 'working', { timeout: 180_000 })
    await hers.click()
    const own = page.getByTestId('hq-sheet-worker')
    await expect(own).toBeVisible({ timeout: 60_000 })
    await expect(own.getByTestId('corp-sheet-where')).toBeVisible({ timeout: 60_000 })
    const ofRun = own.getByTestId('corp-sheet-bill')
    const ofHold = own.locator(`[data-testid="corp-sheet-hold"][data-good="${inFoot.served.good}"]`)
    await expect(ofRun.or(ofHold).first(), 'her sheet says neither her run nor her cargo').toBeVisible({ timeout: 120_000 })
    const said = (await ofRun.count()) ? ofRun : ofHold
    const onSheet = await read(said)
    expect(onSheet.out, 'her sheet: words outside their boxes').toEqual([])
    expect(onSheet.served.good, "her sheet's bill is not her run's good").toBe(inFoot.served.good)
    if ((await said.getAttribute('data-testid')) === 'corp-sheet-bill') {
      expect([onSheet.served.buyAt, onSheet.served.sellAt]).toEqual([inFoot.served.buyAt, inFoot.served.sellAt])
      expect(onSheet.said.buyAt).toBe(inFoot.said.buyAt)
      expect(onSheet.said.sellAt).toBe(inFoot.said.sellAt)
      whole(onSheet, 'her sheet')
    } else if (onSheet.served.sellAt !== null) {
      // her cargo is bound for her run's sale
      expect(onSheet.served.sellAt, "her cargo's sale is not at her run's harbour").toBe(inFoot.served.sellAt)
      expect(onSheet.said.sale, 'the sale drawn is not the served one').toBe(onSheet.served.sale)
    }
    // NO DASH WHERE A FIGURE IS OWED, AND NO ZERO (tests/consistency.spec.ts holds the first on every screen)
    await expect(said).not.toContainText(/[—–]|(^|\s)0(\s|$)/)
    expect(await sideways(page), 'her sheet scrolls sideways').toBe(false)
    await said.scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${OUT}/sheet-${size.width}.png` })
  })
