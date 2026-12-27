import { expect, type Locator, type Page } from '@playwright/test'

// THE ONE SEND, DRIVEN (UX plan 2026-12-15, slice B3): the tray over the Map, for every spec that sends a fleet. One spelling of "tap a
// city, Send, wait for the answer", so a change of the tray is a change here.

export const sendTray = (page: Page): Locator => page.getByTestId('send-sheet')
export const sailPress = (page: Page): Locator => sendTray(page).getByTestId('map-send-ratio-send')

/** The server has answered the route in the tray: Sail is ready (true), or the status line says why not (false). */
export async function answered(page: Page): Promise<boolean> {
  // `data-ready`: every figure of the plan stands. (Sail itself is lit before that: a press made meanwhile is held, 2026-12-28.)
  const sail = sendTray(page).locator('[data-testid="map-send-ratio-send"][data-ready]')
  const why = sendTray(page).locator('[data-testid="send-status"][data-why]')
  await expect(sail.or(why).first()).toBeVisible({ timeout: 180_000 })
  // a leg too long is broken at harbours between by itself: the first "Too far" may be a moment old
  await page.waitForTimeout(500)
  await expect(sail.or(why).first()).toBeVisible({ timeout: 180_000 })
  return (await why.count()) === 0
}

/** Tap a place on the chart and press Send on its strip: the tray stands with that place as the first stop. False: no strip came. */
export async function sendFrom(page: Page, at: { x: number; y: number }): Promise<boolean> {
  await page.mouse.click(at.x, at.y)
  const press = page.getByTestId('map-send-fleet')
  if (!(await press.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false))) return false
  await press.click()
  await expect(sendTray(page)).toBeVisible()
  await expect(page.getByTestId('map-detail-tray'), 'the strip stayed under the tray').toHaveCount(0)
  return true
}

/** The first of these cities, on the glass, that she may sail to from the Map: its strip, Send, and Sail ready. */
export async function openSendTo(page: Page, codes: readonly string[]): Promise<string | null> {
  for (const code of codes) {
    const at = await page.evaluate((c) => {
      const r = document.querySelector(`[data-testid="map-ports"] [data-port-code="${c}"]`)?.getBoundingClientRect()
      if (!r || r.width === 0) return null
      const p = { x: r.x + r.width / 2, y: r.y + r.height / 2 }
      return document.elementFromPoint(p.x, p.y)?.closest('[data-testid="map-view"]') ? p : null
    }, code)
    if (!at || !(await sendFrom(page, at))) continue
    if (await answered(page)) return code
    await closeSend(page)
  }
  return null
}

/** Back closes the tray and sends nothing. */
export async function closeSend(page: Page) {
  await page.goBack()
  await expect(sendTray(page)).toHaveCount(0)
}

/** Sail: the tray goes once she is sent. */
export async function sail(page: Page) {
  await expect(sailPress(page)).toBeEnabled({ timeout: 180_000 })
  await sailPress(page).click()
  await expect(sendTray(page), 'Sail was refused, or never answered').toHaveCount(0, { timeout: 120_000 })
}

/** THE MAP HAS COME TO REST: the tray's one move of it, as it opens, is a glide, and it is over. Counted in DRAWN FRAMES, never in time:
 *  measured 2026-12-18 on a local world, the glide drew no frame for 1.4 s (the world's database answers the tray's reads on the page's own
 *  thread) and ended 2.0 to 2.8 s after the tray showed, so a fixed two-second wait read the view one or two steps before its end and
 *  the next reading "drifted". Half a second of frames with the same view is a glide that has ended. */
export const mapAtRest = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) => {
        let last = ''
        let same = 0
        const step = () => {
          const view = document.querySelector('[data-testid="map-view"]')?.getAttribute('viewBox') ?? ''
          same = view !== '' && view === last ? same + 1 : 0
          last = view
          if (same >= 30) done()
          else requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
  )

/** What no press may move: every scroll on the page, the tray's box, Sail and the chart's view. */
export const still = (page: Page) =>
  page.evaluate(() => {
    const box = (id: string) => {
      const r = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect()
      return [r.x, r.y, r.width, r.height].map(Math.round)
    }
    return {
      scroll: [window.scrollX, window.scrollY, ...[...document.querySelectorAll('*')].filter((e) => (e.scrollTop !== 0 || e.scrollLeft !== 0) && !e.closest('[data-testid="send-sheet"]')).map((e) => `${e.tagName}:${e.scrollTop}:${e.scrollLeft}`)],
      tray: box('send-sheet'),
      sail: box('map-send-ratio-send'),
      view: document.querySelector('[data-testid="map-view"]')!.getAttribute('viewBox'),
    }
  })

/** The cities (no cape, no strait) whose names stand on bare chart. */
export const citiesOnGlass = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="map-view"] text[data-label-id^="port:"]')]
      .filter((e) => !/Cape|Strait|Channel|Bank|Point/.test(e.textContent ?? ''))
      .map((e) => {
        const r = e.getBoundingClientRect()
        return { code: e.getAttribute('data-label-id')!.slice(5), x: r.x + r.width / 2, y: r.y + r.height / 2 }
      })
      .filter((c) => !!document.elementFromPoint(c.x, c.y)?.closest('[data-testid="map-view"]')),
  )
