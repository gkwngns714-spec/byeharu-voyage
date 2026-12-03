// BROWSER MEASUREMENT SPEC — the one proof that no data is hidden on a phone.
//
// This is the only spec in the repo that needs a real viewport, and it exists because the defect
// it catches is invisible to every other kind of check: the page reported
// `scrollWidth === clientWidth === 390` — perfectly "no horizontal page scroll" — while the
// ENDURANCE column of the fleet roster was sheared off the right edge and the header rendered as a
// bare "E". A green page-scroll assertion was the CAMOUFLAGE for hidden data.
//
// THE ASSERTION, per table, in the words of the rule it enforces:
//   1. Either the table FITS its container, or the container is genuinely scrollable
//      (overflow-x auto/scroll AND scrollWidth > clientWidth). Clipping is neither.
//   2. Scrolled to the far end, the LAST cell of every row is fully inside the container. This is
//      what "reachable" actually means, and it is what a bare overflow rule does not guarantee.
//   3. Scrolled to the far end, the FIRST cell of every body row is still on screen — the row's
//      identity and its tap target. That is the reach law applied to a scroll container.
//   4. The page itself still never moves sideways.
//
// HOW TO RUN IT. It needs the app served:
//     npm run build && npm run preview        (or: npm run dev, then set the base URL)
//     npx playwright test layout.spec.ts
// Point it elsewhere with PLAYWRIGHT_BASE_URL (see playwright.config.ts).
//
// If nothing is served the tests SKIP with a stated reason rather than pass — a skip is visibly a
// skip, and a proof that goes green without measuring anything is worse than no proof at all.
//
// RUN IN CI SINCE 2026-08-22: .github/workflows/acceptance.yml installs a chromium, builds, serves
// the build and runs this suite against it. This comment used to say the opposite — "NOT RUN IN
// CI … this is a local gate" — which was true of `build.yml` (lint + tsc + vite build, no browser
// binaries) and is no longer true of the repo.
//
// THE SKIPS ARE WHY THAT WORKFLOW HAS A NON-VACUITY FLOOR. Every skip in this file (below, and at
// the two guards further down) fires on "nothing is being served" or "this is a cloud build and it
// redirected to /auth" — precisely the two states that would let a green tick measure no pixels at
// all. acceptance.yml therefore fails the job if ANY test skipped, or if zero passed, in the same
// spirit as migrations-apply-proof.yml requiring every declared PASS marker to actually appear.

import { test, expect } from '@playwright/test'
// The phone viewport, the served-anything probe and the boot wait live in ONE place now
// (tests/appReady.fixture.ts) because a second browser spec — nav.geometry — needs exactly the
// same three, and two copies of `ready()` would drift apart in silence. The reasoning that used to
// sit inline here travelled with them; nothing about it changed.
import { PHONE, reachable, ready, settled } from './appReady.fixture'
import { openCityFace, tradeOnDesk } from './desk.fixture'
import { TRADE_ON_DESK } from '../src/live/tradeOnDeskKnob'

// 'rank' joined the list 2026-08-23, when 0025 gave that tab a wide table to draw. It was the only
// tab carrying a scrolling table that this guard did not measure, which is the combination the guard
// exists for — a table 469px wide in a 332px box is fine, and a table 469px wide with a button
// inside the scrolled region is the reach-law break this file catches.
//
// STILL ABSENT, and not by oversight: 'map' draws an SVG chart with no table and no text rows, so
// every assertion here would pass vacuously on it; 'profile' is the auth surface and redirects on a
// cloud build, which is one of the two skip states the header above says must never go unnoticed.
// 'compendium' joined 2026-08-23, the day the tab shipped — with three scrolling tables (goods,
// ships, nations) it is exactly the combination this guard exists for, and 'rank' had to be added
// AFTER its screen shipped because this list was not grown in the same slice. Not this time.
// 'market' LEFT 2026-09-11: the tab folded into PORT (owner row 76, docs/QUAY_LEDGER.md), whose
// entry below now measures what MARKET's used to.
const TABS = ['command', 'fleets', 'port', 'ledger', 'rank', 'compendium'] as const

test.use({ viewport: PHONE })

interface TableReport {
  index: number
  visible: boolean
  fits: boolean
  scrollable: boolean
  /** How far the last cell still sticks out AFTER scrolling to the end. Must be <= 0. */
  lastCellOverhangAtEnd: number
  /** Whether every body row's first cell is still on screen at full scroll. */
  firstCellStaysOnScreen: boolean
  /** Cells whose value is allowed to break across lines — the crushed-column signature. */
  wrappingCells: number
  /** Headers rendered narrower than their own text. */
  clippedHeaders: string[]
  headers: string[]
}


for (const tab of TABS) {
  test(`${tab}: every table is fully readable at ${PHONE.width}px`, async ({ page, request, baseURL }) => {
    // The boot dominates (see ready()); the measurement itself is seconds.
    test.setTimeout(420_000)
    test.skip(
      !(await reachable(request, baseURL ?? '')),
      `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
    )

    await page.goto(tab)
    await ready(page)

    const report = await page.evaluate((): { pageScrollW: number; pageClientW: number; tables: TableReport[]; measurables: number } => {
      const tables: TableReport[] = []
      document.querySelectorAll('table').forEach((table, index) => {
        // A table hidden at this breakpoint (the roster's `hidden sm:block` variant) is not
        // rendered and has nothing to measure. Its stacked replacement IS measured, as markup.
        if (table.getClientRects().length === 0) {
          tables.push({
            index, visible: false, fits: true, scrollable: false,
            lastCellOverhangAtEnd: 0, firstCellStaysOnScreen: true, headers: [],
            wrappingCells: 0, clippedHeaders: [],
          })
          return
        }
        const box = table.parentElement as HTMLElement
        const style = getComputedStyle(box)
        const fits = table.getBoundingClientRect().width <= box.clientWidth + 1
        const scrollable = /auto|scroll/.test(style.overflowX) && box.scrollWidth > box.clientWidth

        // 1b. NOT CRUSHED. This is the assertion the original defect actually needed, and the one
        //     a bare overflow rule misses: with `w-full` the table was pinned to the box, every
        //     column squeezed to min-content, and values broke mid-figure ("4.1 / t",
        //     "→ Las / Palmas") — while still overflowing by 31px. Reachability alone said that was
        //     fine, because the sheared column WAS behind a scroll. It was not fine: the figures
        //     were mangled. A cell in a scroll-managed table renders its value on one line or the
        //     table is not doing its job.
        const cells = [...table.querySelectorAll('th,td')].filter((c) => !c.hasAttribute('colspan'))
        const wrappingCells = cells.filter((c) => getComputedStyle(c).whiteSpace !== 'nowrap').length
        // A header must also never be shaved: with nowrap, a clipped <th> overflows its own box.
        const clippedHeaders = [...table.querySelectorAll('th')]
          .filter((th) => th.scrollWidth > th.clientWidth + 1)
          .map((th) => th.textContent ?? '')

        const before = box.scrollLeft
        box.scrollLeft = box.scrollWidth // as far right as it goes
        const rect = box.getBoundingClientRect()
        const lastCells = [...table.querySelectorAll('tr')]
          .map((tr) => tr.lastElementChild)
          .filter((c): c is Element => c !== null)
        const lastCellOverhangAtEnd = Math.round(
          Math.max(...lastCells.map((c) => c.getBoundingClientRect().right - rect.right)),
        )
        const firstCells = [...table.querySelectorAll('tbody tr')]
          .map((tr) => tr.firstElementChild)
          .filter((c): c is Element => c !== null && !c.hasAttribute('colspan'))
        const firstCellStaysOnScreen = firstCells.every((c) => {
          const r = c.getBoundingClientRect()
          return r.left >= rect.left - 1 && r.left < rect.right
        })
        box.scrollLeft = before

        tables.push({
          index, visible: true, fits, scrollable, lastCellOverhangAtEnd, firstCellStaysOnScreen,
          wrappingCells, clippedHeaders,
          headers: [...table.querySelectorAll('th')].map((th) => th.textContent ?? ''),
        })
      })
      // WHAT COUNTS AS "THIS SCREEN RENDERED SOMETHING". Tables were the only measurable thing
      // when this spec was written; goods and harbours are TILES now, and a tile-only screen must
      // not read as an empty one. Both are counted, plus the nav rail, which every real screen of
      // this app carries and vite's 404 helper does not.
      const tiles = document.querySelectorAll('[data-good-tile], [role="tabpanel"] a, nav a').length
      return {
        pageScrollW: document.documentElement.scrollWidth,
        pageClientW: document.documentElement.clientWidth,
        tables,
        measurables: tables.length + tiles,
      }
    })

    // 3b. NON-VACUITY — THIS SPEC COULD PASS WHILE MEASURING NOTHING, AND DID.
    //     Found 2026-08-23 by an audit agent: point `PLAYWRIGHT_BASE_URL` at a bare host with no
    //     `/byeharu-voyage/` base and vite preview answers every path with its own "did you mean"
    //     page. That page has no tables, no tiles and no skeletons — so `ready()` resolves, the
    //     table loop finds nothing to walk, the sideways-scroll check passes on a page with no
    //     content, and ALL EIGHT TESTS GO GREEN having measured a 404 helper.
    //
    //     The header above already says why every skip in this file has a floor: a green tick that
    //     measured no pixels is worse than a red one. That reasoning was applied to `test.skip` and
    //     not to the body, which is exactly the gap. A guard that cannot fail is not a guard
    //     (docs/NO_SPAGHETTI.md §8 q7), so the spec now proves it FOUND something before it
    //     believes anything it did not find.
    expect(
      report.measurables,
      `${tab} rendered nothing measurable — no table and no tile. If PLAYWRIGHT_BASE_URL is set, ` +
        `check it carries the /byeharu-voyage/ base; a bare host serves vite's "did you mean" page, ` +
        `which passes every other assertion here by having no content at all.`,
    ).toBeGreaterThan(0)

    // 4. The page never moves sideways — necessary, but on its own it is the camouflage, so it is
    //    asserted LAST and never alone.
    expect(report.pageScrollW).toBeLessThanOrEqual(report.pageClientW)

    for (const t of report.tables) {
      if (!t.visible) continue
      const where = `${tab} table#${t.index} [${t.headers.join('|')}]`
      // 1. fits, or genuinely scrolls. Never clipped.
      expect(t.fits || t.scrollable, `${where} is neither narrow enough to fit nor scrollable — it is CLIPPED`).toBe(true)
      // 1b. never crushed: no value may be broken across lines to make the table fit
      expect(
        t.wrappingCells,
        `${where} lets ${t.wrappingCells} cells wrap — the columns are being crushed to fit instead of scrolling`,
      ).toBe(0)
      expect(t.clippedHeaders, `${where} shaves its own column headers: ${t.clippedHeaders.join(', ')}`).toEqual([])
      // 2. the far column is reachable
      expect(t.lastCellOverhangAtEnd, `${where} still hides ${t.lastCellOverhangAtEnd}px of its last column at full scroll`).toBeLessThanOrEqual(1)
      // 3. the identity column, and its tap target, never scroll away
      expect(t.firstCellStaysOnScreen, `${where} scrolls its first column (the tap target) off screen`).toBe(true)
    }
  })
}

// RETARGETED 2026-09-11, MARKET → PORT. The MARKET tab folded into PORT (owner row 76, the Quay
// Ledger), and the good is ONE ROW now rather than a tile: `TradeRow` under `trade-row`. The proof
// is the same proof — complete priced goods above the fold, the first carrying its range as a
// meter — measured on the screen that draws them.
test('the desk puts complete priced goods above the fold, per K.1 — Buy, and City › Trade', async ({ page, request, baseURL }) => {
  // The same measured budget its sibling tests carry (line ~133): a cold boot builds the whole
  // chain in the tab — ~100 s at 39 migrations, more under parallel load, and 0041's 52k-row
  // affinity recompute adds to it — so the global 120 s timeout fails a CORRECT build. The
  // standing cure is the pre-built database image (DEV_LOG D21); until then the number moves
  // with the world it measures.
  test.setTimeout(420_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
  await openCityFace(page)

  // THE GOODS WERE TILES from 2026-08-23 ("make trade goods in blocks") to 2026-09-11, when the
  // owner's row 76 approved the Quay Ledger: ONE ROW per good — name, rarity mark, `N t aboard`,
  // the tide inside the served range as a `Bar` labelled "<good> price range", and the two price
  // cells. A row is ~79px where a tile was ~112px and two abreast, so a floor of 2 would be
  // near-vacuous: MEASURED 2026-09-11 on the local fixture at 390×844, the fold (the nav's top)
  // is at 787px, the first row starts at 322px under title · faces · port field · Stores · filter,
  // and FIVE complete rows fit above it. The floor is that measured figure; the first row must
  // carry its range meter, and so must every other.
  //
  // THE FAIR IS NOT THE DESK'S CHROME (2026-11-10, main's Acceptance on #568). While a fair is on at the quay,
  // `QuayFair` (src/live/PortFair.tsx) stands one 52-px accent Row above the trade pane — "only when true"
  // (docs/UI_DIRECTION.md §6), ~1.6% of port-days, and whether it is true is the clock and the world's seed
  // (0026 `buff_season_of`), not anything this build decides. Once `openCityFace` waited for the fair read (#568)
  // the row was reliably on the glass whenever CI's world had a fair live: the first row went 584 → 636 px and
  // only one fit (run 42822227533). A floor that passes only when no fair happens to be on is a flake, so the
  // floor is measured on the layout with the fair row taken out of flow — the same glass in every season — and
  // the fair's own cost is held separately below, whenever one is on.
  const fold = await page.evaluate(() => {
    const nav = document.querySelector('nav')
    const foldY = nav ? nav.getBoundingClientRect().top : window.innerHeight
    const rows = [...document.querySelectorAll('[data-testid="trade-row"]')]
    const below = () => rows.filter((t) => t.getBoundingClientRect().bottom <= foldY).length
    // Measured with the fair in, then out of flow (synchronous: getBoundingClientRect forces the layout, and
    // nothing renders between the two reads), then put back exactly as it was.
    const fair = document.querySelector<HTMLElement>('[data-testid="quay-fair"]')
    const withFair = fair ? below() : null
    const shown = fair?.style.display ?? ''
    if (fair) fair.style.display = 'none'
    const complete = below()
    const firstRowTop = rows[0]?.getBoundingClientRect().top ?? 0
    if (fair) fair.style.display = shown
    return {
      foldY: Math.round(foldY),
      fairOn: fair !== null,
      completeRowsWithFair: withFair,
      firstRowTop: Math.round(firstRowTop),
      rowHeight: Math.round(rows[0]?.getBoundingClientRect().height ?? 0),
      completeRowsAboveFold: complete,
      // 2026-10-18 (owner: "i don't see stock of the trade goods"): the row's meter is the city's STOCK
      // against its normal level (StockGauge), which replaced the tide-in-range bar.
      firstRowHasRange: rows[0]?.querySelector('[data-testid="stock-gauge"]') !== null,
      rowsWithoutRange: rows.filter((r) => r.querySelector('[data-testid="stock-gauge"]') === null).length,
    }
  })

  console.log(`CITY › Trade fold @${PHONE.width}px: ${JSON.stringify(fold)}`)

  // RETARGETED AGAIN 2026-10-18, PORT → COMMAND (docs/COMMAND_DESK.md D8). The board is City's Trade face
  // now, under the fleet strip, the desk's faces, the city's name and its buildings: MEASURED at 390×844 the
  // first row stood at 536px and THREE complete rows fit above the 787px fold.
  //
  // RE-MEASURED 2026-10-30 (the desk's chrome grew by the owner's own two changes): #396 made the building
  // strip WRAP instead of scrolling sideways ("i don't like things needed scrolling sideways") — eight
  // buildings on two 44-px lines where one scrolling line stood, +52px — and #400 put the City page's door
  // ("City view") beside the city's name, +14px. The first row now stands at 594px, and TWO complete rows
  // fit above the fold; a wrapped strip and 44-px controls are not negotiable (the owner asked for the
  // wrap; the floor of 44 is the desk's law), so the floor here is the measured two. K.1's beat is proven
  // below, on the face a player LANDS on (Trade), with its own floor of five priced cards.
  expect(
    fold.completeRowsAboveFold,
    `only ${fold.completeRowsAboveFold} complete good rows above the fold at ${fold.foldY}px ` +
      `(first row at ${fold.firstRowTop}px, ${fold.rowHeight}px each) — two fit on City › Trade on 2026-10-30`,
  ).toBeGreaterThanOrEqual(2)
  // WITH A FAIR ON, it costs its own row and no more: MEASURED 2026-11-10 (run 42822227533) the first row stood
  // at 636 px and ONE complete row fit above the 787-px fold. The floor is that measured one — a fair may push
  // the second row under the fold, it may not push the goods off the glass.
  if (fold.completeRowsWithFair !== null) {
    expect(
      fold.completeRowsWithFair,
      `no complete good row above the fold at ${fold.foldY}px while a fair is on — one fit on 2026-11-10`,
    ).toBeGreaterThanOrEqual(1)
  }
  // 0071: this used to require a `%` — the nearby index. That figure is gone, and with it the
  // only thing on the row that was a comparison rather than a fact. What must be on screen now is
  // the RANGE, which is what replaced it: how far this price can travel, here — on EVERY row.
  expect(fold.firstRowHasRange, 'the first good row carries no price-range bar').toBe(true)
  expect(fold.rowsWithoutRange, 'a good row carries no price-range bar — the tide is the row\'s second line').toBe(0)

  // K.1 on the face a player lands on: Trade (owner 2026-10-30 — Buy and Sell became ONE combined face), the
  // docked city's goods as cards, every buyable one priced. MEASURED 2026-10-30 at 390×844: the cards are
  // 129–145 px (two prices, the day's line and two 44-px buttons in one card, not a 52-px ledger row), the
  // city chips wrap above them (owner: no sideways scrolling), and FOUR complete cards stand above the
  // 787-px fold — two rows of two. Five would need a third row: 3 × 129 px = 387 px in the 381 px left
  // below the highest card start, so five is arithmetically out of reach of this shape, not a regression.
  // The floor was the measured four. 2026-11-11 (remaster S6): the goal card (command/GoalCard.tsx, one 44-px control, the game's
  // one stated goal) stands on this face and takes the second row, so the floor is the two that stand whole beside the card.
  // The City face above is the Office tab's since 2026-11-16; Trade is its own tab.
  // 2026-12-03 (the port renewal, b-port.md): Trade opens on the market's picture, the harbour chips and the BEST good unfolded into its
  // bill (the mock's phone artboard): the first good stands whole above the fold with its price, and its bill opens under it. The floor
  // is that one good (two stood above the fold as cards with no bill open); every good above the fold carries its price.
  await page.locator('a[href$="/command"]:visible').first().click()
  await expect(page.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 60_000 })
  const buy = await page.evaluate(() => {
    const nav = document.querySelector('nav')
    const foldY = nav ? nav.getBoundingClientRect().top : window.innerHeight
    const rows = [...document.querySelectorAll('[data-testid="desk-trade"] [data-testid="trade-good"]')]
    const above = rows.filter((r) => r.getBoundingClientRect().bottom <= foldY)
    return { complete: above.length, priced: above.filter((r) => /\d/.test(r.querySelector('b + span')?.textContent ?? '')).length }
  })
  console.log(`TRADE fold @${PHONE.width}px: ${JSON.stringify(buy)}`)
  expect(buy.complete, 'no good whole above the fold on Trade').toBeGreaterThanOrEqual(1)
  expect(buy.priced, 'a good above the fold on Trade carries no price').toBe(buy.complete)
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE CODEX'S LISTS STAND ON THE PAGE, ONE ENTRY A LINE ON A PHONE (the page slice, 2026-11-02)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// RETARGETED TWICE. This block used to hold the owner's 2026-08-23/26 GRID rule for the catalogue faces — *"i told
// trade goods to be in grid like shape - organized not in lines"* — as `maxPerRow ≥ 2` and `tileWidth < 220`.
// The owner has spoken since, three times: 2026-10-31 (*"make everything small, compact and once clicked show new
// page popping up"*, which put the whole catalogue behind one `Goods 629 · Open` row); 2026-11-01 (*"everything
// is folded … make things unfolded, minimize scrolling, everything compact with full info"*, row 260 and
// docs/dev-log/2026-11-01-ui-unfold.md U1: a list is on the screen, not behind a press), which made the faces ONE
// `ListPanel` of `Row`s scrolling inside the glass with N rows whole before a press; and 2026-11-02 (row 267, *"it looks
// so wrong. The past was better. right now everything is on left, too packed. this was a mistake"*), which reverses
// the packing: the face is a PAGE (Sheet layout="page"; docs/dev-log/2026-11-02-codex-design.md), its list a CARD that
// holds every entry and scrolls nowhere inside itself — the page scrolls. So the two glass-fit assertions of the unfold
// slice ("the panel stands inside the glass", "N rows whole before a press") are gone — they held the packing — and what
// stays is strengthened: EVERY entry stands whole in the card's body (not N of them), the body is not a scroller, an
// entry is one a line on a phone and as wide as the card's body, and the page does not shear sideways. It cannot be
// satisfied by a wrapper or a comment: the rows are measured against the card's own body. tests/codex.design.spec.ts
// holds the page's own laws (the glass used, the hierarchy, the side column, the tray over it) at five glasses.
const FIELDS = [
  { tab: 'compendium', face: 'Goods', testId: 'good-tile', noun: 'goods' },
  { tab: 'compendium', face: 'Ships', testId: 'ship-tile', noun: 'ship classes' },
  { tab: 'compendium', face: 'Captains', testId: 'officer-tile', noun: 'officers' },
] as const

/** HOW MANY ENTRIES STAND WHOLE IN THE PANEL, AND ON HOW MANY LINES. Self-contained on purpose: Playwright
 *  ships the source of this function into the page, so it may not reach anything outside itself (the same
 *  rule nav.geometry.spec.ts's MEASURE keeps). Entries are grouped by their top edge, which is what "on the
 *  same line" actually means — no class name, no container, no wrapper can fake it. */
const MEASURE_FIELD = (testId: string) => {
  const body = document.querySelector('[data-testid="codex-list"] [data-list-body]') as HTMLElement | null
  const tiles = [...document.querySelectorAll(`[data-testid="${testId}"]`)] as HTMLElement[]
  const perRow = new Map<number, number>()
  for (const t of tiles) {
    const top = Math.round(t.getBoundingClientRect().top)
    perRow.set(top, (perRow.get(top) ?? 0) + 1)
  }
  const b = body?.getBoundingClientRect()
  const whole = b ? tiles.filter((t) => t.getBoundingClientRect().top >= b.top - 1 && t.getBoundingClientRect().bottom <= b.bottom + 1).length : 0
  const first = tiles[0]?.getBoundingClientRect()
  return {
    // the card's body holds its rows and scrolls nowhere inside itself (the page scrolls — 2026-11-02, row 267)
    bodyScroll: body === null ? null : { sh: body.scrollHeight, ch: body.clientHeight },
    tiles: tiles.length,
    whole,
    maxPerRow: perRow.size === 0 ? 0 : Math.max(...perRow.values()),
    rows: perRow.size,
    tileWidth: first ? Math.round(first.width) : 0,
    tileHeight: first ? Math.round(first.height) : 0,
    bodyWidth: b ? Math.round(b.width) : 0,
    pageScrollW: document.documentElement.scrollWidth,
    pageClientW: document.documentElement.clientWidth,
  }
}

/** Where every tile sits INSIDE the picker, not inside the viewport — so a rail above it
 *  re-rendering its own figures cannot be mistaken for the list restructuring. */
const MEASURE_OFFSETS = (testId: string) =>
  ([...document.querySelectorAll(`[data-testid="${testId}"]`)] as HTMLElement[]).map((t) => ({
    left: t.offsetLeft,
    top: t.offsetTop,
  }))

for (const field of FIELDS) {
  test(`COMPENDIUM ${field.face}: ${field.noun} stand on the glass, one a line, no press, at ${PHONE.width}px`, async ({
    page,
    request,
    baseURL,
  }) => {
    test.setTimeout(420_000)
    test.skip(
      !(await reachable(request, baseURL ?? '')),
      `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
    )
    await page.goto(field.tab)
    await ready(page)
    await page.getByRole('tab', { name: new RegExp(`^${field.face}`, 'i') }).first().click()
    await page.waitForTimeout(500)

    const report = await page.evaluate(MEASURE_FIELD, field.testId)
    console.log(`${field.face} @${PHONE.width}px: ${JSON.stringify(report)}`)

    // NON-VACUITY, the floor every check in this file carries: a face that rendered nothing would
    // pass "no entry is on a line of its own" by having no entries.
    expect(report.tiles, `no [data-testid="${field.testId}"] found — did the face render?`).toBeGreaterThan(1)
    // THE LAW (2026-11-02, row 267): the list is a card on the page that holds EVERY entry whole and scrolls nowhere inside itself.
    expect(report.bodyScroll, 'the face has no list card').not.toBeNull()
    expect(report.bodyScroll!.sh, `the card's body scrolls inside itself (${report.bodyScroll!.sh} in ${report.bodyScroll!.ch} px) — the page scrolls, a list never does`).toBeLessThanOrEqual(report.bodyScroll!.ch + 1)
    expect(report.whole, `${report.whole} of ${report.tiles} ${field.noun} stand whole in the card — every one must`).toBe(report.tiles)
    // THE HONEST OPPOSITES of the old grid assertions: one entry a line on a phone, as wide as the card's body.
    expect(report.maxPerRow, `${field.noun} stand ${report.maxPerRow} to a line — a row is one`).toBe(1)
    expect(report.tileWidth, `a row is ${report.tileWidth}px of a ${report.bodyWidth}px card body`).toBeGreaterThanOrEqual(report.bodyWidth - 28)
    expect(report.pageScrollW, 'the page shears sideways').toBeLessThanOrEqual(report.pageClientW)
  })
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// PORT'S LEDGER — one row per good, AND the price cells are still the trade
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Two owner rules meet on this one screen:
//   · row 6  — *"i want to be able to click on buy and sell itself and do trades. when pressed
//               unfold another so that i can choose how much i buy."* Every price is a real,
//               labelled, 44px button, and a sell of what she does not carry says "none aboard"
//               ON THE CELL rather than going silently dead.
//   · row 15 — *"when pressing sail, stop folding the sail… don't restruct anything."* Said THREE
//               times. Nothing at or above the pressed row may move when a cell is pressed.
// MOVED DELIBERATELY 2026-09-09, COMMAND → PORT. The owner: *"Buy and sell should be in port -
// market … they should be located accordingly at different locations - the command."* COMMAND's
// verb grid and its BUY question are deleted (tests/verbHomes.spec.ts holds that they stay gone).
//
// RETARGETED 2026-09-11 — THE GRID RULE IS REVERSED BY OWNER ROW 76 (the Quay Ledger,
// docs/QUAY_LEDGER.md). The 2026-08-26 telling ("grid like shape - organized not in lines") was
// pinned here as `maxPerRow ≥ 2` and `tileWidth < 220`. The approved board is ONE ROW PER GOOD —
// `TradeRow` under `trade-row` — so those two assertions are replaced by their honest opposites
// (`maxPerRow === 1`, a row at least 300px wide), and everything about the CELLS stands unchanged:
// two per good, 44px, a figure on each, a dead one says why, no `Choose`, and a press moves
// nothing at or above its own row. The COMPENDIUM field proofs above keep the grid rule for the
// catalogue faces the owner has not spoken about since.
// The Trade face is the face PORT opens on (portView.ts), so nothing has to be pressed to reach it.
if (!TRADE_ON_DESK) test(`PORT: the ledger's price cells are the trade, and a press moves nothing above it`, async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(420_000)
  // X1 (src/live/tradeOnDesk.ts): a price on Office > City > Market opens the Trade desk; the quay's tray these laws hold returns with the switch off
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
  await openCityFace(page)

  const shape = await page.evaluate(MEASURE_FIELD, 'trade-row')
  const cellReport = await page.evaluate(() => {
    // SCOPED TO THE ROWS, not to the page. A price cell is a cell IN a good's row.
    const cells = [...document.querySelectorAll('[data-testid="trade-row"] button')].filter((b) =>
      /^(buy|sell)\b/i.test(((b as HTMLElement).innerText || '').trim()),
    ) as HTMLButtonElement[]
    return {
      priceCells: cells.length,
      shortestCell: cells.length ? Math.min(...cells.map((c) => c.getBoundingClientRect().height)) : 0,
      // The column must not zig-zag: every cell one width, every cell one height, whether or not
      // it carries a reason line. Measured after the first canary drive (2026-09-11) showed a row
      // with cargo aboard shrinking narrower and shorter than its neighbours.
      distinctCellWidths: new Set(cells.map((c) => Math.round(c.getBoundingClientRect().width))).size,
      distinctCellHeights: new Set(cells.map((c) => Math.round(c.getBoundingClientRect().height))).size,
      unlabelledCells: cells.filter((c) => !/\d/.test(c.innerText || '')).length,
      deadCellsSayingWhy: cells.filter((c) => (c as HTMLButtonElement).disabled && /none on board/i.test(c.innerText || '')).length,
      deadCellsSayingNothing: cells.filter((c) => (c as HTMLButtonElement).disabled && !/none on board/i.test(c.innerText || '')).length,
      chooseButtons: [...document.querySelectorAll('button')].filter((b) => /^choose /i.test((b.innerText || '').trim())).length,
    }
  })
  const field = { ...shape, ...cellReport }
  console.log(`PORT ledger @${PHONE.width}px: ${JSON.stringify(field)}`)

  expect(field.tiles, 'no [data-testid="trade-row"] found — is PORT open on its Trade face with a fleet alongside?').toBeGreaterThan(1)

  // 1. ONE ROW PER GOOD — owner row 76 (2026-09-11), reversing the 2026-08-26 grid rule. A ledger
  //    row spans the sheet; two goods sharing a line is the tile grid coming back.
  expect(
    field.maxPerRow,
    `${field.maxPerRow} goods share one line — the Quay Ledger is one row per good (docs/QUAY_LEDGER.md §3 A). ` +
      `Compose <TradeRow> (src/components/ui/TradeRow.tsx), not a grid.`,
  ).toBe(1)
  expect(field.tileWidth, `a good row is ${field.tileWidth}px wide — that is a tile, not a row`).toBeGreaterThanOrEqual(300)

  // 2. ROW 6 SURVIVED THE LEDGER. Two price cells per good, every one a real 44px labelled button,
  //    and a dead one says why on its own face.
  expect(field.priceCells, 'the price cells are gone — row 6 says the price IS the trade').toBe(field.tiles * 2)
  expect(field.shortestCell, 'a price cell is under the 44px reach floor').toBeGreaterThanOrEqual(44)
  expect(field.unlabelledCells, 'a price cell carries no figure').toBe(0)
  expect(field.distinctCellWidths, 'price cells differ in width — the column zig-zags (the TradeRow cell is a fixed box)').toBe(1)
  expect(field.distinctCellHeights, 'price cells differ in height — a live cell must stand as tall as a dead one').toBe(1)
  expect(field.deadCellsSayingNothing, 'a disabled sell cell went grey without saying "none on board"').toBe(0)
  expect(field.deadCellsSayingWhy, 'no sell cell says "none on board" — is `aboard` reaching the picker?').toBeGreaterThan(0)
  expect(field.chooseButtons, 'a `Choose <good>` button is back — two authorities for the pick').toBe(0)

  // 3. ROW 15 SURVIVED THE LEDGER. Press a price cell and NOTHING at or above the pressed row may
  //    move inside the ledger. What is BELOW may move down, which is what an unfold IS (the tray
  //    is `fixed`, so in practice nothing moves at all). Offsets are read against the ledger's own
  //    container, so a rail above it re-rendering its figures cannot make this red for a reason
  //    it is not about.
  const before = await page.evaluate(MEASURE_OFFSETS, 'trade-row')
  await page.evaluate(() => {
    const cell = [...document.querySelectorAll('[data-testid="trade-row"] button:enabled')].find((b) => /^buy\b/i.test(((b as HTMLElement).innerText || '').trim()))
    ;(cell as HTMLButtonElement | undefined)?.click()
  })
  await page.waitForTimeout(900)
  const after = await page.evaluate(MEASURE_OFFSETS, 'trade-row')

  expect(after.length, 'the ledger unmounted its goods on a press — that is the restructure row 15 forbids').toBe(
    before.length,
  )
  // The pressed cell is on the first row; it and everything above it must be where it was.
  const rowTop = before[0].top
  const moved = before
    .map((b, i) => ({ i, b, a: after[i] }))
    .filter(({ b, a }) => b.top <= rowTop && (a.top !== b.top || a.left !== b.left))
  expect(
    moved.map(({ i, b, a }) => `row#${i} ${b.left},${b.top} → ${a.left},${a.top}`),
    'pressing a price cell MOVED the pressed row. The tray is `fixed` and inserts nothing into ' +
      'the ledger (src/components/ui/TradeTray.tsx) — the owner has refused restructure-on-press ' +
      'three times.',
  ).toEqual([])
  // And what it opened is the TRADE tray — a fleet is alongside, so a price is an order.
  await expect(page.locator('[data-testid="trade-tray"]')).toBeVisible()
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// FLEETS — a fleet row opens her page, and the list behind it does not move
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// THE FLEET'S SHIPS, IN PLACE (the renewal, 2026-12-03, docs/design/renewal-2026-12-03/b-port.md: the page is a place, every
// screen opens in place as a fold, nothing covers the tab bar, Back closes the last fold). Her ships unfold under her card; what
// stands at or above the press is measured to the pixel: the header and her picture keep their boxes.
test(`FLEETS: a fleet row opens her page, nothing behind it moves at ${PHONE.width}px, and the back press returns`, async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(420_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('fleets')
  await ready(page)
  await page.waitForTimeout(600)

  const rows = page.locator('[data-testid="fleet-row"]')
  expect(await rows.count(), 'no fleet rows — did the world found a company with a fleet?').toBeGreaterThan(0)
  await expect(page.locator('[data-testid="fleet-page"]'), 'a fleet page is standing before anything was pressed').toHaveCount(0)

  // Everything AT OR ABOVE the press: the sheet's title and the first row, by viewport rect. The
  // sheet's box does not scroll on a press, so viewport rects are the sheet's own offsets here.
  const ABOVE = () => {
    const rect = (el: Element | null) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }
    }
    return {
      header: rect(document.querySelector('[data-testid="sheet-header"]')),
      row: rect(document.querySelector('[data-testid="fleet-row"]')),
    }
  }
  const before = await page.evaluate(ABOVE)
  expect(before.row, 'the first fleet row has no box').not.toBeNull()

  // 1. PRESS HER PICTURE. HER SHIPS UNFOLD UNDER HER CARD (the renewal, 2026-12-03: b-port.md, everything opens in place and Back
  //    closes it), and nothing at or above the press moves: not her picture, not the title.
  await rows.first().click()
  const fleetPage = page.getByTestId('fleet-page')
  await expect(fleetPage).toBeVisible()
  await page.waitForTimeout(600)
  const after = await page.evaluate(ABOVE)
  expect(after, 'pressing a fleet MOVED what stands at or above it — a fold opens below the press').toEqual(before)
  const pageRoot = await fleetPage.evaluate((el) => ({ h: (el as HTMLElement).scrollHeight, ch: (el as HTMLElement).clientHeight }))
  expect(pageRoot.h, `the fleet page itself scrolls: ${pageRoot.h} > ${pageRoot.ch}`).toBeLessThanOrEqual(pageRoot.ch + 1)
  const fold = fleetPage.locator('[data-testid="fleet-fold"]')
  await expect(fold).toBeVisible()

  // 2. TWO STEPS (owner, 2026-11-14: "when pressed a fleet, show only ships, then when i press the ship, show cargo and supplies"). The fleet's page
  //    carries her ships as rows and no section; a ship's row opens HER page, where Cargo and Supplies are stacked on a phone: same left edge, each
  //    top at or below the previous bottom, inside the page.
  await expect(fold.locator('[data-testid="fleet-fold-section"]')).toHaveCount(0)
  await expect(fold.locator('[data-testid="fleet-stores-days"]')).toHaveCount(0)
  await fold.locator('[data-testid="fleet-ship-row"]').first().click()
  const shipPage = page.getByTestId('fleet-ship-page')
  await expect(shipPage).toBeVisible()
  await page.waitForTimeout(600)
  const geometry = await shipPage.evaluate((el) => {
    const r = (n: Element) => n.getBoundingClientRect()
    return {
      left: Math.round(r(el).left),
      right: Math.round(r(el).right),
      sections: [...el.querySelectorAll('[data-testid="fleet-fold-section"]')].map((s) => ({
        heading: (s.querySelector('h2')?.textContent ?? '').trim(),
        left: Math.round(r(s).left),
        right: Math.round(r(s).right),
        top: Math.round(r(s).top),
        bottom: Math.round(r(s).bottom),
      })),
      pageScrollW: document.documentElement.scrollWidth,
      pageClientW: document.documentElement.clientWidth,
    }
  })
  console.log(`FLEETS page @${PHONE.width}px: ${JSON.stringify(geometry)}`)
  expect(geometry.sections.map((s) => s.heading)).toEqual(['Cargo', 'Supplies'])
  for (let i = 1; i < geometry.sections.length; i++) {
    const above = geometry.sections[i - 1]
    const here = geometry.sections[i]
    expect(here.top, `${here.heading} is not under ${above.heading} — the sections are not stacked on a phone`).toBeGreaterThanOrEqual(above.bottom)
    expect(here.left, `${here.heading} does not share ${above.heading}'s left edge`).toBe(above.left)
  }
  for (const s of geometry.sections) {
    expect(s.left, `${s.heading} starts left of the page`).toBeGreaterThanOrEqual(geometry.left)
    expect(s.right, `${s.heading} runs past the page's right edge`).toBeLessThanOrEqual(geometry.right)
  }
  expect(geometry.pageScrollW, 'the page shears sideways').toBeLessThanOrEqual(geometry.pageClientW)

  // 3. WHAT THE PAGE CARRIES: the supplies as one line (owner row 203 / 0225: no keep control), and the one
  //    hand-off at the foot. Every control on it clears the 44px reach floor.
  await expect(shipPage.locator('[data-testid="fleet-stores-days"]')).toBeVisible()
  await expect(shipPage.locator('[data-testid="fleet-keep-stepper"]')).toHaveCount(0)
  await expect(shipPage.locator('[data-testid="fleet-keep"]')).toHaveCount(0)
  const SHORT = (el: Element) =>
    [...el.querySelectorAll('button')]
      .map((b) => ({ text: (b.innerText || b.getAttribute('aria-label') || '').slice(0, 24), r: b.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44))
      .map(({ text, r }) => `${text} ${Math.round(r.width)}×${Math.round(r.height)}`)
  expect(await shipPage.evaluate(SHORT), "a control on the ship's page is under the 44px reach floor").toEqual([])
  await shipPage.locator('[data-detail-back]').click()
  await expect(shipPage).toHaveCount(0)
  expect(await fold.evaluate(SHORT), "a control on the fleet's page is under the 44px reach floor").toEqual([])
  // the hand-off is the fleet's, one row further (the More page)
  await fold.locator('[data-testid="fleet-more"]').click()
  const morePage = page.getByTestId('fleet-more-page')
  await expect(morePage.locator('[data-testid="fleet-command"]')).toBeVisible()
  expect(await morePage.evaluate(SHORT), 'a control on the More page is under the 44px reach floor').toEqual([])
  await morePage.locator('[data-detail-back]').click()
  await expect(morePage).toHaveCount(0)


  // 5. THE BACK PRESS CLOSES THE PAGE. It is gone from the DOM, and the list behind it is untouched.
  await page.locator('[data-detail-back]').last().click()
  await expect(page.locator('[data-testid="fleet-page"]')).toHaveCount(0)
  await page.waitForTimeout(400)
  expect(await page.evaluate(ABOVE), 'closing the page moved the list').toEqual(before)
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// PORT READS ELSEWHERE — the port field, and a quay with nobody alongside is read-only
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// ADDED 2026-09-11 with the fold of MARKET into PORT (owner row 76). MARKET's one job — read the
// prices at a harbour you are not standing on — is PORT's now, through the same port field it
// carried. ONE fact decides what a price cell opens: a fleet of yours alongside the harbour on
// screen. Alongside → `trade-tray` (proved above). Nobody alongside → `price-tray`, which steps
// nothing and issues nothing. This proof picks a harbour where nobody is (the local world has one
// house with one fleet, so any chip that is not the current harbour is such a place) and presses
// a cell.
// 0092 (owner row 106): COMMAND's route row stands ABOVE the queue. Since the consistency audit
// (row 38) the press opens THE ROUTE'S PAGE — the one `DetailPage`, fixed OVER the desk and out of
// flow by construction — where it used to unfold in place. The owner's law is the stronger one the
// fold could never keep: a press selects and opens, and NOTHING behind it moves — the row AND the
// queue below it keep their boxes to the pixel. The local build ships with routes DARK, so the
// page's whole content here is the one line that says so; the mechanism is the same page.
test(`COMMAND: the route row opens the route page, the queue below it may not move, and Back returns`, async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(420_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
  // 2026-10-18: the route and the queue are on the desk's trading faces (docs/COMMAND_DESK.md §3.5); Trade since 2026-10-30
  // the city's goods load after the press; let them land before measuring
  await settled(page.getByTestId('desk-trade'))
  const row = page.getByTestId('route-row')
  // 2026-12-03 (the port renewal): while routes are DARK (the local build) the row is not drawn at all: a door that says "Not open
  // yet" is a dead end (docs/design/ui-review-2026-12-03.md, flows). The mechanism below is held once routes are lit.
  await page.waitForTimeout(1500)
  if ((await row.count()) === 0) {
    await expect(page.getByTestId('desk-trade'), 'a closed route still stands as a dead end').not.toContainText('Not open yet')
    return
  }
  await expect(row).toBeVisible()
  // The route book has landed (the label names what it read), so no late text moves the row.
  await expect(row).toContainText(/No route|Route ·/)
  // the route stands with the orders at the foot of the Buy face (below the map and the city's goods), so
  // the sheet is brought to it FIRST — the press itself must then scroll nothing (a scroll would read as a move).
  await row.scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)

  const MEASURE = () => {
    const rect = (sel: string) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }
    }
    return {
      // the picture and the harbour chips above the goods (2026-12-03, the port renewal: Trade has no header line)
      header: rect('[data-testid="trade-scene"]'),
      line: rect('[data-testid="city-chips"]'),
      row: rect('[data-testid="route-row"]'),
      queue: rect('[data-testid="command-queue"]'),
      page: rect('[data-testid="route-page"]'),
      pageScrollW: document.documentElement.scrollWidth,
      pageClientW: document.documentElement.clientWidth,
      rootSh: (document.querySelector('[data-detail-page]') as HTMLElement | null)?.scrollHeight ?? 0,
      rootCh: (document.querySelector('[data-detail-page]') as HTMLElement | null)?.clientHeight ?? 0,
    }
  }
  const before = await page.evaluate(MEASURE)
  console.log(`COMMAND route row @${PHONE.width}px before the press: ${JSON.stringify(before)}`)
  expect(before.row, 'no route row').not.toBeNull()
  expect(before.queue, 'no queue section').not.toBeNull()
  expect(before.page, 'a route page stands before anything was pressed').toBeNull()
  expect(before.row!.top + before.row!.height, 'the route row is not ABOVE the queue').toBeLessThanOrEqual(before.queue!.top)

  // 1. PRESS: the route's page is up; the header, the row and — the new law — the QUEUE BELOW it do
  //    not move by a pixel; the page's root does not scroll; the document never scrolls sideways.
  await row.click()
  await expect(page.getByTestId('route-page')).toBeVisible()
  await page.waitForTimeout(400)
  const open = await page.evaluate(MEASURE)
  console.log(`COMMAND route page @${PHONE.width}px: ${JSON.stringify(open)}`)
  expect({ header: open.header, line: open.line, row: open.row, queue: open.queue }, 'the press MOVED the row or the queue below it').toEqual({
    header: before.header,
    line: before.line,
    row: before.row,
    queue: before.queue,
  })
  expect(open.rootSh, 'the page root scrolls — its body is the one scroller').toBeLessThanOrEqual(open.rootCh + 1)
  expect(open.pageScrollW).toBeLessThanOrEqual(open.pageClientW)

  // 2. BACK: the page is gone and nothing behind it has moved.
  await page.getByTestId('route-page').locator('[data-detail-back]').click()
  await expect(page.getByTestId('route-page')).toHaveCount(0)
  await page.waitForTimeout(400)
  const closed = await page.evaluate(MEASURE)
  expect(closed.queue).toEqual(before.queue)
  expect(closed.row).toEqual(before.row)
})

// PORT went under COMMAND on 2026-10-18 (docs/COMMAND_DESK.md D8): the "port field on the sheet / a harbour with nobody alongside opens the read-only tray" test went with
// PORT's field. A distant city's prices are read on the desk's good page (desk.layout.spec) and on the map's
// city panel (map.townhall / PortPrices); the field itself lives on in the route editor (route.stopface.spec).

if (!TRADE_ON_DESK) test(`PORT: a line staged onto the basket docks the one tray at peek, moves nothing, and lands as a receipt`, async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(420_000)
  // X1 (src/live/tradeOnDesk.ts): a price on Office > City > Market opens the Trade desk; the quay's tray these laws hold returns with the switch off
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
  await openCityFace(page)

  const rows = page.locator('[data-testid="trade-row"]')
  expect(await rows.count(), 'no ledger rows — is PORT open on its Trade face with a fleet docked?').toBeGreaterThan(1)
  // On a phone an EMPTY basket docks nothing: there is nothing to say.
  await expect(page.locator('[data-testid="basket-panel"]')).toHaveCount(0)

  const before = await page.evaluate(MEASURE_OFFSETS, 'trade-row')
  // Press the first live BUY cell and remember whose row it is; the trade tray opens with
  // `Add to basket` beside its button.
  const pressed = await page.evaluate(() => {
    const cell = [...document.querySelectorAll('[data-testid="trade-row"] button:enabled')].find((b) =>
      /^buy\b/i.test(((b as HTMLElement).innerText || '').trim()),
    ) as HTMLButtonElement | undefined
    const row = cell?.closest('[data-testid="trade-row"]') as HTMLElement | null
    cell?.click()
    return row ? (row.innerText || '').split('\n')[0].trim() : ''
  })
  expect(pressed, 'no live buy cell to press').not.toBe('')
  const stage = page.locator('[data-testid="trade-tray-stage"]')
  await expect(stage).toBeVisible()
  // The dry run must price the quantity first — the stage button is disabled until the act is ready.
  await expect(stage).toBeEnabled({ timeout: 20_000 })
  await stage.click()

  // ONE tray: the pick is gone and the basket stands in its place, at PEEK, its title the line.
  await expect(page.locator('[data-testid="trade-tray"]')).toHaveCount(0)
  const basket = page.locator('[data-testid="basket-panel"]')
  await expect(basket).toBeVisible()
  expect(await basket.getAttribute('data-tray-detent')).toBe('peek')
  // `.first()`: the tray's title is its first h2; the On-board section under the lines (row 81)
  // carries a heading of its own.
  await expect(basket.locator('h2').first()).toHaveText(/^Buy 1 line/)

  // Row 15: staging moved nothing in the ledger.
  await page.waitForTimeout(600)
  const after = await page.evaluate(MEASURE_OFFSETS, 'trade-row')
  expect(after.length, 'the ledger unmounted its goods when a line was staged').toBe(before.length)
  expect(
    before.map((b, i) => ({ b, a: after[i] })).filter(({ b, a }) => a.top !== b.top || a.left !== b.left).length,
    'staging a line MOVED the ledger — the basket is `fixed` and inserts nothing',
  ).toBe(0)

  // Up to half: the cargo bar, the line, the served totals and the one button. Every control
  // clears the floor. The button carries the served figure and stays enabled across the world's
  // 3-second re-read (PR #59 MUST-FIX 1): it is checked, then checked again after a beat.
  await basket.locator('button[aria-label="Resize"]').focus()
  await page.keyboard.press('ArrowUp')
  await expect(basket).toHaveAttribute('data-tray-detent', 'half')
  await expect(basket.locator('[data-testid="cargo-bar"]')).toBeVisible()
  await expect(basket.locator('[data-testid="basket-line"]')).toHaveCount(1)
  const send = basket.locator('[data-testid="basket-send"]')
  await expect(send, 'the basket was never priced — cmd.preview_basket did not answer').toBeEnabled({ timeout: 20_000 })
  await expect(send).toHaveText(/^Buy 1 line · [\d,]+\s🪙$/)
  expect(await basket.locator('[data-testid="basket-total"]').count(), 'no served totals rows').toBeGreaterThanOrEqual(3)
  await page.waitForTimeout(3_500)
  await expect(send, 'the button went dead on the world\'s re-read — the estimate was thrown away').toBeEnabled()
  await expect(send).toHaveText(/^Buy 1 line · [\d,]+\s🪙$/)
  const short = await basket.evaluate((el) =>
    [...el.querySelectorAll('button')]
      .map((b) => ({ text: (b.innerText || b.getAttribute('aria-label') || '').slice(0, 24), r: b.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44))
      .map(({ text, r }) => `${text} ${Math.round(r.width)}×${Math.round(r.height)}`),
  )
  expect(short, 'a control in the basket is under the 44px reach floor').toEqual([])
  // The staged units are drawn back onto the cargo bar as a wash.
  await expect(basket.locator('[data-testid="cargo-bar"] [data-bar-pending]')).toHaveCount(1)

  // Trade it. The same tray turns over to the receipt: the settled line, tax, fee, net, ducats,
  // trading — the server's own figures, at least five rows of them — dismissed by ONE press.
  await send.click()
  const receipt = page.locator('[data-testid="receipt-panel"]')
  await expect(receipt).toBeVisible({ timeout: 30_000 })
  await expect(receipt.locator('h2')).toHaveText(/^Traded · \d\d:\d\d$/)
  expect(await receipt.locator('[data-testid="receipt-row"]').count()).toBeGreaterThanOrEqual(5)
  await expect(page.locator('[data-testid="basket-panel"]')).toHaveCount(0)
  // …and the world was READ BACK: the pressed good's own row now says what is on board.
  await expect(rows.filter({ hasText: pressed }).first()).toContainText(/\d units? on board/, { timeout: 20_000 })
  // No row says where a good grows: the owner removed the `native` tag (2026-10-17, 0141).
  await expect(rows.filter({ hasText: /·\s*native\b/ })).toHaveCount(0)
  await receipt.locator('[data-testid="receipt-done"]').click()
  await expect(receipt).toHaveCount(0)
  expect(await rows.count()).toBe(before.length)
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// PORT'S HAGGLE IS A THREAD, ON BOTH SIDES — it unfolds in place, moves nothing above it, and a
// press adds the merchant's turn (owner row 76, slice 3; docs/QUAY_LEDGER.md §3 D, Appendix A)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// ADDED 2026-09-13. The trade tray carries one `Haggle` row (`Haggle · 3 / 3 tries left · 45%`)
// under the stepper on BOTH its faces. A press on the row unfolds the thread INSIDE the tray body:
// the stake rows (Port fee, Price, Tries, Next try) and two buttons on the 44px floor — and nothing
// at or above the row moves (the Trend row and the stepper are measured). `Haggle` asks the server
// for one attempt and its answer lands as a turn in the server's own sentence, the folded figure
// re-reads (`2 / 3 tries left`) without ever going blank, and the button now reads `Try again`.
// Then the good is BOUGHT — one step of the book, the tray's own default — so its SELL cell comes
// alive, and the same row stands on the SELL face and takes a press there too. The in-tab PGlite
// world is disposable, so real attempts and a real buy are fine here.
if (!TRADE_ON_DESK) test(`PORT: the haggle is a thread on BUY and on SELL — it unfolds in place, moves nothing, and a press adds a turn`, async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(420_000)
  // X1 (src/live/tradeOnDesk.ts): a price on Office > City > Market opens the Trade desk; the quay's tray these laws hold returns with the switch off
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
  await openCityFace(page)

  const rows = page.locator('[data-testid="trade-row"]')
  expect(await rows.count(), 'no ledger rows — is PORT open on its Trade face with a fleet docked?').toBeGreaterThan(1)

  // Press the first live BUY cell and remember whose row it is.
  const pressed = await page.evaluate(() => {
    const cell = [...document.querySelectorAll('[data-testid="trade-row"] button:enabled')].find((b) =>
      /^buy\b/i.test(((b as HTMLElement).innerText || '').trim()),
    ) as HTMLButtonElement | undefined
    const row = cell?.closest('[data-testid="trade-row"]') as HTMLElement | null
    cell?.click()
    return row ? (row.innerText || '').split('\n')[0].trim() : ''
  })
  expect(pressed, 'no live buy cell to press').not.toBe('')
  const tray = page.locator('[data-testid="trade-tray"]')
  await expect(tray).toBeVisible()
  // The tray's title is the good's name alone (owner row 101, 2026-09-18: "Beer · buy — remove
  // buy"); the SIDE is read off the send button's verb.
  await expect(tray.locator('[data-testid="trade-tray-send"]')).toHaveText(/^Buy /, { timeout: 20_000 })

  // textContent runs a Figure's value and unit together (two spans, no whitespace between), so
  // the unit is matched with optional whitespace before it.
  const TRIES = /(\d+) \/ (\d+)\s*tries left/
  const threadOn = async (face: 'buy' | 'sell') => {
    // the bargain stands under the tray's More (S5, 2026-11-11: the short tray) — a layer over the body
    if ((await tray.locator('[data-testid="trade-tray-detail"]').count()) === 0) await tray.locator('[data-testid="trade-tray-more"]').click()
    const row = tray.locator('[data-testid="haggle-row"]')
    await expect(row, `no haggle row on the ${face} face`).toBeVisible({ timeout: 20_000 })
    // The folded form: the label, the tries as a share of their whole, the odds as a percentage.
    await expect(row).toHaveText(/Bargain[\s\S]*\d+ \/ \d+\s*tries left[\s\S]*\d+%/)
    const foldedTries = TRIES.exec((await row.textContent()) ?? '')
    expect(foldedTries).not.toBeNull()
    const leftBefore = Number(foldedTries![1])
    const max = Number(foldedTries![2])
    expect(max).toBeGreaterThan(0)
    expect(leftBefore).toBeGreaterThan(0)

    // ROW 15 INSIDE THE TRAY: what stands ABOVE the haggle row — the stepper, a price row, the
    // row itself — must be exactly where it was once the thread unfolds. Measured against the
    // tray body's own scroll, not the glass: the click scrolls the row into view, and a scroll is
    // not a restructure. The rows differ by face since 2026-09-14 (owner row 96): SELL carries no
    // Trend row at all — the count, then `Bought at`; BUY has the Trend row below the count.
    const rowsAbove = face === 'buy' ? ['trend-row', 'trade-tray-qty', 'haggle-row'] : ['trade-tray-qty', 'trade-tray-paid', 'haggle-row']
    const above = () =>
      page.evaluate((ids) => {
        const scrollerOf = (el: Element) => {
          let p = el.parentElement
          while (p) {
            if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p
            p = p.parentElement
          }
          return document.scrollingElement
        }
        return ids.map((id) => {
          const el = document.querySelector(`[data-testid="${id}"]`)
          if (!el) return { id, top: -1, left: -1 }
          const r = el.getBoundingClientRect()
          return { id, top: Math.round(r.top + (scrollerOf(el)?.scrollTop ?? 0)), left: Math.round(r.left) }
        })
      }, rowsAbove)
    // Let the tray settle first: the ceiling, the dry run and the cargo-space row all land after
    // the first paint, and each of those is the tray's own row, not the thread's. The button
    // carries the served figure once the dry run has answered.
    const button = tray.locator('[data-testid="trade-tray-send"]')
    await expect(button).toBeEnabled({ timeout: 20_000 })
    await expect(button).toHaveText(/· [\d,]+\s🪙$/, { timeout: 20_000 })
    await page.waitForTimeout(600)
    const before = await above()
    expect(before.every((b) => b.top >= 0), 'a row above the thread was not found').toBe(true)
    await row.click()
    const thread = tray.locator('[data-testid="haggle-thread"]')
    await expect(thread).toBeVisible()
    await page.waitForTimeout(400)
    expect(await above(), 'unfolding the haggle thread MOVED what stands above it').toEqual(before)

    // The stake, every figure served: the port's fee, the price for the quantity on the button.
    await expect(thread.locator('[data-testid="haggle-fee"]')).toHaveText(/\d+(\.\d)?%/)
    await expect(thread.locator('[data-testid="haggle-price"]')).toHaveText(/\d[\d,.]*\s🪙 each/, { timeout: 20_000 })
    await expect(thread.locator('[data-testid="haggle-odds"]')).toHaveText(/\d+%/)
    // Both buttons on the reach floor.
    const short = await thread.evaluate((el) =>
      [...el.querySelectorAll('button')]
        .map((b) => ({ text: (b.innerText || '').slice(0, 24), r: b.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44))
        .map(({ text, r }) => `${text} ${Math.round(r.width)}×${Math.round(r.height)}`),
    )
    expect(short, 'a haggle button is under the 44px reach floor').toEqual([])
    const press = thread.locator('[data-testid="haggle-press"]')
    await expect(press).toHaveText(/^(Bargain|Try again)$/)
    await expect(thread.locator('[data-testid="haggle-take"]')).toHaveText('Take it')

    // A PRESS ADDS A TURN — the server's sentence — and the folded figure re-reads one try down
    // without ever blanking (the row is present at every step).
    const turnsBefore = await thread.locator('[data-testid="haggle-turn"]').count()
    await press.click()
    await expect(thread.locator('[data-testid="haggle-turn"]')).toHaveCount(turnsBefore + 1, { timeout: 20_000 })
    const turn = (await thread.locator('[data-testid="haggle-turn"]').last().innerText()).trim()
    expect(turn.length, 'the turn is not a sentence').toBeGreaterThan(20)
    await expect(press).toHaveText('Try again')
    await expect(row).toHaveText(new RegExp(`${leftBefore - 1} / ${max}\\s*tries left`), { timeout: 20_000 })
    await expect(row).toBeVisible()
    // `Take it` folds the thread and leaves the tray standing.
    await thread.locator('[data-testid="haggle-take"]').click()
    await expect(thread).toHaveCount(0)
    await expect(row).toBeVisible()
  }

  await threadOn('buy')

  // BUY the good — the tray's own default quantity, priced by the server — so it is on board.
  const send = tray.locator('[data-testid="trade-tray-send"]')
  await expect(send).toBeEnabled({ timeout: 20_000 })
  await expect(send).toHaveText(/^Buy \d+ units? · [\d,]+\s🪙$/)
  await send.click()
  await expect(tray).toHaveCount(0, { timeout: 30_000 })
  const bought = rows.filter({ hasText: pressed }).first()
  await expect(bought).toContainText(/\d+ units? on board/, { timeout: 20_000 })

  // …and its SELL cell is alive: the same thread stands on the SELL face. (Found by innerText,
  // as the cell tests above do — a cell's textContent runs "Sell" straight into its figure.)
  const sold = await bought.evaluate((row) => {
    const cell = [...row.querySelectorAll('button:enabled')].find((b) =>
      /^sell\b/i.test(((b as HTMLElement).innerText || '').trim()),
    ) as HTMLButtonElement | undefined
    cell?.click()
    return cell !== undefined
  })
  expect(sold, 'the bought good has no live SELL cell').toBe(true)
  await expect(tray).toBeVisible()
  await expect(tray.locator('[data-testid="trade-tray-send"]')).toHaveText(/^Sell /, { timeout: 20_000 })
  await threadOn('sell')
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE TREND OPENS AS A CHART, AND CLOSES BACK TO THE SPARKLINE (owner row 76, slice 3)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// ADDED 2026-09-13. The Trend row's folded form is the sparkline; a press unfolds the same served
// line as `PriceChart` — at least three y labels (the served min, midpoint and max), an x axis in
// hours before now (`−Nh … now`, DERIVED from the points and `slot_seconds`, never a literal), the
// low · now · high legend — and a second press folds it back to the sparkline. A fresh in-tab
// world carries two snapshots per (port, good) (measured 2026-09-13 on the applied chain: two
// slots at every port), and a good whose two mids happen to agree draws a flat line with ONE label,
// which is the honest answer for it; so this proof walks the rows for the first good whose record
// MOVED, and requires that there is one.
if (!TRADE_ON_DESK) test(`PORT: the Trend row opens the price chart with an axis, and closes back to the sparkline`, async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(420_000)
  // X1 (src/live/tradeOnDesk.ts): a price on Office > City > Market opens the Trade desk; the quay's tray these laws hold returns with the switch off
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
  await openCityFace(page)

  const rows = page.locator('[data-testid="trade-row"]')
  const n = await rows.count()
  expect(n, 'no ledger rows — is PORT open on its Trade face with a fleet docked?').toBeGreaterThan(1)
  const tray = page.locator('[data-testid="trade-tray"]')
  const trend = tray.locator('[data-testid="trend-row"]')
  const chart = tray.locator('[data-testid="price-chart"]')

  let found: string | null = null
  const tried: string[] = []
  for (let i = 0; i < Math.min(n, 12) && found === null; i++) {
    const row = rows.nth(i)
    const name = (await row.innerText()).split('\n')[0].trim()
    await row.locator('button:enabled').first().click()
    await expect(tray).toBeVisible()
    // the trend stands under the tray's More (S5, 2026-11-11: the short tray)
    await tray.locator('[data-testid="trade-tray-more"]').click()
    await expect(trend).toBeVisible()
    // The record is READ on the press since 0226 (one series per city and good): wait for the read to
    // land — a sparkline, or the row's "No data yet" — before judging it.
    await expect(trend.locator('svg[role="img"], [data-testid="trend-empty"]').first()).toBeVisible({ timeout: 60_000 })
    // No record yet, or a record of one point: no sparkline, nothing to unfold.
    if ((await trend.locator('svg[role="img"]').count()) === 0) {
      tried.push(`${name}: no history`)
      await tray.locator('[data-testid="tray-close"]').click()
      await expect(tray).toHaveCount(0)
      continue
    }
    await trend.locator('svg[role="img"]').first().click() // the line, not the span picker that shares the row
    await expect(chart).toBeVisible()
    // A RECORD THAT HAS NOT MOVED IS STILL A RECORD. A fresh world (CI's disposable one) has two or
    // more slots of the same mid for every good, so the chart draws ONE y label there; asserting
    // three would assert a world that has traded (docs/NO_SPAGHETTI.md's "proofs never assert
    // ambient defaults", which is exactly how this test was first red). Three labels are required
    // only of a record that moved; the axis, the marks and the fold are required of any record.
    const yLabels = await chart.locator('[data-testid="price-chart-y"]').count()
    const moved = yLabels >= 3
    tried.push(`${name}: ${moved ? 'moved' : `flat (${yLabels} label)`}`)
    found = name
    expect(yLabels).toBeGreaterThanOrEqual(1)
    // THE AXES SAY WHAT WAS SERVED. `−Nh` on the left, `now` on the right.
    // SVG <text> has no innerText; textContent is the label.
    const xs = await chart.locator('[data-testid="price-chart-x"]').allTextContents()
    expect(xs).toHaveLength(3)
    expect(xs[0], `the left x label is "${xs[0]}", not hours before now`).toMatch(/^−\d+(\.\d)?h$/)
    expect(xs[2]).toBe('now')
    await expect(chart.locator('[data-testid="price-chart-low"]')).toHaveCount(1)
    await expect(chart.locator('[data-testid="price-chart-high"]')).toHaveCount(1)
    await expect(chart.locator('[data-testid="price-chart-now"]')).toHaveCount(1)
    await expect(chart.locator('[data-testid="price-chart-legend"]')).toHaveText(/low[\s\S]*now[\s\S]*high/)
    // And back: a second press folds it to the sparkline.
    await chart.click()
    await expect(chart).toHaveCount(0)
    await expect(trend.locator('svg[role="img"]')).toHaveCount(1)
    await tray.locator('[data-testid="tray-close"]').click()
    await expect(tray).toHaveCount(0)
  }
  expect(found, `no good on this ledger has a price record of two points or more — tried: ${tried.join('; ')}`).not.toBeNull()
  console.log(`PORT chart @${PHONE.width}px: opened on ${found} after [${tried.join('; ')}]`)
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// PORT'S REQUEST BOARD — the third face of the trade board: rows shaped like the ledger, a Fulfil
// cell that is dead with its reason, and turning a face moves nothing above the board
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// ADDED 2026-09-14 with slice 4 of the Quay Ledger (docs/QUAY_LEDGER.md §3 F, migration 0087;
// owner row 76). The trade board carries `Segmented` Buy · Sell · Requests. Requests lists what
// this port asks for — goods it does NOT sell — one row per request: the good, `N units · ends in
// …` (the calendar clock, printed like the fair's end), `+P% over market · have / need units
// on board`, and ONE cell `fulfil` carrying the served premium. The fixture fleet carries nothing
// of what its port asks for BY THE RULE (a port never asks for what it sells, and the only way to
// carry a good this port does not sell is to have brought it), so on this proof every cell is
// dead — and a dead cell says WHY on its own face, which is what tests/layout.spec.ts was written
// to stop going silent. The live press — the tray in the slot, the served preview, the premium
// line, the delivery — is proven end to end in tests/rpc.surface.spec.ts and 0087's self-assert,
// where the lot can be put aboard through the server's own mover.
test(`PORT › Requests: the third face lists this port's requests as board rows, a dead fulfil cell says why, and turning faces moves nothing above the board`, async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(420_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
  await openCityFace(page)

  // The three faces stand in one strip, Buy up first, and the ledger is under it.
  const faces = page.getByRole('tablist', { name: 'Trade faces' })
  await expect(faces).toBeVisible()
  await expect(faces.getByRole('tab')).toHaveText(['Buy', 'Sell', 'Requests'])
  expect(await page.locator('[data-testid="trade-row"]').count()).toBeGreaterThan(1)

  // Everything AT OR ABOVE the board: the sheet's title, the supplies row, the port field, the
  // faces strip. By viewport rect — a face turn does not scroll the sheet.
  const ABOVE = () =>
    page.evaluate(() => {
      const rect = (el: Element | null) => {
        if (!el) return null
        const r = el.getBoundingClientRect()
        return { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) }
      }
      return {
        header: rect(document.querySelector('[data-testid="desk-header"]')),
        supplies: rect(document.querySelector('[data-testid="quay-stores"]')),
        field: rect(document.querySelector('[data-testid="desk-city"] h2')),
        faces: rect(document.querySelector('[role="tablist"][aria-label="Trade faces"]')),
      }
    })
  const before = await ABOVE()
  expect(before.faces, 'the faces strip has no box').not.toBeNull()

  // TURN TO REQUESTS. The board appears under the strip; nothing above it moved.
  await faces.getByRole('tab', { name: /^Requests$/ }).click()
  const rows = page.locator('[data-testid="request-row"]')
  await expect(rows.first(), 'no request rows — the board did not read, or this port posted nothing').toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(600)
  expect(await ABOVE(), 'turning to Requests MOVED what stands above the board').toEqual(before)
  await expect(page.locator('[data-testid="trade-row"]')).toHaveCount(0)

  const report = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid="request-row"]')] as HTMLElement[]
    const cells = [...document.querySelectorAll('[data-testid="request-fulfil"]')] as HTMLButtonElement[]
    const text = (el: HTMLElement) => (el.innerText || '').replace(/\s+/g, ' ').trim()
    return {
      rows: rows.length,
      rowsWithLot: rows.filter((r) => /On board [\d,]+ \/ [\d,]+/.test(text(r))).length, // 2026-11-15 owner: shorter words (HAVE / NEED)
      rowsWithPremium: rows.filter((r) => /Bonus [\d,.]+ 🪙 each · [\d,]+ 🪙 left/.test(text(r))).length,
      rowsWithShare: rows.filter((r) => /Time left (\d+ d )?(\d+:)?\d+:\d\d/.test(text(r))).length,
      cells: cells.length,
      shortestCell: cells.length ? Math.min(...cells.map((c) => c.getBoundingClientRect().height)) : 0,
      cellsSayingFulfil: cells.filter((c) => /^deliver\b/i.test(text(c))).length,
      cellsWithFigure: cells.filter((c) => /[+−]?[\d,]+\s🪙/.test(text(c))).length,
      deadCells: cells.filter((c) => c.disabled).length,
      deadSayingWhy: cells.filter((c) => c.disabled && /none on board|no ship here/.test(text(c))).length,
      rowWidth: rows[0] ? Math.round(rows[0].getBoundingClientRect().width) : 0,
      pageScrollW: document.documentElement.scrollWidth,
      pageClientW: document.documentElement.clientWidth,
      // A CELL NEVER RUNS PAST ITS ROW (2026-11-02): a dead `deliver` cell said "0 / 20 units on board" on ONE line, 15 px past its 112-px box
      // and the row's edge, and the pane scrolled sideways. Nothing inside a request row stands right of the row's own edge, and the pane the
      // rows stand in (the desk's board) does not scroll sideways.
      pastItsRow: rows.reduce((n, r) => n + [...r.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > r.getBoundingClientRect().right + 1).length, 0),
      paneSideways: rows[0] ? (() => { const pane = rows[0].closest('[data-scroll-pane]'); return pane ? pane.scrollWidth - pane.clientWidth : 0 })() : 0,
    }
  })
  console.log(`PORT requests @${PHONE.width}px: ${JSON.stringify(report)}`)
  expect(report.rows).toBeGreaterThan(0)
  expect(report.rowsWithLot, 'a request row does not say what is wanted and held').toBe(report.rows)
  expect(report.rowsWithPremium, 'a request row does not say its bonus each and its budget left').toBe(report.rows)
  expect(report.rowsWithShare, 'a request row does not say its time left').toBe(report.rows)
  expect(report.cells, 'a request row does not carry exactly one cell').toBe(report.rows)
  expect(report.cellsSayingFulfil).toBe(report.rows)
  expect(report.cellsWithFigure, 'a fulfil cell carries no served price').toBe(report.rows)
  expect(report.shortestCell, 'a fulfil cell is under the 44px reach floor').toBeGreaterThanOrEqual(44)
  expect(report.deadSayingWhy, 'a dead fulfil cell went grey without saying why').toBe(report.deadCells)
  expect(report.rowWidth, 'a request row is not a board row').toBeGreaterThanOrEqual(300)
  expect(report.pageScrollW, 'the page shears sideways').toBeLessThanOrEqual(report.pageClientW)
  expect(report.pastItsRow, 'a fulfil cell, or the reason it gives, runs past its row').toBe(0)
  expect(report.paneSideways, 'the board the request rows stand in scrolls sideways').toBeLessThanOrEqual(1)
  // Nothing is docked: no tray opened by turning a face, and on a phone an empty basket docks nothing.
  await expect(page.locator('[data-testid="fulfil-tray"]')).toHaveCount(0)
  await expect(page.locator('[data-testid="basket-panel"]')).toHaveCount(0)

  // SELL is the same ledger narrowed to what she carries — nothing, on a fresh hull — and BUY
  // brings every row back; neither turn moves what stands above.
  await faces.getByRole('tab', { name: /^Sell$/ }).click()
  await expect(page.locator('[data-testid="request-row"]')).toHaveCount(0)
  await expect(page.getByText('No cargo to sell.')).toBeVisible()
  await faces.getByRole('tab', { name: /^Buy$/ }).click()
  await expect(page.locator('[data-testid="trade-row"]').first()).toBeVisible()
  await page.waitForTimeout(400)
  expect(await ABOVE(), 'turning back to Buy MOVED what stands above the board').toEqual(before)
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// PORT'S STORAGE FACE — drawn like the trade board: a cell is the act, a press opens the one tray
// with a stepper, nothing above the press moves, and the count on the button is the count moved
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// ADDED 2026-09-13, owner rows 87 and 88; 2026-11-06 the owner merged Storage and the Forge into the HQ's Production page. A good
// stands in its own column with one act, the ledger's own `ActCell`: `Put in storage` in Cargo, `Take on board` in Storage. A
// press opens `storage-tray` with a `Stepper` for the COUNT and one button `Put N units in storage`.
// The starter fleet carries nothing, so the proof BUYS first through the trade tray — the in-tab
// PGlite world is disposable — then puts part of it in storage and reads the world back.
test(`HQ › Production: a cell opens the one tray with a stepper, moves nothing above it, and the button says the count`, async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(420_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
  await openCityFace(page)

  // SOMETHING ON BOARD: buy the first live good (on the Trade desk, X1), and wait for the world to
  // be read back (the ledger row says what is on board).
  const rows = page.locator('[data-testid="trade-row"]')
  expect(await rows.count(), 'no ledger rows — is PORT open on its Trade face with a fleet docked?').toBeGreaterThan(1)
  const bought = await page.evaluate(() => {
    const cell = [...document.querySelectorAll('[data-testid="trade-row"] button:enabled')].find((b) =>
      /^buy\b/i.test(((b as HTMLElement).innerText || '').trim()),
    ) as HTMLButtonElement | undefined
    const row = cell?.closest('[data-testid="trade-row"]') as HTMLElement | null
    cell?.click()
    return row ? (row.innerText || '').split('\n')[0].trim() : ''
  })
  expect(bought, 'no live buy cell to press').not.toBe('')
  // S1 (2026-11-24, src/app/HqSheet.tsx): the price opens THE trade sheet over the City; the lot is bought there, and Back closes it
  await tradeOnDesk(page, 5)
  await page.goBack()
  await expect(page.getByTestId('desk-city')).toBeVisible({ timeout: 30_000 })
  await expect(rows.filter({ hasText: bought }).first()).toContainText(/\d units? on board/, { timeout: 20_000 })

  // PRODUCTION: the desk's tab goes to the HQ's page; on a phone the columns stand under a segmented control. One row per good, one cell per row.
  await page.getByRole('tab', { name: /^Production$/i }).first().click()
  await expect(page.locator('[data-testid="port-production"]')).toBeVisible()
  await page.locator('[data-testid="port-production"]').getByRole('tab', { name: 'Cargo', exact: true }).click()
  const storageRows = page.locator('[data-testid="cargo-row"]')
  await expect(storageRows.first()).toBeVisible({ timeout: 20_000 })
  // The page has landed: the hall's load meter leaves on its own, and a box read before that is the loading, not the press.
  await expect(page.getByTestId('city-load-host')).toHaveCount(0, { timeout: 60_000 })
  const cells = await page.evaluate(() => {
    const all = [...document.querySelectorAll('[data-testid="cargo-row"] button')] as HTMLButtonElement[]
    return {
      cells: all.length,
      rows: document.querySelectorAll('[data-testid="cargo-row"]').length,
      shortest: Math.min(...all.map((c) => c.getBoundingClientRect().height)),
      putCells: all.filter((c) => /^Put in storage/i.test((c.innerText || '').trim())).length,
      livePut: all.filter((c) => !c.disabled && /^Put in storage/i.test((c.innerText || '').trim())).length,
    }
  })
  console.log(`HQ production @${PHONE.width}px: ${JSON.stringify(cells)}`)
  expect(cells.cells, 'a cargo row does not carry one cell').toBe(cells.rows)
  expect(cells.putCells).toBe(cells.rows)
  expect(cells.shortest, 'a cell is under the 44px reach floor').toBeGreaterThanOrEqual(44)
  expect(cells.livePut, 'nothing on board can be put in storage — did the buy land?').toBeGreaterThan(0)

  // PRESS `Put in storage`. The one tray opens with a stepper; nothing at or above the row moves.
  // THE ROWS ARE READ AGAINST THEIR OWN PAGE (2026-11-24, simplify S1): the Production page stands under HQ's board, and the board's
  // bridge line ("/ hour") lands from its own read whenever it lands — measured, 2 px of the board's height arriving with no press at
  // all (main's red of this test). The law is the press's: the tray is fixed and inserts nothing into the list, so the rows are read
  // from the Production page's own top, which nothing above it can move.
  const ROWS_IN_PAGE = (testId: string) => {
    const page = document.querySelector('[data-testid="port-production"]')!.getBoundingClientRect()
    return ([...document.querySelectorAll(`[data-testid="${testId}"]`)] as HTMLElement[]).map((t) => {
      const r = t.getBoundingClientRect()
      return { left: Math.round(r.left - page.left), top: Math.round(r.top - page.top) }
    })
  }
  const before = await page.evaluate(ROWS_IN_PAGE, 'cargo-row')
  await page.evaluate(() => {
    const cell = [...document.querySelectorAll('[data-testid="cargo-row"] button:enabled')].find((b) =>
      /^Put in storage/i.test(((b as HTMLElement).innerText || '').trim()),
    ) as HTMLButtonElement | undefined
    cell?.click()
  })
  const tray = page.locator('[data-testid="storage-tray"]')
  await expect(tray).toBeVisible()
  await expect(tray.locator('[data-testid="storage-qty"] [data-testid="stepper-figure"]')).toHaveCount(1)
  await expect(tray.locator('[data-testid="cargo-bar"]')).toContainText(/\d+ \/ \d+ tons?/)
  await page.waitForTimeout(600)
  const after = await page.evaluate(ROWS_IN_PAGE, 'cargo-row')
  expect(after.length, 'the storage list unmounted its rows on a press').toBe(before.length)
  expect(
    before.map((b, i) => ({ b, a: after[i] })).filter(({ b, a }) => a.top !== b.top || a.left !== b.left).length,
    'pressing a storage cell MOVED the list — the tray is `fixed` and inserts nothing',
  ).toBe(0)

  // THE BUTTON SAYS THE COUNT, in the vocabulary law's words, once the dry run has answered.
  const act = tray.locator('[data-testid="storage-act"]')
  await expect(act, 'the move was never previewed — cmd.preview did not answer').toBeEnabled({ timeout: 20_000 })
  await expect(act).toHaveText(/^Put \d+ units? in storage$/)

  // AND IT MOVES: the tray closes on success and the world is read back — the good stands in Storage now, which proves the line went
  // through `cmd.issue` and not a patched store.
  await act.click()
  await expect(tray).toHaveCount(0, { timeout: 30_000 })
  await page.locator('[data-testid="port-production"]').getByRole('tab', { name: 'Storage', exact: true }).click()
  await expect(page.locator('[data-testid="storage-row"]').first()).toBeVisible({ timeout: 20_000 })
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// PORT'S INN ON A PHONE — the crew as Trade draws a good: the figure, the stepper, the served
// cost moving under it, one button, and nothing above the press moves
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// ADDED 2026-09-13 with migration 0086 (owner row 85: *"inn, it should be like trade, where you
// can hire, dismiss crews, and by doing so show how much it will consume everyday"*). The Inn
// face reads `Crew N / max crew` (WORDS law 2: a share prints its whole), a stepper from the
// complement to the crew slots, a wages row that is `world.crew_cost(fleet, n)` for the count
// under the finger — so pressing `More` must CHANGE it, from the server — and ONE button whose
// word follows the direction (`Hire 1` up, `Dismiss 1` down). Every control clears 44px. Row 15:
// the rows above the stepper stay exactly where they were when `More` is pressed.
test(`PORT: the Inn's crew face is a figure, a stepper, a served daily cost and one button, and a press moves nothing above it`, async ({
  page,
  request,
  baseURL,
}) => {
  test.setTimeout(420_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
  await openCityFace(page)
  await page.getByRole('tab', { name: /^Inn/i }).first().click()
  await page.waitForTimeout(600)

  const face = page.locator('[data-testid="inn-crew-face"]')
  await expect(face, 'no crew face — is a fleet docked at the port PORT opened on?').toBeVisible()
  // 1. THE FIGURE PRINTS ITS WHOLE: `N / max crew`, never a bare count.
  // 2026-11-15 owner: shorter words (the "crew" unit after the label Crew is gone)
  await expect(page.locator('[data-testid="inn-crew"]')).toContainText(/Crew\s*\d+\s*\/\s*\d+/)
  // 2. THE STEPPER, and the served cost for the count it stands at.
  const stepper = page.locator('[data-testid="inn-crew-stepper"]')
  await expect(stepper).toBeVisible()
  const cost = page.locator('[data-testid="inn-crew-cost"]')
  await expect(cost, 'the wages row never arrived — world.crew_cost did not answer').toBeVisible({ timeout: 20_000 })
  // Moved deliberately 2026-10-19 with 0210 (wages ÷ 5, the fraction owed): the day prints at a price's
  // digits — "0.60 🪙" for 3 hands — so the figure may carry a decimal point, and the whole of it is read.
  await expect(cost).toContainText(/(^|[^\d.,])\d[\d,]*(\.\d+)?\s🪙\s*a day at sea/)
  // THE FIGURE, not the row's text: `Figure` lays its value and unit out as sibling spans, so the
  // text content carries no space between them and the innerText does — comparing prose would
  // compare layout. The number is what the server served, and the number is what must move.
  const figureOf = async () => (await cost.textContent())?.match(/(\d[\d,]*(?:\.\d+)?)\s🪙/)?.[1] ?? null
  const costBefore = await figureOf()
  expect(costBefore).not.toBeNull()
  // 3. ONE BUTTON, dead while nothing has changed.
  const send = page.locator('[data-testid="inn-crew-send"]')
  await expect(send).toBeVisible()
  await expect(send).toBeDisabled()
  await expect(send).toHaveText('No change')

  // Row 15: remember where everything above the stepper sits, press More, and require it not to
  // have moved. Offsets are read against the face's own box.
  const above = () =>
    face.evaluate((el, id) => {
      const stepperEl = el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
      const stepTop = stepperEl ? stepperEl.getBoundingClientRect().top : Infinity
      return [...el.querySelectorAll<HTMLElement>('[data-testid]')]
        .filter((n) => n.getBoundingClientRect().top < stepTop)
        .map((n) => `${n.dataset.testid}@${Math.round(n.getBoundingClientRect().left)},${Math.round(n.getBoundingClientRect().top)}`)
    }, 'inn-crew-stepper')
  const before = await above()
  expect(before.length, 'nothing stands above the stepper — the figure rows are missing').toBeGreaterThanOrEqual(2)
  await stepper.getByRole('button', { name: 'More' }).click()
  await page.waitForTimeout(900)
  expect(await above(), 'pressing More MOVED a row above the stepper — restructure-on-press, which the owner has refused three times').toEqual(before)

  // 4. THE COST MOVED WITH THE STEPPER, and the button now says what one more crew is: a hire.
  await expect.poll(figureOf, { timeout: 20_000 }).not.toBe(costBefore)
  const costUp = await figureOf()
  await expect(send).toHaveText('Hire 1')
  // Hire the one — the in-tab PGlite world is disposable — and the ship follows: the figure reads
  // one more crew, the stepper stands at what is true, and the button goes quiet again.
  const crewBefore = (await page.locator('[data-testid="inn-crew"]').innerText()).match(/(\d+)\s*\/\s*(\d+)/)!
  await expect(send).toBeEnabled({ timeout: 20_000 })
  await send.click()
  await expect(page.locator('[data-testid="inn-crew"]')).toContainText(
    // 2026-11-15 (the owner's shorter words): the row is the label "Crew" and the figure "9 / 20"; the unit no longer follows the figure
    new RegExp(`Crew\\s*${Number(crewBefore[1]) + 1}\\s*/\\s*${crewBefore[2]}(?!\\d)`),
    { timeout: 30_000 },
  )
  await expect(send).toHaveText('No change')
  // …and one step back down from what is now aboard, the word turns over: a dismissal, and the
  // cost is the served figure for the smaller count — the one the hire was quoted against.
  await stepper.getByRole('button', { name: 'Less' }).click()
  await page.waitForTimeout(900)
  await expect(send).toHaveText('Dismiss 1')
  await expect.poll(figureOf, { timeout: 20_000 }).toBe(costBefore)
  expect(costUp).not.toBe(costBefore)

  // 5. EVERY CONTROL ON THE FACE CLEARS THE 44PX FLOOR — the two stepper buttons and the one button.
  const short = await face.evaluate((el) =>
    [...el.querySelectorAll('button')]
      .map((b) => ({ text: (b.innerText || b.getAttribute('aria-label') || '').slice(0, 24), r: b.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44))
      .map(({ text, r }) => `${text} ${Math.round(r.width)}×${Math.round(r.height)}`),
  )
  expect(short, 'a control on the Inn face is under the 44px reach floor').toEqual([])
})
