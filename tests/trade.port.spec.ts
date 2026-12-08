import { test, expect, type Page } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// TRADE, THE MARKET AS A PLACE (2026-12-03, the port renewal: docs/design/renewal-2026-12-03/b-port.md and its mock's Trade artboards)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner's UI laws, held on the Trade tab at the two glasses the mock was drawn for:
//   PHONE 390 × 844   the goods are rows OF THE PAGE: no box in the page scrolls by itself (the review's breach 1: the 200-px goods box).
//                     A row pressed unfolds IN PLACE into its bill: the row stays under the finger, nothing above it moves, its bill
//                     stands right under it. Pressed again, or Back, it folds, and the tab stays. A row pressed under an open one stays
//                     under the finger too. The prices' clock stands once, on this page, and not in the top bar.
//   DESKTOP 1440 × 731  three columns (the place, the goods, the bill); the bill is there on arrival, full, its brass button on the
//                     glass; a crate pressed only changes what the bill names: no column and no crate moves. The harbour chips wrap.
// Nothing scrolls sideways at either.

const PHONE = { width: 390, height: 844 }
const DESK = { width: 1440, height: 731 }

async function open(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('bv:welcome-seen', '1')
    } catch {
      /* a blocked store only means the welcome card may stand */
    }
  })
  await page.goto('command')
  await ready(page)
  await expect(page.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 120_000 })
  await page.waitForTimeout(500)
}

const top = (page: Page, sel: string) => page.locator(sel).first().evaluate((e) => Math.round(e.getBoundingClientRect().top))
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)

test.use({ locale: 'en-US' })

test.describe('Trade on a phone (390 × 844)', () => {
  test.use({ viewport: PHONE })

  test('the goods are rows of the page; a row unfolds in place, folds on a press or Back, and never moves under the finger', async ({ page, request, baseURL }) => {
    test.setTimeout(420_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await open(page)
    const face = page.getByTestId('desk-trade')

    // NO SCROLL BOX IN THE PAGE: the page (desk-trade) is the one thing that scrolls
    const boxes = await face.evaluate((root) =>
      [...root.querySelectorAll('*')]
        .filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1)
        .map((e) => e.getAttribute('data-testid') ?? e.className.toString().slice(0, 40)),
    )
    expect(boxes, 'a box inside the Trade page scrolls by itself').toEqual([])
    expect(await sideways(page), 'sideways scroll').toBe(false)

    // THE PRICES' CLOCK: once, on this page, not in the bar
    await expect(page.getByTestId('prices-clock')).toHaveCount(1)
    await expect(page.locator('header [data-testid="prices-clock"]')).toHaveCount(0)

    // FOLD whatever opened on arrival, by pressing it again
    const opened = face.locator('[data-testid="trade-good"][data-on]')
    if ((await opened.count()) > 0) {
      await opened.first().click()
      await expect(page.getByTestId('good-detail')).toHaveCount(0)
    }

    // A ROW PRESSED UNFOLDS IN PLACE: it stays under the finger, the row above it does not move, its bill stands right under it
    const rows = face.locator('[data-testid="trade-good"]')
    await expect(rows.nth(2)).toBeVisible()
    const code = (await rows.nth(2).getAttribute('data-good'))!
    const row = face.locator(`[data-testid="trade-good"][data-good="${code}"]`)
    await row.evaluate((e) => e.scrollIntoView({ block: 'center' }))
    const above = `[data-testid="trade-good"][data-good="${await rows.nth(1).getAttribute('data-good')}"]`
    const before = { row: await top(page, `[data-testid="trade-good"][data-good="${code}"]`), above: await top(page, above) }
    await row.click()
    const bill = page.getByTestId('good-detail')
    await expect(bill).toHaveAttribute('data-good', code, { timeout: 60_000 })
    expect(await top(page, `[data-testid="trade-good"][data-good="${code}"]`), 'the pressed row moved').toBe(before.row)
    expect(await top(page, above), 'the row above moved').toBe(before.above)
    const rowBox = (await row.boundingBox())!
    const billBox = (await bill.boundingBox())!
    expect(billBox.y, 'the bill is not under its row').toBeGreaterThanOrEqual(rowBox.y + rowBox.height - 1)
    expect(billBox.y - (rowBox.y + rowBox.height), 'the bill is not right under its row').toBeLessThan(24)
    await expect(page.getByTestId('trade-act')).toBeVisible()

    // A ROW UNDER THE OPEN ONE, pressed: it stays under the finger (the open one folds above it)
    const next = face.locator(`[data-testid="trade-good"]:not([data-good="${code}"])`).nth(3)
    const nextCode = (await next.getAttribute('data-good'))!
    await next.evaluate((e) => e.scrollIntoView({ block: 'center' }))
    const nextSel = `[data-testid="trade-good"][data-good="${nextCode}"]`
    const at = await top(page, nextSel)
    await next.click()
    await expect(bill).toHaveAttribute('data-good', nextCode, { timeout: 60_000 })
    expect(Math.abs((await top(page, nextSel)) - at), 'the pressed row jumped').toBeLessThanOrEqual(1)

    // PRESSED AGAIN, IT FOLDS
    await next.click()
    await expect(page.getByTestId('good-detail')).toHaveCount(0)

    // BACK FOLDS THE LAST UNFOLD, AND THE TAB STAYS
    await next.click()
    await expect(page.getByTestId('good-detail')).toHaveAttribute('data-good', nextCode, { timeout: 60_000 })
    await page.goBack()
    await expect(page.getByTestId('good-detail')).toHaveCount(0)
    await expect(page).toHaveURL(/\/command$/)
    await expect(face).toBeVisible()
    expect(await sideways(page), 'sideways scroll').toBe(false)
  })
})

test.describe('Trade on the desk (1440 × 731)', () => {
  test.use({ viewport: DESK })

  test('three columns; the bill is full on arrival; a crate pressed only changes what the bill names', async ({ page, request, baseURL }) => {
    test.setTimeout(420_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await open(page)
    const place = page.getByTestId('desk-pane-list')
    const goods = page.getByTestId('trade-board')
    const ticket = page.getByTestId('desk-pane-ticket')

    // THREE COLUMNS, side by side
    const boxes = async () => Promise.all([place, goods, ticket].map(async (l) => (await l.boundingBox())!))
    const [a, b, c] = await boxes()
    expect(a.x + a.width, 'the place and the goods overlap').toBeLessThanOrEqual(b.x + 1)
    expect(b.x + b.width, 'the goods and the bill overlap').toBeLessThanOrEqual(c.x + 1)
    expect(c.x + c.width, 'the bill is off the glass').toBeLessThanOrEqual(DESK.width)

    // THE BILL IS FULL ON ARRIVAL, its one brass button on the glass
    const bill = ticket.getByTestId('good-detail')
    await expect(bill).toBeVisible({ timeout: 60_000 })
    const act = page.getByTestId('trade-act')
    await expect(act).toBeInViewport({ ratio: 1 })
    const first = (await bill.getAttribute('data-good'))!
    await expect(goods.locator(`[data-testid="trade-good"][data-good="${first}"]`)).toHaveAttribute('aria-pressed', 'true')

    // A CRATE PRESSED: the bill names it; no column moves, and the crate stands where it was pressed
    const other = goods.locator(`[data-testid="trade-good"][data-buy]:not([data-good="${first}"])`).nth(2)
    const code = (await other.getAttribute('data-good'))!
    // (2026-12-07, owner row 406 Leg 1: the crates stand in two groups, each with its Add press, so the third other crate may reach
    // under the glass's foot; it is brought onto the glass first, so the press itself scrolls nothing)
    await other.scrollIntoViewIfNeeded()
    const was = (await other.boundingBox())!
    const cols = await boxes()
    await other.click()
    await expect(bill).toHaveAttribute('data-good', code, { timeout: 60_000 })
    await expect(other).toHaveAttribute('aria-pressed', 'true')
    const now = (await other.boundingBox())!
    expect({ x: Math.round(now.x), y: Math.round(now.y) }, 'the pressed crate moved').toEqual({ x: Math.round(was.x), y: Math.round(was.y) })
    const after = await boxes()
    for (let i = 0; i < 3; i++) expect({ x: Math.round(after[i].x), y: Math.round(after[i].y) }, `column ${i + 1} moved`).toEqual({ x: Math.round(cols[i].x), y: Math.round(cols[i].y) })
    // pressing the crate in hand again keeps the bill (the desk's bill is always full)
    await other.click()
    await expect(bill).toHaveAttribute('data-good', code)

    // THE HARBOUR CHIPS WRAP, never sideways
    const chips = page.getByTestId('city-chips')
    const one = (await chips.getByTestId('city-chip').first().boundingBox())!
    const all = (await chips.boundingBox())!
    expect(all.width, 'the chips run past their column').toBeLessThanOrEqual(a.width + 1)
    expect(all.height, 'the chips do not wrap').toBeGreaterThan(one.height)
    expect(await sideways(page), 'sideways scroll').toBe(false)
  })
})
