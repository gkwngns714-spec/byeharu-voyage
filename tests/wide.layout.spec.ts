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
// constants, so the tray's edge and the page's edge cannot drift apart. The BROWSER ones hold Fleets and the route page wide.

import { test, expect } from '@playwright/test'
import { hiddenAtLaunch } from './launchList.fixture'
import {
  PAGE_REM,
  RAIL_REM,
  SIDE_REM,
  pageColumnClass,
  pageSplitClass,
  pageVarsClass,
  trayDockPageClass,
} from '../src/components/ui/screenLayout'
import { reachable, ready, openMore } from './appReady.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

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

  // (PORT › Trade and PORT › Requests on the wide glass — the Office's City board in the desk's three panes, its tray and basket in the
  // right pane — went with the Office, 2026-12-05. Trade's own columns are held by tests/desk.inplace.spec.ts.)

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
    hiddenAtLaunch('fleetPages')  // a ship's page and the whole-fleet page are hidden at launch (UX plan s.7 Fleets table: fleetPages)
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
    hiddenAtLaunch('jobs')  // Trade's whole More fold, the route row in it, is hidden at launch (UX plan s.7 Trade)
    test.setTimeout(420_000)
    test.skip(
      !(await reachable(request, baseURL ?? '')),
      `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
    )
    await page.goto('command')
    await ready(page)
    // the route and the queue are on the desk's trading faces (docs/COMMAND_DESK.md §3.5); Trade since 2026-10-30
    await openMore(page)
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
