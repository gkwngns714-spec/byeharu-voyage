import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { SECOND_FLEET, SECOND_FLEET_SQL } from './twoFleets.fixture'
import { findIn, findRank, foldName } from '../src/app/findModel'
import { shown } from '../src/app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════
// OWNER ROW 406, LEG 6 "FIND, SORT, REMEMBER" (docs/design/ux-convenience-2026-12-07/PLAN.md)
// ═══════════════════════════════════════════════════════════════════════════════
// On the lit HQ world with a second fleet, on a phone (390×844) and a desk (1440×900):
//   M0  THE MATCH (pure): names only, no case, no marks; a name that starts with what was typed first.
//   S1  ONE SEARCH, FROM THE BAR: the bar's button opens it on any screen; cities, goods and fleets answer in one box; nothing
//       scrolls sideways, no text under 13 px, every name whole.
//   S2  A RESULT LANDS ON THE THING: a city on the Map; a fleet on her page in Fleets (and Back closes it, the tab stays); a good
//       the market sells on its bill in Trade; a good it does not sell on its Prices (Stats > Markets, its tray open).
//   O1  SORT CHIPS on Trade's goods, Fleets and Stats > Markets: they wrap, the lit one is the order, and the order is hers.
//   R1  REMEMBERED ACROSS A RELOAD: each sort, the fleet in hand (in a tab with no selection of its own), a tab's scroll.
//   K1  THE KEYS: 1 to 6 are the nav's cells, `/` opens the search (and is only a letter inside a box), Escape closes the thing
//       opened last, Enter presses the bill's one button.
//   W1  A WAIT MOVES AND STANDS STILL UNDER REDUCED MOTION.
// Nothing here compares a price with a number: only words, boxes, order, and a figure with its neighbour.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

const SHOTS = 'test-results/ux-leg6'
const BUYABLE = '[data-testid="trade-good"][data-buy]'

async function world(page: Page, to: string) {
  await serveHqLit(page, { jobs: true, also: { name: 'two-fleets', sql: SECOND_FLEET_SQL } })
  await page.goto(to)
  await ready(page)
}

async function openFind(page: Page) {
  await page.getByTestId('find-open').click()
  await expect(page.getByTestId('find')).toBeVisible()
  await expect(page.getByTestId('find-box')).toBeFocused()
  // it slides in from the right: measured once it stands
  await page.getByTestId('find').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
}

const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)

/** Every piece of text inside `testid` is 13 px or more, and no box of it is wider than the glass or scrolls sideways. */
async function soundBox(page: Page, testid: string) {
  const faults = await page.getByTestId(testid).evaluate((root) => {
    const out: string[] = []
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement
      if (!el || !n.textContent?.trim() || el.getClientRects().length === 0) continue
      const px = parseFloat(getComputedStyle(el).fontSize)
      if (px < 13) out.push(`"${n.textContent.trim().slice(0, 30)}" is ${px}px`)
    }
    for (const el of [root, ...root.querySelectorAll<HTMLElement>('*')]) {
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible' && getComputedStyle(el).overflowX !== 'hidden') out.push(`<${el.tagName.toLowerCase()}> scrolls sideways`)
      if (el.getBoundingClientRect().right > window.innerWidth + 1) out.push(`<${el.tagName.toLowerCase()}> runs off the glass`)
    }
    return out
  })
  expect(faults, `${testid}: ${faults.join('; ')}`).toEqual([])
}

/** The chips of a sort row stand on the glass, wrapped: none runs past the row, the row past the glass. */
async function chipsWrap(page: Page, testid: string) {
  const ok = await page.getByTestId(testid).evaluate((row) => {
    const r = row.getBoundingClientRect()
    return row.scrollWidth <= row.clientWidth + 1 && r.right <= window.innerWidth + 1 && [...row.children].every((c) => c.getBoundingClientRect().right <= r.right + 1 && c.getBoundingClientRect().height >= 44)
  })
  expect(ok, `${testid}: a chip runs off its row, or is under 44 px`).toBe(true)
}

test('M0 (pure): the match', () => {
  expect(foldName('  São   Tomé ')).toBe('sao tome')
  expect(findRank('Lisbon', 'lisbon')).toBe(0)
  expect(findRank('Lisbon', 'lis')).toBe(1)
  expect(findRank('Black pepper', 'pep')).toBe(2)
  expect(findRank('Lisbon', 'sbo')).toBe(3)
  expect(findRank('Lisbon', 'x')).toBeNull()
  const things = ['Porto', 'Oporto wine', 'Port Royal', 'Newport', 'Salt'].map((name) => ({ key: name, name }))
  // starts with it (by name), then a later word, then holds it
  expect(findIn(things, 'POR').map((t) => t.name)).toEqual(['Port Royal', 'Porto', 'Newport', 'Oporto wine'])
  expect(findIn(things, '   ')).toEqual([])
  expect(findIn(things, 'o', 2)).toHaveLength(2)
})

for (const size of SIZES) {
  const tag = `${size.width}`
  test.describe(`Leg 6 at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('S1, S2: one search from the bar, and each result lands on the thing', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await world(page, 'command')
      const board = page.getByTestId('desk-trade')
      await expect(board.locator(BUYABLE).first()).toBeVisible({ timeout: 120_000 })
      const sold = await board.locator(BUYABLE).first().evaluate((e) => ({ code: e.getAttribute('data-good')!, name: e.querySelector('[data-testid="trade-good-name"]')?.textContent ?? '' }))
      expect(sold.name.length).toBeGreaterThan(1)

      // S1: the button is in the bar, 44 px, and the date and the purse are still in it
      const button = page.getByTestId('top-bar').getByTestId('find-open')
      const box = await button.boundingBox()
      expect(box!.width).toBeGreaterThanOrEqual(44)
      expect(box!.height).toBeGreaterThanOrEqual(44)
      await expect(page.getByTestId('purse')).toBeVisible()
      await expect(page.getByTestId('bar-date')).toBeVisible()
      await openFind(page)
      // nothing typed: her fleets stand ready
      await expect(page.getByTestId('find-fleet')).toHaveCount(2)
      await page.getByTestId('find-box').fill('li')
      await expect(page.getByTestId('find-city').first()).toBeVisible()
      await soundBox(page, 'find')
      expect(await noSideways(page), 'the search scrolls the page sideways').toBe(true)
      await page.screenshot({ path: `${SHOTS}/search-${tag}.png` })
      await page.getByTestId('find-box').fill('zzzzqq')
      await expect(page.getByTestId('find-none')).toHaveText('Nothing found')

      // S2 a city: the Map, on that city
      await page.getByTestId('find-box').fill('lisb')
      const city = page.getByTestId('find-city').first()
      await expect(city).toContainText('Lisb')
      await expect(city).toContainText('Map')
      const cityCode = await city.getAttribute('data-key')
      await city.click()
      await expect(page).toHaveURL(/\/map$/)
      await expect(page.getByTestId('find')).toHaveCount(0)
      await expect(page.locator(`[data-testid="map-detail-tray"], [data-port="${cityCode}"]`).first()).toBeVisible({ timeout: 120_000 })
      await page.screenshot({ path: `${SHOTS}/search-city-lands-${tag}.png` })

      // S2 a fleet: her page in Fleets; Back closes it and the tab stays
      await openFind(page)
      await page.getByTestId('find-box').fill(SECOND_FLEET.slice(0, 4).toLowerCase())
      const fleet = page.getByTestId('find-fleet').first()
      await expect(fleet).toContainText(SECOND_FLEET)
      const fleetId = await fleet.getAttribute('data-key')
      // Enter in the box takes the first answer
      await page.getByTestId('find-box').press('Enter')
      await expect(page).toHaveURL(/\/fleets$/, { timeout: 60_000 })
      await expect(page.getByTestId('fleet-page')).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('fleet-page').getByTestId('detail-title')).toHaveText(SECOND_FLEET)
      await page.screenshot({ path: `${SHOTS}/search-fleet-lands-${tag}.png` })
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('fleet-page')).toHaveCount(0)
      await expect(page).toHaveURL(/\/fleets$/)
      // she is the fleet in hand now
      expect(await page.evaluate(() => localStorage.getItem('byeharu-voyage.fleet.v1'))).toBe(fleetId)

      // S2 a good the market sells: Trade, its bill (the first fleet is the one that lies where the board was read)
      await page.getByTestId('nav-bar').getByTestId('nav-cell-/command').click()
      await expect(board.locator(BUYABLE).first()).toBeVisible({ timeout: 120_000 })
      await page.getByTestId('nav-bar').getByTestId('nav-cell-/fleets').click()
      await openFind(page)
      await page.getByTestId('find-box').fill(sold.name)
      const good = page.locator(`[data-testid="find-good"][data-key="${sold.code}"]`)
      await expect(good).toHaveAttribute('data-lands', 'trade')
      await expect(good).toContainText('Trade')
      await good.click()
      await expect(page).toHaveURL(/\/command$/)
      await expect(page.getByTestId('good-detail')).toHaveAttribute('data-good', sold.code, { timeout: 120_000 })
      await page.screenshot({ path: `${SHOTS}/search-good-lands-trade-${tag}.png` })

      // S2 a good it does not sell: its Prices, on Stats > Markets (while the launch list shows Stats: src/app/launchList.ts, owner row 410)
      if (!shown('stats')) return
      await openFind(page)
      let far: string | null = null
      for (const letters of ['a', 'e', 'o', 'i', 's']) {
        await page.getByTestId('find-box').fill(letters)
        const prices = page.locator('[data-testid="find-good"][data-lands="prices"]')
        if ((await prices.count()) > 0) {
          far = await prices.first().getAttribute('data-key')
          await expect(prices.first()).toContainText('Prices')
          await prices.first().click()
          break
        }
      }
      expect(far, 'no good in the world that this market does not sell').not.toBeNull()
      await expect(page).toHaveURL(/\/stats\?face=markets&good=/)
      await expect(page.getByTestId('stats-good-tray')).toHaveAttribute('data-good', far!, { timeout: 120_000 })
      await page.screenshot({ path: `${SHOTS}/search-good-lands-prices-${tag}.png` })
      await page.getByTestId('stats-good-tray').getByTestId('tray-close').click()
      await expect(page.getByTestId('stats-good-tray')).toHaveCount(0)
      await expect(page).toHaveURL(/\/stats\?face=markets$/)
      expect(await noSideways(page)).toBe(true)
    })

    test('O1, R1: sort chips on Trade, Fleets and Markets, and what is remembered across a reload', async ({ page, request, baseURL }) => {
      test.setTimeout(900_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await world(page, 'command')
      const board = page.getByTestId('desk-trade')
      const goods = board.locator(BUYABLE)
      await expect(goods.first()).toBeVisible({ timeout: 120_000 })
      const names = () => board.getByTestId('trade-good').evaluateAll((els) => els.filter((e) => e.hasAttribute('data-buy')).map((e) => e.querySelector('[data-testid="trade-good-name"]')?.textContent ?? e.querySelector('[data-name]')?.textContent ?? ''))
      const sorted = (list: string[]) => [...list].sort((a, b) => a.localeCompare(b))

      // TRADE: the cheapest against its usual first, as the Buy face stood (owner row 406, Leg 1: "Good buys" first); by name; what pays
      // first (each good's best sale from here, the paying ones first, the most first)
      const shares = () => goods.evaluateAll((els) => els.map((e) => Number(e.querySelector('[data-testid="usual-pct"]')?.getAttribute('data-share') ?? 'NaN')))
      const profits = () =>
        goods.evaluateAll((els) =>
          els.map((e) => {
            const won = e.querySelector('[data-testid="trade-good-sale"] .text-success')
            return won ? Number((won.textContent ?? '').replace(/[^0-9.]/g, '')) : null
          }),
        )
      const sort = page.getByTestId('trade-sort')
      await expect(sort).toHaveAttribute('data-sort', 'cheap')
      // the Profit chip is an answer, hidden at launch (UX plan s.6 and s.7: sort chips go): the sorts left are Cheap and Name
      if (shown('answers')) await expect(sort.getByTestId('sort-pay')).toHaveText('Profit')
      else await expect(sort.getByTestId('sort-pay')).toHaveCount(0)
      await expect(sort.getByTestId('sort-cheap')).toHaveText('Cheap')
      await chipsWrap(page, 'trade-sort')
      await expect.poll(async () => { const p = (await shares()).filter((v) => !Number.isNaN(v)); return p.every((v, i) => i === 0 || p[i - 1] <= v) }, { timeout: 30_000 }).toBe(true)
      await sort.getByTestId('sort-name').click()
      await expect(sort.getByTestId('sort-name')).toHaveAttribute('aria-pressed', 'true')
      await expect.poll(async () => JSON.stringify(await names()) === JSON.stringify(sorted(await names())), { timeout: 30_000 }).toBe(true)
      expect((await names()).length).toBeGreaterThan(2)
      if (shown('answers')) await sort.getByTestId('sort-pay').click()
      if (shown('answers')) await expect
        .poll(
          async () => {
            const p = await profits()
            const paid = p.filter((v): v is number => v !== null)
            const first = p.slice(0, paid.length).every((v) => v !== null)
            return first && paid.every((v, i) => i === 0 || paid[i - 1] >= v)
          },
          { timeout: 60_000 },
        )
        .toBe(true)
      await page.screenshot({ path: `${SHOTS}/sort-trade-${tag}.png` })
      expect(await noSideways(page)).toBe(true)

      // THE FLEET IN HAND: the second fleet chosen here
      const head = page.getByTestId('fleet-head').first()
      const firstId = await head.getAttribute('data-fleet')
      await head.click()
      await page.getByTestId('fleet-strip').getByTestId('fleet-row').filter({ hasText: SECOND_FLEET }).click()
      await expect(page.getByTestId('fleet-head').first()).not.toHaveAttribute('data-fleet', firstId!)
      const secondId = await page.getByTestId('fleet-head').first().getAttribute('data-fleet')

      // R1: a reload in a tab with no selection of its own (a new tab: the session's draft is gone) starts on her, and on the sort
      await page.evaluate(() => sessionStorage.removeItem('byeharu-voyage.draft.v1'))
      await page.reload()
      await ready(page)
      await expect(page.getByTestId('fleet-head').first()).toHaveAttribute('data-fleet', secondId!, { timeout: 120_000 })
      await expect(page.getByTestId('trade-sort')).toHaveAttribute('data-sort', shown('answers') ? 'pay' : 'name', { timeout: 120_000 })

      // FLEETS: idle first as it stood; by name; kept across a reload
      await page.getByTestId('nav-bar').getByTestId('nav-cell-/fleets').click()
      const fsort = page.getByTestId('fleets-sort')
      await expect(fsort).toHaveAttribute('data-sort', 'idle', { timeout: 120_000 })
      await chipsWrap(page, 'fleets-sort')
      const fleetNames = () => page.getByTestId('fleet-card').evaluateAll((els) => els.map((e) => e.getAttribute('data-fleet-name') ?? ''))
      const before = await fleetNames()
      expect(before).toHaveLength(2)
      await fsort.getByTestId('sort-name').click()
      await expect.poll(async () => JSON.stringify(await fleetNames())).toBe(JSON.stringify(sorted(before)))
      await fsort.getByTestId('sort-place').click()
      await expect(fsort).toHaveAttribute('data-sort', 'place')
      await page.screenshot({ path: `${SHOTS}/sort-fleets-${tag}.png` })
      await page.reload()
      await ready(page)
      await expect(page.getByTestId('fleets-sort')).toHaveAttribute('data-sort', 'place', { timeout: 120_000 })
      await soundBox(page, 'fleets-sort')

      // Stats > Markets, while the launch list shows Stats (src/app/launchList.ts, owner row 410)
      if (shown('stats')) {
        // MARKETS: chips where the picker stood; by name; kept across a reload
        await page.goto('stats?face=markets')
        await ready(page)
        const msort = page.getByTestId('stats-markets-sort')
        await expect(msort).toBeVisible({ timeout: 120_000 })
        await expect(msort).toHaveAttribute('data-sort', 'movers')
        await chipsWrap(page, 'stats-markets-sort')
        await msort.getByTestId('sort-name').click()
        const marketNames = () => page.getByTestId('stats-good').evaluateAll((els) => els.map((e) => e.querySelector('.text-ink')?.textContent ?? ''))
        await expect(page.getByTestId('stats-good').first()).toBeVisible({ timeout: 120_000 })
        await expect.poll(async () => JSON.stringify(await marketNames()) === JSON.stringify(sorted(await marketNames())), { timeout: 30_000 }).toBe(true)
        await msort.scrollIntoViewIfNeeded()
        await page.screenshot({ path: `${SHOTS}/sort-markets-${tag}.png` })
        await page.reload()
        await ready(page)
        await expect(page.getByTestId('stats-markets-sort').getByTestId('sort-name')).toHaveAttribute('aria-pressed', 'true', { timeout: 120_000 })
        expect(await noSideways(page)).toBe(true)
      }

      // R1: A TAB'S SCROLL outlasts a reload (the Codex: a long page on both glasses), while the launch list shows the Codex
      if (!shown('codex')) return
      await page.goto('compendium')
      await ready(page)
      const scroller = page.locator('main .bv-scroll').first()
      await expect.poll(() => scroller.evaluate((e) => e.scrollHeight - e.clientHeight), { timeout: 120_000 }).toBeGreaterThan(400)
      await scroller.evaluate((e) => { e.scrollTop = 320 })
      await page.reload()
      await ready(page)
      await expect.poll(() => page.locator('main .bv-scroll').first().evaluate((e) => Math.round(e.scrollTop)), { timeout: 60_000 }).toBe(320)
    })

    test('K1, W1: the keys, and a wait that moves', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await world(page, 'command')
      await expect(page.getByTestId('desk-trade').locator(BUYABLE).first()).toBeVisible({ timeout: 120_000 })

      // W1: the placeholder moves; under reduced motion it stands still
      const wait = await page.evaluate(() => {
        const el = document.createElement('div')
        el.className = 'bv-wait'
        document.body.appendChild(el)
        const name = getComputedStyle(el).animationName
        el.remove()
        return name
      })
      expect(wait).toBe('bv-wait')
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const still = await page.evaluate(() => {
        const el = document.createElement('div')
        el.className = 'bv-wait'
        document.body.appendChild(el)
        const name = getComputedStyle(el).animationName
        el.remove()
        return name
      })
      expect(still).toBe('none')
      await page.emulateMedia({ reducedMotion: 'no-preference' })

      // K1: 1 to 6 are the nav's cells as they stand
      const cells = await page.getByTestId('nav-bar').locator('[data-testid^="nav-cell-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!.replace('nav-cell-', '')))
      // (the Cargo tab, #962, stands third)
      expect(cells.slice(0, 4)).toEqual(['/city', '/command', '/cargo', '/fleets'])
      await page.keyboard.press('3')
      await expect(page).toHaveURL(/\/cargo$/)
      // the Cargo tab's sort chips (S: the dearest first, by name), the same chips as Trade's and Fleets'
      const csort = page.getByTestId('cargo-sort')
      await expect(csort).toHaveAttribute('data-sort', 'value', { timeout: 120_000 })
      await csort.getByTestId('sort-name').click()
      await expect(csort).toHaveAttribute('data-sort', 'name')
      await csort.getByTestId('sort-value').click()
      await expect(csort).toHaveAttribute('data-sort', 'value')
      await page.keyboard.press('4')
      await expect(page).toHaveURL(/\/fleets$/)
      await page.keyboard.press('1')
      await expect(page).toHaveURL(/\/city/)
      await ready(page)
      // HQ stands outside the shell and has the same keys and the same search
      await expect(page.getByTestId('find-open')).toBeVisible({ timeout: 120_000 })
      await page.keyboard.press('2')
      await expect(page).toHaveURL(/\/command$/)
      // the tabs' own frame is up (HQ's is taken down a moment after the address moves)
      await expect(page.getByTestId('desk-trade')).toBeVisible({ timeout: 120_000 })
      await expect(page.getByTestId('city-screen')).toHaveCount(0)
      // the Menu is a cell too: its key opens it, Escape closes it
      const menu = cells.indexOf('cabin')
      expect(menu).toBeGreaterThan(3)
      if (menu < 6) {
        await page.keyboard.press(String(menu + 1))
        await expect(page.getByTestId('nav-group-panel')).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(page.getByTestId('nav-group-panel')).toHaveCount(0)
      }

      // `/` opens the search; inside its box a digit and a slash are letters; Escape closes it and the tab stays
      await page.keyboard.press('/')
      await expect(page.getByTestId('find')).toBeVisible()
      await expect(page.getByTestId('find-box')).toBeFocused()
      await expect(page.getByTestId('find-box')).toHaveValue('')
      await page.keyboard.type('3/')
      await expect(page.getByTestId('find-box')).toHaveValue('3/')
      await expect(page).toHaveURL(/\/command$/)
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('find')).toHaveCount(0)
      await expect(page).toHaveURL(/\/command$/)
      // the browser's Back closes it too (the last thing opened), and leaves the tab
      await page.keyboard.press('/')
      await expect(page.getByTestId('find')).toBeVisible()
      await page.goBack()
      await expect(page.getByTestId('find')).toHaveCount(0)
      await expect(page).toHaveURL(/\/command$/)

      // Enter confirms the bill: a count typed, Enter tidies it, Enter again buys
      const good = page.getByTestId('desk-trade').locator(BUYABLE).first()
      await good.evaluate((e) => e.scrollIntoView({ block: 'start' }))
      if ((await good.getAttribute('data-on')) === null) await good.click()
      const bill = page.getByTestId('good-detail')
      await expect(bill).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('trade-act')).toBeEnabled({ timeout: 60_000 })
      const figure = bill.getByTestId('stepper-figure')
      await figure.click()
      await figure.fill('3')
      await figure.press('Enter')
      await expect(figure).not.toBeFocused()
      await page.waitForTimeout(2500)
      await expect(page.getByTestId('trade-act')).toBeEnabled({ timeout: 60_000 })
      await page.screenshot({ path: `${SHOTS}/keys-bill-before-enter-${tag}.png` })
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('trade-toast')).toBeVisible({ timeout: 60_000 })
      await page.screenshot({ path: `${SHOTS}/keys-enter-confirmed-${tag}.png` })
    })
  })
}
