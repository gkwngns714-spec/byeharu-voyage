import { expect, test } from '@playwright/test'
import { arrivedAtEdge, reachable, ready } from './appReady.fixture'
import { openHqPlace, tradeOnDesk } from './desk.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// OWNER, 2026-12-06 (row 396): "i want to press storage and make it slide open to right, right now the words are outside the boxes".
//   1. On a phone the five harbour plates (City hall, Market, Production, Port, Inn) are sized to their words; at 320-430 px they are wider
//      than their doors, so every other plate stands one plate higher (PortScene.tsx). No two plates overlap, no word runs out of its
//      plate, and no plate leaves the picture.
//   2. The Storage tray (put in / take from storage) slides in from the window's right edge on a phone too (Tray mode="side").

const GOOD = 'silk-cloth'

for (const size of [
  { width: 320, height: 700 },
  { width: 360, height: 760 },
  { width: 390, height: 844 },
]) {
  test(`HQ plates at ${size.width}: words inside their plates, no plate over another or out of the picture; Storage slides in from the right`, async ({
    page,
    request,
    baseURL,
  }) => {
    hiddenAtLaunch('townHall')  // HQ's town hall plate is hidden at launch (UX plan s.7/B1); the plates test returns with the slice that rebuilds the five
    test.setTimeout(420_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(size)
    await page.goto('city')
    await ready(page)
    const plates = page.locator('[data-testid="city-buildings"] [data-testid^="city-building-"]')
    await expect(plates).toHaveCount(5, { timeout: 120_000 })
    await page.waitForTimeout(1000)
    const boxes = await plates.evaluateAll((els) => els.map((e) => ({ id: e.getAttribute('data-testid'), ...JSON.parse(JSON.stringify(e.getBoundingClientRect())) })))
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]
        const b = boxes[j]
        const meet = a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
        expect(meet, `${a.id} stands over ${b.id}`).toBe(false)
      }
    const scene = (await page.getByTestId('city-buildings').boundingBox())!
    for (const b of boxes) {
      expect(b.left, `${b.id} leaves the picture at the left`).toBeGreaterThanOrEqual(scene.x - 0.5)
      expect(b.right, `${b.id} leaves the picture at the right`).toBeLessThanOrEqual(scene.x + scene.width + 0.5)
    }
    const spills = await plates.evaluateAll((els) =>
      els.flatMap((p) => {
        const box = p.getBoundingClientRect()
        return [...p.querySelectorAll('*')]
          .filter((e) => e.children.length === 0 && (e.textContent ?? '').trim())
          .filter((e) => {
            const r = e.getBoundingClientRect()
            return r.left < box.left - 0.5 || r.right > box.right + 0.5
          })
          .map((e) => (e.textContent ?? '').trim())
      }),
    )
    expect(spills, 'a word runs out of its plate').toEqual([])

    // STORAGE SLIDES IN FROM THE RIGHT: a lot bought, Production opened, the good pressed on Cargo
    await openHqPlace(page, 'market')
    const card = page.locator(`[data-testid="trade-good"][data-good="${GOOD}"]`)
    await expect(card).toBeVisible({ timeout: 60_000 })
    await card.getByRole('button').filter({ hasText: /^buy/i }).first().click()
    await tradeOnDesk(page, 5)
    await page.goBack()
    await expect(page.getByTestId('good-detail')).toHaveCount(0, { timeout: 30_000 })
    await openHqPlace(page, 'production')
    await expect(page.getByTestId('port-production')).toBeVisible({ timeout: 60_000 })
    await page.getByTestId('port-production').getByText('Cargo', { exact: true }).first().click()
    const put = page.getByTestId(`storage-put-${GOOD}`)
    await expect(put).toBeVisible({ timeout: 60_000 })
    await put.click()
    const tray = page.getByTestId('good-panel')
    await expect(tray).toBeVisible()
    await expect(tray).toHaveAttribute('data-tray-mode', 'side')
    // THE PANEL SLIDES IN (since #962 Storage opens the shared right-edge GoodPanel, src/live/GoodPanel.tsx). A 600 ms sleep read it
    // mid-slide ("Expected 390, Received 399") or before its box was laid out (null.x) on loaded shards. Not a sleep: wait until it stands
    // still at the window's edge (arrivedAtEdge) and has a box; the edge assertion below stays the verdict.
    await arrivedAtEdge(tray, size.width)
    await expect.poll(async () => (await tray.boundingBox()) !== null, { message: 'the Storage panel has no box', timeout: 10_000 }).toBe(true)
    const t = (await tray.boundingBox())!
    expect(Math.round(t.x + t.width), 'the Storage tray does not stand at the window\'s right edge').toBe(size.width)
  })
}
