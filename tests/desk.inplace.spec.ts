import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE DESK'S FACES CHANGE IN PLACE (2026-10-19, src/features/command/DeskFrame.tsx). The owner:
//   *"at top right, when pressing plans, city, invest, i want the screen of the original command tab
//    to stay same, meaning no pop ups or no new screen, but reloading on the same page. get it?"*
// Pinned at the owner's desktop (1440×900) and the phone (390×844), on a local build:
//   · a good pressed on Trade opens its bill IN THE PAGE (2026-12-03, the port renewal): the third column on a wide glass, unfolded
//     under its row on a phone; never a dialog or a sheet; the picture, the chips and the columns do not move.
// 2026-12-05 (renewal slice 3): the Office and its faces (City · Invest · Report) are gone — Invest and Report are HQ's sheets
// (tests/hq.inplace.spec.ts holds them in place); what is left here is the Trade desk's bill.
// Prices are the local world's; nothing here asserts a figure — only geometry and presence.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const

async function openDesk(page: Page, request: Parameters<typeof reachable>[0], baseURL: string | undefined) {
  test.setTimeout(480_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
  await expect(page.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 120_000 })
}

const rect = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const e = document.querySelector(s)
    if (!e) return null
    const r = e.getBoundingClientRect()
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }
  }, sel)

for (const size of SIZES) {
  const wide = size.width >= 1024
  test.describe(`the Trade desk at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('a good pressed opens its bill in the page: the third column wide, unfolded under its row on a phone', async ({ page, request, baseURL }) => {
      await openDesk(page, request, baseURL)
      const face = page.getByTestId('desk-trade')
      const trade = async () =>
        wide
          ? {
              scene: await rect(page, '[data-testid="trade-scene"]'),
              list: await rect(page, '[data-testid="desk-pane-list"]'),
              main: await rect(page, '[data-testid="trade-board"]'),
              side: await rect(page, '[data-testid="desk-pane-ticket"]'),
            }
          : { scene: await rect(page, '[data-testid="trade-scene"]'), chips: await rect(page, '[data-testid="city-chips"]') }
      // a phone opens on the best good unfolded: fold it first, so the press is measured alone
      const open = face.locator('[data-testid="trade-good"][data-on]')
      if (!wide && (await open.count()) > 0) {
        await open.first().click()
        await expect(page.getByTestId('good-detail')).toHaveCount(0)
      }
      const good = face.locator('[data-testid="trade-good"][data-buy]:not([data-on])').first()
      await good.scrollIntoViewIfNeeded()
      await page.waitForTimeout(300)
      const before = await trade()
      const code = (await good.getAttribute('data-good'))!
      await good.click()
      const bill = page.getByTestId('good-detail')
      await expect(bill).toHaveAttribute('data-good', code, { timeout: 30_000 })
      await expect(page.getByRole('dialog'), 'the bill is a pop-up').toHaveCount(0)
      await expect(bill).not.toHaveAttribute('data-tray-mode', /.*/)
      if (wide) await expect(page.getByTestId('desk-pane-ticket').getByTestId('good-detail')).toBeVisible()
      else await expect(face.getByTestId('trade-unfold').getByTestId('good-detail')).toBeVisible()
      // where each stands (a column's own length is what its bill names; its place is the law)
      const at = (b: Awaited<ReturnType<typeof trade>>) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v && { x: v.x, y: v.y, w: v.w }]))
      expect(at(await trade()), 'the press moved the place or the columns').toEqual(at(before))
      await expect(page.getByTestId('command-queue')).toBeAttached()
    })
  })
}
