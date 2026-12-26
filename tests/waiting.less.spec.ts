import { test, expect, type Page } from '@playwright/test'
import { cardWaits, liesIdle, oneAFleet } from '../src/app/arrivalWaits'
import { ready, reachable } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { sailAndSell } from './deskMap.fixture'
import { sendTray } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// LESS WAITING (2026-12-27, the owner: "make this game a game"; the play test: one ship, nine minutes at sea with nothing to press,
// and the arrival card gone 20 s after she landed).
//   W1  WHILE HER ONLY SHIP SAILS the jetty offers her the second fleet in her own row's place for it, and her row says where to plan.
//   W2  THE ARRIVAL CARD WAITS FOR HER: it stands past its 20 s while she presses nothing; a press outside it starts the clock again.
// The world is production's: seen prices, week prices, the price fall, fleet jobs, the first cargo and the second-fleet offer lit.

const WORLD = `
  update public.world_config set value = 'true'::jsonb
   where key in ('first_cargo_enabled', 'starter_fleet_enabled', 'week_prices_enabled', 'seen_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled');
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000, reserve = 0;`
const world = () => patchedWorldImage('less-waiting', async (pg) => void (await pg.exec(WORLD)))

const fleet = (name: string, port: string | null, sailing = false, queued = 0) => ({ name, port, voyage: sailing ? ({} as never) : null, queue: Array.from({ length: queued }, () => ({}) as never) })

test('the card waits only for a sale of a fleet that lies idle there, and holds one arrival a fleet', () => {
  const sold = { fleet: 'Gaivota', to: 'SET', sales: [1] }
  // she lies at Setubal with nothing to do: the card waits
  expect(cardWaits([fleet('Gaivota', 'SET')], [sold])).toBe(true)
  // she sailed on, or has orders queued (a fleet that runs by itself), or lies elsewhere: the clock runs
  expect(cardWaits([fleet('Gaivota', null, true)], [sold])).toBe(false)
  expect(cardWaits([fleet('Gaivota', 'SET', false, 2)], [sold])).toBe(false)
  expect(cardWaits([fleet('Gaivota', 'LIS')], [sold])).toBe(false)
  // nothing sold, open water, or another fleet's name: nothing to wait for
  expect(cardWaits([fleet('Gaivota', 'SET')], [{ ...sold, sales: [] }])).toBe(false)
  expect(liesIdle([fleet('Gaivota', null)], { ...sold, to: null })).toBe(false)
  expect(cardWaits([fleet('Andorinha', 'SET')], [sold])).toBe(false)
  // several fleets: one of them waiting is enough
  expect(cardWaits([fleet('Gaivota', null, true), fleet('Andorinha', 'OPO')], [sold, { fleet: 'Andorinha', to: 'OPO', sales: [1] }])).toBe(true)
  // ONE ARRIVAL A FLEET: her newest takes the older one's place, so a card is never longer than her fleets
  const older = { fleet: 'Gaivota', to: 'SET', sales: [1], id: 'a' }
  const other = { fleet: 'Andorinha', to: 'OPO', sales: [1], id: 'b' }
  const newer = { fleet: 'Gaivota', to: 'LIS', sales: [1, 2], id: 'c' }
  expect(oneAFleet([older, other], [newer]).map((a) => a.id)).toEqual(['b', 'c'])
  expect(oneAFleet([older], [other]).map((a) => a.id)).toEqual(['a', 'b'])
  let card = [older]
  for (let i = 0; i < 50; i++) card = oneAFleet(card, [{ ...newer, id: `n${i}` }, { ...other, id: `o${i}` }])
  expect(card.length).toBe(2)
})

/** The tabs a company sees, each shot while her only fleet is at sea. */
const TABS = ['command', 'city', 'fleets', 'cargo', 'map'] as const

async function shoot(page: Page, name: string, out: (file: string) => string) {
  await page.waitForTimeout(600)
  await page.screenshot({ path: out(`${name}.png`) })
}

for (const size of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const) {
  test.describe(`${size.width}`, () => {
    test.use({ locale: 'en-US', viewport: size })

    test('while her only ship sails there is a press, and the arrival card waits for her', async ({ page, request, baseURL }, info) => {
      test.setTimeout(LANDING_TEST_TIMEOUT_MS + 300_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      const out = (file: string) => info.outputPath(`${size.width}-${file}`)
      await serveWorldImage(page, await world())
      await page.goto('command')
      await ready(page)
      const title = page.getByTestId('quest-title')
      await expect(title).toHaveAttribute('data-city', /\S/, { timeout: 120_000 })
      const city = (await title.getAttribute('data-city'))!
      await sailAndSell(page, 'her first cargo', city)

      // ── AT SEA ──
      for (const tab of TABS) {
        await page.getByTestId(`nav-cell-/${tab}`).first().click({ timeout: 15_000 })
        await shoot(page, `sea-${tab}`, out)
      }
      // ── W1: AT SEA HER ROW HAS A PRESS: her next stop, in the one Send; and the second fleet's offer stands under her row ──
      await page.getByTestId('nav-cell-/fleets').first().click()
      const next = page.getByTestId('fleet-send-next')
      await expect(next).toHaveText('Next stop')
      await expect(page.getByTestId('fleet-send-open')).toHaveCount(0)
      await expect(page.getByTestId('starter-fleet-buy')).toBeVisible()
      const task = async () => (await page.getByTestId('fleet-task').first().boundingBox())!
      const atSea = await task()
      expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)
      await next.click()
      await expect(page).toHaveURL(/\/map$/)
      await expect(sendTray(page)).toBeVisible({ timeout: 60_000 })
      await shoot(page, 'sea-send', out)
      await page.goBack()
      await page.getByTestId('nav-cell-/fleets').first().click()

      // ── W2: THE CARD WAITS ──
      const card = await arrivalCard(page, `less waiting at ${size.width}`)
      await expect(card.getByTestId('arrival-sale').first()).toContainText(/^Sold \d/)
      await expect(card).toHaveAttribute('data-waits', 'true')
      await shoot(page, 'card-came', out)
      // in port the row is the height it had at sea: the press took Send's place, nothing grew
      await expect(page.getByTestId('fleet-send-open')).toBeVisible()
      expect((await task()).height).toBe(atSea.height)
      // its own clock is 20 s: 26 s on, with nothing pressed, it still stands
      await page.waitForTimeout(26_000)
      await expect(card).toBeVisible()
      await expect(card).toHaveAttribute('data-waits', 'true')
      await shoot(page, 'card-waited', out)
      // it blocks no press of the page: the bar's title takes a press above it, and that press starts the clock
      await page.getByTestId('top-bar').click({ position: { x: 30, y: 10 }, timeout: 15_000 })
      await expect(card).toHaveAttribute('data-waits', 'false')
      await expect(card).toBeVisible()
      await expect(card).toHaveCount(0, { timeout: 30_000 })
      await shoot(page, 'card-gone', out)
    })
  })
}
