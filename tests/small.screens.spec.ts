import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test, expect, type Locator, type Page } from '@playwright/test'
import { KO_GOODS } from '../src/lib/i18n/names/goods'
import { KO_PORTS } from '../src/lib/i18n/names/ports'
import { ready, settled } from './appReady.fixture'
import { TRADE_ON_DESK } from '../src/live/tradeOnDeskKnob'
import { LOCALES } from './korean.paused'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE SMALL SCREENS' LEFTOVERS, MEASURED (2026-11-13; docs/dev-log/2026-11-13-small-screens.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, on a phone (2026-11-12): *"word box overlapping, long words and sentences making new messy lines... fix all.
// especially on phone."* Two slices fixed most of it; this one holds what they left at 320 px, and the wide desk's two.
//
// THE LAWS, in English and Korean:
//   (1) AT 320 PX NO NAME IN A CARD LIST IS TURNED INSIDE A WORD: every hull of the Codex ("Spiegelretourschip" stood on two
//       lines), every city of Stats' list (산타크루스데테네리페 did), and a city page's goods, with the world's longest goods
//       names put in ("Balsam of Peru" stood a letter a line). A name turns at a space, or after its own hyphen.
//   (2) AT 320 PX THE HQ MARKET'S BUY BUTTON IS ONE LINE, and neither button of its tray stands past the panel.
//   (3) A GOOD'S HEAD IS THE SAME TWO LINES ON EVERY GOOD, at 320, 390 and 1,280: the name, then its price ("Buy 406") under it, on
//       one line. (2026-12-03, the port renewal: a good is a row on a phone and a crate on the desk; the count stood under the name.)
//   (4) ON THE WIDE DESK THE RIGHT COLUMN IS NEVER EMPTY: the bill stands there from arrival (the best good), one bill, whichever crate
//       is pressed; the ship block stands once, in the Orders fold. (It carried the ship block with no good pressed, until 2026-12-03.)
//   (5) AT 320 PX A SENTENCE OF THE HISTORY PAGE TURNS BETWEEN WORDS (the second slice, 2026-11-13): in Korean the founding line
//       "Casa de Aveiro 설립(리스본)." stood as "설립" / "(리스본)." (lib/i18n/translate.ts joins a word to its bracket).
//   (6) A PAGE'S LARGE TITLE NEVER STANDS OVER THE PAGE'S CONTENT: scrolled a little (before the title pins as a bar), the HQ's
//       city name stood over its building tiles. At rest the title goes up with the page (components/ui/Sheet.tsx).
//   (7) AT 1,280 × 800 AND 1,440 × 900 NO COLUMN OF THE TRADE DESK SCROLLS BY ITSELF and the goods never scroll sideways, with the
//       longest names planted on the crates' sales: the page is the one scroller (2026-12-03, the port renewal, the owner's law: no
//       scroll box in the page; before, the centre pane scrolled itself), and the last crate is reached by scrolling the page. The bill
//       prints no "No cargo." and no cargo rows..
// Nothing here asserts a price, a count or which goods a city sells: only names, lines and boxes.

const GOODS = (JSON.parse(readFileSync(path.resolve('data', 'goods.json'), 'utf8')) as { goods: { id: string; name: string }[] }).goods

/** The longest word of a name, by letters: the measure of what a row must give it. */
const longestWord = (name: string) => Math.max(...name.split(/[\s-]+/).map((w) => w.length))

/** The twelve goods whose longest word is longest, in the language shown. */
function longestGoods(ko: boolean): string[] {
  const names = GOODS.map((g) => (ko ? (KO_GOODS[g.id] ?? g.name) : g.name))
  return [...new Set(names)].sort((a, b) => longestWord(b) - longestWord(a)).slice(0, 12)
}

/** Every name under `selector` (optionally with `names` put in, the own names put back after): a word on two lines, or a name
 *  standing past its row's right edge. Self-contained: Playwright ships this function's source into the page. */
const READ_NAMES = ({ selector, row, names }: { selector: string; row: string; names: string[] | null }) => {
  const faults: string[] = []
  const spans = [...document.querySelectorAll(selector)] as HTMLElement[]
  const textOf = (e: HTMLElement) => {
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) if ((n as Text).data.trim() !== '') return n as Text
    return null
  }
  const read = (span: HTMLElement) => {
    const node = textOf(span)
    if (!node) return
    const text = node.data
    for (const m of text.matchAll(/[^\s-]+-?/g)) {
      const range = document.createRange()
      range.setStart(node, m.index)
      range.setEnd(node, m.index + m[0].length)
      const lines = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)))
      if (lines.size > 1) faults.push(`"${text}": the word "${m[0]}" stands on ${lines.size} lines`)
    }
    const box = span.closest(row)?.getBoundingClientRect()
    const range = document.createRange()
    range.selectNodeContents(node)
    const right = Math.max(...[...range.getClientRects()].map((r) => r.right))
    if (box && right > box.right + 1) faults.push(`"${text}" stands ${Math.round(right - box.right)} px past its row`)
  }
  if (!names) spans.forEach(read)
  else {
    const some = spans.slice(0, 4)
    for (let i = 0; i < names.length; i += some.length) {
      const own = some.map((s) => textOf(s)?.data ?? '')
      some.forEach((s, k) => {
        const node = textOf(s)
        if (node) node.data = names[(i + k) % names.length]
      })
      some.forEach(read)
      some.forEach((s, k) => {
        const node = textOf(s)
        if (node) node.data = own[k]
      })
    }
  }
  return { count: spans.length, faults: [...new Set(faults)] }
}

async function open(page: Page, route: string) {
  test.setTimeout(480_000)
  await page.goto(route)
  await ready(page)
  await page.evaluate(() => document.fonts.ready)
}

/** The lines a locator's own words stand on. */
const linesOf = (el: Locator) =>
  el.evaluate((e) => {
    const range = document.createRange()
    range.selectNodeContents(e)
    return new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size
  })

for (const locale of LOCALES) {
  const ko = locale === 'ko-KR'

  test.describe(`small screens — ${locale} at 320×640`, () => {
    test.use({ locale, viewport: { width: 320, height: 640 } })

    test('no hull, city or good is turned inside a word in a card list', async ({ page }) => {
      // the Codex's hulls
      await open(page, 'compendium')
      await page.locator('[data-testid="codex"] [role="tablist"] [role="tab"]').nth(1).click()
      await expect(page.getByTestId('ship-tile').first()).toBeVisible({ timeout: 120_000 })
      const hulls = await page.evaluate(READ_NAMES, { selector: '[data-testid="ship-tile"] [data-row-cell="label"]', row: '[data-testid="ship-tile"]', names: null })
      expect(hulls.count, 'the Codex lists too few hulls').toBeGreaterThan(50)
      expect(hulls.faults, `${locale}: a hull's name is broken`).toEqual([])

      // Stats: every city
      await open(page, 'stats')
      // Cities: the third face up front since 2026-11-23 (the visual overhaul's slice 2, X5)
      await page.locator('[data-testid="stats"] [role="tablist"] [role="tab"]').nth(2).click()
      await expect(page.getByTestId('stats-city-open').first()).toBeVisible({ timeout: 120_000 })
      await page.getByTestId('stats-cities-show-all').click()
      await page.waitForTimeout(400)
      const cities = await page.evaluate(READ_NAMES, { selector: '[data-testid="stats-city-name"]', row: '[data-testid="stats-city-open"]', names: null })
      expect(cities.count, 'Stats lists too few cities').toBeGreaterThan(100)
      expect(cities.faults, `${locale}: a city's name is broken`).toEqual([])

      // a city's page: its goods, and the longest goods names the world has
      await page.getByTestId('stats-city-open').first().click()
      await expect(page.getByTestId('stats-city-good').first()).toBeVisible({ timeout: 120_000 })
      await settled(page.getByTestId('stats-city-page'))
      for (const names of [null, longestGoods(ko)]) {
        const goods = await page.evaluate(READ_NAMES, { selector: '[data-testid="stats-city-good-name"]', row: '[data-testid="stats-city-good"]', names })
        expect(goods.count, 'the city page lists no good').toBeGreaterThan(0)
        expect(goods.faults, `${locale}: a good's name is broken on a city's page${names ? ' (the longest names put in)' : ''}`).toEqual([])
      }
    })

    test('a sentence of the History page turns between words', async ({ page }) => {
      await open(page, 'ledger')
      await expect(page.getByTestId('ledger-row').first()).toBeVisible({ timeout: 120_000 })
      const read = await page.evaluate(READ_NAMES, { selector: '[data-testid="ledger-row"] [data-row-cell="label"]', row: '[data-testid="ledger-row"]', names: null })
      expect(read.count, 'the History page has no entry').toBeGreaterThan(0)
      // READ_NAMES lets a word turn after its own hyphen; a sentence's word here is whatever stands between two spaces
      expect(read.faults, `${locale}: a History sentence is turned inside a word`).toEqual([])
    })

    test("a page's large title never stands over the page's content", async ({ page }) => {
      await open(page, 'city')
      await expect(page.getByTestId('city-building-grid')).toBeVisible({ timeout: 120_000 })
      for (const top of [20, 40, 60]) {
        const over = await page.evaluate((y) => {
          const sheet = document.querySelector('[data-testid="city-page"]')!.closest('[data-sheet]') ?? document.querySelector('[data-sheet]')!
          sheet.scrollTop = y
          const header = sheet.querySelector('[data-testid="sheet-header"]')!
          const title = header.querySelector('[data-testid="sheet-title"]')!.getBoundingClientRect()
          const tiles = [...document.querySelectorAll('[data-testid="city-building-grid"] button')].map((b) => b.getBoundingClientRect())
          const hit = tiles.some((r) => r.top < title.bottom - 1 && r.bottom > title.top + 1 && r.left < title.right && r.right > title.left)
          return { at: sheet.scrollTop, hit }
        }, top)
        // nothing pins since 2026-12-03 (Sheet.tsx): the title goes up with the page, so it may never stand over the tiles
        expect(over.hit, `${locale}: scrolled ${over.at} px, the title stands over a building tile`).toBe(false)
      }
    })

    if (!TRADE_ON_DESK) test("the HQ Market's buy button is one line", async ({ page }) => {
      // X1 (src/live/tradeOnDesk.ts): the HQ Market's tray is not reached while TRADE_ON_DESK stands (its Buy opens the Trade desk)
      await open(page, 'city')
      await page.getByTestId('city-building-market').click()
      const panel = page.getByTestId('city-face-panel')
      await expect(panel).toHaveAttribute('data-building', 'market')
      await settled(panel)
      await panel.locator('[data-testid="trade-buy"]:not([disabled])').first().click()
      const send = panel.getByTestId('trade-tray-send')
      await expect(send).toBeVisible({ timeout: 60_000 })
      await expect(send).toHaveText(/\d/)
      expect(await linesOf(send), `${locale}: the buy button's words stand on more than one line`).toBe(1)
      const edge = (await panel.boundingBox())!
      for (const id of ['trade-tray-send', 'trade-tray-stage']) {
        const b = await panel.getByTestId(id).boundingBox()
        if (b) expect(b.x + b.width, `${locale}: ${id} stands past the panel`).toBeLessThanOrEqual(edge.x + edge.width + 1)
      }
    })
  })

  for (const glass of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ] as const) {
    test.describe(`small screens — ${locale} at ${glass.width}×${glass.height}`, () => {
      test.use({ locale, viewport: glass })

      test("a good's head is the same two lines on every good", async ({ page }) => {
        await open(page, 'command')
        await expect(page.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 120_000 })
        const faults = await page.evaluate(() =>
          ([...document.querySelectorAll('[data-testid="desk-trade"] [data-testid="trade-good"]')] as HTMLElement[]).flatMap((card) => {
            const good = card.getAttribute('data-good')
            const nameEl = card.querySelector('b')
            const priceEl = card.querySelector('b + span') as HTMLElement | null
            const out: string[] = []
            if (!nameEl || !priceEl) return [`${good}: no name or no price line`]
            const name = nameEl.getBoundingClientRect()
            const a = priceEl.getBoundingClientRect()
            if (a.top < name.bottom - 1) out.push(`${good}: the price stands beside the name, not under it`)
            const range = document.createRange()
            range.selectNodeContents(priceEl)
            if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size !== 1) out.push(`${good}: the price stands on two lines`)
            return out
          }),
        )
        expect(faults, `${locale} @${glass.width}: a good's head is out of step`).toEqual([])

        if (glass.width < 1024) return
        // (4) the wide desk's right column: the bill from arrival, one bill whichever crate is pressed; the ship once, in the Orders fold
        const right = page.getByTestId('desk-pane-ticket')
        await expect(right.getByTestId('good-detail'), 'the right column is empty on arrival').toBeVisible({ timeout: 60_000 })
        await page.locator('[data-testid="trade-good"][data-buy]:not([data-on])').first().click()
        await expect(page.getByTestId('good-detail')).toHaveCount(1)
        await expect(right.getByTestId('good-detail')).toBeVisible()
        await page.getByTestId('command-queue').click()
        await expect(page.getByTestId('command-queue-page')).toBeVisible()
        await expect(page.getByTestId('buy-ship'), 'two ship blocks on one screen').toHaveCount(1)
      })
    })
  }
}

for (const locale of LOCALES) {
  for (const glass of [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
  ] as const) {
    test.describe(`small screens — ${locale} at ${glass.width}×${glass.height}`, () => {
      test.use({ locale, viewport: glass })

      test("no column of the Trade desk scrolls by itself, the goods never scroll sideways, and the page reaches the last crate", async ({ page }) => {
        await open(page, 'command')
        await expect(page.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 120_000 })
        const right = page.getByTestId('desk-pane-ticket')
        await expect(right.getByTestId('good-detail')).toBeVisible({ timeout: 60_000 })
        // the bill prints no "No cargo." and no cargo rows
        await expect(right.getByTestId('buy-ship-cargo')).toHaveCount(0)
        await expect(right.getByText('No cargo.', { exact: true })).toHaveCount(0)

        // PLANTED, so the proof does not depend on which sale the world shows: one that fits, and the worst
        const names = Object.keys(KO_PORTS)
        const pool = locale === 'ko-KR' ? names.map((n) => KO_PORTS[n]) : names
        const longest = [...pool].sort((a, b) => b.length - a.length).slice(0, 4)
        const sale = (city: string[], profit: string, time: string) =>
          page.evaluate(([c, pr, tm]) => {
            let n = 0
            document.querySelectorAll('[data-testid="trade-board"] [data-testid="trade-good"] [data-testid="trade-good-sale"]').forEach((line, i) => {
              const spans = line.querySelectorAll(':scope > span')
              if (spans[0]) spans[0].textContent = (c as string[])[i % (c as string[]).length]
              const p = line.querySelector(':scope > b')
              if (p) p.textContent = pr as string
              if (spans[1]) spans[1].textContent = tm as string
              n++
            })
            return n
          }, [city, profit, time] as const)
        const columns = () =>
          page.evaluate(() =>
            ['desk-pane-list', 'trade-board', 'desk-pane-ticket'].map((id) => {
              const e = document.querySelector(`[data-testid="${id}"]`) as HTMLElement
              const scrollers = [e, ...e.querySelectorAll('*')].filter(
                (x) => x instanceof HTMLElement && /(auto|scroll)/.test(getComputedStyle(x).overflowY) && x.scrollHeight > x.clientHeight + 1,
              ).length
              return { id, scrollers, scrollW: e.scrollWidth, clientW: e.clientWidth }
            }),
          )
        for (const plant of [
          { label: 'the case that fits (one short city line each)', args: [['Cork'], '+9', '1m'] as const },
          { label: 'the worst case (the longest city names, the longest hours and profit)', args: [longest, '+99,999', locale === 'ko-KR' ? '12시간59분' : '12h59m'] as const },
        ]) {
          const planted = await sale(plant.args[0] as string[], plant.args[1], plant.args[2])
          expect(planted, `${plant.label}: no crate has a best sale to plant in`).toBeGreaterThanOrEqual(4)
          await page.waitForTimeout(500)
          for (const c of await columns()) {
            expect(c.scrollers, `${locale} @${glass.width}: ${c.id} scrolls by itself, ${plant.label}`).toBe(0)
            expect(c.scrollW, `${locale} @${glass.width}: ${c.id} scrolls sideways, ${plant.label}`).toBeLessThanOrEqual(c.clientW + 1)
          }
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `the page scrolls sideways, ${plant.label}`).toBe(true)
          // the page (desk-trade) is the scroller: at its end, the last crate stands whole on the glass
          const at = await page.evaluate(() => {
            const el = document.querySelector('[data-testid="desk-trade"]') as HTMLElement
            el.scrollTop = el.scrollHeight
            const pane = el.getBoundingClientRect()
            const last = [...document.querySelectorAll('[data-testid="trade-board"] [data-testid="trade-good"]')].at(-1)!.getBoundingClientRect()
            return { top: pane.top, bottom: pane.bottom, lastTop: last.top, lastBottom: last.bottom }
          })
          expect(at.lastTop, `${plant.label}: the last crate is above the page`).toBeGreaterThanOrEqual(at.top - 1)
          expect(at.lastBottom, `${plant.label}: the last crate cannot be reached`).toBeLessThanOrEqual(at.bottom + 1)
          await page.evaluate(() => {
            ;(document.querySelector('[data-testid="desk-trade"]') as HTMLElement).scrollTop = 0
          })
        }
      })
    })
  }
}
