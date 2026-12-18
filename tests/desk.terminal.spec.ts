import { RAIL_REM } from '../src/components/ui/screenLayout'
import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE TRADE DESK, MEASURED (docs/COMMAND_DESK.md §3.9, 2026-10-18; redrawn 2026-12-03 for the port renewal, b-port.md). The owner's
// own glass is 1440×731; the phone is 390×844.
//   · WIDE (UX plan 2026-12-15, slice B5): two columns, the goods with their presses at the left and the place at the right, use the glass;
//     the page never scrolls sideways;
//   · A PRESS SELECTS: a good pressed opens its tray; no column moves, no good moves (tests/trade.port.spec.ts holds both glasses);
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

  test('two columns across the glass', async ({ page, request, baseURL }) => {
    await openDesk(page, request, baseURL)
    await expect(page.getByTestId('desk-trade')).toBeVisible()
    const goods = await box(page, 'trade-board')
    const place = await box(page, 'desk-pane-list')
    expect(goods.x + goods.w, 'the goods and the place overlap').toBeLessThanOrEqual(place.x + 1)
    // the columns stand on the page's own margin and still use the glass: no more than the margin is left at either side
    expect(place.x + place.w, 'the place does not reach the right margin').toBeGreaterThanOrEqual(1440 - 26)
    // 2026-11-11 (S9): from `lg` the glass's left edge is the RAIL's right edge (screenLayout.ts THE SHELL), and the margin is measured from it
    expect(goods.x, 'the goods do not start at the left margin').toBeLessThanOrEqual(RAIL_REM * 16 + 26)
    expect(goods.w, 'the goods column is not the widest').toBeGreaterThan(place.w)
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
