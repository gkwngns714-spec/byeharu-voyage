import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════
// TOMORROW'S NEWS (0599; docs/design/worthy-2026-12-27.md slice 3. Slice 5, Saturday's rumour, was removed by 0607: no line of it is left)
// ═══════════════════════════════════════════════════════════════════════════════════════
// Two worlds, each read on a phone (390) and on a desk (1280):
//   AHEAD   a famine named at Setubal for 19 hours from now, in the week's first list. HQ's week paper says where, when and for how
//           long, which goods and how much more they pay, and nothing else; the Map rings Setubal (dashed: not on yet); Trade
//           stands one line.
//   ON      a festival on at Lisbon, a famine named for later, and a list turned this week over last week's with one price that
//           rose. The paper tells the ONE event that is on (the time left) and the week's own news line under it.
// In both the paper keeps its room (three rows) and nothing scrolls sideways. No line names where to buy or what is best.

test.use({ locale: 'en-US', deviceScaleFactor: 2 })

const SIZES = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const

const LIS = `(select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR')`
/** The first good Lisbon sells and has in stock: the pair whose list rises at the turn. */
const PAIR = `(select x.good_id from public.port_goods x where x.port_id = ${LIS} and public.port_offers(x.port_id, x.good_id) and x.stock > 0 order by x.good_id limit 1)`
/** No event is named by the server while the spec looks: the ones it reads are written here. */
const LIT = `
  update public.world_config set value = 'true'::jsonb where key in ('world_events_enabled', 'week_prices_enabled');
  update public.world_config set value = '[]'::jsonb where key = 'world_event_hours';`

const AHEAD = `${LIT}
  insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
  select 'FAMINE', p.id, null, now() + interval '19 hours', now() + interval '25 hours', 'event:at:spec-a' from public.ports p where p.code = 'SET';
  select public.week_turn(now());`

const ON = `${LIT}
  insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
  select 'FESTIVAL', p.id, null, now() - interval '10 minutes', now() + interval '3 hours 50 minutes', 'event:at:spec-b' from public.ports p where p.code = 'LIS';
  insert into public.active_buffs (kind_code, subject_id, season, starts_at, ends_at, source)
  select 'FAMINE', p.id, null, now() + interval '9 hours', now() + interval '15 hours', 'event:at:spec-c' from public.ports p where p.code = 'SET';
  -- last week: a list, and one pair listed 30 % under the hidden market; this week's turn lists it at the market's price and tells it
  select public.week_turn(now() - interval '7 days');
  update public.port_goods pg set list_mid = pg.list_mid / 1.30 where pg.port_id = ${LIS} and pg.good_id = ${PAIR};
  select public.week_turn(now());`

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
const shot = async (page: Page, name: string) => {
  if (process.env.NEWS_SHOTS) await page.screenshot({ path: `${process.env.NEWS_SHOTS}/${name}.png` })
}

for (const size of SIZES) {
  test(`a famine named a day ahead, at ${size.width}`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(size)
    await serveWorldImage(page, await patchedWorldImage('news-ahead', async (pg) => void (await pg.exec(AHEAD))))
    await page.goto('city')
    await ready(page)

    // HQ: one event line (two rows) on the week paper, and nothing under it in a first week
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
    await expect(event.getByTestId('hq-week-event-effect')).toHaveText('Food, Grain it does not sell: ×1.25')
    // nothing on the paper names a place to buy or a best, and no rumour is told (0607: there is none)
    expect(await paper.innerText()).not.toMatch(/%|Best|Buy at|profit|Rumour/i)
    // a first list has no news of its own: the event's two rows are all the paper tells
    expect(await paper.getByTestId('week-news-line').count()).toBe(0)
    expect(await page.getByTestId('week-rumour-line').count()).toBe(0)
    expect(await sideways(page), 'HQ scrolls sideways').toBe(false)
    const lines = await paper.getByTestId('hq-week-lines').boundingBox()
    expect(lines!.height, 'the paper grew past its three rows').toBeLessThanOrEqual(size.width < 500 ? 90 : 72)
    await shot(page, `ahead-hq-${size.width}`)

    // TRADE: one status line at Lisbon (the famine a few minutes' sail away), never two
    await page.goto('command')
    await ready(page)
    await expect(page.getByTestId('trade-good').first()).toBeVisible({ timeout: 120_000 })
    const strip = page.getByTestId('trade-strip')
    await expect(strip.locator('[data-testid="world-event"], [data-testid="week-news-line"]')).toHaveCount(1, { timeout: 120_000 })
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

  test(`a festival that is on, what is left of it, and the week's own news under it, at ${size.width}`, async ({ page, request, baseURL }) => {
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
    await expect(event.getByTestId('hq-week-event-effect')).toHaveText('Drink, Gems, Art it does not sell: ×1.15')
    // no figure of what is left of the whole kind (it summed a hundred goods): a good's own row says Wanted
    expect(await paper.innerText()).not.toMatch(/still wanted/)
    // the week's own news in the one row left: the pair whose list rose at Monday's turn, with the two lists' own figure
    const news = paper.getByTestId('week-news-line')
    await expect(news).toHaveCount(1, { timeout: 120_000 })
    await expect(news).toHaveText(/^.+ dear in Lisbon \(\+30%\)$/)
    await expect(news).toHaveAttribute('data-kind', 'WEEK_UP')
    expect(await paper.innerText()).not.toMatch(/Rumour/i)
    expect(await page.getByTestId('week-rumour-line').count()).toBe(0)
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
    await expect(line.getByTestId('world-event-effect')).toHaveText('Drink, Gems, Art it does not sell: ×1.15')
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
