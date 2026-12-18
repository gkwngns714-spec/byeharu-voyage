/// <reference types="node" />
import { readdirSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { assignRunsShown, corpWorld } from './corpWorld.fixture'
import { hiddenAtLaunch } from './launchList.fixture'
import { serveWorldImage } from './worldImage.fixture'

// THE PASSIVE SETTINGS, DRIVEN (0516): the Assign sheet sets buy under, sell over, crew, days, a count and the two stops; a run out of its
// range waits and says why, on her row and her sheet; a job stopped for her hull offers Repair and goes on once she is mended. Registered
// only where 0516 is in the chain (no skip: CI's floor counts every registered test).

const OUT = process.env.SETTINGS_SHOTS ?? 'test-results/passive-settings'
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)

const HAS_SETTINGS = readdirSync('supabase/migrations').some((f) => /_passive_settings\.sql$/.test(f))
const testSettings = (HAS_SETTINGS ? test : () => undefined) as typeof test

for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
])
  testSettings(`Assign's settings @${size.width}: out of range, stopped for her hull, mended, in range`, async ({ page, request, baseURL }) => {
    hiddenAtLaunch('jobs') // the Assign sheet is a standing job's door: hidden at launch (UX plan 2026-12-15, slice B4)
    test.setTimeout(1_200_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await corpWorld({ courses: true, home: true, settings: true }))
    await page.setViewportSize(size)
    await page.goto('city')
    await ready(page)
    const hers = page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()
    await expect(hers).toBeVisible({ timeout: 300_000 })
    const sheet = page.getByTestId('hq-sheet-assign')
    const worker = page.getByTestId('hq-sheet-worker')
    const shot = (n: string) => page.screenshot({ path: `${OUT}/${n}-${size.width}.png` })
    const box = (code: string) => sheet.getByTestId(`corp-setting-${code}`)
    const run = sheet.locator('[data-testid="corp-assign-runs"][data-end="sell"] [data-testid="corp-assign-run"]').first()
    const noRun = sheet.getByTestId('corp-assign-norun')
    const open = async () => {
      // MID-RUN, HER PURSE IS IN HER HOLD. Mended, she goes on at once: BUY ALL where she lies, then out to her sale. Assign reads her
      // runs ONCE, from where she lies or is bound for, priced for the purse she has NOW (world.actions over world.best_sales: no run she
      // cannot pay for). At sea with the whole load aboard she has a few hundred ducats, and on some market days nothing at her sale
      // harbour pays for that: the sheet says "No run", no run and no fold (main 2026-12-05, run 47537170402: "At sea", purse 499,
      // "Run · Tangier", "No run"; the read never asks again by itself). That is the world, not a fault: close the sheet and ask again
      // until her sale is in and a sell run stands.
      const until = Date.now() + 480_000
      for (;;) {
        await hers.click({ position: { x: 30, y: 24 } })
        await expect(sheet.or(worker).first()).toBeVisible({ timeout: 60_000 })
        if (await worker.count()) await worker.getByTestId('corp-sheet-change').click()
        await expect(sheet).toBeVisible({ timeout: 60_000 })
        // a losing run is folded (#875), a slow read offers Try again: the one helper below waits through both
        await expect(run.or(sheet.getByTestId('corp-assign-losses')).or(sheet.getByTestId('corp-assign-retry')).or(noRun).first(), 'a sell run on Assign').toBeVisible({ timeout: 180_000 })
        // ("No run pays now" stands over the fold of losing runs: the helper opens it)
        if ((await noRun.count()) === 0 || (await sheet.getByTestId('corp-assign-losses').count()) > 0) break
        if (Date.now() > until) throw new Error('a sell run on Assign: "No run" on every ask for 8 minutes')
        for (let back = 0; back < 3 && ((await sheet.count()) > 0 || (await worker.count()) > 0); back++) await page.goBack()
        await expect(sheet.or(worker)).toHaveCount(0, { timeout: 30_000 })
        await page.waitForTimeout(15_000)
      }
      await assignRunsShown(sheet, 'a sell run on Assign', 180_000, run)
      // THE NEAREST SALE: once mended she sails the run pressed here, and the next Assign waits for her purse to come home from it. A far
      // sale (PR #928's run 47574900110 @390: Lisbon → Naples, still at sea after 8 minutes of asking) outlasts any wait, so the
      // shortest served run is pressed (`data-interval`, the whole cycle)
      const sells = sheet.locator('[data-testid="corp-assign-runs"][data-end="sell"] [data-testid="corp-assign-run"]')
      const times = await sells.evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-interval') ?? Infinity)))
      await sells.nth(times.indexOf(Math.min(...times))).click()
      if ((await sheet.getByTestId('corp-settings').count()) === 0) await sheet.getByTestId('corp-settings-open').click()
    }
    const assign = async () => {
      await sheet.getByTestId('corp-assign-go').click()
      await expect(sheet).toHaveCount(0, { timeout: 120_000 })
    }

    // every press and box is 44 px, the space left is the served figure, a bad number is refused in place
    await hers.click({ position: { x: 30, y: 24 } })
    await assignRunsShown(sheet)
    await expect(sheet.getByTestId('corp-settings-open'), 'lit, the boxes are not drawn').toBeVisible()
    await sheet.getByTestId('corp-assign-run').first().click()
    await sheet.getByTestId('corp-settings-open').click()
    const small = await sheet.evaluate((el) =>
      [...el.querySelectorAll('input[data-testid^="corp-setting-"], button')]
        .filter((b) => {
          const r = b.getBoundingClientRect()
          return r.width > 0 && r.height < 43.5
        })
        .map((b) => b.getAttribute('data-testid')),
    )
    expect(small).toEqual([])
    await sheet.getByTestId('corp-settings').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await expect(sheet.getByTestId('corp-settings-left')).toBeInViewport()
    expect(Number(await sheet.getByTestId('corp-settings-left').getAttribute('data-left'))).toBeGreaterThan(0)
    expect(await sideways(page)).toBe(false)
    await shot('1-settings')
    await box('crew').fill('9999')
    await sheet.getByTestId('corp-assign-go').click()
    await expect(sheet.getByText('her crew is from').first()).toBeVisible({ timeout: 60_000 })
    await shot('2-refused')

    // OUT OF RANGE: she waits, her row and her sheet say why
    await box('crew').fill('')
    await box('under').fill('0.01')
    await assign()
    await expect(hers).toHaveAttribute('data-wait', 'range', { timeout: 120_000 })
    await expect(hers).toContainText('Out of range')
    expect(await sideways(page)).toBe(false)
    await shot('3-waiting-row')
    await hers.click({ position: { x: 30, y: 24 } })
    await expect(worker.getByTestId('corp-sheet-wait')).toHaveText(/^Buys at [0-9,.]+, your limit 0\.01$/, { timeout: 60_000 })
    await shot('4-waiting-sheet')
    await page.goBack()
    await expect(worker).toHaveCount(0)

    // STOPPED FOR HER HULL (the world halves it when a job says `stop_damage` 31): the reason, Repair at its price, and she goes on
    await open()
    await expect(box('under'), 'the boxes do not start as her job has them').toHaveValue('0.01')
    await box('under').fill('')
    await box('stop_damage').fill('31')
    await assign()
    // (her row IS the press that mends her: pressed, it repairs at the served price)
    await expect(hers).toHaveAttribute('data-state', 'stopped', { timeout: 120_000 })
    await expect(hers.getByTestId('corp-worker-action')).toHaveText(/^hull damage [0-9]+ %, you stop over 31 %$/)
    await expect(hers).toHaveAttribute('data-fix', 'repair')
    await expect(hers, 'Repair has no price').toHaveAttribute('data-fix-cost', /[0-9]/, { timeout: 60_000 })
    await shot('5-stopped-repair')
    await hers.click()
    await expect(hers).not.toHaveAttribute('data-state', 'stopped', { timeout: 300_000 })
    await shot('6-mended')
    if (await worker.count()) await page.goBack()

    // IN RANGE: every setting, a count of runs: she sails
    await open()
    await box('stop_damage').fill('90')
    await box('under').fill('1000000')
    await box('over').fill('0.01')
    // HER CREW AT THE LEAST SHE MAY SET, NOT THE MOST (#943, run 47701093913 @1440: "this run would leave -1,275, you stop under 0", and she stayed
    // Stopped). The hands a job signs on are a cost of its run (public.job_settings_judge, 0516): crew to the most is 13 hands at 100 on a
    // Barca, and the nearest run pressed above netted 25 that market day, so with `stop_profit` 0 the server stopped her, as it should. The
    // least is the hands she sails with: nothing is hired, and the run is judged on its trade alone. (Hiring by a job is proof 220's.)
    await box('crew').fill(/(\d+)–\d+/.exec(await sheet.getByTestId('corp-settings').innerText())![1])
    await box('days').fill('5')
    await box('stop_profit').fill('0')
    await sheet.getByText('Runs', { exact: true }).last().click()
    await sheet.getByTestId('corp-settings').evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await expect(sheet.getByTestId('corp-settings-left')).toBeInViewport()
    await shot('7-all-set')
    await assign()
    await expect(hers).toHaveAttribute('data-state', 'working', { timeout: 180_000 })
    await shot('8-sailing')
  })
