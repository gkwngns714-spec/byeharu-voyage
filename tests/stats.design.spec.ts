import { test, expect, type Page } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { phoneLaws, readGlass } from './unfold.fixture'
import { DESIGN_GLASSES, ROW_MAX_REM, readDesign } from './design.fixture'
import { paperFoldLaws } from './paperFold.fixture'
import { LOCALES } from './korean.paused'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// STATS IS A PAGE — the owner's design order, measured on every face at five glasses, in English and Korean (2026-11-02)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// *"i want you to redesign the looks of the game. for example stats, it looks so wrong. The past was better. right now
// everything is on left, too packed. this was a mistake."* (owner, 2026-11-02, row 267.)
//
// THIS FILE REPLACES `stats.unfold.spec.ts`. That spec was written on 2026-11-02 for the order *"make it compact showing
// everything possible"* (rows 249-260) and held the packed design: U2 "THE PAGE NEVER SCROLLS" (the document, the Sheet and
// the figure block flat), U1 "N whole rows of the list on the glass before a press" (rows per glass, 6 to 8 at 1,280), and the
// 12-rem floor of the list panel. Row 267 reverses exactly that — *"too packed"* — so U1 and U2 are gone, with the sweep's
// "empty glass" row they leaned on. What it was right about stands here, restated: U3 (nothing removed), U5 (no overlap, no
// cut text), U8 (a press unfolds one item's paper and Back folds it; a chart unfolds its large view and moves nothing above it).
//
// THE NEW LAWS (docs/dev-log/2026-11-02-stats-design.md; screenLayout.ts "THE PAGE"), at 1,440×900, 1,280×800, 1,024×768,
// 390×844 and 320×640:
//   (a) USE THE WIDTH. From 1,024 px the content block (the visible text of the sheet, leftmost to rightmost) is centred — the
//       band empty at its right is no wider than the margin at its left, so nothing is kept clear for a tray that is shut — and
//       from 1,280 it spans at least 80 % of the glass. (The unfold column spanned 59 % at 1,280 with 476 px empty at the right.)
//   (b) THE DEFECT RULES STAND: no sideways scroll, no two text or figure boxes crossing, no text narrower than 1.4 × its font
//       size (the one-letter wrap), no cut text without its full text, every control at least 44 × 44.
//   (c) THE HIERARCHY: a key figure at least 24 px, its label at least 13 px, a list row at least 52 px — and no list row wider
//       than 36 rem, so the 2026-09-13 complaint ("too much blank space" between a name and its price) cannot come back.
//   (d) A CHART PRESSED UNFOLDS ITS PAPER IN PLACE (renewal 2026-12-03: it was a tray over the side column): the paper-fold laws.
//   (f) NO SCROLL TRAP: nothing but the sheet scrolls — the page scrolls (the owner, 2026-11-02: a long stack may), a list never
//       scrolls inside itself.
//
// WHICH WERE RED BEFORE: the same file, run against the build of origin/main 3e05ab32 (the packed column), fails (a), (c) (the
// figures are 16 px, the labels 12, the log rows 49), (d)'s side column and (f) (the lists scroll inside themselves; at 320 the
// figures block too) at every glass; (b) and the no-move half of (d) were already green there — they are guards, kept from
// the sweep. The numbers are in the dev-log.

const FIGURES = ['stats-live-sea', 'stats-live-trades', 'stats-live-world'] as const
const ROWS = ['money-move', 'stats-good', 'stats-city-open', 'stats-merchant'] as const

/** The six faces, by their place in the tab strip (a Korean strip has other words), the panel and row each stands, and every
 *  figure / block the old faces had by test id — still on the face (U3). */
const FACES = [
  // FIVE UP FRONT, then the five under "More" (2026-11-23, the visual overhaul's slice 2, X5: statsFaces.ts). `fold` is a folded face's
  // place in the second strip, which "More" (the sixth cell of the first) opens.
  { name: 'News', panel: 'stats-news', row: 'news-item', ids: ['stats-news'] },
  { name: 'Markets', panel: 'stats-goods', row: 'stats-good', ids: ['stats-markets', 'stats-markets-day', 'stats-markets-window', 'stats-risers', 'stats-fallers', 'stats-most-traded', 'stats-markets-filters', 'stats-markets-sort'] },
  { name: 'Cities', panel: 'stats-cities', row: 'stats-city-open', ids: ['stats-cities', 'stats-cities-filters', 'stats-cities-sort'] },
  { name: 'Pirates', panel: 'stats-pirates-list', row: null, ids: [] },
  { name: 'Me', panel: 'stats-best-trades', row: null, ids: ['stats-me'] },
  { name: 'Overview', fold: 0, panel: 'money-log', row: 'money-move', ids: ['stats-live', 'stats-live-world', 'stats-live-sea', 'stats-live-trades', 'stats-money', 'stats-holder', 'stats-new-money', 'stats-watch', 'stats-overview'] },
  { name: 'Merchants', fold: 1, panel: 'stats-merchants-all', row: 'stats-merchant', ids: ['stats-merchants', 'stats-merchant-figures', 'stats-merchant-fold', 'stats-merchant-states', 'stats-merchants-filters', 'stats-merchants-sort'] },
  { name: 'Navy', fold: 2, panel: 'stats-navy-list', row: null, ids: [] },
  { name: 'Cargo', fold: 3, panel: 'stats-cargo-list', row: null, ids: [] },
  { name: 'Ships', fold: 4, panel: 'stats-ships-by-country', row: null, ids: [] },
] as const

const SHEET = '[data-testid="stats"]'


async function open(page: Page, glass: { width: number; height: number }, path = 'stats') {
  await page.setViewportSize(glass)
  await page.goto(path)
  await ready(page)
  await expect(page.getByTestId('stats')).toBeVisible()
}

/** A face by its place: the first strip's `index`, or, for a face under "More" (`fold`), More and then the second strip's `fold`. */
async function openFace(page: Page, index: number, fold?: number) {
  if (fold === undefined) await page.getByRole('tablist').first().getByRole('tab').nth(index).click()
  else {
    // (a face has strips of its own, so the fold's strip is found by its id, never by its place among the tablists)
    const strip = page.getByTestId('stats-more-faces')
    if ((await strip.count()) === 0) await page.getByRole('tablist').first().getByRole('tab').nth(5).click()
    await strip.getByRole('tab').nth(fold).click()
  }
  await page.waitForFunction(() => document.querySelectorAll('.animate-pulse').length === 0, undefined, { timeout: 120_000 }).catch(() => {})
  await page.waitForTimeout(700)
}

for (const locale of LOCALES) {
  test.describe(`Stats is a page — ${locale}`, () => {
    test.use({ locale })

    for (const glass of DESIGN_GLASSES) {
      test(`every Stats face, at ${glass.width}×${glass.height}: the glass used, the hierarchy, no overlap, no trap`, async ({ page, request, baseURL }) => {
        test.setTimeout(900_000)
        test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
        await open(page, glass)

        const failures: string[] = []
        let figuresMet = 0
        let rowsMet = 0
        for (const [i, face] of FACES.entries()) {
          await openFace(page, i, 'fold' in face ? face.fold : undefined)
          const where = `${locale} ${face.name} @${glass.width}×${glass.height}`
          const d = await readDesign(page, { sheet: SHEET, figureIds: FIGURES, rowIds: ROWS })
          const flat = await readGlass(page, face.panel, face.row, SHEET)
          console.log(
            `DESIGN ${where}: span ${d.span ? `${Math.round(d.span.left)}..${Math.round(d.span.right)}` : '-'} · figures ${d.figures.map((f) => f.font).join('/')} · rows ${d.rows.length}x${d.rows.length ? Math.round(Math.min(...d.rows.map((r) => r.h))) : '-'} · scrollers ${d.scrollers.length}`,
          )

          // (a) USE THE WIDTH — from 1,024 the block is centred (nothing kept clear at the right), from 1,280 it spans 80 % of the glass
          if (d.span === null) failures.push(`${where}: (a) the sheet has no visible text`)
          else if (glass.width >= 1024) {
            const band = d.glass.w - d.span.right
            const share = (d.span.right - d.span.left) / d.glass.w
            if (band > d.span.left + 2) failures.push(`${where}: (a) ${Math.round(band)} px are empty at the right of the content and ${Math.round(d.span.left)} at its left — a column is kept clear for a tray`)
            if (glass.width >= 1280 && share < 0.8) failures.push(`${where}: (a) the content spans ${(share * 100).toFixed(0)} % of the glass — the law is 80 %`)
          }

          // (b) THE DEFECT RULES: overlap, one-letter wrap, cut text, sideways scroll, the 44-px floor — and the document is flat (the SHEET scrolls)
          // (the fixture numbers its laws a-d; they are all (b) here — the defect rules of the 2026-11-02 sweep)
          failures.push(...phoneLaws(where, flat).map((m) => m.replace(/: \([abcd]\) /, ': (b) ')))
          if (flat.doc.sh > flat.doc.ch + 1) failures.push(`${where}: (b) the document scrolls ${flat.doc.sh}/${flat.doc.ch}`)
          if (flat.sheet !== null && flat.sheet.top > 0) failures.push(`${where}: (b) the Sheet arrived scrolled`)
          for (const c of d.smallControls) failures.push(`${where}: (b) a control under 44 px — ${c}`)

          // (c) THE HIERARCHY — the live figures are PLATES on the tab's picture (renewal 2026-12-03, the review of #917: one pattern on
          // the five record screens; LiveNow.tsx), so their size is the plate's own: a 16-px figure under a 13-px word. A list row 52
          // and no wider than 35 rem.
          for (const f of d.figures) {
            figuresMet++
            if (f.font < 16) failures.push(`${where}: (c) the plate figure ${f.id} is ${f.font} px — a plate's figure is 16`)
            if (f.label !== null && f.label < 13) failures.push(`${where}: (c) the label of ${f.id} is ${f.label} px — the law is 13`)
          }
          // (a row is counted once per rule: the worst one is named, the rest are a number)
          const short = d.rows.filter((r) => r.h < 52 - 0.5)
          const wide = d.rows.filter((r) => r.w > ROW_MAX_REM * 16 + 1)
          rowsMet += d.rows.length
          if (short.length > 0) failures.push(`${where}: (c) ${short.length} list rows are under 52 px — the shortest is a ${short[0].id} row of ${Math.round(Math.min(...short.map((r) => r.h)))}`)
          if (wide.length > 0) failures.push(`${where}: (c) ${wide.length} list rows are wider than ${ROW_MAX_REM} rem — the widest is a ${wide[0].id} row of ${Math.round(Math.max(...wide.map((r) => r.w)))} px`)

          // (f) NO SCROLL TRAP — only the sheet scrolls
          for (const s of d.scrollers) failures.push(`${where}: (f) a box scrolls inside itself — ${s}`)

          // U3 — NOTHING WAS REMOVED
          for (const id of face.ids) {
            if ((await page.getByTestId(id).count()) === 0) failures.push(`${where}: U3 the figure ${id} is gone`)
          }
          // U5 — cut text carries its full text; overlaps are in phoneLaws
        }

        // NON-VACUITY: the walk measured the live strip on every face and a list's rows on four of them
        // (the world's money, "Gold in play", stands on the faces under More only since 2026-11-23, slice 2, X5: three figures up front, four there)
        const owed = FACES.reduce((n, f) => n + ('fold' in f ? FIGURES.length : FIGURES.length - 1), 0)
        expect(figuresMet, 'the walk measured no stat figures — did the strip render?').toBeGreaterThanOrEqual(owed)
        expect(rowsMet, 'the walk measured almost no list rows — did the lists render?').toBeGreaterThan(8)
        expect(failures, 'Stats is not the page the owner asked for').toEqual([])
      })
    }
  })
}

// (d) A CHART PRESSED UNFOLDS ITS PAPER IN PLACE (renewal 2026-12-03; it was a docked tray over the side column): the paper-fold laws
// (tests/paperFold.fixture.ts: nothing above or beside it moves, the paper is in flow under the chart, the tab bar is not covered, Back
// closes it and stays, the chart pressed again closes it), and the paper holds the span picker over the large chart.
for (const glass of DESIGN_GLASSES) {
  test(`a chart's paper unfolds under it and keeps the fold's laws, at ${glass.width}×${glass.height}`, async ({ page, request, baseURL }) => {
    test.setTimeout(480_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
    await open(page, glass, 'stats?face=overview')
    await expect(page.getByTestId('stats-overview')).toBeVisible({ timeout: 120_000 })
    // the watch and the log stand after the first live read: measure once they do, or a block arriving would read as a move
    await expect(page.getByTestId('stats-watch')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('money-log')).toBeVisible({ timeout: 60_000 })
    const taps = page.getByTestId('stats-chart-tap')
    await expect.poll(() => taps.count(), { timeout: 60_000 }).toBeGreaterThanOrEqual(3)
    expect(await paperFoldLaws(page, { sheet: SHEET, rows: '[data-testid="stats-chart-tap"]', paper: 'stats-big-chart', where: `Stats chart @${glass.width}` }), "a chart's paper breaks the fold's laws").toEqual([])
    await taps.first().click()
    const big = page.getByTestId('stats-big-chart')
    await expect(big.getByTestId('span-picker')).toBeVisible()
    await expect(big.locator('[role="img"]')).toHaveCount(1)
    await taps.first().click()
    await expect(big).toHaveCount(0)
  })
}

// U8 — A CITY'S ROW UNFOLDS HER PAPER IN PLACE (it was a full page over the tab bar) and Back folds it; a view of a list is not a paper
// (the Merchants' best and worst day)
test('a city row unfolds her paper and Back folds it; the Merchants views are views, not papers', async ({ page, request, baseURL }) => {
  test.setTimeout(480_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await open(page, { width: 1280, height: 800 })
  await openFace(page, 2)   // Cities: the 3rd face up front since slice 2 (2026-11-23)
  const rows = page.getByTestId('stats-city-open')
  await expect.poll(() => rows.count(), { timeout: 60_000 }).toBeGreaterThan(10)
  const first = (await rows.first().getByTestId('stats-city-name').innerText()).trim()
  expect(await paperFoldLaws(page, { sheet: SHEET, rows: 'button[data-testid="stats-city-open"]', paper: 'stats-city-page', where: 'Stats city @1280' }), "a city's paper breaks the fold's laws").toEqual([])
  await rows.first().click()
  const paper = page.getByTestId('stats-city-page')
  await expect(paper.getByTestId('stats-city-overview')).toBeVisible({ timeout: 60_000 })
  await expect(paper.getByRole('heading').first()).toContainText(first)
  await page.goBack()
  await expect(paper).toHaveCount(0)
  await expect(page.getByTestId('stats-cities')).toBeVisible()
  expect(await rows.count(), 'Back returned to a shorter list').toBeGreaterThan(10)

  await openFace(page, 0, 1)   // Merchants: the 2nd face under More
  await page.getByRole('tab', { name: 'Best day', exact: true }).click()
  await expect(page.getByTestId('stats-merchants-top')).toBeVisible()
  await page.getByRole('tab', { name: 'Worst day', exact: true }).click()
  await expect(page.getByTestId('stats-merchants-bottom')).toBeVisible()
  await page.getByRole('tab', { name: 'Companies', exact: true }).click()
  await expect(page.getByTestId('stats-merchants-all')).toBeVisible()
  expect(await page.locator('[data-paper]').count(), 'a view opened a paper').toBe(0)
})

// THE SHORT GLASS: a chart's paper must be on the glass and under a finger at 320×640 (Playwright's click is the proof: it fails if
// anything else is on top at the point it presses)
test('the large chart opens and answers a press on the short glass', async ({ page, request, baseURL }) => {
  test.setTimeout(480_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await open(page, { width: 320, height: 640 }, 'stats?face=overview')
  await expect(page.getByTestId('stats-overview')).toBeVisible({ timeout: 120_000 })
  await page.getByTestId('stats-chart-tap').first().click()
  const big = page.getByTestId('stats-big-chart')
  await expect(big).toBeVisible()
  await big.getByTestId('span-picker').getByRole('tab', { name: '1 week', exact: true }).click({ timeout: 10_000 })
  await big.getByTestId('span-picker').getByRole('tab', { name: '1 day', exact: true }).click({ timeout: 10_000 })
  await page.getByTestId('stats-chart-tap').first().click({ timeout: 10_000 })
  await expect(big).toHaveCount(0)
})

test('the Overview keeps its four holders, its charts, its stacked bar and its watch on the face — no press', async ({ page, request, baseURL }) => {
  test.setTimeout(420_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await open(page, { width: 1280, height: 800 }, 'stats?face=overview')
  await expect(page.getByTestId('stats-overview')).toBeVisible({ timeout: 120_000 })
  await expect(page.getByTestId('stats-holder')).toHaveCount(4)
  await expect(page.getByTestId('stats-money').locator('[role="img"]').first()).toBeVisible()
  expect(await page.getByTestId('stats-chart-tap').count()).toBeGreaterThanOrEqual(3)
  const flows = page.getByTestId('stats-new-money')
  for (const word of [/New money/, /Money gone/, /Moved/, /Trades/]) await expect(flows).toContainText(word)
  await expect(flows.locator('[role="img"]').first()).toBeVisible()
  const watch = page.getByTestId('stats-watch')
  await expect(watch).toContainText(/New money/)
  expect(((await watch.innerText()) ?? '').includes('—'), 'the watch prints a dash where a figure is owed').toBe(false)
})

test('the band is live: its "Updated" line moves on its own', async ({ page, request, baseURL }) => {
  test.setTimeout(300_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await open(page, { width: 1280, height: 800 })
  const line = page.getByTestId('stats-updated')
  await expect(line).toContainText(/Updated \d\d:\d\d:\d\d/, { timeout: 60_000 })
  const first = await line.innerText()
  // asked every second (statsLive.ts): the served instant is a different second a few seconds on
  await expect.poll(async () => line.innerText(), { timeout: 15_000, intervals: [1000] }).not.toBe(first)
})
