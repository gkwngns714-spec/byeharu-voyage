import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { LANDS_WITHIN_MS } from './arrivalWait.fixture'
import { answered, sail, sendTray } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { planFigures, stopLines, type StopDeal } from '../src/domain/route/weekPlan'
import { planSaid } from '../src/live/planSaid'
import { t } from '../src/lib/i18n'

// A PLANNED ROUTE NEVER STOPS SILENTLY (0603). The play-test: buy ½ or Max at a stop in Send, add another stop, Sail; the buy could
// not be filled whole, the order was refused, the rest of the route was cancelled, and no screen said so.
//   G1 (pure)  the tray's buy line is `BUY <good> UPTO <n>`; Planned counts the lot's own price where the server told it; the events
//              of a short plan are said in one line each.
//   G2         on a served build: a stop's Max is the server's (world.plan_buys: no more than her coin buys), with its reason under the
//              stepper; a route that buys Max at a later stop and goes on to a third city is sailed, and after her first arrival she
//              is either at sea again or the stop is named on her fleet's row. She is never idle with nothing said.

const WORLD = `
  update public.world_config set value = 'true'::jsonb
   where key in ('first_cargo_enabled', 'starter_fleet_enabled', 'week_prices_enabled', 'seen_prices_enabled', 'price_fall_enabled');
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';`
const world = () => patchedWorldImage('route-goes-on', async (pg) => void (await pg.exec(WORLD)))

const deal = (buy: Record<string, number>, sell: string[] = []): StopDeal => ({ buy, sell })
const event = (kind: string, payload: Record<string, unknown>) => ({ id: kind, kind, payload, at: '2026-12-27T00:00:00Z', ducats_delta: null, balance_after: null })

test('a planned buy is "up to N"; Planned counts the lot price the server told; a short plan is said in one line', () => {
  expect(stopLines([deal({ wine: 140.9 }, ['salt'])])[0].map((l) => l.text)).toEqual(['SELL salt ALL', 'BUY wine UPTO 140'])
  const prices = [{ wine: { buy: 10, sell: 8 } }, { wine: { buy: 30, sell: 25 } }]
  // listed 10 a unit; the lot of 100 really costs 1,143
  const told = planFigures([deal({ wine: 100 }), deal({}, ['wine'])], prices, {}, () => 1, undefined, undefined, undefined, () => 1143)
  expect(told.cost).toBe(1143)
  expect(told.planned).toBe(2500 - 1143)
  expect(planFigures([deal({ wine: 100 }), deal({}, ['wine'])], prices, {}, () => 1).cost).toBe(1000)
  const good = (g: string) => g
  const reason = (_: string | null, s: string | null) => s ?? ''
  expect(planSaid(event('BOUGHT', { good: 'Wine', qty: 118, planned: 140, why: 'daily cap' }), t, good, reason)).toBe('Bought 118 of 140 Wine · day limit')
  expect(planSaid(event('BOUGHT', { good: 'Wine', qty: 140, planned: 140 }), t, good, reason)).toBeNull()
  expect(planSaid(event('BOUGHT', { good: 'Wine', qty: 140 }), t, good, reason)).toBeNull()
  expect(planSaid(event('NOT_BOUGHT', { good: 'Wine', planned: 140, why: 'purse' }), t, good, reason)).toBe('Bought no Wine · coin')
  expect(planSaid(event('NOT_SOLD', { good: 'Wine', code: 'E_NO_CARGO', sentence: 'nothing to sell' }), t, good, reason)).toBe('Not sold: Wine · nothing to sell')
  expect(planSaid(event('PLAN_STOPPED', { code: 'E_CREW_SHORT', sentence: 'Crew 7 / 8' }), t, good, reason)).toBe('Route stopped · Crew 7 / 8')
})

const NAMES: Record<string, string> = {}

async function addStop(tray: Locator, code: string) {
  await tray.getByTestId('send-add').click()
  if (NAMES[code]) await tray.getByTestId('send-city-find').fill(NAMES[code])
  const row = tray.locator(`[data-testid="send-city-row"][data-port="${code}"]`)
  await expect(row).toBeVisible({ timeout: 60_000 })
  await row.click()
  await expect(tray.getByTestId('week-stop').last()).toHaveAttribute('data-port', code)
}

async function openSend(page: Page) {
  await page.getByTestId('nav-cell-/fleets').first().click()
  await page.getByTestId('fleet-send-open').first().click({ timeout: LANDS_WITHIN_MS })
  const tray = sendTray(page)
  await expect(tray).toBeVisible({ timeout: 120_000 })
  return tray
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) test.describe(`on a served build, ${viewport.width}`, () => {
  test.use({ locale: 'en-US', viewport })

  test('Max is what her coin buys, and a route that buys at a later stop goes on or says why not', async ({ page, request, baseURL }, info) => {
    test.setTimeout(4 * LANDS_WITHIN_MS + 600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await world())
    await page.goto('command')
    await ready(page)
    const title = page.getByTestId('quest-title')
    await expect(title).toHaveAttribute('data-city', /\S/, { timeout: 120_000 })
    const near = (await title.getAttribute('data-city'))!
    NAMES[near] = (await title.innerText()).match(/ to (.+)$/)?.[1].trim() ?? ''
    const third = near === 'OPO' ? 'SET' : 'OPO'
    NAMES[third] = near === 'OPO' ? 'Setubal' : 'Porto'

    const tray = await openSend(page)
    // ── WHERE SHE LIES: the dearest good's Max is the server's, and it is no more than her hold's room ──
    await tray.getByTestId('week-stop').first().click()
    await expect(tray.locator('[data-testid^="week-buy-"]').first()).toBeVisible({ timeout: 60_000 })
    const here = await tray.locator('[data-testid^="week-units-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.slice('week-units-'.length)))
    await expect(tray.getByTestId(`week-units-${here[0]}`), 'world.plan_buys never answered the open stop').toHaveAttribute('data-most', /\d/, { timeout: 120_000 })
    const before = await tray.boundingBox()
    await tray.getByTestId(`week-buy-${here[0]}`).locator('button', { hasText: /^(Max|All)$/ }).first().click({ timeout: 30_000 })
    // (the ceiling is asked again once she has chosen: it is read when that answer has landed)
    const at = async (name: string) => Number((await tray.getByTestId(`week-units-${here[0]}`).getAttribute(name)) ?? NaN)
    await expect.poll(async () => { const [n, top] = [await at('data-value'), await at('data-most')]; return n > 0 && n <= top }, { timeout: 60_000, message: 'her count is not within the served ceiling' }).toBe(true)
    const most = await at('data-most')
    await expect(tray.getByTestId(`week-buy-${here[0]}`).getByTestId('stepper-why')).toContainText(/\S/)
    expect(await tray.boundingBox(), 'the tray moved when the ceiling landed').toEqual(before)
    await page.screenshot({ path: info.outputPath('send-max-here.png') })
    // (nothing is bought here: the trip below buys at the next stop)
    await tray.getByTestId(`week-units-${here[0]}`).locator('button').first().click()
    await expect.poll(async () => Number(await tray.getByTestId(`week-units-${here[0]}`).getAttribute('data-value')), { timeout: 30_000 }).toBeLessThan(most)
    const figure = tray.getByTestId(`week-buy-${here[0]}`).getByTestId('stepper-figure')
    await figure.click()
    await page.keyboard.press('Control+A')
    await page.keyboard.type('0')
    await page.keyboard.press('Enter')
    await tray.getByTestId('send-face-back').click()

    // ── THE PLAY-TEST'S ROUTE: sell all and buy Max at the next stop, then a third city ──
    await addStop(tray, near)
    await tray.getByTestId('week-stop').last().click()
    await expect(tray.locator('[data-testid^="week-buy-"]').first()).toBeVisible({ timeout: 60_000 })
    const there = await tray.locator('[data-testid^="week-units-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.slice('week-units-'.length)))
    await expect(tray.getByTestId(`week-units-${there[0]}`), 'world.plan_buys never answered the later stop').toHaveAttribute('data-most', /\d/, { timeout: 120_000 })
    await tray.getByTestId(`week-buy-${there[0]}`).locator('button', { hasText: /^(Max|All)$/ }).first().click({ timeout: 30_000 })
    const wish = Number(await tray.getByTestId(`week-units-${there[0]}`).getAttribute('data-value'))
    expect(wish, 'Max at the later stop is nothing').toBeGreaterThan(0)
    await tray.getByTestId('send-face-back').click()
    await addStop(tray, third)
    expect(await answered(page), 'the plan is refused').toBe(true)
    await expect(tray.getByTestId('week-figures')).toHaveAttribute('data-planned', /\d/, { timeout: 120_000 })
    await page.screenshot({ path: info.outputPath('send-route.png') })
    await sail(page)

    // ── SHE ARRIVES AT THE FIRST STOP, AND THEN: at sea again, or the stop is named on her row. Never idle with nothing said ──
    await page.getByTestId('nav-cell-/fleets').first().click()
    const card = page.getByTestId('fleet-card').first()
    await expect(card).toHaveAttribute('data-berth', 'sea', { timeout: 120_000 })
    const arrival = page.getByTestId('arrival-card')
    await expect(arrival, 'she never arrived at the first stop').toBeVisible({ timeout: LANDS_WITHIN_MS })
    await page.screenshot({ path: info.outputPath('arrival.png') })
    const said = await arrival.getByTestId('arrival-short').allInnerTexts()
    console.log(`ROUTE_GOES_ON ${JSON.stringify({ near, third, good: there[0], wish, said })}`)
    await page.getByTestId('arrival-close').click()
    const stopped = page.getByTestId('route-stopped').first()
    await expect
      .poll(async () => ((await card.getAttribute('data-berth')) === 'sea' ? 'sea' : (await stopped.count()) > 0 ? 'said' : 'idle'), {
        timeout: 180_000,
        message: 'after her first stop she is neither at sea again nor named as stopped',
      })
      .not.toBe('idle')
    await page.screenshot({ path: info.outputPath('after-first-stop.png') })
  })
})
