import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════
// TOMORROW'S NEWS AND SATURDAY'S RUMOUR (0599; docs/design/worthy-2026-12-27.md slices 3 and 5)
// ═══════════════════════════════════════════════════════════════════════════════════════
// Two worlds, each read on a phone (390) and on a desk (1280):
//   AHEAD   a famine named at Setubal for 19 hours from now, and Saturday's rumour told about a good Lisbon sells. HQ's week paper
//           says where, when and for how long, which goods and how much more they pay, and the rumour under it; the Map rings
//           Setubal (dashed: not on yet); Trade stands one line.
//   ON      a festival on at Lisbon with a third of its want filled, a famine named for later, and last week's rumour judged at the
//           turn. The paper tells the ONE event that is on (the time left, what is still wanted) and how the rumour turned out.
// In both the paper keeps its room (three rows) and nothing scrolls sideways. No line names where to buy or what is best.

test.use({ locale: 'en-US', deviceScaleFactor: 2 })

const SIZES = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const

const LIS = `(select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR')`
/** The first good Lisbon sells and has in stock: the rumour's pair. */
const PAIR = `(select x.good_id from public.port_goods x where x.port_id = ${LIS} and public.port_offers(x.port_id, x.good_id) and x.stock > 0 order by x.good_id limit 1)`
/** No event is named by the server while the spec looks: the ones it reads are written here. */
const LIT = `
  update public.world_config set value = 'true'::jsonb where key in ('world_events_enabled', 'week_prices_enabled', 'week_rumour_enabled');
  update public.world_config set value = '[]'::jsonb where key = 'world_event_hours';`

const AHEAD = `${LIT}
  insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
  select 'FAMINE', p.id, null, now() + interval '19 hours', now() + interval '25 hours', 'event:at:spec-a' from public.ports p where p.code = 'SET';
  select public.week_turn(now());
  update public.port_goods pg set list_mid = pg.list_mid / 1.30 where pg.port_id = ${LIS} and pg.good_id = ${PAIR};
  select public.week_rumour(public.week_rumour_at(public.week_start(now())) + interval '1 minute');`

const ON = `${LIT}
  insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
  select 'FESTIVAL', p.id, null, now() - interval '10 minutes', now() + interval '3 hours 50 minutes', 'event:at:spec-b' from public.ports p where p.code = 'LIS';
  insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
  select 'FAMINE', p.id, null, now() + interval '9 hours', now() + interval '15 hours', 'event:at:spec-c' from public.ports p where p.code = 'SET';
  -- a third of the festival's want is sold already this want-period
  insert into public.city_want_fills (port_id, good_id, period, units)
  select pg.port_id, pg.good_id, public.want_period(now()), round(public.wc_num('world_event_want_cap_pct') * pg.stock_target / 3, 2)
    from public.port_goods pg join public.goods g on g.id = pg.good_id
   where pg.port_id = ${LIS} and g.category in ('drink', 'gems', 'art') and pg.stock_target > 0 and not public.port_offers(pg.port_id, pg.good_id);
  -- last week: a list, a pair listed 30 % under the hidden market, the rumour told on its Saturday; then this week's turn judges it
  select public.week_turn(now() - interval '7 days');
  update public.port_goods pg set list_mid = pg.list_mid / 1.30 where pg.port_id = ${LIS} and pg.good_id = ${PAIR};
  select public.week_rumour(public.week_rumour_at(public.week_start(now() - interval '7 days')) + interval '1 minute');
  select public.week_turn(now());
  -- this week's own rumour is not told while the spec looks, whatever day it runs on (on a Saturday afternoon it would replace the results)
  update public.world_config set value = '0'::jsonb where key = 'week_rumour_hours';`

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
const shot = async (page: Page, name: string) => {
  if (process.env.NEWS_SHOTS) await page.screenshot({ path: `${process.env.NEWS_SHOTS}/${name}.png` })
}

for (const size of SIZES) {
  test(`a famine named a day ahead and Saturday's rumour, at ${size.width}`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(size)
    await serveWorldImage(page, await patchedWorldImage('news-ahead', async (pg) => void (await pg.exec(AHEAD))))
    await page.goto('city')
    await ready(page)

    // HQ: one event line (two rows) and one rumour line on the week paper
    const paper = page.getByTestId('hq-week-paper')
    await expect(paper).toBeVisible({ timeout: WORLD_BOOT_MS })
    const event = paper.getByTestId('hq-week-event')
    await expect(event).toBeVisible({ timeout: 120_000 })
    await expect(event).toHaveCount(1)
    await expect(event).toHaveAttribute('data-port', 'SET')
    await expect(event).not.toHaveAttribute('data-live', /.+/)
    await expect(event.getByTestId('hq-week-event-name')).toHaveText('Famine in Setubal')
    // the day and hour it starts on her own clock, and how long it lasts
    await expect(event.getByTestId('hq-week-event-when')).toHaveText(/^(Today|Tomorrow) \d\d:\d\d · 6h$/)
    await expect(event.getByTestId('hq-week-event-effect')).toHaveText('Food, Grain it does not sell: ×2')
    await expect(event.getByTestId('hq-week-event-left')).toHaveCount(0)
    const rumour = paper.getByTestId('week-rumour-line')
    await expect(rumour).toHaveCount(1, { timeout: 120_000 })
    await expect(rumour).toHaveText(/^Rumour: .+ may be dear in Lisbon next week$/)
    // the rumour says no figure, and nothing on the paper names a place to buy or a best
    expect(await paper.innerText()).not.toMatch(/%|Best|Buy at|profit/i)
    // an event and a rumour: the week's own news gives way (the first week has none anyway), three rows at most
    expect(await paper.getByTestId('week-news-line').count()).toBe(0)
    expect(await sideways(page), 'HQ scrolls sideways').toBe(false)
    const lines = await paper.getByTestId('hq-week-lines').boundingBox()
    expect(lines!.height, 'the paper grew past its three rows').toBeLessThanOrEqual(size.width < 500 ? 90 : 72)
    await shot(page, `ahead-hq-${size.width}`)

    // TRADE: one status line at Lisbon (the famine a few minutes' sail away, or the rumour about Lisbon), never two
    await page.goto('command')
    await ready(page)
    await expect(page.getByTestId('trade-good').first()).toBeVisible({ timeout: 120_000 })
    const strip = page.getByTestId('trade-strip')
    await expect(strip.locator('[data-testid="world-event"], [data-testid="week-rumour-line"]')).toHaveCount(1, { timeout: 120_000 })
    expect(await sideways(page), 'Trade scrolls sideways').toBe(false)
    await strip.scrollIntoViewIfNeeded()
    await shot(page, `ahead-trade-${size.width}`)

    // THE MAP: Setubal is ringed, dashed (named, not on yet)
    await page.goto('map')
    await ready(page)
    const mark = page.locator('[data-testid="map-event-mark"][data-port="SET"]')
    await expect(mark).toHaveCount(1, { timeout: 120_000 })
    await expect(mark).toHaveAttribute('data-code', 'FAMINE')
    await expect(mark).not.toHaveAttribute('data-live', /.+/)
    await shot(page, `ahead-map-${size.width}`)
  })

  test(`a festival that is on, what is left of it, and how the rumour turned out, at ${size.width}`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(size)
    await serveWorldImage(page, await patchedWorldImage('news-on', async (pg) => void (await pg.exec(ON))))
    await page.goto('city')
    await ready(page)

    const paper = page.getByTestId('hq-week-paper')
    await expect(paper).toBeVisible({ timeout: WORLD_BOOT_MS })
    // two events are served (one on, one named): the paper tells ONE, the one that is on
    const event = paper.getByTestId('hq-week-event')
    await expect(event).toBeVisible({ timeout: 120_000 })
    await expect(event).toHaveCount(1)
    await expect(event).toHaveAttribute('data-port', 'LIS')
    await expect(event).toHaveAttribute('data-live', 'true')
    await expect(event.getByTestId('hq-week-event-name')).toHaveText('Festival in Lisbon')
    await expect(event.getByTestId('hq-week-event-when')).toHaveText(/^3h \d+m left$/)
    await expect(event.getByTestId('hq-week-event-effect')).toHaveText('Drink, Gems, Art it does not sell: ×1.75')
    await expect(event.getByTestId('hq-week-event-left')).toHaveText('67% still wanted')
    // Monday's answer to last week's rumour: the two lists' own figure
    const rumour = paper.getByTestId('week-rumour-line')
    await expect(rumour).toHaveCount(1, { timeout: 120_000 })
    await expect(rumour).toHaveText(/^Rumour held: .+ \+30% in Lisbon$/)
    await expect(rumour).toHaveAttribute('data-kind', 'WEEK_RUMOUR_HELD')
    expect(await sideways(page), 'HQ scrolls sideways').toBe(false)
    const lines = await paper.getByTestId('hq-week-lines').boundingBox()
    expect(lines!.height, 'the paper grew past its three rows').toBeLessThanOrEqual(size.width < 500 ? 90 : 72)
    await shot(page, `on-hq-${size.width}`)

    // TRADE at Lisbon: the festival is the one line, with what is left of it
    await page.goto('command')
    await ready(page)
    await expect(page.getByTestId('trade-good').first()).toBeVisible({ timeout: 120_000 })
    const line = page.getByTestId('trade-strip').getByTestId('world-event')
    await expect(line).toHaveCount(1, { timeout: 120_000 })
    await expect(line).toHaveAttribute('data-port', 'LIS')
    await expect(line.getByTestId('world-event-left')).toHaveText('67% still wanted')
    expect(await sideways(page), 'Trade scrolls sideways').toBe(false)
    await line.scrollIntoViewIfNeeded()
    await shot(page, `on-trade-${size.width}`)

    // THE MAP: Lisbon's ring is whole (on), Setubal's dashed (named)
    await page.goto('map')
    await ready(page)
    await expect(page.locator('[data-testid="map-event-mark"][data-port="LIS"]')).toHaveAttribute('data-live', 'true', { timeout: 120_000 })
    await expect(page.locator('[data-testid="map-event-mark"][data-port="SET"]')).not.toHaveAttribute('data-live', /.+/)
    await shot(page, `on-map-${size.width}`)
  })
}
