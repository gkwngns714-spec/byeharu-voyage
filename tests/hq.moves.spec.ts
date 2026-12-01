import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { corpWorld } from './corpWorld.fixture'
import { serveHqLit } from './hqLit.fixture'
import { movesOf, sayMove, watchBoxes } from './lateRead.fixture'
import { serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ'S BEST MOVES AND A FLEET'S SHEET: A SMALL MAP AND THE MONEY OF A RUN (owner, 2026-12-01; docs/design/hq-board-2026-12-01.md, slice 2)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// At 320 x 640, 390 x 844 and 1280 x 800, English, in the corp world with the stored courses lit (a fresh company, one barca at Lisbon):
//   * Best moves holds ONE small chart, a picture (no zoom controls); a course is drawn for the trade cards; one numbered disc a harbour
//     the cards sell at; each trade card wears its harbour's number;
//   * the area's box is the same before the board answers and after, and after a filter press;
//   * More draws the map for the cards its filter shows, and a filter press moves no box;
//   * Assign from a card: the foot says Sale, Buy and Upkeep as served (the buy once), and sale less buy less upkeep is the profit;
//   * a working fleet's sheet draws her chart with her course, and says wages a day and crew as served;
//   * no sideways scroll.

const SIZES = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)

const num = (s: string | null) => Number(s ?? 'NaN')

/** A box's rounded size and place. */
const boxOf = (page: Page, id: string) =>
  page.evaluate((i) => {
    const r = document.querySelector(`[data-testid="${i}"]`)!.getBoundingClientRect()
    return [Math.round(r.x), Math.round(r.height), Math.round(r.width)]
  }, id)

for (const size of SIZES)
  test(`HQ @${size.width}: Best moves' map, the numbers, the sale's money, a fleet's map`, async ({ page, request, baseURL }) => {
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await corpWorld({ courses: true }))
    await page.setViewportSize(size)
    await page.goto('city')
    await ready(page)
    const cards = page.locator('[data-testid="hq-moves"] [data-testid="hq-move"][data-kind="trade"]')
    await expect(cards.first()).toBeVisible({ timeout: 300_000 })

    // ONE SMALL CHART, A PICTURE
    const board = page.getByTestId('hq-board')
    await expect(board.getByTestId('small-chart')).toHaveCount(1)
    await expect(board.getByTestId('small-chart-controls')).toHaveCount(0)
    const map = page.getByTestId('hq-moves-map')
    await expect(map).toBeVisible()
    expect(num(await map.getAttribute('data-legs')), 'no course is drawn for a trade card').toBeGreaterThan(0)

    // ONE NUMBERED DISC A HARBOUR; EACH CARD WEARS ITS HARBOUR'S NUMBER
    const seen = await cards.evaluateAll((els) =>
      els.map((el) => ({ port: el.getAttribute('data-port'), mark: Number(el.querySelector('[data-testid="hq-move-mark"]')?.getAttribute('data-mark') ?? NaN) })),
    )
    const byPort = new Map<string, number>()
    for (const c of seen) {
      expect(Number.isFinite(c.mark), 'a trade card wears no number').toBe(true)
      if (byPort.has(c.port!)) expect(c.mark, 'two cards of one harbour wear two numbers').toBe(byPort.get(c.port!))
      byPort.set(c.port!, c.mark)
    }
    const marks = [...byPort.values()].sort((a, b) => a - b)
    expect(marks, 'the numbers are not 1..n, one a harbour').toEqual(marks.map((_, i) => i + 1))
    const discs = await page.locator('[data-testid="hq-moves-map"] [data-testid="map-path-stop"]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-stop'))).sort((a, b) => a - b))
    expect(discs, 'the discs on the map are not the cards\' harbours').toEqual(marks)
    expect(await sideways(page), 'HQ scrolls sideways').toBe(false)
    if (process.env.HQ_SHOTS) {
      await board.scrollIntoViewIfNeeded()
      await page.screenshot({ path: `${process.env.HQ_SHOTS}/moves-${size.width}.png` })
    }

    // THE AREA STANDS STILL ON A FILTER PRESS
    const area0 = await boxOf(page, 'hq-moves-area')
    const filters = board.locator('[data-testid^="hq-filter-"]:visible')
    expect(await filters.count(), 'a board with a trade card has All and one chip more').toBeGreaterThan(1)
    await filters.nth(1).click()
    expect(await boxOf(page, 'hq-moves-area'), 'the area moved after a filter press').toEqual(area0)
    await filters.first().click()
    expect(await boxOf(page, 'hq-moves-area'), 'the area moved after the filter was lifted').toEqual(area0)

    // THE CARD SAYS WHAT SHE BUYS FOR WITH ASSIGN'S WORD, AND ITS DANGER
    await expect(cards.first()).toContainText(/Buy [\d,]+/)

    // 0539: AND ITS UPKEEP, with the split the server serves: the parts make the upkeep, and sale less buy less upkeep is the profit
    const first = cards.first()
    const up = first.getByTestId('hq-move-upkeep')
    await expect(up, 'the card does not say its upkeep').toContainText(/Upkeep [\d,]+/)
    const upkeep = num(await up.getAttribute('data-upkeep'))
    const split = first.getByTestId('hq-move-split')
    const parts = [0, 0]
    if (await split.count()) parts.splice(0, 2, num(await split.getAttribute('data-tax')), num(await split.getAttribute('data-fees')))
    expect(parts.reduce((a, b) => a + b, 0), 'the tax and the fees are not the upkeep').toBe(upkeep)
    const cardBuy = num((await first.innerText()).match(/Buy ([\d,]+)/)![1].replace(/,/g, ''))
    expect(Math.abs(num(await up.getAttribute('data-sale')) - cardBuy - upkeep - num(await first.getAttribute('data-profit'))), 'sale less buy less upkeep is not the card profit').toBeLessThanOrEqual(2)
    expect(await sideways(page), 'a card with its upkeep scrolls sideways').toBe(false)

    // MORE: THE SAME MAP OVER THE LIST
    const more = page.getByTestId('hq-moves-more')
    await expect(more, 'the corp world serves more than three moves').toBeEnabled()
    await more.click()
    const all = page.getByTestId('hq-moves-all')
    await expect(all).toBeVisible({ timeout: 60_000 })
    await expect(all.getByTestId('small-chart')).toHaveCount(1)
    const mapBox = all.locator('[data-testid="hq-moves-map"], [data-testid="hq-moves-map-empty"]').first()
    const before = await mapBox.boundingBox()
    const chips = all.locator('[data-testid^="hq-filter-"]')
    expect(await chips.count(), 'More has All and one chip more').toBeGreaterThan(1)
    await chips.nth(1).click()
    expect(Math.round((await mapBox.boundingBox())!.height), "More's map changed its height on a filter press").toBe(Math.round(before!.height))
    expect(await sideways(page), 'More scrolls sideways').toBe(false)
    await page.keyboard.press('Escape')
    await expect(all).toHaveCount(0)

    // ASSIGN FROM A CARD: THE FOOT'S MONEY IS THE SERVED MONEY, AND IT ADDS UP
    await cards.first().click()
    const sheet = page.getByTestId('hq-sheet-assign')
    await expect(sheet).toBeVisible({ timeout: 60_000 })
    const quote = sheet.getByTestId('corp-assign-quote')
    await expect(quote).toBeVisible({ timeout: 180_000 })
    const sale = num(await quote.getAttribute('data-sale'))
    const buy = num(await quote.getAttribute('data-buy'))
    const costs = num(await quote.getAttribute('data-costs'))
    const profit = num(await quote.getAttribute('data-profit'))
    expect(Math.abs(sale - buy - costs - profit), `sale ${sale} less buy ${buy} less costs ${costs} is not the profit ${profit}`).toBeLessThanOrEqual(1)
    const said = (await sheet.getByTestId('corp-assign-money').innerText()).match(/Sale\s*([\d,]+)\D+Buy\s*([\d,]+)\D+Upkeep\s*([\d,]+)/)
    expect(said, 'the foot does not say Sale, Buy and Upkeep').not.toBeNull()
    expect(await sheet.getByTestId('corp-assign-figures').innerText(), 'the foot says what she buys for twice').not.toMatch(/Cost/)
    expect(said!.slice(1).map((x) => Number(x.replace(/,/g, ''))), 'the foot says other figures than the served ones').toEqual([sale, buy, costs].map((x) => Math.round(x)))
    await expect(sheet.getByTestId('corp-assign-money')).toContainText('Sale')
    expect(await sideways(page), 'Assign scrolls sideways').toBe(false)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/assign-${size.width}.png` })
    await sheet.getByTestId('corp-assign-go').click()
    await expect.poll(async () => (await sheet.count()) === 0 || (await sheet.getByTestId('corp-assign-refusal').count()) > 0, { timeout: 120_000 }).toBe(true)
    expect(await sheet.count(), 'the run could not be assigned').toBe(0)

    // A WORKING FLEET'S SHEET: HER MAP WITH HER COURSE, HER WAGES AND HER CREW
    const hers = page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()
    await expect(hers).toHaveAttribute('data-state', 'working', { timeout: 180_000 })
    await hers.click()
    const own = page.getByTestId('hq-sheet-worker')
    await expect(own).toBeVisible({ timeout: 60_000 })
    await expect(own.getByTestId('small-chart')).toHaveCount(1)
    await expect(own.getByTestId('corp-fleet-map')).toHaveAttribute('data-legs', '1', { timeout: 60_000 })
    // 0539: HER RUN'S MONEY is drawn only for a fleet in port (the server prices a run from the harbour she lies in); under way nothing is
    // asked and nothing is drawn, so what stands is either nothing or Assign's own words
    const money = own.getByTestId('corp-assign-money')
    if (await money.count()) await expect(money).toContainText(/Sale [\d,]+ . Buy [\d,]+ . Upkeep [\d,]+/)
    await expect(own.getByTestId('corp-sheet-wages')).toHaveText(/a day/)
    expect(num(await own.getByTestId('corp-sheet-wages').getAttribute('data-wages'))).toBeGreaterThanOrEqual(0)
    const crew = own.getByTestId('corp-sheet-crew')
    await expect(crew).toHaveText(/^\d[\d,]* \/ \d[\d,]*$/)
    expect(num(await crew.getAttribute('data-aboard'))).toBeLessThanOrEqual(num(await crew.getAttribute('data-max')))
    expect(await sideways(page), 'her sheet scrolls sideways').toBe(false)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/fleet-${size.width}.png` })
  })

// THE AREA'S BOX IS ONE BOX BEFORE THE BOARD'S READ ANSWERS AND AFTER (the late-read world: world.hq_board answers two seconds late).
// Watched from the page's first frame (tests/lateRead.fixture.ts `watchBoxes`): the busy state is over before a locator could catch it.
for (const size of [SIZES[0], SIZES[2]])
  test(`HQ @${size.width}: Best moves' box is the same before the board answers and after`, async ({ page, request, baseURL }) => {
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveHqLit(page, { served: true, late: ['world.hq_board'] })
    await watchBoxes(page, { area: '[data-testid="hq-moves-area"]', board: '[data-testid="hq-board"]' }, '[data-testid="hq-company"]')
    await page.setViewportSize(size)
    await page.goto('city')
    await ready(page)
    await expect(page.locator('[data-testid="hq-board"][data-source="served"]')).toBeVisible({ timeout: 300_000 })
    await expect(page.locator('[data-testid="hq-moves"] [data-testid="hq-move"]').first()).toBeVisible({ timeout: 120_000 })
    // the map's box is there whatever the board served: the chart with a trade card, the quiet box with none
    await expect(page.locator('[data-testid="hq-moves-area"]').locator('[data-testid="hq-moves-map"], [data-testid="hq-moves-map-empty"]')).toHaveCount(1)
    const { moves, seen } = await movesOf(page)
    expect(seen, 'the watch saw no area').toContain('area#0')
    expect(moves.map(sayMove), 'a box of Best moves moved when the board answered').toEqual([])
  })
