import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { assignRunsShown, corpWorld } from './corpWorld.fixture'
import { serveWorldImage } from './worldImage.fixture'
import { hiddenAtLaunch } from './launchList.fixture'
import { formatPriceFigure } from '../src/lib/format'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HER FLEET'S SHEET SAYS WHERE SHE IS AND WHAT SHE CARRIES (owner row 404, 2026-12-07: "when i press gaviota, my fleet in hq below
// party, i want to see what i have in ship (quantity), how much it bought, and how much it will sell. where it is and where it is
// heading."; src/features/city/corp/HoldBills.tsx, migration 0560 world.fleet_hold)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// At 390 x 844 and 1280 x 800, English, in the corp world with the stored courses lit and every company ship founded LADEN: 20 Baltic
// Amber bought at 500, 10 Black Coral that cost nothing, 10 Burma Rubies of unknown cost. A press on her fleet's row under the Land
// party opens a sheet (idle: Assign; on a job: her own), and that sheet says:
//   * where she is, in the one fleet line's words (UX plan A2): "Lisbon"; under way "to <harbour> · <time>" and beside it "from Lisbon";
//   * one bill a good aboard: its whole name and its units; Bought (each, total); Sell (the harbour, each, total); the profit;
//   * goods that cost nothing say "Not bought", never a zero; goods of unknown cost say no Bought line and no profit;
//   * under way every good is quoted at her destination, and her job is said on the sheet.
// THE LAW: every figure drawn is the served one (the block's own data, which is world.fleet_hold's row); the total paid is the price
// each times the units; sale less paid less tax is the profit; no dash, no zero; no word outside its box; nothing scrolls sideways;
// no text under 13 px; the read is asked once for a sheet that stands.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const
const OUT = process.env.HQ_SHOTS ?? 'test-results/hq-fleet-sheet'

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
const num = (s: string | null) => (s === null ? null : Number(s))
const drawn = (s: string) => (/\d/.test(s) ? Number(s.replace(/[^0-9.\-−]/g, '').replace('−', '-')) : null)

/** One bill as served (its data) and as drawn (its cells), what stands outside its box, and its smallest text. */
async function read(bill: Locator) {
  const cell = async (id: string) => ((await bill.getByTestId(id).count()) ? (await bill.getByTestId(id).innerText()).trim() : '')
  const served = {
    good: await bill.getAttribute('data-good'),
    units: num(await bill.getAttribute('data-units')),
    sellAt: await bill.getAttribute('data-sell-at'),
    buy: num(await bill.getAttribute('data-buy')),
    sale: num(await bill.getAttribute('data-sale')),
    sellEach: (await bill.getByTestId('run-bill-sell-each').count()) ? num(await bill.getByTestId('run-bill-sell-each').getAttribute('data-each')) : null,
    tax: num(await bill.getAttribute('data-upkeep')),
    profit: num(await bill.getAttribute('data-profit')),
  }
  const said = {
    good: await cell('run-bill-good'),
    free: await cell('run-bill-free'),
    buyEach: drawn(await cell('run-bill-buy-each')),
    buy: drawn(await cell('run-bill-buy')),
    sellAt: await cell('run-bill-sell-at'),
    sellEach: drawn(await cell('run-bill-sell-each')),
    sale: drawn(await cell('run-bill-sale')),
    tax: drawn(await cell('run-bill-upkeep')),
    profit: drawn(await cell('run-bill-profit')),
    text: (await bill.innerText()).replace(/\s+/g, ' '),
  }
  const box = await bill.evaluate((el) => {
    const b = el.getBoundingClientRect()
    const hold = el.parentElement!.getBoundingClientRect()
    const bad: string[] = []
    let small = 99
    if (b.left < hold.left - 1 || b.right > hold.right + 1) bad.push('the block stands outside its holder')
    for (const c of el.querySelectorAll<HTMLElement>('span')) {
      const r = c.getBoundingClientRect()
      if (r.width === 0) continue
      if (c.innerText.trim()) small = Math.min(small, parseFloat(getComputedStyle(c).fontSize))
      if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) bad.push(`"${c.innerText}" stands outside the block`)
      if (c.scrollWidth > c.clientWidth + 1 && getComputedStyle(c).display !== 'inline') bad.push(`"${c.innerText}" is wider than its cell`)
    }
    return { bad, small }
  })
  return { served, said, box }
}

/** The cargo block's law, for the three goods the world founds her with. `at`: the harbour every good is sold at (its code). */
async function cargoLaw(sheet: Locator, at: string, harbour: RegExp, where: string) {
  const cargo = sheet.getByTestId('corp-sheet-cargo')
  await expect(cargo, `${where}: no cargo block`).toBeVisible({ timeout: 60_000 })
  await expect(cargo, `${where}: the hold's read did not answer`).toHaveAttribute('data-served', 'true', { timeout: 120_000 })
  const bill = (good: string) => cargo.locator(`[data-testid="corp-sheet-hold"][data-good="${good}"]`)
  // the read may be a moment behind her last order: every bill says its sale at this harbour once it has answered for her as she stands
  for (const good of ['baltic-amber', 'black-coral', 'burma-rubies']) await expect(bill(good), `${where}: ${good} is not sold at ${at}`).toHaveAttribute('data-sell-at', at, { timeout: 120_000 })

  // BOUGHT: the whole name, the units, what she paid each and in all, the sale, the profit
  const amber = await read(bill('baltic-amber'))
  expect(amber.box.bad, `${where}: words outside their boxes`).toEqual([])
  expect(amber.said.good, `${where}: the good and its units`).toMatch(/Baltic Amber\s+20 units/)
  expect([amber.said.buyEach, amber.said.buy], `${where}: what she paid each and in all`).toEqual([500, 10000])
  expect(amber.served.buy).toBe(10000)
  expect(amber.said.text).toMatch(/Bought/)
  expect(amber.said.sellAt, `${where}: the harbour of the sale`).toMatch(harbour)
  expect(amber.served.sale, `${where}: no sale is served`).toBeGreaterThan(0)
  expect(amber.said.sale, `${where}: the sale drawn is not the served one`).toBe(amber.served.sale)
  // THE PRICE EACH, IN ITS TWO STEPS (2026-12-07). It was held to the sale over the units within 0.51, and main's shard read 0.55. Both
  // figures are the same answer's (world.quote, through world.fleet_hold): `sale` is the sum's whole coin, ROUNDED DOWN for a sale
  // (0211: `floor(v_total)`), `sale_each` is the sum over the units to two places, and the glass prints a price of 100 or more whole
  // (formatPriceFigure). A sum of 10,249.9 is a sale of 10,249 (512.45 each) beside an each of 512.50, drawn 513: 0.55 apart, and
  // every figure right; which side of the half the each falls on moves with the day's price. So: the each drawn is the served each
  // as a price is printed, to the digit; and the served each times the units is the served sale within the server's own two
  // roundings (under one coin of the floor, and half a hundredth a unit).
  expect(amber.served.sellEach, `${where}: no price each is served`).toBeGreaterThan(0)
  expect(amber.said.sellEach, `${where}: the price each drawn is not the served one`).toBe(Number(formatPriceFigure(amber.served.sellEach!).replace(/,/g, '')))
  const over = amber.served.sellEach! * 20 - amber.served.sale!
  expect(over, `${where}: the price each is under the sale over the units`).toBeGreaterThanOrEqual(-20 * 0.005 - 1e-6)
  expect(over, `${where}: the price each is over the sale over the units`).toBeLessThan(1 + 20 * 0.005 + 1e-6)
  expect(amber.said.tax, `${where}: the tax drawn is not the served one`).toBe(amber.served.tax)
  expect(amber.said.profit, `${where}: the profit drawn is not the served one`).toBe(amber.served.profit)
  expect(amber.served.profit, `${where}: sale less paid less tax is not the profit`).toBe(amber.served.sale! - 10000 - (amber.served.tax ?? 0))

  // NOT BOUGHT: said so, no price of nought, and the whole sale (less its tax) is the profit
  const coral = await read(bill('black-coral'))
  expect(coral.box.bad).toEqual([])
  expect(coral.said.good).toMatch(/Black Coral\s+10 units/)
  expect(coral.said.free, `${where}: goods that cost nothing do not say so`).toBe('Not bought')
  expect([coral.said.buyEach, coral.said.buy, coral.served.buy], `${where}: a price is said for goods not bought`).toEqual([null, null, null])
  expect(coral.said.sale).toBe(coral.served.sale)
  expect(coral.served.profit).toBe(coral.served.sale! - (coral.served.tax ?? 0))
  expect(coral.said.profit).toBe(coral.served.profit)

  // UNKNOWN COST: no Bought line, no profit; the sale stands
  const ruby = await read(bill('burma-rubies'))
  expect(ruby.box.bad).toEqual([])
  expect(ruby.said.good).toMatch(/Burma Rubies\s+10 units/)
  expect(ruby.said.text, `${where}: a cost is said where none is known`).not.toMatch(/Bought|Not bought|Profit|Tax/)
  expect([ruby.served.buy, ruby.served.profit]).toEqual([null, null])
  expect(ruby.said.sale).toBe(ruby.served.sale)
  expect(ruby.served.sale).toBeGreaterThan(0)

  // NO DASH WHERE A FIGURE IS OWED, NO ZERO, NO SMALL TEXT
  await expect(cargo).not.toContainText(/[—–]|(^|\s)0(\s|$)/)
  expect(Math.min(amber.box.small, coral.box.small, ruby.box.small), `${where}: text under 13 px`).toBeGreaterThanOrEqual(13)
  return { amber, coral, ruby }
}

for (const size of SIZES)
  test(`HQ @${size.width}: her fleet's sheet says where she is, what she carries, what she paid and what it sells for`, async ({ page, request, baseURL }) => {
    hiddenAtLaunch('jobs')  // her row opens Assign here: a standing job's door, hidden at launch (UX plan B4, s.3)
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    // every ask the page makes prints one debug line (src/lib/rpc/backend.ts): the hold's read is counted
    let holdAsks = 0
    page.on('console', (m) => {
      if (m.type() === 'debug' && m.text().includes('world.fleet_hold(')) holdAsks++
    })
    await serveWorldImage(page, await corpWorld({ courses: true, hold: true, clear: true }))
    await page.setViewportSize(size)
    await page.goto('city')
    await ready(page)

    // IDLE AT LISBON, LADEN: her row's press opens Assign, which says where she lies and what she carries
    const hers = page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()
    await expect(hers).toHaveAttribute('data-state', 'idle', { timeout: 300_000 })
    await hers.click()
    const assign = page.getByTestId('hq-sheet-assign')
    await expect(assign).toBeVisible({ timeout: 60_000 })
    const lies = assign.getByTestId('corp-sheet-where')
    await expect(lies).toHaveAttribute('data-kind', 'docked')
    await expect(lies).toHaveAttribute('data-at', 'LIS')
    await expect(lies).toHaveText(/^Lisbon$/)
    await expect(lies.getByTestId('fleet-line')).toHaveText('Lisbon')
    await cargoLaw(assign, 'LIS', /^Lisbon$/, 'in port')
    expect(await sideways(page), 'Assign scrolls sideways').toBe(false)
    await page.screenshot({ path: `${OUT}/in-port-${size.width}.png` })
    // ONE READ FOR A SHEET THAT STANDS: the world's beat asks nothing more
    const asked = holdAsks
    expect(asked, 'the hold was not read').toBeGreaterThanOrEqual(1)
    await page.waitForTimeout(8_000)
    expect(holdAsks, 'the hold is read again while the sheet stands').toBe(asked)

    // A RUN ASSIGNED: she sails, and her own sheet says so
    await assignRunsShown(assign)
    // a run of another good than the three she was founded with, so their units stand as founded
    const run = assign.locator('[data-testid="corp-assign-run"]:not([data-good="baltic-amber"]):not([data-good="black-coral"]):not([data-good="burma-rubies"])').first()
    await run.click()
    await expect(assign.getByTestId('corp-assign-quote')).toBeVisible({ timeout: 60_000 })
    await assign.getByTestId('corp-assign-go').click()
    await expect.poll(async () => (await assign.count()) === 0 || (await assign.getByTestId('corp-assign-refusal').count()) > 0, { timeout: 120_000 }).toBe(true)
    expect(await assign.count(), 'the run could not be assigned').toBe(0)
    await expect(hers).toHaveAttribute('data-state', 'working', { timeout: 180_000 })
    await hers.click()
    const own = page.getByTestId('hq-sheet-worker')
    await expect(own).toBeVisible({ timeout: 60_000 })
    const sails = own.getByTestId('corp-sheet-where')
    await expect(sails, 'she did not put to sea').toHaveAttribute('data-kind', 'sailing', { timeout: 300_000 })
    await expect(sails).toHaveAttribute('data-from', 'LIS')
    const to = (await sails.getAttribute('data-to'))!
    expect(to, 'no destination is said').toBeTruthy()
    await expect(sails.getByTestId('fleet-line')).toHaveText(/^to \S.* · (\d+s|\d+m|\d+h( \d+m)?|\d+d( \d+h)?|due)$/)
    await expect(sails.getByTestId('fleet-from')).toHaveText('from Lisbon')
    // her job is said on the sheet, and its harbours are the ones she sails between
    await expect(own.getByTestId('corp-sheet-action')).toHaveText(/\S+ · Lisbon → \S+/)
    // under way no run is quoted: the cargo's bills are the bills
    await expect(own.getByTestId('corp-sheet-bill')).toHaveCount(0)
    const place = (await sails.getByTestId('fleet-line').innerText()).replace(/^to /, '').replace(/ · [^·]*$/, '')
    const atSea = await cargoLaw(own, to, new RegExp(`^${place.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), 'under way')
    // every good aboard is a bill (the run's own good with them when it is another)
    expect(await own.getByTestId('corp-sheet-hold').count()).toBe(Number(await own.getByTestId('corp-sheet-cargo').getAttribute('data-goods')))
    expect(atSea.amber.served.sellAt).toBe(to)
    expect(await sideways(page), 'her sheet scrolls sideways').toBe(false)
    await sails.scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${OUT}/at-sea-${size.width}.png` })
    await own.getByTestId('corp-sheet-cargo').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${OUT}/at-sea-cargo-${size.width}.png` })
  })
