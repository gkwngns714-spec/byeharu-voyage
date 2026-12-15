import { test, expect } from '@playwright/test'
import { shown } from '../src/app/launchList'
import { stripOrder } from '../src/features/command/buysell/stripOrder'
import { ready, reachable, settled } from './appReady.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// THE TRADE DESK'S STATUS STRIPS (owner 2026-12-14; UX plan 2026-12-15, slice B5): at most ONE line she can act on under the goods, and
// everything else behind the one "More" row; pressing it moves nothing above it (the press law). One priority function
// (buysell/stripOrder.ts) decides which strip stands. At launch the week's news is the only strip left, and More is not drawn while every
// part in it is hidden. The prices' countdown left Trade: the clock is the top bar's.

test('the priority: an event first, then the first voyage, then the goal; the rest go behind More', () => {
  const of = (event: boolean, voyage: boolean, news = false, goal = true) => stripOrder({ event, news, voyage, goal })
  expect(of(false, true, true)).toEqual({ first: 'news', rest: ['voyage', 'goal'] })
  expect(of(true, false, true)).toEqual({ first: 'event', rest: ['news', 'goal'] })
  expect(of(true, true)).toEqual({ first: 'event', rest: ['voyage', 'goal'] })
  expect(of(true, false)).toEqual({ first: 'event', rest: ['goal'] })
  expect(of(false, true)).toEqual({ first: 'voyage', rest: ['goal'] })
  expect(of(false, false)).toEqual({ first: 'goal', rest: [] })
  // at launch the first voyage and the goal card are hidden (one guide: the quest line): nothing to say, no strip
  expect(of(false, false, false, false)).toEqual({ first: null, rest: [] })
  expect(of(true, false, true, false)).toEqual({ first: 'event', rest: ['news'] })
})

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]
const STRIPS = '[data-testid="goal-card"], [data-testid="first-voyage"], [data-testid="world-events"]'

for (const size of SIZES) {
  test(`Trade at ${size.width}×${size.height}: one strip, and a More row that moves nothing`, async ({ page, request, baseURL }) => {
    hiddenAtLaunch('levels', 'events', 'jobs')  // the goal card (levels), the world events and the whole More fold (jobs) are hidden at launch (UX plan s.7 Trade)
    test.setTimeout(240_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(size)
    await page.goto('command')
    await ready(page)
    const foot = page.getByTestId('trade-foot')
    await expect(foot).toBeVisible({ timeout: 120_000 })
    await expect(page.getByTestId('trade-good').first()).toBeVisible({ timeout: 120_000 })
    // folded: one strip stands at most (the goal card and the first voyage are hidden with the levels), nothing of Orders, Route or the bars
    const guides = shown('levels')
    if (guides) await expect(foot.locator(STRIPS)).toHaveCount(1)
    else await expect(page.locator('[data-testid="goal-card"], [data-testid="first-voyage"]')).toHaveCount(0)
    await expect(page.getByTestId('command-queue-page')).toHaveCount(0)
    await expect(page.getByTestId('trade-meter-hold')).toHaveCount(0)

    const more = page.getByTestId('command-queue')
    await more.evaluate((e) => e.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(400)
    const goods = page.getByTestId('trade-goods')
    // positions are read against the goods list: an opened fold may be brought onto the glass by a scroll (Fold.tsx), which is not a re-flow
    const gap = async () => {
      const [m, g, st] = [await more.boundingBox(), await goods.boundingBox(), await page.getByTestId('trade-strip').boundingBox()]
      return { more: m!.y - g!.y, strip: st!.y - g!.y, goodsHeight: g!.height, moreHeight: m!.height }
    }
    await settled(page.getByTestId('desk-trade'))
    const before = await gap()
    await more.click()
    await expect(page.getByTestId('command-queue-page')).toBeVisible()
    await page.waitForTimeout(600)
    expect(await gap(), 'pressing More re-flowed what stands above or beside it').toEqual(before)
    // opened: the strips that gave way stand in it; the hidden two stand nowhere
    if (guides) await expect(foot.locator(STRIPS).first()).toBeVisible()
    await expect(page.getByTestId('goal-card')).toHaveCount(guides ? 1 : 0)
    if (size.width >= 1024) await expect(page.getByTestId('trade-meter-hold')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the page scrolls sideways').toBe(true)
  })
}

for (const size of SIZES) {
  test(`at launch, Trade at ${size.width}×${size.height}: no countdown, no sort chips, no More, no guide line`, async ({ page, request, baseURL }) => {
    test.skip(shown('levels') || shown('events') || shown('jobs') || shown('answers') || shown('insurance') || shown('skills'), 'a part of it is shown again')
    test.setTimeout(240_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(size)
    await page.goto('command')
    await ready(page)
    await expect(page.getByTestId('trade-good').first()).toBeVisible({ timeout: 120_000 })
    await page.waitForTimeout(2_000)
    for (const id of ['prices-clock', 'trade-sort', 'command-queue', 'goal-card', 'first-voyage', 'world-events', 'trade-good-sale', 'trade-act', 'good-detail']) await expect(page.getByTestId(id), id).toHaveCount(0)
  })
}
