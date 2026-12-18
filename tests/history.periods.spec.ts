// ═══════════════════════════════════════════════════════════════════════════════════════════════
// GRAPHS BY DAY, WEEK AND MONTH — 0316 (docs/dev-log/2026-11-05-history-graphs.md; owner row 289)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// Owner, 2026-11-05: *"the market data, as well as gold earned data / loss graphs record. i want to be able to see them by days, weeks, months."*
//
// THE READ: world.history through the client wrapper. One daily row per subject is the one authority; a week and a month are the same rows
// grouped: a flow adds, a state is the last day's, a price is first open, highest high, lowest low, last close. A company sees its own books,
// a merchant company's are public, another player's are not.
// THE PAGE: HistoryChart.tsx on Stats and on the Report: Day / Week / Month, one press, EN + KO, nothing moves and nothing scrolls sideways.
// It names HistoryChart.tsx, Overview.tsx, CityDetail.tsx, GoodTray.tsx, Me.tsx, Merchants.tsx and Report.tsx so CI's rule N selects it.
// AND THE WEEK ON TOP OF THE HISTORY TAB (0584, UX plan step A1): the last block of this file; it names LedgerScreen.tsx, WeekRows.tsx and useWeek.ts.

import { test, expect } from '@playwright/test'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import { clearBackend, createLocalBackend, setBackend, worldHistory, HISTORY_PERIODS, type HistoryCompanyPoint, type HistoryGoodPoint } from '../src/lib/rpc'
import { PHONE, reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { hiddenAtLaunch } from './launchList.fixture'
import { KEPT_EARNED, KEPT_PLANNED, LAST_WEEK_KEPT } from './weekKept.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

const WIDE = { width: 1280, height: 707 }

test.describe('the read', () => {
  test.describe.configure({ mode: 'serial' })
  let db: LocalDb

  test.beforeAll(async () => {
    test.setTimeout(360_000)
    db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
    setBackend(createLocalBackend(db))
    await db.callAs(`select cmd.found_house('Historia Spec', 'PRT') as result`)
  })

  test.afterAll(async () => {
    clearBackend()
    await db?.close()
  })

  test('there are three periods, and an unknown one is refused, not defaulted', async () => {
    expect([...HISTORY_PERIODS]).toEqual(['day', 'week', 'month'])
    const bad = await db.callAs<string>(`select coalesce((select 'no' from world.history('world', null, 'year')), 'no') as result`).catch((e) => String(e))
    expect(bad).toContain('E_BAD_PERIOD')
  })

  test('a company reads what it earned and lost; week and month are the same days added', async () => {
    await db.callAs(`select public.credit(public.current_player_id(), 'SELL', 500)::text as result`)
    await db.callAs(`select public.credit(public.current_player_id(), 'BUY', -200)::text as result`)
    await db.callAs(`select public.credit(public.current_player_id(), 'WAGES', -30)::text as result`)
    // the job reads the ledger up to its lag before p_now: an hour ahead reads every row above
    await db.callAs(`select public.tick_history(now() + interval '1 hour')::text as result`)

    const day = await worldHistory<HistoryCompanyPoint>('me', null, 'day')
    expect(day.ok).toBe(true)
    if (!day.ok) return
    expect(day.value.period).toBe('day')
    expect(day.value.points.reduce((s, p) => s + p.earned, 0)).toBe(500)
    expect(day.value.points.reduce((s, p) => s + p.lost, 0)).toBe(230)
    for (const period of ['week', 'month'] as const) {
      const r = await worldHistory<HistoryCompanyPoint>('me', null, period)
      expect(r.ok).toBe(true)
      if (!r.ok) continue
      expect(r.value.points.reduce((s, p) => s + p.earned - p.lost, 0)).toBe(270)
    }
  })

  test('a good answers open, high, low, close and its volume; a city its four figures; the world its four holders', async () => {
    await db.callAs(`select public.tick_price_snapshot(now())::text as result`)
    await db.callAs(`select public.tick_stats(now())::text as result`)
    await db.callAs(`select public.tick_history(now())::text as result`)
    const code = await db.callAs<string>(`select (select g.code from public.history_good_day h join public.goods g on g.id = h.good_id where h.close is not null limit 1) as result`)
    const good = await worldHistory<HistoryGoodPoint>('good', code, 'month')
    expect(good.ok).toBe(true)
    if (!good.ok) return
    const p = good.value.points.at(-1)!
    expect(p.high!).toBeGreaterThanOrEqual(p.low!)
    expect(p.high!).toBeGreaterThanOrEqual(p.close!)
    expect(p.low!).toBeLessThanOrEqual(p.open!)
    expect(typeof p.sold).toBe('number')

    const city = await db.callAs<string>(`select (select p.code from public.ports p where p.kind = 'HARBOUR' order by p.code limit 1) as result`)
    const c = await worldHistory<Record<string, number>>('city', city, 'week')
    expect(c.ok).toBe(true)
    if (!c.ok) return
    expect(Object.keys(c.value.points.at(-1)!).sort()).toEqual(['at', 'income', 'profit', 'purse', 'spending'])

    const w = await worldHistory<Record<string, number>>('world', null, 'day')
    expect(w.ok).toBe(true)
    if (!w.ok) return
    expect(Object.keys(w.value.points.at(-1)!).sort()).toEqual(['at', 'bought', 'cities', 'merchants', 'minted', 'players', 'removed', 'set_aside', 'sold'])
  })

  test("another player's books are not served; a merchant company's are", async () => {
    const theirs = await db.callAs<string>(`select (select company_name from public.players where is_npc limit 1) as result`)
    if (theirs !== null) {
      const r = await worldHistory<HistoryCompanyPoint>('company', theirs, 'day')
      expect(r.ok).toBe(true)
    }
    const mine = await db.callAs<string>(`select (select company_name from public.players where id = public.current_player_id()) as result`)
    const refused = await worldHistory<HistoryCompanyPoint>('company', mine, 'day')
    expect(refused.ok).toBe(false)
  })
})

test.describe('the page', () => {
  const box = (testid: string) => (page: import('@playwright/test').Page) =>
    page.evaluate((id) => {
      const r = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect()
      return { top: r.top, height: r.height }
    }, testid)
  const flat = (page: import('@playwright/test').Page) =>
    page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)

  for (const vp of [PHONE, WIDE]) {
    test(`Stats and the Report offer Day, Week, Month at ${vp.width}px and a press moves nothing`, async ({ page, request, baseURL }) => {
      hiddenAtLaunch('stats')
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await page.setViewportSize(vp)
      // the world's history card is on Overview, which since slice 2 (#804) stands under "More": its own door
      await page.goto('stats?face=overview')
      await ready(page)
      const card = page.getByTestId('history-world')
      await expect(card).toBeVisible({ timeout: 120_000 })
      // the page may scroll to reach the picker; from there a press may move nothing
      await card.getByRole('tablist').scrollIntoViewIfNeeded()
      const before = await box('history-world')(page)
      for (const [word, period] of [['Week', 'week'], ['Month', 'month'], ['Day', 'day']] as const) {
        await card.getByRole('tab', { name: word, exact: true }).click()
        await expect(card).toHaveAttribute('data-period', period, { timeout: 30_000 })
        expect(await box('history-world')(page)).toEqual(before)
        expect(await flat(page)).toBe(true)
      }

      // her own record stands on Stats > Me (the Report's door to it went with the Report's statistics, 2026-12-07, owner row 405)
      await page.goto('stats?face=me')
      await ready(page)
      const mine = page.getByTestId('history-me')
      await expect(mine).toBeVisible({ timeout: 120_000 })
      await mine.getByRole('tablist').scrollIntoViewIfNeeded()
      const was = await box('history-me')(page)
      await mine.getByRole('tab', { name: 'Month', exact: true }).click()
      await expect(mine).toHaveAttribute('data-period', 'month', { timeout: 30_000 })
      expect(await box('history-me')(page)).toEqual(was)
      expect(await flat(page)).toBe(true)
    })
  }
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HISTORY'S TWO PERIODS: THIS WEEK / LAST WEEK (UX plan 2026-12-15, step A1; migration 0584: the week is kept on the server)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// History was ledger-shaped: it had no week. On top of the entries now stands her week in two periods, a row a fleet (Earned beside
// Planned) and the period's Earned in all, from the same served week as HQ. A fresh company whose last week is KEPT on the server
// (weekKept.fixture.ts: Planned 1,234, Earned 321, nothing on the device), at 390 x 844 and 1440 x 900:
//   * This week: her fleet's row, Earned 0 (she has sold nothing), no Planned (she has sent no plan);
//   * Last week: the kept figures, 321 and 1,234, and HQ's "Last week" row says the same 321;
//   * a press on a period moves nothing: the card and the entries under it stand where they stood.

test.describe('the week on top of History', () => {
  test.use({ locale: 'en-US' })

  for (const glass of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ])
    test(`History @${glass.width}: This week and Last week on top, the kept week read back, a press moves nothing`, async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await page.setViewportSize(glass)
      await serveWorldImage(page, await patchedWorldImage('week-kept', async (pg) => void (await pg.exec(LAST_WEEK_KEPT))))
      await page.goto('ledger')
      await ready(page)

      const card = page.getByTestId('ledger-week')
      await expect(card).toBeVisible({ timeout: WORLD_BOOT_MS })
      const sum = card.getByTestId('ledger-week-sum')
      const row = card.getByTestId('ledger-week-row')
      await expect(row).toHaveCount(1)
      // the week stands over the entries
      const list = page.getByTestId('ledger-list')
      expect((await card.boundingBox())!.y, 'the week is not on top of the entries').toBeLessThan((await list.boundingBox())!.y)

      // THIS WEEK: nothing sold, nothing planned
      await expect(sum).toHaveAttribute('data-period', 'this')
      await expect(row).toHaveAttribute('data-earned', '0', { timeout: 120_000 })
      await expect(sum).toHaveText('0')
      expect(await row.getAttribute('data-planned'), 'a Planned with no plan sent').toBeNull()
      await expect(row).not.toContainText('Planned')
      expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /week/i.test(k))), 'a week is kept on the device').toEqual([])

      // LAST WEEK: the kept week, and the press moved nothing
      const before = [await card.boundingBox(), await list.boundingBox()]
      await card.getByTestId('ledger-week-last').click()
      await expect(sum).toHaveAttribute('data-period', 'last')
      await expect(card.getByTestId('ledger-week-last')).toHaveText('Last week')
      await expect(card.getByTestId('ledger-week-this')).toHaveText('This week')
      await expect(row).toHaveAttribute('data-earned', String(KEPT_EARNED))
      await expect(row).toHaveAttribute('data-planned', String(KEPT_PLANNED))
      await expect(row).toContainText('Planned')
      await expect(sum).toHaveText(`+${KEPT_EARNED}`)
      const after = [await card.boundingBox(), await list.boundingBox()]
      expect([after[0]!.y, after[0]!.height, after[1]!.y], 'the press on Last week moved the page').toEqual([before[0]!.y, before[0]!.height, before[1]!.y])
      if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/history-week-last-${glass.width}.png` })

      // and back
      await card.getByTestId('ledger-week-this').click()
      await expect(sum).toHaveText('0')
      expect((await card.boundingBox())!.height, 'the press on This week moved the page').toBe(before[0]!.height)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1), 'History scrolls sideways').toBe(false)
      if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/history-week-this-${glass.width}.png` })

      // HQ's "Last week" row tells the same figure from the same kept week
      await page.goto('city')
      await ready(page)
      await expect(page.getByTestId('hq-route-last-sum')).toHaveText(`+${KEPT_EARNED}`, { timeout: 120_000 })
    })
})
