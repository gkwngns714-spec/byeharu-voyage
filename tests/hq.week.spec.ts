import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { SECOND_FLEET_SQL } from './twoFleets.fixture'
import { sendTray } from './sendTray.fixture'

// ═══════════════════════════════════════════════════════════════════════════
// HQ IS THE WEEK; ONE SCORE, ONE CLOCK (UX plan 2026-12-15, slices B6 and B7: docs/design/ux-review-2026-12-15/PLAN.md sections 5, 7)
// ═══════════════════════════════════════════════════════════════════════════
//
// A company of two fleets, both lying at Lisbon, at 390 x 844 and 1440 x 900 (src/features/city/CityScreen.tsx, route/MyRoute.tsx,
// src/app/TopBar.tsx, src/live/useWeek.ts):
//   W1  HQ holds four things and no more: the picture with no plates, the "This week" paper, one row a fleet, the "Last week" row.
//   W2  A row says her name, where she is, Earned beside Planned, and Send; every press is 44 px or more.
//   W3  A ship stands on the quay only for a fleet that lies here.
//   W4  On a phone HQ is at most two screens tall; nothing scrolls sideways.
//   W5  No press on HQ opens content in the page: "Last week" opens a tray over it and the page under it does not move.
//   W6  ONE CLOCK: the top bar prints the week left in the one duration text ("5d 13h left"), no game date and no hour, on every
//       tab; HQ's paper prints the same words.
//   W7  HQ stands inside the shared shell: one <main>, the shell's world mark, and what floats (While away) stands under the top bar.
//   W8  Send on a row opens the one Send on the Map.
//   W9  "Last week" sits like a fleet row: its words start at the same inset from its left edge, and its focus ring stands clear of them.

test.use({ locale: 'en-US' })

const GONE = ['city-building-market', 'city-building-production', 'city-building-port', 'city-building-inn', 'city-building-hall', 'hq-desk', 'hq-bridge', 'corp-workers', 'hq-company', 'corp-warehouse', 'corp-ledger', 'hq-away', 'city-office', 'hq-city-switch', 'starter-fleet']
const LEFT = /^\d+[smhd]( \d+[mh])? left$/

const box = async (page: Page, id: string) => {
  const b = await page.getByTestId(id).first().boundingBox()
  return b ? [b.x, b.y, b.width, b.height].map(Math.round).join() : null
}

for (const glass of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`HQ is the week @${glass.width}: four things, one row a fleet, one clock, nothing opens in the page`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(glass)
    await serveWorldImage(page, await patchedWorldImage('two-fleets', async (pg) => void (await pg.exec(SECOND_FLEET_SQL))))
    await page.goto('city')
    await ready(page)
    const rows = page.getByTestId('hq-route-row')
    await expect(rows).toHaveCount(2, { timeout: WORLD_BOOT_MS })
    await expect(page.getByTestId('hq-week')).toHaveAttribute('data-week', /.+/, { timeout: 120_000 })

    // W1
    for (const id of ['city-picture', 'hq-week-paper', 'hq-route', 'hq-route-last']) await expect(page.getByTestId(id), `${id} is not on HQ`).toBeVisible()
    for (const id of GONE) await expect(page.getByTestId(id), `${id} is still drawn on HQ`).toHaveCount(0)
    await expect(page.getByTestId('hq-week-paper')).toContainText('This week')

    // W2
    for (const row of await rows.all()) {
      await expect(row.locator('.font-name')).toHaveText(/\S/)
      await expect(row.getByTestId('hq-route-where')).toHaveText(/Lisbon/)
      await expect(row).toContainText('Earned')
      // no plan yet: the row says so, and prints no Planned figure and no dash for one
      await expect(row).toContainText('No plan')
      await expect(row).not.toContainText('—')
      await expect(row, 'Earned is not served').toHaveAttribute('data-earned', /^-?\d+$/, { timeout: 120_000 })
      await expect(row.getByTestId('hq-route-plan')).toHaveText('Send')
      await expect(row.getByText(/per hour|\/ hour/i), 'a per-hour figure is on a fleet row').toHaveCount(0)
    }
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid="city-screen"] button, [data-testid="city-screen"] a[href]')]
        .map((e) => ({ id: e.getAttribute('data-testid') ?? e.textContent ?? '', r: e.getBoundingClientRect() }))
        .filter((x) => x.r.width > 0 && (x.r.height < 44 || x.r.width < 44))
        .map((x) => `${x.id} ${Math.round(x.r.width)}x${Math.round(x.r.height)}`),
    )
    expect(small, 'a press on HQ is under 44 px').toEqual([])

    // W3: both fleets lie here, so both stand on the quay; the count is the docked fleets', never more
    const moored = page.locator('[data-testid="city-picture"] [data-fleet-picture="quay"]')
    await expect(moored).toHaveCount(2, { timeout: 120_000 })

    // W4
    const page0 = page.getByTestId('city-page')
    const tall = await page0.evaluate((e) => ({ sh: e.scrollHeight, ch: e.clientHeight }))
    if (glass.width < 1024) expect(tall.sh, `HQ is ${tall.sh} px tall on a ${tall.ch}-px page: over two screens`).toBeLessThanOrEqual(2 * tall.ch)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'HQ scrolls sideways').toBe(true)

    // W6
    const week = page.getByTestId('top-bar').getByTestId('bar-week')
    await expect(week).toHaveText(LEFT, { timeout: 120_000 })
    await expect(page.getByTestId('hq-route-clock')).toHaveText(LEFT)
    // the same clock: both are whole hours or minutes of one instant, read within the same second
    const [bar, paper] = await page.evaluate(() => ['bar-week', 'hq-route-clock'].map((id) => document.querySelector(`[data-testid="${id}"]`)?.textContent?.trim()))
    expect(paper, 'HQ and the top bar tell two week clocks').toBe(bar)
    for (const id of ['game-date', 'game-clock', 'bar-date', 'prices-clock']) await expect(page.getByTestId('top-bar').getByTestId(id), `${id} is in the top bar`).toHaveCount(0)

    // W7
    expect(await page.locator('main').count(), 'HQ draws a second <main>').toBe(1)
    await expect(page.locator('[data-world="ready"]')).toHaveCount(1)
    const barFoot = await page.getByTestId('top-bar').evaluate((e) => e.getBoundingClientRect().bottom)
    for (const id of ['away-card', 'job-line', 'trade-toast']) {
      // only what is on the glass now (a locator's box waits for one that is not)
      const tops = await page.getByTestId(id).evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0).map((r) => r.top))
      for (const top of tops) expect(top, `${id} stands over the top bar`).toBeGreaterThanOrEqual(barFoot - 0.5)
    }

    // W5: Last week opens a tray; the page under it stands still, and nothing new is in the page
    await page0.evaluate((e) => e.scrollTo({ top: e.scrollHeight }))
    await page.waitForTimeout(300)
    const before = { rows: await box(page, 'hq-route'), paper: await box(page, 'hq-week-paper'), last: await box(page, 'hq-route-last'), top: await page0.evaluate((e) => e.scrollTop), sh: tall.sh }
    await page.getByTestId('hq-route-last').click()
    const tray = page.getByTestId('hq-last-tray')
    await expect(tray).toBeVisible()
    await expect(tray.getByTestId('hq-route-last-row')).toHaveCount(2)
    await expect(tray).toBeInViewport()
    await page.waitForTimeout(500)
    const after = { rows: await box(page, 'hq-route'), paper: await box(page, 'hq-week-paper'), last: await box(page, 'hq-route-last'), top: await page0.evaluate((e) => e.scrollTop), sh: await page0.evaluate((e) => e.scrollHeight) }
    expect(after, 'opening Last week moved or grew the page').toEqual(before)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/hq-last-week-${glass.width}.png` })
    await page.keyboard.press('Escape')
    await expect(tray).toHaveCount(0)

    // W9: Last week's words start where a fleet row's do (the same inset from the row's own left edge), and the ring the row
    // wears once the tray has closed (the press comes back to it) stands clear of its words
    await expect(page.getByTestId('hq-route-last')).toBeFocused()
    const inset = await page.evaluate(() => {
      const words = (el: Element) => {
        const r = document.createRange()
        r.selectNodeContents(el)
        return r.getBoundingClientRect().left
      }
      const last = document.querySelector('[data-testid="hq-route-last"]')!
      const fleet = document.querySelector('[data-testid="hq-route-row"]')!
      const lastWords = words(last.querySelector('[data-row-cell="label"]')!)
      const ring = getComputedStyle(last)
      return {
        last: lastWords - last.getBoundingClientRect().left,
        fleet: words(fleet.querySelector('.font-name')!) - fleet.getBoundingClientRect().left,
        ringed: last.matches(':focus-visible') && ring.outlineStyle !== 'none',
        ringToWords: lastWords - (last.getBoundingClientRect().left - parseFloat(ring.outlineOffset)),
      }
    })
    expect(Math.abs(inset.last - inset.fleet), `Last week's words stand ${inset.last} px in, a fleet row's ${inset.fleet} px`).toBeLessThanOrEqual(0.5)
    expect(inset.ringed, 'Last week wears no ring after its tray closed').toBe(true)
    expect(inset.ringToWords, 'the ring round Last week touches its words').toBeGreaterThanOrEqual(4)
    await page0.evaluate((e) => e.scrollTo({ top: 0 }))
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/hq-week-${glass.width}.png`, fullPage: true })

    // W6 again, on the other tabs: the same clock in the same place
    for (const to of ['/command', '/cargo', '/fleets', '/map']) {
      await page.getByTestId('nav-bar').getByTestId(`nav-cell-${to}`).click()
      await expect(page).toHaveURL(new RegExp(`${to}$`))
      await expect(week, `${to}: the top bar lost the week clock`).toHaveText(LEFT, { timeout: 120_000 })
    }

    // W8
    await page.getByTestId('nav-bar').getByTestId('nav-cell-/city').click()
    await expect(rows).toHaveCount(2, { timeout: 120_000 })
    await rows.first().getByTestId('hq-route-plan').click()
    await expect(page).toHaveURL(/\/map$/, { timeout: 60_000 })
    await expect(sendTray(page)).toBeVisible({ timeout: 180_000 })
  })
}
