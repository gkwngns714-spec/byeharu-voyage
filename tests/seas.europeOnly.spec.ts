// ONLY EUROPE FOR NOW (0541; owner 2026-12-02: "lets restrict the user access to only europe for now", "make boudaries according to sea",
// "and teleport all users to their home city capital"). The server says a sea beyond the boundary is closed with the figure `open_rung`
// (public.sea_refusal); every screen reads that one wall (lib/rpc/seaWall.ts) and prints "closed for now", never a level or a hull to reach for.
// The History line of a fleet brought home names her capital. The server's side is proof 247 and 0541's own probe. Its last part drives the running game (the local world) at 390 and 1280.

import { test, expect } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { seaWallAsks, seaWallWords } from '../src/components/ui/seaWallWords'
import { headline } from '../src/features/ledger/headline'
import { FACE_OF } from '../src/features/ledger/ledgerFigures'
import { readSeaWall, seaWallOf } from '../src/lib/rpc/seaWall'
import { shown } from '../src/app/launchList'

// what public.sea_judge serves for Africa to a level-11 company with a strong hull (her own figures laid on by the judge)
const BEYOND = {
  zone: 'NOR-MAC', zone_name: 'Canary waters', needs_title: 2, title: 11, needs_wave: 10, wave: 30,
  short_title: false, short_wave: false, open_rung: 1,
}
// what it serves for the Western Ocean lit at the knob 8 (no boundary): her level is short
const SHORT = { zone: 'NOR-MID', zone_name: 'The Western Ocean', needs_title: 3, title: 1, needs_wave: 30, wave: 12, short_title: true, short_wave: true }

test('a sea beyond the boundary is closed for now, whatever she holds: no level or hull is named', () => {
  const wall = readSeaWall(BEYOND)
  expect(wall?.closedForNow).toBe(true)
  expect(seaWallWords('en', wall!)).toBe('Canary waters closed for now')
  expect(seaWallAsks('en', wall!)).toBe('')
  // the same wall off a refused order's envelope
  expect(seaWallOf({ code: 'E_SEA_CLOSED', figures: BEYOND })?.closedForNow).toBe(true)
})

test('a sea that asks a level or a hull still says what is short (the boundary changes nothing inside it)', () => {
  const wall = readSeaWall(SHORT)
  expect(wall?.closedForNow).toBe(false)
  expect(seaWallWords('en', wall!).replace(/[\u00a0\u202f]/g, ' ')).toBe('The Western Ocean closed · Title 1 / 3 · Wave resistance 12 / 30 · Trading & Exploration 3 · fit planking')
})

test('a fleet brought home says where, on the voyage face', () => {
  const line = headline({ id: 'e', kind: 'BROUGHT_HOME', payload: { fleet: 'Gaivota', from: 'ACA', to: 'LIS', state: 'port' }, created_at: '2026-12-02T00:00:00Z' } as never,
    (c) => ({ LIS: 'Lisbon', ACA: 'Acapulco' })[c] ?? c)
  expect(line).toBe('Gaivota brought home to Lisbon.')
  expect(FACE_OF.BROUGHT_HOME).toBe('voyage')
})

// ON THE RUNNING GAME (the local world: the chain to 0541, the switch dark, the boundary lit), at 390 and 1280: the Seas page says Africa is closed for
// now and Biscay is open; the Map rings Tangier (Europe, one leg from Lisbon) and not Las Palmas (Africa's waters, one leg too); nothing scrolls sideways.
for (const glass of [
  { tag: '390', width: 390, height: 844, touch: true },
  { tag: '1280', width: 1280, height: 800, touch: false },
]) {
  test.describe(`the running game at ${glass.tag}`, () => {
    test.use({ viewport: { width: glass.width, height: glass.height }, hasTouch: glass.touch, locale: 'en-US' })
    test('the seas beyond Europe are closed for now, on the Seas page and on the map', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      test.setTimeout(420_000)
      // the Seas page is the Codex's, hidden at launch (src/app/launchList.ts, owner row 410)
      if (shown('codex')) {
        await page.goto('compendium')
        await ready(page)
        await page.getByRole('tab', { name: /^Seas/i }).first().click()
        const africa = page.locator('[data-testid="sea-row"][data-sea="NOR-MAC"]')
        await expect(africa).toHaveAttribute('data-open', 'no', { timeout: 60_000 })
        await expect(africa.getByTestId('sea-row-why')).toHaveText('Closed for now')
        await expect(page.locator('[data-testid="sea-row"][data-sea="BAY"]')).toHaveAttribute('data-open', 'yes')
        await expect(page.locator('[data-testid="sea-row"][data-sea="BAY"]').getByTestId('sea-row-why')).toHaveCount(0)
        await africa.scrollIntoViewIfNeeded()
        await page.screenshot({ path: `test-results/europe-only-${glass.tag}-seas.png` })
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
      }

      await page.goto('map')
      await ready(page)
      await page.waitForSelector('[data-testid="map-ports"] > g')
      const rings = page.locator('[data-testid="map-reach"] [data-testid="map-port-reach"]')
      await expect(rings.first(), 'the fleet in hand has cities to sail to').toBeVisible({ timeout: 120_000 })
      const marked = await rings.evaluateAll((els) => els.map((e) => e.getAttribute('data-reach-port') ?? ''))
      expect(marked, 'Tangier, in Europe, one leg from Lisbon').toContain('TAN')
      expect(marked, 'Las Palmas lies in Africa\'s waters').not.toContain('LPA')
      await page.screenshot({ path: `test-results/europe-only-${glass.tag}-map.png` })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    })
  })
}
