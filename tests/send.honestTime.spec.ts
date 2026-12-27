import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { answered, sailPress, sendTray } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { SECOND_FLEET_SQL } from './twoFleets.fixture'

// SEND IS HONEST ABOUT TIME, HOLD AND STORM (0606; docs/dev-log/2026-12-27-honest-time.md). On a world lit like production (the
// economy closed, so a call takes its time; every trip meeting a storm, so the line is drawn), two fleets:
//   T1  THE TIME IS FOR THE LOAD SHE CARRIES. A plan that buys a hold shows a longer time than the same plan with an empty hold, and
//       the trip then takes the shown time (no weather in this world). HONEST_TIME_EMPTY=1 also sails the empty plan (four more minutes).
//   T2  ONE HOLD FIGURE. Send's Hold is goods and stores over the whole hold, the figure her card on Fleets prints.
//   T3  THE STORM LINE IS IN THE TRAY'S FIXED FOOT: with two fleets and two stops it is whole on the glass at 390 x 844, 390 x 667
//       and 1440 x 900, the list of stops keeps room over it, and a plan that loses its cargo keeps the foot where it was.

const WORLD = `
  update public.world_config set value = 'true'::jsonb
   where key in ('starter_fleet_enabled', 'week_prices_enabled', 'seen_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled',
                 'sea_choices_enabled', 'sea_orders_enabled', 'economy_closed', 'city_treasury_enabled');
  update public.world_config set value = 'false'::jsonb where key in ('first_cargo_enabled', 'happenings_bite', 'sea_conditions_bite');
  update public.world_config set value = to_jsonb(1) where key = 'sea_choices_chance';
  update public.world_config set value = to_jsonb(0) where key in ('sea_choices_trip_min_s', 'sea_choices_after_sales', 'sea_choices_full_s');
  -- no weather: the proof is of the time the plan shows, and weather stays outside it
  update public.seas set hazard_base = 0;
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000, reserve = 0;
  ${SECOND_FLEET_SQL}
  -- coin for a whole hold of any good
  create function public.spec_honest_purse() returns trigger
  language plpgsql security definer set search_path = public, pg_temp as $$
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    if exists (select 1 from public.ledger l where l.player_id = new.player_id and l.kind = 'SPEC') then return null; end if;
    perform public.credit(new.player_id, 'SPEC', 3000000);
    return null;
  end $$;
  create trigger spec_honest_purse after insert on public.ships
    for each row when (new.is_flagship) execute function public.spec_honest_purse();`
const world = () => patchedWorldImage('send-honest-time', async (pg) => void (await pg.exec(WORLD)))

const num = async (l: Locator, attr: string) => Number(await l.getAttribute(attr))
/** Whole on the glass, over the tab bar where it lies at the foot. */
const onGlass = (page: Page, testid: string) =>
  page.evaluate((id) => {
    const r = [...document.querySelectorAll(`[data-testid="${id}"]`)].map((e) => e.getBoundingClientRect()).find((b) => b.width > 0 && b.height > 0)
    if (!r) return false
    const bar = document.querySelector('[data-testid="nav-bar"]')?.getBoundingClientRect()
    const foot = bar && bar.top > innerHeight / 2 ? bar.top : innerHeight
    return r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= foot + 1
  }, testid)
const box = (page: Page, testid: string) =>
  page.evaluate((id) => {
    const r = document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect()
    return r ? { top: Math.round(r.top), bottom: Math.round(r.bottom) } : null
  }, testid)

async function addStop(page: Page, city: string) {
  const tray = sendTray(page)
  await tray.getByTestId('send-add').click()
  await tray.getByTestId('send-city-find').fill(city)
  await tray.getByTestId('send-city-row').first().click()
  expect(await answered(page), `${city} is refused`).toBe(true)
}
/** The plan's time once it is for the loads the plan carries now. */
async function shownMs(page: Page): Promise<number> {
  const time = sendTray(page).getByTestId('map-send-passage')
  await expect(time).toHaveAttribute('data-timed', 'true', { timeout: 120_000 })
  await expect(sailPress(page)).toBeEnabled({ timeout: 120_000 })
  return num(time, 'data-real-ms')
}
/** A whole hold of the first good the city sells, planned where she lies. */
async function buyHold(page: Page) {
  const tray = sendTray(page)
  await tray.getByTestId('week-stop').first().click()
  const row = tray.locator('[data-testid^="week-buy-"]').first()
  await expect(row).toBeVisible({ timeout: 60_000 })
  await row.locator('button', { hasText: 'Max' }).click({ timeout: 30_000 })
  await tray.getByTestId('send-face-back').click()
}
/** Sail, and the real milliseconds until her arrival card stands. */
async function sailedMs(page: Page, what: string): Promise<number> {
  await sailPress(page).click()
  await expect(sendTray(page), 'Sail was refused, or never answered').toHaveCount(0, { timeout: 120_000 })
  const left = Date.now()
  await arrivalCard(page, what)
  return Date.now() - left
}

test.describe('390 x 844', () => {
  test.use({ locale: 'en-US', viewport: { width: 390, height: 844 } })

  test('a plan that buys a hold shows the time it then takes; one hold figure; the storm line stands in the foot', async ({ page, request, baseURL }, info) => {
    test.setTimeout(2 * LANDING_TEST_TIMEOUT_MS + 300_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    const shot = (name: string) => page.screenshot({ path: info.outputPath(`390-${name}.png`) })
    await serveWorldImage(page, await world())
    await page.goto('fleets')
    await ready(page)
    const card = page.getByTestId('fleet-card').first()
    await expect(card.getByTestId('fleet-send-open')).toBeVisible({ timeout: 120_000 })
    const onFleets = (await card.getByTestId('fleet-meter-hold').innerText()).replace(/\s+/g, ' ').trim()

    // ── THE EMPTY PLAN: its time, and (asked for) the time it takes ──
    await card.getByTestId('fleet-send-open').click()
    const tray = sendTray(page)
    await expect(tray).toBeVisible({ timeout: 120_000 })
    await addStop(page, 'Porto')
    const empty = await shownMs(page)
    // T2: with nothing planned, Send's Hold is her card's figure
    expect(onFleets, 'Fleets prints her hold as used / total').toContain((await tray.getByTestId('send-hold').innerText()).trim())
    if (process.env.HONEST_TIME_EMPTY) {
      const took = await sailedMs(page, 'the empty plan')
      console.log(`HONEST TIME empty: shown ${Math.round(empty / 1000)} s, sailed ${Math.round(took / 1000)} s`)
      expect(Math.abs(took - empty), `an empty hold: shown ${empty} ms, sailed ${took} ms`).toBeLessThan(20_000)
      await page.getByTestId('arrival-card').getByRole('button', { name: 'Close' }).click()
      await page.getByTestId('nav-cell-/fleets').first().click()
      await page.getByTestId('fleet-card').first().getByTestId('fleet-send-open').click({ timeout: 180_000 })
      await addStop(page, 'Lisbon')
    }

    // ── T1: THE SAME PLAN WITH A HOLD BOUGHT ──
    const light = await shownMs(page)
    await buyHold(page)
    const hold = tray.getByTestId('send-hold')
    await expect.poll(() => num(hold, 'data-goods'), { timeout: 60_000 }).toBeGreaterThan(0.6 * (await num(hold, 'data-room')))
    const laden = await shownMs(page)
    expect(laden, `a full hold is not shown slower: ${light} ms light, ${laden} ms laden`).toBeGreaterThan(light * 1.12)
    // T2: the figure counts her stores in, over the whole hold
    const [used, total] = (await hold.innerText()).replace(/,/g, '').split('/').map((s) => Number(s.trim()))
    expect(total).toBe(Number(onFleets.replace(/,/g, '').split('/')[1].trim().split(' ')[0]))
    expect(used).toBeGreaterThanOrEqual(Math.floor(await num(hold, 'data-goods')))
    // T3: the storm line, whole on the glass with no scroll
    await expect(tray.getByTestId('storm-order')).toBeVisible({ timeout: 60_000 })
    expect(await onGlass(page, 'storm-order')).toBe(true)
    await shot('laden-plan')
    const took = await sailedMs(page, 'the plan that bought a hold')
    console.log(`HONEST TIME laden: shown ${Math.round(laden / 1000)} s (light ${Math.round(light / 1000)} s), sailed ${Math.round(took / 1000)} s`)
    // within the page's own beat: her arrival is seen at the next read of the world
    expect(Math.abs(took - laden), `a hold bought: shown ${laden} ms, sailed ${took} ms (light ${light} ms)`).toBeLessThan(20_000)
  })
})

for (const size of [
  { width: 390, height: 844 },
  { width: 390, height: 667 },
  { width: 1440, height: 900 },
] as const) {
  test.describe(`${size.width} x ${size.height}`, () => {
    test.use({ locale: 'en-US', viewport: size })

    test('two fleets, two stops: the storm line is whole in the foot, the stops keep their room, and the foot does not move', async ({ page, request, baseURL }, info) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      const shot = (name: string) => page.screenshot({ path: info.outputPath(`${size.width}x${size.height}-${name}.png`) })
      await serveWorldImage(page, await world())
      await page.goto('fleets')
      await ready(page)
      await page.getByTestId('fleet-card').first().getByTestId('fleet-send-open').click({ timeout: 120_000 })
      const tray = sendTray(page)
      await expect(tray).toBeVisible({ timeout: 120_000 })
      await expect(tray.getByTestId('map-send-fleets')).toBeVisible()
      await addStop(page, 'Porto')
      await buyHold(page)
      await addStop(page, 'Setubal')
      await shownMs(page)
      const order = tray.getByTestId('storm-order')
      await expect(order).toBeVisible({ timeout: 60_000 })
      expect(await onGlass(page, 'storm-order'), 'the storm line is not whole on the glass').toBe(true)
      expect(await onGlass(page, 'week-figures')).toBe(true)
      expect(await onGlass(page, 'map-send-ratio-send')).toBe(true)
      // the stops keep a window over the foot: at least one row of a stop
      const list = await page.evaluate(() => {
        const stops = document.querySelector('[data-testid="send-stops"]')!
        let el: HTMLElement | null = stops as HTMLElement
        while (el && !(el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement
        const view = (el ?? (stops as HTMLElement)).getBoundingClientRect()
        const foot = document.querySelector('[data-testid="send-status"]')!.getBoundingClientRect()
        return { window: Math.round(Math.min(view.bottom, foot.top) - view.top), scrolls: el !== null }
      })
      console.log(`STORM FOOT ${size.width}x${size.height}: the stops' window ${list.window} px, storm ${JSON.stringify(await box(page, 'storm-order'))}, figures ${JSON.stringify(await box(page, 'week-figures'))}`)
      expect(list.window, 'the foot left the stops no room').toBeGreaterThanOrEqual(52)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      await shot('two-stops')

      // NOTHING MOVES WHEN THE LINE GOES OR COMES: the plan loses its cargo (the buy undone), the foot stands where it stood
      const before = { status: await box(page, 'send-status'), figures: await box(page, 'week-figures') }
      await tray.getByTestId('week-stop').first().click()
      const units = tray.locator('[data-testid^="week-units-"]').first()
      await units.getByTestId('stepper-figure').fill('0')
      await tray.getByTestId('send-face-back').click()
      await expect(tray.getByTestId('storm-order-none')).toBeVisible({ timeout: 60_000 })
      await expect(tray.getByTestId('storm-order-none')).toHaveText(/Storm\s*Nothing at risk on this plan/)
      expect({ status: await box(page, 'send-status'), figures: await box(page, 'week-figures') }, 'the foot moved when the storm line went').toEqual(before)
      await shot('nothing-at-risk')
      await buyHold(page)
      await expect(order).toBeVisible({ timeout: 60_000 })
      expect({ status: await box(page, 'send-status'), figures: await box(page, 'week-figures') }, 'the foot moved when the storm line came').toEqual(before)
    })
  })
}
