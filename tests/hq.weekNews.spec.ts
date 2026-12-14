import { test, expect } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE WEEK'S NEWS AND THE WEEK-END CARD (0576; owner row 413 R2, 2026-12-14)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A world whose weekly list is lit and turned twice, with Lisbon's hidden market moved between the two lists, so the week carries news
// (world.week_news). At 390 x 844, dpr 3:
//   * HQ tells the week's lines under My route, worded as a news headline ("Good dear in Lisbon (+N%)");
//   * Trade tells the one at the city in hand, and the desk never stands more than two status lines;
//   * the week-end card shows once a week has turned over a plan of last week: planned against earned, from her ledger (the card the
//     quest step "Week's end" rings); closed, it does not come back.

test.use({ locale: 'en-US', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 })

// The default cap stands (no knob is touched): after the first list one Lisbon row's listed price is set a quarter under the live
// expression, so the second list moves it +33% (inside 10-60%); every other pair moves 0.
const NEWS_WORLD = `
  update public.world_config set value = 'true'::jsonb where key = 'week_prices_enabled';
  select public.week_turn(now() - interval '7 days');
  update public.port_goods pg set list_mid = pg.list_mid * 0.75
   where pg.port_id = (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR')
     and pg.good_id = (select x.good_id from public.port_goods x
                        where x.port_id = pg.port_id and public.port_offers(x.port_id, x.good_id) and x.stock > 0 order by x.good_id limit 1);
  select public.week_turn(now());`

const sideways = (page: import('@playwright/test').Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)

test('HQ tells the week\'s news; Trade tells the one at its city; the week-end card stands once', async ({ page, request, baseURL }) => {
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await serveWorldImage(page, await patchedWorldImage('week-news', async (pg) => void (await pg.exec(NEWS_WORLD))))
  await page.goto('city')
  await ready(page)

  // HQ: the lines under My route
  const card = page.getByTestId('hq-route')
  await expect(card).toBeVisible({ timeout: WORLD_BOOT_MS })
  const lines = card.getByTestId('week-news-line')
  await expect(lines.first()).toBeVisible({ timeout: 120_000 })
  expect(await lines.count()).toBeLessThanOrEqual(2)
  await expect(lines.first()).toContainText(/dear in Lisbon \(\+33%\)/)   // inside the 60% cap, the one rule
  expect(await sideways(page), 'HQ scrolls sideways').toBe(false)

  // THE WEEK-END CARD: last week's plan, kept on this device, over this week's turn
  await expect(page.getByTestId('hq-route-last')).toHaveCount(0)
  const fleet = (await card.getByTestId('hq-route-row').first().getAttribute('data-fleet'))!
  const thisWeek = (await card.getAttribute('data-week'))!
  const lastWeek = new Date(Date.parse(thisWeek) - 7 * 86_400_000).toISOString()
  await page.evaluate(
    ([f, w]) =>
      localStorage.setItem('byeharu-voyage.week-plans.v1', JSON.stringify({ state: { plans: { [f]: { fleet: f, week: w, at: w, stops: ['LIS', 'OPO'], planned: 1234 } }, before: {}, seen: null }, version: 0 })),
    [fleet, lastWeek],
  )
  await page.reload()
  await ready(page)
  const end = page.getByTestId('hq-route-last')
  await expect(end).toBeVisible({ timeout: WORLD_BOOT_MS })
  await expect(end.getByTestId('hq-route-last-row')).toHaveAttribute('data-planned', '1234')
  await expect(end).toContainText('Planned')
  await expect(end).toContainText('Earned')
  if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/week-end-card-390.png`, fullPage: true })
  await end.getByTestId('hq-route-last-close').click()
  await expect(end).toHaveCount(0)
  await page.reload()
  await ready(page)
  await expect(card).toBeVisible({ timeout: WORLD_BOOT_MS })
  await expect(page.getByTestId('hq-route-last')).toHaveCount(0)
  expect(await sideways(page), 'HQ scrolls sideways').toBe(false)
  if (process.env.HQ_SHOTS) await card.screenshot({ path: `${process.env.HQ_SHOTS}/week-news-hq-390.png` })

  // TRADE: the line at the city in hand (Lisbon), one line, never a third status line
  await page.goto('command')
  await ready(page)
  const news = page.getByTestId('week-news')
  await expect(news).toBeVisible({ timeout: 120_000 })
  await expect(news.getByTestId('week-news-line')).toHaveCount(1)
  await expect(news).toContainText('Lisbon')
  const stands = await page.locator('[data-testid="world-events"], [data-testid="first-voyage"], [data-testid="goal-card"], [data-testid="week-news"]').count()
  expect(stands, 'more than two status lines on Trade').toBeLessThanOrEqual(2)
  expect(await sideways(page), 'Trade scrolls sideways').toBe(false)
  if (process.env.HQ_SHOTS) {
    await news.scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${process.env.HQ_SHOTS}/week-news-trade-390.png` })
  }
})
