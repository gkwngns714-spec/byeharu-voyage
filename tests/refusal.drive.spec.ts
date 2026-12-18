import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { corpWorld } from './corpWorld.fixture'
import { pressFirstPricedCard } from './deskMap.fixture'
import { hiddenAtLaunch } from './launchList.fixture'
import { serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════
// A FRESH REFUSAL CARRIES ITS FIXING PRESS; MENDED, IT IS NO LONGER ANNOUNCED (branch `stale-refusal`, driven here)
// ═══════════════════════════════════════════════════════════════════════════════
//
// tests/refusal.stale.spec.ts holds the rule in plain Node. THIS DRIVES IT ONCE IN THE BROWSER, at 390 and 1440:
//   * her flagship is a wreck when her job is planned (tests/corpWorld.fixture.ts `wreck`). 0500: the job is NOT stopped, it WAITS for her
//     repair (no line issued), and her row on HQ wears Repair at the server's price, with no working dot;
//   * on the Trade desk nothing of hers was refused, so her queue announces nothing (0555: a run that cannot sail leaves no order, and
//     0557: its job waits); the bill says she cannot sail, prints no code, and carries Repair at the same price where the trip's press was;
//   * Repair is pressed there: the reason is gone, and her row on HQ no longer wears Repair: she goes on with her run by herself (nobody
//     assigns her again).

const OUT = process.env.HQ_SHOTS ?? 'test-results/refusal-drive'

for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
])
  test(`@${size.width}: a wrecked flagship's refusal carries Repair; repaired, it is not announced again`, async ({ page, request, baseURL }) => {
    // her refusal here is a standing job's (set on Assign, waiting on her row): hidden at launch with the jobs (UX plan 2026-12-15, slice B4).
    hiddenAtLaunch('jobs')
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await corpWorld({ courses: true, wreck: true }))
    await page.setViewportSize(size)
    await page.goto('city')
    await ready(page)
    await expect(page.getByTestId('corp-worker-list')).toBeVisible({ timeout: 300_000 })
    const row = page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()

    // she is given a run; she cannot sail: her job waits, and her row wears Repair at the server's price
    await row.click()
    const sheet = page.getByTestId('hq-sheet-assign')
    // (the runs that lose are listed when asked for; a quay may have no other)
    await expect(sheet.getByTestId('corp-assign-run').first().or(sheet.getByTestId('corp-assign-losses')).first()).toBeVisible({ timeout: 180_000 })
    if ((await sheet.getByTestId('corp-assign-run').count()) === 0) await sheet.getByTestId('corp-assign-losses').click()
    await sheet.getByTestId('corp-assign-run').first().click()
    await sheet.getByTestId('corp-assign-go').click()
    await expect(sheet).toHaveCount(0, { timeout: 120_000 })
    await expect(row, 'her job does not wait on the wreck with a repair to press').toHaveAttribute('data-fix', 'repair', { timeout: 180_000 })
    // 0500 fit-to-sail: she WAITS on the sail's own code; the job is not stopped, and nothing says she is at work: the pill stands where
    // the state's dot would, so no dot (the working one least of all) is drawn for a wreck
    await expect(row).toHaveAttribute('data-waiting', 'true')
    await expect(row).toHaveAttribute('data-wait', 'E_FLAGSHIP_DISABLED')
    expect(await row.getByTestId('corp-worker-state').count(), 'a state dot is drawn for a wreck').toBe(0)
    expect(await row.innerText()).not.toMatch(/Working|Stopped|E_[A-Z_]+/)
    // the price is the Shipyard's own dry run: it stands on her row once that has answered
    await expect.poll(async () => Number(await row.getAttribute('data-fix-cost')), { timeout: 120_000, message: 'her row names no price for the repair' }).toBeGreaterThan(0)
    const cost = Number(await row.getAttribute('data-fix-cost'))
    await expect(row).toContainText('Repair')
    await page.getByTestId('corp-workers').scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${OUT}/refusal-hq-${size.width}.png` })

    // ON THE TRADE DESK: nothing of hers was refused (the plan asked nothing of a wreck, and since 0555 a run that cannot sail leaves no
    // order behind), so her queue announces nothing; the reason and Repair at the same price stand where the trip's press was (the bill)
    await page.goto('command')
    await ready(page)
    await page.getByTestId('command-queue').click({ timeout: 180_000 })
    await expect(page.getByTestId('command-queue-page')).toBeVisible({ timeout: 180_000 })
    await expect(page.getByTestId('queue-halt'), 'a refusal is announced for a run that never ran').toHaveCount(0)
    await page.getByTestId('command-queue').click()
    await pressFirstPricedCard(page.getByTestId('desk-trade'))
    const cant = page.getByTestId('good-detail').getByTestId('trade-cant-sail')
    await expect(cant).toBeVisible({ timeout: 60_000 })
    await expect(cant).toHaveAttribute('data-code', 'E_FLAGSHIP_DISABLED')
    expect((await cant.innerText()).match(/E_[A-Z_]+/g) ?? [], 'a code is printed').toEqual([])
    await expect(page.getByTestId('good-detail').getByTestId('trade-act'), 'a trip is offered to a wreck').toHaveCount(0)
    const fix = cant.getByTestId('corp-fix')
    await expect(fix).toHaveAttribute('data-fix', 'repair')
    await expect(fix).toHaveAttribute('data-cost', String(cost), { timeout: 60_000 })
    const box = (await fix.boundingBox())!
    expect(box.height, 'Repair is under 44 px').toBeGreaterThanOrEqual(43.5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), 'the desk scrolls sideways').toBe(false)
    await cant.scrollIntoViewIfNeeded()
    await page.screenshot({ path: `${OUT}/refusal-fresh-${size.width}.png` })

    // REPAIRED: the reason and its press are gone from the bill
    await fix.click()
    await expect(cant, 'the bill still says she cannot sail after the repair').toHaveCount(0, { timeout: 180_000 })
    await page.screenshot({ path: `${OUT}/refusal-mended-${size.width}.png` })

    // and on HQ her row no longer wears Repair; the yard's work done, she goes on with her run by herself: under way, waiting no more
    await page.goto('city')
    await ready(page)
    const after = page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()
    await expect(after).not.toHaveAttribute('data-fix', 'repair', { timeout: 180_000 })
    // (the yard works for minutes; a tab has no server to end it, so she is read again by opening HQ again, as a player coming back does)
    await expect(async () => {
      await page.goto('city')
      await ready(page)
      await expect(after.getByTestId('corp-worker-bar'), 'repaired, she does not work by herself').toHaveAttribute('data-on', 'true', { timeout: 20_000 })
    }).toPass({ timeout: 420_000 })
    await expect(after).toHaveAttribute('data-waiting', 'false')
    // 2026-12-03 (HQ is a place): a working fleet's state is her berth's glyph and word (Loading, At sea), never "Stopped"
    await expect(after.getByTestId('corp-worker-state')).toHaveText(/^(Loading|At sea)$/)
    await expect(after).toHaveAttribute('data-state', 'working')
    await page.screenshot({ path: `${OUT}/refusal-works-${size.width}.png` })
  })
