import { test, expect } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { mapPortsOf } from '../src/chart'
import { reachableOf } from '../src/domain/passage'
import type { RouteLeg } from '../src/lib/rpc'
import { REAL_PORTS } from './mapWorld.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE CITIES SHE CAN SAIL TO ARE MARKED (the owner, 2026-12-01: "in map, i want to see the cities that i can go, marked in a
// different color so that i may choose to visit there").
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//   (1) THE RULE, PURE: a city is marked when the server called its leg open, or shut by length/stores with harbours between
//       (what `planPassage` turns into a plan); a leg shut by a sea, or by length with no harbours between, is not.
//   (2) THE DATA: `mapPortsOf` carries `reach` onto exactly those ports.
//   (3) ON THE RUNNING GAME at 320, 390 and 1280: the fleet in hand has green rings in their own layer, none on its own harbour,
//       the rings take no press, and nothing scrolls sideways.

const leg = (to: string, shut: RouteLeg['shut'], via: string[] | null): RouteLeg => ({ from: 'LIS', to, nm: 100, days: 1, supplies: null, shut, via })
const refusal = (code: string) => ({ code, message: code, figures: {} }) as unknown as NonNullable<RouteLeg['shut']>

test('(1) open, or shut by length with harbours between, is marked; a sea or no harbours between is not', () => {
  const served = [
    leg('OPN', null, null),
    leg('FAR', refusal('E_LEG_TOO_FAR'), ['MID']),
    leg('STO', refusal('E_ENDURANCE'), ['MID', 'MI2']),
    leg('LOST', refusal('E_LEG_TOO_FAR'), null),
    leg('EMPTY', refusal('E_LEG_TOO_FAR'), []),
    leg('SEA', refusal('E_SEA_TITLE'), ['MID']),
  ]
  expect(reachableOf(served)).toEqual(['OPN', 'FAR', 'STO'])
})

test('(2) `reach` rides on exactly the marked ports', () => {
  const ports = mapPortsOf(REAL_PORTS, null, null, new Set(['LIS', 'KOL']))
  expect(ports.filter((p) => p.reach).map((p) => p.code).sort()).toEqual(['KOL', 'LIS'])
  expect(mapPortsOf(REAL_PORTS).some((p) => p.reach)).toBe(false)
})

for (const glass of [
  { tag: '320', width: 320, height: 640, touch: true },
  { tag: '390', width: 390, height: 844, touch: true },
  { tag: '1280', width: 1280, height: 800, touch: false },
]) {
  test.describe(`(3) the running game at ${glass.tag}`, () => {
    test.use({ viewport: { width: glass.width, height: glass.height }, hasTouch: glass.touch, locale: 'en-US' })
    test('the cities her fleet can sail to wear a green ring', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      test.setTimeout(420_000)
      await page.goto('map')
      await ready(page)
      await page.waitForSelector('[data-testid="map-ports"] > g')
      const rings = page.locator('[data-testid="map-reach"] [data-testid="map-port-reach"]')
      await expect(rings.first(), 'the fleet in hand has cities to sail to').toBeVisible({ timeout: 120_000 })
      const marked = await rings.evaluateAll((els) => els.map((e) => e.getAttribute('data-reach-port') ?? ''))
      expect(marked.length).toBeGreaterThan(0)
      // every ring stands on a drawn city, and never on the fleet's own harbour
      const drawn = await page.locator('[data-testid="map-ports"] > g[data-port-code]').evaluateAll((els) => els.map((e) => e.getAttribute('data-port-code') ?? ''))
      for (const code of marked) expect(drawn, `${code} is a drawn city`).toContain(code)
      const hq = await page.locator('[data-testid="map-ports"] > g[data-port-hq="1"]').getAttribute('data-port-code')
      expect(marked, 'her own harbour is where she is, not a place to go').not.toContain(hq)
      // the ring is green and takes no press: the city's own group answers it
      expect(await rings.first().evaluate((e) => getComputedStyle(e).stroke), 'a ring is not brass').not.toBe(await page.locator('[data-testid="map-port-hq"] circle').last().evaluate((e) => getComputedStyle(e).stroke))
      expect(await rings.first().evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none')
      // nothing scrolls sideways
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    })
  })
}
