import { test, expect } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { KEPT_EARNED, KEPT_PLANNED, LAST_WEEK_KEPT } from './weekKept.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE WEEK'S NEWS AND THE WEEK-END CARD (0576; owner row 413 R2, 2026-12-14)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A world whose weekly list is lit and turned twice, with Lisbon's hidden market moved between the two lists, so the week carries news
// (world.week_news). At 390 x 844, dpr 3:
//   * HQ tells the week's lines on its "This week" paper, worded as a news headline ("Good dear in Lisbon (+N%)");
//   * Trade tells the one at the city in hand, and the desk never stands more than two status lines;
//   * the "Last week" row opens last week's result any time: planned against earned (the row the quest step "Week's end" rings).
//     It was a card that stood once and was gone when closed (UX plan 2026-12-15, slice B6). The week is KEPT ON THE SERVER (0584, step A1):
//     her plan and her result of last week are read from public.fleet_weeks, with nothing of them on the device (weekKept.fixture.ts).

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

test('HQ tells the week\'s news; Trade tells the one at its city; Last week opens its result any time', async ({ page, request, baseURL }) => {
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await serveWorldImage(page, await patchedWorldImage('week-news-kept', async (pg) => void (await pg.exec(NEWS_WORLD + LAST_WEEK_KEPT))))
  await page.goto('city')
  await ready(page)

  // HQ: the lines on the "This week" paper, with the time left (the one week clock, the top bar's own)
  const week = page.getByTestId('hq-week')
  const paper = page.getByTestId('hq-week-paper')
  await expect(paper).toBeVisible({ timeout: WORLD_BOOT_MS })
  const lines = paper.getByTestId('week-news-line')
  await expect(lines.first()).toBeVisible({ timeout: 120_000 })
  expect(await lines.count()).toBeLessThanOrEqual(2)
  await expect(lines.first()).toContainText(/dear in Lisbon \(\+33%\)/)   // inside the 60% cap, the one rule
  await expect(page.getByTestId('hq-route-clock')).toHaveText(/^\d+[smhd]( \d+[mh])? left$/)
  await expect(page.getByTestId('hq-week-nonews')).toHaveCount(0)
  expect(await sideways(page), 'HQ scrolls sideways').toBe(false)

  // LAST WEEK (UX plan 2026-12-15, slice B6): one row, always there; a press opens last week's result, any time. Her plan of last week
  // and its Earned are the server's kept week (0584): the device holds neither.
  const last = page.getByTestId('hq-route-last')
  await expect(last).toBeVisible()
  await expect(week).toHaveAttribute('data-week', /.+/, { timeout: 120_000 })
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /week/i.test(k))), 'a week is kept on the device').toEqual([])
  await expect(page.getByTestId('hq-route-last-sum')).toHaveText(`+${KEPT_EARNED}`, { timeout: 120_000 })
  const tray = page.getByTestId('hq-last-tray')
  for (const again of [false, true]) {
    // the row is brought onto the glass first (0594: her place stands in the paper above, so on a phone the row can lie under the
    // fold): the press itself must not be what scrolls the page
    await last.scrollIntoViewIfNeeded()
    const before = await page.getByTestId('hq-route-row').first().boundingBox()
    await last.click()
    await expect(tray).toBeVisible()
    const row = tray.getByTestId('hq-route-last-row').first()
    await expect(row).toHaveAttribute('data-planned', String(KEPT_PLANNED))
    await expect(row).toHaveAttribute('data-earned', String(KEPT_EARNED))
    await expect(row).toContainText('Planned')
    await expect(row).toContainText('Earned')
    // the result stands in a tray over the page: the page under it did not move
    expect(await page.getByTestId('hq-route-row').first().boundingBox(), 'opening Last week moved the page').toEqual(before)
    if (!again && process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/last-week-390.png`, fullPage: true })
    await tray.getByTestId('tray-close').click()
    await expect(tray).toHaveCount(0)
  }
  expect(await sideways(page), 'HQ scrolls sideways').toBe(false)
  if (process.env.HQ_SHOTS) await week.screenshot({ path: `${process.env.HQ_SHOTS}/week-news-hq-390.png` })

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
