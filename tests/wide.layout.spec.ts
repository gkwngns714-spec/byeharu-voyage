// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE WIDE GLASS — the page's numbers, and a column that stays a column (owner row 80)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The owner, 2026-09-13, on PORT › Trade in a 1,545-px window: *"look. too much blank space."*
// Every geometry test in this suite is pinned to the phone (390×844), which is why a Sheet that
// stretched to any width passed for a month. This file is the desktop's own pin: 1440×900.
//
// Two proofs. The PURE one parses the literal Tailwind classes `screenLayout.ts` must type out
// (Tailwind cannot see a class built from a number) and asserts the arithmetic against the named
// constants, so the tray's edge and the page's edge cannot drift apart. The BROWSER one opens the
// Trade face wide, presses a price, and requires: the rows are no wider than the column; the tray
// is a side panel to the RIGHT of the rows with no overlap; and — row 15, still — nothing moved.

import { test, expect } from '@playwright/test'
import {
  PAGE_REM,
  RAIL_REM,
  SIDE_REM,
  pageColumnClass,
  pageSplitClass,
  pageVarsClass,
  trayDockPageClass,
} from '../src/components/ui/screenLayout'
import { reachable, ready } from './appReady.fixture'
import { openCityFace } from './desk.fixture'
import { TRADE_ON_DESK } from '../src/live/tradeOnDeskKnob'

/** A readable row, in rem: the gulf between a name and its price stays shut. A law of the desk's panes, not a layout constant. */
const ROW_MAX_REM = 48
const WIDE = { width: 1440, height: 900 }

// THE PAGE (2026-11-02, owner row 267; screenLayout.ts "THE PAGE"): the same proof for the other shape. The page's side column IS the
// tray's column, so the split and the docked tray must read ONE width — `--page-side`, set once on the Sheet from SIDE_REM — and the
// tray's right edge is the page's right margin: `max(--page-pad, 50% − PAGE_REM/2)`. The browser half is tests/stats.design.spec.ts
// ("a chart's tray … stands over the side column", at five glasses).
test('the literal page classes encode the named page constants — the split and the tray read one side width', () => {
  const rem = (cls: string, prefix: string) => {
    const m = new RegExp(`${prefix}\\[([0-9.]+)rem\\]`).exec(cls)
    expect(m, `${prefix}[…rem] missing from "${cls}"`).not.toBeNull()
    return Number(m![1])
  }
  // the container: PAGE_REM of content plus the widest margin (xl:px-10 = 2.5 rem) on each side
  expect(rem(pageColumnClass(), 'max-w-')).toBe(PAGE_REM + 2 * 2.5)
  // the margins: 1 · 1.5 · 2 · 2.5 rem = --page-pad = the container's px-4 · md:px-6 · lg:px-8 · xl:px-10
  const vars = pageVarsClass()
  expect(vars).toContain('[--page-pad:1rem]')
  expect(vars).toContain('md:[--page-pad:1.5rem]')
  expect(vars).toContain('lg:[--page-pad:2rem]')
  expect(vars).toContain('xl:[--page-pad:2.5rem]')
  for (const cls of ['px-4', 'md:px-6', 'lg:px-8', 'xl:px-10']) expect(pageColumnClass()).toContain(cls)
  // the side: SIDE_REM at lg, xl and from 90 rem, set once …
  expect(vars).toContain(`[--page-side:${SIDE_REM.lg}rem]`)
  expect(vars).toContain(`xl:[--page-side:${SIDE_REM.xl}rem]`)
  expect(vars).toContain(`min-[90rem]:[--page-side:${SIDE_REM.wide}rem]`)
  // … and read twice: by the split, and by the tray (its width, and its right edge at half the content)
  expect(pageSplitClass()).toContain('lg:grid-cols-[minmax(0,1fr)_var(--page-side)]')
  const tray = trayDockPageClass()
  expect(tray).toContain('lg:w-[var(--page-side)]')
  // 2026-11-11 (S9): the page is centred on what the RAIL leaves from `lg` (screenLayout.ts THE SHELL), so the margin is
  // (glass − rail)/2 − PAGE_REM/2
  const half = /calc\(50%-var\(--rail-w\)\/2-([0-9.]+)rem\)/.exec(tray)
  expect(half, `the tray's right offset is not (100% − rail)/2 − PAGE_REM/2 in "${tray}"`).not.toBeNull()
  expect(Number(half![1])).toBe(PAGE_REM / 2)
  expect(tray).toContain('max(var(--page-pad)')
})

test.describe('wide glass', () => {
  test.use({ viewport: WIDE })

  test(`PORT › Trade at ${WIDE.width}px: a readable column, and the tray beside it`, async ({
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
    // the CITY's Trade building (0225: the desk's own faces have a Trade tab too — Plans became Trade)
    await page.getByRole('tablist', { name: 'City buildings' }).getByRole('tab', { name: /^Market/i }).first().click()
    await page.waitForTimeout(400)

    const rows = page.locator('[data-testid="trade-row"]')
    expect(await rows.count(), 'no trade rows — is a fleet docked with a market here?').toBeGreaterThan(1)

    const remPx = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
    const rowBox = (await rows.first().boundingBox())!
    // 1. THE COLUMN. A row is no wider than ROW_MAX_REM: the gulf between name and price is gone.
    expect(rowBox.width, `a trade row is ${rowBox.width}px wide — the column cap is not applied`).toBeLessThanOrEqual(
      ROW_MAX_REM * remPx + 1,
    )

    // S1 (2026-11-24, src/app/HqSheet.tsx): a price pressed opens THE trade sheet on that good over the Office, in the desk's own right
    // pane, and the URL does not move; the quay's tray laws below return with the switch off
    if (TRADE_ON_DESK) {
      await page.evaluate(() => {
        const cell = [...document.querySelectorAll('[data-testid="trade-row"] button:enabled')].find((b) => /^buy\b/i.test(((b as HTMLElement).innerText || '').trim()))
        ;(cell as HTMLButtonElement | undefined)?.click()
      })
      await expect(page.getByTestId('desk-pane-ticket').getByTestId('good-detail')).toBeVisible({ timeout: 60_000 })
      await expect(page).toHaveURL(/\/office$/)
      return
    }

    // 2. PRESS A PRICE. Nothing at or above the pressed row moves (row 15), and the tray opens.
    const before = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid="trade-row"]')].map((t) => {
        const r = t.getBoundingClientRect()
        return { left: r.left, top: r.top }
      }),
    )
    await page.evaluate(() => {
      const cell = [...document.querySelectorAll('[data-testid="trade-row"] button:enabled')].find((b) => /^buy\b/i.test(((b as HTMLElement).innerText || '').trim()))
      ;(cell as HTMLButtonElement | undefined)?.click()
    })
    await page.waitForTimeout(900)
    const after = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid="trade-row"]')].map((t) => {
        const r = t.getBoundingClientRect()
        return { left: r.left, top: r.top }
      }),
    )
    expect(after).toEqual(before)

    // 3. THE TRAY STANDS IN THE DESK'S RIGHT PANE (2026-10-19, DeskFrame.tsx — the owner: "no pop
    //    ups"): to the right of the rows, no overlap, the pane's own x and width, and the pane's height
    //    rather than rising from the bottom edge.
    const tray = page.locator('[data-testid="trade-tray"]')
    await expect(tray).toBeVisible()
    const trayBox = (await tray.boundingBox())!
    const paneBox = (await page.getByTestId('desk-pane-ticket').boundingBox())!
    expect(trayBox.x, 'the tray overlaps the rows — it is not beside the column').toBeGreaterThanOrEqual(
      rowBox.x + rowBox.width,
    )
    expect(Math.abs(trayBox.x - paneBox.x), 'the tray is not in the desk’s right pane').toBeLessThanOrEqual(2)
    expect(Math.abs(trayBox.width - paneBox.width)).toBeLessThanOrEqual(2)
    expect(trayBox.height, 'the tray is a bottom sheet, not the pane').toBeGreaterThan(WIDE.height * 0.7)
  })

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // THE BASKET IS THE SLOT'S FIXTURE (owner rows 76 and 80, slice 2). The reference has the goods
  // on the left and the basket on the right; here the right-hand slot shows the basket BEFORE any
  // press, a price press puts the trade tray in the SAME slot (same x, same width), `Add to basket`
  // hands the slot back to the basket with the line on it and the served total on its button, and
  // through all of it the goods column does not move.
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  if (!TRADE_ON_DESK) test(`PORT › Trade at ${WIDE.width}px: the basket stands in the slot, a pick replaces it, a stage returns it`, async ({
    page,
    request,
    baseURL,
  }) => {
    test.setTimeout(420_000)
    // X1 (src/live/tradeOnDesk.ts): the basket is the Trade desk's now; this law returns with the switch off
    test.skip(
      !(await reachable(request, baseURL ?? '')),
      `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
    )
    await page.goto('command')
    await ready(page)
    await openCityFace(page)
    // the CITY's Trade building (0225: the desk's own faces have a Trade tab too — Plans became Trade)
    await page.getByRole('tablist', { name: 'City buildings' }).getByRole('tab', { name: /^Market/i }).first().click()
    await page.waitForTimeout(400)

    const rows = page.locator('[data-testid="trade-row"]')
    expect(await rows.count(), 'no trade rows — is a fleet docked with a market here?').toBeGreaterThan(1)
    const offsets = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[data-testid="trade-row"]')].map((t) => {
          const r = t.getBoundingClientRect()
          return { left: r.left, top: r.top }
        }),
      )
    const before = await offsets()

    // 1. NO PICK, AND THE BASKET IS THERE — empty, with the cargo bar, in the side slot.
    const basket = page.locator('[data-testid="basket-panel"]')
    await expect(basket, 'the basket panel is absent with no pick — the slot must never be empty at lg').toBeVisible()
    await expect(basket.locator('[data-testid="basket-empty"]')).toBeVisible()
    await expect(basket.locator('[data-testid="cargo-bar"]')).toContainText(/\d+ \/ \d+ tons?/)
    const basketBox = (await basket.boundingBox())!
    // in the desk's right pane (2026-10-19, DeskFrame.tsx): its x and width, its height
    const paneBox = (await page.getByTestId('desk-pane-ticket').boundingBox())!
    expect(Math.abs(basketBox.x - paneBox.x), 'the basket is not in the desk’s right pane').toBeLessThanOrEqual(2)
    expect(Math.abs(basketBox.width - paneBox.width)).toBeLessThanOrEqual(2)
    expect(basketBox.height, 'the basket is a bottom sheet, not the pane').toBeGreaterThan(WIDE.height * 0.7)
    // No ✕ on a fixture: there is nothing to close it to.
    await expect(basket.locator('[data-testid="tray-close"]')).toHaveCount(0)
    // ROWS 81/82: what the ship carries stands under the basket, as board-shaped rows. The fixture
    // fleet sails with cargo (0003's flagship); a lot this market lists draws its sale as a bar and
    // the gap of the two prices, for one unit, beside it — a meter and a signed figure, not a sentence.
    const onBoard = basket.locator('[data-testid="on-board"]')
    await expect(onBoard).toBeVisible()
    const sale = basket.locator('[data-testid^="on-board-sale-"]').first()
    if ((await sale.count()) > 0) {
      await expect(sale.locator('[role="meter"]')).toHaveCount(1)
      await expect(sale, 'the sale line has no per-unit gap figure').toContainText(/[+−][\d,]+\s🪙\s*each/, { timeout: 20_000 })
    }

    // 2. PRESS A PRICE. The trade tray takes the SAME slot — same x, same width — and the basket
    //    is not standing beside or under it (one tray at a time, PR #59 MUST-FIX 3).
    await page.evaluate(() => {
      const cell = [...document.querySelectorAll('[data-testid="trade-row"] button:enabled')].find((b) =>
        /^buy\b/i.test(((b as HTMLElement).innerText || '').trim()),
      )
      ;(cell as HTMLButtonElement | undefined)?.click()
    })
    const tray = page.locator('[data-testid="trade-tray"]')
    await expect(tray).toBeVisible()
    await expect(basket).toHaveCount(0)
    const trayBox = (await tray.boundingBox())!
    expect(Math.abs(trayBox.x - basketBox.x), 'the trade tray does not stand where the basket stood').toBeLessThanOrEqual(1)
    expect(Math.abs(trayBox.width - basketBox.width)).toBeLessThanOrEqual(1)
    expect(await offsets()).toEqual(before)

    // 3. ADD TO BASKET. The slot hands back to the basket with the line on it, priced: the one
    //    button carries the served total, and the wash is on the cargo bar.
    const stage = tray.locator('[data-testid="trade-tray-stage"]')
    await expect(stage).toBeEnabled({ timeout: 20_000 })
    await stage.click()
    await expect(tray).toHaveCount(0)
    await expect(basket).toBeVisible()
    const stagedBox = (await basket.boundingBox())!
    expect(Math.abs(stagedBox.x - basketBox.x)).toBeLessThanOrEqual(1)
    await expect(basket.locator('[data-testid="basket-line"]')).toHaveCount(1)
    const send = basket.locator('[data-testid="basket-send"]')
    await expect(send, 'the basket was never priced — cmd.preview_basket did not answer').toBeEnabled({ timeout: 20_000 })
    await expect(send).toHaveText(/^Buy 1 line · [\d,]+\s🪙$/)
    expect(await basket.locator('[data-testid="basket-total"]').count()).toBeGreaterThanOrEqual(3)
    await expect(basket.locator('[data-testid="cargo-bar"] [data-bar-pending]')).toHaveCount(1)
    // The goods column has not moved through any of it.
    expect(await offsets()).toEqual(before)
  })

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // THE REQUEST BOARD ON A WIDE GLASS (owner row 76, slice 4, 2026-09-14; migration 0087). The
  // third face of the trade board lists rows in the same 48rem column the ledger uses, and the
  // right-hand slot keeps the basket standing while the board is read — a face turn is a SELECT,
  // it moves nothing above the board and docks nothing new. (A live fulfil press — the tray in
  // the same slot — is proven in rpc.surface and 0087; the fixture fleet carries none of what
  // its port asks for, by the rule.)
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  test(`PORT › Requests at ${WIDE.width}px: the board's rows sit in the column, and the basket keeps the slot`, async ({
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
    // the CITY's Trade building (0225: the desk's own faces have a Trade tab too — Plans became Trade)
    await page.getByRole('tablist', { name: 'City buildings' }).getByRole('tab', { name: /^Market/i }).first().click()
    await page.waitForTimeout(400)

    const remPx = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
    const faces = page.getByRole('tablist', { name: 'Trade faces' })
    await expect(faces).toBeVisible()
    const facesBox = (await faces.boundingBox())!
    // X1: no basket stands in the slot (the Trade desk keeps the trade); the slot is the desk's right pane all the same
    const basket = page.locator(TRADE_ON_DESK ? '[data-testid="desk-pane-ticket"]' : '[data-testid="basket-panel"]')
    await expect(basket).toBeVisible()
    const basketBox = (await basket.boundingBox())!

    await faces.getByRole('tab', { name: /^Requests$/ }).click()
    const rows = page.locator('[data-testid="request-row"]')
    await expect(rows.first(), 'no request rows on the wide glass').toBeVisible({ timeout: 30_000 })
    await page.waitForTimeout(600)

    // 1. THE COLUMN: every row no wider than ROW_MAX_REM, and inside the strip's own x range.
    const boxes = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid="request-row"]')].map((r) => {
        const b = r.getBoundingClientRect()
        return { left: Math.round(b.left), width: Math.round(b.width) }
      }),
    )
    for (const b of boxes) {
      expect(b.width, `a request row is ${b.width}px wide — the column cap is not applied`).toBeLessThanOrEqual(ROW_MAX_REM * remPx + 1)
      expect(Math.abs(b.left - Math.round(facesBox.x)), 'a request row does not share the column\'s left edge').toBeLessThanOrEqual(1)
    }
    // 2. THE STRIP DID NOT MOVE, and the basket still stands in the slot where it stood.
    expect((await faces.boundingBox())!, 'turning to Requests moved the faces strip').toEqual(facesBox)
    await expect(basket).toBeVisible()
    const stillBox = (await basket.boundingBox())!
    expect(Math.abs(stillBox.x - basketBox.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(stillBox.width - basketBox.width)).toBeLessThanOrEqual(1)
    // 3. The board's rows never reach into the slot.
    for (const b of boxes) {
      expect(b.left + b.width, 'a request row reaches into the tray\'s slot').toBeLessThanOrEqual(Math.round(basketBox.x))
    }
    await expect(page.locator('[data-testid="fulfil-tray"]')).toHaveCount(0)
  })

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // FLEETS — a press on a fleet opens her ships, a press on a ship opens Cargo and Supplies, and THE ROW BEHIND IT DOES NOT MOVE.
  // The mechanism is the owner's 2026-10-31 law (*"once clicked show new page popping up"*) as the renewal (2026-12-03, b-port.md
  // "Fleets", law 4 "opens in place as folds") spells it: each page unfolds under the card it was opened from (DetailFolds), so
  // nothing at or above the pressed row moves. tests/layout.spec.ts proves the phone stack and the unmoved list.
  //
  // REWRITTEN 2026-12-04 (PR #905): row 89's *"three columns"* (2026-09-13) was already cut to two steps by the owner on 2026-11-14
  // (*"show only ships, then when i press the ship, show cargo and supplies"*), and the renewal opens a ship's page INSIDE her
  // fleet's card, a quarter of a 1,440 glass. Side by side there each section would be under 160 px, unreadable, so the two stand
  // side by side only when the fold itself is wide (FleetShipPage.tsx: `@2xl`, the fold's own width, 42 rem) and stacked under
  // it. The rule kept from row 89: Cargo then Supplies, never overlapping, each inside the page and wide enough to read.
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  test(`FLEETS at ${WIDE.width}px: a ship's page holds Cargo and Supplies side by side only when it is wide, and the row behind it does not move`, async ({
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
    const rowBox = (await rows.first().boundingBox())!

    // PRESS. The page opens; the row's own box is the witness that the list did not move.
    await rows.first().click()
    const fleetPage = page.getByTestId('fleet-page')
    await expect(fleetPage).toBeVisible()
    await page.waitForTimeout(600)
    expect(await rows.first().boundingBox(), 'pressing the row moved it').toEqual(rowBox)
    const pageRoot = await fleetPage.evaluate((el) => ({ h: (el as HTMLElement).scrollHeight, ch: (el as HTMLElement).clientHeight }))
    expect(pageRoot.h, `the fleet page itself scrolls: ${pageRoot.h} > ${pageRoot.ch}`).toBeLessThanOrEqual(pageRoot.ch + 1)

    // TWO STEPS (owner, 2026-11-14: "when pressed a fleet, show only ships, then when i press the ship, show cargo and supplies"): the fleet's page carries no
    // section; a ship's row opens her page, and THAT holds Cargo and Supplies side by side.
    await expect(fleetPage.locator('[data-testid="fleet-fold-section"]')).toHaveCount(0)
    await fleetPage.getByTestId('fleet-ship-row').first().click()
    const shipPage = page.getByTestId('fleet-ship-page')
    await expect(shipPage).toBeVisible()
    await page.waitForTimeout(600)
    const sections = await shipPage.evaluate((el) =>
      [...el.querySelectorAll('[data-testid="fleet-fold-section"]')].map((s) => {
        const r = s.getBoundingClientRect()
        return {
          heading: (s.querySelector('h2')?.textContent ?? '').trim(),
          left: Math.round(r.left),
          right: Math.round(r.right),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          width: Math.round(r.width),
        }
      }),
    )
    const pageBox = (await shipPage.boundingBox())!
    // the width her sections lay out by: the fold's own content box (the `@container` FleetShipPage.tsx measures)
    const foldPx = await shipPage.evaluate((el) => {
      const cs = getComputedStyle(el)
      return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    })
    const remPx = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
    const sideBySide = foldPx >= 42 * remPx
    console.log(`FLEETS ship page @${WIDE.width}px: fold ${Math.round(foldPx)}px (${sideBySide ? 'side by side' : 'stacked'}) ${JSON.stringify(sections)}`)
    expect(sections.map((s) => s.heading)).toEqual(['Cargo', 'Supplies'])
    const [cargo, supplies] = sections

    if (sideBySide) {
      // 1a. A WIDE FOLD: side by side, left to right in the owner's order, on one line (a column that starts lower is a stack in disguise)
      expect(supplies.left, 'Supplies overlaps Cargo — a wide fold holds them side by side').toBeGreaterThanOrEqual(cargo.right)
      expect(Math.abs(supplies.top - cargo.top), "Supplies' top is not on Cargo's line").toBeLessThanOrEqual(2)
    } else {
      // 1b. A CARD'S FOLD: stacked, Supplies under Cargo on the same left edge, never overlapping it
      expect(supplies.top, 'Supplies overlaps Cargo — a narrow fold stacks them').toBeGreaterThanOrEqual(cargo.bottom)
      expect(Math.abs(supplies.left - cargo.left), "Supplies does not share Cargo's left edge").toBeLessThanOrEqual(1)
    }
    // 2. INSIDE THE PAGE: every box within the page's own x range, never off the glass, and wide enough to read.
    for (const s of sections) {
      expect(s.left, `${s.heading} starts left of the page`).toBeGreaterThanOrEqual(Math.floor(pageBox.x))
      expect(s.right, `${s.heading} runs past the page's right edge`).toBeLessThanOrEqual(Math.ceil(pageBox.x + pageBox.width))
      expect(s.width, `${s.heading} is too narrow to read`).toBeGreaterThan(160)
    }
    // No tray stands: the page IS the detail now (FleetTray.tsx is deleted).
    await expect(page.locator('[data-tray-mode]')).toHaveCount(0)

    // THE BACK PRESS, twice: the ship's page gives the ships back, the fleet's page gives the list back, and the row is where it was.
    await page.locator('[data-detail-back]').last().click()
    await expect(shipPage).toHaveCount(0)
    await expect(fleetPage.getByTestId('fleet-ship-row').first()).toBeVisible()
    await page.locator('[data-detail-back]').last().click()
    await expect(page.locator('[data-testid="fleet-page"]')).toHaveCount(0)
    await page.waitForTimeout(400)
    expect(await rows.first().boundingBox()).toEqual(rowBox)
  })

  // 0092: COMMAND's route row at the desktop's width — inside the 48rem column; since consistency
  // row 38 the press opens THE ROUTE'S PAGE (the one `DetailPage`, fixed over the desk) instead of
  // an in-column unfold: the row and the queue row below it keep their boxes, and Back returns.
  test(`COMMAND › Route at ${WIDE.width}px: the route row sits in the column and opens its page`, async ({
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
    // the route and the queue are on the desk's trading faces (docs/COMMAND_DESK.md §3.5); Trade since 2026-10-30
    const row = page.getByTestId('route-row')
    // 2026-12-03 (the port renewal): while routes are DARK (the local build) the row is not drawn at all, a "Not open yet" door being a
    // dead end (as tests/layout.spec.ts holds it); the column law below is held once routes are lit.
    await page.waitForTimeout(1500)
    if ((await row.count()) === 0) {
      await expect(page.getByTestId('desk-trade'), 'a closed route still stands as a dead end').not.toContainText('Not open yet')
      return
    }
    await expect(row).toContainText(/No route|Route ·/)
    // since the Trade tab's map (2026-11-25, #875) the row stands under the left pane's scroll at 1440 × 900 (871 to 923 px on a 900-px
    // glass): the click's own scroll-into-view moved it 40 px, not the press. Brought into view first, the press is measured alone.
    await row.scrollIntoViewIfNeeded()
    await page.waitForTimeout(400)
    const remPx = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))
    const rowBox = (await row.boundingBox())!
    expect(rowBox.width).toBeLessThanOrEqual(ROW_MAX_REM * remPx + 1)

    const queueBox = (await page.getByTestId('command-queue').boundingBox())!
    await row.click()
    const routePage = page.getByTestId('route-page')
    await expect(routePage).toBeVisible()
    await expect(routePage).toHaveAttribute('data-detail-page', '')
    await page.waitForTimeout(400)
    expect(await row.boundingBox(), 'pressing the route row moved it').toEqual(rowBox)
    expect(await page.getByTestId('command-queue').boundingBox(), 'the route page re-flowed the row below').toEqual(queueBox)
    const pageBox = (await routePage.boundingBox())!
    console.log(`COMMAND route page @${WIDE.width}px: row ${JSON.stringify(rowBox)} page ${JSON.stringify(pageBox)}`)
    // 2026-11-11 (S9): from `lg` a detail page stands on the glass beside the rail (screenLayout.ts `glassBesideRailClass`), so it is
    // the whole window less the rail's RAIL_REM — still the full glass the page has, not a panel inside it
    expect(pageBox.x, 'the page does not stand at the rail edge').toBeCloseTo(RAIL_REM * remPx, 0)
    expect(pageBox.width, 'the page is not the full glass beside the rail').toBeGreaterThanOrEqual(WIDE.width - RAIL_REM * remPx - 1)

    await routePage.locator('[data-detail-back]').click()
    await expect(page.getByTestId('route-page')).toHaveCount(0)
    expect(await row.boundingBox()).toEqual(rowBox)
    expect(await page.getByTestId('command-queue').boundingBox()).toEqual(queueBox)
  })
})
