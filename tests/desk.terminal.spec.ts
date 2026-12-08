import { RAIL_REM } from '../src/components/ui/screenLayout'
import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE TRADE DESK, MEASURED (docs/COMMAND_DESK.md §3.9, 2026-10-18; redrawn 2026-12-03 for the port renewal, b-port.md). The owner's
// own glass is 1440×731; the phone is 390×844.
//   · WIDE: the three columns (the place · the goods · the bill) stand side by side and use the glass; the page never scrolls sideways;
//   · A PRESS SELECTS: a crate pressed changes what the bill names — no column moves, no crate moves;
//   · PHONE: no sideways scroll; the good unfolds in place under its row, the chart in its More;
//   · at 1280, 1440 and 390 no good's name or figure is cut.
// Prices are the local world's; nothing here asserts a figure — only geometry and presence.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

async function openDesk(page: Page, request: Parameters<typeof reachable>[0], baseURL: string | undefined) {
  test.setTimeout(420_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
  await expect(page.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 120_000 })
}

const box = (page: Page, id: string) =>
  page.getByTestId(id).first().evaluate((e) => {
    const r = e.getBoundingClientRect()
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) }
  })

test.describe('the terminal at 1440×731 (the owner\'s glass)', () => {
  test.use({ viewport: { width: 1440, height: 731 } })

  // 2026-12-03 (the port renewal, b-port.md "Trade, desktop: three columns"): the place, the goods (`trade-board`), the bill
  test('three columns across the glass', async ({ page, request, baseURL }) => {
    await openDesk(page, request, baseURL)
    await expect(page.getByTestId('desk-trade')).toBeVisible()
    const list = await box(page, 'desk-pane-list')
    const chart = await box(page, 'trade-board')
    const ticket = await box(page, 'desk-pane-ticket')
    expect(list.x + list.w, 'the list and the centre overlap').toBeLessThanOrEqual(chart.x + 1)
    expect(chart.x + chart.w, 'the centre and the orders overlap').toBeLessThanOrEqual(ticket.x + 1)
    // the columns stand on the page's own margin, not flush with the glass's edges; they still use the glass: no more than the margin is
    // left at either side
    expect(ticket.x + ticket.w, 'the bill does not reach the right margin').toBeGreaterThanOrEqual(1440 - 26)
    // 2026-11-11 (S9): from `lg` the glass's left edge is the RAIL's right edge (screenLayout.ts THE SHELL), and the margin is measured from it
    expect(list.x, 'the list does not start at the left margin').toBeLessThanOrEqual(RAIL_REM * 16 + 26)
    expect(chart.w, 'the goods column is not the widest').toBeGreaterThan(Math.max(list.w, ticket.w))
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })

  test('a press selects: the bill in the right column names the good, nothing moves', async ({ page, request, baseURL }) => {
    await openDesk(page, request, baseURL)
    const rows = () =>
      page.evaluate(() => [...document.querySelectorAll('[data-testid="trade-good"]')].slice(0, 10).map((e) => Math.round(e.getBoundingClientRect().top)))
    const panes = async () => [await box(page, 'desk-pane-list'), await box(page, 'trade-board'), await box(page, 'desk-pane-ticket')]
    // THE LIST SETTLES BEFORE THE PRESS IS MEASURED. The desk's cards grow 121 → 129 px as the
    // served market read lands; measuring the press across that arrival reported "a press moved the
    // list" while the press had moved nothing (measured 2026-10-31 on b14ae1c6: with the read
    // settled, the before/after rects are identical). The law is about the PRESS, so wait for the
    // list to stop changing and then compare.
    const settled = async () => {
      let prev = await rows()
      for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(150)
        const next = await rows()
        if (JSON.stringify(next) === JSON.stringify(prev)) return next
        prev = next
      }
      return prev
    }
    // THE CRATE IS ON THE GLASS BEFORE IT IS MEASURED: since Leg 1 (owner row 406) the crates stand under "Good buys" with their Add
    // presses, and at 731 px the second one reached under the foot, so the click's own scroll moved the page (CI, 47 px), not the press
    const crate = page.locator('[data-testid="trade-good"][data-buy]:not([data-on])').nth(1)
    await crate.scrollIntoViewIfNeeded()
    const rowsBefore = await settled()
    const before = await panes()
    const code = (await crate.getAttribute('data-good'))!
    await crate.click()
    // the crates in the centre, the bill on the right, naming the crate pressed; the price's past under its More
    const bill = page.getByTestId('desk-pane-ticket').getByTestId('good-detail')
    await expect(bill).toHaveAttribute('data-good', code, { timeout: 60_000 })
    await page.waitForTimeout(400)
    // the columns' places (their tops and lefts: the bill's own length is what it names), and the crates
    const at = (b: Awaited<ReturnType<typeof panes>>) => b.map((p) => ({ x: p.x, y: p.y, w: p.w }))
    expect(at(await panes()), 'a press moved a column').toEqual(at(before))
    expect(await rows(), 'a press moved the crates').toEqual(rowsBefore)
    // the price's past stands under the bill's More
    await bill.getByTestId('bill-more').click()
    await expect(page.getByTestId('price-chart').or(page.getByTestId('trend-empty'))).toBeVisible({ timeout: 60_000 })
  })
})

test.describe('the desk at 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  // 2026-12-03 (the port renewal): the good unfolds IN PLACE into its bill under its row (no bottom sheet), the price's past under More
  test('no sideways scroll; the good unfolds in place under its row, the chart in it', async ({ page, request, baseURL }) => {
    await openDesk(page, request, baseURL)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    const row = page.locator('[data-testid="trade-good"][data-buy]:not([data-on])').first()
    const code = (await row.getAttribute('data-good'))!
    await row.click()
    const detail = page.getByTestId('good-detail')
    await expect(detail).toHaveAttribute('data-good', code, { timeout: 60_000 })
    await expect(page.getByTestId('trade-act')).toBeVisible()
    await detail.getByTestId('bill-more').click()
    await expect(detail.getByTestId('trend-row')).toBeVisible()
    // in the page, under its row, never a sheet: no tray mode, inside the glass's width
    await expect(detail).not.toHaveAttribute('data-tray-mode', /.*/)
    const d = await box(page, 'good-detail')
    const r = await row.evaluate((e) => Math.round(e.getBoundingClientRect().bottom))
    expect(d.y, 'the bill is not under its row').toBeGreaterThanOrEqual(r - 1)
    expect(d.x).toBeGreaterThanOrEqual(0)
    expect(d.x + d.w).toBeLessThanOrEqual(390)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })
})

for (const size of [
  { width: 1280, height: 707 },
  { width: 1440, height: 731 },
  { width: 390, height: 844 },
]) {
  test.describe(`the city's goods at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('names are whole; figures are not cut', async ({ page, request, baseURL }) => {
      await openDesk(page, request, baseURL)
      const m = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('[data-testid="desk-trade"] [data-testid="trade-good"]')].slice(0, 12)
        const clipped: string[] = []
        for (const row of rows) {
          // every text on the good: its name, its price, what she carries, its best sale (2026-12-03: the goods' own test ids are gone)
          for (const cell of row.querySelectorAll<HTMLElement>('b, span')) {
            if (cell.scrollWidth > cell.clientWidth + 1) clipped.push(row.getAttribute('data-good') ?? '?')
          }
        }
        return { n: rows.length, clipped: [...new Set(clipped)], scroll: document.documentElement.scrollWidth <= document.documentElement.clientWidth }
      })
      expect(m.n).toBeGreaterThan(5)
      expect(m.clipped, 'a name or figure is cut').toEqual([])
      expect(m.scroll).toBe(true)
    })
  })
}
