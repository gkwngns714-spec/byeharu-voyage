import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { shown } from '../src/app/launchList'
import { hiddenAtLaunch } from './launchList.fixture'

hiddenAtLaunch('plates')  // the plates and a berth's fold are hidden at launch (UX plan 2026-12-15, slice B6)

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ IS A PLACE (2026-12-03, docs/design/renewal-2026-12-03/b-port.md; the owner's UI laws)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// HQ is the city's quay drawn (its doors the city's places, each with a brass plate and one figure; her fleets moored at the jetty, a
// fleet her ships together at one berth), the desk under it (the hero figure, her fleets' rows, her rank) and ONE paper (My route:
// her week's route, one row a fleet, and its Plan; owner row 411 took Best move away). Measured on a new company at Lisbon, at 390 x 844 and 1440 x 731:
//   1. A PRESS ONLY SELECTS: a door pressed opens its fold DIRECTLY UNDER THE PICTURE and the door does not move; nothing scrolls.
//   2. ONE STEP ON THE HISTORY: a fold puts one entry; Back closes it (and leaves HQ where it was); the door pressed again closes it.
//   3. NO DRAWER: the City hall's Investors unfold in place, and Back closes them first.
//   4. A NEW COMPANY NEVER OPENS ON EMPTY BOXES: the paper stands with her fleet's row and its Plan; no "Board off".
//   5. AN IDLE FLEET'S FOLD OFFERS PLAN WEEK (no best sale: the game never gives the answer).
//   6. NOTHING SCROLLS SIDEWAYS, and the picture has its five plates and a fleet drawn as her ships (FleetPicture).

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 731 },
] as const

const top = (page: Page, id: string) => page.getByTestId(id).evaluate((el) => el.getBoundingClientRect().top)
const scrollTop = (page: Page) => page.getByTestId('city-page').evaluate((el) => Math.round(el.scrollTop))
const sideways = (page: Page) =>
  page.evaluate(() => {
    if (document.documentElement.scrollWidth > innerWidth) return 'document'
    const out = [...document.querySelectorAll('[data-testid="city-page"] *')].find((e) => {
      if (e.closest('svg')) return false
      const r = e.getBoundingClientRect()
      return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1)
    })
    return out ? `${out.tagName}.${out.getAttribute('data-testid') ?? ''}` : null
  })

async function openHq(page: Page, glass: { width: number; height: number }) {
  await page.setViewportSize(glass)
  await page.goto('city')
  await ready(page)
  await expect(page.getByTestId('city-picture')).toBeVisible()
  // the paper settles (her fleets' rows on My route), and the page stops moving
  await expect(page.getByTestId('hq-route-fleets')).toBeVisible({ timeout: 120_000 })
  await page.waitForTimeout(1000)
}

for (const glass of SIZES) {
  test(`HQ is a place @${glass.width}: the quay, a door's fold in place under the picture, one history step, Back and the door close it`, async ({ page, request, baseURL }) => {
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    test.setTimeout(600_000)
    await openHq(page, glass)

    // the picture: five doors, each a plate with its word and one figure; her fleet moored as her ships
    for (const door of ['hall', 'market', 'production', 'port', 'inn'].filter((d) => d !== 'hall' || shown('townHall'))) await expect(page.getByTestId(`city-building-${door}`)).toBeVisible()
    await expect(page.locator('[data-fleet-picture="quay"]').first()).toBeAttached()
    expect(await sideways(page), 'nothing scrolls sideways').toBeNull()

    // 4. the paper and her fleet's Plan; no developer word
    await expect(page.getByTestId('hq-route')).toBeVisible()
    await expect(page.getByTestId('hq-route-plan').first()).toBeVisible()
    await expect(page.getByTestId('city-page')).not.toContainText('Board off')

    // 1 + 2. a door: its fold stands under the picture, the door did not move, the page did not scroll, one step on the history
    const history0 = await page.evaluate(() => history.length)
    const door0 = await top(page, 'city-building-market')
    const scroll0 = await scrollTop(page)
    await page.getByTestId('city-building-market').click()
    const fold = page.getByTestId('hq-sheet-place')
    await expect(fold).toBeVisible()
    expect(await top(page, 'city-building-market'), 'the pressed door does not move').toBeCloseTo(door0, 0)
    expect(await scrollTop(page), 'nothing scrolls').toBe(scroll0)
    expect(await page.evaluate(() => history.length)).toBe(history0 + 1)
    const pictureFoot = await page.getByTestId('city-picture').evaluate((el) => el.getBoundingClientRect().bottom)
    const foldTop = await fold.evaluate((el) => el.getBoundingClientRect().top)
    expect(foldTop - pictureFoot, 'the fold stands directly under the picture').toBeLessThan(32)
    expect(foldTop - pictureFoot).toBeGreaterThanOrEqual(0)
    await expect(page.getByTestId('city-building-market')).toHaveAttribute('aria-pressed', 'true')
    expect(await sideways(page)).toBeNull()

    // the door pressed again closes it, and takes its step back
    await page.getByTestId('city-building-market').click()
    await expect(fold).toHaveCount(0)
    await expect.poll(() => page.evaluate(() => history.length === 0 || !(history.state as Record<string, unknown> | null)?.bvLayer)).toBe(true)

    // 3. the City hall: its Investors unfold in place (no drawer); Back closes them, then the hall, and HQ stays
    // (the hall's door is hidden at launch: UX plan s.7, town hall)
    if (shown('townHall')) {
    await page.getByTestId('city-building-hall').click()
    await expect(page.getByTestId('city-hall-panel')).toBeVisible()
    // the Investors, while the launch list shows investing (src/app/launchList.ts, owner row 410)
    if (shown('invest')) {
      await page.getByTestId('city-hall-investors').click()
      const investors = page.getByTestId('city-investors-drawer')
      await expect(investors).toBeVisible()
      expect(await investors.evaluate((el) => getComputedStyle(el).position), 'in the page, not fixed over it').not.toBe('fixed')
      await page.goBack()
      await expect(investors).toHaveCount(0)
      await expect(page.getByTestId('city-hall-panel')).toBeVisible()
    } else await expect(page.getByTestId('city-hall-investors')).toHaveCount(0)
    await page.goBack()
    await expect(page.getByTestId('hq-sheet-place')).toHaveCount(0)
    expect(new URL(page.url()).pathname).toMatch(/\/city$/)
    }
  })

  test(`HQ @${glass.width}: an idle fleet's fold offers Send, and her berth pressed again closes it`, async ({ page, request, baseURL }) => {
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    test.setTimeout(600_000)
    await openHq(page, glass)
    const berth = page.locator('[data-fleet-picture="quay"] button').first()
    await berth.click()
    // a new company's fleet lies idle at Lisbon: her fold (her sheet, or Assign where standing jobs are lit) has something to do
    const fold = page.locator('[data-detail-fold]').first()
    await expect(fold).toBeVisible()
    const send = page.getByTestId('hq-sheet-fleet-plan')
    const assign = page.getByTestId('hq-sheet-assign')
    await expect(send.or(assign).first()).toBeVisible({ timeout: 120_000 })
    expect(await sideways(page)).toBeNull()
    await berth.click()
    await expect(page.locator('[data-detail-fold]')).toHaveCount(0)
  })
}
