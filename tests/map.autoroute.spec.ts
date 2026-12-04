import { test, expect, type Page } from '@playwright/test'
import { passageLines, passageOf, shutByReach, type PlanLeg } from '../src/domain/passage'
import type { RouteLeg } from '../src/lib/rpc'
import { ready, reachable, WORLD_BOOT_MS } from './appReady.fixture'
import { koreanDescribe } from './korean.paused'
import { serveSteadySea, STEADY_TIME_COMPRESSION, STORM_SCENE } from './steadySea.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A FAR CITY IS SENT IN ONE PRESS — the owner, 2026-11-13:
//
//   "when moving to a city, anywhere, far away, it says navigation restriction. i want the game to calculate which
//    cities to cross automatically, and just tell me the final time, price reaching the destination when pressed
//    send fleet."
//
// Before: the Map's place tray dry-ran ONE SAIL to the tapped city, and a city past one leg of her navigation ended the
// row at the server's refusal ("that leg is 9240 nm and your navigation carries you 1700 nm"). Now the one passage
// planner (src/domain/passage/chain.ts, src/live/passagePlan.ts) asks the server for the harbours between, has every
// leg judged, and the row says the whole trip's days (with the real wait) and what its supplies cost; Send queues every
// SAIL at once. Her navigation still bounds each leg: only a city no chain reaches keeps a refusal, and it says why.
//
//   1. PURE: the planner's reading of the server's answer — totals summed, shut at the first shut leg, one SAIL a leg.
//   2. DRIVEN, 390 px, English: a far city's row names its stops, a time and a price (Supplies, Wages and Dock fee, each
//      its own figure as Trade names them, and their Total; world.trip_cost, 0360); ONE press sends her, and she is under
//      way TO THAT CITY (which she can only be if every SAIL of the chain is queued behind the leg she is on). THEN THE
//      TRIP IS WAITED OUT (about eight minutes): she arrives within a stated tolerance of the time shown, and the purse
//      fell by the supplies and dock fees shown. THE WORLD OF THIS DRIVE IS tests/steadySea.fixture.ts: the built image with no
//      weather on any day (hazard_p_max 0) and the clock at 960 through its one door (public.clock_set), so the trip sailed is the
//      trip quoted and the wait is a fifth of the shipped clock's 37 minutes. A storm on a leg (36 sim-hours, which no quote can
//      know) made this drive red on main, run 45402237343; STEADY_SEA_STORM=1 puts one back on the first leg and shows it. A trip with nonzero supplies, dock fees and port time is sailed on the
//      server in scripts/db/proofs/62_trip_cost.sql, where the economy can be closed for one transaction.
//   3. DRIVEN, 320 px, Korean: the same row holds the glass (no sideways scroll), and a city no chain reaches says so.
//
// The browser half drives the real game (PGlite, the whole chain); it SKIPS with a reason when nothing is served.
// Run it: npm run build && npx vite preview --port 4173, then `npx playwright test map.autoroute.spec.ts`.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const leg = (from: string | null, to: string): PlanLeg => ({ from, to, path: [[0, 0], [1, 1]], nm: 60 })
const served = (to: string, days: number, cost: number, shut: RouteLeg['shut'] = null, via: string[] | null = null): RouteLeg => ({
  from: null,
  to,
  nm: days * 100,
  days,
  supplies: { days, cost, fits: true },
  shut,
  via,
})

test.describe('the passage planner reads the server’s answer', () => {
  test('an open chain: the days and the supplies of every leg are summed, the stops are the harbours between', () => {
    const legs = [leg('LIS', 'ALG'), leg('ALG', 'HER'), leg('HER', 'IST')]
    const plan = passageOf(legs, [served('ALG', 1.5, 10), served('HER', 2.25, 0), served('IST', 1, 32)])
    expect(plan).toEqual({ kind: 'open', stops: ['ALG', 'HER'], legs, days: 4.75, cost: 42, trip: null })
    if (plan?.kind !== 'open') throw new Error('unreachable')
    expect(passageLines(plan).map((l) => l.text)).toEqual(['SAIL ALG', 'SAIL HER', 'SAIL IST'])
    expect(passageLines(plan).every((l) => Array.isArray(l.path))).toBe(true)
  })

  test('one leg within reach is a plan with no stops', () => {
    expect(passageOf([leg('LIS', 'CAD')], [served('CAD', 0.7, 3)])).toMatchObject({ kind: 'open', stops: [], days: 0.7, cost: 3 })
  })

  test('a leg the server calls shut shuts the plan at that leg, and "no stops" is said only of a whole way with none served', () => {
    const far = { code: 'E_LEG_TOO_FAR', sentence: 'too far' }
    expect(passageOf([leg('LIS', 'CLL')], [served('CLL', 25, 0, far)])).toMatchObject({ kind: 'shut', to: 'CLL', noStops: true, refusal: far })
    expect(passageOf([leg('LIS', 'IST')], [served('IST', 5, 0, far, ['ALG'])])).toMatchObject({ kind: 'shut', noStops: false })
    expect(passageOf([leg('LIS', 'ALG'), leg('ALG', 'IST')], [served('ALG', 1, 0), served('IST', 4, 0, far)])).toMatchObject({
      kind: 'shut',
      from: 'ALG',
      to: 'IST',
      noStops: false,
    })
    expect(passageOf([leg('LIS', 'SEA')], [served('SEA', 1, 0, { code: 'E_SEA_CLOSED', sentence: 'shut' })])).toMatchObject({ kind: 'shut', noStops: false })
  })

  test('an answer that does not match the question is no plan, and only length and stores are opened by a call on the way', () => {
    expect(passageOf([leg('LIS', 'ALG'), leg('ALG', 'IST')], [served('ALG', 1, 0)])).toBeNull()
    expect(passageOf([], [])).toBeNull()
    expect(['E_LEG_TOO_FAR', 'E_ENDURANCE', 'E_SEA_CLOSED', 'E_CREW_SHORT', null].map(shutByReach)).toEqual([true, true, false, false, false])
  })
})

// ── THE DRIVE ────────────────────────────────────────────────────────────────────────────────────

async function openWorldChart(page: Page) {
  await page.goto('map')
  await ready(page)
  await page.waitForSelector('[data-testid="map-ports"] > g', { timeout: WORLD_BOOT_MS })
  // draw the chart back to the whole world, so a far harbour is on the glass
  const chart = (await page.getByTestId('map-chart').boundingBox())!
  for (let i = 0; i < 6; i++) {
    await page.mouse.move(chart.x + chart.width / 2, chart.y + chart.height / 2)
    await page.mouse.wheel(0, 900)
    await page.waitForTimeout(700)
  }
}

/** Her mark's middle, on the glass; null while she is not drawn there (a harbour off the glass is not drawn: chartModel.ts portMarks). */
function markOnGlass(page: Page, code: string): Promise<{ x: number; y: number; cx: number; cy: number } | null> {
  return page.evaluate((c) => {
    const glass = document.querySelector('[data-testid="map-chart"]')!.getBoundingClientRect()
    for (const g of document.querySelectorAll(`[data-port-code="${c}"]`)) {
      const r = g.getBoundingClientRect()
      const x = r.x + r.width / 2
      const y = r.y + r.height / 2
      if (r.width > 0 && x > glass.x && x < glass.right && y > glass.y && y < glass.bottom) return { x, y, cx: glass.x + glass.width / 2, cy: glass.y + glass.height / 2 }
    }
    return null
  }, code)
}

async function drag(page: Page, from: { x: number; y: number }, by: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= 10; i++) await page.mouse.move(from.x + (by.x * i) / 10, from.y + (by.y * i) / 10)
  await page.mouse.up()
}

/** Tap the harbour's mark, press Send fleet, and wait for the first row's verdict. A PORTRAIT GLASS does not hold the whole world
 *  (chartView.ts maxSpanX, #664: its loosest view covers its height, the rest is a pan away), so a harbour not on the glass is
 *  brought onto it first: the chart is dragged sideways (the sheet wraps, so twelve half-glass drags go round the world), then her
 *  mark to the middle, clear of the zoom column. */
async function askCity(page: Page, code: string): Promise<boolean> {
  let at = await markOnGlass(page, code)
  if (!at) {
    const chart = (await page.getByTestId('map-chart').boundingBox())!
    for (let i = 0; !at && i < 12; i++) {
      await drag(page, { x: chart.x + chart.width * 0.2, y: chart.y + chart.height / 2 }, { x: chart.width * 0.5, y: 0 })
      await page.waitForTimeout(400)
      at = await markOnGlass(page, code)
    }
    if (!at) return false
    await drag(page, { x: at.cx, y: at.cy }, { x: at.cx - at.x, y: at.cy - at.y })
    await page.waitForTimeout(400)
    at = await markOnGlass(page, code)
    if (!at) return false
  }
  // HER FLEET'S PLATE stands over her harbour and its neighbours (FleetPlates.tsx): a mark under a plate is zoomed in on until
  // the press lands on the chart, as a player's would.
  for (let i = 0; i < 5 && !(await onChart(page, at)); i++) {
    await page.mouse.move(at.x, at.y)
    await page.mouse.wheel(0, -500)
    await page.waitForTimeout(700)
    const next = await markOnGlass(page, code)
    if (!next) return false
    at = next
  }
  await page.mouse.click(at.x, at.y)
  const tray = page.getByTestId('map-detail-tray')
  if (!(await tray.isVisible().catch(() => false))) return false
  // the order for a harbour (a press that found her fleet opens her panel, which is no order)
  if ((await page.getByTestId('map-place-name').count()) === 0) return false
  await expect(page.getByTestId('map-send-row').first()).toBeVisible()
  // the verdict: a passage, or a refusal — the cold first check compiles every plan under the verb (map.sendfleet.spec.ts)
  await expect(page.locator('[data-testid="map-send-passage"], [data-testid="map-send-refusal"]').first()).toBeVisible({ timeout: 180_000 })
  return true
}

/** The press at this point lands on the chart itself (no plate, no control over it). */
function onChart(page: Page, at: { x: number; y: number }): Promise<boolean> {
  return page.evaluate((p) => {
    const hit = document.elementFromPoint(p.x, p.y)
    return !!hit && !!hit.closest('[data-testid="map-chart"]') && !hit.closest('[data-fleet-plate], button')
  }, at)
}

async function closeTray(page: Page) {
  await page.goBack() // the order has no ✕: Back closes what was chosen
  await expect(page.getByTestId('map-detail-tray')).toHaveCount(0)
}

/** The first of these cities whose row is a chain (harbours between); the tray is left open on it. */
async function findChain(page: Page, codes: readonly string[]): Promise<string | null> {
  for (const code of codes) {
    if (!(await askCity(page, code))) continue
    if ((await page.getByTestId('map-send-via').count()) > 0) return code
    await closeTray(page)
  }
  return null
}

/** Cities one leg cannot reach from Lisbon at Navigation 1 (1,700 nm), THE NEAREST FIRST: the trip that is waited out is the
 *  shortest chained trip there is (Lübeck 1,732 nm, Dubrovnik 1,748, Heraklion 1,799), so the one drive that sails to the end
 *  costs the suite as little as a chained trip can. The farther ones stand behind them if the world's reach ever grows. */
const FAR = ['LUB', 'DBR', 'HER', 'IST', 'HAV', 'ALE', 'KOC']
/** Past every chain from Lisbon at Navigation 1: the Pacific coast of the Americas, Hawaii. */
const NO_WAY = ['CLL', 'ACA', 'HNL'
]

test.describe('a far city, driven on a phone (390 px, English)', () => {
  test.use({ viewport: { width: 390, height: 844 }, locale: 'en-US' })
  test.setTimeout(1_800_000)

  test('the row says the stops, the whole time and the price; one press sends her there, and she arrives when and for what it said',async ({ page, request, baseURL }) => {
    const began = Date.now()
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run build && npm run preview\` and re-run`)
    // THE STEADY SEA, AT 960 (tests/steadySea.fixture.ts): no storm or calm lengthens a leg, and a voyage-day is 90 real seconds
    await serveSteadySea(page)
    await openWorldChart(page)
    const far = await findChain(page, FAR)
    expect(far, `none of ${FAR.join(' ')} is reached through harbours between — the far send is not planned`).not.toBeNull()
    const city = (await page.getByTestId('map-place-name').innerText()).split('\n')[0].trim()

    const row = page.getByTestId('map-send-row').first()
    // NO REFUSAL: the leg her navigation cannot make in one go is not the row's answer any more
    await expect(row.getByTestId('map-send-refusal')).toHaveCount(0)
    await expect(row.getByTestId('map-send-no-way')).toHaveCount(0)
    // THE STOPS, small, by name
    const via = row.getByTestId('map-send-via')
    const stops = ((await via.getAttribute('data-stops')) ?? '').split(' ').filter(Boolean)
    expect(stops.length, 'a chain names at least one harbour between').toBeGreaterThanOrEqual(1)
    await expect(via).toHaveText(/^via \S/)
    // THE FINAL TIME: voyage-days with the real wait beside them, as the app prints a trip's days
    // THE TIME is the order's figure (2026-12-03, the renewal): the real wait, a figure and no sentence
    await expect(page.getByTestId('map-send-passage')).toHaveText(/^\d+(s|m|h)/)
    // THE PRICE, SEPARATELY (the owner: "add wages and dock fees to the price too", "but separately"): Supplies, Wages and
    // Dock fee, named as Trade's Sail & sell names them and in its order, each the server's figure (world.trip_cost, 0360),
    // and their Total, which is their sum
    // and their Total, which is their sum: the order's Cost figure (2026-12-03)
    const costs = row.getByTestId('map-send-costs')
    await expect(costs.locator('> span')).toHaveText([/^Supplies /, /^Wages /, /^Dock fee /])
    const amount = async (id: string) => Number(await row.getByTestId(`map-send-cost-${id}`).getAttribute('data-amount'))
    const price = {
      supplies: await amount('supplies'),
      wages: await amount('wages'),
      dock: await amount('dock'),
      total: Number(await page.getByTestId('map-order-cost').getAttribute('data-amount')),
    }
    for (const [k, v] of Object.entries(price)) expect(Number.isFinite(v) && v >= 0, `${k} is not a figure: ${v}`).toBe(true)
    expect(price.total, 'the Total is not Supplies + Wages + Dock fee').toBe(price.supplies + price.wages + price.dock)
    expect(price.wages, 'days at sea with a crew aboard owe wages').toBeGreaterThan(0)
    // THE TIME SHOWN, as the real wait the app prints beside the days (the calls on the way counted, 0360)
    const shownMs = Number(await page.getByTestId('map-send-passage').getAttribute('data-real-ms'))
    expect(shownMs).toBeGreaterThan(60_000)
    // The shortest chained trip is ~37 real minutes at the shipped clock (0413) and a fifth of that at this world's 960
    // (`STEADY_TIME_COMPRESSION`); the figure is the server's either way. The test's clock is what it has run so far, the wait for
    // her arrival below, and five minutes for the rest.
    expect(shownMs, `the row's real time is not a trip at ${STEADY_TIME_COMPRESSION}: the steady world was not the one served`).toBeLessThan(900_000)
    test.setTimeout(Math.max(test.info().timeout, Date.now() - began + shownMs * 1.15 + 120_000 + 300_000))
    const purse = async () => Number((await page.getByTestId('purse').innerText()).replace(/[^\d.-]/g, ''))
    const purseBefore = await purse()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the tray scrolls sideways at 390').toBe(true)
    await page.screenshot({ path: 'test-results/auto-route-390-row.png' })

    // ONE PRESS: pick her, Send
    await page.getByTestId('map-send-row-head').first().click()
    const send = page.getByTestId('map-send-ratio-send')
    await expect(send).toBeEnabled()
    await send.click()
    const sentAt = Date.now()
    // SHE IS UNDER WAY TO THE CITY, not to the first harbour between: the leg she is on ends at a stop, so the row can
    // only say this when every SAIL of the chain is queued behind it (sendRules.ts `standingOf` reads `boundFor`).
    const note = page.getByTestId('map-send-row-note').first()
    await expect(note).toHaveText('Under way', { timeout: 60_000 })
    expect(city.length, 'the order names no city').toBeGreaterThan(0)
    await expect(page.getByTestId('map-send-issue-refusal')).toHaveCount(0)
    await page.screenshot({ path: 'test-results/auto-route-390-sent.png' })

    // ── THE WHOLE TRIP, WAITED OUT: the time and the price shown against what the world really did ──
    // She arrives when her row reads "here" (every SAIL of the chain ran with no second press).
    // TOLERANCE, STATED. Early: 10 s (the figure is rounded to 0.01 day, under a second here; the rest is this drive's
    // own clock). Late: the larger of 45 s and 15 %. In this tab an arrival is settled by the next read of the world
    // (every few seconds) and the next SAIL leaves at that read, a few seconds a call; prod's arrivals job runs every
    // second (0242). A SEA DELAY (a calm or a storm lengthens a leg; the figure cannot know it) lands past that bound:
    // the drive then fails and names it, so a delay is never read as a pass and never silently skipped. THIS WORLD HAS NONE
    // (steadySea.fixture.ts), so a late arrival here is the game's own; the storm scene (STEADY_SEA_STORM=1) is the one exception,
    // and it is meant to fail here.
    if (STORM_SCENE) console.log('auto-route drive: THE STORM SCENE, one storm on the first leg; a late arrival is expected')
    await expect(note, 'she did not arrive at the far city on one press').toHaveText('Here', { timeout: shownMs * 1.15 + 120_000 })
    const tookMs = Date.now() - sentAt
    const late = Math.max(45_000, shownMs * 0.15)
    expect(tookMs, `she arrived ${Math.round((shownMs - tookMs) / 1000)} s before the time shown`).toBeGreaterThan(shownMs - 10_000)
    expect(
      tookMs,
      `she arrived ${Math.round((tookMs - shownMs) / 1000)} s after the time shown (${Math.round(shownMs / 1000)} s): a sea delay on a leg, or the calls on the way take longer than the server says`,
    ).toBeLessThan(shownMs + late)
    // THE PURSE: what left it is the supplies and the dock fees shown. Wages are OWED as she sails and paid out of her
    // next sale's profit (0128): a cost of the trip that the purse does not show at arrival.
    await expect.poll(purse, { timeout: 20_000 }).toBe(purseBefore - price.supplies - price.dock)
    console.log(`auto-route drive: shown ${Math.round(shownMs / 1000)} s, took ${Math.round(tookMs / 1000)} s; purse ${purseBefore} -> ${await purse()}; shown ${JSON.stringify(price)}`)
    await page.screenshot({ path: 'test-results/auto-route-390-arrived.png' })
  })
})

koreanDescribe('a far city and a city past every chain (320 px, Korean)', () => {
  test.use({ viewport: { width: 320, height: 640 }, locale: 'ko-KR' })
  test.setTimeout(900_000)

  test('the chained row holds the glass, and a city no chain reaches says why', async ({ page, request, baseURL }) => {
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run build && npm run preview\` and re-run`)
    await openWorldChart(page)
    const far = await findChain(page, FAR)
    expect(far, `none of ${FAR.join(' ')} is reached through harbours between`).not.toBeNull()
    const row = page.getByTestId('map-send-row').first()
    await expect(row.getByTestId('map-send-via')).toHaveText(/\S 경유$/)
    await expect(row.getByTestId('map-send-costs').locator('> span > span:first-child')).toHaveText(['보급', '급여', '입항료', '합계'])
    // each figure on ONE line, whole: nothing wraps inside a word or a number, nothing overlaps
    const lines = await row.getByTestId('map-send-costs').locator('> span').evaluateAll((es) =>
      es.map((e) => {
        const [a, b] = [e.children[0].getBoundingClientRect(), e.children[1].getBoundingClientRect()]
        const box = e.getBoundingClientRect()
        return { oneLine: a.height < 24 && b.height < 24, apart: a.right <= b.left, top: box.top, bottom: box.bottom }
      }),
    )
    expect(lines).toHaveLength(4)
    for (const [i, l] of lines.entries()) {
      expect(l.oneLine && l.apart, `cost line ${i} wraps or its label runs into its figure at 320`).toBe(true)
      if (i > 0) expect(l.top, `cost line ${i} overlaps the one above`).toBeGreaterThanOrEqual(lines[i - 1].bottom - 0.5)
    }
    await expect(row.getByTestId('map-send-passage')).toHaveText(/\d.* · \d/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the tray scrolls sideways at 320').toBe(true)
    // NAMES WHOLE: the stops line wraps, it is never cut
    expect(await row.getByTestId('map-send-via').evaluate((e) => e.scrollWidth <= e.clientWidth + 1), 'the stops are cut off').toBe(true)
    await page.screenshot({ path: 'test-results/auto-route-320-ko-row.png' })
    await closeTray(page)

    // NO CHAIN: the refusal stays, with the plain reason under it
    let dead: string | null = null
    for (const code of NO_WAY) {
      if (!(await askCity(page, code))) continue
      if ((await page.getByTestId('map-send-no-way').count()) > 0) {
        dead = code
        break
      }
      await closeTray(page)
    }
    expect(dead, `every one of ${NO_WAY.join(' ')} is reached — pick farther cities`).not.toBeNull()
    await expect(page.getByTestId('map-send-refusal').first()).toBeVisible()
    await expect(page.getByTestId('map-send-no-way').first()).toHaveText('도중 항구 없음.')
    await expect(page.getByTestId('map-send-via')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.screenshot({ path: 'test-results/auto-route-320-ko-no-way.png' })
  })
})
