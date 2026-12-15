import { test, expect, type Page } from '@playwright/test'
import { ready, reachable, WORLD_BOOT_MS } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { shown } from '../src/app/launchList'
import { hiddenAtLaunch } from './launchList.fixture'

// HER FLEET'S STANDING ANSWERS AT SEA, LIT (0554, owner row 402: "Answer sea choices before leaving. One standing answer per fleet per kind,
// shown on the Go sheet with its cost"). The shipped world is dark (sea_orders_enabled false: src/live/SeaOrders.tsx draws nothing, and
// tests/raid.order.lit.spec.ts still reads Fight for a fleet that never chose). Here the world is patched lit, and the map's Send tray is
// driven on a phone (390 px) and a desktop (1280 px): the three kinds stand with the safe answer lit and its coin, a press is kept by the
// real door (cmd.sea_order) and lights without moving the picker, nothing is cut or pushed off the glass, and the order against raiders
// nobody chose is Pay for the founding hull, which has no guns (world.raid_read through public.raid_order_of).

const GLASSES = [{ width: 390, height: 844 }, { width: 1280, height: 800 }] as const
/** Harbours a founding barca reaches from Lisbon in one leg, the nearest first. */
const NEAR = ['CAD', 'OPO', 'SEV', 'FNC']

function litWorld(): Promise<Buffer> {
  return patchedWorldImage('sea-orders-lit', async (pg) => {
    await pg.exec(`update public.world_config set value = 'true'::jsonb where key in ('sea_orders_enabled', 'sea_choices_enabled', 'raid_orders_enabled');`)
  })
}

async function openSend(page: Page) {
  await page.waitForSelector('[data-testid="map-ports"] > g', { timeout: WORLD_BOOT_MS })
  for (const code of NEAR) {
    const at = await page.evaluate((c) => {
      const g = document.querySelector(`[data-port-code="${c}"]`)
      if (!g) return null
      const r = g.getBoundingClientRect()
      const onGlass = r.width > 0 && r.x > 0 && r.y > 60 && r.x < window.innerWidth && r.y < window.innerHeight - 120
      return onGlass ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null
    }, code)
    if (!at) continue
    await page.mouse.click(at.x, at.y)
    if (!(await page.getByTestId('map-detail-tray').isVisible().catch(() => false))) continue
    if ((await page.getByTestId('map-send-fleet').count()) === 0) {
      await page.getByTestId('map-detail-tray').getByTestId('tray-close').click()
      continue
    }
    await page.getByTestId('map-send-fleet').click()
    await expect(page.getByTestId('map-send-row').first()).toBeVisible()
    await expect(page.locator('[data-testid="map-send-passage"], [data-testid="map-send-refusal"]').first()).toBeVisible({ timeout: 180_000 })
    if ((await page.getByTestId('map-send-passage').count()) > 0) return true
    // the Send sheet stands over the panel (owner row 406, Leg 4): Back closes it first
    await page.goBack()
    await expect(page.getByTestId('send-sheet')).toHaveCount(0)
    await page.getByTestId('map-detail-tray').getByTestId('tray-close').click()
  }
  return false
}

for (const glass of GLASSES) {
  test.describe(`standing answers at sea, lit, ${glass.width}px`, () => {
    test.use({ viewport: glass, locale: 'en-US' })

    test('the Send tray: three kinds with the safe answer and its coin; a press is kept and moves nothing; no guns is Pay', async ({ page, request, baseURL }) => {
      hiddenAtLaunch('seaOrders')  // standing sea answers are hidden at launch (UX plan s.6: sea orders)
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await litWorld())
      await page.goto('map')
      await ready(page)
      expect(await openSend(page), `none of ${NEAR.join(' ')} gave the founding fleet a passage on the opening chart`).toBe(true)
      const picker = page.getByTestId('sea-orders')
      await expect(page.getByTestId('map-send-row-head').first()).toBeVisible()
      if ((await picker.count()) === 0) await page.getByTestId('map-send-passage').first().click()
      await expect(picker).toBeVisible({ timeout: 30_000 })
      await picker.scrollIntoViewIfNeeded()

      // the three kinds, each with the server's safe answer lit and its own coin
      const kinds = picker.getByTestId('sea-order')
      await expect(kinds).toHaveCount(3)
      expect(await kinds.evaluateAll((els) => els.map((e) => `${e.getAttribute('data-kind')}:${e.getAttribute('data-order')}`))).toEqual(['storm:shelter', 'wreck:pass', 'sail:away'])
      await expect(page.getByTestId('sea-order-storm-shelter')).toHaveText('Shelter')
      await expect(page.getByTestId('sea-order-storm-shelter')).toHaveAttribute('aria-pressed', 'true')
      // a sure loss in coin (a quarter of the stake; an empty hold plays for the floor, 200): −50
      await expect(kinds.nth(0).getByTestId('sea-order-coin')).toHaveText(/^[−-]\d/)
      await expect(kinds.nth(1).getByTestId('sea-order-coin')).toHaveText(/^0(\D|$)/)

      // nothing cut, nothing off the glass, every word at 13 px or more
      const laws = await picker.evaluate((el) => {
        const nodes = [...el.querySelectorAll('span, button, p')]
        return {
          cut: nodes.filter((n) => n.scrollWidth > n.clientWidth + 1 || (n.textContent ?? '').includes('…')).length,
          small: nodes.filter((n) => (n.textContent ?? '').trim() !== '' && parseFloat(getComputedStyle(n).fontSize) < 13).length,
          right: el.getBoundingClientRect().right,
          left: el.getBoundingClientRect().left,
        }
      })
      expect(laws.cut, 'a word of the picker is cut').toBe(0)
      expect(laws.small, 'a word of the picker is under 13 px').toBe(0)
      expect(laws.left).toBeGreaterThanOrEqual(0)
      expect(laws.right).toBeLessThanOrEqual(glass.width + 0.5)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the page scrolls sideways').toBe(true)

      // a press is kept by the real door, lights its chip, and moves nothing: the picker keeps its box
      const before = await picker.boundingBox()
      await page.getByTestId('sea-order-storm-push').click()
      await expect(kinds.nth(0)).toHaveAttribute('data-order', 'push')
      await expect(page.getByTestId('sea-order-storm-push')).toHaveAttribute('aria-pressed', 'true')
      await expect(kinds.nth(0).getByTestId('sea-order-coin')).toHaveText(/^\d+% 0\D* · [−-]\d/)
      await expect(page.getByTestId('sea-orders-refusal')).toHaveCount(0)
      const after = await picker.boundingBox()
      expect(after?.height, 'the picker changed height under a press').toBe(before?.height)
      expect(after?.y, 'the picker moved under a press').toBe(before?.y)
      // kept on the server: the door's own read says so
      await page.getByTestId('sea-order-wreck-salvage').click()
      await expect(kinds.nth(1)).toHaveAttribute('data-order', 'salvage')

      // the order against raiders nobody chose: Pay, for a hull with no guns
      // (combat: while the launch list shows it, src/app/launchList.ts, owner row 410)
      if (shown('combat')) await expect(page.getByTestId('raid-order')).toHaveAttribute('data-order', 'PAY')
      else await expect(page.getByTestId('raid-order')).toHaveCount(0)
      if (process.env.SEA_ORDERS_SHOTS) await page.screenshot({ path: `${process.env.SEA_ORDERS_SHOTS}/sea-orders-${glass.width}.png` })
    })
  })
}
