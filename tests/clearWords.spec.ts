import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { answered, sail, sendTray } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { anyGoodsAboard, QUEST_FACES, storeReady } from '../src/domain/quests'
import { AWAY_LONG_MS, AWAY_MS, awayReport, needsKnown, parseSeenMark, seenMark } from '../src/domain/route'
import { allBusy } from '../src/features/fleets/fleetBerth'
import type { FleetView, WorkerRow } from '../src/lib/rpc'

// CLEAR WORDS (2026-12-27; what a newcomer's eleven trips left unexplained, ~/dev/playtest-tools/play.log). At 390 and 1440:
//   C1  THE PERCENT BESIDE A PRICE says what it is where she looks at one good: the good's tray reads "96% of the usual price". A
//       list's row keeps the bare figure.
//   C2  "STORE GOODS" IS SAID WITH WHAT IT NEEDS while it cannot be done: with no cargo in port the line reads "Store goods: needs
//       cargo in port", and with no goods anywhere Show me goes to Trade's Buy. With cargo in port it reads "Store goods" and rings
//       a good's row on Cargo.
//   C3  WHILE AWAY is three minutes: a return after four is told what the purse did, a return after two is told nothing.
//   C4  WHILE EVERY FLEET IS BUSY the Fleets tab says one thing to do meanwhile, under its list: See jobs opens Trade's Jobs.

const LIT = `
  update public.world_config set value = 'true'::jsonb
   where key in ('starter_fleet_enabled', 'week_prices_enabled', 'seen_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled');
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000, reserve = 0;`
/** A new company with her first cargo aboard, in port. */
const laden = () => patchedWorldImage('clear-words-laden', async (pg) => void (await pg.exec(`${LIT} update public.world_config set value = 'true'::jsonb where key = 'first_cargo_enabled';`)))
/** A new company with an empty hold. */
const empty = () => patchedWorldImage('clear-words-empty', async (pg) => void (await pg.exec(`${LIT} update public.world_config set value = 'false'::jsonb where key = 'first_cargo_enabled';`)))

// ── PURE ──
const fleet = (status: FleetView['status'], port: string | null, cargo: Record<string, number>) => ({ id: port ?? 'sea', status, port, ships: [{ cargo }] }) as unknown as FleetView
const worker = (worker_state: string, state: string) => ({ worker_state, state, action: 'run' }) as unknown as WorkerRow

test('Store goods can be done only with goods aboard a fleet that lies in a port with a Storage', () => {
  const keeps = (port: string) => port !== 'BARE'
  expect(storeReady([fleet('DOCKED', 'LIS', { honey: 60 })], keeps)).toBe(true)
  // an empty hold, a fleet at sea with goods, a port that keeps no Storage: not yet
  expect(storeReady([fleet('DOCKED', 'LIS', {})], keeps)).toBe(false)
  expect(storeReady([fleet('DOCKED', 'LIS', { honey: 0 })], keeps)).toBe(false)
  expect(storeReady([fleet('SAILING', null, { honey: 60 })], keeps)).toBe(false)
  expect(storeReady([fleet('DOCKED', 'BARE', { honey: 60 })], keeps)).toBe(false)
  // one fleet of two is enough
  expect(storeReady([fleet('SAILING', null, { honey: 60 }), fleet('DOCKED', 'LIS', { cork: 1 })], keeps)).toBe(true)
  // goods at sea are still goods: Cargo has a row to ring, so Show me stays on Cargo
  expect(anyGoodsAboard([fleet('SAILING', null, { honey: 60 })])).toBe(true)
  expect(anyGoodsAboard([fleet('DOCKED', 'LIS', {}), fleet('SAILING', null, {})])).toBe(false)
  // the thing to do first is Trade's Buy
  expect(QUEST_FACES.cargo.first).toEqual({ to: '/command', ring: ['basket-add', 'trade-face-buy'] })
})

test('away is three minutes: the shortest trip, so a return after nine minutes is told what the purse did', () => {
  expect(AWAY_MS).toBe(3 * 60_000)
  const then = seenMark(0, 22_634, null)
  expect(awayReport(then, 9 * 60_000, 44_238, null)).toMatchObject({ since: 0, money: 21_604 })
  expect(awayReport(then, 2 * 60_000, 44_238, null)).toBeNull()
  // what already needed her when she left is known to her for an hour, then worth saying again; an older mark knows of none
  const left = seenMark(0, 1, null, ['idle:F1:'])
  expect(needsKnown(left, 4 * 60_000)).toEqual(['idle:F1:'])
  expect(needsKnown(left, AWAY_LONG_MS)).toEqual([])
  expect(needsKnown(parseSeenMark(JSON.stringify({ at: 0, ducats: 1, routes: {} })), 4 * 60_000)).toEqual([])
  expect(parseSeenMark(JSON.stringify(left))?.needs).toEqual(['idle:F1:'])
})

test('every fleet is busy when each one with ships is at sea or working in port, and there is one', () => {
  const a = fleet('SAILING', null, {})
  const b = fleet('DOCKED', 'LIS', {})
  const rows: Record<string, WorkerRow | null> = { sea: worker('sea', 'working'), LIS: worker('port', 'working') }
  expect(allBusy([a, b], (id) => rows[id])).toBe(true)
  // one lies idle in port, or the read has not answered for her: not all busy
  expect(allBusy([a, b], (id) => (id === 'LIS' ? worker('port', 'idle') : rows[id]))).toBe(false)
  expect(allBusy([a, b], (id) => (id === 'LIS' ? null : rows[id]))).toBe(false)
  expect(allBusy([], () => null)).toBe(false)
  // a fleet with no ships is not waited for
  expect(allBusy([a, { ...b, ships: [] } as unknown as FleetView], (id) => (id === 'LIS' ? null : rows[id]))).toBe(true)
})

// ── THE DRIVE ──
const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
/** Whole on the glass, over the tab bar where it lies at the foot. */
const onGlass = (page: Page, testid: string) =>
  page.evaluate((id) => {
    const r = [...document.querySelectorAll(`[data-testid="${id}"]`)].map((e) => e.getBoundingClientRect()).find((b) => b.width > 0 && b.height > 0)
    if (!r) return false
    const bar = document.querySelector('[data-testid="nav-bar"]')?.getBoundingClientRect()
    const foot = bar && bar.top > innerHeight / 2 ? bar.top : innerHeight
    return r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= foot + 1
  }, testid)
/** The steps passed on this device (tests/quests.bar.spec.ts does the same): the line stands where a company further on would. */
const passOnDevice = (page: Page, passed: readonly string[]) =>
  page.addInitScript((list) => {
    const get = Storage.prototype.getItem
    Storage.prototype.getItem = function (key: string) {
      return key.startsWith('bv.quests.passed.') ? list : get.call(this, key)
    }
  }, JSON.stringify(passed))
const BEFORE_CARGO = ['sail', 'prices', 'buy', 'plan_route', 'fleet2']

/** "After being away": this device's mark set back `minutes`, with a purse `less` coins smaller, then the game opened again. The old
 *  page writes its own mark as it unloads, so the set-back mark is put in by the NEW document before the app runs. */
async function comeBack(page: Page, route: string, minutes: number, less: number) {
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('bv:last-seen:'))), { timeout: 120_000 }).toBe(true)
  const mark = JSON.parse(await page.evaluate(() => localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('bv:last-seen:'))!)!)) as { ducats: number }
  await page.evaluate((m) => sessionStorage.setItem('clear-words-away', m), JSON.stringify({ ...mark, ducats: mark.ducats - less, at: Date.now() - minutes * 60_000 }))
  await page.goto(route)
  await ready(page)
}

for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const) {
  test.describe(`${size.width}`, () => {
    test.use({ locale: 'en-US', viewport: size })

    test('the percent says what it is in the good\'s tray; away is told after four minutes, not after two; busy fleets point to Jobs', async ({ page, request, baseURL }, info) => {
      test.setTimeout(900_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      const shot = (name: string) => page.screenshot({ path: info.outputPath(`${size.width}-${name}.png`) })
      await page.addInitScript(() => {
        const m = sessionStorage.getItem('clear-words-away')
        if (m === null) return
        sessionStorage.removeItem('clear-words-away')
        const key = Object.keys(localStorage).find((k) => k.startsWith('bv:last-seen:'))
        if (key) localStorage.setItem(key, m)
      })
      await serveWorldImage(page, await laden())
      await page.goto('command')
      await ready(page)

      // ── C1: the row keeps the bare figure; the tray says of what (she is laden, so Trade opened on Sell: Buy lists the city's goods) ──
      await page.getByTestId('trade-face-buy').click({ timeout: 120_000 })
      const row = page.locator('[data-testid="trade-good"]:has([data-testid="usual-pct"])').first()
      await expect(row).toBeVisible({ timeout: 120_000 })
      await expect(row.getByTestId('usual-pct')).toHaveText(/^\d+%$/)
      await row.click()
      const tray = page.getByTestId('good-tray')
      await expect(tray).toBeVisible()
      const said = tray.getByTestId('good-tray-price').getByTestId('usual-pct')
      await expect(said).toHaveText(/^\d+% of the usual price$/)
      // one line beside the price, whole
      expect(await said.evaluate((e) => e.getClientRects().length)).toBe(1)
      // the tray slides in: once it rests, the line is whole on the glass
      await expect.poll(() => onGlass(page, 'good-tray-price'), { timeout: 20_000 }).toBe(true)
      expect(await noSideways(page)).toBe(true)
      await shot('tray')
      await page.goBack()
      await expect(tray).toHaveCount(0)

      // ── C3: back after two minutes, nothing; after four, the card ──
      await comeBack(page, 'fleets', 2, 500)
      await expect(page.getByTestId('fleet-card').first()).toBeVisible({ timeout: 120_000 })
      await page.waitForTimeout(3000)
      await expect(page.getByTestId('away-card')).toHaveCount(0)
      await comeBack(page, 'fleets', 4, 500)
      const away = page.getByTestId('away-card')
      await expect(away).toBeVisible({ timeout: 120_000 })
      await expect(away).toHaveAttribute('data-money', '500')
      await expect(away.getByTestId('away-title')).toHaveText(/^While away · 4m/)
      expect(await onGlass(page, 'away-card')).toBe(true)
      await shot('away')
      await away.getByTestId('away-close').click()
      await expect(away).toHaveCount(0)
      // back again with the purse as it was: what already needed her when she left opens no card; after an hour and more it does
      const known = () => page.evaluate(() => (JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('bv:last-seen:'))!)!) as { needs?: string[] }).needs?.length ?? 0)
      await expect.poll(known, { timeout: 120_000 }).toBeGreaterThan(0)
      await comeBack(page, 'fleets', 4, 0)
      await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('bv:away-card:'))), { timeout: 60_000 }).toBe(false)
      await expect(away).toHaveCount(0)
      await comeBack(page, 'fleets', 70, 0)
      await expect(away).toBeVisible({ timeout: 120_000 })
      await expect(away.getByTestId('away-need').first()).toBeVisible()
      await away.getByTestId('away-close').click()
      await expect(away).toHaveCount(0)

      // ── C4: she lies in port: no line. She sails: every fleet is busy, and the tab says what to do meanwhile ──
      await expect(page.getByTestId('fleet-send-open').first()).toBeVisible({ timeout: 120_000 })
      await expect(page.getByTestId('fleets-meanwhile')).toHaveCount(0)
      await page.getByTestId('fleet-send-open').first().click()
      const send = sendTray(page)
      await expect(send).toBeVisible({ timeout: 120_000 })
      // a trip long enough to read the tab on (Lisbon's nearest harbours are a minute off)
      let sent = false
      for (const city of ['Malaga', 'Cadiz', 'Porto']) {
        await send.getByTestId('send-add').click()
        await send.getByTestId('send-city-find').fill(city)
        await send.getByTestId('send-city-row').first().click()
        if (await answered(page)) {
          sent = true
          break
        }
        await send.getByTestId('send-undo').click()
      }
      expect(sent, 'no city of the three could be sailed to').toBe(true)
      await sail(page)
      await page.getByTestId('nav-cell-/fleets').first().click()
      const line = page.getByTestId('fleets-meanwhile')
      await expect(line).toBeVisible({ timeout: 120_000 })
      await expect(line).toHaveText(/^While you wait\s*See jobs$/)
      // under everything the list holds, and whole on the glass
      const under = await page.evaluate(() => {
        const top = document.querySelector('[data-testid="fleets-meanwhile"]')!.getBoundingClientRect().top
        return [...document.querySelectorAll('[data-testid="fleets-list"] > *')].every((e) => e.getBoundingClientRect().bottom <= top + 1)
      })
      expect(under, 'the line stands over a part of the list').toBe(true)
      expect(await onGlass(page, 'fleets-meanwhile')).toBe(true)
      expect(await noSideways(page)).toBe(true)
      await shot('meanwhile')
      await page.getByTestId('fleets-meanwhile-jobs').click()
      await expect(page).toHaveURL(/\/command$/)
      await expect(page.getByTestId('jobs-face')).toBeVisible({ timeout: 120_000 })
      await shot('jobs')
    })

    test('Store goods with cargo in port rings a good on Cargo', async ({ page, request, baseURL }, info) => {
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await passOnDevice(page, BEFORE_CARGO)
      await serveWorldImage(page, await laden())
      await page.goto('fleets')
      await ready(page)
      const title = page.getByTestId('quest-title')
      await expect(title).toHaveAttribute('data-ready', 'true', { timeout: 120_000 })
      await expect(title).toHaveText('Store goods')
      await page.getByTestId('quest-show').click()
      await expect(page).toHaveURL(/\/cargo$/)
      await expect(page.locator('[data-quest-ring]')).toHaveAttribute('data-testid', 'cargo-line', { timeout: 60_000 })
      await page.screenshot({ path: info.outputPath(`${size.width}-store-ready.png`) })
    })

    test('Store goods with nothing to store says what it needs, and Show me goes to Buy', async ({ page, request, baseURL }, info) => {
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await passOnDevice(page, BEFORE_CARGO)
      await serveWorldImage(page, await empty())
      await page.goto('fleets')
      await ready(page)
      const title = page.getByTestId('quest-title')
      await expect(title).toHaveAttribute('data-ready', 'false', { timeout: 120_000 })
      await expect(title).toHaveText('Store goods: needs cargo in port')
      // the line is whole: inside the bar, nothing cut, nothing sideways
      expect(await page.getByTestId('quest-words').evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1)).toBe(true)
      expect(await onGlass(page, 'quest-bar')).toBe(true)
      expect(await noSideways(page)).toBe(true)
      await page.screenshot({ path: info.outputPath(`${size.width}-store-first.png`) })
      await page.getByTestId('quest-show').click()
      await expect(page).toHaveURL(/\/command$/)
      await expect(page.locator('[data-quest-ring]')).toHaveAttribute('data-testid', /^(basket-add|trade-face-buy)$/, { timeout: 60_000 })
      await page.screenshot({ path: info.outputPath(`${size.width}-store-buy.png`) })
    })
  })
}
