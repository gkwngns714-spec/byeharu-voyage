import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE DESK'S FACES CHANGE IN PLACE (2026-10-19, src/features/command/DeskFrame.tsx). The owner:
//   *"at top right, when pressing plans, city, invest, i want the screen of the original command tab
//    to stay same, meaning no pop ups or no new screen, but reloading on the same page. get it?"*
// Pinned at the owner's desktop (1440×900) and the phone (390×844), on a local build:
//   · pressing each face keeps the desk's header MOUNTED (the same element, a marker set on it before
//     the first press survives every press) and its faces strip where it was;
//   · the pressed face is the selected one;
//   · NO DIALOG stands after a press: no tray over the screen, at either size;
//   · WIDE: every face stands in the terminal's frame — the same three panes, the same boxes as Buy;
//     what a face opens (City's basket) stands INSIDE the right pane, not over the glass;
//   · a good pressed on Trade opens its bill IN THE PAGE (2026-12-03, the port renewal): the third column on a wide glass, unfolded
//     under its row on a phone; never a dialog or a sheet; the picture, the chips and the columns do not move.
// 2026-11-16: the faces that change are the OFFICE tab's (City · Invest · Report, moved off the Trade desk, which keeps Trade
// alone); the frame and the laws are the same shell's (src/features/command/DeskShell.tsx).
// Prices are the local world's; nothing here asserts a figure — only geometry and presence.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const FACES = [
  { name: 'City', id: 'desk-city' },
  { name: 'Invest', id: 'desk-invest' },
  { name: 'Report', id: 'desk-report' },
] as const

const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const

async function openDesk(page: Page, request: Parameters<typeof reachable>[0], baseURL: string | undefined, route: 'command' | 'office' = 'command') {
  test.setTimeout(480_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto(route)
  await ready(page)
  if (route === 'command') await expect(page.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 120_000 })
  else await expect(page.getByTestId('office')).toBeVisible({ timeout: 120_000 })
}

const rect = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const e = document.querySelector(s)
    if (!e) return null
    const r = e.getBoundingClientRect()
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }
  }, sel)

/** The boxes that make the frame: on a wide glass the header and the three panes; on a phone the header and the Office's faces strip. */
const frame = async (page: Page, wide: boolean) =>
  wide
    ? {
        header: await rect(page, '[data-testid="desk-header"]'),
        list: await rect(page, '[data-testid="desk-pane-list"]'),
        main: await rect(page, '[data-testid="desk-pane-chart"]'),
        side: await rect(page, '[data-testid="desk-pane-ticket"]'),
      }
    : { header: await rect(page, '[data-testid="desk-header"]'), faces: await rect(page, '[role="tablist"][aria-label="Office faces"]') }

for (const size of SIZES) {
  const wide = size.width >= 1024
  test.describe(`the Office's faces at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('each face changes in place: the frame stays mounted, no dialog opens', async ({ page, request, baseURL }) => {
      await openDesk(page, request, baseURL, 'office')
      const tabs = page.getByRole('tablist', { name: 'Office faces' })
      // A marker on the element that holds the faces: a new screen would be a new element without it.
      const holder = wide ? '[data-testid="desk-header"]' : '[data-testid="office"]'
      await page.evaluate((s) => document.querySelector(s)!.setAttribute('data-inplace-marker', '1'), holder)
      const before = await frame(page, wide)
      expect(Object.values(before).every((b) => b !== null), 'the desk frame is not drawn').toBe(true)

      for (const f of FACES) {
        await tabs.getByRole('tab', { name: f.name, exact: true }).click()
        await expect(page.getByTestId(f.id).first(), `${f.name} drew nothing`).toBeVisible({ timeout: 60_000 })
        await page.waitForTimeout(500)
        await expect(tabs.getByRole('tab', { name: f.name, exact: true }), `${f.name} is not shown selected`).toHaveAttribute(
          'aria-selected',
          'true',
        )
        await expect(page.locator(`${holder}[data-inplace-marker="1"]`), `${f.name} replaced the desk`).toHaveCount(1)
        await expect(page.getByRole('dialog'), `${f.name} opened a pop-up`).toHaveCount(0)
        expect(await frame(page, wide), `${f.name} moved the desk's frame`).toEqual(before)
        if (wide) {
          await expect(page.locator('[data-desk-frame]'), `${f.name} is not in the desk's frame`).toHaveCount(1)
          // whatever a face opened by itself (City's basket) stands inside the right pane
          const loose = await page.evaluate(
            () =>
              [...document.querySelectorAll('[data-tray-mode]')].filter((t) => !t.closest('[data-testid="desk-pane-ticket"]'))
                .length,
          )
          expect(loose, `${f.name} stood a tray outside the right pane`).toBe(0)
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
          `${f.name} scrolls sideways`,
        ).toBe(true)
      }
    })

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
