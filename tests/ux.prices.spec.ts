import { test, expect, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { ready, reachable } from './appReady.fixture'
import { buyHere, closeGood, openGood, toFace } from './deskMap.fixture'
import { holdGood } from './seenPrices.fixture'
import { serveHqLit } from './hqLit.fixture'
import { firstSort, isBest, priceTiers, sortPriceRows } from '../src/live/prices/priceRows'
import type { GoodPriceRow } from '../src/lib/rpc'
import { shown } from '../src/app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// OWNER ROW 406, LEG 3 "PRICES" (docs/design/ux-convenience-2026-12-07/PLAN.md; the server is 0563, tests/rpc.goodPrices.spec.ts)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// On the lit HQ world with `seen_prices_enabled` and the fog lit (as production runs), a phone (390×844) and a desk (1440×900):
//   R0  (pure) the table's order: Profit, Near, Price; the best row; the Map's thirds.
//   T1  "PRICES" ON A GOOD OPENS ONE TABLE, in from the right, between the top bar and the tab bar: every known city with its whole
//       name, a price, how far ("Here" where she lies) and the price's age ("live" or "seen ..."); one row marked Best.
//   T2  THE SORT CHIPS wrap, order the rows, and move nothing else; a row pressed only selects (no row moves) and names the city
//       under the table with its presses: Send opens the route sheet for that city.
//   T3  THE LAWS: no text under 13 px, no "—", nothing scrolls sideways.
//   P1  A PIN: the good stands first on Trade, marked; the Map's Prices layer is on for it and rings the known cities; its key names
//       the good. Unpinned, the mark is gone.
//   H1  HER HOLD OPENS THE SAME TABLE: a good's row has Sell and Prices; the table's Sell at the city she lies in opens that sale.
// Nothing here compares a price with a number: only words, boxes, order, and a figure with itself.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

const LIT = { name: 'seen-prices', sql: `update public.world_config set value = 'true'::jsonb where key in ('seen_prices_enabled', 'chart_fog_enabled')` }
const SHOTS = process.env.BV_SHOTS ?? null
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}
const num = (s: string) => Number(s.replace('−', '-').replace(/[^\d.-]/g, ''))

const row = (p: Partial<GoodPriceRow> & { port: string }): GoodPriceRow => ({
  port_id: p.port, name: p.port, buy: null, sell: null, live: true, seen_at: null, age_s: 0, fleet: 'f', nm: null, seconds: null, units: 0, paid: null,
  profit: null, best_buy: false, best_sell: false, ...p,
})

test('R0 (pure): the order, the best row, the thirds', () => {
  const rows = [
    row({ port: 'A', buy: 50, sell: 45, seconds: 0, profit: -40, best_buy: true }),
    row({ port: 'B', buy: null, sell: 70, seconds: 3600, profit: 160, best_sell: true }),
    row({ port: 'C', buy: 60, sell: 55, seconds: 60, profit: 40 }),
    row({ port: 'D', buy: null, sell: null, seconds: null, profit: null }),
  ]
  expect(sortPriceRows(rows, 'profit', true).map((r) => r.port)).toEqual(['B', 'C', 'A', 'D'])
  expect(sortPriceRows(rows, 'near', true).map((r) => r.port)).toEqual(['A', 'C', 'B', 'D'])
  // Price: the highest Sell when she carries it, else the lowest Buy; a city with no figure last
  expect(sortPriceRows(rows, 'price', true).map((r) => r.port)).toEqual(['B', 'C', 'A', 'D'])
  expect(sortPriceRows(rows, 'price', false).map((r) => r.port)).toEqual(['A', 'C', 'B', 'D'])
  expect(firstSort(true)).toBe('profit')
  expect(firstSort(false)).toBe('price')
  expect(rows.filter((r) => isBest(r, true)).map((r) => r.port)).toEqual(['B'])
  expect(rows.filter((r) => isBest(r, false)).map((r) => r.port)).toEqual(['A'])
  const tiers = priceTiers(rows)
  expect([tiers.get('A'), tiers.get('C'), tiers.get('B'), tiers.get('D')]).toEqual(['cheap', 'mid', 'dear', undefined])
  // one price everywhere, or fewer than three cities: no city is cheap or dear
  expect([...priceTiers([row({ port: 'A', sell: 5 }), row({ port: 'B', sell: 5 }), row({ port: 'C', sell: 5 })]).values()]).toEqual(['mid', 'mid', 'mid'])
  expect([...priceTiers([row({ port: 'A', sell: 5 }), row({ port: 'B', sell: 9 })]).values()]).toEqual(['mid', 'mid'])
})

/** The best-sale answer (Best tag, Profit column and sort, Sail & sell on a row) is hidden at launch (UX plan 2026-12-15 §6). */
const ANSWERS = shown('answers')

for (const size of SIZES) {
  const phone = size.width < 1024
  test.describe(`Leg 3, Prices at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, locale: 'en-US' })

    test('Prices on a good: the table, the sorts, the place, the pin on Trade and the Map, and her hold', async ({ page, request, baseURL }) => {
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveHqLit(page, { jobs: true, also: LIT })
      await page.goto('command')
      await ready(page)
      const face = page.getByTestId('desk-trade')
      const board = face.getByTestId('trade-board')
      await face.locator('[data-testid="city-chip"][data-port="LIS"]').click()
      await expect(board).toHaveAttribute('data-city', 'LIS')

      // she buys 2 of the LAST good the city sells (so its pin, later, visibly moves it to the head of the list)
      const buyable = face.locator('[data-testid="trade-good"][data-buy]')
      await expect(buyable.first()).toBeVisible({ timeout: 120_000 })
      const code = (await buyable.last().getAttribute('data-good'))!
      expect(await buyable.count(), 'Lisbon sells more than one good').toBeGreaterThan(1)
      // (owner row 408: buying where she lies is the basket's) its Add press, two, the basket's one press
      await buyHere(page, code, 2)

      // ── T1: PRICES ON THE GOOD ────────────────────────────────────────────────────────────────
      await openGood(face, code)
      const press = page.getByTestId('good-tray-prices')
      await press.click()
      const panel = page.getByTestId('prices-panel')
      await expect(panel).toBeVisible()
      const table = panel.getByTestId('price-table')
      await expect(table).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
      await expect(table).toHaveAttribute('data-good', code)
      // in from the right edge, between the top bar and the tab bar
      await expect(panel).toHaveAttribute('data-tray-mode', 'side')
      await page.waitForTimeout(400)   // the slide has ended
      const box = (await panel.boundingBox())!
      expect(Math.round(box.x + box.width), 'the panel stands at the right edge').toBe(size.width)
      const nav = page.getByRole('navigation').first()
      if (phone) {
        const navBox = (await nav.boundingBox())!
        expect(box.y + box.height, 'the panel does not cover the tab bar').toBeLessThanOrEqual(navBox.y + 1)
        expect(box.x, 'on a phone the panel is the glass').toBeLessThanOrEqual(1)
      } else {
        expect(box.width, 'on a desk the panel is the side column').toBeLessThan(size.width / 2)
      }
      const rows = table.getByTestId('price-row')
      expect(await rows.count(), 'she knows the price in more than one city').toBeGreaterThan(1)
      for (const r of await rows.all()) {
        await expect(r.getByTestId('price-row-name')).toHaveText(/\S/)
        await expect(r.getByTestId('price-row-age')).toHaveText(/^(live|seen .+)$/)
        await expect(r.getByTestId('price-row-sell')).toHaveText(/\d/)
      }
      // where she lies says Here; with the answers shown it opens on Profit and one row is Best
      await expect(table).toHaveAttribute('data-sort', ANSWERS ? 'profit' : 'price')
      await expect(table.getByTestId('price-row-best')).toHaveCount(ANSWERS ? 1 : 0)
      const here = table.locator('[data-testid="price-row"][data-here]')
      await expect(here).toHaveCount(1)
      await expect(here).toHaveAttribute('data-port', 'LIS')
      await expect(here.getByTestId('price-row-away')).toContainText('Here')
      await expect(here.getByTestId('price-row-age')).toHaveText('live')
      if (ANSWERS) await expect(here.getByTestId('price-row-profit')).toHaveText(/\d/)
      else await expect(table.getByTestId('price-row-profit')).toHaveCount(0)
      await expect(table.getByTestId('price-good-held')).toContainText('On board 2')
      await shot(page, `prices-${size.width}-table`)

      // ── T2: THE SORTS, AND A ROW PRESSED ──────────────────────────────────────────────────────
      const profits = async () => (await rows.evaluateAll((es) => es.map((e) => e.querySelector('[data-testid="price-row-profit"]')?.textContent ?? ''))).filter(Boolean).map(num)
      const sells = async () => (await rows.evaluateAll((es) => es.map((e) => e.querySelector('[data-testid="price-row-sell"]')?.textContent ?? ''))).map(num)
      const sorted = (xs: number[]) => xs.every((x, i) => i === 0 || xs[i - 1] >= x)
      if (ANSWERS) expect(sorted(await profits()), 'Profit: the highest first').toBe(true)
      const chipsBox = async () => JSON.stringify(await table.getByTestId('price-sorts').boundingBox())
      const chips = await chipsBox()
      await table.getByTestId('price-sort-near').click()
      await expect(table).toHaveAttribute('data-sort', 'near')
      await expect(rows.first()).toHaveAttribute('data-here', 'true')
      expect(await chipsBox(), 'a chip pressed moves no chip').toBe(chips)
      await table.getByTestId('price-sort-price').click()
      await expect(table).toHaveAttribute('data-sort', 'price')
      expect(sorted(await sells()), 'Price, with the good aboard: the highest Sell first').toBe(true)
      // the chips are on the glass, inside the panel
      for (const s of ANSWERS ? ['profit', 'near', 'price'] : ['near', 'price']) {
        const c = (await table.getByTestId(`price-sort-${s}`).boundingBox())!
        expect(c.x).toBeGreaterThanOrEqual(box.x)
        expect(c.x + c.width).toBeLessThanOrEqual(box.x + box.width)
        expect(c.height).toBeGreaterThanOrEqual(44)
      }

      // the place under the table names the first row from the first frame; a row pressed only selects
      const place = table.getByTestId('price-place')
      await expect(place.getByTestId('place')).toHaveAttribute('data-port', (await rows.first().getAttribute('data-port'))!)
      const away = table.locator('[data-testid="price-row"]:not([data-here])').last()
      const to = (await away.getAttribute('data-port'))!
      const tops = async () => JSON.stringify(await rows.evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().top))))
      const before = await tops()
      await away.scrollIntoViewIfNeeded()
      const scrolled = await tops()
      await away.click()
      await expect(away).toHaveAttribute('aria-pressed', 'true')
      expect(await tops(), 'a row pressed moves no row').toBe(scrolled)
      expect(before.length).toBeGreaterThan(2)
      await expect(place.getByTestId('place')).toHaveAttribute('data-port', to)
      await expect(place.getByTestId('place-name')).toHaveText(/\S/)
      await expect(place.getByTestId('place-note')).toHaveText(/ away$/)
      await expect(place.getByTestId('place-sail')).toHaveText('Send')
      await expect(place.getByTestId('place-map')).toHaveText('Show on map')
      // at a city she is not at the one way is Sail here (UX plan 2026-12-15, slice B5)
      if (ANSWERS) await expect(place.getByTestId('price-place-trade')).toHaveText('Sail & sell')
      else await expect(place.getByTestId('price-place-trade')).toHaveCount(0)
      await place.scrollIntoViewIfNeeded()
      await shot(page, `prices-${size.width}-place`)

      // ── T3: THE LAWS ──────────────────────────────────────────────────────────────────────────
      const small = await panel.evaluate((root) => {
        const out: string[] = []
        const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        for (let n = walk.nextNode(); n; n = walk.nextNode()) {
          const text = (n.textContent ?? '').trim()
          const el = n.parentElement
          if (!text || !el) continue
          const px = parseFloat(getComputedStyle(el).fontSize)
          if (px < 13) out.push(`${text} @ ${px}`)
        }
        return out
      })
      expect(small, 'no text under 13 px').toEqual([])
      expect(await panel.innerText(), 'no placeholder dash').not.toContain('—')
      expect(await panel.evaluate((e) => [e, ...e.querySelectorAll('*')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX !== 'visible').length), 'nothing scrolls sideways in the panel').toBe(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

      // SAIL HERE: the one Send, on the Map (live/openSend.ts), that city its first stop; Trade's own tab gives the page back
      await place.getByTestId('place-sail').click()
      const sheet = page.getByTestId('send-sheet')
      await expect(sheet).toBeVisible({ timeout: 60_000 })
      await expect(sheet.getByTestId('week-stop').last()).toHaveAttribute('data-port', to)
      await expect(panel).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(sheet).toHaveCount(0)
      await page.goBack()
      await expect(face).toBeVisible()

      // ── P1: THE PIN ───────────────────────────────────────────────────────────────────────────
      // back on Trade with the good aboard, the page opens on Sell (UX plan 2026-12-15, slice B5); the pin is read on the Buy face
      await toFace(face, 'buy')
      const goods = face.getByTestId('trade-good')
      await expect(goods.first()).toBeVisible({ timeout: 60_000 })
      expect(await goods.first().getAttribute('data-good'), 'unpinned, the good is not the first on Trade').not.toBe(code)
      await openGood(face, code)
      await page.getByTestId('good-tray-prices').click()
      await expect(table).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
      const pin = table.getByTestId('price-pin')
      await expect(pin).toHaveText('Pin')
      await pin.click()
      await expect(pin).toHaveAttribute('data-pinned', 'true', { timeout: 60_000 })
      await expect(pin).toHaveText('Pinned')
      await panel.getByTestId('tray-close').click()
      await expect(panel).toHaveCount(0)
      await closeGood(page)
      await expect(goods.first()).toHaveAttribute('data-good', code)
      await expect(goods.first()).toHaveAttribute('data-pinned', 'true')
      await expect(goods.first().getByTestId('trade-good-pinned')).toBeVisible()
      await goods.first().scrollIntoViewIfNeeded()
      await shot(page, `prices-${size.width}-trade-pinned`)

      // the Map is coloured by it: the Prices layer on, its key naming the good, the known cities ringed
      await page.goto('map')
      await ready(page)
      // the filter's menu is hidden at launch (`mapTools`): Prices is one press, lit while the pinned good colours the map
      const TOOLS = shown('mapTools')
      const toggle = page.getByTestId('map-layer-prices-toggle')
      if (TOOLS) await expect(page.getByTestId('map-layer-filter')).toHaveAttribute('data-layer', 'prices', { timeout: 120_000 })
      else await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: 120_000 })
      const key = page.getByTestId('map-prices-key')
      await expect(key).toBeVisible({ timeout: 60_000 })
      await expect(key).toHaveAttribute('data-good', code)
      await expect(key).toContainText('Cheap')
      await expect(key).toContainText('Dear')
      await expect(page.locator('[data-testid="map-event-mark"][data-code^="PRICE_"]').first()).toBeAttached({ timeout: 60_000 })
      expect(await page.locator('[data-testid="map-event-mark"][data-code^="PRICE_"]').count()).toBeGreaterThan(1)
      await shot(page, `prices-${size.width}-map`)
      // the filter offers Prices, and Off (or the one press again) gives the chart back
      if (TOOLS) {
        await page.getByTestId('map-layer-filter').click()
        await expect(page.getByTestId('map-layer-prices')).toHaveText('Prices')
        await page.getByTestId('map-layer-off').click()
      } else {
        await toggle.click()
        await expect(toggle).toHaveAttribute('aria-pressed', 'false')
      }
      await expect(page.locator('[data-testid="map-event-mark"][data-code^="PRICE_"]')).toHaveCount(0)
      await expect(key).toHaveCount(0)

      // ── H1: HER HOLD OPENS THE SAME TABLE ─────────────────────────────────────────────────────
      await page.goto('command')
      await ready(page)
      // (owner row 406, Leg 1) her hold is the Sell face: the good's own line, ticked for the one Sell all; opened, where it sells best
      // and its Prices press
      await expect(face.getByTestId('trade-face')).toBeVisible({ timeout: 120_000 })
      const block = await holdGood(page, code)
      await expect(page.locator(`[data-testid="sell-line"][data-good="${code}"]`)).toHaveAttribute('data-on', 'true')
      await expect(page.getByTestId('sell-go')).toBeVisible()
      if (ANSWERS) await expect(block.getByTestId('cargo-good-best')).toContainText('Best', { timeout: 60_000 })
      await shot(page, `prices-${size.width}-hold`)
      await block.getByTestId('good-tray-prices').click()
      await expect(table).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
      await expect(table).toHaveAttribute('data-good', code)
      // still pinned, after a reload
      await expect(table.getByTestId('price-pin')).toHaveAttribute('data-pinned', 'true', { timeout: 60_000 })
      await table.locator('[data-testid="price-row"][data-here]').click()
      const sellHere = table.getByTestId('price-place-trade')
      await expect(sellHere).toHaveText('Sell')
      await expect(table.getByTestId('place-sail'), 'no Send where she lies').toHaveCount(0)
      await sellHere.click()
      await expect(panel).toHaveCount(0)
      // where she lies a sale is the Sell face's (owner row 406, Leg 1): Lisbon in hand, on Sell, the good's line on it
      await expect(face.getByTestId('trade-board')).toHaveAttribute('data-city', 'LIS')
      await expect(face.getByTestId('trade-face')).toHaveAttribute('data-face', 'sell')
      await expect(page.locator(`[data-testid="sell-line"][data-good="${code}"]`)).toBeVisible()
      await expect(page.getByTestId('sell-go')).toBeVisible()

      // unpinned, the mark is gone
      await (await holdGood(page, code)).getByTestId('good-tray-prices').click()
      await expect(table).toHaveAttribute('data-ready', 'true', { timeout: 60_000 })
      await table.getByTestId('price-pin').click()
      await expect(table.getByTestId('price-pin')).toHaveText('Pin', { timeout: 60_000 })
      await panel.getByTestId('tray-close').click()
      await expect(face.getByTestId('trade-good-pinned')).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })
  })
}
