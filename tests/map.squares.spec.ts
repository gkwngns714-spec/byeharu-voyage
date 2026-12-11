import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { clampView, panBy, zoomAt, viewBoxOf, limitMaxSpanX } from '../src/chart/chartView'
import { pointOpen, readMapSquares, squareAt, squaresLimit, squaresModel, closedSquaresIn } from '../src/chart/squares'
import type { ChartModel } from '../src/chart/chartModel'
import { readSeaWall } from '../src/lib/rpc/seaWall'
import { paperSheetView } from '../src/chart/paperSheet'

// THE MAP IN SQUARES (owner row 413, 2026-12-11: "make the map into sections by rectangle or square, only open part at start (europe to
// middle east (UPPER))"; server 0570, proof 273). The server serves the squares in world.snapshot().map_squares while its switch
// map_squares_on is lit (null dark). The chart reads them through src/chart/squares.ts alone: the view is locked to the open squares
// (with half a square of margin), never wraps, and nothing in a closed square (a port, a ship, a sea's name) is drawn; each closed
// square on the glass is dark with a lock. The last part drives the running game (a copy of the world image with the switch lit) at
// 390 and 1440, DPR 2. MAP_SQUARES_SHOTS=<dir> also writes the pictures there.

/** The world as 0570 serves it lit: 288 squares, open 30W..45E x 30N..75N. */
function served(): { size: number; squares: { id: string; name: string; lat: number; lon: number; open: boolean }[] } {
  const squares = []
  for (let lat = 75; lat >= -90; lat -= 15)
    for (let lon = -180; lon <= 165; lon += 15) {
      const id = `${lat >= 0 ? 'N' : 'S'}${String(Math.abs(lat)).padStart(2, '0')}${lon >= 0 ? 'E' : 'W'}${String(Math.abs(lon)).padStart(3, '0')}`
      squares.push({ id, name: `Sea ${id}`, lat, lon, open: lon >= -30 && lon < 45 && lat >= 30 && lat < 75 })
    }
  return { size: 15, squares }
}

test('the squares are read as the server serves them, and nothing else is', () => {
  const sq = readMapSquares(served())!
  expect(sq.squares).toHaveLength(288)
  expect(sq.squares.filter((s) => s.open)).toHaveLength(15)
  expect(readMapSquares(null)).toBeNull()
  expect(readMapSquares({ size: 15, squares: [{ id: 1 }] })).toBeNull()
  expect(readMapSquares({ size: 0, squares: [] })).toBeNull()
  // the server's own corners (public.square_of, 0570's self-assert)
  expect(squareAt(sq, { lat: 38.7, lon: -9.1 })?.id).toBe('N30W015')
  expect(squareAt(sq, { lat: 90, lon: 179.9 })?.id).toBe('N75E165')
  expect(squareAt(sq, { lat: -90, lon: -180 })?.id).toBe('S90W180')
  expect(squareAt(sq, { lat: 0, lon: 180 })?.id).toBe('N00W180')
  expect(squareAt(sq, { lat: -0.1, lon: -0.1 })?.id).toBe('S15W015')
  // Tenerife, Pustozersk closed; Lisbon, Reykjavik, Ponta Delgada, Beirut, Alexandria open
  expect(pointOpen(sq, { lat: 28.47, lon: -16.25 })).toBe(false)
  expect(pointOpen(sq, { lat: 67.53, lon: 52.64 })).toBe(false)
  for (const at of [{ lat: 38.7, lon: -9.1 }, { lat: 64.15, lon: -21.93 }, { lat: 37.74, lon: -25.67 }, { lat: 33.9, lon: 35.5 }, { lat: 31.2, lon: 29.9 }])
    expect(pointOpen(sq, at)).toBe(true)
  // dark: everything is open, no lock
  expect(pointOpen(null, { lat: 28.47, lon: -16.25 })).toBe(true)
  expect(squaresLimit(null)).toBeNull()
  expect(squaresLimit(sq)).toEqual({ minLon: -37.5, maxLon: 52.5, minLat: 22.5, maxLat: 82.5 })
})

test('the view is locked to the open squares: no zoom, pan or pinch past them, and no wrap', () => {
  const limit = squaresLimit(readMapSquares(served()))!
  for (const aspect of [390 / 760, 1440 / 820]) {
    const inside = (v: { cx: number; cy: number; spanX: number }) => {
      const b = viewBoxOf(v, aspect)
      expect(b.x).toBeGreaterThanOrEqual(limit.minLon - 1e-9)
      expect(b.x + b.width).toBeLessThanOrEqual(limit.maxLon + 1e-9)
      expect(-(b.y + b.height)).toBeGreaterThanOrEqual(limit.minLat - 1e-9)
      expect(-b.y).toBeLessThanOrEqual(limit.maxLat + 1e-9)
    }
    // the whole world asked for: the widest view inside the lock
    const world = clampView({ cx: 0, cy: 0, spanX: 360 }, aspect, limit)
    expect(world.spanX).toBeCloseTo(limitMaxSpanX(aspect, limit))
    inside(world)
    // far away, across the antimeridian: brought back, not wrapped
    inside(clampView({ cx: 170, cy: -10, spanX: 10 }, aspect, limit))
    inside(clampView({ cx: -400, cy: 80, spanX: 10 }, aspect, limit))
    let v = clampView({ cx: 5, cy: -50, spanX: 12 }, aspect, limit)
    for (let i = 0; i < 40; i++) {
      v = panBy(v, aspect, 7, -3, limit)
      inside(v)
      v = zoomAt(v, aspect, 0.7, 0.1, 0.9, limit)
      inside(v)
    }
    for (let i = 0; i < 40; i++) {
      v = panBy(v, aspect, -9, 5, limit)
      inside(v)
    }
    // dark (no lock): the sheet wraps as before
    expect(clampView({ cx: 190, cy: 0, spanX: 10 }, aspect).cx).toBeCloseTo(-170)
  }
})

test('the small paper chart is moved inside the open squares when lit, never shrunk, and as before dark (0573)', () => {
  const sq = readMapSquares(served())!
  const limit = squaresLimit(sq)!
  const lisbon = { lat: 38.7, lon: -9.1 }
  const reykjavik = { lat: 64.2, lon: -21.9 }
  const beirut = { lat: 33.9, lon: 35.5 }
  const archangel = { lat: 64.5, lon: 40.5 }
  for (const [a, b] of [[lisbon, reykjavik], [lisbon, beirut], [reykjavik, archangel], [lisbon, { lat: 38.6, lon: -9.0 }]]) {
    for (const aspect of [146 / 134, 180 / 198, 320 / 180]) {
      const dark = paperSheetView(a, b, undefined, aspect)!
      const lit = paperSheetView(a, b, undefined, aspect, sq)!
      // never shrunk; inside the lock on each axis it fits in, centred on the lock on an axis it does not
      expect(lit.width).toBeCloseTo(dark.width)
      expect(lit.height).toBeCloseTo(dark.height)
      if (lit.width <= limit.maxLon - limit.minLon) {
        expect(lit.x).toBeGreaterThanOrEqual(limit.minLon - 1e-9)
        expect(lit.x + lit.width).toBeLessThanOrEqual(limit.maxLon + 1e-9)
      } else expect(lit.x + lit.width / 2).toBeCloseTo((limit.minLon + limit.maxLon) / 2)
      if (lit.height <= limit.maxLat - limit.minLat) {
        expect(-(lit.y + lit.height)).toBeGreaterThanOrEqual(limit.minLat - 1e-9)
        expect(-lit.y).toBeLessThanOrEqual(limit.maxLat + 1e-9)
      } else expect(-(lit.y + lit.height / 2)).toBeCloseTo((limit.minLat + limit.maxLat) / 2)
      // both harbours stay on the sheet
      for (const p of [a, b]) {
        expect(p.lon).toBeGreaterThanOrEqual(lit.x)
        expect(p.lon).toBeLessThanOrEqual(lit.x + lit.width)
        expect(-p.lat).toBeGreaterThanOrEqual(lit.y)
        expect(-p.lat).toBeLessThanOrEqual(lit.y + lit.height)
      }
      // dark: the frame of before, untouched by the squares
      expect(paperSheetView(a, b, undefined, aspect, null)).toEqual(dark)
    }
  }
})

test('nothing in a closed square is handed to the chart; the closed squares on the glass are the ones drawn', () => {
  const sq = readMapSquares(served())!
  const at = (lat: number, lon: number) => ({ at: { lat, lon } })
  const model = { fleets: [at(38.7, -9.1), at(28.4, -16.2)], traffic: [at(67.5, 52.6), at(43.3, 5.4)] } as unknown as ChartModel
  const m = squaresModel(model, sq)
  expect(m.fleets).toHaveLength(1)
  expect(m.traffic).toHaveLength(1)
  expect(squaresModel(model, null)).toBe(model)
  const edge = closedSquaresIn(sq, { minLon: -37.5, maxLon: 52.5, minLat: 22.5, maxLat: 82.5 })
  expect(edge.every((s) => !s.open)).toBe(true)
  expect(edge.map((s) => s.id)).toContain('N15W030')
  expect(edge.map((s) => s.id)).toContain('N30E045')
})

test('a passage refused by a closed square says "closed for now", never a level or a hull', () => {
  const wall = readSeaWall({ zone: 'N15W030', zone_name: 'Macaronesia and the Canary Current', needs_title: 0, needs_wave: 0, title: null, wave: null, short_title: false, short_wave: false, square: 'N15W030', closed_for_now: true })
  expect(wall?.closedForNow).toBe(true)
})

// ── THE RUNNING GAME, LIT ──
const lit = () => patchedWorldImage('map-squares-lit', async (pg) => {
  await pg.exec(`update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';`)
})

const SHOTS = process.env.MAP_SQUARES_SHOTS ?? null
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

async function viewOnGlass(page: Page) {
  return page.evaluate(() => {
    const svg = document.querySelector('[data-testid="map-view"]') as SVGSVGElement
    const [x, y, w, h] = svg.getAttribute('viewBox')!.split(/\s+/).map(Number)
    const ports = [...svg.querySelectorAll('[data-port-code][data-port-x]')].map((g) => ({
      code: g.getAttribute('data-port-code')!,
      lon: Number(g.getAttribute('data-port-x')),
      lat: -Number(g.getAttribute('data-port-y')),
    }))
    return { x, y, w, h, ports, closed: svg.querySelectorAll('[data-testid="map-square-closed"]').length }
  })
}

for (const glass of [
  { tag: '390', width: 390, height: 844, touch: true },
  { tag: '1440', width: 1440, height: 900, touch: false },
]) {
  test.describe(`the running game at ${glass.tag}, DPR 2`, () => {
    test.use({ viewport: { width: glass.width, height: glass.height }, hasTouch: glass.touch, deviceScaleFactor: 2, locale: 'en-US' })
    test('lit: the map is locked to the open squares, the closed ones are dark with a lock, nothing in them is drawn', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      test.setTimeout(900_000)
      await serveWorldImage(page, await lit())
      await page.goto('map')
      await ready(page)
      await expect(page.getByTestId('map-view')).toBeVisible({ timeout: 60_000 })
      await page.waitForTimeout(1500)
      await shot(page, `${glass.tag}-open`)
      for (let i = 0; i < 12; i++) await page.getByLabel('Zoom out').click()
      await page.waitForTimeout(1500)
      const out = await viewOnGlass(page)
      await shot(page, `${glass.tag}-zoomed-out`)
      // the widest view stays in the lock (30W..45E, 30N..75N and half a square)
      expect(out.x).toBeGreaterThanOrEqual(-37.5 - 0.01)
      expect(out.x + out.w).toBeLessThanOrEqual(52.5 + 0.01)
      expect(-(out.y + out.h)).toBeGreaterThanOrEqual(22.5 - 0.01)
      expect(-out.y).toBeLessThanOrEqual(82.5 + 0.01)
      expect(out.closed).toBeGreaterThan(0)
      // no harbour in a closed square is on the paper
      expect(out.ports.length).toBeGreaterThan(0)
      for (const p of out.ports) expect(p.lon >= -30 && p.lon < 45 && p.lat >= 30 && p.lat < 75, `${p.code} ${p.lat},${p.lon}`).toBe(true)
      // a long drag toward the Americas stops at the lock
      const chart = (await page.getByTestId('map-chart').boundingBox())!
      for (let k = 0; k < 3; k++) {
        await page.mouse.move(chart.x + chart.width * 0.2, chart.y + chart.height * 0.5)
        await page.mouse.down()
        await page.mouse.move(chart.x + chart.width * 0.9, chart.y + chart.height * 0.4, { steps: 12 })
        await page.mouse.up()
      }
      await page.waitForTimeout(800)
      const dragged = await viewOnGlass(page)
      expect(dragged.x).toBeGreaterThanOrEqual(-37.5 - 0.01)
      await shot(page, `${glass.tag}-dragged-west`)
      // the page stands still: nothing wider than the glass
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(wide).toBeLessThanOrEqual(0)
      console.log(`MAP SQUARES ${glass.tag}: zoomed out ${out.w.toFixed(1)} x ${out.h.toFixed(1)} deg at ${out.x.toFixed(1)},${(-out.y).toFixed(1)}; ${out.closed} closed squares drawn, ${out.ports.length} harbours, all in open squares`)
    })
  })
}
