import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { SECOND_FLEET, SECOND_FLEET_SQL } from './twoFleets.fixture'

import { answered, sail, sendFrom } from './sendTray.fixture'
import { openSend } from '../src/live/openSend'
import { useRouteSheet } from '../src/features/map/routeSeed'
import { voyageDaysToRealMs } from '../src/lib/format'

// The two-fleet world, the second fleet founded with NO HANDS (the fixture's own trigger, one statement more): a real shortfall.
const NO_CREW = {
  name: 'two-fleets-no-crew',
  sql: SECOND_FLEET_SQL.replace('insert into public.orders', 'update public.ships set crew = 0 where fleet_id = v_fleet; insert into public.orders'),
}

// ══════════════════════════════════════════════════════════════════════════
// OWNER ROW 406, LEG 4 "ONE SEND, MAKE READY" (docs/design/ux-convenience-2026-12-07/PLAN.md)
// ══════════════════════════════════════════════════════════════════════════
// On the lit HQ world with a second fleet (Segunda: one barca, founded with no crew), on a phone (390×844) and a desk (1440×900):
//   O1  (pure) ONE ASKING: every door calls openSend; a new asking replaces the last.
//   S1  FROM A FLEET'S ROW: Send on her card opens the one Send tray on the Map, her fleet named; Add stop finds a city; the tray says the
//       time in the one time text and her hold. Sail sends her, the Map stays.
//   S2  FROM THE MAP: a city's strip has one press, Send, with the city its first stop. The fleet short of crew says so with its press:
//       Make ready hires her, with its cost, and the passage is asked again.
//   R1  MAKE READY, ALL IN PORT: one press on the Fleets tab opens one bill for every fleet in port; one press pays it; then "All ready".
// The laws, on every sheet here: nothing scrolls sideways, no text under 13 px, no "—".
// Nothing compares a price with a number: only words, boxes, and a figure with itself.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

const SHOTS = 'docs/design/ux-convenience-2026-12-07/shots'

/** The owner's laws on one sheet: no sideways scroll, a 13-px floor, no dash standing for a figure. */
async function laws(page: Page, sheet: Locator, what: string) {
  const wide = await page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth)
  expect(wide, `${what}: the page scrolls sideways`).toBeLessThanOrEqual(0)
  const report = await sheet.evaluate((root) => {
    const small: string[] = []
    let over = 0
    const box = root.getBoundingClientRect()
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '')
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0 || el.closest('svg')) continue
      if (own && parseFloat(getComputedStyle(el).fontSize) < 13) small.push(`${(el.textContent ?? '').trim().slice(0, 30)} @${getComputedStyle(el).fontSize}`)
      if (r.right > box.right + 1 || el.scrollWidth > el.clientWidth + 1) over += own ? 1 : 0
    }
    return { small, over, text: root.textContent ?? '' }
  })
  expect(report.small, `${what}: text under 13 px`).toEqual([])
  expect(report.over, `${what}: words outside their box`).toBe(0)
  expect(report.text, `${what}: a dash stands for a figure`).not.toContain('—')
}

test('O1 (pure): one asking opens the one Send', () => {
  const s = () => useRouteSheet.getState()
  openSend({ port: 'LIS', fleetId: 'f1' })
  expect(s().send).toMatchObject({ fleetId: 'f1', stops: ['LIS'], at: null, keep: false })
  const first = s().send!.n
  openSend({ stops: ['LIS', 'CAD'], keep: true })
  expect(s().send).toMatchObject({ fleetId: null, stops: ['LIS', 'CAD'], keep: true })
  openSend({ at: { lat: 36, lon: -12 } })
  expect(s().send).toMatchObject({ stops: [], at: { lat: 36, lon: -12 } })
  s().close()
  expect(s().send).toBeNull()
  // an asking after a close is a new one
  openSend({})
  expect(s().send!.n).toBeGreaterThan(first + 2)
  s().close()
})

for (const size of SIZES) {
  test.describe(`Leg 4, Send at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('S1: Send from a fleet row: city chosen on the sheet, the trip said, Sail', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveHqLit(page, { jobs: true, also: NO_CREW })
      await page.goto('fleets')
      await ready(page)
      const open = page.getByTestId('fleet-send-open').first()
      await expect(open).toBeVisible({ timeout: 120_000 })
      const card = page.getByTestId('fleet-card').filter({ has: open }).first()
      const fleetId = (await card.getAttribute('data-fleet-id'))!
      await open.click()

      // the Map, its tray open, her fleet named, no stop yet: Add stop finds a city by its name
      const sheet = page.getByTestId('send-sheet')
      await expect(sheet).toBeVisible({ timeout: 120_000 })
      await expect(page.getByTestId('map-view')).toBeVisible()
      await expect(sheet).toHaveAttribute('data-fleet-id', fleetId)
      await sheet.getByTestId('send-add').click()
      const city = sheet.getByTestId('send-city-row').first()
      await expect(city).toBeVisible({ timeout: 60_000 })
      const cityName = (await city.innerText()).trim().split('\n')[0]
      await sheet.getByTestId('send-city-find').fill(cityName)
      await expect(sheet.getByTestId('send-city-row').first()).toContainText(cityName)
      await laws(page, sheet, 'Add stop')
      const code = (await sheet.getByTestId('send-city-row').first().getAttribute('data-port'))!
      await sheet.getByTestId('send-city-row').first().click()

      // the stop, its time in THE ONE TIME TEXT ("54s", "11m", "1h 4m"): the served days, in its real seconds; hold and planned beside it
      await expect(sheet.getByTestId('week-stop').last()).toHaveAttribute('data-port', code)
      expect(await answered(page), 'the nearest city is refused').toBe(true)
      const time = sheet.getByTestId('map-send-passage')
      await expect(time).toHaveText(/^\d+[smhd]( \d+[mh])?$/)
      expect(Number(await time.getAttribute('data-real-ms'))).toBe(Math.round(voyageDaysToRealMs(Number(await time.getAttribute('data-days')))))
      await expect(sheet.getByTestId('week-figures')).toContainText(/\d+ \/ \d+/)
      await laws(page, sheet, 'the Send tray')

      // Sail: she is sent, the tray goes, the Map stays; her card says she is at sea
      await sail(page)
      await expect(page.getByTestId('map-view')).toBeVisible()
      await page.getByTestId('nav-cell-/fleets').click()
      await expect(page.locator(`[data-testid="fleet-card"][data-fleet-id="${fleetId}"]`)).toHaveAttribute('data-berth', 'sea', { timeout: 120_000 })
    })

    test('S2: Send from the Map: the same sheet, the city named; a fleet short of crew is made ready there', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveHqLit(page, { jobs: true, also: NO_CREW })
      await page.goto('map')
      await ready(page)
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
      const sheet = page.getByTestId('send-sheet')
      await expect(sheet.getByTestId('week-stop').last()).toHaveAttribute('data-port', 'CAD')

      // SEGUNDA HAS NO CREW: picked, the same stop stands, the tray says why she cannot sail and offers the press
      await sheet.getByTestId('map-send-fleets').getByRole('button', { name: SECOND_FLEET }).click()
      await expect(sheet.getByTestId('week-stop').last()).toHaveAttribute('data-port', 'CAD')
      expect(await answered(page)).toBe(false)
      await expect(sheet.getByTestId('map-send-ratio-send')).toBeDisabled()
      const bill = sheet.getByTestId('make-ready')
      await expect(bill).toBeVisible({ timeout: 180_000 })
      const crew = bill.locator('[data-testid="make-ready-line"][data-fix="crew"]')
      await expect(crew).toHaveAttribute('data-ok', 'true')
      expect(Number(await crew.getAttribute('data-cost'))).toBeGreaterThan(0)
      // one bill: the press carries the total of its lines
      const total = Number(await bill.getAttribute('data-total'))
      const costs = await bill.locator('[data-testid="make-ready-line"][data-ok="true"]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-cost'))))
      expect(costs.reduce((a, b) => a + b, 0)).toBe(total)
      await expect(bill.getByTestId('make-ready-go')).toHaveAttribute('data-total', String(total))
      await laws(page, sheet, 'the Send sheet with a shortfall')

      // ONE PRESS: she is crewed, the crew line is gone, and the passage is asked again and answers
      await bill.getByTestId('make-ready-go').click()
      await expect(sheet.getByTestId('map-send-ratio-send')).toBeEnabled({ timeout: 180_000 })
      await expect(sheet.locator('[data-testid="make-ready-line"][data-fix="crew"]')).toHaveCount(0)
      await laws(page, sheet, 'the Send sheet made ready')
    })

    test('R1: Make ready for every fleet in port: one press, one bill', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveHqLit(page, { jobs: true, also: NO_CREW })
      await page.goto('fleets')
      await ready(page)
      const open = page.getByTestId('fleets-ready-open')
      await expect(open).toBeVisible({ timeout: 120_000 })
      await open.click()
      const bill = page.getByTestId('make-ready')
      await expect(bill).toBeVisible({ timeout: 180_000 })
      expect(Number(await bill.getAttribute('data-fleets'))).toBe(2)
      const line = bill.locator('[data-testid="make-ready-line"][data-fix="crew"]')
      // several fleets on one bill: a line names its fleet
      await expect(line).toContainText(SECOND_FLEET)
      const total = Number(await bill.getAttribute('data-total'))
      expect(total).toBeGreaterThan(0)
      // the purse as the top bar prints it (digits only)
      const purse = async () => Number((await page.getByTestId('purse').first().innerText()).replace(/\D/g, ''))
      const before = await purse()
      await laws(page, page.getByTestId('fleets-ready'), 'the Make ready bill')
      await page.screenshot({ path: `${SHOTS}/leg4-make-ready-${size.width}.png`, fullPage: true })
      await bill.getByTestId('make-ready-go').click()
      await expect(page.getByTestId('make-ready-none')).toBeVisible({ timeout: 120_000 })
      // the purse paid the bill, to the coin
      await expect.poll(purse, { timeout: 60_000 }).toBe(before - total)
    })
  })
}
