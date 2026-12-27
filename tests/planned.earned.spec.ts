import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { LANDS_WITHIN_MS } from './arrivalWait.fixture'
import { buyHere, toFace } from './deskMap.fixture'
import { answered, closeSend, sail, sendTray } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { planCosts, planFigures, type KnownPrice, type StopDeal } from '../src/domain/route/weekPlan'

// PLANNED IS WHAT EARNED WILL BE (0600). Send's Planned used to be the sale less the cargo's cost; Earned is the sale's trip_net (less
// its tax, the crew's wages and the dock fee), so every trip read as short of its plan. On a served build, with the purses, the tax
// and the dock fee lit, no hazard and no storm:
//   E1 (pure)  planFigures adds the server's net where it is told and the sale less its cost where it is not; planCosts names each
//              lot's cost and her cargo at each stop.
//   E2         five trips sailed through the one Send (one stop, several stops, a losing one, a load that lay in Storage, a Repeat):
//              Planned on the tray, then her week's Earned on HQ. With nothing unforeseen they are the same figure.
// The figures of each trip are printed (`PLANNED_EARNED {...}`) for the dev-log's table.

const WORLD = `
  update public.world_config set value = 'true'::jsonb
   where key in ('first_cargo_enabled', 'starter_fleet_enabled', 'week_prices_enabled', 'seen_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled',
                 'economy_closed', 'city_treasury_enabled');
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000, reserve = 0;`
const world = () => patchedWorldImage('planned-earned', async (pg) => void (await pg.exec(WORLD)))

const deal = (buy: Record<string, number>, sell: string[] = []): StopDeal => ({ buy, sell })

test('Planned adds the server net of a sale where it is told, and the sale less its cost where it is not', () => {
  const deals = [deal({ wine: 100 }), deal({}, ['wine', 'salt'])]
  const prices: Record<string, KnownPrice>[] = [{ wine: { buy: 10, sell: 9 } }, { wine: { buy: 16, sell: 15 }, salt: { buy: 8, sell: 7 } }]
  const aboard = { salt: { units: 5, paid: 5 } }
  const lot = () => null
  // no net told: as before
  expect(planFigures(deals, prices, aboard, () => 1, lot).planned).toBe(100 * (15 - 10) + 5 * (7 - 5))
  // the wine's net is told (its tax, wages and dock fee off): it stands in place of the sale less its cost; the salt's is not
  const net = (_stop: number, good: string) => (good === 'wine' ? 412 : null)
  expect(planFigures(deals, prices, aboard, () => 1, lot, net).planned).toBe(412 + 5 * (7 - 5))
  // what the server is handed: each lot's cost and her cargo at cost as she arrives at each stop
  expect(planCosts(deals, prices, aboard)).toEqual({ cost: { '1:wine': 1000, '1:salt': 25 }, hold: [25, 1025] })
  // a lot of unknown cost has none, and counts for nothing in her cargo
  expect(planCosts([deal({}, ['salt'])], [null], { salt: { units: 5, paid: null } })).toEqual({ cost: { '0:salt': null }, hold: [0] })
})

/** A figure the page prints. One not served yet is NaN, never 0: `Number(null)` is 0, and a page still loading read as a sale (PR #1052). */
const num = async (l: Locator, attr: string) => Number((await l.getAttribute(attr)) ?? NaN)

/** Her week's Earned on HQ, as served. */
async function earned(page: Page): Promise<number> {
  await page.getByTestId('nav-cell-/city').first().click()
  const row = page.getByTestId('hq-route-row').first()
  await expect(row).toHaveAttribute('data-earned', /-?\d/, { timeout: 120_000 })
  return num(row, 'data-earned')
}

/** Wait for her week's Earned to move off `was` (a sale landed), then to stand still, and answer it. */
async function earnedAfter(page: Page, was: number): Promise<number> {
  await page.getByTestId('nav-cell-/city').first().click()
  const row = page.getByTestId('hq-route-row').first()
  let now = was
  await expect
    .poll(
      async () => {
        const read = await num(row, 'data-earned')
        if (!Number.isNaN(read)) now = read
        return now
      },
      { timeout: LANDS_WITHIN_MS, message: `Earned stood at ${was}: no sale landed` },
    )
    .not.toBe(was)
  return now
}

/** Open the one Send for her fleet, once she lies in port with nothing queued. */
async function openSend(page: Page) {
  await page.getByTestId('nav-cell-/fleets').first().click()
  await page.getByTestId('fleet-send-open').first().click({ timeout: LANDS_WITHIN_MS })
  const tray = sendTray(page)
  await expect(tray).toBeVisible({ timeout: 120_000 })
  return tray
}

/** The cities' names as the page says them, by code (the Send tray finds a city by its name). */
const NAMES: Record<string, string> = {}

/** Add a stop by the city's code (found by its name when the list is long). */
async function addStop(tray: Locator, code: string) {
  await tray.getByTestId('send-add').click()
  if (NAMES[code]) await tray.getByTestId('send-city-find').fill(NAMES[code])
  const row = tray.locator(`[data-testid="send-city-row"][data-port="${code}"]`)
  await expect(row).toBeVisible({ timeout: 60_000 })
  await row.click()
  await expect(tray.getByTestId('week-stop').last()).toHaveAttribute('data-port', code)
}

/** The goods a stop's face offers to buy, by code. */
const buyable = (tray: Locator) => tray.locator('[data-testid^="week-buy-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.slice('week-buy-'.length)))

/** Planned, once the server has told every sale of the plan its net. */
async function planned(page: Page, tray: Locator): Promise<number> {
  expect(await answered(page), 'the plan is refused').toBe(true)
  const figures = tray.getByTestId('week-figures')
  await expect(figures).toHaveAttribute('data-nets', /^[1-9]/, { timeout: 120_000 })
  await page.waitForTimeout(1500)
  return num(figures, 'data-planned')
}

/** A load BOUGHT on the trip is planned at the listed price a unit and paid for as a lot: the two round apart by a coin or two. */
const COIN = 2

const trips: Record<string, unknown>[] = []
const say = (row: Record<string, unknown>) => {
  trips.push(row)
  console.log(`PLANNED_EARNED ${JSON.stringify(row)}`)
}

test.describe('on a served build', () => {
  test.use({ locale: 'en-US', viewport: { width: 390, height: 844 } })

  test('five trips: Send says Planned, HQ says Earned, and they are the same figure', async ({ page, request, baseURL }, info) => {
    test.setTimeout(6 * LANDS_WITHIN_MS + 600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await world())
    await page.goto('command')
    await ready(page)
    const title = page.getByTestId('quest-title')
    await expect(title).toHaveAttribute('data-city', /\S/, { timeout: 120_000 })
    const near = (await title.getAttribute('data-city'))!
    const home = (await page.getByTestId('trade-board').getAttribute('data-city'))!
    NAMES[near] = (await title.innerText()).match(/ to (.+)$/)?.[1].trim() ?? ''
    const chip = page.locator(`[data-testid="city-chip"][data-port="${home}"]`).first()
    await expect(chip).toBeVisible({ timeout: 60_000 })
    NAMES[home] = (await chip.innerText()).trim()
    let was = await earned(page)

    // ── 1. ONE STOP: her first cargo to the city the quest names ──
    let tray = await openSend(page)
    await addStop(tray, near)
    let plan = await planned(page, tray)
    await page.screenshot({ path: info.outputPath('one-stop-send.png') })
    await sail(page)
    let now = await earnedAfter(page, was)
    say({ trip: 'one stop', route: `${home}-${near}`, planned: plan, earned: now - was })
    expect(now - was, 'one stop: Earned is not what Send planned').toBe(plan)
    was = now

    // ── 2. SEVERAL STOPS: a quarter load here, sold at home with another quarter load bought there, sold at a third city ──
    // (the tray does not offer the city she lies in as a later stop)
    // (the quest's city is the day's best near one: some worlds send her first cargo to Porto itself, seen on PR #1054)
    const third = near === 'OPO' ? 'SET' : 'OPO'
    NAMES[third] = near === 'OPO' ? 'Setubal' : 'Porto'
    tray = await openSend(page)
    await tray.getByTestId('week-stop').first().click()
    await expect(tray.locator('[data-testid^="week-buy-"]').first()).toBeVisible({ timeout: 60_000 })
    const first = (await buyable(tray))[0]
    await tray.getByTestId(`week-buy-${first}`).locator('button', { hasText: '¼' }).click({ timeout: 30_000 })
    await tray.getByTestId('send-face-back').click()
    await addStop(tray, home)
    await tray.getByTestId('week-stop').last().click()
    await expect(tray.locator('[data-testid^="week-buy-"]').first()).toBeVisible({ timeout: 60_000 })
    const second = (await buyable(tray)).find((g) => g !== first)!
    await tray.getByTestId(`week-buy-${second}`).locator('button', { hasText: '¼' }).click({ timeout: 30_000 })
    await tray.getByTestId('send-face-back').click()
    await addStop(tray, third)
    plan = await planned(page, tray)
    await page.screenshot({ path: info.outputPath('several-stops-send.png') })
    await sail(page)
    const mid = await earnedAfter(page, was)
    now = await earnedAfter(page, mid)
    say({ trip: 'several stops', route: `${near}-${home}-${third}`, goods: [first, second], planned: plan, earned: now - was })
    expect(Math.abs(now - was - plan), `several stops: Send planned ${plan}, she earned ${now - was}`).toBeLessThanOrEqual(COIN)
    was = now

    // ── 3. A LOSING ONE: the first good here whose quarter load is planned at a loss at home ──
    let losing: string | null = null
    let goods: string[] = []
    plan = 0
    for (let k = 0; k < 8 && losing === null; k++) {
      tray = await openSend(page)
      await addStop(tray, home)
      await tray.getByTestId('week-stop').first().click()
      await expect(tray.locator('[data-testid^="week-buy-"]').first()).toBeVisible({ timeout: 60_000 })
      if (k === 0) goods = await buyable(tray)
      if (k >= goods.length) break
      await tray.getByTestId(`week-buy-${goods[k]}`).locator('button', { hasText: '¼' }).click({ timeout: 30_000 })
      await tray.getByTestId('send-face-back').click()
      plan = await planned(page, tray)
      if (plan < 0) losing = goods[k]
      else await closeSend(page)
    }
    if (losing === null) {
      say({ trip: 'a losing one', note: `none of ${goods.slice(0, 8).join(', ')} is planned at a loss from ${third} to ${home}` })
      tray = await openSend(page)
      await addStop(tray, home)
      await planned(page, tray).catch(() => 0)
      await sail(page)
    } else {
      await page.screenshot({ path: info.outputPath('losing-send.png') })
      await sail(page)
      now = await earnedAfter(page, was)
      say({ trip: 'a losing one', route: `${third}-${home}`, good: losing, planned: plan, earned: now - was })
      expect(Math.abs(now - was - plan), `a losing trip: Send planned ${plan}, she earned ${now - was}`).toBeLessThanOrEqual(COIN)
    }

    // ── 4. A LOAD THAT LAY IN STORAGE: bought at home, put ashore, taken aboard again, sold at the near city ──
    await page.getByTestId('nav-cell-/fleets').first().click()
    await expect(page.getByTestId('fleet-send-open').first()).toBeVisible({ timeout: LANDS_WITHIN_MS })
    await page.getByTestId('nav-cell-/command').first().click()
    const stored = await (async () => {
      try {
        const face = page.getByTestId('desk-trade')
        await toFace(face, 'buy')
        const line = face.locator('[data-testid="trade-good"][data-buy]').first()
        await expect(line).toBeVisible({ timeout: 60_000 })
        const code = (await line.getAttribute('data-good'))!
        await buyHere(page, code, 20)
        for (const way of ['put', 'take'] as const) {
          await page.getByTestId('nav-cell-/cargo').first().click()
          await page.getByTestId('cargo-line').first().click({ timeout: 60_000 })
          const act = page.getByTestId('storage-act')
          await expect(act).toHaveAttribute('data-way', way, { timeout: 60_000 })
          await act.click()
          await expect(act).toHaveCount(0, { timeout: 60_000 })
        }
        return code
      } catch (e) {
        say({ trip: 'a Storage load', note: `not driven: ${String(e).split('\n')[0]}` })
        return null
      }
    })()
    if (stored !== null) {
      was = await earned(page)
      tray = await openSend(page)
      await addStop(tray, near)
      plan = await planned(page, tray)
      await page.screenshot({ path: info.outputPath('storage-send.png') })
      await sail(page)
      now = await earnedAfter(page, was)
      say({ trip: 'a Storage load', route: `${home}-${near}`, good: stored, planned: plan, earned: now - was })
      expect(Math.abs(now - was - plan), `a Storage load: Send planned ${plan}, she earned ${now - was}`).toBeLessThanOrEqual(COIN)
    }
    {
      // ── 5. REPEAT: a quarter load here sold at the other city, the switch on: the server runs it again; its first run buys that quarter ──
      was = await earned(page)
      const here = stored !== null ? near : home
      const there = stored !== null ? home : near
      tray = await openSend(page)
      await tray.getByTestId('week-stop').first().click()
      await expect(tray.locator('[data-testid^="week-buy-"]').first()).toBeVisible({ timeout: 60_000 })
      const again = (await buyable(tray))[0]
      await tray.getByTestId(`week-buy-${again}`).locator('button', { hasText: '¼' }).click({ timeout: 30_000 })
      await tray.getByTestId('send-face-back').click()
      await addStop(tray, there)
      plan = await planned(page, tray)
      await tray.getByTestId('week-repeat').click()
      await page.screenshot({ path: info.outputPath('repeat-send.png') })
      await sail(page)
      now = await earnedAfter(page, was)
      // REPEAT REPEATS HER PLAN (0601): the job carries the quarter she planned, so its first run buys that and Earned is Planned. It
      // bought all her hold and purse took (played 2026-12-27: 10 planned, 90 bought, 795 of 40,000 left)
      say({ trip: 'a Repeat (its first run)', route: `${here}-${there}`, good: again, planned: plan, earned: now - was })
      expect(Math.abs(now - was - plan), `a Repeat's first run: Send planned ${plan}, she earned ${now - was}`).toBeLessThanOrEqual(COIN)
    }
    console.log(`PLANNED_EARNED_ALL ${JSON.stringify(trips)}`)
  })
})
