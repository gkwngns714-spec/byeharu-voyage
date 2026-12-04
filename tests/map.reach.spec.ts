import { test, expect } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { mapPortsOf } from '../src/chart'
import { openCities } from '../src/domain/passage'
import { haversineNm } from '../src/lib/geo'
import type { RouteLeg } from '../src/lib/rpc'
import { REAL_PORTS } from './mapWorld.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE CITIES SHE CAN SAIL TO IN ONE LEG ARE MARKED (the owner, 2026-12-01: "in map, i want to see the cities that i can go, marked in a
// different color", then: "the only city that i can go within the boundaries of navigation should show in color").
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//   (1) THE RULE, PURE: a city is ringed only when the server called its DIRECT leg open; a leg shut by length, with or without
//       harbours between, a sea, or stores is not.
//   (2) THE DATA: `mapPortsOf` carries `reach` onto exactly those ports.
//   (3) ON THE RUNNING GAME at 320, 390 and 1280: the fleet in hand has green rings in their own layer, none on its own harbour; no
//       ring stands beyond what a straight line could ever allow, and a harbour beyond that has none; and a ringed city, pressed and
//       Sent to from the map, is never refused for the length of the leg.

const leg = (to: string, shut: RouteLeg['shut'], via: string[] | null): RouteLeg => ({ from: 'LIS', to, nm: 100, days: 1, supplies: null, shut, via })
const refusal = (code: string) => ({ code, message: code, figures: {} }) as unknown as NonNullable<RouteLeg['shut']>

test('(1) only a leg the server called open is ringed: not one shut by length, even with harbours between', () => {
  const served = [
    leg('OPN', null, null),
    leg('FAR', refusal('E_LEG_TOO_FAR'), ['MID']),
    leg('STO', refusal('E_ENDURANCE'), ['MID', 'MI2']),
    leg('LOST', refusal('E_LEG_TOO_FAR'), null),
    leg('SEA', refusal('E_SEA_TITLE'), ['MID']),
  ]
  expect(openCities(served)).toEqual(['OPN'])
})

test('(2) `reach` rides on exactly the marked ports', () => {
  const ports = mapPortsOf(REAL_PORTS, null, null, new Set(['LIS', 'KOL']))
  expect(ports.filter((p) => p.reach).map((p) => p.code).sort()).toEqual(['KOL', 'LIS'])
  expect(mapPortsOf(REAL_PORTS).some((p) => p.reach)).toBe(false)
})

/** A straight line is the shortest way there is: a city farther off than the navigation of the first level carries her can never be ringed. */
const NAVIGATION_NM = 1700

for (const glass of [
  { tag: '320', width: 320, height: 640, touch: true },
  { tag: '390', width: 390, height: 844, touch: true },
  { tag: '1280', width: 1280, height: 800, touch: false },
]) {
  test.describe(`(3) the running game at ${glass.tag}`, () => {
    test.use({ viewport: { width: glass.width, height: glass.height }, hasTouch: glass.touch, locale: 'en-US' })
    test('the cities her fleet can sail to in one leg wear a green ring', async ({ page, request, baseURL }) => {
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
      const home = await page.locator('[data-testid="map-ports"] > g[data-port-hq="1"]').getAttribute('data-port-code')
      expect(marked, 'her own harbour is where she is, not a place to go').not.toContain(home)
      // THE LENGTH: none beyond what the straight line allows, and a harbour beyond it is not ringed
      const at = REAL_PORTS.find((p) => p.code === home)!
      const away = (code: string) => haversineNm(at, REAL_PORTS.find((p) => p.code === code)!)
      // (a harbour newer than the fixture, such as TEN, has no figure here: the fixture measures what it knows)
      for (const code of marked.filter((c) => REAL_PORTS.some((p) => p.code === c))) expect(away(code), `${code} is within one leg of ${home}`).toBeLessThanOrEqual(NAVIGATION_NM)
      const beyond = REAL_PORTS.filter((p) => p.kind === 'HARBOUR' && haversineNm(at, p) > NAVIGATION_NM).map((p) => p.code)
      expect(beyond.length, 'there are harbours beyond one leg').toBeGreaterThan(0)
      for (const code of beyond) expect(marked, `${code} is beyond one leg: no ring`).not.toContain(code)
      // the ring is green and takes no press: the city's own group answers it
      expect(await rings.first().evaluate((e) => getComputedStyle(e).stroke), 'a ring is not brass').not.toBe(await page.locator('[data-testid="map-port-hq"] circle').last().evaluate((e) => getComputedStyle(e).stroke))
      expect(await rings.first().evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none')
      // nothing scrolls sideways
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

      // SENT TO FROM THE MAP: press a ringed city (leftmost first, clear of the tray at the right edge), press Send fleet, and the
      // row is never refused for the length of the leg
      // on the chart's glass, and not under one of her fleets' plates (a press there is hers)
      const chartBox = (await page.getByTestId('map-chart').boundingBox())!
      const boxes = await rings.evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect()
          const x = r.x + r.width / 2
          const y = r.y + r.height / 2
          return { x, y, plate: document.elementFromPoint(x, y)?.closest('[data-fleet-plate]') != null }
        }),
      )
      const inView = boxes
        .filter((b) => !b.plate && b.x > chartBox.x + 10 && b.x < chartBox.x + chartBox.width * 0.6 && b.y > chartBox.y + 20 && b.y < chartBox.y + chartBox.height - 20)
        .sort((a, b) => a.x - b.x)
        .slice(0, 2)
      expect(inView.length, 'a ringed city is on the glass to press').toBeGreaterThan(0)
      for (const b of inView) {
        await page.mouse.click(b.x, b.y)
        const tray = page.getByTestId('map-detail-tray')
        await expect(tray).toBeVisible()
        // a city pressed while the tray already stands at half has no `Send fleet` press: its fleets are open
        const row = page.getByTestId('map-send-row-head').first()
        await expect(row).toBeVisible()
        await expect(page.getByTestId('map-send-checking')).toHaveCount(0, { timeout: 120_000 })
        const said = await page.getByTestId('map-send-fleets').innerText()
        expect(said, 'a ringed city is never refused for the length of the leg').not.toMatch(/too far|carries you|navigation/i)
      }
    })
  })
}

