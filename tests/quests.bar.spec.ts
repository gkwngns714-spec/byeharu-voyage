import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { readMapSquares } from '../src/chart/squares'
import { goToPoint } from '../src/chart/goTo'
import { QUEST_FACES, currentQuest } from '../src/domain/quests'
import { SQUARE_GOAL_ASKS, squareGoalOf, squareGoalOrder, squareGoalVerdict } from '../src/domain/squares'
import type { QuestStep } from '../src/lib/rpc'
import { ready, reachable } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// THE ONE GUIDE: THE QUEST LINE (0571, 0581; owner's UX plan 2026-12-15 §4, docs/design/ux-review-2026-12-15/PLAN.md).
// A new company with her first cargo aboard, as production founds her, at 320, 390 and 1440 px:
//   Q1  THE LINE is inside the top bar, its words whole, Show me beside them; nothing scrolls sideways; no Skip, no other guide.
//   Q2  SHOW ME rings a fleet's Send; it presses nothing. The ring still stands after 20 s, and goes when the tab changes.
//   Q3  A LOOK STEP passes by her own press on the ringed row.
//   Q4  HIDE in Menu takes the line away (the server's flag; proof 274); SHOW brings it back.
// And every step's ring finds ONE shown button or row on its tab, never a whole list.
//   Q5  WEEK'S END IS THE LAST STEP AND A COUNTDOWN (0587, launch decision 3): "Results in 6d 13h", the top bar's own week clock.
// 0595: SECOND FLEET IS THE SIXTH STEP, right after her first route (it was the eighth): what she can do while her only ship sails.
//   Q6  THE NEXT SQUARE IS THE STANDING GOAL (owner 2026-12-27, "make this game a game"; src/domain/squares). Once her quests are
//       done, or only the week's countdown is left, the line says "Open the next square · 31,000 / 50,000", and Show me takes the
//       Map to that square with its tray up. With the coins in her purse it says so and rings the tray's Open; when she opens the
//       square the line moves to the next one at the next price. A square no ship she OWNS can sail to (0592) is not offered to
//       pay for: the next square her ships can use is the goal instead (and with none, the line says she needs a stronger ship). Menu's Hide quests hides it too. At 390 and 1280.
//       QUEST_SQUARE_SHOTS=<dir> also writes the pictures there.

const WORLD = `
  update public.world_config set value = 'true'::jsonb where key in ('first_cargo_enabled', 'starter_fleet_enabled', 'week_prices_enabled');
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000, reserve = 0;`
const world = () => patchedWorldImage('quest-line', async (pg) => void (await pg.exec(WORLD)))

const CHAIN = ['found', 'sail', 'prices', 'buy', 'plan_route', 'fleet2', 'cargo', 'repeat_route', 'week_end'] as const
/** The chain as 0587 served it (Second fleet eighth), before 0595 moved it up to sixth. */
const CHAIN_0587 = ['found', 'sail', 'prices', 'buy', 'plan_route', 'cargo', 'repeat_route', 'fleet2', 'week_end'] as const
/** The chain as it was served before 0587 (Week's end eighth, Second fleet last). */
const CHAIN_WAS = ['found', 'sail', 'prices', 'buy', 'plan_route', 'cargo', 'repeat_route', 'week_end', 'fleet2'] as const

// Q5's world: every new company of people has sent one route of two sailings (the fact `plan_route` reads from her orders, 0574), so
// Week's end can stand on the line; the other steps are passed on the device, as below.
const WORLD_PLANNED = `${WORLD}
  create function public.test_route_is_planned() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
  begin
    if exists (select 1 from public.players p where p.id = new.player_id and not coalesce(p.is_npc, false)) then
      insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, plan_id, issued_at)
      select new.id, new.player_id, 900 + g, 'SAIL', 'SAIL',
             jsonb_build_object('dest', (select p.id from public.ports p where p.kind = 'HARBOUR' order by p.code offset g limit 1)),
             'done', '00000000-0587-4000-8000-00000000c001'::uuid, now()
        from generate_series(1, 2) g;
    end if;
    return new;
  end $f$;
  create trigger test_route_is_planned after insert on public.fleets for each row execute function public.test_route_is_planned();`
const plannedWorld = () => patchedWorldImage('quest-countdown', async (pg) => void (await pg.exec(WORLD_PLANNED)))
const WORDS: Record<string, string> = {
  prices: 'Read the prices', buy: 'Buy', plan_route: 'Plan two stops', cargo: 'Store goods', repeat_route: 'Sail a route twice: turn Repeat on', week_end: "Week's end", fleet2: 'Second fleet',
}

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
const ringed = (page: Page) => page.locator('[data-quest-ring]')

test('the line shows the first step open; what she skipped before stays passed, but never strands her at Week\'s end', () => {
  const steps = (done: string[]): QuestStep[] => CHAIN.map((id, i) => ({ id, ord: i + 1, kind: 'act', done: done.includes(id) }))
  const at = (done: string[], passed: string[] = []) => currentQuest(steps(done), new Set(passed))?.step.id ?? null
  expect(at(['found'])).toBe('sail')
  expect(at(['found', 'sail', 'buy'], ['prices'])).toBe('plan_route')
  // an old skip of Store goods holds; an id the chain no longer has is no harm
  expect(at(['found', 'sail', 'prices', 'buy', 'plan_route', 'fleet2'], ['cargo', 'look_port', 'trading2'])).toBe('repeat_route')
  // 0595: with her route planned and one fleet, the goal is the step shown, whatever she passed after it
  expect(at(['found', 'sail', 'prices', 'buy', 'plan_route'], ['cargo'])).toBe('fleet2')
  // Week's end is read from a planned route: with that skipped, the line asks for the route, not for a week that cannot end
  // (0587: Week's end is the last step, so the goal stands before it)
  expect(at(['found', 'sail', 'prices', 'buy', 'cargo', 'repeat_route'], ['plan_route'])).toBe('fleet2')
  expect(at(['found', 'sail', 'prices', 'buy', 'cargo', 'repeat_route', 'fleet2'], ['plan_route'])).toBe('plan_route')
  expect(at([...CHAIN])).toBe(null)
})

test("Week's end is the last step: no company's step count falls, whichever order the server serves (0587)", () => {
  const read = (chain: readonly string[], done: string[]) => {
    const q = currentQuest(chain.map((id, i): QuestStep => ({ id, ord: i + 1, kind: id === 'prices' ? 'look' : 'act', done: done.includes(id) })), new Set())
    return q ? `${q.step.id} ${q.n}/${q.of}` : 'over'
  }
  const upTo = (id: string) => CHAIN_WAS.slice(0, CHAIN_WAS.indexOf(id as (typeof CHAIN_WAS)[number]))
  // BEFORE 8: the same step and the same number, old order and new
  for (const id of ['sail', 'prices', 'buy', 'plan_route', 'cargo', 'repeat_route']) {
    expect(read(CHAIN_0587, [...upTo(id)]), id).toBe(read(CHAIN_WAS, [...upTo(id)]))
  }
  const seven = [...upTo('week_end')]
  // ON 8, one fleet: she read "8/9 Week's end" and waited; now the goal, at the same number
  expect(read(CHAIN_WAS, seven)).toBe('week_end 8/9')
  expect(read(CHAIN_0587, seven)).toBe('fleet2 8/9')
  // ON 8, a second fleet already: Week's end, now the ninth
  expect(read(CHAIN_WAS, [...seven, 'fleet2'])).toBe('week_end 9/9')
  expect(read(CHAIN_0587, [...seven, 'fleet2'])).toBe('week_end 9/9')
  // PAST 8, one fleet: the same step, and her number does not fall from 9 to 8 though the step's place did
  expect(read(CHAIN_WAS, [...seven, 'week_end'])).toBe('fleet2 9/9')
  expect(read(CHAIN_0587, [...seven, 'week_end'])).toBe('fleet2 9/9')
  // PAST 8, a second fleet: over
  expect(read(CHAIN_0587, [...CHAIN_0587])).toBe('over')
  expect(read(CHAIN_WAS, [...CHAIN_0587])).toBe('over')
})

test("Second fleet comes right after her first route: no company's step count falls (0595)", () => {
  const read = (chain: readonly string[], done: readonly string[]) => {
    const q = currentQuest(chain.map((id, i): QuestStep => ({ id, ord: i + 1, kind: id === 'prices' ? 'look' : 'act', done: done.includes(id) })), new Set())
    return q ? `${q.step.id} ${q.n}/${q.of}` : 'over'
  }
  const five = ['found', 'sail', 'prices', 'buy', 'plan_route']
  // BEFORE HER ROUTE IS PLANNED: the same step and the same number
  for (const n of [1, 2, 3, 4]) expect(read(CHAIN, five.slice(0, n)), String(n)).toBe(read(CHAIN_0587, five.slice(0, n)))
  // HER ROUTE PLANNED, ONE FLEET: the goal, at the number she had
  expect(read(CHAIN_0587, five)).toBe('cargo 6/9')
  expect(read(CHAIN, five)).toBe('fleet2 6/9')
  expect(read(CHAIN_0587, [...five, 'cargo'])).toBe('repeat_route 7/9')
  expect(read(CHAIN, [...five, 'cargo'])).toBe('fleet2 7/9')
  expect(read(CHAIN, [...five, 'cargo', 'repeat_route'])).toBe(read(CHAIN_0587, [...five, 'cargo', 'repeat_route']))
  // A SECOND FLEET ALREADY: the step she stood at, at the number she had
  for (const more of [[], ['cargo'], ['cargo', 'repeat_route'], ['cargo', 'repeat_route', 'week_end']]) {
    expect(read(CHAIN, [...five, 'fleet2', ...more]), more.join()).toBe(read(CHAIN_0587, [...five, 'fleet2', ...more]))
  }
  expect(read(CHAIN, [...five, 'fleet2'])).toBe('cargo 7/9')
})

for (const size of [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const) {
  test.describe(`${size.width}`, () => {
    test.use({ locale: 'en-US', viewport: size, deviceScaleFactor: 2 })

    test('the quest line is in the top bar, whole; its ring holds; a look step passes; Menu hides it', async ({ page, request, baseURL }, info) => {
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await world())
      await page.goto('command')
      await ready(page)
      const line = page.getByTestId('top-bar').getByTestId('quest-bar')
      await expect(line).toBeVisible({ timeout: 120_000 })

      // Q1
      await expect(line.getByTestId('quest-count')).toHaveText('Quest 2/9')
      await expect(line.getByTestId('quest-title')).toHaveText(/^Sail your first cargo to \S/)
      const faults = await page.evaluate(() => {
        const out: string[] = []
        const bar = document.querySelector('[data-testid="top-bar"]')!.getBoundingClientRect()
        const words = document.querySelector<HTMLElement>('[data-testid="quest-words"]')!
        // beside the rail the press keeps its 44 px in the 36 px bar and draws no plate: what is DRAWN of it is its words
        const press = document.querySelector('[data-testid="quest-show"]')!
        const plate = getComputedStyle(press).backgroundColor !== 'rgba(0, 0, 0, 0)'
        const r = document.createRange()
        r.selectNodeContents(press)
        const show = plate ? press.getBoundingClientRect() : r.getBoundingClientRect()
        r.selectNodeContents(words)
        for (const b of [...r.getClientRects(), show]) {
          if (b.left < bar.left - 0.5 || b.right > bar.right + 0.5 || b.top < bar.top - 0.5 || b.bottom > bar.bottom + 0.5) out.push(`outside the bar: ${JSON.stringify(b)}`)
        }
        if (words.scrollWidth > words.clientWidth + 1 || getComputedStyle(words).textOverflow === 'ellipsis') out.push('the words are cut')
        if (words.getBoundingClientRect().right > show.left + 0.5) out.push('the words run under Show me')
        const purse = document.querySelector('[data-testid="purse"]')!.getBoundingClientRect()
        if (purse.right > bar.right || purse.bottom > bar.bottom) out.push('the purse is pushed out')
        const top = document.querySelector('#page')!.getBoundingClientRect().top
        if (Math.abs(top - bar.bottom) > 1) out.push(`the page starts at ${top}, the bar ends at ${bar.bottom}`)
        return out
      })
      expect(faults).toEqual([])
      expect(await sideways(page)).toBe(false)
      for (const id of ['quest-skip', 'welcome-card', 'first-voyage', 'goal-card']) await expect(page.getByTestId(id)).toHaveCount(0)
      await page.screenshot({ path: info.outputPath(`quest-line-${size.width}.png`) })

      // Q2
      await line.getByTestId('quest-show').click()
      await expect(page).toHaveURL(/\/fleets$/)
      await expect(page.getByTestId('fleet-send-open').first()).toHaveAttribute('data-quest-ring', '', { timeout: 60_000 })
      await expect(page.getByTestId('send-sheet')).toHaveCount(0)
      await page.screenshot({ path: info.outputPath(`quest-ring-${size.width}.png`) })
      await page.waitForTimeout(20_000)
      await expect(ringed(page)).toHaveCount(1)
      await expect(page.getByTestId('fleet-send-open').first()).toHaveAttribute('data-quest-ring', '')
      await page.getByTestId('nav-bar').getByTestId('nav-cell-/cargo').click()
      await expect(page).toHaveURL(/\/cargo$/)
      await expect(ringed(page)).toHaveCount(0)
      await page.getByTestId('nav-bar').getByTestId('nav-cell-/fleets').click()
      await expect(page.getByTestId('fleet-send-open').first()).toBeVisible()
      await page.waitForTimeout(500)
      await expect(ringed(page)).toHaveCount(0)

      // Q4
      await page.getByTestId('nav-bar').getByText('Menu').click()
      await page.getByTestId('menu-quests').click()
      await expect(page.getByTestId('quest-bar')).toHaveCount(0)
      await page.getByTestId('nav-bar').getByTestId('nav-cell-/command').click()
      await expect(page).toHaveURL(/\/command$/)
      await expect(page.getByTestId('quest-bar')).toHaveCount(0)
      await page.getByTestId('nav-bar').getByText('Menu').click()
      await expect(page.getByTestId('menu-quests')).toHaveText('Show quests')
      await page.getByTestId('menu-quests').click()
      await expect(page.getByTestId('quest-bar')).toBeVisible({ timeout: 30_000 })
    })
  })
}

for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const) {
  test(`every step's ring finds one shown button at ${size.width}`, async ({ page, request, baseURL }, info) => {
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(size)
    await serveWorldImage(page, await world())
    // the device's passed steps stand in for a company further on: the line shows the step after them
    await page.addInitScript(() => {
      const get = Storage.prototype.getItem
      Storage.prototype.getItem = function (key: string) {
        return key.startsWith('bv.quests.passed.') ? (get.call(this, 'test.passed') ?? get.call(this, key)) : get.call(this, key)
      }
    })
    const rung: string[] = []
    for (const id of CHAIN.slice(1)) {
      // Week's end shows the route step until a route is planned (QuestFace.needs): its own line and ring are Q5's
      if (id === 'week_end') continue
      await page.goto('cargo')
      await page.evaluate((v) => localStorage.setItem('test.passed', v), JSON.stringify(CHAIN.slice(0, CHAIN.indexOf(id))))
      await page.reload()
      await ready(page)
      const line = page.getByTestId('quest-bar')
      await expect(line).toHaveAttribute('data-quest', id, { timeout: 120_000 })
      if (WORDS[id]) await expect(line.getByTestId('quest-title')).toHaveText(WORDS[id])
      const face = QUEST_FACES[id]
      await line.getByTestId('quest-show').click()
      await expect(page).toHaveURL(new RegExp(`${face.to}$`))
      await expect(ringed(page), `${id}: nothing is ringed`).toHaveCount(1, { timeout: 60_000 })
      const box = (await ringed(page).boundingBox())!
      const testid = (await ringed(page).getAttribute('data-testid'))!
      rung.push(`${id}: ${testid} ${Math.round(box.width)}x${Math.round(box.height)}`)
      expect([face.ring].flat()).toContain(testid)
      expect(box.height, `${id}: the ring stands round a list, not a row (${testid})`).toBeLessThan(220)
      await expect(ringed(page), `${id}: the ringed button is off the glass`).toBeInViewport()
      await page.screenshot({ path: info.outputPath(`ring-${id}-${size.width}.png`) })
      // Q3: a look step passes by her own press on it
      if (id === 'prices') {
        await ringed(page).click()
        await expect(ringed(page)).toHaveCount(0)
        await expect(line).toHaveAttribute('data-quest', 'buy')
      }
    }
    await page.goto('city')
    await ready(page)
    await expect(page.getByTestId('hq-route-row').first()).toBeVisible({ timeout: 60_000 })
    console.log(`RINGS @${size.width}: ${rung.join(' · ')}`)
  })
}

// Q5
for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const) {
  test(`Week's end is the last step and a countdown at ${size.width}`, async ({ page, request, baseURL }, info) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(size)
    await serveWorldImage(page, await plannedWorld())
    // every step but Week's end is passed on the device; her route plan is the server's fact (the world above)
    await page.addInitScript((passed) => {
      const get = Storage.prototype.getItem
      Storage.prototype.getItem = function (key: string) {
        return key.startsWith('bv.quests.passed.') ? passed : get.call(this, key)
      }
    }, JSON.stringify(CHAIN.filter((id) => id !== 'week_end')))
    await page.goto('command')
    await ready(page)
    const line = page.getByTestId('top-bar').getByTestId('quest-bar')
    await expect(line).toHaveAttribute('data-quest', 'week_end', { timeout: 120_000 })
    await expect(line.getByTestId('quest-count')).toHaveText('Quest 9/9')
    // the one week clock: the line says what the bar says ("6d 13h left" there, "Results in 6d 13h" here)
    const title = line.getByTestId('quest-title')
    await expect(title).toHaveText(/^Results in (\d+d \d+h|\d+h \d+m|\d+[hms])$/, { timeout: 120_000 })
    await expect
      .poll(async () => {
        const [said, bar] = await Promise.all([title.innerText(), page.getByTestId('bar-week').innerText()])
        return said === `Results in ${bar.replace(/ left$/, '')}`
      }, { message: 'the line and the bar tell two times' })
      .toBe(true)
    const faults = await page.evaluate(() => {
      const out: string[] = []
      const bar = document.querySelector('[data-testid="top-bar"]')!.getBoundingClientRect()
      const words = document.querySelector<HTMLElement>('[data-testid="quest-words"]')!
      const r = document.createRange()
      r.selectNodeContents(words)
      for (const b of r.getClientRects()) {
        if (b.left < bar.left - 0.5 || b.right > bar.right + 0.5 || b.top < bar.top - 0.5 || b.bottom > bar.bottom + 0.5) out.push(`outside the bar: ${JSON.stringify(b)}`)
      }
      if (words.scrollWidth > words.clientWidth + 1 || getComputedStyle(words).textOverflow === 'ellipsis') out.push('the words are cut')
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('the page scrolls sideways')
      return out
    })
    expect(faults).toEqual([])
    await page.screenshot({ path: info.outputPath(`quest-countdown-${size.width}.png`) })
    // Show me: her week on HQ, one row
    await line.getByTestId('quest-show').click()
    await expect(page).toHaveURL(/\/city$/)
    await expect(ringed(page)).toHaveCount(1, { timeout: 60_000 })
    expect(['hq-route-last', 'hq-route-row']).toContain(await ringed(page).getAttribute('data-testid'))
  })
}

// ── Q6: THE NEXT SQUARE IS THE STANDING GOAL ──
test('the next square: harbours before empty steps, her own ships asked, never a square she cannot use', () => {
  const chart = readMapSquares({
    size: 15, company: true, price: 50000,
    squares: [
      { id: 'N30W015', name: 'European Atlantic', lat: 30, lon: -15, open: true },
      { id: 'N15W015', name: 'Macaronesia', lat: 15, lon: -15, open: false, for_sale: true, harbours: 0, use: 'step' },
      { id: 'N45W030', name: 'Biscay', lat: 45, lon: -30, open: false, for_sale: true, harbours: 1, use: 'ports' },
      { id: 'N15W030', name: 'Macaronesia', lat: 15, lon: -30, open: false, for_sale: true, harbours: 3, use: 'ports' },
      { id: 'N00W030', name: 'Guinea', lat: 0, lon: -30, open: false },
    ],
  })!
  // the order asked: most harbours first, an empty step last; a square not for sale is never asked
  const order = squareGoalOrder(chart)
  expect(order.map((s) => s.id)).toEqual(['N15W030', 'N45W030', 'N15W015'])
  expect(squareGoalOrder(null)).toEqual([])
  expect(order.length).toBeLessThanOrEqual(SQUARE_GOAL_ASKS)
  const offer = (over: object = {}) => ({ on: true as const, square: 'x', name: 'x', open: false, price: 50000, harbours: 3, reach: 3, use: 'ports' as const, refusal: null, hull: null, ...over })
  const short = { code: 'E_INSUFFICIENT_FUNDS', sentence: 'Not enough coins.' }
  // the server's answers, read: hers now or once she has the coins; her hull in the way; anything else is not a goal
  expect(squareGoalVerdict(offer())).toBe('yes')
  expect(squareGoalVerdict(offer({ refusal: short }))).toBe('yes')
  expect(squareGoalVerdict(offer({ hull: { wave: 12, needs_wave: 13 } }))).toBe('hull')
  expect(squareGoalVerdict(offer({ refusal: { code: 'E_SQUARE_NO_PORT', sentence: 'No.' } }))).toBe('no')
  expect(squareGoalVerdict(offer({ open: true }))).toBe('no')
  expect(squareGoalVerdict(offer({ price: null }))).toBe('no')
  expect(squareGoalVerdict({ on: false })).toBe('no')
  expect(squareGoalVerdict(null)).toBe('no')
  const [canaries, biscay, step] = order
  // her ships can use the square of most harbours: that one, at its price, and the Map is taken to its centre
  const first = squareGoalOf(15, [{ square: canaries, offer: offer({ refusal: short }) }])!
  expect([first.square.id, first.price, first.hull, first.at]).toEqual(['N15W030', 50000, null, { lat: 22.5, lon: -22.5 }])
  expect(goToPoint({ kind: 'square', id: first.square.id, at: first.at }, { portAt: () => null, drawnAt: () => null, rowOf: () => null })).toEqual({ lat: 22.5, lon: -22.5 })
  // her ships cannot sail to the Canaries yet: the next square of harbours they can use, over the one she could not
  const hull = { wave: 12, needs_wave: 13 }
  expect(squareGoalOf(15, [{ square: canaries, offer: offer({ hull }) }, { square: biscay, offer: offer() }])!.square.id).toBe('N45W030')
  // only an empty step is hers to use: that, over a square of harbours she could not sail to
  const viaStep = squareGoalOf(15, [{ square: canaries, offer: offer({ hull }) }, { square: biscay, offer: null }, { square: step, offer: offer({ use: 'step', harbours: 0 }) }])!
  expect([viaStep.square.id, viaStep.hull]).toEqual(['N15W015', null])
  // none is hers to use: the first asked, with what is in the way (the line then says a stronger ship, never a price)
  const blocked = squareGoalOf(15, [{ square: canaries, offer: offer({ hull }) }, { square: step, offer: offer({ hull }) }])!
  expect([blocked.square.id, blocked.hull]).toEqual(['N15W030', hull])
  // nothing sold to her: no goal
  expect(squareGoalOf(15, [{ square: canaries, offer: offer({ refusal: { code: 'E_SQUARE_FAR', sentence: 'Far.' } }) }])).toBeNull()
  expect(squareGoalOf(15, [])).toBeNull()
})

// The squares lit over Q5's world (a route planned, so Week's end can stand). `extra`: coins credited as she is founded (a new company
// has 40,000 at most; the first square is 50,000). `wave`: what the Canaries' sea asks (13 is one more than a new company's Barca).
const squareWorld = (name: string, extra: number, wave: number | null) => patchedWorldImage(name, async (pg) => {
  await pg.exec(`${WORLD_PLANNED}
    update public.world_config set value = '[50000, 100000, 200000, 400000, 800000]'::jsonb where key = 'square_prices';   -- this spec's own ladder (0596 moved the knob; the screens are what is tested, not the figures)
    update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
    ${wave === null ? '' : `update public.sea_zones set wave_min = ${wave} where code = 'NOR-MAC';`}
    ${extra === 0 ? '' : `
    create function public.spec_square_goal_purse() returns trigger
    language plpgsql security definer set search_path = public, pg_temp as $$
    begin
      if pg_trigger_depth() > 1 then return null; end if;
      if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
      if exists (select 1 from public.ledger l where l.player_id = new.player_id and l.kind = 'SPEC') then return null; end if;
      perform public.credit(new.player_id, 'SPEC', ${extra});
      return null;
    end $$;
    create trigger spec_square_goal_purse after insert on public.ships
      for each row when (new.is_flagship) execute function public.spec_square_goal_purse();`}`)
})

const SQUARE_SHOTS = process.env.QUEST_SQUARE_SHOTS ?? null
async function squareShot(page: Page, name: string) {
  if (!SQUARE_SHOTS) return
  mkdirSync(SQUARE_SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SQUARE_SHOTS, `${name}.png`) })
}

/** The line's words are whole and inside the top bar, beside Show me; the page does not scroll sideways. */
const lineFaults = (page: Page) => page.evaluate(() => {
  const out: string[] = []
  const bar = document.querySelector('[data-testid="top-bar"]')!.getBoundingClientRect()
  const words = document.querySelector<HTMLElement>('[data-testid="quest-words"]')!
  const show = document.querySelector('[data-testid="quest-show"]')!.getBoundingClientRect()
  const r = document.createRange()
  r.selectNodeContents(words)
  for (const b of r.getClientRects()) {
    if (b.left < bar.left - 0.5 || b.right > bar.right + 0.5 || b.top < bar.top - 0.5 || b.bottom > bar.bottom + 0.5) out.push(`outside the bar: ${JSON.stringify(b)}`)
    if (b.right > show.left + 0.5) out.push('the words run under Show me')
  }
  if (words.scrollWidth > words.clientWidth + 1 || getComputedStyle(words).textOverflow === 'ellipsis') out.push('the words are cut')
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('the page scrolls sideways')
  const top = document.querySelector('#page')!.getBoundingClientRect().top
  if (Math.abs(top - bar.bottom) > 1) out.push(`the page starts at ${top}, the bar ends at ${bar.bottom}`)
  return out
})

/** The steps passed on the device (as Q5 does): the line stands where a company further on would. */
const passOnDevice = (page: Page, passed: readonly string[]) => page.addInitScript((list) => {
  const get = Storage.prototype.getItem
  Storage.prototype.getItem = function (key: string) {
    return key.startsWith('bv.quests.passed.') ? list : get.call(this, key)
  }
}, JSON.stringify(passed))

for (const size of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const) {
  test.describe(`the next square is the goal at ${size.width}`, () => {
    test.use({ locale: 'en-US', viewport: size, deviceScaleFactor: 2 })

    test('only the countdown is left: the line says her coins against the price, Show me opens the square, Hide hides it', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await squareWorld('quest-square-saving', 0, null))
      await passOnDevice(page, CHAIN.filter((id) => id !== 'week_end'))
      await page.goto('command')
      await ready(page)
      const line = page.getByTestId('top-bar').getByTestId('quest-bar')
      // Week's end is the one step left, and it only counts down: the goal stands on the line, the week left stays in the bar
      await expect(line).toHaveAttribute('data-quest', 'square', { timeout: 120_000 })
      await expect(line).toHaveAttribute('data-square', 'N15W030')
      await expect(line).toHaveAttribute('data-state', 'saving')
      await expect(line.getByTestId('quest-title')).toHaveText('Open the next square')
      await expect(line.getByTestId('quest-coins')).toHaveText(/^\d{1,2},\d{3} \/ 50,000$/)
      await expect(line.getByTestId('quest-count')).toHaveCount(0)
      await expect(page.getByTestId('bar-week')).toHaveText(/left$/, { timeout: 120_000 })
      // her coins on the line are the purse's
      const have = (await line.getByTestId('quest-coins').innerText()).split(' / ')[0]
      await expect(page.getByTestId('purse')).toContainText(have)
      expect(await lineFaults(page)).toEqual([])
      await squareShot(page, `${size.width}-1-saving`)

      // SHOW ME: the Map, that square's tray, its price; she cannot pay yet, so nothing is rung and there is no Open
      await line.getByTestId('quest-show').click()
      await expect(page).toHaveURL(/\/map$/)
      const tray = page.getByTestId('map-square-tray')
      await expect(tray).toHaveAttribute('data-square', 'N15W030', { timeout: 120_000 })
      await expect(page.getByTestId('map-square-price')).toHaveText(/50,000/)
      await expect(page.getByTestId('map-square-ports')).toHaveText('3')
      await expect(page.getByTestId('map-square-hull')).toHaveCount(0)
      await expect(page.getByTestId('map-square-open')).toHaveCount(0)
      await expect(ringed(page)).toHaveCount(0)
      // the square itself is on the glass
      await expect(page.locator('[data-testid="map-square-closed"][data-square="N15W030"]')).toHaveCount(1)
      await expect(line).toHaveAttribute('data-quest', 'square')
      expect(await lineFaults(page)).toEqual([])
      await page.waitForTimeout(1500)
      await squareShot(page, `${size.width}-2-saving-map`)
      await tray.getByTestId('tray-close').click()

      // HIDE QUESTS hides the goal too
      await page.getByTestId('nav-bar').getByText('Menu').click()
      await expect(page.getByTestId('menu-quests')).toHaveText('Hide quests')
      await page.getByTestId('menu-quests').click()
      await expect(page.getByTestId('quest-bar')).toHaveCount(0)
      await page.getByTestId('nav-bar').getByTestId('nav-cell-/command').click()
      await expect(page).toHaveURL(/\/command$/)
      await page.waitForTimeout(4000)
      await expect(page.getByTestId('quest-bar')).toHaveCount(0)
    })

    test('her quests are done and the coins are hers: the line says so, rings Open, and moves to the next square once she pays', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await squareWorld('quest-square-ready', 60_000, null))
      await passOnDevice(page, CHAIN)
      await page.goto('city')
      await ready(page)
      const line = page.getByTestId('top-bar').getByTestId('quest-bar')
      await expect(line).toHaveAttribute('data-quest', 'square', { timeout: 120_000 })
      await expect(line).toHaveAttribute('data-state', 'ready')
      await expect(line.getByTestId('quest-title')).toHaveText('You can open the next square')
      await expect(line.getByTestId('quest-coins')).toHaveText('50,000')
      expect(await lineFaults(page)).toEqual([])
      await squareShot(page, `${size.width}-3-ready`)

      await line.getByTestId('quest-show').click()
      await expect(page).toHaveURL(/\/map$/)
      await expect(page.getByTestId('map-square-tray')).toHaveAttribute('data-square', 'N15W030', { timeout: 120_000 })
      const open = page.getByTestId('map-square-open')
      await expect(open).toHaveAttribute('data-quest-ring', '', { timeout: 60_000 })
      await expect(ringed(page)).toHaveCount(1)
      // Show me pressed nothing: no coin is asked for yet
      await expect(page.getByTestId('map-square-confirm')).toHaveCount(0)
      await page.waitForTimeout(1500)
      await squareShot(page, `${size.width}-4-ready-map`)

      // she opens it: the goal is the next square, at the next price, and her coins are short of it again
      await open.click()
      await expect(ringed(page)).toHaveCount(0)
      await page.getByTestId('map-square-pay').click()
      await expect(page.getByTestId('map-square-done')).toBeVisible({ timeout: 60_000 })
      await expect(line).toHaveAttribute('data-state', 'saving', { timeout: 60_000 })
      await expect(line).not.toHaveAttribute('data-square', 'N15W030')
      await expect(line.getByTestId('quest-title')).toHaveText('Open the next square')
      await expect(line.getByTestId('quest-coins')).toHaveText(/^\d{1,3},\d{3} \/ 100,000$/)
      expect(await lineFaults(page)).toEqual([])
      await squareShot(page, `${size.width}-5-next`)
    })

    test('no ship she owns can sail to the Canaries yet: the goal is a square her ships can use, never that one', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await squareWorld('quest-square-hull', 60_000, 13))
      await passOnDevice(page, CHAIN)
      await page.goto('city')
      await ready(page)
      const line = page.getByTestId('top-bar').getByTestId('quest-bar')
      await expect(line).toHaveAttribute('data-quest', 'square', { timeout: 120_000 })
      // the Canaries' square has the most harbours and is asked first; its offer says her hull is short (wave 12 / 13), so the next
      // square of harbours is asked and is the goal: one her own ship can sail to
      await expect(line).toHaveAttribute('data-state', 'ready')
      const square = (await line.getAttribute('data-square'))!
      expect(square).not.toBe('N15W030')
      await expect(line.getByTestId('quest-title')).toHaveText('You can open the next square')
      expect(await lineFaults(page)).toEqual([])
      await squareShot(page, `${size.width}-6-hull`)
      // Show me: that square's tray, with harbours, nothing said of her hull, and Open rung
      await line.getByTestId('quest-show').click()
      await expect(page).toHaveURL(/\/map$/)
      await expect(page.getByTestId('map-square-tray')).toHaveAttribute('data-square', square, { timeout: 120_000 })
      await expect(page.getByTestId('map-square-ports')).not.toHaveText('0')
      await expect(page.getByTestId('map-square-reach')).toHaveText('Ships can sail there')
      await expect(page.getByTestId('map-square-hull')).toHaveCount(0)
      await expect(page.getByTestId('map-square-open')).toHaveAttribute('data-quest-ring', '', { timeout: 60_000 })
      await page.waitForTimeout(1500)
      await squareShot(page, `${size.width}-7-hull-map`)
    })
  })
}
