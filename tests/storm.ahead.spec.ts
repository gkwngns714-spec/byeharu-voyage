import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { answered, sail, sendTray, still } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { seaChoiceOf } from '../src/live/seaChoiceOf'
import { stormOf, stormTerms } from '../src/live/stormWords'
import type { LedgerEvent, SeaChoice, SeaOption } from '../src/lib/rpc'

// STORM AHEAD (0597, docs/design/worthy-2026-12-27.md slice 1). On a world with production's switches lit and every trip meeting a
// storm (so the test does not wait on dice), at 390 and 1280:
//   S1  THE SEND SHEET shows the storm line for THIS cargo (the sure loss, the odds and the possible loss), two chips, her last answer
//       lit; a press lights the other chip and moves nothing.
//   S2  AT SEA her fleet's row (Fleets and HQ) shows the storm she met with the same figures, the answer she gave on Send lit, and
//       until when she can change it; a press changes it.
//   S3  THE ARRIVAL CARD says what happened, and her week's Earned is the card's Profit (the storm's loss is in both).
//   S4  PLANNED AGAINST EARNED: the same trip with no storm leaves Planned less the sale's own tax, wages and dock fee; with the storm
//       it leaves exactly the storm's line less than that.

const WORLD = `
  update public.world_config set value = 'true'::jsonb
   where key in ('first_cargo_enabled', 'starter_fleet_enabled', 'week_prices_enabled', 'seen_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled',
                 'sea_choices_enabled', 'sea_orders_enabled');
  update public.world_config set value = to_jsonb(1) where key = 'sea_choices_chance';
  update public.world_config set value = to_jsonb(0) where key in ('sea_choices_trip_min_s', 'sea_choices_after_sales', 'sea_choices_full_s');
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000, reserve = 0;`
const world = () => patchedWorldImage('storm-ahead', async (pg) => void (await pg.exec(WORLD)))
// the same world with no storm on any trip: what the same first cargo leaves when the sea asks nothing
const calmWorld = () =>
  patchedWorldImage('storm-ahead-calm', async (pg) => void (await pg.exec(`${WORLD} update public.world_config set value = to_jsonb(0) where key = 'sea_choices_chance';`)))

/** The first cargo's trip on the calm world: Send's Planned and the arrival's Profit. The stormy trips are held against it. */
let calm: { planned: number; net: number } | null = null

// ── PURE: the sentence, and the event the arrival card reads ──
const option = (key: string, p: number, win: number, lose: number, safe: boolean): SeaOption => ({ key, p, win, lose, ev: Math.round(p * win + (1 - p) * lose), safe })
const en = (key: string) => ({ 'hq.sea_shelter': 'Shelter', 'hq.sea_push': 'Push on' })[key] ?? key

test('the storm sentence prints a sure loss as one coin and a gamble as the odds and coin of each end; no answer is marked', () => {
  const said = stormTerms(en as never, [option('shelter', 1, -1900, -1900, true), option('push', 0.82, 0, -6100, false)])
  expect(said.replace(/\u00a0/g, ' ').replace(/[^\x20-\x7e\u2212·]/g, '').replace(/ +/g, ' ').trim()).toBe('Shelter \u22121,900 · Push on 82%: 0 · 18%: \u22126,100')
  expect(said).not.toMatch(/best|expected/i)
})

test('a fleet reads its own storm among the open choices, and the arrival card reads the settled one', () => {
  const choice = (fleet: string, kind: SeaChoice['kind']) => ({ fleet, kind, id: `${fleet}-${kind}` }) as unknown as SeaChoice
  expect(stormOf([choice('a', 'wreck'), choice('b', 'storm'), choice('a', 'storm')], 'a')?.id).toBe('a-storm')
  expect(stormOf([choice('b', 'storm')], 'a')).toBeNull()
  const ev = (payload: Record<string, unknown>) => ({ id: 'e1', kind: 'SEA_CHOICE', payload }) as unknown as LedgerEvent
  expect(seaChoiceOf(ev({ kind: 'storm', option: 'push', good: true, amount: 0, by: 'order' }))).toMatchObject({ option: 'push', good: true, amount: 0, by: 'order' })
  expect(seaChoiceOf(ev({ kind: 'storm', option: 'push', good: false, amount: -6100, by: 'you' }))).toMatchObject({ good: false, amount: -6100, by: 'you' })
  // what her purse could not pay is owed, and the card says so
  expect(seaChoiceOf(ev({ kind: 'storm', option: 'push', good: false, amount: -1100, full: -6100, owed: 5000, by: 'order' }))).toMatchObject({ amount: -1100, owed: 5000 })
  expect(seaChoiceOf(ev({ kind: 'storm', option: 'shelter', good: true, amount: -1900, by: 'order' }))?.owed).toBe(0)
})

async function shoot(page: Page, name: string, out: (file: string) => string) {
  await page.waitForTimeout(600)
  await page.screenshot({ path: out(`${name}.png`) })
}

const plain = (s: string | null) => (s ?? '').replace(/\s+/g, ' ').trim()
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)

test.describe('the same trip with no storm', () => {
  test.use({ locale: 'en-US', viewport: { width: 390, height: 844 } })
  test('no storm: the card has no storm line, and Earned is the card\'s Profit', async ({ page, request, baseURL }) => {
    test.setTimeout(LANDING_TEST_TIMEOUT_MS + 300_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await calmWorld())
    await page.goto('command')
    await ready(page)
    const title = page.getByTestId('quest-title')
    await expect(title).toHaveAttribute('data-city', /\S/, { timeout: 120_000 })
    const city = (await title.getAttribute('data-city'))!
    const name = (await title.innerText()).match(/ to (.+)$/)?.[1].trim() ?? null
    await page.getByTestId('nav-cell-/fleets').first().click()
    await page.getByTestId('fleet-send-open').first().click({ timeout: 120_000 })
    const tray = sendTray(page)
    await tray.getByTestId('send-add').click()
    if (name) await tray.getByTestId('send-city-find').fill(name)
    await tray.locator(`[data-testid="send-city-row"][data-port="${city}"]`).click()
    expect(await answered(page), `${city} is refused`).toBe(true)
    await expect(tray.getByTestId('storm-order')).toBeVisible({ timeout: 60_000 })
    const planned = Number(await tray.getByTestId('week-figures').getAttribute('data-planned'))
    await sail(page)
    await page.getByTestId('nav-cell-/fleets').first().click()
    const card = await arrivalCard(page, 'the calm trip')
    await expect(card.getByTestId('arrival-sale').first()).toContainText(/^Sold \d/)
    await expect(card.getByTestId('arrival-sea')).toHaveCount(0)
    await expect(page.getByTestId('storm-ahead')).toHaveCount(0)
    const net = Number(await card.getAttribute('data-net'))
    // Planned is what Earned will be (0600), and is read the moment Sail is ready: a figure still without the sale's tax, wages and dock
    // fee is never shown as Planned (PR #1053's run read 1,610 where the trip left 1,283)
    expect(Math.abs(planned - net), `Send planned ${planned}, the trip left ${net}`).toBeLessThanOrEqual(2)
    calm = { planned, net }
  })
})

for (const size of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const) {
  test.describe(`${size.width}`, () => {
    test.use({ locale: 'en-US', viewport: size })

    test('a storm is asked on Send, shown on her row at sea, and told on the arrival card', async ({ page, request, baseURL }, info) => {
      test.setTimeout(LANDING_TEST_TIMEOUT_MS + 300_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      const out = (file: string) => info.outputPath(`${size.width}-${file}`)
      await serveWorldImage(page, await world())
      await page.goto('command')
      await ready(page)
      const title = page.getByTestId('quest-title')
      await expect(title).toHaveAttribute('data-city', /\S/, { timeout: 120_000 })
      const city = (await title.getAttribute('data-city'))!
      const name = (await title.innerText()).match(/ to (.+)$/)?.[1].trim() ?? null

      // ── S1: THE SEND SHEET ──
      await page.getByTestId('nav-cell-/fleets').first().click()
      await page.getByTestId('fleet-send-open').first().click({ timeout: 120_000 })
      const tray = sendTray(page)
      await expect(tray).toBeVisible({ timeout: 120_000 })
      await tray.getByTestId('send-add').click()
      if (name) await tray.getByTestId('send-city-find').fill(name)
      await tray.locator(`[data-testid="send-city-row"][data-port="${city}"]`).click()
      await expect(tray.getByTestId('week-stop').last()).toHaveAttribute('data-port', city)
      expect(await answered(page), `${city} is refused`).toBe(true)
      const order = tray.getByTestId('storm-order')
      await order.scrollIntoViewIfNeeded()
      await expect(order).toBeVisible({ timeout: 60_000 })
      // nobody chose yet: the safe answer is lit
      await expect(order).toHaveAttribute('data-order', 'shelter')
      await expect(tray.getByTestId('storm-order-shelter')).toHaveAttribute('aria-pressed', 'true')
      const terms = tray.getByTestId('storm-order-terms')
      await expect(terms).toHaveText(/Shelter \u2212[\d,]+.* · Push on \d+%: 0.* · \d+%: \u2212[\d,]+/)
      const stake = Number(await order.getAttribute('data-stake'))
      const planned = Number(await tray.getByTestId('week-figures').getAttribute('data-planned'))
      expect(stake, 'the first cargo sets a stake').toBeGreaterThan(200)
      const sheet = plain(await terms.innerText())
      await expect(order).not.toContainText(/best/i)
      await shoot(page, 'send', out)
      // a press lights the other chip and moves nothing
      const before = await still(page)
      await tray.getByTestId('storm-order-push').click()
      await expect(order).toHaveAttribute('data-order', 'push')
      await expect(tray.getByTestId('storm-order-push')).toHaveAttribute('aria-pressed', 'true')
      expect(await still(page), 'a press on a storm chip moved the tray, Sail or the Map').toEqual(before)
      expect(plain(await terms.innerText())).toBe(sheet)
      expect(await noOverflow(page)).toBe(false)
      await shoot(page, 'send-push', out)
      await sail(page)

      // ── S2: AT SEA, HER ROW ON FLEETS ──
      await page.getByTestId('nav-cell-/fleets').first().click()
      const ahead = page.getByTestId('storm-ahead').first()
      await expect(ahead).toBeVisible({ timeout: 120_000 })
      await expect(ahead).toHaveAttribute('data-answer', 'push')
      await expect(ahead).toHaveAttribute('data-stake', String(stake))
      await expect(ahead.getByTestId('storm-ahead-line')).toHaveText(/^Storm ahead\s*Push on\s*change until/)
      // the same odds and coin the sheet showed
      expect(plain(await ahead.getByTestId('storm-ahead-terms').innerText())).toBe(sheet)
      expect(await noOverflow(page)).toBe(false)
      await shoot(page, 'sea-fleets', out)
      // a press changes her answer; the strip keeps its box
      const box = await ahead.boundingBox()
      await ahead.getByTestId('storm-ahead-shelter').click()
      await expect(ahead).toHaveAttribute('data-answer', 'shelter', { timeout: 60_000 })
      expect(await ahead.boundingBox()).toEqual(box)
      await shoot(page, 'sea-fleets-shelter', out)

      // ── S2: AND ON HQ ──
      await page.getByTestId('nav-cell-/city').first().click()
      const onHq = page.getByTestId('hq-route-row').getByTestId('storm-ahead')
      await expect(onHq).toBeVisible({ timeout: 120_000 })
      await expect(onHq).toHaveAttribute('data-answer', 'shelter')
      expect(await noOverflow(page)).toBe(false)
      await shoot(page, 'sea-hq', out)

      // ── S3: THE ARRIVAL CARD ──
      const card = await arrivalCard(page, `storm ahead at ${size.width}`)
      const sea = card.getByTestId('arrival-sea')
      await expect(sea).toBeVisible({ timeout: 60_000 })
      await expect(sea).toHaveAttribute('data-kind', 'storm')
      await expect(sea).toHaveAttribute('data-by', 'you')
      await expect(sea).toContainText(/Storm\s*· Sheltered/)
      const loss = Number(await sea.getAttribute('data-amount'))
      expect(loss, 'Shelter is a sure fifth of the stake').toBe(-Math.round(stake * 0.2))
      await expect(card.getByTestId('arrival-sale').first()).toContainText(/^Sold \d/)
      await shoot(page, 'card', out)
      // the storm's loss is in the trip's Profit, and the week's Earned is that Profit
      const net = Number(await card.getAttribute('data-net'))
      // S4: against the same trip with no storm (run above): the same Planned, and a Profit less by exactly the storm's line
      if (calm) {
        expect(planned, 'the same first cargo was planned').toBe(calm.planned)
        expect(calm.net - net, 'the storm trip left exactly the storm\'s line less').toBe(-loss)
      }
      await expect(page.getByTestId('hq-route-row').first()).toHaveAttribute('data-earned', String(net), { timeout: 120_000 })
      await expect(page.getByTestId('storm-ahead')).toHaveCount(0)
      await shoot(page, 'after', out)
    })
  })
}

test('0602: a calm held to no hours says nothing in the voyage report; any other day keeps its line', async () => {
  const { saysNothing } = await import('../src/features/ledger/headline')
  expect(saysNothing('Day 1. Becalmed: 0 hours lost.')).toBe(true)
  expect(saysNothing('Day 2. Becalmed: 0.00 hours lost.')).toBe(true)
  expect(saysNothing('Day 1. Becalmed: 0.94 hours lost.')).toBe(false)
  expect(saysNothing('Day 1. Becalmed: 10 hours lost.')).toBe(false)
  // a storm day that did harm keeps its line: it tells the hull, and never told the hours
  expect(saysNothing('Day 1. Gale: hull −12.')).toBe(false)
  expect(saysNothing('Day 3. A quiet watch; nothing to report.')).toBe(false)
})
