import { test, expect, type Page } from '@playwright/test'
import { ready, reachable, WORLD_BOOT_MS } from './appReady.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// THE LAUNCH LIST (owner row 410): this file is about a part hidden at launch; it runs again the day the part is shown.
hiddenAtLaunch('requests')

/** THE QUAY'S BOARD (src/live/PortTrade.tsx), on its Requests face: since the Office went (renewal slice 3, 2026-12-05) it stands only
 *  in HQ's requests sheet (src/app/HqSheet.tsx), for a fleet lying at a city. The Trade desk names both (its board's city, its fleet
 *  head); the route then changes in place, as HQ's link does. */
async function openQuayBoard(page: Page): Promise<void> {
  const board = page.getByTestId('trade-board').first()
  await expect(board, 'the fleet in hand is not docked').toHaveAttribute('data-docked', 'true', { timeout: WORLD_BOOT_MS })
  const at = await board.getAttribute('data-city')
  const fleet = await page.getByTestId('fleet-head').first().getAttribute('data-fleet')
  expect(at && fleet, 'the desk names no city or no fleet').toBeTruthy()
  await page.evaluate(({ at, fleet }) => {
    history.pushState({}, '', `${location.pathname.replace(/\/[^/]*$/, '')}/city?sheet=requests&at=${at}&fleet=${fleet}`)
    dispatchEvent(new PopStateEvent('popstate'))
  }, { at: at!, fleet: fleet! })
  await expect(page.getByTestId('hq-sheet-requests')).toBeVisible({ timeout: WORLD_BOOT_MS })
}


// ═══════════════════════════════════════════════════════════════════════════════════════════════
// "REQUESTS" MEANT TWO THINGS (remaster S7, 2026-11-11; owner rows 279, 293)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// Trade > City > Requests drew the harbour's delivery jobs; HQ > Market > Requests drew only the
// player's OWN request, so a new player never found the jobs. Now the HQ tab and the Map's port tray
// draw the SAME RequestBoard under "City requests", and the player's own "New request" stands
// beneath, under its own heading "Your orders". Run it: npm run build && npx vite preview --port 4291,
// then PLAYWRIGHT_BASE_URL=http://localhost:4291/byeharu-voyage/ npx playwright test requests.hq.spec.ts

const ROW = '[data-testid="request-row"]'

/** Name, served prices, quantity, budget and the time in seconds of every job row on screen. */
async function jobs(page: Page) {
  await expect(page.locator(ROW).first()).toBeVisible({ timeout: 60_000 })
  return page.locator(ROW).evaluateAll((rows) =>
    rows.map((r) => {
      const e = r as HTMLElement
      const txt = (s: string) => (r.querySelector(`[data-testid="${s}"]`) as HTMLElement | null)?.innerText.replace(/\s+/g, ' ').trim() ?? ''
      const m = /(?:(\d+):)?(\d+):(\d\d)$/.exec(txt('request-time'))
      return {
        name: (e.innerText.split('\n')[0] ?? '').trim(),
        each: e.dataset.priceEach,
        sale: e.dataset.salePrice,
        bonus: e.dataset.bonus,
        want: txt('request-want').replace(/ · Held.*/, ''),
        budget: txt('request-budget'),
        secs: m ? Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) : NaN,
      }
    }),
  )
}

type Job = Awaited<ReturnType<typeof jobs>>[number]
// A BOARD IS LIVE, so two reads of it a minute apart are never the same figures (found on main's
// Acceptance run 42967806442: the Map's Sperm Oil row was there, its figures were not Trade's).
// `price_each` is the quay's live bid + the bonus (0311), so it moves with the market; the read also
// winds new jobs onto the board and runs deliveries (0087), so the wanted quantity, the budget left
// and the set of rows move too. What is FIXED when a job is posted is the good and the bonus each
// (`premium_per_unit`). So across surfaces: every job Trade listed is listed again, found by its
// good and its fixed bonus, with its time left on the same clock; and on EACH surface the printed
// reward is that surface's own served price + bonus (the row's own two figures, one read).
const same = (a: Job[], b: Job[], what: string) => {
  for (const j of a) {
    const found = b.find((x) => x.name === j.name && x.bonus === j.bonus)
    expect(found, `${what}: Trade's "${j.name}" job (bonus ${j.bonus}) is not on this board: ${JSON.stringify(b.map((x) => [x.name, x.bonus]))}`).toBeTruthy()
    expect(Math.abs(found!.secs - j.secs), `${what}: time left differs`).toBeLessThan(180)
  }
  for (const j of b) {
    expect(Math.abs(Number(j.each) - (Number(j.sale) + Number(j.bonus))), `${what}: "${j.name}" reward is not its own price + bonus`).toBeLessThanOrEqual(0.011)
  }
}

for (const size of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
  test(`at ${size.width}: HQ Requests show the same city jobs as Trade, and New request keeps its own heading`, async ({ page, request, baseURL }) => {
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
    await page.setViewportSize(size)

    // the quay's board on its Requests face (HQ's requests sheet; it was Trade > City > Requests): the reference
    await page.goto('command')
    await ready(page)
    await openQuayBoard(page)
    const trade = await jobs(page)
    expect(trade[0].each, 'no reward on the job').toBeTruthy()
    expect(trade[0].secs, 'no timer on the job').toBeGreaterThan(0)

    // HQ > Market > Requests
    await page.goto('city')
    await ready(page)
    await expect(page.getByTestId('city-building-market')).toBeVisible({ timeout: 120_000 })
    await page.getByTestId('city-building-market').click()
    await page.getByRole('tab', { name: /^(Requests|요청)$/ }).click()
    const panel = page.getByTestId('city-market-requests')
    await expect(panel).toBeVisible({ timeout: 60_000 })
    same(trade, await jobs(page), 'HQ')
    const jobsHead = page.getByTestId('city-jobs-heading')
    const ownHead = page.getByTestId('city-own-heading')
    await expect(jobsHead).toHaveText('City requests')
    await expect(ownHead).toHaveText('Your orders')
    const newReq = page.getByTestId('city-request-new')
    await expect(newReq, 'New request is gone').toBeVisible()
    const y = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!.y
    expect(await y(jobsHead)).toBeLessThan(await y(page.locator(ROW).first()))
    expect(await y(page.locator(ROW).last())).toBeLessThan(await y(ownHead))
    expect(await y(ownHead)).toBeLessThan(await y(newReq))
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sideways scroll').toBe(true)
  })
}
