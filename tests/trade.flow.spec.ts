import { test, expect, type Page } from '@playwright/test'
import { serveNoBoundary } from './noBoundary.fixture'
import { boundFor } from '../src/domain/order'
import { MINUS, formatTripTime, formatRealShort, moneyFigure, moneyWord, voyageDaysToRealMs } from '../src/lib/format'
import type { FleetView, QueuedOrder } from '../src/lib/rpc'
import { ready } from './appReady.fixture'
import { closeGood, openGood, toFace } from './deskMap.fixture'
import { awayPorts, closePrices, holdPrices, sailFromHold, serveSeenPrices } from './seenPrices.fixture'
// HOW LONG A NEAR TRIP MAY TAKE TO LAND: the fixture's voyage-day and a half (since 0602 a calm or a storm adds a quarter of the trip
// at most; before it, one or more voyage-days of 450 real seconds: CI met a delay on 2026-11-12, run 43137152187, a 300-second
// wait, and a 480-second wait ran out on 2026-11-15).
import { LANDING_TEST_TIMEOUT_MS, LANDS_WITHIN_MS } from './arrivalWait.fixture'
import { LOCALES } from './korean.paused'
import { hiddenAtLaunch } from './launchList.fixture'
import { answered, closeSend, sail, sailPress } from './sendTray.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// TRADE'S FLOW, FIVE LAWS (2026-11-11, the trade-flow slice; docs/dev-log/2026-11-11-trade-flow-1.md, SUCCESS_PLAN §A)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A played audit of the Trade home screen found five places where the screen was a dead end, said something false, or moved
// under the thumb. One law for each, measured on a phone (390×844) and a laptop (1,280×800), in English and Korean:
//
//   T1  YOUR CARGO IS NOT A DEAD END. A city row pressed on the Your cargo page closes the page and shows the tray it
//       opened (the tray is on the glass and its button can be pressed); the tray's Back opens the page again; the page's
//       Back returns to Trade. Before: the row lit up and the tray opened UNDER the full-screen page.
//   T2  "NO BUYER" IS SAID ONLY WHERE IT IS TRUE. A good the city bids for prints that bid with none aboard too (quiet, its
//       title "None on board", Sell dead). Before: every card of a fresh company said "No buyer".
//   T3  TRADE SAYS WHERE SHE IS. One line: in port, the port; under way, "to <destination> · arrives <clock>" and a bar (a
//       strip at the head of the wide desk's left pane; on a phone beside her name, in the fleet picker's own row). Under
//       way the board is her DESTINATION's, never a stop on the way: on a far trip the line names the destination and the
//       next stop, and the board, the line and the first chip are the same city.
//   T8  NO JUMPS. A city chip pressed moves no chip (the pressed one is marked) and nothing under the chips moves: the wide
//       line that says where she is keeps its box (whose goods the board shows is the lit chip's to say: "Not docked" went, UX plan
//       2026-12-15 slice B5). Landing does not sort the chips again.
//       NOT HERE: "on a phone the goods scroll with the page". The owner's one-page law (tests/onepage.spec.ts: the tab's own
//       sheet never scrolls) forbids it, so the goods keep their own pane (one whole row of cards) and this file holds the
//       one-page law on the Trade face instead: with this slice's line added, the phone's sheet still does not scroll.
//   T9  FIGURES HAVE THEIR UNITS. A trip's days carry the real time; Your cargo's averaged price says "avg"; a buy's money is
//       its "Cost", unsigned; every toast carries its amount with its word; the arrival card's figure has its word (Profit /
//       Loss) and is the served figure in the tray's own rounding.
//
// Nothing here compares a price with a number: only words, boxes, order, and one figure with itself.
//
// 2026-12-03 (THE PORT RENEWAL, the market is a place): the cargo is the hold's Sell row / crate (no page), a good opens its bill in the
// page (no tray), and the board's own head line left the desk. The laws stand on the new shape: T1 a place in her hold opens its sale's
// bill on the glass, and on a phone Back folds it and the tab stays; T3 the line that says where she is stands at the head of the desk's
// ship (TradeStatus) on the wide glass, and on a phone the top bar names the city in hand and the chips start at it (the phone has no
// line for the arrival clock: noted for the lead); T2 "No buyer" is said nowhere a bid is served, and a good with none aboard offers no
// Sell; T8 a chip pressed moves no chip, and neither the chips nor the goods' frame below them; T9 a trip's time on the bill is the real
// time.

// 2026-12-15 (UX plan, slice B5): a good opens its tray over the page (count, Prices); another city is reached by Sail here, the one Send.

// ── THE PURE LAWS (no browser) ─────────────────────────────────────────────────────────────────

const order = (verb: string, text: string, status: QueuedOrder['status']): QueuedOrder => ({
  id: text,
  seq: 0,
  text,
  verb,
  status,
  error_code: null,
  error_message: null,
  figures: null,
  result: null,
})
const fleetWith = (voyage: boolean, queue: QueuedOrder[]) =>
  ({ name: 'Gaivota', voyage: voyage ? { to: 'SAI' } : null, queue }) as unknown as FleetView
const isPort = (c: string) => ['SAI', 'CCO', 'MAT', 'LIS'].includes(c)

test('T3 (pure): she is bound for the last harbour of the SAILs that follow her leg, never a stop on the way', () => {
  // a far trip: on the leg to Saint-Louis, two more SAILs queued, then the sale
  const far = fleetWith(true, [order('SAIL', 'SAIL CCO', 'pending'), order('SAIL', 'SAIL MAT', 'pending'), order('SELL', 'SELL anise ALL', 'pending')])
  expect(boundFor(far, isPort)).toBe('MAT')
  // the SAIL under way still listed, and orders already done before it
  const listed = fleetWith(true, [order('BUY', 'BUY anise 10', 'done'), order('SAIL', 'SAIL SAI', 'active'), order('SAIL', 'SAIL MAT', 'pending'), order('SELL', 'SELL anise ALL', 'pending')])
  expect(boundFor(listed, isPort)).toBe('MAT')
  // the SAILs after her next trade are another trip: she is bound for where she next acts
  const two = fleetWith(true, [order('SAIL', 'SAIL CCO', 'pending'), order('BUY', 'BUY anise 10', 'pending'), order('SAIL', 'SAIL MAT', 'pending')])
  expect(boundFor(two, isPort)).toBe('CCO')
  // one leg: nothing follows it, the voyage's own end is the destination (the caller reads it)
  expect(boundFor(fleetWith(true, [order('SELL', 'SELL anise ALL', 'pending')]), isPort)).toBeNull()
  // in port she is bound nowhere
  expect(boundFor(fleetWith(false, [order('SAIL', 'SAIL MAT', 'pending')]), isPort)).toBeNull()
})

test('T9 (pure): a trip prints its real wait only, through the one rate (one clock, review 2026-12-06); a cost is unsigned; a profit has its word', () => {
  for (const d of [0.1, 0.7, 1, 40.8]) expect(formatTripTime(d)).toBe(formatRealShort(voyageDaysToRealMs(d)))
  expect(formatTripTime(Number.NaN)).toBe('—')
  for (const n of [856, -856]) {
    expect(moneyFigure('cost', n)).not.toContain(MINUS)
    expect(moneyFigure('cost', n)).not.toContain('+')
    expect(moneyFigure('cost', n)).toMatch(/^856/)
  }
  expect(moneyFigure('profit', -1183)).toContain(`${MINUS}1,183`)
  expect(moneyFigure('profit', 1183)).toContain('+1,183')
  expect(moneyWord('profit', -1), 'a loss and a profit are two words').not.toBe(moneyWord('profit', 1))
  expect(moneyWord('profit', 0)).toBe(moneyWord('profit', 1))
})

// ── THE PLAYED LAWS ────────────────────────────────────────────────────────────────────────────

const WORDS = {
  'en-US': {
    docked: 'Docked',
    noBuyer: 'No buyer',
    time: /^\d+(s|m|h|h \d+m|d|d \d+h)$/,
    noneAboard: 'None on board',
    cost: 'Cost',
    days: /^\d+(s|m|h|h \d+m|d|d \d+h)$/,
    bought: /^Bought \d[\d,]* .+ · Cost \d[\d,.]*/,
    sailed: /^Sailing to .+ · (Profit|Loss|Total|Cost) [+−]?\d[\d,.]*/,
    // the one fleet line (UX plan A2, tests/fleet.oneLine.spec.ts): where she is bound and the one time-to-arrive text
    arrives: /^to .+ · (\d+(s|m|h|h \d+m|d|d \d+h)|due)$/,
    // Trade's own cell beside it: the city her trip ends at, past the stop she is sailing to
    nextStop: /^to .+ · (\d+(s|m|h|h \d+m|d|d \d+h)|due) then .+$/,
    profit: 'Profit',
    loss: 'Loss',
  },
  'ko-KR': {
    docked: '정박 중',
    noBuyer: '안 삼',
    time: /^\d+\S*$/,
    noneAboard: '적재 없음',
    cost: '비용',
    days: /^\d[\d.,]*일 · \d+\S*$/,
    bought: /^.+ \d[\d,]*개 구매 · 비용 \d[\d,.]*/,
    sailed: /^.+(으)?로 출항 · (이익|손실|합계|비용) [+−]?\d[\d,.]*/,
    arrives: /^.+ · \d+\S*$/,
    nextStop: /^.+ · \d+\S* then .+$/,
    profit: '이익',
    loss: '손실',
  },
} as const

const GLASSES = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const

async function openTrade(page: Page) {
  test.setTimeout(LANDING_TEST_TIMEOUT_MS)
  await page.goto('command')
  await ready(page)
  await expect(page.getByTestId('trade-good').first()).toBeVisible({ timeout: 120_000 })
  await expect(page.getByTestId('city-chip').first()).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

/** The chips' cities in order, and which is marked. */
const chipsOf = (page: Page) =>
  page.getByTestId('city-chip').evaluateAll((es) => ({
    order: es.map((e) => e.getAttribute('data-port') ?? ''),
    on: es.filter((e) => e.getAttribute('aria-pressed') === 'true').map((e) => e.getAttribute('data-port') ?? ''),
  }))

/** A box on the page (not on the glass): its place does not depend on how far the page is scrolled. */
const boxOf = (page: Page, testid: string) =>
  page.getByTestId(testid).first().evaluate((e) => {
    let scrolled = 0
    for (let p = e.parentElement; p; p = p.parentElement) scrolled += p.scrollTop
    const r = e.getBoundingClientRect()
    return { top: Math.round(r.top + scrolled), left: Math.round(r.left), height: Math.round(r.height) }
  })

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Her hold: the Sell face (owner row 406, Leg 1); where each good sells elsewhere is its Prices table (Leg 3). */
async function openHold(page: Page) {
  // (where she lies the face is the hold's one bill; at another city, her hold's rows)
  await toFace(page.getByTestId('desk-trade'), 'sell')
}

for (const locale of LOCALES) {
  const W = WORDS[locale]
  for (const glass of GLASSES) {
    const phone = glass.width < 1024
    test.describe(`Trade's flow — ${locale} at ${glass.width}×${glass.height}`, () => {
      test.use({ locale, viewport: glass })

      test('in port: where she is, the honest sell word, no jumps, her hold and its sale both ways, the units; then a near trip and its arrival', async ({ page }) => {
        await serveSeenPrices(page)
        await openTrade(page)
        const where = `${locale} @${glass.width}`
        const face = page.getByTestId('desk-trade')
        const board = face.getByTestId('trade-board')
        const status = page.getByTestId('trade-status')
        const place = page.getByTestId('trade-place')
        const home = (await chipsOf(page)).order[0]

        await test.step('T3: in port, the desk names her port', async () => {
          const name = await face.locator(`[data-testid="city-chip"][data-port="${home}"]`).getByTestId('city-chip-name').innerText()
          await expect(place, `${where}: the top bar does not name the city in hand`).toHaveAttribute('data-port', home)
          await expect(place).toContainText(name)
          if (!phone) {
            await expect(status).toHaveAttribute('data-state', 'docked')
            // the one fleet line (UX plan A2): in port it is her city's name, as on every other screen
            await expect(status.getByTestId('fleet-line')).toHaveText(name)
            await expect(status.getByTestId('trade-status-place')).toContainText(name)
          }
        })

        await test.step('T2: "No buyer" is said nowhere a bid is served; a good with none aboard offers no Sell', async () => {
          const goods = await face.getByTestId('trade-good').evaluateAll((es) =>
            es.map((e) => ({ good: e.getAttribute('data-good') ?? '', buy: e.hasAttribute('data-buy'), sell: e.getAttribute('data-sell') === 'true', units: Number(e.getAttribute('data-units') ?? 0), text: e.textContent ?? '' })),
          )
          expect(goods.filter((g) => g.sell && g.units === 0).length, `${where}: no good shows a served bid with none aboard`).toBeGreaterThan(0)
          for (const g of goods) if (g.sell) expect(g.text, `${where}: ${g.good} says "${W.noBuyer}" beside a served bid`).not.toContain(W.noBuyer)
          const none = goods.find((g) => g.units === 0 && g.sell && g.buy)!
          // pressed on Buy, its tray is a purchase; with none aboard her hold has no line of it
          await openGood(face, none.good, 'buy')
          await closeGood(page)
          await toFace(face, 'sell')
          await expect(page.locator(`[data-testid="sell-line"][data-good="${none.good}"]`), `${where}: ${none.good} offers Sell with none aboard`).toHaveCount(0)
          await toFace(face, 'buy')
        })

        await test.step('T8: a chip pressed moves no chip, and neither the chips nor the goods below them', async () => {
          const before = await chipsOf(page)
          expect(before.on).toEqual([home])
          const under = async () => ({ chips: await boxOf(page, 'city-chips'), board: (await boxOf(page, 'trade-board')).top })
          const rest = await under()
          const strip0 = phone ? null : await boxOf(page, 'trade-status')
          for (const i of [2, before.order.length - 1, 1]) {
            const code = before.order[i]
            const chip = face.locator(`[data-testid="city-chip"][data-port="${code}"]`)
            await chip.click()
            await expect(board).toHaveAttribute('data-city', code)
            await expect(board).toHaveAttribute('data-docked', 'false')
            const now = await chipsOf(page)
            expect(now.order, `${where}: pressing ${code} moved the chips`).toEqual(before.order)
            expect(now.on, `${where}: ${code} is not the one marked`).toEqual([code])
            // the top bar names where she LIES, not the chip pressed (review 2026-12-06, phone #6)
            await expect(place).toHaveAttribute('data-port', home)
            if (!phone) {
              expect(await boxOf(page, 'trade-status'), `${where}: the line that says where she is changed its box when ${code} was pressed`).toEqual(strip0)
            }
            expect(await under(), `${where}: the chips or the goods' frame moved when ${code} was pressed`).toEqual(rest)
          }
          await face.locator(`[data-testid="city-chip"][data-port="${home}"]`).click()
          await expect(board).toHaveAttribute('data-city', home)
          await expect(board).toHaveAttribute('data-docked', 'true')
          expect((await chipsOf(page)).order).toEqual(before.order)
          expect(await under(), `${where}: the chips or the goods' frame moved back at her own city`).toEqual(rest)
          await expect(face.getByTestId('trade-good').first()).toBeVisible({ timeout: 60_000 })
        })

        let bought = ''
        await test.step('T9: a buy is a Cost, unsigned, on the basket and on its toast', async () => {
          bought = (await face.locator('[data-testid="trade-good"][data-buy]').first().getAttribute('data-good'))!
          // (2026-12-08, owner row 408: buying where she lies is the basket's) the good's Add press, the basket's Cost and its one press
          const add = face.locator(`[data-testid="basket-add"][data-good="${bought}"]`)
          await add.evaluate((e) => e.scrollIntoView({ block: 'center' }))
          await add.click()
          const total = page.getByTestId('basket-cost')
          await expect(total.locator('[data-figure]')).toHaveText(/\d/, { timeout: 60_000 })
          const words = oneLine(await total.innerText())
          expect(words, `${where}: a buy's money is not named a cost`).toContain(W.cost)
          expect(words, `${where}: a buy's money is drawn with a minus`).not.toMatch(/[−-]/)
          const here = page.getByTestId('basket-go')
          await expect(here).toBeEnabled({ timeout: 60_000 })
          await here.click()
          const toast = page.getByTestId('trade-toast')
          await expect(toast).toContainText(W.bought, { timeout: 60_000 })
          expect(await toast.innerText(), `${where}: the buy's toast is drawn with a minus`).not.toMatch(/[−-]/)
        })

        let to = ''
        // 2026-12-07 (owner row 406, Leg 3): her hold's places are the rows of the one Prices table (tests/seenPrices.fixture.ts). Its
        // prices are the listed ones, so the hold's "avg" word went with the hold's own list.
        await test.step('T9: the Prices table of a good in her hold prints the real wait only (one unit)', async () => {
          await openHold(page)
          const table = await holdPrices(page, bought)
          const rows = await table.getByTestId('price-row').evaluateAll((es) =>
            es.map((e) => ({
              port: e.getAttribute('data-port') ?? '',
              here: e.hasAttribute('data-here'),
              away: (e.querySelector('[data-testid="price-row-away"]')?.textContent ?? '').replace(' · ', '').trim(),
            })),
          )
          // a city no fleet of hers has a stored distance to names no time; every time named is the real wait, one unit
          for (const r of rows.filter((x) => !x.here && x.away !== '')) expect(r.away, `${where}: ${r.port}'s time is not the real wait`).toMatch(W.days)
          expect(rows.filter((x) => x.here).map((x) => x.port)).toEqual([home])
          to = (await awayPorts(table)).filter((p) => p !== home)[0]
          await closePrices(page)
          await closeGood(page)
        })

        await test.step('T1: a place in her hold opens the one Send for it, on the glass; Back closes it and sends nothing', async () => {
          await sailFromHold(page, bought, to)
          expect(await answered(page), `${where}: ${to} is refused`).toBe(true)
          await expect(sailPress(page)).toBeInViewport()
          await closeSend(page)
          await page.getByTestId('nav-cell-/command').click()
          await expect(board).toHaveAttribute('data-docked', 'true', { timeout: 60_000 })
        })

        let sailing: string[] = []
        await test.step('T3: a near trip — the desk says where and when, the board is her destination', async () => {
          await sailFromHold(page, bought, to)
          expect(await answered(page)).toBe(true)
          await sail(page)
          await page.getByTestId('nav-cell-/command').click()
          if (!phone) {
            await expect(status).toHaveAttribute('data-state', 'sailing', { timeout: 30_000 })
            await expect(status).toHaveAttribute('data-to', to)
            await expect(status.getByRole('meter')).toBeVisible()
            await expect(status).toHaveAttribute('data-next', '')
            expect(oneLine(await status.getByTestId('fleet-line').innerText()), `${where}: the line gives no arrival clock`).toMatch(W.arrives)
            expect((await boxOf(page, 'trade-status')).height, `${where}: the line under way is taller than its place`).toBeLessThanOrEqual(84)
          }
          if (phone) {
            // ON A PHONE the bar above says where ("to <city>") and the strip beside her name says when: the line's clock, in a box
            // of one height (40 px) whatever she is doing
            await expect(status).toHaveAttribute('data-state', 'sailing', { timeout: 30_000 })
            expect(oneLine(await status.getByTestId('fleet-clock').innerText()), `${where}: the strip gives no arrival clock`).toMatch(/^(\d+(s|m|h|h \d+m|d|d \d+h)|due)$/)
            await expect(status.getByTestId('fleet-line'), `${where}: the strip says where a second time`).toHaveCount(0)
            expect((await boxOf(page, 'trade-status')).height, `${where}: the strip is not its one height`).toBe(40)
          }
          await expect(board).toHaveAttribute('data-city', to, { timeout: 30_000 })
          await expect(place).toHaveAttribute('data-port', to)
          const chips = await chipsOf(page)
          expect(chips.order[0], `${where}: under way the chips do not start at her destination`).toBe(to)
          expect(chips.on).toEqual([to])
          sailing = chips.order
        })

        await test.step('T9 + T8: the arrival card names its figure; landing does not sort the chips again', async () => {
          const card = page.getByTestId('arrival-card')
          await expect(card, `${where}: no arrival card ${LANDS_WITHIN_MS / 1000} s after she sailed`).toBeVisible({ timeout: LANDS_WITHIN_MS })
          const figure = card.getByTestId('arrival-figure').first()
          await expect(figure).toHaveAttribute('data-kind', 'profit')
          const word = (await figure.getByTestId('arrival-figure-word').innerText()).trim()
          const text = oneLine(await figure.innerText())
          expect([W.profit, W.loss], `${where}: the arrival figure has no word`).toContain(word)
          expect(word === W.loss, `${where}: "${text}" — the word and the sign disagree`).toBe(text.includes(MINUS))
          const net = Number(await card.getAttribute('data-net'))
          expect(text, `${where}: the card does not print the served figure`).toContain(moneyFigure('profit', net).replace(/\s.*$/, ''))
          await page.getByTestId('arrival-close').click()
          if (!phone) await expect(status).toHaveAttribute('data-state', 'docked', { timeout: 60_000 })
          await expect(board).toHaveAttribute('data-docked', 'true', { timeout: 60_000 })
          expect((await chipsOf(page)).order, `${where}: landing sorted the chips again`).toEqual(sailing)
        })
      })

      test('T3: on a far trip the board, the line and the first chip are her destination, and the line names the next stop', async ({ page }) => {
        hiddenAtLaunch('answers')  // the best-sale answer (Best tag, Profit column, Best run) is hidden at launch (UX plan s.6)
        await serveNoBoundary(page)
        await openTrade(page)
        const where = `${locale} @${glass.width}`
        const face = page.getByTestId('desk-trade')
        const status = page.getByTestId('trade-status')
        const act = page.getByTestId('trade-act')
        const panel = page.getByTestId('good-detail')
        // a far sale: a good's trip, sold at the slowest of its places that can be sailed
        const paying = face.locator('[data-testid="trade-good"][data-buy]:has([data-testid="trade-good-sale"] .text-success)')
        await expect(paying.first(), `${where}: no good serves a sale that pays`).toBeVisible({ timeout: 180_000 })
        const secs = (t: string) => {
          const m = t.trim().match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/)
          return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0
        }
        let to = ''
        for (let i = 0; i < Math.min(4, await paying.count()) && !to; i++) {
          await openGood(face, (await paying.nth(i).getAttribute('data-good'))!, 'buy')
          await expect(act).toHaveAttribute('data-act', 'buy-sell')
          const choices = panel.locator('[data-testid="trade-sale-choices"] [data-choice]')
          if (!(await choices.first().waitFor({ timeout: 15_000 }).then(() => true, () => false))) continue
          const list = await choices.evaluateAll((es) =>
            es.map((e) => ({ port: e.getAttribute('data-choice') ?? '', time: e.querySelector('[data-testid="trade-sale-choice-time"]')?.textContent ?? '' })),
          )
          const slow = [...list].sort((a, b) => secs(b.time) - secs(a.time))
          for (const c of slow) {
            await panel.locator(`[data-testid="trade-sale-choices"] [data-choice="${c.port}"]`).click()
            await expect(page.getByTestId('good-detail')).toHaveAttribute('data-sell-at', c.port)
            if (await expect(act).toBeEnabled({ timeout: 20_000 }).then(() => true, () => false)) {
              to = c.port
              break
            }
          }
        }
        expect(to, `${where}: no far sale made a trip she can sail`).not.toBe('')
        await act.click()
        await expect(page.getByTestId('trade-toast')).toContainText(W.sailed, { timeout: 60_000 })
        await expect(face.getByTestId('trade-board')).toHaveAttribute('data-city', to, { timeout: 60_000 })
        // the top bar names where she is (review 2026-12-06, phone #6), never the city in hand alone
        await expect(page.getByTestId('trade-place')).toHaveAttribute('data-state', 'sailing', { timeout: 60_000 })
        await expect(page.getByTestId('trade-place')).toHaveAttribute('data-port', to)
        if (locale === 'en-US')
          // THE TOP BAR SAYS WHERE SHE IS IN THE ONE FLEET LINE'S WORDS (UX plan A2), without a clock: "to <the harbour her leg ends at>". The
          // board shows the city her trip ends at (`data-port`): when that is past a stop on the way, the bar adds "then <that city>".
          {
            const bar = page.getByTestId('trade-place')
            const city = oneLine(await page.locator(`[data-testid="city-chip"][data-port="${to}"]`).first().getByTestId('city-chip-name').innerText())
            const next = (await bar.getAttribute('data-next')) ?? ''
            const said = oneLine(await bar.getByTestId('trade-place-line').innerText())
            if (next === '') {
              expect(said, 'the bar does not say where she is bound').toBe(`to ${city}`)
              await expect(bar.getByTestId('trade-place-then')).toHaveCount(0)
            } else {
              expect(next, 'the stop on the way is the city the board shows').not.toBe(to)
              expect(said, 'the bar does not name the stop she is sailing to').toMatch(/^to \S/)
              expect(said, 'the bar names the last city as where she is bound now').not.toBe(`to ${city}`)
              expect(oneLine(await bar.getByTestId('trade-place-then').innerText()), 'the bar does not name the city the board shows').toBe(`then ${city}`)
            }
            expect(oneLine(await bar.innerText()), 'a countdown stands in the top bar').not.toMatch(/\d+(s|m|h|d)\b/)
          }
        const chips = await chipsOf(page)
        expect(chips.order[0], `${where}: the chips do not start at her destination`).toBe(to)
        const orders = Number((await face.getByTestId('command-queue').innerText()).replace(/\D+/g, ' ').trim().split(' ')[0])
        if (!phone) {
          await expect(status).toHaveAttribute('data-state', 'sailing', { timeout: 60_000 })
          await expect(status).toHaveAttribute('data-to', to)
          const next = (await status.getAttribute('data-next')) ?? ''
          console.log(`far trip ${where}: to ${to}, next stop "${next}", ${orders} orders, line ${JSON.stringify(oneLine(await status.innerText()))}`)
          if (orders > 1) {
            expect(next, `${where}: a trip of ${orders} orders has no next stop on the line`).not.toBe('')
            expect(next, `${where}: the next stop is the destination`).not.toBe(to)
            // THE NEXT STOP AND ITS CLOCK, then the city her trip ends at: "to <stop> · 4m" "then <last city>". The clock stands beside the
            // stop it belongs to (the one fleet line), and the two cells are read as the one sentence they make.
            const toStop = oneLine(await status.getByTestId('fleet-line').innerText())
            const thenCity = oneLine(await status.getByTestId('trade-status-next').innerText())
            expect(toStop, `${where}: the line gives no clock to the stop she is sailing to`).toMatch(W.arrives)
            expect(`${toStop} ${thenCity}`, `${where}: the line does not name the next stop with its clock, then the city her trip ends at`).toMatch(W.nextStop)
            expect(chips.order, `${where}: the stop on the way has taken the board's chips`).not.toContain(next)
          }
        }
      })
    })
  }
}
