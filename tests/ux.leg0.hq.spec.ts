import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { SECOND_FLEET_SQL } from './twoFleets.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// OWNER ROW 406, LEG 0 "REPAIR THE LOOP": HQ, FLEETS AND THE SHELL (docs/design/ux-convenience-2026-12-07/PLAN.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// The faults seen in the running game, held on the world they were seen on (the lit HQ world with a second fleet), on a phone
// (390×844) and a desk (1440×900):
//   H1  ASSIGN'S FOOT COVERS NOTHING: it stands at the sheet's end; Repeat / Once / Runs take a press.
//   H2  ASSIGN IS SAID, AND THE VIEW IS HER ROW: one line (Leg 5's, from the job's door: "Gaivota: job started · ..."), and her row
//       is on the glass.
//   H3  HER SHEET'S BILL DRAWS NO EMPTY TABLE: "Each / Total" stand only over a figure.
//   H4  CHANGE OPENS ASSIGN AT ITS HEAD, under her own row.
//   F1  (phone) A FLEET PRESSED SHOWS IT WHERE SHE PRESSED: her picture's mark turns and her first ships stand right under it, in her
//       card (owner row 408); the page is not moved (fleets.design law h).
//   S1  A TAB KEEPS ITS PLACE: HQ scrolled, another tab, back: where she was.
//   S2  HISTORY IS DATED BY THE GAME'S CLOCK, as the top bar is.
//   N1  THE FLEET IS NAMED on the Inn's crew fold.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

/** The glass a page is read on: under the top bar, over the phone's tab bar. */
async function glassOf(page: Page): Promise<{ top: number; bottom: number }> {
  return page.evaluate(() => {
    const head = document.querySelector('[data-testid="top-bar"]')?.getBoundingClientRect().bottom ?? 0
    const bar = document.querySelector('[data-testid="nav-bar"]')?.getBoundingClientRect()
    return { top: head, bottom: bar && bar.top > innerHeight / 2 ? bar.top : innerHeight }
  })
}
const boxOf = async (l: Locator) => (await l.boundingBox())!
/** The element under `l`'s middle is `l` itself (nothing stands over it). */
const takesPress = (l: Locator) =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect()
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return hit !== null && (hit === e || e.contains(hit) || hit.contains(e))
  })

for (const size of SIZES) {
  const phone = size.width < 1024
  test.describe(`Leg 0, HQ and the shell at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('Assign: its foot covers nothing, the job is said, her row is the view; her sheet and Change', async ({ page, request, baseURL }) => {
      test.setTimeout(900_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveHqLit(page, { jobs: true, also: { name: 'two-fleets', sql: SECOND_FLEET_SQL } })
      await page.goto('city')
      await ready(page)
      const hers = page.locator('[data-testid="corp-worker"]').filter({ hasText: 'Gaivota' })
      await expect(hers).toBeVisible({ timeout: 120_000 })
      const sheet = page.getByTestId('corp-assign-sea')
      const repeat = sheet.getByText('Repeat', { exact: true }).first()
      const run = page.getByTestId('corp-assign-run').first()
      const losses = page.getByTestId('corp-assign-losses')
      const noRun = page.getByTestId('corp-assign-norun')
      // ON SOME MARKET DAYS NOTHING PAYS: the sheet says "No run" and never asks again by itself (tests/passive.settings.drive.spec.ts keeps
      // the same rule). The Best run stood in for it until the launch list hid it (`answers`): the sheet is closed and opened again until
      // a run is served, one that pays or one that does not (shown on its own press).
      const until = Date.now() + 480_000
      for (;;) {
        await hers.evaluate((e) => e.scrollIntoView({ block: 'center' }))
        await hers.getByTestId('corp-worker-assign').click()
        await expect(sheet).toBeVisible({ timeout: 120_000 })
        // the sheet's read may land once more and draw it anew: Sea trade is pressed until its run count stands
        await expect(async () => {
          await sheet.getByText('Sea trade', { exact: true }).first().click()
          await expect(repeat).toBeVisible({ timeout: 5_000 })
        }).toPass({ timeout: 90_000 })
        await expect(run.or(losses).or(noRun).first()).toBeVisible({ timeout: 120_000 })
        if ((await run.count()) > 0 || (await losses.count()) > 0) break
        if (Date.now() > until) throw new Error('Assign: "No run" on every ask for 8 minutes')
        await page.goBack()
        await expect(sheet).toHaveCount(0, { timeout: 30_000 })
        await page.waitForTimeout(15_000)
      }
      if ((await run.count()) === 0) await losses.click()
      await run.click()
      await expect(run).toHaveAttribute('aria-pressed', 'true')

      // H1: the foot is the sheet's end, and the run count takes a press wherever it stands on the glass
      const foot = page.getByTestId('corp-assign-foot')
      expect(await foot.evaluate((e) => getComputedStyle(e).position), 'the foot is pinned').not.toBe('sticky')
      await repeat.evaluate((e) => e.scrollIntoView({ block: 'end' }))
      expect(await takesPress(repeat), 'something stands over Repeat').toBe(true)
      expect((await boxOf(foot)).y, 'the foot is not under the choices').toBeGreaterThanOrEqual((await boxOf(repeat)).y + (await boxOf(repeat)).height)

      // H2: the press is said, and her row is on the glass
      const go = page.getByTestId('corp-assign-go')
      await go.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await expect(go).toBeEnabled()
      await go.click()
      await expect(page.getByTestId('job-line'), 'the job set was not said').toHaveText(/^Gaivota: job (started|changed)( · .+)?$/, { timeout: 60_000 })
      await expect(page.getByTestId('hq-sheet-assign')).toHaveCount(0)
      const glass = await glassOf(page)
      await expect.poll(async () => { const b = await hers.boundingBox(); return b !== null && b.y >= glass.top && b.y + b.height <= glass.bottom }, { message: 'her row is not on the glass after Assign' }).toBe(true)

      // H3: her sheet's bill: the column words stand only over figures
      await expect(hers).not.toHaveAttribute('data-action', 'none', { timeout: 120_000 })
      await hers.click()
      await expect(page.getByTestId('hq-sheet-worker')).toBeVisible({ timeout: 60_000 })
      const bill = page.getByTestId('corp-sheet-bill')
      if (await bill.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false)) {
        const figures = (await bill.locator('[data-testid="run-bill-buy-each"], [data-testid="run-bill-buy"], [data-testid="run-bill-sell-each"], [data-testid="run-bill-sale"]').allInnerTexts()).filter((s) => s.trim() !== '')
        const words = await bill.innerText()
        if (figures.length === 0) expect(words, '"Each / Total" stand over an empty table').not.toMatch(/Each|Total/)
        else expect(words).toMatch(/Each/)
      }

      // H4: Change opens Assign at its head, in her own row's place
      const change = page.getByTestId('corp-sheet-change')
      await change.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await change.click()
      const assign = page.getByTestId('hq-sheet-assign')
      await expect(assign).toBeVisible({ timeout: 60_000 })
      await expect.poll(async () => { const b = await assign.boundingBox(); return b !== null && b.y >= glass.top - 1 && b.y + 120 <= glass.bottom }, { message: 'Assign did not open at its head' }).toBe(true)
      expect(await assign.evaluate((e) => e.closest('[data-fold-area]')?.closest('li') !== null && e.closest('[data-testid="corp-worker-list"]') !== null), 'Assign did not open under her row').toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the page scrolls sideways').toBe(true)
    })

    test('a tab keeps its place; History is dated by the game clock; the Inn names the fleet', async ({ page, request, baseURL }) => {
      test.setTimeout(300_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveHqLit(page, { jobs: true, also: { name: 'two-fleets', sql: SECOND_FLEET_SQL } })
      await page.goto('city')
      await ready(page)
      await expect(page.getByTestId('corp-worker').first()).toBeVisible({ timeout: 120_000 })

      // S1: HQ scrolled, Fleets, back
      const hq = page.getByTestId('city-page')
      const at = await hq.evaluate((e) => Math.min(300, e.scrollHeight - e.clientHeight))
      expect(at, 'HQ has nothing to scroll').toBeGreaterThan(100)
      await hq.evaluate((e, top) => e.scrollTo({ top }), at)
      await expect.poll(() => hq.evaluate((e) => e.scrollTop)).toBe(at)
      await page.getByTestId('nav-cell-/fleets').click()
      await expect(page.getByTestId('fleet-card').first()).toBeVisible({ timeout: 60_000 })
      await page.getByTestId('nav-cell-/city').click()
      await expect(page.getByTestId('corp-worker').first()).toBeVisible({ timeout: 60_000 })
      await expect.poll(() => page.getByTestId('city-page').evaluate((e) => e.scrollTop), { message: 'HQ came back at its head', timeout: 15_000 }).toBe(at)

      // N1: the Inn's crew fold names the fleet
      await page.getByTestId('city-page').evaluate((e) => e.scrollTo({ top: 0 }))
      await page.getByTestId('city-building-inn').click()
      await page.getByRole('button', { name: /^Crew/ }).first().click()
      await expect(page.getByTestId('inn-crew-fleet')).toHaveText(/Gaivota|Segunda/, { timeout: 60_000 })

      // S2: History's days are the game's (the bar's own form: "19 Nov 1508"), its hours the game clock's
      await page.goto('ledger')
      await ready(page)
      const bar = (await page.getByTestId('game-date').innerText()).trim()
      expect(bar).toMatch(/^\d{1,2} \w{3} \d{4}$/)
      const days = page.getByTestId('ledger-day')
      if ((await days.count()) > 0) {
        for (const d of await days.allInnerTexts()) expect(d.trim(), 'a day of History is not a game date').toMatch(/^\d{1,2} \w{3} \d{4}$/)
        expect((await days.first().innerText()).trim().slice(-4), 'History and the bar are in different years').toBe(bar.slice(-4))
      }
    })

    if (phone) {
      test('phone: a fleet pressed: her picture stands still, its mark turns, her fold opens under her card', async ({ page, request, baseURL }) => {
        test.setTimeout(300_000)
        test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
        await serveHqLit(page, { jobs: true, also: { name: 'two-fleets', sql: SECOND_FLEET_SQL } })
        await page.goto('fleets')
        await ready(page)
        const card = page.getByTestId('fleet-card').nth(1)
        const row = card.getByTestId('fleet-row')
        await expect(row).toBeVisible({ timeout: 120_000 })
        const at = await boxOf(row)
        const mark = row.getByTestId('fleet-row-mark')
        await expect(mark, 'her picture wears no fold mark').toBeVisible()
        await row.click({ position: { x: at.width / 2, y: 10 } })
        const fold = page.getByTestId('fleet-page')
        await expect(fold).toBeVisible({ timeout: 30_000 })
        await expect(row, 'the press is not shown on her picture').toHaveAttribute('aria-expanded', 'true')
        // the page is not moved for her fold (tests/fleets.design.spec.ts law h), now or a moment later
        await page.waitForTimeout(800)
        expect(await boxOf(row), 'the pressed picture moved').toEqual(at)
        expect((await boxOf(fold)).y, 'her fold is not under her card').toBeGreaterThanOrEqual((await boxOf(card)).y + (await boxOf(card)).height - 1)
        const glass = await glassOf(page)
        const m = await boxOf(mark)
        expect(m.y >= glass.top && m.y + m.height <= glass.bottom, 'the turned mark is not on the glass').toBe(true)
        // HER SHIPS' SHORT HEAD (owner row 408): her first ship stands right under her picture, inside her card, on the glass; it is the
        // first of her list under the card, and a press on it opens her page
        const head = card.getByTestId('fleet-head-ships')
        await expect(head).toBeVisible()
        const h = await boxOf(head)
        expect(Math.abs(h.y - (at.y + at.height)), 'the short head is not right under her picture').toBeLessThanOrEqual(1)
        const first = head.getByTestId('fleet-head-ship').first()
        const f = await boxOf(first)
        expect(f.y >= glass.top && f.y + f.height <= glass.bottom, 'her first ship is not on the glass').toBe(true)
        expect(await head.getByTestId('fleet-head-ship').count()).toBeLessThanOrEqual(3)
        await expect(first.getByTestId('fleet-ship-name')).toHaveText((await fold.getByTestId('fleet-ship-name').first().innerText()).trim())
        await first.click()
        await expect(page.getByTestId('fleet-ship-page')).toBeVisible({ timeout: 30_000 })
      })
    }
  })
}
