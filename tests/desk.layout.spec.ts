import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE TRADE DESK, MEASURED (docs/COMMAND_DESK.md §5.5–5.7, slice D3; redrawn 2026-12-03 for the port renewal, b-port.md) — at the
// phone (390×844) and the desktop (1440×900), on a local build:
//   · a good (a row on a phone, a crate on the desk) stands taller than the old 52-px row, and every control on the glass clears 44 px;
//   · the page never scrolls sideways;
//   · A PRESS SELECTS (the owner's law): on a phone a good pressed unfolds IN PLACE into its bill — no good at or above the one pressed
//     moves — and pressed again it folds, every good back where it was; on the desk the bill in the third column names the good
//     pressed and no crate moves (the bill is always there: a crate pressed again keeps it);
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

/** A phone opens on the best good unfolded: fold it, so the press below starts from the goods alone. */
async function foldAll(page: Page) {
  const open = page.locator('[data-testid="desk-trade"] [data-testid="trade-good"][data-on]')
  if ((await open.count()) > 0 && (await open.first().getAttribute('aria-expanded')) !== null) {
    await open.first().click()
    await expect(page.getByTestId('good-detail')).toHaveCount(0)
  }
}

/** A press on the third good: on a phone it unfolds under it (the goods at and above it keep their place), pressed again it folds (every
 *  good back); on the desk the bill names it and no crate moves. */
async function pressHolds(page: Page, phone: boolean) {
  await page.evaluate(() => {
    ;(document.querySelector('[data-testid="desk-trade"]') as HTMLElement).scrollTop = 0
  })
  if (phone) await foldAll(page)
  // ON A PHONE THE GOODS ARE BROUGHT TO THE HEAD OF THE GLASS FIRST (owner row 406, Leg 1: the basket's head stands over them, so the
  // third good stood at the glass's foot, and a good opened out of sight is brought onto the glass by law, foldPlace.ts `revealOpened`).
  // The law here is the press's own: opened where she can see it, nothing at or above it moves.
  if (phone) {
    await page.getByTestId('trade-goods').evaluate((e) => e.scrollIntoView({ block: 'start' }))
  }
  await page.waitForTimeout(800)
  const sel = '[data-testid="desk-trade"] [data-testid="trade-good"]'
  const before = await tops(page, sel)
  const target = page.locator(sel).nth(2)
  const code = (await target.getAttribute('data-good'))!
  await target.click()
  await expect(page.getByTestId('good-detail')).toHaveAttribute('data-good', code, { timeout: 60_000 })
  await page.waitForTimeout(300)
  const after = await tops(page, sel)
  if (phone) expect(after.slice(0, 3), 'opening a good moved a good at or above it').toEqual(before.slice(0, 3))
  else expect(after, 'pressing a crate moved the crates').toEqual(before)
  // the bill stands whole: its one press (a trip), or, for a good bought only through the basket, its details (owner row 408)
  await expect(page.getByTestId('trade-act').or(page.getByTestId('bill-more-fold')).first()).toBeVisible({ timeout: 30_000 })
  // pressed again: a phone's good folds and every good is back; the desk's bill stays
  await target.click()
  if (phone) await expect(page.getByTestId('good-detail')).toHaveCount(0)
  else await expect(page.getByTestId('good-detail')).toHaveAttribute('data-good', code)
  await page.waitForTimeout(300)
  expect(await tops(page, sel), 'pressing it again moved the goods').toEqual(before)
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

    test('a press opens the good in its own place; the goods above it do not move', async ({ page, request, baseURL }) => {
      await openDesk(page, request, baseURL)
      await pressHolds(page, size.width < 1024)
    })

    // A GOOD'S HEIGHT IS THE DATA'S (a best sale's city runs a second line), so the test above passes or fails by which sale the world
    // happens to show. This one plants its own tall goods: 30 px more on each, and a press still moves nothing it may not move.
    test('a tall good: a press still moves no good at or above it', async ({ page, request, baseURL }) => {
      await openDesk(page, request, baseURL)
      await page.addStyleTag({ content: '[data-testid="trade-good"] { padding-top: 30px !important }' })
      await pressHolds(page, size.width < 1024)
    })
  })
}
