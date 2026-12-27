import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { SECOND_FLEET_SQL } from './twoFleets.fixture'
import { shown, type LaunchPart } from '../src/app/launchList'
import { rpcLabel, type RpcName } from '../src/lib/rpc/catalog'

// ═══════════════════════════════════════════════════════════════════════════════
// UX PLAN 2026-12-15, SLICE B1 "NAME EVERY PART AND HIDE IT" (docs/design/ux-review-2026-12-15/PLAN.md section 11)
// ═══════════════════════════════════════════════════════════════════════════════
// On the world with every production switch lit and two fleets, on a phone (390) and a desk (1440), walk the five screens (HQ, Trade,
// Cargo, Fleets, Map) and prove, for each launch-list name that is hidden:
//   · none of its doors' test ids is on the glass, and
//   · none of its reads was asked (the `[rpc]` line backend.ts prints per ask).
// A name that is shown (a `true` in src/app/launchList.ts) is not asked about: the row skips itself the day its part comes back.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

/** Each hidden part: the test ids of its doors, and the reads that must not be asked while it is hidden. */
const HIDDEN: readonly { part: LaunchPart; ids: readonly string[]; reads: readonly RpcName[] }[] = [
  // UX plan B4: the standing jobs' doors (Assign and its sheets, the route fold, the Map's Set route and route bar, the arrival Repeat, the launch offer)
  { part: 'jobs', ids: ['corp-worker-assign', 'hq-sheet-assign', 'hq-sheet-worker', 'hq-sheet-fleet-route', 'route-row', 'map-set-route', 'route-bar', 'arrival-repeat', 'launch-offer', 'away-best'], reads: [] },
  { part: 'answers', ids: ['price-row-best', 'price-row-profit', 'trade-no-gain', 'fleet-send-runs'], reads: [] },
  { part: 'insurance', ids: ['plan-insure', 'desk-insurance', 'map-send-insurance'], reads: ['worldInsurance'] },
  { part: 'bargain', ids: ['bargain', 'bargain-press'], reads: [] },
  { part: 'seaOrders', ids: ['storm-order', 'storm-ahead'], reads: ['worldSeaChoices', 'worldSeaOrders'] },
  { part: 'wreckDive', ids: ['wreck-ahead'], reads: ['worldWrecks'] },
  { part: 'townHall', ids: ['city-building-hall'], reads: ['worldTownHall'] },
  { part: 'room', ids: ['fleet-room-have', 'fleet-room-buy'], reads: [] },
  { part: 'shipStats', ids: ['ship-stats', 'fleet-total-attack'], reads: [] },
  { part: 'perHour', ids: ['hq-bridge', 'hq-bridge-rate', 'fleet-income-hour'], reads: [] },
  // UX plan B6: HQ is the week. The building plates, and HQ's old desk and books with the one read only they ask (the company's rate)
  { part: 'plates', ids: ['city-building-market', 'city-building-production', 'city-building-port', 'city-building-inn', 'city-face-panel'], reads: [] },
  { part: 'hqBooks', ids: ['hq-desk', 'hq-company', 'corp-workers', 'corp-warehouse', 'corp-ledger', 'hq-away', 'hq-city-switch', 'city-office'], reads: ['worldCompanyRate'] },
  { part: 'skills', ids: ['buy-ship-skills'], reads: ['worldSkills'] },
  { part: 'events', ids: ['world-events', 'world-event'], reads: ['worldWorldEvents'] },
  { part: 'fog', ids: [], reads: ['worldChart'] },
  { part: 'levels', ids: ['reputation'], reads: ['worldLevels'] },
  // a good's level (0479): the row's ring, the tray's line, the line of a level won, her specialty on Account, and the one read they share
  { part: 'mastery', ids: ['good-mastery', 'good-tray-mastery', 'mastery-up', 'mastery-toast', 'house-specialty'], reads: ['worldGoodsMastery'] },
  // Trade's third face, Jobs (0598): its tab, its rows, the Deliver strip on Sell, and the board's read
  { part: 'shipJobs', ids: ['trade-face-jobs', 'jobs-face', 'job-row', 'jobs-here'], reads: ['worldContracts'] },
  // `land`: world.land is NOT listed. Cargo's Bring home and HQ's Storage bar take the HOME CITY from it (live/useBringHome.ts useHomeCode,
  // corp/workerRows.ts useCorpLand): the one read that names it, and Bring home (owner row 408) is not hidden.
  { part: 'combat', ids: [], reads: ['worldFights'] },
  { part: 'armadas', ids: [], reads: ['worldArmadas'] },
  { part: 'rank', ids: ['hq-rank-block'], reads: ['worldNationRace'] },
  { part: 'otherShips', ids: [], reads: ['worldPortMerchants'] },  // the roster (world.sea_roster) stays asked: the ships stay drawn, only their sheets are hidden
  { part: 'mapTools', ids: ['map-layer-filter', 'map-layer-menu', 'map-pointer-coords', 'map-minimap', 'map-minimap-tab'], reads: [] },
]

const labelOf = (name: RpcName) => rpcLabel(name).replace(/\(.*$/, '')

async function wrapRpcLog(page: Page) {
  await page.addInitScript(() => {
    const log: string[] = []
    const debug = console.debug.bind(console)
    console.debug = (...args: unknown[]) => {
      if (args[0] === '[rpc]' && typeof args[1] === 'string') log.push(args[1].replace(/\(.*$/, ''))
      debug(...args)
    }
    ;(window as unknown as { __rpcLog: string[] }).__rpcLog = log
  })
}

for (const size of SIZES) {
  test(`hidden parts: no door and no read on the five screens at ${size.width}`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    const hidden = HIDDEN.filter((h) => !shown(h.part))
    test.skip(hidden.length === 0, 'every named part is shown')
    await page.setViewportSize(size)
    await wrapRpcLog(page)
    await serveHqLit(page, { jobs: true, race: true, also: { name: 'two-fleets', sql: SECOND_FLEET_SQL } })
    await page.goto('city')
    await ready(page)

    const doors: string[] = []
    const words: string[] = []
    const seen = async (where: string) => {
      // one word per thing (PLAN section 9): a fleet gets a route by Send, never by these
      if (!shown('jobs')) {
        const said = (await page.locator('body').innerText()).match(/\b(Assign|Plan week|Set route|Send fleet|Sail here)\b/g)
        if (said) words.push(`${said.join(', ')} on ${where}`)
      }
      for (const h of hidden) {
        for (const id of h.ids) {
          if ((await page.getByTestId(id).count()) > 0) doors.push(`${h.part}: ${id} on ${where}`)
        }
      }
    }
    const go = async (path: string, marker: string) => {
      await page.getByTestId('nav-bar').getByTestId(`nav-cell-${path}`).click()
      await expect(page.getByTestId(marker).first()).toBeVisible({ timeout: 120_000 })
      await page.waitForTimeout(3_000)
      await seen(path)
    }
    await seen('/city')
    await go('/command', 'desk-trade')
    await go('/cargo', 'cargo')
    await go('/fleets', 'fleets')
    await go('/map', 'map-chart')
    await go('/city', 'hq-week')

    expect(doors, 'a hidden part still has a door on the glass').toEqual([])
    expect(words, 'a word of a hidden send door is on the glass').toEqual([])
    const asked = await page.evaluate(() => (window as unknown as { __rpcLog: string[] }).__rpcLog)
    const wrong = hidden.flatMap((h) => h.reads.filter((r) => asked.includes(labelOf(r))).map((r) => `${h.part}: ${labelOf(r)}`))
    expect(wrong, 'a hidden part still asks its read').toEqual([])
  })
}
