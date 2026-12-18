import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { answered, closeSend, sailPress, sendFrom, sendTray } from './sendTray.fixture'
import { SECOND_FLEET, SECOND_FLEET_SQL } from './twoFleets.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ══════════════════════════════════════════════════════════════════════════
// A REFUSED SAIL LEAVES HER ORDERS (migration 0582, cmd.replace_lines; UX B3's open defect, fixed before the launch of 22 Dec)
// ══════════════════════════════════════════════════════════════════════════
// The Map's Sail cleared her waiting orders in one call and queued the new route in a second: a route the server refused in the second
// left her with neither. It is one act now. The world: the two-fleet world (Segunda lies at Lisbon with ONE order standing in her queue),
// with the queue's room shut (`order_queue_max` 0), so the tray's dry reads call the route open and the server's plan door refuses it at
// Sail (E_QUEUE_FULL). On a phone (390x844) and a desk (1440x900):
//   K1  the tray says "Replaces 1 order" for her; Sail is refused in the server's words and the tray stays; asked again, her one order
//       still stands: the tray says "Replaces 1 order" as before.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

const QUEUE_SHUT = `${SECOND_FLEET_SQL}; update public.world_config set value = to_jsonb(0) where key = 'order_queue_max';`

/** The Send tray over the Map with Cadiz as its stop and Segunda picked, the server's answer in. */
async function sendSegundaToCadiz(page: Page) {
  const chart = page.locator('[aria-label^="Chart of the world"]')
  await expect(chart).toBeVisible({ timeout: 120_000 })
  let name: { cx: number; cy: number } | null = null
  await expect(async () => {
    name = await chart.evaluate((svg) => {
      const text = svg.querySelector('text[data-label-id="port:CAD"]')
      if (!text) return null
      const r = text.getBoundingClientRect()
      return { cx: r.x + r.width / 2, cy: r.y + r.height / 2 }
    })
    expect(name).not.toBeNull()
  }).toPass({ timeout: 60_000 })
  expect(await sendFrom(page, { x: name!.cx, y: name!.cy })).toBe(true)
  const tray = sendTray(page)
  await tray.getByTestId('map-send-fleets').getByRole('button', { name: SECOND_FLEET }).click()
  await expect(tray.getByTestId('week-stop').last()).toHaveAttribute('data-port', 'CAD')
  expect(await answered(page), 'the tray does not call the route to Cadiz open').toBe(true)
}

for (const size of SIZES) {
  test.describe(`A refused Sail at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('K1: Sail refused by the server leaves the order she had', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await patchedWorldImage('two-fleets-queue-shut', async (pg) => void (await pg.exec(QUEUE_SHUT))))
      await page.goto('map')
      await ready(page)

      // THE SCENE: one order stands in her queue, and the tray says a send takes its place
      await sendSegundaToCadiz(page)
      const status = sendTray(page).getByTestId('send-status')
      await expect(status).toHaveText('Replaces 1 order')

      // SAIL: the server refuses the new route, in its own words; the tray stays
      await sailPress(page).click()
      await expect(sendTray(page).locator('[data-testid="send-status"][data-why]')).toContainText('pass the limit', { timeout: 120_000 })
      await expect(sendTray(page)).toBeVisible()

      // HER ORDER STANDS: the tray closed and asked again (a fresh draft, the world as the press's read-back left it) says the same
      await closeSend(page)
      await sendSegundaToCadiz(page)
      await expect(sendTray(page).getByTestId('send-status')).toHaveText('Replaces 1 order')
    })
  })
}
