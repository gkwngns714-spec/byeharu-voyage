import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { openGood, toFace } from './deskMap.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// FRIENDLIER PLAY, SLICE 2 (the owner, 2026-12-06, row 395: "the playful experience is somewhat unfriendly"; the two play reviews in
// docs/design/review-2026-12-06/). Driven on the served build, at the desk's narrowest glass (1280) and on a phone:
//   * ONE CLOCK: Trade's line says "to Porto · 4m", never a wall-clock instant beside the game's clock (desktop #4, phone #7);
//   * THE HOLD NAMES ITS MEASURE: the amount in units, the hold "168 of 180 tons", and never past her hull while the order is sent
//     (desktop #5: "336 / 180" for 400 ms);
//   * THE AMOUNT FITS: a three-digit figure is not cut at 1280 (desktop #19);
//   * WHOLE DUCATS PRINT WHOLE: no "+58.0", "+3.00" on the bill (desktop #21);
//   * THE TOP BAR NAMES WHERE SHE IS: "to Porto" under way, the one fleet line's words (and "then <city>" when the board's city is past a stop), and a price chip pressed does not move it (phone #6);
//   * A CARRIED GOOD'S CRATE PRINTS THE BID THE BILL USES at the city she sails to, never "Sell —" (desktop #8, phone #18).

test.use({ locale: 'en-US' })

const oneLineOf = (s: string) => s.replace(/\s+/g, ' ').trim()

const GLASSES = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
] as const

/** Every few frames, the hold figure's after and total: the worst overshoot seen since `arm`. */
async function armHoldWatch(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __over: number; __watch: boolean }
    w.__over = 0
    w.__watch = true
    const tick = () => {
      for (const e of document.querySelectorAll('[data-testid="bill-hold-figure"]')) {
        const over = Number(e.getAttribute('data-after')) - Number(e.getAttribute('data-total'))
        if (over > w.__over) w.__over = over
      }
      if (w.__watch) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}

for (const glass of GLASSES) {
  test.describe(`friendlier Trade at ${glass.width}`, () => {
    test.use({ viewport: glass })

    test('one clock, the hold in tons, the amount whole, the bar names where she is, the carried crate priced', async ({ page, request, baseURL }) => {
      hiddenAtLaunch('answers')  // the best-sale answer (Best tag, Profit column, Best run) is hidden at launch (UX plan s.6)
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      const phone = glass.width < 600
      await page.goto('command')
      await ready(page)
      const face = page.getByTestId('desk-trade')
      const place = page.getByTestId('trade-place')
      await expect(face.getByTestId('trade-good').first()).toBeVisible({ timeout: 120_000 })
      const home = (await face.getByTestId('trade-board').getAttribute('data-city'))!
      await expect(place).toHaveAttribute('data-port', home)
      await expect(place).toHaveAttribute('data-state', 'docked')

      // a good whose best sale pays: its bill is the trip, Buy & sell
      const paying = face.locator('[data-testid="trade-good"][data-buy]:has([data-testid="trade-good-sale"] .text-success)')
      await expect(paying.first(), 'no good serves a sale that pays').toBeVisible({ timeout: 180_000 })
      const code = (await paying.first().getAttribute('data-good'))!
      await openGood(face, code, 'buy')
      const bill = page.getByTestId('good-detail')
      const act = page.getByTestId('trade-act')
      await expect(act).toHaveAttribute('data-act', 'buy-sell')
      await expect(act).toBeEnabled({ timeout: 60_000 })

      // THE AMOUNT: in units, and a figure of three digits stands whole in its cell
      const qty = bill.getByTestId('trade-tray-qty')
      await expect(qty).toContainText(/units?/)
      const figure = qty.getByTestId('stepper-figure')
      // typed: the cell sizes itself to the draft as a player types it (Enter commits it, clamped to what she may take)
      await figure.fill('225')
      const cut = await figure.evaluate((e: HTMLInputElement) => ({ scroll: e.scrollWidth, client: e.clientWidth }))
      await figure.press('Enter')
      expect(cut.scroll, `a three-digit amount is cut in its cell (${cut.scroll} > ${cut.client})`).toBeLessThanOrEqual(cut.client + 1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'the page scrolls sideways').toBe(true)

      // THE HOLD: "<n> of <total> tons", never past her hull
      const hold = bill.getByTestId('bill-hold-figure')
      await expect(hold).toHaveText(/^\d[\d,]* of \d[\d,]* tons?$/)
      expect(Number(await hold.getAttribute('data-after'))).toBeLessThanOrEqual(Number(await hold.getAttribute('data-total')))

      // WHOLE DUCATS: no figure on the bill ends in ".0" / ".00"
      await expect(bill.getByTestId('trade-profit')).toContainText(/\d/, { timeout: 60_000 })
      const figures = await bill.getByTestId('bill-figures').innerText()
      expect(figures, `the bill prints a whole figure with decimals: ${figures}`).not.toMatch(/\d\.0+(?!\d)/)

      // SEND: the hold figure never reads past her hull while the order goes out and the bill moves on
      await armHoldWatch(page)
      await act.click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Sailing to /, { timeout: 60_000 })
      await expect(place).toHaveAttribute('data-state', 'sailing', { timeout: 60_000 })
      await page.waitForTimeout(1500)
      const over = await page.evaluate(() => {
        const w = window as unknown as { __over: number; __watch: boolean }
        w.__watch = false
        return w.__over
      })
      expect(over, 'the hold read past her hull while sending').toBe(0)

      // THE TOP BAR: where she is
      const to = (await place.getAttribute('data-port'))!
      expect(to).not.toBe(home)
      // THE TOP BAR SAYS WHERE SHE IS IN THE ONE FLEET LINE'S WORDS (UX plan A2), without a clock: "to <the harbour her leg ends at>". The
      // board shows the city her trip ends at (`data-port`): when that is past a stop on the way, the bar adds "then <that city>".
      {
        const bar = page.getByTestId('trade-place')
        const city = oneLineOf(await page.locator(`[data-testid="city-chip"][data-port="${to}"]`).first().getByTestId('city-chip-name').innerText())
        const next = (await bar.getAttribute('data-next')) ?? ''
        const said = oneLineOf(await bar.getByTestId('trade-place-line').innerText())
        if (next === '') {
          expect(said, 'the bar does not say where she is bound').toBe(`to ${city}`)
          await expect(bar.getByTestId('trade-place-then')).toHaveCount(0)
        } else {
          expect(next, 'the stop on the way is the city the board shows').not.toBe(to)
          expect(said, 'the bar does not name the stop she is sailing to').toMatch(/^to \S/)
          expect(said, 'the bar names the last city as where she is bound now').not.toBe(`to ${city}`)
          expect(oneLineOf(await bar.getByTestId('trade-place-then').innerText()), 'the bar does not name the city the board shows').toBe(`then ${city}`)
        }
        expect(oneLineOf(await bar.innerText()), 'a countdown stands in the top bar').not.toMatch(/\d+(s|m|h|d)\b/)
      }

      // ONE CLOCK: the countdown only
      const status = page.getByTestId('trade-status')
      await expect(status).toHaveAttribute('data-state', 'sailing')
      if (!phone) {
        // the one fleet line (UX plan A2): "to <city> · 4m"
        const line = status.getByTestId('fleet-line')
        await expect(line).toHaveText(/^to .+ · (\d+(s|m|h|h \d+m|d|d \d+h)|due)$/)
        expect(await line.innerText(), 'the line prints a wall-clock time').not.toMatch(/\d\d:\d\d/)
      }
      if (phone) {
        // on a phone the bar above says where and the strip says when: the line's clock alone
        await expect(status.getByTestId('fleet-clock')).toHaveText(/^(\d+(s|m|h|h \d+m|d|d \d+h)|due)$/)
        await expect(status.getByTestId('fleet-line')).toHaveCount(0)
      }

      // HER CARGO'S CRATE at the city she sails to (her hold, on the Sell face): the bid the bill uses, never "Sell —"
      const board = face.getByTestId('trade-board')
      await expect(board).toHaveAttribute('data-city', to, { timeout: 60_000 })
      await toFace(face, 'sell')
      const carried = board.locator(`[data-testid="trade-good"][data-good="${code}"]`)
      await expect(carried).toHaveAttribute('data-units', /^[1-9]/, { timeout: 60_000 })
      if ((await carried.getAttribute('data-buy')) === null) {
        await expect(carried.getByTestId('trade-good-sell')).not.toHaveText('—', { timeout: 60_000 })
        await expect(carried.getByTestId('trade-good-sell')).toHaveText(/^\d/)
      }
      await page.screenshot({ path: `test-results/friendly-2/${glass.width}-sailing.png` })
      await toFace(face, 'buy')

      // A PRICE CHIP PRESSED: its prices on the board; the top bar still names where she is
      const other = await page.getByTestId('city-chip').evaluateAll((es, t) => es.map((e) => e.getAttribute('data-port') ?? '').find((p) => p !== t) ?? null, to)
      if (other) {
        await page.locator(`[data-testid="city-chip"][data-port="${other}"]`).click()
        await expect(board).toHaveAttribute('data-city', other)
        await expect(place).toHaveAttribute('data-port', to)
        await expect(place).toHaveAttribute('data-state', 'sailing')
      }
    })
  })
}
