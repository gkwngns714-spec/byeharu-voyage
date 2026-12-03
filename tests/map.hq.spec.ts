import { test, expect } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { buildChartModel, LABEL_PRIORITY, mapLabelRequests, mapPortsOf, minTierForSpan, visiblePorts } from '../src/chart'
import { REAL_PORTS } from './mapWorld.fixture'
import type { ViewBox } from '../src/lib/geo'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HER HQ IS ON THE MAP (the owner, 2026-11-30: "in map, my HQ should be visible on map").
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//   (1) THE DATA: `mapPortsOf` carries her HQ slot onto the port (`MapPort.hq`), from `player.hq.list` (src/live/useHqPorts.ts).
//   (2) ALWAYS DRAWN: an HQ city wears its full mark at the widest span, like a capital, and its name is asked for above
//       every capital and quiet harbour, below every port her fleets are using.
//   (3) ON THE RUNNING GAME, phone and desktop: a new company's first HQ (her capital) carries `data-port-hq="1"` and its flag.

const PORTS = mapPortsOf(REAL_PORTS, null, new Map([['LIS', 1], ['KOL', 2]]))

test('(1) her HQ slot rides on the port, and no other port has one', () => {
  expect(PORTS.find((p) => p.code === 'LIS')?.hq).toBe(1)
  expect(PORTS.find((p) => p.code === 'KOL')?.hq).toBe(2)
  expect(PORTS.filter((p) => p.hq !== undefined).length).toBe(2)
  expect(mapPortsOf(REAL_PORTS).some((p) => p.hq !== undefined)).toBe(false)
})

test('(2) an HQ city is drawn and named at the widest span, above a capital and below a port in use', () => {
  expect(LABEL_PRIORITY.hq).toBeGreaterThan(LABEL_PRIORITY.capital)
  expect(LABEL_PRIORITY.hq).toBeLessThan(LABEL_PRIORITY.route)
  const view: ViewBox = { x: -180, y: -90, width: 360, height: 187.5 }
  const model = buildChartModel([], PORTS)
  const drawn = visiblePorts(PORTS, model.portRoles, view, minTierForSpan(view.width))
  for (const code of ['LIS', 'KOL']) expect(drawn.some((p) => p.code === code), `${code} drawn furthest out`).toBe(true)
  // the owner, 2026-11-30: "my HQ city (LISBON) must be shown, like when my fleet is in there": with NO fleet anywhere, both HQ cities
  // hold the `hq` role (drawn in brass, as a port her fleet lies in) and are named at a fleet's port's priority
  expect(model.portRoles.get('LIS')).toBe('hq')
  expect(model.portRoles.get('KOL')).toBe('hq')
  const asks = mapLabelRequests(model, drawn, null, true)
  expect(asks.find((r) => r.id === 'port:KOL')?.priority).toBe(LABEL_PRIORITY.anchorage)
  expect(asks.find((r) => r.id === 'port:KOL')?.tone).toBe('port-active')
})

for (const glass of [
  { tag: 'phone', width: 390, height: 844, touch: true },
  { tag: 'desktop', width: 1440, height: 900, touch: false },
]) {
  test.describe(`(3) the running game on the ${glass.tag}`, () => {
    test.use({ viewport: { width: glass.width, height: glass.height }, hasTouch: glass.touch, locale: 'en-US' })
    test('her first HQ wears its flag on the map', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      test.setTimeout(420_000)
      await page.goto('map')
      await ready(page)
      await page.waitForSelector('[data-testid="map-ports"] > g')
      const hq = page.locator('[data-testid="map-ports"] > g[data-port-hq="1"]')
      await expect(hq, 'one port is her first HQ').toHaveCount(1, { timeout: 120_000 })
      const code = await hq.getAttribute('data-port-code')
      // the flag stands in its own layer over the cities (each city's own group stays its dot or mark: tests/map.sun.spec.ts)
      await expect(page.locator(`[data-testid="map-hqs"] [data-testid="map-port-hq"][data-hq-port="${code}"][data-hq-slot="1"]`), 'and it wears the HQ flag').toHaveCount(1)
      await expect(page.locator('[data-testid="map-port-hq"]')).toHaveCount(1)
      // and the city itself is drawn as a port her fleet lies in: the full mark, filled brass
      await expect(hq).toHaveAttribute('data-port-mark', 'full')
      expect(await hq.locator('[data-port-dot]').first().getAttribute('class'), 'her HQ city is filled brass').toContain('fill-accent')
      // HER CITY'S LIGHT IS ALWAYS ON (owner 2026-11-30: "there aren't light on map on my city - HQ"): three brass circles, none of
      // them the Sun's (no bv-sun-light class), so day or night it burns
      const light = page.locator(`[data-testid="map-hqs"] [data-hq-port="${code}"] [data-hq-light]`)
      await expect(light).toHaveCount(3)
      expect(await light.evaluateAll((els) => els.filter((e) => e.getAttribute('class')?.includes('bv-sun')).length), 'no Sun on her light').toBe(0)
      expect(await light.evaluateAll((els) => els.map((e) => Number(getComputedStyle(e).opacity)).every((o) => o > 0.9)), 'her light is shown').toBe(true)
    })
  })
}
