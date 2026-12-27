import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { answered, sail, sendTray } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { canDive, canTake, laterWreck, wreckEndOf, wreckEndWords, wreckOf, wreckPile, wreckTerms } from '../src/live/wreckWords'
import type { LedgerEvent, Wreck } from '../src/lib/rpc'

// A WRECK IS DIVED (0613). On a world with the switch lit, every trip sighting a wreck and the dives' odds fixed (the first two come
// up, the third fails: the test does not wait on dice; proof 307 plays the real odds), at 390 x 844 and 1440 x 900:
//   W1  SIGHTED   her fleet's row at sea (Fleets) shows the wreck: an empty pile, the next dive as the server will draw it, two presses
//                 of 44 px or more; nothing overflows; no word says which press is wise.
//   W2  DIVED     a press brings up the units the row printed; the strip keeps its box and its presses stand where they were.
//   W3  TAKEN     (390) Take it: the pile is aboard, the presses unlit, the strip still there until she lands; HQ's row says the same.
//       FAILED    (1440) the third dive fails: the pile is lost, the row says the hull it took; the strip keeps its box.
//   W4  THE ARRIVAL CARD says it in one line, and the week's Earned is the card's Profit.
//   W5  PASSED    (390) a wreck nobody presses passes at her arrival: no line on the card, nothing on her row.

const WORLD = `
  update public.world_config set value = 'true'::jsonb
   where key in ('first_cargo_enabled', 'starter_fleet_enabled', 'week_prices_enabled', 'seen_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled',
                 'wreck_dive_enabled');
  update public.world_config set value = to_jsonb(1) where key = 'wreck_chance';
  update public.world_config set value = to_jsonb(0) where key in ('wreck_trip_min_s', 'wreck_appear_at', 'wreck_unit_min', 'sea_choices_after_sales', 'hazard_p_max');
  update public.world_config set value = to_jsonb(0.05) where key = 'wreck_stake_pct';
  update public.world_config set value = '[{"p": 1, "g": 1}, {"p": 1, "g": 1}, {"p": 0, "g": 1.5}]'::jsonb where key = 'wreck_steps';
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000, reserve = 0;`
const world = () => patchedWorldImage('wreck-dive', async (pg) => void (await pg.exec(WORLD)))

// ── PURE: the row's words, and the event the arrival card reads ──
const en = (key: string, vars?: Record<string, string | number>) => {
  const words: Record<string, string> = {
    'hq.wreckPile': 'Pile {n} {good}',
    'hq.wreckPileNone': 'Pile empty',
    'hq.wreckDive': 'Dive {pct}%: +{n} {good}',
    'hq.wreckFail': '{pct}%: lose pile, {hull}% damage',
    'hq.wreckFailBare': '{pct}%: {hull}% damage',
    'hq.wreckAboard': 'On board: {n} {good}',
    'hq.wreckLost': 'Lost {n} {good} · {hull}% damage',
    'hq.wreckLostBare': 'Nothing found · {hull}% damage',
    'hq.wreckLostRow': 'Lost {n} {good}',
    'hq.wreckLostNone': 'Nothing found',
    'hq.wreckHullLost': '{hull}% damage',
    'hq.wreckHold': 'Hold full',
    'hq.wreckHull': 'Too damaged',
    'hq.wreckDeep': 'Nothing deeper',
  }
  return (words[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => String(vars?.[k] ?? ''))
}
const wreck = (over: Partial<Wreck>): Wreck => ({
  id: 'v1', fleet: 'f1', fleet_name: 'Gaivota', good: 'toledo-blades', good_name: 'Toledo Blades', pile: 0, dives: 0, state: 'open', by: null,
  appears_at: '2026-12-28T00:00:10Z', deadline: '2026-12-28T00:05:00Z', last: null,
  next: { n: 1, p: 0.85, units: 2, good: 'toledo-blades', hull_pct: 5, hull: 20, can: true, why: null }, ...over,
})

test('the row prints the pile, the next dive as the server will draw it and what a failure costs; no press is marked as wise', () => {
  const t = en as never
  const first = wreck({})
  expect(wreckPile(t, first)).toBe('Pile empty')
  expect(wreckTerms(t, first)).toBe('Dive 85%: +2 Toledo Blades · 15%: 5% damage')
  const second = wreck({ pile: 2, dives: 1, next: { ...first.next!, n: 2, p: 0.75 } })
  expect(wreckPile(t, second)).toBe('Pile 2 Toledo Blades')
  expect(wreckTerms(t, second)).toBe('Dive 75%: +2 Toledo Blades · 25%: lose pile, 5% damage')
  expect(`${wreckPile(t, second)} ${wreckTerms(t, second)}`).not.toMatch(/best|expected|average|should/i)
  expect([canDive(first), canTake(first), canDive(second), canTake(second)]).toEqual([true, false, true, true])
  // not offered: her hold, her hull, nothing deeper; she may still take what she found
  const full = wreck({ pile: 4, dives: 2, next: { ...first.next!, n: 3, units: 0, can: false, why: 'hold' } })
  expect([wreckTerms(t, full), canDive(full), canTake(full)]).toEqual(['Hold full', false, true])
  expect(wreckTerms(t, wreck({ next: { ...first.next!, can: false, why: 'hull' } }))).toBe('Too damaged')
  expect(wreckTerms(t, wreck({ pile: 17, dives: 5, next: null }))).toBe('Nothing deeper')
  // ended
  const taken = wreck({ pile: 4, dives: 2, state: 'taken', by: 'you', next: null })
  expect([wreckPile(t, taken), wreckTerms(t, taken), canDive(taken), canTake(taken)]).toEqual(['On board: 4 Toledo Blades', '', false, false])
  const lost = wreck({ pile: 0, dives: 3, state: 'lost', next: null, last: { n: 3, good: false, lost: 4, hull_pct: 5, p: 0.65 } })
  expect([wreckPile(t, lost), wreckTerms(t, lost)]).toEqual(['Lost 4 Toledo Blades', '5% damage'])
  expect(wreckPile(t, wreck({ dives: 1, state: 'lost', next: null, last: { n: 1, good: false, lost: 0, hull_pct: 5, p: 0.85 } }))).toBe('Nothing found')
})

test('a fleet reads its own wreck once it is shown; a press\'s own answer stands over an older read; the arrival card reads the event', () => {
  const at = Date.parse('2026-12-28T00:00:10Z')
  const open = [wreck({ id: 'a', fleet: 'fa' }), wreck({ id: 'b', fleet: 'fb', state: 'passed' })]
  expect(wreckOf(open, 'fa', at)?.id).toBe('a')
  expect(wreckOf(open, 'fa', at - 1), 'a wreck is not shown before the instant the server names').toBeNull()
  expect(wreckOf(open, 'fb', at), 'a wreck that passed is not drawn').toBeNull()
  expect(wreckOf(open, 'fc', at)).toBeNull()
  const read = wreck({ dives: 1, pile: 2 })
  expect(laterWreck(read, wreck({ dives: 2, pile: 4 }))?.pile).toBe(4)
  expect(laterWreck(wreck({ dives: 2, pile: 4 }), read)?.pile).toBe(4)
  expect(laterWreck(read, wreck({ dives: 1, pile: 2, state: 'taken' }))?.state).toBe('taken')
  expect(laterWreck(read, wreck({ id: 'other', dives: 9 }))?.id).toBe('v1')
  expect(laterWreck(null, read)).toBe(read)
  const ev = (payload: Record<string, unknown>) => ({ id: 'e1', kind: 'WRECK', payload }) as unknown as LedgerEvent
  const took = wreckEndOf(ev({ fleet: 'Gaivota', result: 'taken', good: 'toledo-blades', good_name: 'Toledo Blades', qty: 4, dives: 2, hull_pct: 0, by: 'arrival' }))
  expect(took).toMatchObject({ result: 'taken', qty: 4, good: 'Toledo Blades' })
  expect(wreckEndWords(en as never, took!)).toBe('On board: 4 Toledo Blades')
  const gone = wreckEndOf(ev({ fleet: 'Gaivota', result: 'lost', good: 'toledo-blades', good_name: 'Toledo Blades', qty: 4, dives: 3, hull_pct: 5 }))
  expect(wreckEndWords(en as never, gone!)).toBe('Lost 4 Toledo Blades · 5% damage')
  expect(wreckEndOf({ id: 'e2', kind: 'SEA_CHOICE', payload: {} } as unknown as LedgerEvent)).toBeNull()
})

async function shoot(page: Page, name: string, out: (file: string) => string) {
  await page.waitForTimeout(600)
  await page.screenshot({ path: out(`${name}.png`) })
}
const plain = (s: string | null) => (s ?? '').replace(/\s+/g, ' ').trim()
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
/** No word of the strip is cut: nothing in it is wider than its box. */
const cut = (strip: Locator) => strip.evaluate((el) => [el, ...el.querySelectorAll('*')].some((n) => n.scrollWidth > n.clientWidth + 1))
const boxes = async (strip: Locator) => ({
  strip: await strip.boundingBox(),
  dive: await strip.getByTestId('wreck-ahead-dive').boundingBox(),
  take: await strip.getByTestId('wreck-ahead-take').boundingBox(),
})

/** Her first cargo, sent to the quest's city; she is at sea when this returns. */
async function sendFirstCargo(page: Page) {
  await page.goto('command')
  await ready(page)
  const title = page.getByTestId('quest-title')
  await expect(title).toHaveAttribute('data-city', /\S/, { timeout: 120_000 })
  const city = (await title.getAttribute('data-city'))!
  const name = (await title.innerText()).match(/ to (.+)$/)?.[1].trim() ?? null
  await page.getByTestId('nav-cell-/fleets').first().click()
  await page.getByTestId('fleet-send-open').first().click({ timeout: 120_000 })
  const tray = sendTray(page)
  await expect(tray).toBeVisible({ timeout: 120_000 })
  await tray.getByTestId('send-add').click()
  if (name) await tray.getByTestId('send-city-find').fill(name)
  await tray.locator(`[data-testid="send-city-row"][data-port="${city}"]`).click()
  expect(await answered(page), `${city} is refused`).toBe(true)
  await sail(page)
  await page.getByTestId('nav-cell-/fleets').first().click()
}

for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const) {
  test.describe(`${size.width}`, () => {
    test.use({ locale: 'en-US', viewport: size })

    test(`a wreck is sighted on her row, dived, ${size.width === 390 ? 'taken' : 'lost to a failed dive'}, and told on the arrival card`, async ({ page, request, baseURL }, info) => {
      test.setTimeout(LANDING_TEST_TIMEOUT_MS + 300_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      const out = (file: string) => info.outputPath(`${size.width}-${file}`)
      await serveWorldImage(page, await world())
      await sendFirstCargo(page)

      // ── W1: SIGHTED ──
      const strip = page.getByTestId('wreck-ahead').first()
      await expect(strip).toBeVisible({ timeout: 120_000 })
      await expect(strip).toHaveAttribute('data-state', 'open')
      await expect(strip).toHaveAttribute('data-pile', '0')
      await expect(strip).toHaveAttribute('data-next', '1')
      const units = Number(await strip.getAttribute('data-units'))
      expect(units, 'the first dive brings up whole units').toBeGreaterThanOrEqual(1)
      await expect(strip.getByTestId('wreck-ahead-line')).toHaveText(/^Wreck\s*until/)
      await expect(strip.getByTestId('wreck-ahead-pile')).toHaveText('Pile empty')
      const terms = strip.getByTestId('wreck-ahead-terms')
      await expect(terms).toHaveText(new RegExp(`^Dive 100%: \\+${units} .+ · 0%: 5% damage$`))
      await expect(strip).not.toContainText(/best|expected|average/i)
      await expect(strip.getByTestId('wreck-ahead-dive')).toBeEnabled()
      await expect(strip.getByTestId('wreck-ahead-take')).toBeDisabled()
      const at = await boxes(strip)
      expect(Math.min(at.dive!.height, at.take!.height), 'each press is 44 px or more').toBeGreaterThanOrEqual(44)
      expect(Math.min(at.dive!.width, at.take!.width)).toBeGreaterThanOrEqual(44)
      expect(await noOverflow(page)).toBe(false)
      expect(await cut(strip), 'a word of the strip is cut').toBe(false)
      await expect(page.getByTestId('storm-ahead')).toHaveCount(0)
      await shoot(page, 'sighted', out)

      // ── W2: DIVED: the units printed come up; nothing moves ──
      await strip.getByTestId('wreck-ahead-dive').click()
      await expect(strip).toHaveAttribute('data-pile', String(units), { timeout: 60_000 })
      await expect(strip).toHaveAttribute('data-next', '2')
      await expect(strip.getByTestId('wreck-ahead-pile')).toHaveText(new RegExp(`^Pile ${units} `))
      await expect(terms).toHaveText(/^Dive 100%: \+\d+ .+ · 0%: lose pile, 5% damage$/)
      await expect(strip.getByTestId('wreck-ahead-take')).toBeEnabled()
      expect(await boxes(strip), 'a dive moved the strip or a press').toEqual(at)
      await shoot(page, 'dived', out)
      await strip.getByTestId('wreck-ahead-dive').click()
      await expect(strip).toHaveAttribute('data-next', '3', { timeout: 60_000 })
      const pile = Number(await strip.getAttribute('data-pile'))
      expect(pile).toBeGreaterThanOrEqual(units * 2)
      const good = plain(await strip.getByTestId('wreck-ahead-pile').innerText()).replace(/^Pile \d+ /, '')

      if (size.width === 390) {
        // ── W3: TAKEN ──
        await strip.getByTestId('wreck-ahead-take').click()
        await expect(strip).toHaveAttribute('data-state', 'taken', { timeout: 60_000 })
        await expect(strip.getByTestId('wreck-ahead-pile')).toHaveText(`On board: ${pile} ${good}`)
        await expect(strip.getByTestId('wreck-ahead-dive')).toBeDisabled()
        await expect(strip.getByTestId('wreck-ahead-take')).toBeDisabled()
        expect(await boxes(strip), 'Take it moved the strip or a press').toEqual(at)
        await shoot(page, 'taken', out)
        await page.getByTestId('nav-cell-/city').first().click()
        const onHq = page.getByTestId('hq-route-row').getByTestId('wreck-ahead')
        await expect(onHq).toBeVisible({ timeout: 120_000 })
        await expect(onHq).toHaveAttribute('data-state', 'taken')
        expect(await noOverflow(page)).toBe(false)
        await shoot(page, 'taken-hq', out)
      } else {
        // ── W3: FAILED (the third dive's chance is 0 on this world) ──
        await expect(terms).toHaveText(/^Dive 0%: \+\d+ .+ · 100%: lose pile, 5% damage$/)
        await strip.getByTestId('wreck-ahead-dive').click()
        await expect(strip).toHaveAttribute('data-state', 'lost', { timeout: 60_000 })
        await expect(strip.getByTestId('wreck-ahead-pile')).toHaveText(`Lost ${pile} ${good}`)
        await expect(terms).toHaveText('5% damage')
        await expect(strip.getByTestId('wreck-ahead-dive')).toBeDisabled()
        await expect(strip.getByTestId('wreck-ahead-take')).toBeDisabled()
        expect(await boxes(strip), 'a failed dive moved the strip or a press').toEqual(at)
        expect(await cut(strip)).toBe(false)
        await shoot(page, 'failed', out)
        await page.getByTestId('nav-cell-/city').first().click()
      }

      // ── W4: THE ARRIVAL CARD ──
      const card = await arrivalCard(page, `a wreck at ${size.width}`)
      const line = card.getByTestId('arrival-wreck')
      await expect(line).toBeVisible({ timeout: 60_000 })
      await expect(line).toHaveCount(1)
      if (size.width === 390) {
        await expect(line).toHaveAttribute('data-result', 'taken')
        await expect(line).toHaveAttribute('data-qty', String(pile))
        expect(plain(await line.innerText())).toBe(`Wreck · On board: ${pile} ${good}`)
      } else {
        await expect(line).toHaveAttribute('data-result', 'lost')
        expect(plain(await line.innerText())).toBe(`Wreck · Lost ${pile} ${good} · 5% damage`)
      }
      await expect(card.getByTestId('arrival-sale').first()).toContainText(/^Sold \d/)
      expect(await noOverflow(page)).toBe(false)
      await shoot(page, 'card', out)
      // Earned is the card's Profit, whatever the wreck gave
      const net = Number(await card.getAttribute('data-net'))
      await expect(page.getByTestId('hq-route-row').first()).toHaveAttribute('data-earned', String(net), { timeout: 120_000 })
      await expect(page.getByTestId('wreck-ahead')).toHaveCount(0)
      await shoot(page, 'after', out)
    })
  })
}

test.describe('nobody presses', () => {
  test.use({ locale: 'en-US', viewport: { width: 390, height: 844 } })
  test('a wreck nobody presses passes at her arrival: the card has no wreck line and her row is clear', async ({ page, request, baseURL }, info) => {
    test.setTimeout(LANDING_TEST_TIMEOUT_MS + 300_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await world())
    await sendFirstCargo(page)
    const strip = page.getByTestId('wreck-ahead').first()
    await expect(strip).toBeVisible({ timeout: 120_000 })
    await expect(strip).toHaveAttribute('data-state', 'open')
    const card = await arrivalCard(page, 'a wreck nobody pressed')
    await expect(card.getByTestId('arrival-sale').first()).toContainText(/^Sold \d/)
    await expect(card.getByTestId('arrival-wreck')).toHaveCount(0)
    await expect(page.getByTestId('wreck-ahead')).toHaveCount(0)
    await page.waitForTimeout(600)
    await page.screenshot({ path: info.outputPath('390-passed.png') })
  })
})
