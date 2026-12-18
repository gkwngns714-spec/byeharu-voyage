import { test, expect } from '@playwright/test'
import { PHONE, ready, reachable } from './appReady.fixture'
import { GLASSES } from './trayLaw.fixture'
import { navCells } from '../src/app/navTabs'
import { WIDE_QUERY } from '../src/components/ui/screenLayout'
import { shown } from '../src/app/launchList'

// NAV BAR GEOMETRY — the pin that stops the tab rail growing a second row again.
//
// ── WHAT WENT WRONG, IN NUMBERS ─────────────────────────────────────────────────────────────────
// The ninth tab (Codex/도감) took the bar to a 3×3 grid on a phone. MEASURED on the built app at
// 390×844 before this slice: nine cells of 130×56 in a bar **168px tall** — 19.9% of an 844px
// screen spent on navigation, three rows deep, with the game squeezed into what was left. The
// answer recorded in docs/OWNER_REQUESTS.md was to GROUP the tabs rather than add rows, and the
// owner took that decision. After grouping: **six cells of 65×56 in a bar 56px tall.**
//
// A number in a comment is not a guard, which is why this file exists. The old bar passed every
// check the repo had — it did not overflow, it did not clip a label, the page never scrolled
// sideways — and it was still wrong. So the assertion that actually holds the decision is
// **ONE ROW**, and it is asserted beside the fit checks rather than instead of them.
//
// ── THE OTHER HALF: A GROUP MUST REVEAL, NOT DESTROY ────────────────────────────────────────────
// The owner's standing rule, said four times and built backwards twice
// (docs/RESUME.md, docs/OWNER_REQUESTS.md row 28):
//
//   "Pressing a control SELECTS. It never collapses, re-flows, replaces or destroys the surface it
//    was pressed on, and nothing docks and follows the scroll."
//
// A grouped tab rail is the single easiest place in this app to break that rule: the obvious
// implementation swaps the bar's contents for the group's members, which destroys the very surface
// the finger just landed on. The second test below makes that unbuildable — it records every bar
// cell's rectangle, opens a group, and requires the rectangles to be **identical to the pixel**.
//
// ── HOW TO RUN IT ───────────────────────────────────────────────────────────────────────────────
//     npm run build && npm run preview
//     npx playwright test nav.geometry.spec.ts
// It needs a LOCAL-mode build (no .env.local): a cloud build redirects to /auth, where there is no
// nav bar at all, and appReady.fixture's `ready()` skips with that reason stated rather than
// reporting an empty page as a layout failure.

test.use({ viewport: PHONE })

/** The reach floor this project holds every tap target to — navTabs.ts sets it, Explain.tsx and
 *  TabRow.tsx both cite it. A nav cell narrower than this is a miss waiting to happen. */
const TOUCH_FLOOR = 44

/** One row of the bar. `min-h-14` is 56px; the ceiling leaves room for a border and a rounding
 *  error and nothing like room for a second row. A bar taller than this HAS wrapped. */
const ONE_ROW_CEILING = 72

interface CellReport {
  testid: string
  label: string
  /** Rounded to the pixel — a rect compared for "did anything move" must not fail on 0.0001. */
  rect: { x: number; y: number; w: number; h: number }
  /** The label's own box: scrollWidth > clientWidth means the word is being shaved. */
  labelScrollW: number
  labelClientW: number
}

interface NavReport {
  cells: CellReport[]
  barRect: { x: number; y: number; w: number; h: number }
  /** The whole tab rail INCLUDING any revealed panel. It grows only if the panel is in flow. */
  navRect: { x: number; y: number; w: number; h: number }
  /** The tab CONTENT behind the rail. It shrinks only if the rail pushed it. */
  mainRect: { x: number; y: number; w: number; h: number }
  navScrollW: number
  navClientW: number
  pageScrollW: number
  pageClientW: number
}

const MEASURE = () => {
  const round = (r: DOMRect) => ({
    x: Math.round(r.x),
    y: Math.round(r.y),
    w: Math.round(r.width),
    h: Math.round(r.height),
  })
  const nav = document.querySelector('[data-testid="app-nav"]') as HTMLElement | null
  const bar = document.querySelector('[data-testid="nav-bar"]') as HTMLElement | null
  const main = document.querySelector('main')
  const cells = bar ? ([...bar.children] as HTMLElement[]) : []
  return {
    cells: cells.map((c) => {
      const label = c.querySelector('[data-testid^="nav-label-"]') as HTMLElement | null
      return {
        testid: c.getAttribute('data-testid') ?? '(none)',
        label: (label?.textContent ?? '').trim(),
        rect: round(c.getBoundingClientRect()),
        labelScrollW: label?.scrollWidth ?? 0,
        labelClientW: label?.clientWidth ?? 0,
      }
    }),
    barRect: bar ? round(bar.getBoundingClientRect()) : { x: 0, y: 0, w: 0, h: 0 },
    navRect: nav ? round(nav.getBoundingClientRect()) : { x: 0, y: 0, w: 0, h: 0 },
    mainRect: main ? round(main.getBoundingClientRect()) : { x: 0, y: 0, w: 0, h: 0 },
    navScrollW: nav?.scrollWidth ?? 0,
    navClientW: nav?.clientWidth ?? 0,
    pageScrollW: document.documentElement.scrollWidth,
    pageClientW: document.documentElement.clientWidth,
  }
}

async function openApp(
  page: import('@playwright/test').Page,
  request: Parameters<typeof reachable>[0],
  baseURL: string | undefined,
) {
  // The boot dominates (see appReady.fixture's ready()); the measurement itself is milliseconds.
  test.setTimeout(420_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
}

test(`nav: one row, every cell reachable, no label shaved at ${PHONE.width}px`, async ({
  page,
  request,
  baseURL,
}) => {
  await openApp(page, request, baseURL)

  const report: NavReport = await page.evaluate(MEASURE)

  // The measurement, printed. This spec's whole reason for existing is that the bar's geometry was
  // being argued about in comments; the run should leave the number behind.
  console.log(
    `NAV @${PHONE.width}×${PHONE.height}: ${report.cells.length} cells, bar ${report.barRect.w}×${report.barRect.h}px, ` +
      `cells ${report.cells.map((c) => `${c.label} ${c.rect.w}×${c.rect.h}`).join(' | ')}`,
  )

  // 0. NON-VACUITY. Same floor layout.spec learned the hard way: point the base URL at a bare host
  //    and vite preview answers with its own "did you mean" page, which has no nav and would pass
  //    every assertion below by having nothing to measure.
  expect(
    report.cells.length,
    'no nav cells found — is [data-testid="nav-bar"] rendered? A bare host serves vite\'s ' +
      '"did you mean" page, which passes every check here by having no content at all.',
  ).toBeGreaterThanOrEqual(3)

  // 0b. THE COUNT, PINNED. Six cells from 2026-08-25; five from 2026-09-11, when MARKET folded into
  //     PORT (owner row 76, docs/QUAY_LEDGER.md); FOUR since 2026-10-18, when PORT went under the
  //     desk. A cell labelled Market or Port is an old tab coming back.
  //     Pin moved deliberately 2026-10-20 with 0214 (the owner: "a statistic tab along with command, map
  //     etc."): FIVE — Command · Fleets · Map · Stats · Menu. Stats is ONE TAP by the owner's own sentence,
  //     not a cabin member; 390 ÷ 5 = 78 px and 320 ÷ 5 = 64 px both clear the 44 px floor and the 46 px the
  //     widest label needs, and the one-row assert below re-measures it.
  //     Pin moved AGAIN 2026-10-31, on the owner's correction: *"it is a game you dick. and i told you
  //     to remove the command tab. wtf are you going on about"*. The desk has NO tab (its door is the
  //     City's Market building, whose face composes the trade face) and the home — HQ — leads the
  //     bar: FIVE again — HQ · Fleets · Map · Stats · Menu. A Command cell here is the owner's own
  //     word coming back.
  expect(report.cells.map((c) => c.label)).not.toContain('Market')
  expect(report.cells.map((c) => c.label)).not.toContain('Port')
  //     Pin moved AGAIN 2026-11-11 (remaster S1): the desk is the home and wears the word Trade; Stats went
  //     into the Menu. FIVE — HQ · Trade · Fleets · Map · Menu.
  //     And 2026-11-16 (owner: "in trade, there are city invest report and levels … they should have separate tab like map you
  //     stats etc."): the OFFICE cell, the desk's old City · Invest · Report faces. SIX — HQ · Trade · Fleets · Map · Office · Menu.
  expect(report.cells.map((c) => c.label), 'a Command cell is on the bar; the desk is worded Trade').not.toContain('Command')
  //     And 2026-11-23 (the visual overhaul's slice 2, roadmap X2): the Office cell is switched off in the tab table and its faces are
  //     HQ's doors. FIVE while Land is dark (this world) — HQ · Trade · Fleets · Map · Menu; lit, Land stands before the Menu.
  expect(report.cells.map((c) => c.label), "an Office cell is back on the bar; its faces are HQ's doors (X2)").not.toContain('Office')
  //     And 2026-12-07 (owner row 406, Leg 2; his decision 1): Cargo is its OWN TAB, after Trade; Land (lit) went into the Menu to make its
  //     room. SIX: HQ · Trade · Cargo · Fleets · Map · Menu. 390 / 6 = 65 px and 320 / 6 = 53 px, both over the 44-px reach floor.
  expect(report.cells.map((c) => c.label)).toEqual(['HQ', 'Trade', 'Cargo', 'Fleets', 'Map', 'Menu'])
  expect(report.cells.length, `the bar draws ${report.cells.length} cells; six: HQ · Trade · Cargo · Fleets · Map · Menu (owner row 406, 2026-12-07)`).toBe(6)

  // 1. ONE ROW. The decision this file pins: at nine tabs the bar wrapped to 3×3 and ate 168px of
  //    an 844px screen. The cure was grouping, not a second row, so a second row is a failure.
  const rows = [...new Set(report.cells.map((c) => c.rect.y))].sort((a, b) => a - b)
  expect(
    rows.length,
    `the tab bar wrapped to ${rows.length} rows (cell tops at ${rows.join(', ')}px). Nine tabs cost ` +
      `168px of an 844px screen this way (measured, 2026-08-25). Group a tab into an existing group ` +
      `in src/app/navTabs.ts — ` +
      `never add a row.`,
  ).toBe(1)
  expect(
    report.barRect.h,
    `the tab bar is ${report.barRect.h}px tall; one row is at most ${ONE_ROW_CEILING}px`,
  ).toBeLessThanOrEqual(ONE_ROW_CEILING)

  // 2. EVERY CELL IS A REAL TAP TARGET.
  for (const c of report.cells) {
    expect(
      c.rect.w,
      `nav cell ${c.testid} (${c.label}) is ${c.rect.w}px wide, under the ${TOUCH_FLOOR}px reach floor — ` +
        `there are too many cells for one row at ${PHONE.width}px`,
    ).toBeGreaterThanOrEqual(TOUCH_FLOOR)
    expect(
      c.rect.h,
      `nav cell ${c.testid} (${c.label}) is ${c.rect.h}px tall, under the ${TOUCH_FLOOR}px reach floor`,
    ).toBeGreaterThanOrEqual(TOUCH_FLOOR)
  }

  // 3. NO LABEL IS SHAVED. NavBar deliberately does not use `truncate`: truncation would HIDE a
  //    clip instead of failing this. A word wider than its cell overflows its own box, and that is
  //    what is read here.
  const shaved = report.cells.filter((c) => c.labelScrollW > c.labelClientW + 1)
  expect(
    shaved.map((c) => `${c.label} (${c.labelScrollW}px in ${c.labelClientW}px)`),
    'nav labels are being cut off — shorten the NAME or group a tab, never truncate',
  ).toEqual([])

  // 4. THE BAR ITSELF DOES NOT SCROLL SIDEWAYS, and neither does the page. Asserted last and never
  //    alone: on its own a green page-scroll check is the camouflage layout.spec's header names.
  expect(report.navScrollW, 'the nav bar overflows itself horizontally').toBeLessThanOrEqual(
    report.navClientW,
  )
  expect(report.pageScrollW).toBeLessThanOrEqual(report.pageClientW)
})

test('nav: opening a group REVEALS its members and moves nothing in the bar', async ({
  page,
  request,
  baseURL,
}) => {
  await openApp(page, request, baseURL)

  const before: NavReport = await page.evaluate(MEASURE)
  expect(before.cells.length).toBeGreaterThanOrEqual(3)

  // A group cell is a button; a destination is a link. That is the whole difference, and it is how
  // this spec finds the groups without a second list to keep in step with navTabs.ts.
  const groupCells = await page.locator('[data-testid="nav-bar"] > button').all()
  expect(
    groupCells.length,
    'no group cell in the tab bar — the bar fits one row only because tabs are grouped; if the ' +
      'grouping is gone, the row count assertion in the sibling test is the one that will explain why',
  ).toBeGreaterThanOrEqual(1)

  for (const cell of groupCells) {
    const testid = await cell.getAttribute('data-testid')
    await expect(cell).toHaveAttribute('aria-expanded', 'false')

    await cell.click()

    // It REVEALS: the members are on screen, and they are real destinations.
    const panel = page.locator('[data-testid="nav-group-panel"]')
    await expect(panel).toBeVisible()
    const members = panel.locator('a')
    expect(await members.count(), `${testid} revealed no members`).toBeGreaterThanOrEqual(2)
    await expect(cell).toHaveAttribute('aria-expanded', 'true')

    // IT DOES NOT DESTROY. Every cell of the bar — the surface the finger was on — is exactly
    // where it was, to the pixel, with the same label. This is the assertion the owner's rule
    // becomes when it is written down as a measurement.
    const after: NavReport = await page.evaluate(MEASURE)
    expect(
      after.cells.map((c) => ({ testid: c.testid, label: c.label, rect: c.rect })),
      `pressing ${testid} moved, replaced or re-flowed the bar it was pressed on`,
    ).toEqual(before.cells.map((c) => ({ testid: c.testid, label: c.label, rect: c.rect })))
    expect(
      after.barRect,
      `pressing ${testid} changed the bar's own box — the revealed panel must overlay, not push`,
    ).toEqual(before.barRect)

    // AND NOTHING ELSE RE-FLOWED EITHER. This pair was ADDED after the guard was break-tested and
    // let a break through: making the panel `relative` instead of `absolute` leaves the bar's six
    // cells exactly where they were — the rail is pinned to the bottom of a flex column, so it
    // grows UPWARD — while the tab rail swells from 57px to 113px and `main` is squeezed by the
    // difference. The cells were identical to the pixel and the screen behind had still been
    // re-flowed, which is the half of the owner's rule the cell check does not see.
    expect(
      after.navRect,
      `pressing ${testid} grew the tab rail from ${before.navRect.h}px to ${after.navRect.h}px — the ` +
        `revealed panel is IN FLOW. It must be positioned out of flow so it overlays the screen.`,
    ).toEqual(before.navRect)
    expect(
      after.mainRect,
      `pressing ${testid} re-flowed the tab content behind the bar ` +
        `(${before.mainRect.w}×${before.mainRect.h} → ${after.mainRect.w}×${after.mainRect.h}). ` +
        `"It never collapses, re-flows, replaces or destroys the surface it was pressed on."`,
    ).toEqual(before.mainRect)

    // And nothing it revealed pushed the page sideways.
    expect(after.pageScrollW).toBeLessThanOrEqual(after.pageClientW)

    // Pressing it again puts the surface back exactly as it was.
    await cell.click()
    await expect(panel).toBeHidden()
    await expect(cell).toHaveAttribute('aria-expanded', 'false')
  }
})

// ── THE MENU TRAY STANDS AS TALL AS ITS ROWS (the layout sweep of 2026-11-02, row 11) ────────────────
//
// The Menu opens at the tray's `half` detent, which was chosen when it held four rows. It holds six now (navTabs.ts),
// and six 52-px rows under the 52-px handle row and the 34-px title are 406 px. MEASURED on origin/main 9a97051e, headless:
//   320×640   half = 320 px → the body 234 px for 320 px of rows: "You" cut, "Profile" behind an 86-px scroll (4 of 6 whole)
//   1280×800  half = 400 px → the body 314 px: 6 px of scroll under "Profile"
//   390×844   half = 422 px → fits, which is why nobody saw it
// A scroll inside a six-row menu is a member the player has to know to hunt for. NavBar.tsx floors the tray at its rows'
// height (`min-height`, capped at the glass); this holds every member WHOLE and REACHABLE (a finger lands on it, not on
// whatever covers it) with no inner scroll at the three glasses. A short glass (a phone on its side) cannot hold six rows
// at all: there the law is only that the tray does not lift its head off the glass — the rows it cannot show scroll, as
// they always did (before the floor: 1 of 6 whole at 667×375; after: 3 of 6 and the head on the glass).

const SHORT_GLASS = { width: 667, height: 375 }

const READ_MENU = () => {
  const panel = document.querySelector('[data-testid="nav-group-panel"]') as HTMLElement
  const scroller = ([...panel.querySelectorAll('*')] as HTMLElement[]).find((el) => /auto|scroll/.test(getComputedStyle(el).overflowY))!
  const sr = scroller.getBoundingClientRect()
  const rows = ([...panel.querySelectorAll('a')] as HTMLElement[]).map((a) => {
    const r = a.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return {
      word: (a.textContent ?? '').replace(/\s+/g, ' ').trim(),
      whole: r.top >= sr.top - 0.5 && r.bottom <= sr.bottom + 0.5,
      reachable: hit !== null && a.contains(hit),
    }
  })
  const box = panel.getBoundingClientRect()
  return { rows, innerScroll: scroller.scrollHeight - scroller.clientHeight, top: Math.round(box.top), height: Math.round(box.height) }
}

test('nav: the Menu tray stands as tall as its rows — every member whole and reachable, no inner scroll — at 390×844, 320×640 and 1280×800', async ({
  page,
  request,
  baseURL,
}) => {
  await openApp(page, request, baseURL)
  // From `lg` (WIDE_QUERY) You and Stats stand on the rail as their own cells and leave the Menu (navTabs.navCells, owner 2026-11-14):
  // the Menu each glass draws is the one navCells gives that glass.
  const menuOf = (wide: boolean) => navCells(wide).flatMap((c) => (c.kind === 'group' ? c.members : []))
  // THE LAUNCH LIST (owner row 410, src/app/launchList.ts): History and Account at launch, more as hidden parts come back
  expect(menuOf(false).length, 'the table has no Menu members — nothing to hold whole').toBeGreaterThanOrEqual(2)
  const group = page.locator('[data-testid="nav-bar"] > button').first()
  const panel = page.getByTestId('nav-group-panel')

  const broken: string[] = []
  for (const glass of [...GLASSES, SHORT_GLASS]) {
    await page.setViewportSize(glass)
    const members = menuOf(await page.evaluate((q) => window.matchMedia(q).matches, WIDE_QUERY))
    await group.click()
    await expect(panel).toBeVisible()
    const read = await page.evaluate(READ_MENU)
    const at = `${glass.width}×${glass.height}`
    console.log(`MENU @${at}: tray ${read.height}px from y=${read.top}, ${read.rows.filter((r) => r.whole).length}/${read.rows.length} rows whole, inner scroll ${read.innerScroll}px`)
    expect(read.rows.length, `${at}: the Menu drew ${read.rows.length} rows for ${members.length} members`).toBe(members.length)
    // THE HEAD STAYS ON THE GLASS at every glass, the short one included.
    if (read.top < 0) broken.push(`${at}: the tray's head stands ${-read.top}px above the glass`)
    if (glass !== SHORT_GLASS) {
      // `scrollHeight` and `clientHeight` are whole numbers of a fractional layout: 1 px is rounding, 6 px is a missing row's edge.
      if (read.innerScroll > 1) broken.push(`${at}: the tray scrolls ${read.innerScroll}px inside itself`)
      for (const r of read.rows) {
        if (!r.whole) broken.push(`${at}: "${r.word}" is cut by the tray's own edge`)
        if (!r.reachable) broken.push(`${at}: a finger on "${r.word}" lands on something else`)
      }
    }
    await group.click()
    await expect(panel).toBeHidden()
  }
  expect(broken, `the Menu tray is shorter than its rows:\n${broken.join('\n')}`).toEqual([])
})

test('nav: HQ leads, Trade follows; the City rail is the shell rail (HQ · Trade · Fleets · Map · Menu); Market opens in place', async ({
  page,
  request,
  baseURL,
}) => {
  await openApp(page, request, baseURL)

  // THE BAR HAS NO COMMAND CELL (owner, 2026-10-31: "it is a game you dick. and i told you to remove
  // the command tab") and HQ leads it, wearing the City rail's own word.
  const bar = page.getByTestId('nav-bar')
  await expect(bar.getByTestId('nav-cell-/city')).toBeVisible()
  await expect(bar.getByTestId('nav-label-/city')).toHaveText('HQ')
  await expect(bar.getByTestId('nav-label-/command')).toHaveText('Trade')

  // FLEETS → HQ: one press lands on the City page.
  await bar.getByTestId('nav-cell-/fleets').click()
  await expect(page).toHaveURL(/\/fleets$/)
  await ready(page)
  await page.getByTestId('nav-bar').getByTestId('nav-cell-/city').click()
  await expect(page).toHaveURL(/\/city(\?|$)/)
  await ready(page)
  await expect(page.getByTestId('app-nav')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('city-screen')).toBeVisible()
  await expect(
    page.getByTestId('app-nav').getByTestId('nav-cell-command'),
    'the Command cell is back on the City rail',
  ).toHaveCount(0)

  // THE CITY RAIL'S OWN CELLS ARE REAL TAP TARGETS AT 390, and nothing scrolls sideways here.
  // #426: the City page renders the shell's own NavBar, so the cells live under app-nav too and
  // BOTH rails are the cells of the one tab table (Fleets included; the Office's faces are HQ's doors since slice 2).
  const railCells = await page
    .locator('[data-testid="app-nav"] [data-testid^="nav-cell-"]')
    .evaluateAll((es) =>
      es.map((e) => {
        const r = e.getBoundingClientRect()
        return { label: (e.textContent ?? '').trim(), w: Math.round(r.width), h: Math.round(r.height) }
      }),
    )
  expect(railCells.length, `the City rail draws ${railCells.length} cells; HQ · Trade · Cargo · Fleets · Map · Menu`).toBe(6)
  for (const c of railCells) {
    expect(
      c.w,
      `city rail cell ${c.label} is ${c.w}px wide, under the ${TOUCH_FLOOR}px reach floor`,
    ).toBeGreaterThanOrEqual(TOUCH_FLOOR)
    expect(
      c.h,
      `city rail cell ${c.label} is ${c.h}px tall, under the ${TOUCH_FLOOR}px reach floor`,
    ).toBeGreaterThanOrEqual(TOUCH_FLOOR)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

  // CITY → MARKET: the desk's door from the home — the Market building opens the trade face.
  // #426: a building's face composes INTO the right-hand panel; there is no full-screen face and
  // no Back control — the Hall tile returns to the Town Hall in place.
  // the plates are hidden at launch (src/app/launchList.ts `plates`, UX plan 2026-12-15, slice B6)
  if (shown('plates')) {
    await page.getByTestId('city-building-market').click()
    await expect(page.getByTestId('city-face-panel')).toBeVisible()
    await expect(page.getByTestId('city-face-panel')).toHaveAttribute('data-building', 'market')
    // #429/#430: the Market building composes the market face (Basket · Buy · Sell · Requests); its
    // own Buy door renders once the quay read has landed. PortTrade (`quay-stores`) now lives inside
    // the pressed board page, not on the face.
    await expect(page.getByTestId('city-market-buy'), 'the market face did not stand').toBeVisible({
      timeout: 60_000,
    })
    // the hall's door is hidden at launch (UX plan s.7: town hall); the Market's face is left by the next place pressed
    if (shown('townHall')) {
      await page.getByTestId('city-building-hall').click()
      await expect(page.getByTestId('city-face-panel')).toHaveCount(0)
    }
  }

  // HQ → MAP → HQ: a destination outside the shell, then home again.
  await page.getByTestId('nav-cell-/map').click()
  await expect(page).toHaveURL(/\/map$/)
  await ready(page)
  await page.getByTestId('nav-bar').getByTestId('nav-cell-/city').click()
  await expect(page).toHaveURL(/\/city(\?|$)/)
  await expect(page.getByTestId('app-nav')).toBeVisible({ timeout: 60_000 })

  // HQ → HISTORY → HQ: the same, through the Menu (History: a Menu member the launch list shows, src/app/launchList.ts; this was Stats)
  await page.getByTestId('nav-cell-cabin').click()
  await page.getByTestId('nav-group-panel').getByRole('link', { name: 'History' }).click()
  await expect(page).toHaveURL(/\/ledger$/)
  await ready(page)
  await page.getByTestId('nav-bar').getByTestId('nav-cell-/city').click()
  await expect(page).toHaveURL(/\/city(\?|$)/)
  await expect(page.getByTestId('app-nav')).toBeVisible({ timeout: 60_000 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE PORT'S SHELL (2026-12-03, docs/design/renewal-2026-12-03/b-port.md; docs/design/ui-review-2026-12-03.md: "the current tab
// is shown by colour only; the page title never changes"). ONE top bar, the same shape on every tab; the lit cell says so with a
// SHAPE (a brass bar) and to assistive tech (aria-current); the page's one <h1> is the place in the bar; the document's title
// follows the route; one clock; a skip link.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
test('shell: one top bar that never changes shape, a brass bar and aria-current on the lit cell, one h1, one clock, a title per route', async ({
  page,
  request,
  baseURL,
}) => {
  await openApp(page, request, baseURL)
  const read = () =>
    page.evaluate(() => {
      const bar = document.querySelector('[data-testid="top-bar"]')!
      const r = bar.getBoundingClientRect()
      const lit = [...document.querySelectorAll('[data-testid="nav-bar"] [aria-current]')]
      const mark = lit[0] ? getComputedStyle(lit[0], '::before') : null
      const h1 = [...document.querySelectorAll('h1')].filter((h) => h.getClientRects().length > 0)
      return {
        bar: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(),
        position: getComputedStyle(bar).position,
        lit: lit.map((el) => `${el.getAttribute('data-testid')}=${el.getAttribute('aria-current')}`),
        mark: mark ? { color: mark.backgroundColor, w: parseFloat(mark.width), h: parseFloat(mark.height), content: mark.content } : null,
        h1: h1.map((h) => ({ text: h.innerText.trim(), inBar: bar.contains(h), face: getComputedStyle(h).fontFamily })),
        title: document.title,
        clocks: ['kst-clock', 'kst-word', 'wall-clock'].filter((id) => document.querySelector(`[data-testid="${id}"]`) !== null),
        barCountdown: bar.querySelector('[data-testid="prices-clock"]') !== null,
        purse: bar.querySelector('[data-testid="purse"]') !== null,
        date: bar.querySelector('[data-testid="bar-week"]')?.textContent ?? '',
        wider: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }
    })
  const seen: Record<string, Awaited<ReturnType<typeof read>>> = {}
  for (const [to, word] of [
    ['/command', 'Trade'],
    ['/fleets', 'Fleets'],
    ['/map', 'Map'],
    ['/city', 'HQ'],
  ] as const) {
    await page.getByTestId('nav-bar').getByTestId(`nav-cell-${to}`).click()
    await expect(page.getByTestId('nav-bar').getByTestId(`nav-cell-${to}`)).toHaveAttribute('aria-current', 'page')
    await expect.poll(() => page.title(), { message: `${to}: the document's title did not follow the route` }).toBe(`${word} · Byeharu Voyage`)
    await page.waitForTimeout(300)
    const d = (seen[to] = await read())
    expect(d.lit, `${to}: exactly one cell is the current page`).toEqual([`nav-cell-${to}=page`])
    expect(d.mark?.content, `${to}: the lit cell has no bar`).not.toBe('none')
    expect(d.mark?.color, `${to}: the lit cell's bar is not brass`).toBe('rgb(226, 180, 92)')
    expect(Math.min(d.mark!.w, d.mark!.h), `${to}: the lit cell's bar is not 3 px thick`).toBe(3)
    expect(d.h1.length, `${to}: the page has ${d.h1.length} visible <h1>: ${JSON.stringify(d.h1)}`).toBe(1)
    expect(d.h1[0].inBar, `${to}: the <h1> is not the place in the top bar`).toBe(true)
    // the bar says where you are: on HQ and on Trade that is the city in hand (b-port.md "where you are (Lisbon, or the tab's name)"), elsewhere the tab
    const place =
      to === '/city' ? (await page.getByTestId('city-header').innerText()).trim() : to === '/command' ? (await page.getByTestId('trade-place').innerText()).trim() : word
    if (to === '/command') expect(place.length, `${to}: the bar names no city`).toBeGreaterThan(1)
    expect(d.h1[0].text, `${to}: the bar's place`).toBe(place)
    expect(d.h1[0].face, `${to}: the place does not wear the name face`).toMatch(/Iowan|Palatino|Georgia/)
    expect(d.clocks, `${to}: a second clock stands in the shell`).toEqual([])
    expect(d.barCountdown, `${to}: a countdown of its own for the prices is in the top bar`).toBe(false)
    // the one clock is the week left ("5d 13h left": UX plan 2026-12-15, slice B7)
    expect(d.purse && / left$/.test(d.date), `${to}: the bar lost its week clock or its purse ("${d.date}")`).toBe(true)
    expect(d.position, `${to}: the top bar is sticky or fixed inside a scroller`).toBe('static')
    expect(d.wider, `${to}: the page is wider than the glass`).toBe(false)
  }
  const shapes = new Set(Object.values(seen).map((d) => d.bar))
  expect([...shapes], 'the top bar changed shape between tabs').toHaveLength(1)
  console.log(`SHELL: the top bar is ${[...shapes][0]} (x,y,w,h) on Trade, Fleets, Map and HQ`)

  // THE SKIP LINK is the keyboard's first stop, and it lands on the page. From a fresh load: the bar is one bar on every tab now (HQ
  // stands in the shared shell, UX plan 2026-12-15 slice B6), so the cell just pressed keeps the focus and Tab would go on from it.
  await page.reload()
  await ready(page)
  await page.keyboard.press('Tab')
  const skip = page.getByTestId('skip-link')
  await expect(skip).toBeFocused()
  await expect(skip).toBeVisible()
  await page.keyboard.press('Enter')
  expect(await page.evaluate(() => document.activeElement?.id), 'the skip link did not land on the page').toBe('page')

  // THE DATE AND THE PURSE STAND IN THE BAR ON EVERY SCREEN, AT EVERY PHONE, WHATEVER THE PURSE (2026-12-03, the review: the
  // name took its room first, so the date wrapped out of sight on Logbook and Account and stayed on Trade). On every bar cell
  // and every Menu member, at 320, 360 and 390 px, with her own purse and a nine-digit one: the date's box and the purse's box
  // are wholly inside the bar, at the same x on every screen, and the name is whole or cut with room left to read.
  const members = navCells(false).flatMap((c) => (c.kind === 'group' ? c.members : []))
  const tabs = navCells(false).flatMap((c) => (c.kind === 'tab' ? [c.to] : []))
  const barFaults: string[] = []
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 844 })
    const xs = new Set<string>()
    const visit = async (where: string) => {
      for (const purse of [null, '123,456,789']) {
        const d = await page.evaluate((figure) => {
          const bar = document.querySelector('[data-testid="top-bar"]')!.getBoundingClientRect()
          const purse = document.querySelector('[data-testid="purse"]')!
          const node = document.createTreeWalker(purse, NodeFilter.SHOW_TEXT).nextNode() as Text
          const was = node.data
          if (figure !== null) node.data = figure
          const inside = (id: string) => {
            const el = document.querySelector(`[data-testid="${id}"]`)
            if (!el || el.getClientRects().length === 0) return null
            const r = el.getBoundingClientRect()
            return { on: r.width > 0 && r.left >= bar.left - 0.5 && r.right <= bar.right + 0.5 && r.top >= bar.top - 0.5 && r.bottom <= bar.bottom + 0.5, x: Math.round(r.left), right: Math.round(r.right) }
          }
          const h1 = [...document.querySelectorAll('[data-testid="top-bar"] h1')].find((h) => h.getClientRects().length > 0)
          // the name: its box, and whether it is cut (the one-line `Clip cut` inside it is narrower than its text)
          const line = h1?.querySelector('.truncate') ?? null
          const out = { date: inside('bar-week'), purse: inside('purse'), name: h1 ? Math.round(h1.getBoundingClientRect().width) : 0, cut: !!line && line.scrollWidth > line.clientWidth + 1, wider: document.documentElement.scrollWidth > document.documentElement.clientWidth }
          node.data = was
          return out
        }, purse)
        const tag = `${where} @${width}${purse ? ' purse ' + purse : ''}`
        if (!d.date?.on) barFaults.push(`${tag}: the week left is not in the bar`)
        if (!d.purse?.on) barFaults.push(`${tag}: the purse is not in the bar`)
        // a name is whole, or it is cut with at least 32 px left to read (320 px with a nine-digit purse is the least there is)
        if (d.name === 0 || (d.cut && d.name < 32)) barFaults.push(`${tag}: the name has ${d.name} px`)
        if (purse === null && d.cut && width >= 360) barFaults.push(`${tag}: a tab's own word is cut with her own purse`)
        if (d.wider) barFaults.push(`${tag}: the page is wider than the glass`)
        // the date's RIGHT edge and the purse's: fixed by the bar alone (the date's left edge moves when the day's digits change)
        if (purse === null) xs.add(`${d.date?.right},${d.purse?.right}`)
      }
    }
    for (const to of tabs) {
      await page.getByTestId('nav-bar').getByTestId(`nav-cell-${to}`).click()
      await expect(page.getByTestId('nav-bar').getByTestId(`nav-cell-${to}`)).toHaveAttribute('aria-current', 'page')
      await visit(to)
    }
    for (const m of members) {
      await page.getByTestId('nav-cell-cabin').click()
      await page.getByTestId('nav-group-panel').locator(`a[href$="${m.to}"]`).click()
      await expect(page).toHaveURL(new RegExp(`${m.to}$`))
      await expect(page.getByTestId('nav-group-panel')).toHaveCount(0)
      await visit(m.to)
    }
    if (xs.size !== 1) barFaults.push(`@${width}: the date and the purse stand at ${[...xs].join(' | ')} on different screens`)
  }
  expect(barFaults, 'the top bar is not the same on every screen').toEqual([])
  await page.setViewportSize(PHONE)

  // BACK CLOSES THE MENU AND THE SCREEN STAYS (2026-12-03, the review: with the Menu open the browser's back left the screen).
  // The Menu holds one step of the history while it is open; its own closes take that step, so none is left behind.
  await page.getByTestId('nav-bar').getByTestId('nav-cell-/fleets').click()
  await expect(page).toHaveURL(/\/fleets$/)
  const steps = () => page.evaluate(() => history.length)
  const shut = await steps()
  await page.getByTestId('nav-cell-cabin').click()
  await expect(page.getByTestId('nav-group-panel')).toBeVisible()
  expect(await steps(), 'the open Menu put no step in the history').toBe(shut + 1)
  await page.goBack()
  await expect(page.getByTestId('nav-group-panel'), 'back did not close the Menu').toHaveCount(0)
  await expect(page, 'back left the screen under the Menu').toHaveURL(/\/fleets$/)
  // pressed shut, the Menu takes its own step back: a second open adds no second step, and Escape is the same step
  for (const close of ['cell', 'escape'] as const) {
    await page.getByTestId('nav-cell-cabin').click()
    await expect(page.getByTestId('nav-group-panel')).toBeVisible()
    if (close === 'cell') await page.getByTestId('nav-cell-cabin').click()
    else await page.keyboard.press('Escape')
    await expect(page.getByTestId('nav-group-panel'), `${close} did not close the Menu`).toHaveCount(0)
    await expect.poll(async () => (await page.evaluate(() => (history.state as Record<string, unknown> | null)?.bvLayer)) ?? null, { message: `${close}: the Menu's step is still the current one` }).toBeNull()
    await expect(page).toHaveURL(/\/fleets$/)
  }
  // a tile of the Menu goes there, and back from there is the screen the Menu was opened on (its step was replaced, not left under)
  await page.getByTestId('nav-cell-cabin').click()
  await page.getByTestId('nav-group-panel').locator(`a[href$="${members[0].to}"]`).click()
  await expect(page).toHaveURL(new RegExp(`${members[0].to}$`))
  await page.goBack()
  await expect(page, 'back from a Menu screen did not return to the screen before it').toHaveURL(/\/fleets$/)
  await expect(page.getByTestId('nav-group-panel')).toHaveCount(0)
})
