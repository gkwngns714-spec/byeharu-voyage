import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { SECOND_FLEET, SECOND_FLEET_SQL } from './twoFleets.fixture'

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
//   O1  (pure) ONE ASKING: a press that names one stop opens the Send; several stops are a trip; a new asking replaces the last.
//   S1  FROM A FLEET'S ROW: Send on her card opens the one sheet, her fleet named; she chooses a city there; the sheet then says the
//       route on a small map, the time in the one time text, the cost, her supplies in days against the days needed, her hold and the
//       danger. Sail sends her; her row says she is under way.
//   S2  FROM THE MAP: the city panel's Send fleet opens the SAME sheet with the city named; the panel has no send list of its own.
//       The fleet short of crew says so with its press: Make ready hires her, with its cost, and the sheet asks the passage again.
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
  s().show('f1', ['LIS'])
  expect(s().trip).toBeNull()
  expect(s().send).toMatchObject({ fleetId: 'f1', port: 'LIS', at: null })
  const first = s().send!.n
  s().open({ port: 'CAD' })
  expect(s().send).toMatchObject({ fleetId: null, port: 'CAD' })
  expect(s().send!.n).toBeGreaterThan(first)
  s().show('f1', ['LIS', 'CAD'])
  expect(s().send).toBeNull()
  expect(s().trip).toEqual({ fleetId: 'f1', stops: ['LIS', 'CAD'] })
  s().open({ fleetId: 'f2' })
  expect(s().trip).toBeNull()
  expect(s().send).toMatchObject({ fleetId: 'f2', port: null, at: null })
  s().close()
  expect(s().send).toBeNull()
  expect(s().trip).toBeNull()
})

for (const size of SIZES) {
  test.describe(`Leg 4, Send at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('S1: Send from a fleet row: city chosen on the sheet, the trip said, Sail', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveHqLit(page, { served: true, jobs: true, also: NO_CREW })
      await page.goto('fleets')
      await ready(page)
      const open = page.getByTestId('fleet-send-open').first()
      await expect(open).toBeVisible({ timeout: 120_000 })
      const card = page.getByTestId('fleet-card').filter({ has: open }).first()
      const fleetId = (await card.getAttribute('data-fleet-id'))!
      await open.click()

      // the one sheet, her fleet named, no city yet: she chooses one here
      const sheet = page.getByTestId('send-sheet')
      await expect(sheet).toBeVisible()
      await expect(sheet.getByTestId('send-city')).toHaveAttribute('data-fleet-id', fleetId)
      const city = sheet.getByTestId('send-city-row').first()
      await expect(city).toBeVisible({ timeout: 60_000 })
      // a typed name narrows the list to it
      const cityName = (await city.innerText()).trim().split('\n')[0]
      await sheet.getByTestId('send-city-find').fill(cityName)
      await expect(sheet.getByTestId('send-city-row').first()).toContainText(cityName)
      await laws(page, sheet, 'the city list')
      await page.screenshot({ path: `${SHOTS}/leg4-send-city-${size.width}.png`, fullPage: true })
      const code = (await sheet.getByTestId('send-city-row').first().getAttribute('data-port'))!
      await sheet.getByTestId('send-city-row').first().click()

      // the Send to that city: her fleet picked, the route drawn, the facts in the one box
      const to = sheet.getByTestId('send-to')
      await expect(to).toHaveAttribute('data-dest', code)
      await expect(to).toHaveAttribute('data-fleet-id', fleetId)
      const time = sheet.getByTestId('map-send-passage')
      await expect(time).toBeVisible({ timeout: 180_000 })
      // THE ONE TIME TEXT ("54s", "11m", "1h04m"): the served days through the one formatter, in its real seconds
      await expect(time).toHaveText(/^\d+(s|m|h\d\dm)$/)
      expect(Number(await time.getAttribute('data-real-ms'))).toBe(Math.round(voyageDaysToRealMs(Number(await time.getAttribute('data-days')))))
      await expect(sheet.getByTestId('send-map')).not.toHaveAttribute('data-legs', '0')
      await expect(sheet.getByTestId('map-send-costs')).toBeVisible()
      // supplies: the days she carries of the days the trip sails
      const supplies = sheet.getByTestId('send-fact-supplies').locator('[data-have]')
      await expect(supplies).toBeVisible()
      expect(Number(await supplies.getAttribute('data-need'))).toBeGreaterThan(0)
      await expect(supplies).toHaveText(/^(Enough|Not enough)$/)
      await expect(sheet.getByTestId('send-fact-hold')).toContainText(/\d+ \/ \d+/)
      await expect(sheet.getByTestId('send-fact-danger')).toBeVisible({ timeout: 60_000 })
      await expect(sheet.getByTestId('send-fact-danger')).toContainText(/Low|Medium|High|Pirate|haunt/i)
      await expect(sheet.getByTestId('map-send-ratio-send')).toBeEnabled()
      await laws(page, sheet, 'the Send sheet')
      await page.screenshot({ path: `${SHOTS}/leg4-send-${size.width}.png`, fullPage: true })

      // Change puts the choice back; the same city again is the same sheet
      await sheet.getByTestId('send-dest-change').click()
      await expect(sheet.getByTestId('send-city')).toBeVisible()
      await sheet.getByTestId('send-city-find').fill(cityName)
      await sheet.getByTestId('send-city-row').first().click()
      await expect(sheet.getByTestId('map-send-passage')).toBeVisible({ timeout: 180_000 })

      // Sail: she is sent; the sheet stays and her row says so (nothing moves by itself); Back, and her card says she is at sea
      await sheet.getByTestId('map-send-ratio-send').click()
      await expect(sheet.getByTestId('map-send-row-note').first()).toContainText('Under way', { timeout: 120_000 })
      await page.goBack()
      await expect(sheet).toHaveCount(0)
      await expect(page.locator(`[data-testid="fleet-card"][data-fleet-id="${fleetId}"]`)).toHaveAttribute('data-berth', 'sea', { timeout: 120_000 })
    })

    test('S2: Send from the Map: the same sheet, the city named; a fleet short of crew is made ready there', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveHqLit(page, { served: true, jobs: true, also: NO_CREW })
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
      await page.mouse.click(name!.cx, name!.cy)
      const tray = page.getByTestId('map-detail-tray')
      await expect(tray).toContainText('Cadiz')
      // the panel has no send list of its own
      await expect(tray.getByTestId('map-send-fleets')).toHaveCount(0)
      await page.getByTestId('map-send-fleet').click()

      const sheet = page.getByTestId('send-sheet')
      await expect(sheet.getByTestId('send-to')).toHaveAttribute('data-dest', 'CAD')
      await expect(sheet.getByTestId('send-dest')).toContainText('Cadiz')
      await expect(sheet.getByTestId('map-send-row')).toHaveCount(2)

      // SEGUNDA HAS NO CREW: picked, the sheet says why she cannot sail and offers the press
      const segunda = sheet.locator('[data-testid="map-send-row"]', { hasText: SECOND_FLEET }).getByTestId('map-send-row-head')
      await segunda.click()
      await expect(sheet.locator('[data-testid="map-send-row"][data-on]')).toContainText(SECOND_FLEET)
      const bill = sheet.getByTestId('make-ready')
      await expect(bill).toBeVisible({ timeout: 180_000 })
      const crew = bill.locator('[data-testid="make-ready-line"][data-fix="crew"]')
      await expect(crew).toHaveAttribute('data-ok', 'true')
      expect(Number(await crew.getAttribute('data-cost'))).toBeGreaterThan(0)
      // one bill: the press carries the total of its lines
      const total = Number(await bill.getAttribute('data-total'))
      const costs = await bill.locator('[data-testid="make-ready-line"][data-ok="true"]').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-cost'))))
      expect(costs.reduce((a, b) => a + b, 0)).toBe(total)
      // the button and the Cost block's Make ready row state the same figure
      await expect(bill.getByTestId('make-ready-go')).toHaveAttribute('data-total', String(total))
      await expect(sheet.getByTestId('map-send-cost-ready')).toHaveAttribute('data-amount', String(total))
      await laws(page, sheet, 'the Send sheet with a shortfall')
      await page.screenshot({ path: `${SHOTS}/leg4-send-shortfall-${size.width}.png`, fullPage: true })

      // ONE PRESS: she is crewed, the crew line is gone, and the passage is asked again and answers
      await bill.getByTestId('make-ready-go').click()
      await expect(sheet.locator('[data-testid="make-ready-line"][data-fix="crew"]')).toHaveCount(0, { timeout: 120_000 })
      await expect(sheet.getByTestId('map-send-passage')).toBeVisible({ timeout: 180_000 })
      await expect(sheet.getByTestId('map-send-ratio-send')).toBeEnabled()
      await laws(page, sheet, 'the Send sheet made ready')
      await page.screenshot({ path: `${SHOTS}/leg4-send-ready-${size.width}.png`, fullPage: true })
    })

    test('R1: Make ready for every fleet in port: one press, one bill', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveHqLit(page, { served: true, jobs: true, also: NO_CREW })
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
