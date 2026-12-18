import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { KO_PORTS } from '../src/lib/i18n/names/ports'
import { ready } from './appReady.fixture'
import { LOCALES } from './korean.paused'
import { hiddenAtLaunch } from './launchList.fixture'
import { closeGood, openGood, toFace, typeCount } from './deskMap.fixture'
import { SEEN_PRICES_SQL, closePrices } from './seenPrices.fixture'
import { SECOND_FLEET_SQL } from './twoFleets.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// TRADE'S LAYOUT, MEASURED (2026-11-11, the trade-layout slice; docs/dev-log/2026-11-11-trade-layout.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Two leftovers of the remaster's S4 and S9:
//   · the city picker stood in four columns at 390 px, which left a name 41 px: "Lisbon" stood as "Lisbo / n" and
//     "Sanlucar de Barrameda" on four lines;
//   · on the wide desk the left pane held two rows and the centre pane everything else, and in a row of goods cards the
//     prices and the buttons stood at two heights (a name on two lines pushed its own card's down, not its neighbours').
//
// THE LAWS, at 320, 390 and 1,280 px (Korean is paused, tests/korean.paused.ts). REDRAWN 2026-12-03 for the port renewal
// (docs/design/renewal-2026-12-03/b-port.md): the harbour picker is a row of chips that WRAP; the goods are rows of the page on a
// phone and crates on the desk; her cargo is the Sell row / crate; the map left Trade (a route is drawn on the bill's small chart,
// tests/trade.map.spec.ts). Each law keeps the behaviour it guarded:
//   (1) NO CITY NAME IS BROKEN INSIDE A WORD OR CUT. Measured on the chips themselves, for EVERY port name the world is seeded
//       with (data/ports.json): each name is put in the chips' own labels, a batch at a time, and each word of it must stand on one
//       line, inside its chip, with no ellipsis. A name may turn at a space or after its own hyphen ("Saint-" / "Louis").
//   (2) THE CHIPS WRAP: no chip stands past the row's edges, and the row never scrolls sideways.
//   (3) IN A LINE OF GOODS (the desk, two to a line) every row is one height and their best sales stand level; on a phone every good is one row of
//       the page's width; no part of a good stands past its own edge.
//   (4) NOTHING SCROLLS SIDEWAYS: not the page, not the chips.
//   (5) ON THE WIDE DESK the goods stand at the left (chips, faces, the bill line, the rows), the place (picture, her fleet) at the right.
//   (8) B5 (UX plan 2026-12-15, slice B5): at 390×844 the first good's top is under 420 px; one brass press is in view; the page is as
//       long before and after every press, and what stands over the goods does not move.
//   (6) NO BEST SALE'S CITY IS CUT ON A GOOD (the owner's rule: a name is never cut with "…"). Measured on the goods' own best-sale
//       lines, as they stand and with every seeded port name put in them, at 390, 1,280 and 1,920.
//   (7) THE HQ MARKET DRAWS ITS CARD (live/TradeCard.tsx, the HQ builder's): its rows are one height with prices and buttons level, and
//       no name in a card is cut.
// Nothing here asserts a price or which cities are near: only names, boxes and lines.

const SEEDED: string[] = (JSON.parse(readFileSync(path.resolve('data', 'ports.json'), 'utf8')) as { ports: { name: string }[] }).ports.map((p) => p.name)

/** What the picker prints for a served name, in a locale: the game's own table (src/lib/i18n/names). */
const shown = (name: string, ko: boolean) => (ko ? (KO_PORTS[name] ?? name) : name)

async function openTrade(page: Page) {
  test.setTimeout(480_000)
  await page.goto('command')
  await ready(page)
  await expect(page.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 120_000 })
  await expect(page.getByTestId('city-chip').first()).toBeVisible()
  // the fonts decide every width measured below
  await page.evaluate(() => document.fonts.ready)
}

/** Put `names` into the chips' labels (as many as there are chips) and read every law off them; the chips' own names are put back
 *  afterwards. Self-contained: Playwright ships this function's source into the page. With no names it reads the chips as they stand. */
const READ_CHIPS = ({ names }: { names: string[] | null }) => {
  const grid = document.querySelector('[data-testid="city-chips"]') as HTMLElement
  const cells = [...grid.querySelectorAll('[data-testid="city-chip"]')] as HTMLElement[]
  const spans = cells.map((c) => c.querySelector('[data-testid="city-chip-name"]') as HTMLElement)
  const own = spans.map((s) => s.textContent ?? '')
  if (names) spans.forEach((s, i) => ((s.firstChild as Text).data = names[i % names.length]))
  const faults: string[] = []
  cells.forEach((cell, i) => {
    const span = spans[i]
    const text = span.textContent ?? ''
    const node = span.firstChild as Text
    const c = cell.getBoundingClientRect()
    const s = span.getBoundingClientRect()
    // a word on two lines is a word broken inside itself (a name may turn at a space or after its own hyphen: "Saint-" / "Louis")
    for (const m of text.matchAll(/[^\s-]+-?/g)) {
      const range = document.createRange()
      range.setStart(node, m.index)
      range.setEnd(node, m.index + m[0].length)
      const lines = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)))
      if (lines.size !== 1) faults.push(`"${text}": the word "${m[0]}" stands on ${lines.size} lines in a ${Math.round(c.width)}-px chip`)
    }
    // cut: an ellipsis, a clip, or a name past its chip's edge
    for (let e: HTMLElement | null = span; e && e !== grid; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (cs.textOverflow === 'ellipsis') faults.push(`"${text}": an ellipsis rule stands on its chip`)
      if (e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== 'visible') faults.push(`"${text}": clipped (${e.scrollWidth} px in ${e.clientWidth})`)
    }
    if (s.left < c.left - 0.5 || s.right > c.right + 0.5 || s.top < c.top - 0.5 || s.bottom > c.bottom + 0.5) {
      faults.push(`"${text}": the name stands outside its chip (${Math.round(s.width)}×${Math.round(s.height)} in ${Math.round(c.width)}×${Math.round(c.height)})`)
    }
    if (/…|\.\.\.$/.test((cell.innerText ?? '').trim())) faults.push(`"${text}": printed with an ellipsis`)
  })
  // (2) THE CHIPS WRAP: none past the row's edges, and the row never scrolls sideways
  if (grid.scrollWidth > grid.clientWidth + 1) faults.push(`the chips scroll sideways (${grid.scrollWidth} px in ${grid.clientWidth}) with ${JSON.stringify(names)}`)
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) faults.push(`the page scrolls sideways with ${JSON.stringify(names)}`)
  const g = grid.getBoundingClientRect()
  for (const cell of cells) {
    const c = cell.getBoundingClientRect()
    if (c.left < g.left - 0.5 || c.right > g.right + 0.5) faults.push(`a chip stands outside the row with ${JSON.stringify(names)}`)
  }
  if (names) spans.forEach((s, i) => ((s.firstChild as Text).data = own[i]))
  return { faults, cells: cells.length, own }
}

/** TRADE'S GOODS (2026-12-03): each good's box, and where its best sale stands; a part of a good past its own edge. */
const READ_GOODS = () =>
  [...document.querySelectorAll('[data-testid="desk-trade"] [data-testid="trade-good"]')].map((c) => {
    const r = c.getBoundingClientRect()
    const past = [...c.querySelectorAll('*')].filter((e) => {
      if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') return false
      const b = e.getBoundingClientRect()
      return b.width > 0 && (b.left < r.left - 0.5 || b.right > r.right + 0.5)
    }).length
    const sale = c.querySelector('[data-testid="trade-good-sale"]')?.getBoundingClientRect()
    // THE GOOD'S LINE: the good and, beside it where she lies, its Add press (owner row 406, Leg 1: Buy is a basket); the line is the page's
    const line = Math.round((c.closest('[data-good-line]') ?? c).getBoundingClientRect().width)
    return { good: c.getAttribute('data-good') ?? '', top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), line, height: Math.round(r.height), sale: sale ? Math.round(sale.bottom) : null, past }
  })

function goodsFaults(goods: Awaited<ReturnType<typeof READ_GOODS>>, phone: boolean, pageWidth: number | null): string[] {
  const faults: string[] = []
  for (const g of goods) if (g.past > 0) faults.push(`${g.good}: ${g.past} part(s) stand past its edge`)
  if (phone) {
    // a phone: one good per line, each the page's width
    if (new Set(goods.map((g) => g.top)).size !== goods.length) faults.push('two goods share a line on a phone')
    // (the open good stands inside its unfold's frame, a hair narrower: 2 px for the frame's edges)
    if (pageWidth !== null) for (const g of goods) if (Math.abs(g.line - pageWidth) > 2) faults.push(`${g.good}'s line is ${g.line} px wide, the rows are ${pageWidth}`)
    return faults
  }
  const rows = new Map<number, typeof goods>()
  for (const g of goods) rows.set(g.top, [...(rows.get(g.top) ?? []), g])
  for (const row of rows.values()) {
    const heights = [...new Set(row.map((g) => g.height))]
    if (heights.length !== 1) faults.push(`the row at ${row[0].top} px: the crates are ${heights.join(' / ')} px tall`)
    const sales = row.map((g) => g.sale).filter((x): x is number => x !== null)
    if (sales.length > 1 && Math.max(...sales) - Math.min(...sales) > 1) faults.push(`the row at ${row[0].top} px: the best sales stand at ${[...new Set(sales)].join(' / ')} px`)
  }
  return faults
}

/** THE HQ MARKET'S CARDS (live/TradeCard.tsx) by row: each card's height, and where its prices and its Buy button stand. */
const READ_CARDS = () =>
  [...document.querySelectorAll('[data-testid="trade-good"]')].map((c) => {
    const r = c.getBoundingClientRect()
    const top = (id: string) => Math.round((c.querySelector(`[data-testid="${id}"]`) as HTMLElement).getBoundingClientRect().top)
    // a part of the card past its own edge stands on the next card (at 320 px "안 삼" crossed the next card's price)
    const past = ['trade-good-name', 'trade-good-aboard', 'trade-good-buy', 'trade-good-sell', 'trade-good-spark', 'best-sale-profit', 'best-sale-time', 'trade-buy', 'trade-sell'].filter((id) => {
      const b = c.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect()
      return b !== undefined && b.width > 0 && (b.left < r.left - 0.5 || b.right > r.right + 0.5)
    })
    return { good: c.getAttribute('data-good') ?? '', top: Math.round(r.top), height: Math.round(r.height), price: top('trade-good-buy'), buy: top('trade-buy'), past }
  })

/** Put `names` into the goods' best-sale cities (cycled over the goods that carry a sale) and read law (6) off them. The names STAY IN
 *  until the next call, so the rows can be measured with them; a call with the names it returned as `own` puts the players' own back.
 *  Self-contained, shipped into the page. With no names it reads the lines as they stand. */
const SET_SALES = (names: string[] | null) => {
  const spans = [...document.querySelectorAll('[data-testid="desk-trade"] [data-testid="trade-good"] [data-testid="trade-good-sale"] > span')] as HTMLElement[]
  const own = spans.map((s) => (s.firstChild as Text).data)
  if (names) spans.forEach((s, i) => ((s.firstChild as Text).data = names[i % names.length]))
  const faults: string[] = []
  for (const span of spans) {
    const card = span.closest('[data-testid="trade-good"]') as HTMLElement
    const node = span.firstChild as Text
    const text = node.data
    const c = card.getBoundingClientRect()
    for (const m of text.matchAll(/[^\s-]+-?/g)) {
      const range = document.createRange()
      range.setStart(node, m.index)
      range.setEnd(node, m.index + m[0].length)
      const lines = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)))
      if (lines.size !== 1) faults.push(`"${text}": the word "${m[0]}" stands on ${lines.size} lines in a ${Math.round(c.width)}-px good`)
    }
    for (let e: HTMLElement | null = span; e && e !== card.parentElement; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (cs.textOverflow === 'ellipsis') faults.push(`"${text}": an ellipsis rule stands on it`)
      if (e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== 'visible') faults.push(`"${text}": clipped (${e.scrollWidth} px in ${e.clientWidth})`)
    }
    // the sale's lines all stand inside the good
    const line = span.closest('[data-testid="trade-good-sale"]') as HTMLElement
    for (const e of [line, ...line.children]) {
      const r = e.getBoundingClientRect()
      if (r.left < c.left - 0.5 || r.right > c.right + 0.5 || r.top < c.top - 0.5 || r.bottom > c.bottom + 0.5) faults.push(`"${text}": a part of its sale stands outside the ${Math.round(c.width)}-px good`)
    }
  }
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth) faults.push(`the page scrolls sideways with ${JSON.stringify(names)}`)
  return { faults, own, lines: spans.length }
}

/** Any text inside a good (a Trade row or crate, an HQ card) that is cut: an ellipsis rule or a clip on a box narrower than its words. */
const CUT_IN_CARDS = () =>
  [...document.querySelectorAll('[data-testid="trade-good"] *')].flatMap((e) => {
    const cs = getComputedStyle(e)
    const cut = e.scrollWidth > e.clientWidth + 1 && (cs.textOverflow === 'ellipsis' || (cs.overflowX !== 'visible' && (e.textContent ?? '').trim() !== ''))
    return cut ? [`"${(e.textContent ?? '').trim().slice(0, 40)}" is cut (${e.scrollWidth} px in ${e.clientWidth})`] : []
  })

function cardFaults(cards: Awaited<ReturnType<typeof READ_CARDS>>): string[] {
  const faults: string[] = []
  const rows = new Map<number, typeof cards>()
  for (const c of cards) rows.set(c.top, [...(rows.get(c.top) ?? []), c])
  for (const c of cards) if (c.past.length > 0) faults.push(`${c.good}: ${c.past.join(', ')} stand${c.past.length === 1 ? 's' : ''} past the card's edge`)
  for (const row of rows.values()) {
    for (const key of ['height', 'price', 'buy'] as const) {
      const seen = [...new Set(row.map((c) => c[key]))]
      if (seen.length !== 1) faults.push(`the row at ${row[0].top} px: ${key} differs across its cards (${row.map((c) => `${c.good} ${c[key]}`).join(', ')})`)
    }
  }
  return faults
}

for (const locale of LOCALES) {
  const ko = locale === 'ko-KR'
  for (const glass of [
    // the narrowest phone the HQ's own spec holds (tests/city.phone.spec.ts): a goods card is 140 px on Trade, 123 at the HQ
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ] as const) {
    test.describe(`Trade's layout — ${locale} at ${glass.width}×${glass.height}`, () => {
      test.use({ locale, viewport: glass })

      test('no city name is broken inside a word or cut, for every port the world has', async ({ page }) => {
        await openTrade(page)
        const where = `${locale} @${glass.width}`
        // the chips as a player sees them
        const live = await page.evaluate(READ_CHIPS, { names: null })
        expect(live.cells, 'the picker has no chips').toBeGreaterThan(2)
        expect(live.faults, `${where}: the chips as they stand`).toEqual([])

        // (1) every port name the world is seeded with, longest first, eight at a time in the picker's own cells
        const names = [...new Set(SEEDED.map((n) => shown(n, ko)))].sort((a, b) => b.length - a.length)
        expect(names.length, 'the seeded port list is not the whole world').toBeGreaterThan(200)
        const faults: string[] = []
        for (let i = 0; i < names.length; i += live.cells) {
          const batch = names.slice(i, i + live.cells)
          faults.push(...(await page.evaluate(READ_CHIPS, { names: batch })).faults)
        }
        if (faults.length > 0) console.log(`CHIPS ${where}: ${faults.length} lines\n  ${faults.join('\n  ')}`)
        expect(faults, `${where}: a port name is broken or cut in the chips`).toEqual([])
        // the chips are the players' own again
        expect((await page.evaluate(READ_CHIPS, { names: null })).own).toEqual(live.own)
      })

      test('the goods: a row of crates is one height with their sales level, a phone\'s goods are rows of the page; nothing scrolls sideways', async ({ page }) => {
        await openTrade(page)
        const where = `${locale} @${glass.width}`
        const phone = glass.width < 1024
        const rowsWidth = () => page.getByTestId('trade-goods').evaluate((e) => Math.round(e.getBoundingClientRect().width))
        // the goods settle as their reads land (the best sales): two equal reads 300 ms apart
        let goods = await page.evaluate(READ_GOODS)
        for (let i = 0; i < 40; i++) {
          await page.waitForTimeout(300)
          const next = await page.evaluate(READ_GOODS)
          if (JSON.stringify(next) === JSON.stringify(goods)) break
          goods = next
        }
        expect(goods.length, 'no goods').toBeGreaterThan(2)
        if (!phone) expect(new Set(goods.map((c) => c.top)).size, `${where}: every crate stands alone on its line`).toBeLessThan(goods.length)
        expect(goodsFaults(goods, phone, phone ? await rowsWidth() : null), `${where}: the goods are uneven`).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${where}: the page scrolls sideways`).toBe(true)

        if (!phone) {
          // (5) the wide desk: the goods and their presses at the left, the place at the right
          const goodsSide = page.getByTestId('trade-board')
          await expect(goodsSide.getByTestId('city-chips')).toBeVisible()
          await expect(goodsSide.getByTestId('trade-face')).toBeVisible()
          const place = page.getByTestId('desk-pane-list')
          await expect(place.getByTestId('trade-scene')).toBeVisible()
          await expect(place.getByTestId('fleet-head')).toBeVisible()
          const [g, pl] = [(await goodsSide.boundingBox())!, (await place.boundingBox())!]
          expect(g.x + g.width, `${where}: the goods and the place overlap`).toBeLessThanOrEqual(pl.x + 1)

          // (3) at 1,920 too, where more crates stand in a row
          await page.setViewportSize({ width: 1920, height: 1080 })
          await page.waitForTimeout(600)
          const wide = await page.evaluate(READ_GOODS)
          expect(goodsFaults(wide, false, null), `${locale} @1920: a row of crates is uneven`).toEqual([])
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${locale} @1920: the page scrolls sideways`).toBe(true)
        }
      })

      test("no best sale's city is cut on a good, for every port the world has", async ({ page }) => {
        hiddenAtLaunch('answers')  // the best-sale answer (Best tag, Profit column, Best run) is hidden at launch (UX plan s.6)
        await openTrade(page)
        await expect(page.locator('[data-testid="desk-trade"] [data-testid="trade-good-sale"]').first(), 'no best sale landed').toBeVisible({ timeout: 180_000 })
        const names = [...new Set(SEEDED.map((n) => shown(n, ko)))].sort((a, b) => b.length - a.length)
        for (const width of glass.width >= 1024 ? [glass.width, 1920] : [glass.width]) {
          if (width !== glass.width) {
            await page.setViewportSize({ width, height: 1080 })
            await page.waitForTimeout(600)
          }
          const where = `${locale} @${width}`
          const live = await page.evaluate(SET_SALES, null)
          expect(live.lines, `${where}: no good carries a best sale`).toBeGreaterThan(0)
          expect(live.faults, `${where}: a best sale's city as it stands`).toEqual([])
          expect(await page.evaluate(CUT_IN_CARDS), `${where}: a text on a good is cut`).toEqual([])
          const faults: string[] = []
          for (let i = 0; i < names.length; i += live.lines) {
            faults.push(...(await page.evaluate(SET_SALES, names.slice(i, i + live.lines))).faults)
            // (3) holds with these names in: the first batch is the longest names the world has
            if (i === 0) faults.push(...goodsFaults(await page.evaluate(READ_GOODS), width < 1024, null).map((f) => `with the longest names in, ${f}`))
          }
          await page.evaluate(SET_SALES, live.own)
          if (faults.length > 0) console.log(`SALES ${where}: ${faults.length} lines\n  ${faults.join('\n  ')}`)
          expect(faults, `${where}: a best sale's city is broken or cut on its good`).toEqual([])
        }
      })

      test('the HQ Market draws the same card: rows level, no name cut', async ({ page }) => {
        hiddenAtLaunch('plates')  // the HQ Market plate is hidden at launch (UX plan 2026-12-15, slice B6)
        test.setTimeout(480_000)
        await page.goto('city')
        await ready(page)
        await page.getByTestId('city-building-market').click()
        await expect(page.getByTestId('trade-good').first()).toBeVisible({ timeout: 120_000 })
        await page.evaluate(() => document.fonts.ready)
        for (const width of glass.width >= 1024 ? [glass.width, 1920] : [glass.width]) {
          if (width !== glass.width) await page.setViewportSize({ width, height: 1080 })
          const where = `${locale} HQ Market @${width}`
          let cards = await page.evaluate(READ_CARDS)
          for (let i = 0; i < 40; i++) {
            await page.waitForTimeout(300)
            const next = await page.evaluate(READ_CARDS)
            if (JSON.stringify(next) === JSON.stringify(cards)) break
            cards = next
          }
          expect(cards.length, `${where}: no goods cards`).toBeGreaterThan(2)
          expect(cardFaults(cards), `${where}: a row of cards is uneven`).toEqual([])
          expect(await page.evaluate(CUT_IN_CARDS), `${where}: a text in a goods card is cut`).toEqual([])
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${where}: the page scrolls sideways`).toBe(true)
        }
      })
    })
  }
}

// ── (8) SLICE B5's OWN LAWS ──────────────────────────────────────────────────────────────────

/** The page's length, and where the parts over the goods and the first good stand. */
const FRAME = () => {
  const top = (id: string) => {
    const r = document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect()
    return r ? `${Math.round(r.top)}+${Math.round(r.height)}` : null
  }
  return { page: document.querySelector('[data-testid="desk-trade"]')!.scrollHeight, chips: top('city-chips'), faces: top('trade-face'), bill: top('basket') ?? top('sell-bill'), first: top('trade-good') ?? top('sell-line') }
}
/** The brass presses a player sees: on the glass, with nothing over their middle. */
const BRASS = () =>
  [...document.querySelectorAll('.bv-brass-face')].flatMap((e) => {
    const r = e.getBoundingClientRect()
    const hit = r.width > 0 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
    return hit && e.contains(hit) ? [(e.textContent ?? '').trim()] : []
  })

for (const glass of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const) {
  const phone = glass.width < 1024
  test.describe(`B5: one row, one bill line, one press at ${glass.width}×${glass.height}`, () => {
    test.use({ locale: 'en-US', viewport: glass })

    test('the first good is high on the glass, one brass press is in view, and no press changes the length of the page', async ({ page }) => {
      await serveWorldImage(page, await patchedWorldImage('two-fleets-prices', async (pg) => void (await pg.exec(SECOND_FLEET_SQL + SEEN_PRICES_SQL))))
      await openTrade(page)
      const face = page.getByTestId('desk-trade')
      const goods = face.locator('[data-testid="trade-good"][data-buy]')
      const tray = page.getByTestId('good-tray')
      await page.waitForTimeout(500)
      const rest = await page.evaluate(FRAME)
      if (phone) expect(Number(rest.first!.split('+')[0]), "the first good's top").toBeLessThan(420)
      expect(await page.evaluate(BRASS)).toEqual(['Buy'])
      const same = async (what: string) => {
        await page.waitForTimeout(450)
        expect(await page.evaluate(FRAME), `${what} moved the page`).toEqual(rest)
        expect((await page.evaluate(BRASS)).length, `${what}: more than one brass press is in view`).toBeLessThanOrEqual(1)
      }

      // BUY: Add, Add again (out), a second good, its tray, its count, its Prices
      const adds = face.getByTestId('basket-add')
      await adds.nth(0).click()
      await same('Add')
      await expect(adds.nth(0)).toHaveText(/^×\d/, { timeout: 60_000 })
      await same('the first count')
      await adds.nth(0).click()
      await same('Add pressed again')
      await adds.nth(1).click()
      await expect(page.getByTestId('basket-go')).toBeEnabled({ timeout: 60_000 })
      await same('a bill answered')
      const code = (await goods.nth(1).getAttribute('data-good'))!
      await openGood(face, code)
      await same("a good's tray")
      await typeCount(page, 1)
      await expect(page.getByTestId('basket-go')).toBeEnabled({ timeout: 60_000 })
      await same('a count typed')
      await tray.getByTestId('good-tray-prices').click()
      await expect(page.getByTestId('prices-panel')).toBeVisible()
      await same('Prices')
      await closePrices(page)
      await closeGood(page)
      await same('the tray closed')
      // her fleets open over the page
      await page.getByTestId('fleet-head').click()
      await expect(page.getByTestId('fleet-strip')).toBeVisible()
      await same('her fleets')
      await page.getByTestId('fleet-head').click()
      await expect(page.getByTestId('fleet-strip')).toHaveCount(0)
      // the purchase
      await page.getByTestId('basket-go').click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Bought 1 /, { timeout: 60_000 })
      await same('Buy')

      // SELL: the same frame over the hold; the tick, the tray and its count
      await toFace(face, 'sell')
      await expect(page.getByTestId('sell-go')).toBeEnabled({ timeout: 60_000 })
      const hold = await page.evaluate(FRAME)
      expect({ chips: hold.chips, faces: hold.faces, bill: hold.bill }, 'Sell moved what stands over the goods').toEqual({ chips: rest.chips, faces: rest.faces, bill: rest.bill })
      expect(await page.evaluate(BRASS)).toEqual(['Sell all'])
      await page.getByTestId('sell-tick').click()
      await page.waitForTimeout(450)
      expect(await page.evaluate(FRAME), 'a tick moved the page').toEqual(hold)
      await page.getByTestId('sell-tick').click()
      await openGood(face, code)
      await page.waitForTimeout(450)
      expect(await page.evaluate(FRAME), "a carried good's tray moved the page").toEqual(hold)
      await closeGood(page)

      // ANOTHER CITY: its prices are to read. No Add, no brass press, the bill line says so at the same height
      await toFace(face, 'buy')
      await page.getByTestId('city-chip').nth(1).click()
      await expect(page.getByTestId('trade-board')).toHaveAttribute('data-docked', 'false')
      await expect(page.getByTestId('trade-prices-only')).toHaveText('Prices only')
      await expect(goods.first()).toBeVisible({ timeout: 60_000 })
      await expect(face.getByTestId('basket-add')).toHaveCount(0)
      expect(await page.evaluate(BRASS)).toEqual([])
      const away = (await page.getByTestId('trade-no-bill').boundingBox())!
      expect(`${Math.round(away.y)}+${Math.round(away.height)}`, 'the bill line changed its box at another city').toBe(rest.bill)
    })
  })
}
