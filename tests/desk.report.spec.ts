import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { openHqSheet, openMyMoney } from './desk.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE REPORT FACE, AND WHERE ITS STATISTICS WENT (0561; owner row 405, 2026-12-07: "for report, i don't want statistics, save it for
// statistics. I want report - like a log") — the phone (390×844) and the wide desk (1280×800), on a local build:
//   · HQ's Report opens from its sheet and is the voyage log: a new company has sailed nowhere, so it says so, and it holds no
//     statistics (no spans, no total, no sections, no places). tests/report.log.spec.ts plays a trip into it.
//   · THE STATISTICS ARE KEPT, on Stats > Me's "My money" card (0286; owner rows 192, 244): Day / Week / All are ONE ordered grid of
//     three cells, every cell at the 44-px reach floor; the total has its figure; the EIGHT design sections are summary rows, and a
//     press opens the section's own page with a back press; a new company's report is the empty shape and says so; a span press
//     changes the read in place.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const SIZES = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const

const SECTIONS = ['trade', 'crew', 'supplies', 'repairs', 'insurance', 'invest', 'ships', 'other'] as const
const STATISTICS = ['report-spans', 'report-total', 'report-sections', 'report-places', 'report-bars'] as const

async function openGame(page: Page, request: Parameters<typeof reachable>[0], baseURL: string | undefined) {
  test.setTimeout(420_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
}

for (const size of SIZES) {
  test.describe(`the Report face at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, locale: 'en-US' })

    test('the Report is the log: a new company has no stops, and no statistics stand on it', async ({ page, request, baseURL }) => {
      await openGame(page, request, baseURL)
      await openHqSheet(page, 'report')
      await expect(page.getByTestId('desk-report')).toBeVisible()
      await expect(page.getByTestId('report-log')).toContainText('No stops yet.', { timeout: 60_000 })
      await expect(page.getByTestId('log-stop')).toHaveCount(0)
      for (const id of STATISTICS) await expect(page.getByTestId(id), `${id} is still on the Report`).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })

    test('the statistics stand on Stats > Me: spans, total, eight section rows (a page each), places', async ({ page, request, baseURL }) => {
      await openGame(page, request, baseURL)
      await openMyMoney(page)
      const card = page.getByTestId('stats-money')
      await expect(card.getByTestId('report-spans')).toBeVisible({ timeout: 60_000 })

      // THE SPANS: one grid, three equal cells, each at the reach floor.
      const spans = card.getByTestId('report-spans').locator('[data-choice-grid] > button')
      await expect(spans).toHaveCount(3)
      const boxes = await spans.evaluateAll((els) =>
        els.map((e) => {
          const r = e.getBoundingClientRect()
          return { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }
        }),
      )
      for (const b of boxes) {
        expect(b.h, 'a span cell is under the 44-px floor').toBeGreaterThanOrEqual(44)
        expect(b.w, 'a span cell is under the 44-px floor').toBeGreaterThanOrEqual(44)
      }
      expect(Math.abs(boxes[0].t - boxes[1].t)).toBeLessThanOrEqual(1)
      expect(Math.abs(boxes[0].w - boxes[1].w)).toBeLessThanOrEqual(1)

      // THE TOTAL AND THE EIGHT SECTIONS, each a summary row.
      await expect(card.getByTestId('report-total')).toBeVisible()
      for (const id of SECTIONS) {
        await expect(card.getByTestId(`report-section-${id}`), `section ${id} is not a summary row`).toHaveAttribute('data-summary-row', '')
      }

      // A PRESS OPENS THE SECTION'S OWN PAGE, with a back press.
      await card.getByTestId('report-section-trade').scrollIntoViewIfNeeded()
      await card.getByTestId('report-section-trade').click()
      const pageEl = page.getByTestId('report-section-trade-page')
      await expect(pageEl).toBeVisible()
      await expect(pageEl.locator('[data-detail-back]')).toBeVisible()
      await pageEl.locator('[data-detail-back]').click()
      await expect(pageEl).toHaveCount(0)

      // THE EMPTY SHAPE SAYS SO: a new company has made nothing; the places pane says it.
      await expect(card.getByTestId('report-places')).toContainText('Nothing in or out', { timeout: 30_000 })

      // A SPAN PRESS CHANGES THE READ IN PLACE: Week → All, the grid does not move in the page.
      const laid = () =>
        card.getByTestId('report-spans').evaluate((e) => {
          const r = e.getBoundingClientRect()
          return { top: Math.round(r.top + scrollY), left: Math.round(r.left + scrollX), w: Math.round(r.width), h: Math.round(r.height) }
        })
      const spanTabs = card.getByTestId('report-spans').getByRole('tab')
      const gridBefore = await laid()
      await spanTabs.nth(2).click()
      await expect(spanTabs.nth(2)).toHaveAttribute('aria-selected', 'true')
      expect(await laid()).toEqual(gridBefore)
      await spanTabs.nth(0).click()
      await expect(spanTabs.nth(0)).toHaveAttribute('aria-selected', 'true')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })
  })
}
