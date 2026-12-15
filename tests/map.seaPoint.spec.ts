import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { readMapSquares } from '../src/chart/squares'
import { pickSeaPoint, readCoords } from '../src/features/map/seaPoint'
import { sail, sailPress } from './sendTray.fixture'

// A FLEET SENT TO ANY POINT OF OPEN SEA (owner 2026-12-15: "i want to send ship to any places on map. when i press an ocean two
// times? or with special method i want to be able to send a ship anywhere on the ocean with coordinates").
// Two doors, one rule (src/features/map/seaPoint.ts `pickSeaPoint`):
//   P1 (pure)  degrees as typed are read with their sides; a point in a closed square is shut; with no water near it, land.
//   S1  THE SEA POINT under the Send tray's Add stop: a number off the map, land and a closed square each say so on the line beside Go,
//       and Go stands still; a water point is the route's last stop, said so, and Sail sends her there from the quay (SAIL TO <lat,lon>).
//   M1  THE MAP'S DOUBLE PRESS on the water opens the Send on that point; Sail turns her at sea to it (cmd.divert). A double press
//       on land or in a closed square says why, with nothing to send.
// On the world with the squares lit (as prod), at 390 (touch) and 1440, DPR 2. Nothing scrolls sideways.

function served() {
  const squares = []
  for (let lat = 75; lat >= -90; lat -= 15)
    for (let lon = -180; lon <= 165; lon += 15) {
      const id = `${lat >= 0 ? 'N' : 'S'}${String(Math.abs(lat)).padStart(2, '0')}${lon >= 0 ? 'E' : 'W'}${String(Math.abs(lon)).padStart(3, '0')}`
      squares.push({ id, name: `Sea ${id}`, lat, lon, open: lon >= -30 && lon < 45 && lat >= 30 && lat < 75 })
    }
  return { size: 15, squares }
}

test('P1 (pure): degrees with their sides, and the one pick of a sea point', () => {
  expect(readCoords('38.6', 'N', '10.1', 'W')).toEqual({ lat: 38.6, lon: -10.1 })
  expect(readCoords(' 33,5 ', 'S', '20', 'E')).toEqual({ lat: -33.5, lon: 20 })
  expect(readCoords('91', 'N', '0', 'E')).toBeNull()
  expect(readCoords('10', 'N', '181', 'E')).toBeNull()
  expect(readCoords('', 'N', '5', 'E')).toBeNull()
  expect(readCoords('-5', 'N', '5', 'E')).toBeNull()
  expect(readCoords('abc', 'N', '5', 'E')).toBeNull()
  const sq = readMapSquares(served())
  // Tenerife's waters: a closed square, whatever the raster says
  expect(pickSeaPoint(null, sq, { lat: 28, lon: -17 }).kind).toBe('shut')
  // an open square with no raster read: nothing to call water
  expect(pickSeaPoint(null, sq, { lat: 38.6, lon: -10.1 }).kind).toBe('land')
})

const lit = () =>
  patchedWorldImage('map-squares-lit', async (pg) => {
    await pg.exec(`update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';`)
  })

/** Where a point of the world stands on the Map's glass (the chart's own SVG: x = lon, y = -lat). */
async function onGlass(page: Page, lat: number, lon: number) {
  return page.evaluate(
    ([la, lo]) => {
      const svg = document.querySelector('[data-testid="map-view"]') as SVGSVGElement
      const p = svg.createSVGPoint()
      p.x = lo
      p.y = -la
      const s = p.matrixTransform(svg.getScreenCTM()!)
      return { x: s.x, y: s.y }
    },
    [lat, lon],
  )
}

/** True when the chart's own glass is what a press there would touch (no bar, tray or button over it). */
async function bare(page: Page, p: { x: number; y: number }) {
  return page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y)
    return !!el && !!el.closest('[data-testid="map-view"]')
  }, p)
}

async function noSideways(page: Page, what: string) {
  const wide = await page.evaluate(() => document.scrollingElement!.scrollWidth - document.scrollingElement!.clientWidth)
  expect(wide, `${what}: the page scrolls sideways`).toBeLessThanOrEqual(0)
}

for (const glass of [
  { tag: '390', width: 390, height: 844, touch: true },
  { tag: '1440', width: 1440, height: 900, touch: false },
]) {
  test.describe(`a sea point at ${glass.tag}`, () => {
    test.use({ viewport: { width: glass.width, height: glass.height }, hasTouch: glass.touch, deviceScaleFactor: 2, locale: 'en-US' })

    test('S1 + M1: typed in degrees from the quay, then turned at sea by a double press; land and a closed sea say why', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      test.setTimeout(900_000)
      await serveWorldImage(page, await lit())

      // ── S1: the Sea point on the Send sheet, from her card
      await page.goto('fleets')
      await ready(page)
      await page.getByTestId('fleet-send-open').first().click()
      await page.getByTestId('send-add').click({ timeout: 120_000 })
      // THE TRAY SAYS IT PLAINLY: a sea point is the last stop (world.route_legs takes none between two cities)
      await expect(page.getByTestId('send-sea-last')).toHaveText('A sea point is the last stop')
      const entry = page.getByTestId('send-sea-point')
      await expect(entry).toBeVisible({ timeout: 60_000 })
      await entry.scrollIntoViewIfNeeded()
      const go = page.getByTestId('send-sea-go')
      const why = page.getByTestId('send-sea-why')
      // measured inside its own section and beside the tray's foot: a field taken under the finger may scroll the tray's list, never its layout
      const place = async () => {
        const [g, e] = [(await go.boundingBox())!, (await entry.boundingBox())!]
        return [g.y - e.y, e.height, (await sailPress(page).boundingBox())!.y].map(Math.round)
      }
      const before = await place()
      const side = (name: string) => entry.getByRole('tab', { name, exact: true })
      const ask = async (lat: string, ns: 'N' | 'S', lon: string, ew: 'E' | 'W') => {
        await page.getByTestId('send-sea-lat').fill(lat)
        await side(ns).click()
        await page.getByTestId('send-sea-lon').fill(lon)
        await side(ew).click()
        await go.click()
      }
      await ask('95', 'N', '10', 'W')
      await expect(why).toHaveText('Not on the map')
      await ask('40.4', 'N', '3.7', 'W') // Madrid
      await expect(why).toHaveText('That is land')
      await ask('28', 'N', '17', 'W') // off Tenerife: a closed square
      await expect(why).toHaveText('That sea is not open yet')
      expect(await place(), 'a refusal moved Go').toEqual(before)
      await noSideways(page, 'the Sea point')
      await ask('38.6', 'N', '10.1', 'W') // off Lisbon
      await expect(page.getByTestId('send-stop-sea')).toContainText('°N', { timeout: 30_000 })
      await expect(page.getByTestId('send-status')).toHaveText('A sea point is the last stop')
      await noSideways(page, 'the Send to a sea point')
      // a city after it is refused in plain words and takes no place
      await page.getByTestId('send-add').click()
      await page.getByTestId('send-city-row').first().click()
      await expect(page.locator('[data-testid="send-status"][data-why]')).toHaveText('A sea point is the last stop')
      await expect(page.getByTestId('week-stop')).toHaveCount(1)
      await sail(page)
      await expect(page.getByTestId('map-view')).toBeVisible()

      // ── M1: the Map's double press
      await page.goto('map')
      await ready(page)
      await expect(page.getByTestId('map-view')).toBeVisible({ timeout: 60_000 })
      await page.waitForTimeout(1500)
      const chart = (await page.getByTestId('map-chart').boundingBox())!
      const inside = (p: { x: number; y: number }) => p.x > chart.x + 20 && p.x < chart.x + chart.width - 20 && p.y > chart.y + 60 && p.y < chart.y + chart.height - 60
      const tray = page.getByTestId('map-detail-tray')

      const land = await onGlass(page, 40.4, -3.7)
      expect(inside(land) && (await bare(page, land)), `Madrid is not on bare glass: ${JSON.stringify(land)}`).toBe(true)
      {
        await page.mouse.dblclick(land.x, land.y)
        await expect(tray).toContainText('That is land', { timeout: 10_000 })
        await expect(page.getByTestId('map-send-fleet')).toHaveCount(0)
        await tray.getByTestId('tray-close').click()
        await expect(tray).toHaveCount(0)
        await page.waitForTimeout(800)
      }

      const sea = await onGlass(page, 36.5, -12)
      expect(inside(sea), `36.5N 12W is not on the glass: ${JSON.stringify(sea)}`).toBe(true)
      await page.mouse.dblclick(sea.x, sea.y)
      // the one Send opens on that point by itself: two presses, the double tap and Sail
      await expect(page.getByTestId('send-stop-sea')).toContainText(/36\.\d°N 1[12]\.\d°W/, { timeout: 10_000 })
      await expect(page.locator('[data-testid="map-path-stop"]').first()).toBeVisible()
      if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/send-sea-${glass.tag}.png` })
      await sail(page)
      await page.waitForTimeout(800)

      // the opening view again: the Send may have brought its point from under the tray
      await page.goto('map')
      await ready(page)
      await expect(page.getByTestId('map-view')).toBeVisible({ timeout: 60_000 })
      await page.waitForTimeout(1500)
      for (let i = 0; i < 12; i++) await page.getByLabel('Zoom out').click()
      await page.waitForTimeout(1500)
      // a point of closed sea on bare glass: south of 30N, north of 75N, west of 30W or east of 45E
      let shut: { x: number; y: number } | null = null
      for (const [la, lo] of [[26, -15], [27, -20], [77, 0], [78, 10], [50, -33], [42, 49]]) {
        const p = await onGlass(page, la, lo)
        if (await bare(page, p)) {
          shut = p
          break
        }
      }
      expect(shut, 'no closed sea on bare glass').not.toBeNull()
      await page.mouse.dblclick(shut!.x, shut!.y)
      await expect(tray).toContainText('That sea is not open yet', { timeout: 10_000 })
      await expect(page.getByTestId('map-send-fleet')).toHaveCount(0)
      await noSideways(page, 'the Map')
    })
  })
}
