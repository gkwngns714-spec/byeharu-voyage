import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { closeGood } from './deskMap.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE TRADE DESK, MEASURED (docs/COMMAND_DESK.md §5.5–5.7, slice D3; redrawn 2026-12-03 for the port renewal, b-port.md) — at the
// phone (390×844) and the desktop (1440×900), on a local build:
//   · a good stands taller than 52 px, and every control on the glass clears 44 px;
//   · the page never scrolls sideways;
//   · A PRESS SELECTS (the owner's law; UX plan 2026-12-15, slice B5): a good pressed opens its tray over the page and no good moves; pressed
//     again (or closed, on a phone, where the tray may stand over it) every good is where it was;
//   · the same with a tall good planted (a good's height is the data's: a long city on its sale runs a second line).
// Prices are the local world's; nothing here asserts a figure — only geometry. The phone's full laws: tests/trade.port.spec.ts.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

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

/** The third good pressed: its tray names it and no good moves; gone again, every good is where it was. */
async function pressHolds(page: Page) {
  await page.evaluate(() => {
    ;(document.querySelector('[data-testid="desk-trade"]') as HTMLElement).scrollTop = 0
  })
  await page.waitForTimeout(800)
  const sel = '[data-testid="desk-trade"] [data-testid="trade-good"]'
  const target = page.locator(sel).nth(2)
  // brought onto the glass first: the driver's own scroll is not the press's
  await target.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(300)
  const before = await tops(page, sel)
  await target.click()
  await expect(page.getByTestId('good-tray')).toHaveAttribute('data-good', (await target.getAttribute('data-good'))!, { timeout: 60_000 })
  await page.waitForTimeout(400)
  expect(await tops(page, sel), 'a press moved the goods').toEqual(before)
  await closeGood(page)
  await page.waitForTimeout(300)
  expect(await tops(page, sel), 'the tray closed moved the goods').toEqual(before)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
}

const tops = (page: Page, sel: string) =>
  page.evaluate((s) => [...document.querySelectorAll(s)].slice(0, 8).map((e) => Math.round(e.getBoundingClientRect().top)), sel)

for (const size of SIZES) {
  test.describe(`COMMAND desk at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('Trade: a good taller than 52 px, 44-px controls, no sideways scroll', async ({ page, request, baseURL }) => {
      await openDesk(page, request, baseURL)
      const m = await page.evaluate(() => {
        const desk = document.querySelector('[data-testid="command"]')!
        const rows = [...document.querySelectorAll('[data-testid="trade-good"]')].slice(0, 12)
        const controls = [...desk.querySelectorAll('button, input, [role="tab"]')].filter((e) => {
          const r = e.getBoundingClientRect()
          return r.width > 0 && r.height > 0 && r.top < window.innerHeight
        })
        return {
          rowHeights: rows.map((r) => Math.round(r.getBoundingClientRect().height)),
          small: controls
            .map((e) => ({ t: (e.textContent ?? e.getAttribute('aria-label') ?? '').trim().slice(0, 24), h: Math.round(e.getBoundingClientRect().height) }))
            .filter((c) => c.h < 44),
          scrollW: document.documentElement.scrollWidth,
          clientW: document.documentElement.clientWidth,
        }
      })
      expect(m.rowHeights.length).toBeGreaterThan(5)
      for (const h of m.rowHeights) expect(h).toBeGreaterThanOrEqual(52)
      expect(m.small, 'a control on the desk is under 44 px').toEqual([])
      expect(m.scrollW).toBeLessThanOrEqual(m.clientW)
    })

    test("a press opens the good's tray; no good moves", async ({ page, request, baseURL }) => {
      await openDesk(page, request, baseURL)
      await pressHolds(page)
    })

    // A GOOD'S HEIGHT IS THE DATA'S (a best sale's city runs a second line), so the test above passes or fails by which sale the world
    // happens to show. This one plants its own tall goods: 30 px more on each, and a press still moves nothing it may not move.
    test('a tall good: a press still moves no good', async ({ page, request, baseURL }) => {
      await openDesk(page, request, baseURL)
      await page.addStyleTag({ content: '[data-testid="trade-good"] { padding-top: 30px !important }' })
      await pressHolds(page)
    })
  })
}
