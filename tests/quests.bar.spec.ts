import { test, expect, type Page } from '@playwright/test'
import { QUEST_FACES, currentQuest } from '../src/domain/quests'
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

const WORLD = `
  update public.world_config set value = 'true'::jsonb where key in ('first_cargo_enabled', 'starter_fleet_enabled', 'week_prices_enabled');
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000, reserve = 0;`
const world = () => patchedWorldImage('quest-line', async (pg) => void (await pg.exec(WORLD)))

const CHAIN = ['found', 'sail', 'prices', 'buy', 'plan_route', 'cargo', 'repeat_route', 'fleet2', 'week_end'] as const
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
  expect(at(['found', 'sail', 'prices', 'buy', 'plan_route'], ['cargo', 'look_port', 'trading2'])).toBe('repeat_route')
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
    expect(read(CHAIN, [...upTo(id)]), id).toBe(read(CHAIN_WAS, [...upTo(id)]))
  }
  const seven = [...upTo('week_end')]
  // ON 8, one fleet: she read "8/9 Week's end" and waited; now the goal, at the same number
  expect(read(CHAIN_WAS, seven)).toBe('week_end 8/9')
  expect(read(CHAIN, seven)).toBe('fleet2 8/9')
  // ON 8, a second fleet already: Week's end, now the ninth
  expect(read(CHAIN_WAS, [...seven, 'fleet2'])).toBe('week_end 9/9')
  expect(read(CHAIN, [...seven, 'fleet2'])).toBe('week_end 9/9')
  // PAST 8, one fleet: the same step, and her number does not fall from 9 to 8 though the step's place did
  expect(read(CHAIN_WAS, [...seven, 'week_end'])).toBe('fleet2 9/9')
  expect(read(CHAIN, [...seven, 'week_end'])).toBe('fleet2 9/9')
  // PAST 8, a second fleet: over
  expect(read(CHAIN, [...CHAIN])).toBe('over')
  expect(read(CHAIN_WAS, [...CHAIN])).toBe('over')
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
