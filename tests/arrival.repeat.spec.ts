import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { corpWorld } from './corpWorld.fixture'
import { openGood } from './deskMap.fixture'
import { serveWorldImage } from './worldImage.fixture'
import { tripJob, tripJobParams } from '../src/live/tripJob'
import { fillsHold } from '../src/domain/route'
import type { LedgerEvent, SnapshotGood } from '../src/lib/rpc'
import { hiddenAtLaunch } from './launchList.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// REPEAT, ON THE ARRIVAL CARD (owner row 402, Leg 1; docs/design/gameplay-2026-12-07/systems-audit.md change 3). Two halves:
//   * FIXED FACTS, no browser: the job a trip is (`tripJob`): the good she bought there and sold here, the harbours, and both limits at
//     the middle of the trip's own two prices.
//   * THE DRIVE, at 390×844: with the standing jobs and their settings lit, a new company sails a profitable Buy & sell trip; the arrival
//     card offers Repeat; one press sets her fleet's fixed job with the trip's limits (the server's own row says so) and her first run
//     starts on the press (0544); the card says she goes on by herself and where Stop is; HQ's row is that job, and Stop takes it away.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const OUT = process.env.REPEAT_SHOTS ?? 'test-results/arrival-repeat'

const good = (code: string, name: string) => ({ code, name }) as SnapshotGood
const goods: SnapshotGood[] = [good('PEP', 'Pepper'), good('CRK', 'Cork'), good('TW1', 'Twin'), good('TW2', 'Twin')]
let seq = 0
const ev = (kind: string, at: string, payload: Record<string, unknown>): LedgerEvent => ({ id: `e${++seq}`, kind, payload, at, ducats_delta: null, balance_after: null })
const trip = { fleet: 'Gaivota', here: 'SET', there: 'LIS' }

test.describe('fixed facts', () => {
  test('tripJob: the good bought there and sold here, both limits at the middle of the two prices', () => {
    const events = [
      ev('BOUGHT', '2026-12-07T00:00:00Z', { fleet: 'Gaivota', port: 'LIS', good: 'Pepper', qty: 40, avg_price: 10, total: 400 }),
      ev('BOUGHT', '2026-12-06T00:00:00Z', { fleet: 'Gaivota', port: 'LIS', good: 'Pepper', qty: 40, avg_price: 2, total: 80 }), // an older trip's price
      ev('BOUGHT', '2026-12-07T00:00:00Z', { fleet: 'Other', port: 'LIS', good: 'Cork', qty: 9, avg_price: 1, total: 9 }),
      ev('SOLD', '2026-12-07T00:10:00Z', { fleet: 'Gaivota', port: 'SET', good: 'Pepper', qty: 40, avg_price: 15.5, total: 620 }),
      ev('SOLD', '2026-12-07T00:10:00Z', { fleet: 'Other', port: 'SET', good: 'Cork', qty: 9, avg_price: 5, total: 45 }),
    ]
    const job = tripJob(trip, events, goods)
    // 0601: the job carries the units THAT TRIP bought (its BOUGHT event: 40), so every run buys them and not all her hold takes
    expect(job).toEqual({ good: 'PEP', buy: 'LIS', sell: 'SET', paid: 10, got: 15.5, limit: 12.75, units: 40 })
    expect(tripJobParams(job!)).toEqual({ good: 'PEP', buy: 'LIS', sell: 'SET', under: 12.75, over: 12.75, units: 40 })
    // "all" is decided by the tray's own rule (domain/route `fillsHold`): a load that filled her hold names no units, so the job stays "all"
    expect(fillsHold(40, 40)).toBe(true)
    expect(fillsHold(40, 90)).toBe(false)
    expect(tripJobParams(job!, fillsHold(40, 40))).toEqual({ good: 'PEP', buy: 'LIS', sell: 'SET', under: 12.75, over: 12.75 })
    // a BOUGHT event that names no count: no units (all), never a guess
    const bare = tripJob(trip, [ev('BOUGHT', '2026-12-07T00:00:00Z', { fleet: 'Gaivota', port: 'LIS', good: 'Cork', avg_price: 4 }), ev('SOLD', '2026-12-07T00:10:00Z', { fleet: 'Gaivota', port: 'SET', good: 'Cork', qty: 9, avg_price: 6, total: 54 })], goods)
    expect(bare?.units).toBeNull()
    expect(tripJobParams(bare!)).not.toHaveProperty('units')
  })

  test('tripJob: of two goods carried, the one the sale paid most for', () => {
    const events = [
      ev('BOUGHT', '2026-12-07T00:00:00Z', { fleet: 'Gaivota', port: 'LIS', good: 'Pepper', qty: 2, avg_price: 10, total: 20 }),
      ev('BOUGHT', '2026-12-07T00:00:00Z', { fleet: 'Gaivota', port: 'LIS', good: 'Cork', qty: 100, avg_price: 4, total: 400 }),
      ev('SOLD', '2026-12-07T00:10:00Z', { fleet: 'Gaivota', port: 'SET', good: 'Pepper', qty: 2, avg_price: 20, total: 40 }),
      ev('SOLD', '2026-12-07T00:10:00Z', { fleet: 'Gaivota', port: 'SET', good: 'Cork', qty: 100, avg_price: 6, total: 600 }),
    ]
    expect(tripJob(trip, events, goods)).toMatchObject({ good: 'CRK', limit: 5 })
  })

  test('tripJob: no job from a sale at a loss, a cargo from elsewhere, a name two goods share, or one harbour', () => {
    const sold = (name: string, price: number) => ev('SOLD', '2026-12-07T00:10:00Z', { fleet: 'Gaivota', port: 'SET', good: name, qty: 5, avg_price: price, total: 5 * price })
    const bought = (name: string, port: string, price: number, at = '2026-12-07T00:00:00Z') => ev('BOUGHT', at, { fleet: 'Gaivota', port, good: name, qty: 5, avg_price: price, total: 5 * price })
    expect(tripJob(trip, [bought('Pepper', 'LIS', 10), sold('Pepper', 9)], goods), 'a loss').toBeNull()
    expect(tripJob(trip, [bought('Pepper', 'OPO', 1), sold('Pepper', 9)], goods), 'bought elsewhere').toBeNull()
    expect(tripJob(trip, [bought('Pepper', 'LIS', 1, '2026-12-07T01:00:00Z'), sold('Pepper', 9)], goods), 'bought after the sale').toBeNull()
    expect(tripJob(trip, [bought('Twin', 'LIS', 1), sold('Twin', 9)], goods), 'a shared name').toBeNull()
    expect(tripJob(trip, [bought('Pepper', 'LIS', 1), ev('SOLD', '2026-12-07T00:10:00Z', { fleet: 'Gaivota', port: 'SET', good: 'Pepper', qty: 5 })], goods), 'no price served').toBeNull()
    expect(tripJob({ fleet: 'Gaivota', here: 'LIS', there: 'LIS' }, [bought('Pepper', 'LIS', 1), sold('Pepper', 9)], goods), 'one harbour').toBeNull()
  })
})

test.describe('the drive', () => {
  test.use({ locale: 'en-US', viewport: { width: 390, height: 844 } })

  test('a profitable trip offers Repeat; one press sets her job with the trip limits and starts her first run; HQ stops it', async ({ page, request, baseURL }) => {
    hiddenAtLaunch('answers', 'jobs')  // the best-sale answer (UX plan s.6) and the arrival card's Repeat, a standing job's door (UX plan B4, s.3)
    test.setTimeout(LANDING_TEST_TIMEOUT_MS + 900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}: run a preview (or set PLAYWRIGHT_BASE_URL)`)
    await serveWorldImage(page, await corpWorld({ courses: true, settings: true, clear: true }))
    await page.goto('command')
    await ready(page)
    const face = page.getByTestId('desk-trade')

    // A PROFITABLE NEAR TRIP, from a good's own best sale: the quickest that pays (as tests/route.inReach.spec.ts sails it)
    const sale = face.locator('[data-testid="trade-good"][data-buy]:has([data-testid="trade-good-sale"] .text-success)')
    await expect(sale.first()).toBeVisible({ timeout: 180_000 })
    const secs = (t: string) => {
      const m = t.trim().match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/)
      return m && m[0] ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : NaN
    }
    const n = await sale.count()
    let pick = -1
    let best = Infinity
    for (let i = 0; i < n; i++) {
      const words = (await sale.nth(i).getByTestId('trade-good-sale').innerText()).replace(/\s+/g, ' ').trim()
      const s = secs(words.split('·').pop() ?? '')
      if (Number.isFinite(s) && s > 0 && s < best) {
        best = s
        pick = i
      }
    }
    expect(pick, 'no good serves a paying sale with a time').toBeGreaterThanOrEqual(0)
    const code = (await sale.nth(pick).getAttribute('data-good'))!
    await openGood(face, code, 'buy')
    const act = page.getByTestId('trade-act')
    await expect(act).toHaveAttribute('data-act', 'buy-sell', { timeout: 60_000 })
    const to = (await page.getByTestId('good-detail').getAttribute('data-sell-at'))!
    await expect(act).toBeEnabled({ timeout: 60_000 })
    await act.click()
    await expect(page.getByTestId('trade-toast')).toBeVisible({ timeout: 60_000 })
    console.log(`sailing ${code} to ${to} (${best} s quoted)`)

    // sit on Fleets while she sails
    await page.goto('fleets')
    await ready(page)
    const main = page.locator('main')
    const card = await arrivalCard(page, 'the arrival')
    const box = page.getByTestId('arrival-repeat')
    const repeat = page.getByTestId('arrival-repeat-press')
    await expect(repeat, `the card offers no Repeat: ${(await card.innerText()).replace(/\s+/g, ' ')}`).toBeVisible({ timeout: 60_000 })
    await expect(repeat).toHaveText('Repeat')
    await expect(box).toHaveAttribute('data-as', 'job')
    await expect(box).toHaveAttribute('data-good', code)
    await expect(box).toHaveAttribute('data-sell', to)
    const buy = (await box.getAttribute('data-buy'))!
    const limit = Number(await box.getAttribute('data-limit'))
    expect(limit, 'the trip gave no limit').toBeGreaterThan(0)
    // WHAT EVERY RUN WILL BUY (0601): the units this trip bought, or all her hold takes when that load filled it; the line says which
    const load = (await box.getAttribute('data-units'))!
    expect(load, 'the card does not say what a run buys').toMatch(/^(all|[1-9]\d*)$/)
    await expect(page.getByTestId('arrival-repeat-trip')).toHaveText(load === 'all' ? /^Full hold, .+ · .+ → .+$/ : new RegExp(`^${load} .+ · .+ → .+$`))
    console.log(`card ${JSON.stringify((await card.innerText()).replace(/\s+/g, ' '))}`)
    await page.screenshot({ path: `${OUT}/1-repeat.png` })

    // ONE PRESS: her job is set; the button stays where it was and the page under the card does not move
    const before = { main: await main.boundingBox(), button: await repeat.boundingBox() }
    await repeat.click()
    await expect(repeat).toHaveAttribute('data-started', 'true', { timeout: 120_000 })
    await expect(page.getByTestId('arrival-repeat-refusal')).toHaveCount(0)
    await expect(repeat).toHaveText('Repeating')
    expect(await repeat.boundingBox()).toEqual(before.button)
    expect(await main.boundingBox()).toEqual(before.main)
    // PLAIN WORDS: she goes on by herself, the limits THE SERVER kept (her job's row in world.away_report), and where Stop is
    const set = page.getByTestId('arrival-repeat-set')
    await expect(set).toContainText('repeats this trip a few times, then waits for you.')
    await expect(set).toContainText('To stop her: HQ, her row, Stop.')
    await expect(set, 'the served job does not carry the buy limit').toHaveAttribute('data-under', String(limit), { timeout: 60_000 })
    await expect(set, 'the served job does not carry the sell limit').toHaveAttribute('data-over', String(limit))
    await expect(set).toContainText(/Buys under [0-9,.]+, sells over [0-9,.]+\./)
    // the server kept her units (or none, for a full hold): the job's own row
    await expect(set).toHaveAttribute('data-units', load, { timeout: 60_000 })
    // the card waits for her: it does not close by itself over what she must read
    await page.waitForTimeout(8_000)
    await expect(card).toBeVisible()
    console.log(`set ${JSON.stringify((await set.innerText()).replace(/\s+/g, ' '))}`)
    await page.screenshot({ path: `${OUT}/2-repeating.png` })
    await page.getByTestId('arrival-close').click()

    // HER FIRST RUN STARTED ON THE PRESS (0544; a tab has no cron, so nothing else could have started it): she left for the buy harbour
    await page.goto('city')
    await ready(page)
    const hers = page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()
    await expect(hers).toBeVisible({ timeout: 300_000 })
    await expect(hers).toHaveAttribute('data-action', 'fixed', { timeout: 120_000 })
    await expect(hers, 'her first run did not start on the press').toHaveAttribute('data-state', 'working', { timeout: 60_000 })
    console.log(`HQ row ${JSON.stringify((await hers.innerText()).replace(/\s+/g, ' '))} (buys at ${buy})`)
    await page.screenshot({ path: `${OUT}/3-hq-row.png` })

    // AND STOP IS WHERE THE CARD SAID: her row, Stop
    await hers.click()
    const own = page.getByTestId('hq-sheet-worker')
    await expect(own).toBeVisible({ timeout: 60_000 })
    await page.screenshot({ path: `${OUT}/4-hq-sheet.png` })
    await own.getByTestId('corp-sheet-stop').click()
    await expect(own).toHaveCount(0, { timeout: 120_000 })
    await expect(hers).not.toHaveAttribute('data-action', 'fixed', { timeout: 120_000 })
  })
})
