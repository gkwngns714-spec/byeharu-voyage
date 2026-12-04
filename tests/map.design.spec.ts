import { test, expect, type Page } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { DESIGN_GLASSES } from './design.fixture'
import { pressCity } from './deskMap.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE MAP ON THE PAGE PATTERN — rebuilt 2026-12-03 (docs/design/renewal-2026-12-03/b-port.md, Map)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The Map is one paper chart and the ORDER beside it: "a fixed-height strip under the chart on a phone and a column beside it on a
// desktop, part of the page, not a sheet. Pressing a harbour only changes what it names." (The review: choosing a harbour on a phone
// covered the whole map.)
//
// THE LAWS (from 1,024 px unless said):
//   (a) THE CHART IS NEVER REDUCED: its box is the same before and after a harbour is pressed.
//   (b) THE ORDER IS THE SIDE COLUMN: 24 rem, its right edge on the window's edge.
//   (c) NOTHING STANDS UNDER IT: the zoom column's right edge is left of the order's left edge.
//   (d) BELOW 1,024 the order is the glass's width, and stands UNDER the chart, never over it.
//   (e) NOTHING SCROLLS BUT THE ORDER'S OWN BODY: the document stays flat.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** The order column beside the chart from `lg` (2026-12-03, the renewal: MapScreen's ORDER_AREA, 24 rem). */
const SIDE = 384

async function pressLisbon(page: Page) {
  await page.waitForSelector('[data-testid="map-ports"] > g', { timeout: 300_000 })
  await page.waitForTimeout(1200)
  await pressCity(page, page.getByTestId('map-chart'), 'LIS')
}

for (const glass of DESIGN_GLASSES) {
  test(`the map's order is the page's side column (under the chart on a narrow glass) and the chart is not reduced, at ${glass.width}×${glass.height}`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
    await page.setViewportSize(glass)
    await page.goto('map')
    await ready(page)
    const chart = page.getByTestId('map-chart')
    await expect(chart).toBeVisible({ timeout: 300_000 })
    const shut = await chart.boundingBox()
    await pressLisbon(page)
    // THE ORDER IS PART OF THE PAGE (2026-12-03): it stands beside the chart from `lg` and under it below, before and after the press,
    // and the press only changes what it names.
    await expect(page.getByTestId('map-detail-tray')).toBeVisible({ timeout: 60_000 })
    const tray = page.getByTestId('map-order')
    const t = (await tray.boundingBox())!
    const open = await chart.boundingBox()
    const failures: string[] = []
    if (JSON.stringify(open) !== JSON.stringify(shut)) failures.push(`(a) the chart box changed: ${JSON.stringify(shut)} → ${JSON.stringify(open)}`)
    if (glass.width >= 1024) {
      if (Math.abs(t.width - SIDE) > 1) failures.push(`(b) the order is ${Math.round(t.width)} px wide — the side column is ${SIDE}`)
      const right = glass.width - (t.x + t.width)
      // The owner, 2026-11-05: "i want it to slide from the right slide from the edge of the page".
      if (Math.abs(right) > 1) failures.push(`(b) the tray's right edge is ${Math.round(right)} px from the window's edge — it stands on the edge`)
      const controls = await page.getByTestId('map-view-controls').boundingBox()
      if (controls && controls.x + controls.width > t.x + 1) failures.push(`(c) the zoom column (right edge ${Math.round(controls.x + controls.width)}) stands under the tray (left edge ${Math.round(t.x)})`)
    } else {
      if (Math.abs(t.width - glass.width) > 1) failures.push(`(d) below 1,024 the order is ${Math.round(t.width)} px, the glass is ${glass.width}`)
      if (open && t.y < open.y + open.height - 1) failures.push(`(d) below 1,024 the order stands over the chart (top ${Math.round(t.y)})`)
    }
    const doc = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))
    if (doc.sh > doc.ch + 1 || doc.sw > doc.cw + 1) failures.push(`(e) the document scrolls ${JSON.stringify(doc)}`)
    if (failures.length) console.log(`LAWS map @${glass.width}×${glass.height}\n  ${failures.join('\n  ')}`)
    expect(failures, 'The Map is not on the page pattern').toEqual([])
  })
}
