/// <reference types="node" />
import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { buyHere, openGood, sellHere, toFace } from './deskMap.fixture'
import { SECOND_FLEET, serveTwoFleets } from './twoFleets.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE TRADE TAB: HER FLEETS, AND THE HARBOURS' PRICES (the owner, 2026-11-25, docs/design/owner-spec-2026-11-25.md, slice C1; redrawn
// 2026-12-03 by the port renewal, b-port.md):
//
//     "THE TRADE TAB is for ACTIVE TRADING. At the trade tab, it will show your FLEET name, and you can change your
//      FLEET by tapping the name to trade on different location per FLEET. In the trade tab there should be a map,
//      showing no NPCs but only locations, where you can click them for info – price info."
//
// The renewal (the owner, 2026-12-03: "change completely") drew Trade as the market of a place: her fleets are drawn on the desk (each a
// plate with her ships, FleetPicture), the harbours near her are chips that wrap, and a harbour pressed IS its prices: the goods of that
// harbour, priced, in the same place on the page. The map of places is gone from Trade (a route is drawn on the bill's small chart).
// Driven at 390 and 1440 (and 390 × 667, 1024 × 768) on the world with two fleets (tests/twoFleets.fixture.ts):
//   · her fleets stand on the desk, the one in hand lit; a press changes the fleet IN PLACE (same address, the desk does not move)
//     and the goods follow her (what is on board is hers);
//   · a harbour pressed shows its prices with ONE market read for the press; nothing moves by itself afterwards;
//   · Buy and Sell work where she lies; nothing scrolls sideways, every press is 44 px, every word is English.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** Where the screenshots go (a folder), when the run is asked for them. */
const SHOTS = process.env.TRADE_TAB_SHOTS ?? ''
const FLAGSHIP = 'Gaivota'
/** A place far enough from her harbour to stand alone on the whole-world map, named on it at both sizes. */
const FAR = 'CAD'
const NOT_ENGLISH = /[ㄱ-힝]/

const rect = async (l: Locator) => {
  const b = (await l.boundingBox())!
  return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }
}
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` })
}

/** The `[rpc]` debug lines (src/lib/rpc/backend.ts prints one per ask), stamped on the page's own clock. */
async function watchAsks(page: Page) {
  await page.evaluate(() => {
    const log: { at: number; label: string }[] = []
    const debug = console.debug.bind(console)
    console.debug = (...args: unknown[]) => {
      if (args[0] === '[rpc]' && typeof args[1] === 'string') log.push({ at: performance.now(), label: args[1].replace(/\(.*$/, '') })
      debug(...args)
    }
    ;(window as unknown as { __rpcLog: typeof log }).__rpcLog = log
  })
}
const mark = (page: Page) => page.evaluate(() => performance.now())
const asksSince = (page: Page, from: number) =>
  page.evaluate((a) => (window as unknown as { __rpcLog: { at: number; label: string }[] }).__rpcLog.filter((e) => e.at >= a).map((e) => e.label), from)

/** The fleet in hand is ONE chip or strip (fleet-head); with more than one it opens her fleets as rows under it, a row pressed chooses
 *  that fleet and folds the list again. */
const fleetHead = (page: Page) => page.getByTestId('fleet-head')
const fleetRow = (page: Page, name: string) => page.getByTestId('fleet-strip').getByTestId('fleet-row').filter({ hasText: name })
async function openFleets(page: Page) {
  if ((await page.getByTestId('fleet-strip').count()) === 0) await fleetHead(page).click()
  await expect(page.getByTestId('fleet-strip')).toBeVisible()
}
async function pickFleet(page: Page, name: string) {
  await openFleets(page)
  const row = fleetRow(page, name)
  expect((await rect(row)).h, `the fleet row "${name}" is under 44 px`).toBeGreaterThanOrEqual(44)
  await row.click()
  await expect(page.getByTestId('fleet-strip'), 'a fleet chosen folds the list').toHaveCount(0)
  await expect(fleetHead(page)).toContainText(name)
}

for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
  { width: 390, height: 667 },
  { width: 1024, height: 768 },
] as const) {
  test.describe(`the Trade tab at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, locale: 'en-US' })

    test('her fleets change the fleet in place; a harbour pressed is its prices, with one market read; buy and sell work', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`)
      await serveTwoFleets(page)
      await page.goto('command')
      await ready(page)
      await watchAsks(page)
      const face = page.getByTestId('desk-trade')
      const board = face.getByTestId('trade-board')
      await expect(board.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 120_000 })
      const home = (await board.getAttribute('data-city'))!

      // HER FLEET: one chip or strip, on the first screen, naming the fleet in hand; pressed it opens her fleets (two rows, the one in hand lit)
      await expect(fleetHead(page)).toContainText(FLAGSHIP)
      const headBox = await rect(fleetHead(page))
      expect(headBox.y + headBox.h, 'her fleet is not on the first screen').toBeLessThanOrEqual(size.height)
      expect(headBox.h, 'the fleet chip is under 44 px').toBeGreaterThanOrEqual(44)
      await openFleets(page)
      await expect(page.getByTestId('fleet-strip').getByTestId('fleet-row')).toHaveCount(2)
      await expect(fleetRow(page, FLAGSHIP)).toHaveAttribute('aria-pressed', 'true')
      for (const name of [FLAGSHIP, SECOND_FLEET]) expect((await rect(fleetRow(page, name))).h, `the fleet row "${name}" is under 44 px`).toBeGreaterThanOrEqual(44)
      await shot(page, `${size.width}${size.height < 800 ? `x${size.height}` : ''}-1-tab`)
      await fleetHead(page).click()
      await expect(page.getByTestId('fleet-strip')).toHaveCount(0)

      // BUY 1 where she lies (the plain Buy)
      const code = (await board.locator('[data-testid="trade-good"][data-buy]').first().getAttribute('data-good'))!
      await openGood(face, code, 'buy')
      await buyHere(page, code, 1)
      await expect(page.getByTestId('trade-toast')).toContainText(/^Bought 1 /, { timeout: 60_000 })
      // at the top, UNDER the top bar (its quest line included), never over its purse and clock (UX plan 2026-12-15, slice B7)
      const toastY = (await rect(page.getByTestId('trade-toast'))).y
      const barFoot = await page.getByTestId('top-bar').evaluate((e) => e.getBoundingClientRect().bottom)
      expect(toastY, 'the toast stands over the top bar').toBeGreaterThanOrEqual(barFoot)
      expect(toastY, 'the toast is not at the top').toBeLessThan(barFoot + 24)
      const mine = board.locator(`[data-testid="trade-good"][data-good="${code}"]`)
      await expect(mine).toHaveAttribute('data-units', '1', { timeout: 60_000 })

      // ANOTHER FLEET, IN PLACE: same address; her fleets, the chips and the goods' frame stand still; the goods follow her
      const address = page.url()
      await face.evaluate((e) => e.scrollTo(0, 0))
      const where = async () => ({ head: (await rect(fleetHead(page))).y, chips: await rect(page.getByTestId('city-chips')), board: (await rect(board)).y })
      const before = await where()
      await pickFleet(page, SECOND_FLEET)
      await expect(fleetHead(page)).toContainText(SECOND_FLEET)
      await expect(mine, 'the goods did not follow the fleet').toHaveAttribute('data-units', '0', { timeout: 60_000 })
      expect(page.url(), 'changing the fleet left the tab').toBe(address)
      expect(await where(), 'changing the fleet moved the desk').toEqual(before)
      await shot(page, `${size.width}${size.height < 800 ? `x${size.height}` : ''}-3-second-fleet`)
      // back to the fleet with the good aboard: Trade opens on her hold (UX plan 2026-12-15, slice B5: Sell with cargo), nothing moved
      await pickFleet(page, FLAGSHIP)
      await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'sell', { timeout: 60_000 })
      await expect(page.locator(`[data-testid="sell-line"][data-good="${code}"]`)).toHaveAttribute('data-units', '1', { timeout: 60_000 })
      expect(await where(), 'changing the fleet back moved the desk').toEqual(before)
      await toFace(face, 'buy')
      await expect(mine).toHaveAttribute('data-units', '1', { timeout: 60_000 })

      // A HARBOUR PRESSED IS ITS PRICES: its goods, priced, with one market read for the press
      const chips = await page.getByTestId('city-chip').evaluateAll((es) => es.map((e) => e.getAttribute('data-port') ?? ''))
      const far = chips.includes(FAR) ? FAR : chips[chips.length - 1]
      const from = await mark(page)
      await page.locator(`[data-testid="city-chip"][data-port="${far}"]`).click()
      await expect(board).toHaveAttribute('data-city', far)
      await expect(board).toHaveAttribute('data-docked', 'false')
      // the top bar still names where she LIES (review 2026-12-06, phone #6): a chip picks whose prices are shown, it does not move her
      await expect(page.getByTestId('trade-place')).toHaveAttribute('data-port', home)
      await expect(page.getByTestId('trade-place')).toHaveAttribute('data-state', 'docked')
      const goods = board.locator('[data-testid="trade-good"][data-buy]')
      await expect(goods.first()).toBeVisible({ timeout: 60_000 })
      const asked = await asksSince(page, from)
      const beats = asked.filter((l) => l === 'world.fleets').length
      expect(asked.filter((l) => l === 'world.market').length, `the press asked for the market more than once (${asked.join(' · ')})`).toBeLessThanOrEqual(1 + beats)
      expect(await goods.count()).toBeGreaterThan(2)
      for (const g of (await goods.all()).slice(0, 6)) {
        await expect(g).toContainText(/Buy\s*\d/)
        expect((await rect(g)).h, 'a good is under 44 px').toBeGreaterThanOrEqual(44)
      }
      expect(await face.innerText(), 'a word that is not English on the prices').not.toMatch(NOT_ENGLISH)
      expect(await noSideScroll(page), 'the page scrolls sideways with a harbour pressed').toBe(true)
      await shot(page, `${size.width}${size.height < 800 ? `x${size.height}` : ''}-5-prices`)

      // NOTHING MOVES BY ITSELF
      await page.waitForTimeout(1_500)
      const still = { chips: await rect(page.getByTestId('city-chips')), first: await rect(goods.first()) }
      await page.waitForTimeout(4_000)
      expect({ chips: await rect(page.getByTestId('city-chips')), first: await rect(goods.first()) }, 'the chips or the goods moved by themselves').toEqual(still)

      // HOME: Sell it back where she lies
      await page.locator(`[data-testid="city-chip"][data-port="${home}"]`).click()
      await expect(board).toHaveAttribute('data-city', home)
      await expect(board).toHaveAttribute('data-docked', 'true')
      await sellHere(page, code)
      await expect(page.getByTestId('trade-toast')).toContainText(/^Sold 1 /, { timeout: 60_000 })
      await expect(mine).toHaveAttribute('data-units', '0', { timeout: 60_000 })

      expect(await face.innerText(), 'a word that is not English on the Trade tab').not.toMatch(NOT_ENGLISH)
      expect(await noSideScroll(page), 'the Trade tab scrolls sideways').toBe(true)
      await shot(page, `${size.width}${size.height < 800 ? `x${size.height}` : ''}-7-sold`)
    })
  })
}

test.describe('the harbour chips at 390', () => {
  test.use({ viewport: { width: 390, height: 844 } })
  test('a second press on the harbour in hand is the same harbour', async ({ page, request, baseURL }) => {
    test.setTimeout(300_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.goto('command')
    await ready(page)
    const board = page.getByTestId('desk-trade').getByTestId('trade-board')
    const chips = await page.getByTestId('city-chip').evaluateAll((es) => es.map((e) => e.getAttribute('data-port') ?? ''))
    const far = chips.includes(FAR) ? FAR : chips[chips.length - 1]
    const chip = page.locator(`[data-testid="city-chip"][data-port="${far}"]`)
    for (let i = 0; i < 4; i++) {
      await chip.click()
      await expect(board, `press ${i + 1} on the same harbour named another`).toHaveAttribute('data-city', far)
      await expect(chip).toHaveAttribute('aria-pressed', 'true')
    }
  })
})
