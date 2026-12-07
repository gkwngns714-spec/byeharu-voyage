import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { openHqSheet } from './desk.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { buyHere, findCarry, sailAndSell } from './deskMap.fixture'

// ═══════════════════════════════════════════════════════════════════════════════
// THE REPORT IS A VOYAGE LOG (0561; owner row 405, 2026-12-07: "also for report, i don't want statistics, save it for statistics. I
// want report - like a log, where it went, when it arrived, what bought, what sold in bundle."). A new company buys at Lisbon, sails
// and sells; then HQ's Report, on a served build, phone and desktop:
//   · one entry a stop, newest first, under its day: the arrival (the fleet, the harbour, the clock and "ago") over the start;
//   · bundled under the arrival what was sold there (units × price each, the total, the profit) and the stop's other money in one line;
//     under the start what was bought there;
//   · no statistics on it (no spans, no total, no sections): those are Stats > Me's;
//   · the owner's laws: no text under 13 px, no name cut short, no "—", nothing sideways, and nothing moves by itself.
// ═══════════════════════════════════════════════════════════════════════════════

test.use({ locale: 'en-US', deviceScaleFactor: 2 })

const SIZES = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const

for (const size of SIZES) {
  test.describe(`the voyage log at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('a trip is two entries: the arrival with its sale bundled, over the start with its buy', async ({ page, request, baseURL }, info) => {
      test.setTimeout(LANDING_TEST_TIMEOUT_MS)
      test.skip(
        !(await reachable(request, baseURL ?? '')),
        `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
      )
      await page.goto('command')
      await ready(page)
      const { code, city } = await findCarry(page)
      await buyHere(page, code)
      await sailAndSell(page, code, city)
      // she waits on another tab, where the arrival card has its Next (on Trade itself it has only Close)
      await page.goto('fleets')
      await ready(page)
      await arrivalCard(page, `the voyage log at ${size.width}×${size.height}`)
      await page.getByTestId('arrival-next').click()
      await expect(page.getByTestId('arrival-card')).toHaveCount(0)

      await openHqSheet(page, 'report')
      const log = page.getByTestId('report-log')
      await expect(log).toBeVisible({ timeout: 60_000 })
      const stops = log.getByTestId('log-stop')
      await expect(stops).toHaveCount(2, { timeout: 60_000 })

      // NO STATISTICS HERE
      for (const id of ['report-spans', 'report-total', 'report-sections', 'report-places', 'report-bars'])
        await expect(page.getByTestId(id), `${id} is still on the Report`).toHaveCount(0)

      // THE DAY, ONCE
      await expect(log.getByTestId('log-day')).toHaveCount(1)
      await expect(log.getByTestId('log-day')).toContainText(/\d{4}/)

      // THE ARRIVAL, NEWEST FIRST: the harbour she sailed for, her clock and how long ago, the sale bundled
      const arrival = stops.nth(0)
      await expect(arrival.locator('[data-kind]')).toHaveAttribute('data-kind', 'arrival')
      await expect(arrival.getByTestId('log-port')).toHaveText(/\S/)
      await expect(arrival).toContainText('from Lisbon')
      await expect(arrival.getByTestId('log-when')).toContainText(/\d{2}:\d{2}/)
      await expect(arrival.getByTestId('log-when')).toContainText(/just now|ago/)
      const sold = arrival.getByTestId('log-sold')
      await expect(sold).toHaveCount(1)
      await expect(sold).toContainText(/^Sold/)
      await expect(sold).toContainText(/\d+ × [\d,.]+/)
      await expect(sold.locator('[data-log-total]')).toContainText(/\d/)
      await expect(sold.locator('[data-log-profit]')).toContainText(/Profit\s*[+−-]?[\d,]+/)
      await expect(arrival.getByTestId('log-bought')).toHaveCount(0)
      // the stop's other money is ONE line when there is any (a sale at a loss pays no profit tax; a world with free docks asks no fee)
      const money = arrival.getByTestId('log-money')
      expect(await money.count()).toBeLessThanOrEqual(1)
      if (await money.count()) await expect(money).toContainText(/[A-Za-z]+ [+−-]?[\d,]+/)

      // THE START UNDER IT: what was bought before she sailed
      const start = stops.nth(1)
      await expect(start.locator('[data-kind]')).toHaveAttribute('data-kind', 'start')
      await expect(start.getByTestId('log-port')).toHaveText('Lisbon')
      const bought = start.getByTestId('log-bought')
      await expect(bought).toHaveCount(1)
      await expect(bought).toContainText(/^Bought/)
      await expect(bought).toContainText(/\d+ × [\d,.]+/)
      // the good bought at the start is the good sold at the arrival, by its whole name
      const good = (await bought.locator('span').nth(1).innerText()).trim()
      expect(good.length).toBeGreaterThan(0)
      await expect(sold).toContainText(good)

      // THE OWNER'S LAWS on the face: 13 px floor, nothing cut short, no dash for a figure, nothing sideways
      const laws = await page.getByTestId('desk-report').evaluate((root) => {
        const small: string[] = []
        const cut: string[] = []
        for (const el of root.querySelectorAll<HTMLElement>('*')) {
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '')
          if (!own) continue
          const cs = getComputedStyle(el)
          if (parseFloat(cs.fontSize) < 13) small.push(`${el.textContent?.trim()} @ ${cs.fontSize}`)
          if (cs.textOverflow === 'ellipsis' || el.scrollWidth > el.clientWidth + 1) cut.push(el.textContent?.trim() ?? '')
        }
        return { small, cut, text: (root as HTMLElement).innerText }
      })
      expect(laws.small, `text under 13 px: ${laws.small.join(' | ')}`).toEqual([])
      expect(laws.cut, `text cut short: ${laws.cut.join(' | ')}`).toEqual([])
      expect(laws.text).not.toContain('—')
      expect(laws.text).not.toContain('…')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

      // NOTHING MOVES BY ITSELF: the entries stand where they stood (the world's beat reads on under the sheet)
      const boxes = () => stops.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }))
      const before = await boxes()
      await page.waitForTimeout(4_000)
      expect(await boxes()).toEqual(before)
      await expect(stops).toHaveCount(2)

      console.log(`voyage log ${size.width}: ${JSON.stringify(laws.text.replace(/\s+/g, ' '))}`)
      await page.screenshot({ path: info.outputPath(`report-log-${size.width}.png`) })
    })
  })
}
