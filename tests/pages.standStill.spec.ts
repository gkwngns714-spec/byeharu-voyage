import { test, expect, type Page } from '@playwright/test'
import { PHONE, reachable, ready } from './appReady.fixture'
import { SECOND_FLEET_SQL } from './armada.fixture'
import { serveHqLit } from './hqLit.fixture'
import { makeLate, movesOf, sayMove, serveLateWorld, stubRead, watchBoxes } from './lateRead.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// NOTHING ON A PAGE MOVES BY ITSELF, PROVEN WITH THE READ MADE LATE (2026-11-25; tests/lateRead.fixture.ts says how and why).

test.beforeEach(async ({ request, baseURL }) => {
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
})

// FLEETS. Main's run 45433937707 read the fleets' card at 781 px, pressed a fleet, and read it at 833 px: `world.house_room` had
// answered between the two reads (asked 0.53 s before the first), and the New fleet row it draws stood up inside the card.
// Since UX plan B8 (2026-12-15) the Room card and its read are `room` (hidden) and the one late block on Fleets is the starter offer
// (live/StarterFleet.tsx, `world.starter_fleet`): it stands AFTER the last fleet's row, so when it lands no fleet's row moves and the
// rows' card keeps its corner and its width; the card grows by that one row at its foot, with nothing under it.
test('Fleets: the starter offer lands two seconds late, after the rows, and no fleet row moves', async ({ page }) => {
  test.setTimeout(600_000)
  await page.setViewportSize(PHONE)
  await serveWorldImage(
    page,
    await patchedWorldImage('late:2:world.starter_fleet+lit', async (pg) => {
      await pg.exec(`update public.world_config set value = 'true'::jsonb where key = 'starter_fleet_enabled'`)
      await makeLate(pg, 'world.starter_fleet', 2)
    }),
  )
  await watchBoxes(page, { card: '[data-testid="fleets-list"]', row: '[data-testid="fleet-row"]' })
  await page.goto('fleets')
  await ready(page)
  // the late answer has landed when the offer it draws is up
  const offer = page.getByTestId('starter-fleet')
  await expect(offer).toBeVisible({ timeout: 120_000 })
  const { moves, seen } = await movesOf(page)
  expect(seen, 'the watch saw no fleets card').toContain('card#0')
  expect(seen, 'the watch saw no fleet row').toContain('row#0')
  expect(moves.filter((m) => m.mark.startsWith('row#')).map(sayMove), 'a fleet row moved by itself when the offer landed').toEqual([])
  // the card: the same corner and width, taller by the offer's row and nothing else
  for (const m of moves.filter((m) => m.mark.startsWith('card#'))) {
    expect(m.to.slice(0, 3), `the fleets card left its place: ${sayMove(m)}`).toEqual(m.from.slice(0, 3))
    expect(m.to[3], `the fleets card shrank: ${sayMove(m)}`).toBeGreaterThan(m.from[3])
  }
  const rows = page.getByTestId('fleet-row')
  const last = (await rows.last().boundingBox())!
  const o = (await offer.boundingBox())!
  expect(o.y, 'the offer does not stand after the last fleet row').toBeGreaterThanOrEqual(last.y + last.height - 1)
})

// HQ. Main's run 45346082006 read a cargo row on HQ's Production at 1513 px, pressed its cell, and read it at 1515 px: the per-hour
// figure had landed on the Rank strip between the two reads and made the strip 2 px taller. The strip now holds that room
// (Bridge.tsx's slot). The same cause stood one block lower: Best moves drew its filter chips and "none" before `world.hq_board`
// had answered (250 px at 390), and a dark board then answered "off" (60 px), so the Storage and every plate under
// it went up 190 px. Best moves is gone (owner row 411) and HQ reads its rate alone (world.company_rate, late here); My route stands
// in Best moves' place, and its own read (world.week_prices) is late here too: its rows are drawn from the first frame (her fleets), and what the read brings fills places already there. Boxes are read from the company block's own corner: the hall's loading meter stands over that block and
// leaves by design when the hall is read, which is another matter than this read.
test('HQ: the rate and week reads land two seconds late and the Rank strip, My route and the Storage stay where they stood', async ({ page }) => {
  hiddenAtLaunch('perHour', 'hqBooks')  // per-hour figures are hidden at launch (UX plan s.5: per hour goes from every place)
  test.setTimeout(600_000)
  await page.setViewportSize(PHONE)
  await serveLateWorld(page, ['world.company_rate', 'world.week_prices'])
  await watchBoxes(
    page,
    { strip: '[data-testid="hq-bridge"]', route: '[data-testid="hq-route"]', storage: '[data-testid="corp-warehouse"]' },
    '[data-testid="hq-company"]',
  )
  await page.goto('city')
  await ready(page)
  // the late answers have landed when the hero says its figure (the rate's) and My route its week (the week's)
  await expect(page.locator('[data-testid="hq-bridge-rate"][data-net], [data-testid="hq-bridge-rate"][data-per-hour]')).toBeVisible({ timeout: 120_000 })
  await expect(page.locator('[data-testid="hq-route"][data-week]')).toBeVisible({ timeout: 120_000 })
  const { moves, seen } = await movesOf(page)
  for (const mark of ['strip#0', 'route#0', 'storage#0']) expect(seen, `the watch saw no ${mark}`).toContain(mark)
  expect(moves.map(sayMove), 'a box on HQ moved by itself when the board read landed').toEqual([])
})

// HQ IS THE WEEK (UX plan 2026-12-15, slice B6): the page is the picture, the "This week" paper, one row a fleet and the Last week row.
// The week's read lands two seconds late here: the paper holds its room for the news and the clock, a row for its figures, so nothing
// under them moves when the answer comes.
test('HQ, the week: the week read lands two seconds late and the paper, the fleet rows and Last week stay where they stood', async ({ page }) => {
  test.setTimeout(600_000)
  await page.setViewportSize(PHONE)
  await serveLateWorld(page, ['world.week_prices'])
  await watchBoxes(
    page,
    { paper: '[data-testid="hq-week-paper"]', route: '[data-testid="hq-route"]', last: '[data-testid="hq-route-last"]' },
    '[data-testid="hq-week"]',
  )
  await page.goto('city')
  await ready(page)
  await expect(page.locator('[data-testid="hq-week"][data-week]')).toBeVisible({ timeout: 120_000 })
  await expect(page.locator('[data-testid="hq-route-row"][data-earned]').first()).toBeVisible({ timeout: 120_000 })
  const { moves, seen } = await movesOf(page)
  for (const mark of ['paper#0', 'route#0', 'last#0']) expect(seen, `the watch saw no ${mark}`).toContain(mark)
  expect(moves.map(sayMove), 'a box on HQ moved by itself when the week read landed').toEqual([])
})

// THE TRADE DESK'S BEST SALES, WIDE (the "From here" tiles' law, 2026-11-25; the tiles left with the port renewal, 2026-12-03: each
// crate names its own best sale — its profit over its city and its time). Main's run 45444351462 failed the align law on
// `Sanlucar de Barrameda +4,166`: the name turned onto two lines and the profit was centred against both. Here every harbour has a
// name that turns, so the long name is on the glass every run: the profit stands whole above the city's first line (never beside
// it, never against its second line), and the city stands inside its crate.
test("the desk at 1280: a harbour name that turns onto two lines keeps its sale's profit above it, inside its crate", async ({ page }) => {
  hiddenAtLaunch('answers')  // the best-sale answer (Best tag, Profit column, Best run) is hidden at launch (UX plan s.6)
  test.setTimeout(600_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await serveWorldImage(
    page,
    await patchedWorldImage('long-harbour-names', async (pg) => {
      await pg.exec(`update public.ports set name = name || ' de Barrameda'`)
    }),
  )
  await page.goto('command')
  await ready(page)
  await expect(page.locator('[data-testid="trade-board"] [data-testid="trade-good-sale"]').first()).toBeVisible({ timeout: 120_000 })
  const sales = await page.locator('[data-testid="trade-board"] [data-testid="trade-good-sale"]').evaluateAll((els) =>
    els.map((el) => {
      const crate = el.closest('[data-testid="trade-good"]')!.getBoundingClientRect()
      const profit = el.querySelector(':scope > b')!.getBoundingClientRect()
      const city = el.querySelector(':scope > span') as HTMLElement
      const range = document.createRange()
      range.selectNodeContents(city)
      const rects = [...range.getClientRects()].filter((x) => x.width > 0)
      const c = city.getBoundingClientRect()
      return {
        text: (el.textContent ?? '').trim(),
        lines: new Set(rects.map((r) => Math.round(r.top))).size,
        above: profit.bottom <= (rects[0]?.top ?? c.top) + 1,
        inside: c.left >= crate.left - 0.5 && c.right <= crate.right + 0.5,
      }
    }),
  )
  expect(sales.some((x) => x.lines >= 2), `no name turned onto a second line: ${JSON.stringify(sales)}`).toBe(true)
  for (const x of sales) {
    expect(x.above, `${x.text}: the profit does not stand above its city`).toBe(true)
    expect(x.inside, `${x.text}: the city stands out of its crate`).toBe(true)
  }
})

// ── THE SECOND ROUND (2026-11-25): what the first round found and left ────────────────────────────────────────────────────────────

// THE HALL'S LOADING METER stood in the page's flow over the company block and left when `world.town_hall` answered: the Rank
// strip and everything under it went up 44 px. It stands over the top of that block now, and takes no room to give back.
test('HQ: the hall read lands two seconds late and nothing goes up when the loading meter leaves', async ({ page }) => {
  hiddenAtLaunch('perHour')  // per-hour figures are hidden at launch (UX plan s.5: per hour goes from every place)
  test.setTimeout(600_000)
  await page.setViewportSize(PHONE)
  await serveLateWorld(page, ['world.town_hall'])
  await watchBoxes(page, { strip: '[data-testid="hq-bridge"]', workers: '[data-testid="corp-workers"]', storage: '[data-testid="corp-warehouse"]' })
  await page.goto('city')
  await ready(page)
  await expect(page.getByTestId('city-load-host')).toHaveCount(0, { timeout: 120_000 })
  await expect(page.getByTestId('hq-bridge')).toBeVisible()
  const { moves, seen } = await movesOf(page)
  expect(seen, 'the watch saw no Rank strip').toContain('strip#0')
  expect(moves.map(sayMove), 'a box on HQ moved by itself when the loading meter left').toEqual([])
})

// A BLOCK THAT IS THERE ONLY WHEN SOMETHING HAPPENED (a choice at sea, news from away, the country race) cannot
// be a fixed shape: only its read knows whether it is there. It holds the room it had last time (src/components/ui/HeldRoom.tsx). The
// first visit on a glass has nothing to hold and is not judged here; every visit after it is: the page is opened, left to settle, opened again with
// the same read late, and what stands under the block must stand still from its first frame.
async function secondVisit(page: Page, settled: () => Promise<void>): Promise<void> {
  await page.goto('city')
  await ready(page)
  await settled()
  await page.reload()
  await ready(page)
  await settled()
}

// THE WORKER LIST IS AS MANY ROWS AS THE WORLD ALREADY SAYS: her fleets, and her Land party when the Land's switch is lit. PR #862's
// second run: on a first visit the list waited as one row and the party's row landed 321 ms later, 112 px. Judged on a FIRST visit
// (nothing remembered), with the Land's read late.
test('HQ, the Land lit, a first visit: the Land read lands late and the party row fills a place that was already there', async ({ page }) => {
  hiddenAtLaunch('land')  // the Land is hidden at launch (UX plan s.7: land)
  test.setTimeout(600_000)
  await page.setViewportSize(PHONE)
  await serveHqLit(page, { late: ['world.land'] })
  await watchBoxes(page, { workers: '[data-testid="corp-workers"]', route: '[data-testid="hq-route"]', plate: '[data-plate="press"]' }, '[data-testid="hq-company"]')
  await page.goto('city')
  await ready(page)
  // a first visit, and nothing remembered for the list in any case: it is not a held room
  expect(await page.evaluate(() => Object.keys(window.localStorage).filter((k) => k.includes('hq-workers')).length), 'the worker list remembers a height').toBe(0)
  await expect(page.locator('[data-held-room="hq-workers"]')).toHaveCount(0)
  await expect(page.getByTestId('corp-worker-list').locator('> li')).toHaveCount(2, { timeout: 180_000 })
  const { moves, seen } = await movesOf(page)
  for (const mark of ['workers#0', 'route#0', 'plate#0']) expect(seen, `the watch saw no ${mark}`).toContain(mark)
  expect(moves.map(sayMove), 'a box on HQ moved by itself when the Land read landed').toEqual([])
})

// THE STORAGE stood up when the third of its reads had answered. It is in the first frame now, a skeleton until then.
test('HQ: the Land, requests and warehouse reads land late and the Storage, the Ledger and the plates stay where they stood', async ({ page }) => {
  hiddenAtLaunch('hqBooks', 'plates')  // the Storage, the Ledger and the plates are hidden at launch (UX plan 2026-12-15, slice B6)
  test.setTimeout(600_000)
  await page.setViewportSize(PHONE)
  await serveLateWorld(page, ['world.land', 'world.requests', 'world.warehouse'], 1)
  await watchBoxes(page, { storage: '[data-testid="corp-warehouse"]', ledger: '[data-testid="corp-ledger"]', plate: '[data-plate="press"]' }, '[data-testid="hq-company"]')
  await page.goto('city')
  await ready(page)
  await expect(page.locator('[data-testid="corp-warehouse"][data-state="shed"]')).toBeVisible({ timeout: 180_000 })
  const { moves, seen } = await movesOf(page)
  for (const mark of ['storage#0', 'ledger#0', 'plate#0']) expect(seen, `the watch saw no ${mark}`).toContain(mark)
  expect(moves.map(sayMove), 'a box on HQ moved by itself when the Storage was read').toEqual([])
})

/** One choice open at sea and one lately settled, as `world.sea_choices` serves them (0486): the first draws a card over the workers,
 *  the second a line in "While you were away". */
const SEA = (() => {
  const option = (key: string, safe: boolean) => ({ key, p: 0.6, win: 400, lose: -200, ev: 160, safe })
  const choice = (id: string, state: 'open' | 'settled') => ({
    id,
    kind: 'storm',
    fleet: '00000000-0000-4000-8000-00000000f1ee',
    fleet_name: 'Gaivota',
    from: 'LIS',
    to: 'CAD',
    appears_at: '2026-01-01T00:00:00Z',
    deadline: '2099-01-01T00:00:00Z',
    stake: 1000,
    danger: 2,
    guns: 4,
    options: [option('ride', false), option('reef', true), option('run', false)],
    best: 'ride',
    chosen: state === 'open' ? null : 'reef',
    state,
    by: state === 'open' ? null : 'default',
    outcome: state === 'open' ? null : { option: 'reef', good: true, amount: 120, full: 120, by: 'default', kind: 'storm' },
    settled_at: state === 'open' ? null : '2026-01-02T00:00:00Z',
  })
  return { on: true, company: true, open: [choice('00000000-0000-4000-8000-0000000000a1', 'open')], recent: [choice('00000000-0000-4000-8000-0000000000a2', 'settled')] }
})()

test('HQ, a choice open at sea and news from away: on a second visit their room is held while both reads are late, and the workers under them stand still', async ({ page }) => {
  hiddenAtLaunch('seaOrders')  // standing sea answers are hidden at launch (UX plan s.6: sea orders)
  test.setTimeout(600_000)
  await page.setViewportSize(PHONE)
  await serveWorldImage(
    page,
    await patchedWorldImage('sea-and-away-late', async (pg) => {
      await stubRead(pg, 'world.sea_choices', SEA)
      await stubRead(pg, 'world.away_report', { on: true, company: true, jobs: [], since: null, runs: 0, earned: 0 })
      await makeLate(pg, 'world.sea_choices', 2)
      await makeLate(pg, 'world.away_report', 2)
    }),
  )
  await watchBoxes(page, { strip: '[data-testid="hq-bridge"]', workers: '[data-testid="corp-workers"]', route: '[data-testid="hq-route"]' }, '[data-testid="hq-company"]')
  await secondVisit(page, async () => {
    await expect(page.getByTestId('hq-sea')).toBeVisible({ timeout: 180_000 })
    await expect(page.getByTestId('hq-away-sea')).toBeVisible({ timeout: 60_000 })
  })
  const { moves, seen } = await movesOf(page)
  expect(seen, 'the watch saw no workers').toContain('workers#0')
  expect(moves.map(sayMove), 'a box on HQ moved by itself when the sea and away reads landed').toEqual([])
})

test('HQ, the country race lit: on a second visit the race holds its room while its read is late, and the company block keeps its height', async ({ page }) => {
  hiddenAtLaunch('rank')
  test.setTimeout(600_000)
  await page.setViewportSize(PHONE)
  await serveHqLit(page, { race: true, late: ['world.nation_race'] })
  await watchBoxes(page, { company: '[data-testid="hq-company"]' }, '[data-testid="hq-company"]')
  await secondVisit(page, async () => {
    await expect(page.getByTestId('hq-race')).toBeVisible({ timeout: 180_000 })
  })
  const { moves, seen } = await movesOf(page)
  expect(seen, 'the watch saw no company block').toContain('company#0')
  expect(moves.map(sayMove), 'the company block changed its height by itself when the race read landed').toEqual([])
})

// FLEETS, ARMADAS. The first round named the armadas card as one that might stand up late between the fleets and the Room. It does
// not: `world.armadas` is read inside the world's own read and set in the same write as the fleets (worldStore.refresh), so the
// card is in the page's first frame. This holds that true with the read late.
test('Fleets: the armadas read lands two seconds late and the armadas card is there from the first frame, nothing moved', async ({ page }) => {
  hiddenAtLaunch('armadas')
  test.setTimeout(600_000)
  await page.setViewportSize(PHONE)
  await serveWorldImage(
    page,
    await patchedWorldImage('armada-late', async (pg) => {
      await pg.exec(SECOND_FLEET_SQL)
      await makeLate(pg, 'world.armadas', 2)
    }),
  )
  await watchBoxes(page, { card: '[data-testid="fleets-list"]', armadas: '[data-testid="armadas-list"]' })
  await page.goto('fleets')
  await ready(page)
  await expect(page.getByTestId('armadas-list')).toBeVisible({ timeout: 180_000 })
  await expect(page.locator('[data-testid="fleet-new"], [data-testid="fleet-new-dark"]')).toBeVisible({ timeout: 120_000 })
  const { moves, seen } = await movesOf(page)
  expect(seen, 'the watch saw no armadas card').toContain('armadas#0')
  expect(moves.map(sayMove), 'a box on Fleets moved by itself').toEqual([])
})
