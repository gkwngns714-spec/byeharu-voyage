import { test, expect } from '@playwright/test'
import { PHONE, reachable } from './appReady.fixture'
import { ROW_MAX_REM } from './design.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE PRIMITIVES, MEASURED — docs/UI_DIRECTION.md §7 step 2
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// §5 states twelve primitives as NUMBERS: a row is 52px, every target clears 44px, a tray stops at
// 104px / half the glass / all of it, and opening a tray moves nothing above it. A number in a
// component's header is not a guard — nav.geometry.spec.ts exists because the tab bar's geometry
// was being argued about in comments — so every one of those is read off the running build here.
//
// ── WHERE IT MEASURES, AND WHY THAT PLACE ──────────────────────────────────────────────────────
// `/ui`, the design-system gallery (src/features/gallery/GalleryScreen.tsx). Step 2 changes no
// screen, so the twelve are not composed anywhere else yet — and even after step 9 they should be
// measured on a page that renders them ALL rather than through whatever a screen happens to
// compose. The gallery is outside `RequireAuth` and outside `AppShell` and reads nothing from the
// store, so unlike every other browser spec in this repo it does not pay the 78s cold chain and
// does not skip on a cloud build. `ready()` is deliberately not used: there is no world to wait
// for, and the thing to wait for is the gallery itself.
//
// ── THE ONE THING UNDER 44px, AND IT IS FENCED ─────────────────────────────────────────────────
// `Button size="sm"` is 36px — §5's "44 and 36", an in-row secondary action that only ever sits
// beside something on the floor. The gallery puts those two buttons in a box marked
// `data-targets="36"` and this spec skips that box BY NAME. That is deliberately awkward: an
// exception you have to declare in the markup is one somebody notices, where an id allowlist in a
// spec file is one that grows quietly.
//
// ── HOW TO RUN IT ───────────────────────────────────────────────────────────────────────────────
//     npm run build && npx vite preview --port 4213
//     PLAYWRIGHT_BASE_URL=http://localhost:4213/byeharu-voyage/ npx playwright test primitives.geometry
// localhost, never the 127.0.0.1 literal — playwright.config.ts's header carries that scar.

test.use({ viewport: PHONE })

/** The reach floor. navTabs.ts sets it, Explain.tsx and TabRow.tsx cite it, and §4.2 builds the
 *  52px row out of it (44 + the 8pt rhythm). */
const TOUCH_FLOOR = 44

/** `--spacing-row` in src/index.css: 3.25rem. A `Row` may GROW (it takes a second line), so this
 *  is asserted as the exact height of the four plain rows the gallery draws and as a floor
 *  everywhere else. */
const ROW = 52

/** `TRAY_PEEK` in src/components/ui/trayDetents.ts: the handle row and a two-line head (52 + 52). */
const PEEK = 104

async function openGallery(
  page: import('@playwright/test').Page,
  request: Parameters<typeof reachable>[0],
  baseURL: string | undefined,
) {
  test.setTimeout(120_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('ui')
  await page.waitForSelector('[data-testid="gallery"]', { timeout: 30_000 })
  await page.waitForTimeout(250)
}

test(`row: a Row is ${ROW}px, and every target clears ${TOUCH_FLOOR}px at ${PHONE.width}px`, async ({
  page,
  request,
  baseURL,
}) => {
  await openGallery(page, request, baseURL)

  const report = await page.evaluate((floor) => {
    const rows = [...document.querySelectorAll('[data-testid="gallery-row"]')].map((r) =>
      Math.round(r.getBoundingClientRect().height),
    )
    // Every real control on the page. The fenced 36px box is skipped by name — see the header.
    const targets = [...document.querySelectorAll('button, a, input, [role="tab"]')]
      .filter((el) => !el.closest('[data-targets="36"]'))
      .map((el) => {
        const r = el.getBoundingClientRect()
        return {
          tag: el.tagName.toLowerCase(),
          text: ((el as HTMLElement).innerText || el.getAttribute('aria-label') || '').slice(0, 24),
          w: Math.round(r.width),
          h: Math.round(r.height),
        }
      })
      // A control scrolled out of the sheet's own box has no rectangle to judge.
      .filter((t) => t.w > 0 && t.h > 0)
    return {
      rows,
      targets,
      short: targets.filter((t) => t.h < floor || t.w < floor),
      pageScrollW: document.documentElement.scrollWidth,
      pageClientW: document.documentElement.clientWidth,
    }
  }, TOUCH_FLOOR)

  console.log(
    `PRIMITIVES @${PHONE.width}×${PHONE.height}: ${report.rows.length} rows ${JSON.stringify(report.rows)}, ` +
      `${report.targets.length} targets, ${report.short.length} under ${TOUCH_FLOOR}px`,
  )

  // NON-VACUITY, the floor every browser spec in this repo carries: point the base URL at a bare
  // host and vite preview answers with its own "did you mean" page, which would pass every
  // assertion below by having no rows and no controls at all.
  expect(report.rows.length, 'no [data-testid="gallery-row"] — did /ui render?').toBeGreaterThanOrEqual(4)
  expect(report.targets.length, 'the gallery rendered no controls at all').toBeGreaterThan(20)

  // 1. THE ROW IS 52px. Not "about 52": the whole reason `--spacing-row` is a token is that a row
  //    spelled `min-h-13` in one file and `py-3.5` in another drifts by two pixels and nobody sees
  //    it until two lists are side by side.
  expect(report.rows, `a Row is not ${ROW}px tall`).toEqual(report.rows.map(() => ROW))

  // 2. EVERY TARGET CLEARS 44. Height AND width — a 44px-tall chip 30px wide is still a miss.
  expect(
    report.short.map((t) => `${t.tag} "${t.text}" ${t.w}×${t.h}`),
    `a control is under the ${TOUCH_FLOOR}px reach floor. §5 allows exactly one exception — ` +
      `Button size="sm" at 36px — and the gallery fences it in a data-targets="36" box.`,
  ).toEqual([])

  // 3. And the page never moves sideways. Asserted last and never alone (layout.spec.ts's header
  //    explains why a green page-scroll check on its own is camouflage).
  expect(report.pageScrollW).toBeLessThanOrEqual(report.pageClientW)
})

test(`tray: the detents are ${PEEK}px, half the glass and all of it`, async ({ page, request, baseURL }) => {
  await openGallery(page, request, baseURL)

  const trayHeight = async () =>
    await page.evaluate(() => {
      const t = document.querySelector('[data-testid="demo-tray"]')
      if (!t) return { present: false, h: 0, position: '', bottom: 0 }
      const r = t.getBoundingClientRect()
      return {
        present: true,
        h: Math.round(r.height),
        position: getComputedStyle(t).position,
        bottom: Math.round(window.innerHeight - r.bottom),
      }
    })

  // Closed is CLOSED — the component returns null rather than standing at zero height, which is
  // the state a two-flag `open` + `detent` API gets wrong (Tray.tsx's header).
  expect((await trayHeight()).present, 'a tray is standing before anything opened one').toBe(false)

  // THE LADDER IS CLIMBED FROM THE TRAY'S OWN HANDLE, not from the gallery's chips. Once a tray is
  // standing it covers the bottom of the sheet, and the chip for the next stop is behind it — which
  // is the tray doing its job, and would make this spec a test of whether Playwright can click
  // through a dialog. The handle is a real control (↑ and ↓ step the same ladder a drag snaps to,
  // Tray.tsx), it is always on screen, and using it proves the keyboard path at the same time.
  const handle = page.getByRole('button', { name: 'Resize' })
  const stops: Record<string, number> = {}
  for (const [name, open] of [
    ['peek', async () => await page.getByTestId('tray-peek').click()],
    ['half', async () => await handle.press('ArrowUp')],
    ['full', async () => await handle.press('ArrowUp')],
  ] as const) {
    await open()
    // The rise is 240ms on --ease-sheet (§4.6); 500 is that with room, and the spec is measuring
    // where the tray LANDS, not how it travels.
    await page.waitForTimeout(500)
    const t = await trayHeight()
    stops[name] = t.h
    // 1. IT IS DOCKED, AND IT IS OUT OF FLOW. `fixed` is not a style choice here — it is the
    //    mechanism that makes "nothing above the press moves" true by construction rather than by
    //    care, which is the whole argument of Tray.tsx's header.
    expect(t.position, `the tray is ${t.position}, not fixed — it is IN FLOW and can reflow a grid`).toBe('fixed')
    expect(t.bottom, 'the tray is not on the bottom edge of the glass').toBe(0)
  }

  console.log(`TRAY DETENTS @${PHONE.height}px glass: ${JSON.stringify(stops)}`)

  // 2. THE THREE STOPS. peek is an absolute 104 (the handle row + a two-line head); half and full are
  //    fractions of the glass, so at 844 they are 422 and 844. One pixel of tolerance for the
  //    browser's own rounding of `50dvh`, and no more than one.
  expect(stops.peek, `peek is ${stops.peek}px, not ${PEEK}`).toBe(PEEK)
  expect(Math.abs(stops.half - PHONE.height / 2), `half is ${stops.half}px of a ${PHONE.height}px glass`).toBeLessThanOrEqual(1)
  expect(Math.abs(stops.full - PHONE.height), `full is ${stops.full}px of a ${PHONE.height}px glass`).toBeLessThanOrEqual(1)

  // 3. THE CLOSE CONTROL IS REAL AND IT DISMISSES. §5: "dismissed by drag or ✕".
  await page.getByTestId('tray-close').click()
  await page.waitForTimeout(400)
  expect((await trayHeight()).present, 'the ✕ did not dismiss the tray').toBe(false)
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE OWNER'S RULE, AS A MEASUREMENT
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Said three times and built backwards twice (docs/OWNER_REQUESTS.md rows 6, 15, 25, 28, 45):
// *"when pressing sail, stop folding the sail … don't restruct anything."* tests/layout.spec.ts
// already holds it for COMMAND's good picker, where the fold is placed after the whole row by
// arithmetic. This holds it for the mechanism that replaces the arithmetic, and it holds it in
// BOTH modes — because §7 leaves the docked-or-inline choice with the owner, and the plan has to
// survive either answer.

/** Where every tile sits inside its FIELD, not inside the viewport — so the sheet scrolling to
 *  bring a control into view cannot be mistaken for the grid restructuring. */
const TILE_OFFSETS = () =>
  ([...document.querySelectorAll('[data-testid="gallery-tile"]')] as HTMLElement[]).map((t) => ({
    left: t.offsetLeft,
    top: t.offsetTop,
    w: Math.round(t.getBoundingClientRect().width),
    h: Math.round(t.getBoundingClientRect().height),
  }))

test('tray: opening one moves nothing above it — docked and inline', async ({ page, request, baseURL }) => {
  await openGallery(page, request, baseURL)

  const before = await page.evaluate(TILE_OFFSETS)
  expect(before.length, 'no [data-testid="gallery-tile"] — did the tile field render?').toBeGreaterThan(3)
  // The field is a FIELD: at 390px at least two tiles share a row. Said here as well as in
  // layout.spec because `TileField` is a different grid from the one that spec measures, and a
  // one-column field would satisfy every offset assertion below by having nothing beside anything.
  const perRow = new Map<number, number>()
  for (const t of before) perRow.set(t.top, (perRow.get(t.top) ?? 0) + 1)
  expect(Math.max(...perRow.values()), 'every tile is on a line of its own — that is a list').toBeGreaterThanOrEqual(2)

  // DOCKED. Press a tile's head, which is what a player does, and which opens the tray at peek.
  await page.getByTestId('gallery-tile').first().getByRole('button').first().click()
  await page.waitForTimeout(500)
  await expect(page.getByTestId('demo-tray')).toBeVisible()

  const afterDocked = await page.evaluate(TILE_OFFSETS)
  expect(
    afterDocked,
    'opening a DOCKED tray moved a tile. It is `fixed`; if this is red the tray has been given a ' +
      'place in the flow, and the owner has refused restructure-on-press three times.',
  ).toEqual(before)

  await page.getByTestId('tray-close').click()
  await page.waitForTimeout(400)

  // INLINE — the other answer to the same rule, and the one the owner may still choose. It IS in
  // flow, so what is BELOW it moves down; nothing at or above it may move, and the tiles are above.
  await page.getByTestId('tray-inline').click()
  await page.waitForTimeout(500)
  const inline = page.getByTestId('demo-tray-inline')
  await expect(inline).toBeVisible()
  expect(
    await inline.evaluate((el) => getComputedStyle(el).position),
    'the inline tray is not in flow — then it is the docked one wearing another name',
  ).toBe('relative')

  const afterInline = await page.evaluate(TILE_OFFSETS)
  expect(
    afterInline,
    'opening an INLINE tray moved a tile. It must land after everything it folds under, never ' +
      'inside the grid.',
  ).toEqual(before)
})

test('sheet: NOTHING pins. The title goes up with the page and never changes size; a Note never prints the server code', async ({
  page,
  request,
  baseURL,
}) => {
  await openGallery(page, request, baseURL)

  // THE OWNER'S LAW (2026-12-03, docs/design/ui-review-2026-12-03.md breach 5): nothing follows the scroll, and nothing fixed
  // changes shape. The title once started large and PINNED small (a bar that appeared and shrank on scroll). The pin is deleted:
  // the title is one size, it is not sticky, and after a scroll it has gone up by exactly the distance scrolled.
  const header = page.getByTestId('sheet-header')
  const title = page.getByTestId('page-title')
  const sheetBox = '[data-testid="gallery"] > div'
  const read = () =>
    page.evaluate((sel) => {
      const box = document.querySelector(sel)!
      const t = document.querySelector('[data-testid="page-title"]')!
      const h = document.querySelector('[data-testid="sheet-header"]')!
      const sticky = [...box.querySelectorAll('*')].filter((el) => /sticky|fixed/.test(getComputedStyle(el).position) && !el.closest('[data-testid^="demo-tray"], [data-testid^="tray"]'))
      return { top: box.scrollTop, titleTop: Math.round(t.getBoundingClientRect().top), size: getComputedStyle(t).fontSize, face: getComputedStyle(t).fontFamily, pos: getComputedStyle(h).position, pinned: h.getAttribute('data-pinned'), sticky: sticky.map((el) => el.getAttribute('data-testid') ?? el.className.toString().slice(0, 50)) }
    }, sheetBox)
  const rest = await read()
  expect(rest.size, 'the title is not t-title (20 px)').toBe('20px')
  expect(rest.face, 'the title does not wear the name face').toMatch(/Iowan|Palatino|Georgia|serif/)
  expect(rest.pinned, 'the header still says whether it is pinned: the pin is deleted').toBeNull()
  expect(rest.pos, 'the header is sticky').not.toBe('sticky')
  expect(rest.sticky, 'something in the sheet follows the scroll').toEqual([])
  await expect(header).toBeVisible()
  await expect(title).toHaveText('Primitives')
  for (const y of [30, 400]) {
    await page.evaluate(({ sel, y }) => (document.querySelector(sel)!.scrollTop = y), { sel: sheetBox, y })
    await page.waitForTimeout(300)
    const now = await read()
    expect(now.top, `the sheet did not scroll to ${y}`).toBe(y)
    expect(now.size, `the title changed size at scrollTop ${y}`).toBe(rest.size)
    expect(now.titleTop, `the title did not go up with the page at scrollTop ${y}`).toBe(rest.titleTop - y)
  }
  await page.evaluate((sel) => (document.querySelector(sel)!.scrollTop = 0), sheetBox)
  console.log(`SHEET TITLE: ${rest.size}, the name face, not sticky; it goes up with the page`)

  // §5's refusal form: "the code never prints (it goes to `console.debug`)". §2 item 13 lists
  // thirteen kinds of developer vocabulary that had leaked onto player screens; the gallery hands
  // `Note` an `E_HOLD_FULL` on purpose so that this can be a measurement rather than a rule.
  expect(
    await page.locator('[data-testid="gallery"]').innerText(),
    'a server code reached the screen — Note.tsx writes it to console.debug and nowhere else',
  ).not.toContain('E_HOLD_FULL')
})

test('a tray does not animate for a player who asked it not to', async ({ page, request, baseURL }) => {
  // `page.emulateMedia`, not `test.use({ reducedMotion })`: the option exists on the runner but not
  // on this version's `Fixtures` type, and a spec that has to be cast to compile is a spec nobody
  // will trust. This says the same thing to the same engine.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openGallery(page, request, baseURL)
  await page.getByTestId('tray-half').click()
  await page.waitForTimeout(200)

  // §4.6: "prefers-reduced-motion collapses all to 0". src/index.css does it at the TOKEN — the
  // durations themselves go to 0ms — so nothing that reads them has a media query of its own, and
  // this is the proof that the collapse actually reaches a component.
  const duration = await page
    .getByTestId('demo-tray')
    .evaluate((el) => getComputedStyle(el).transitionDuration)
  expect(duration, `the tray still animates for ${duration} under prefers-reduced-motion`).toMatch(/^0m?s$/)
})

// ═══════════════════════════════════════════════════════════
// THE PAGE PATTERN, MEASURED — owner row 267 (2026-11-02)
// ═══════════════════════════════════════════════════════════
//
// *"it looks so wrong … right now everything is on left, too packed."* The page layout (screenLayout.ts "THE PAGE", Card.tsx) is
// numbers too, and /ui/page draws it with literal figures so they are read here without the 78 s boot of a screen: the stat strip's
// figures are 24 px and their labels 14, a card has 16 px of padding on a phone and 24 from 768, with 16-px corners (S9); the
// page is MAIN | SIDE from 1,024 — 840 | 416 at 1,440, 792 | 384 at 1,280, 588 | 352 at 1,024 (the gutter 24 · 24 · 20) — and one column
// below it, the side FIRST on the phone; a list row is 52 px on a phone and 60 from 1,024 and never wider than 35 rem; and a docked
// tray opened inside the page stands over the side column — the same x and width — and moves nothing.
test('the page: 24-px figures, cards with room, main | side with the tray over the side, rows 52 / 60', async ({ page, request, baseURL }) => {
  test.setTimeout(180_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`)
  const glasses = [
    { width: 1440, height: 900, main: 840, side: 416, pad: 24, row: 60 },
    { width: 1280, height: 800, main: 792, side: 384, pad: 24, row: 60 },
    { width: 1024, height: 768, main: 588, side: 352, pad: 24, row: 60 },
    { width: 390, height: 844, main: null, side: null, pad: 16, row: 52 },
  ]
  let measured = 0
  for (const g of glasses) {
    await page.setViewportSize({ width: g.width, height: g.height })
    await page.goto('ui/page')
    await page.waitForSelector('[data-testid="gallery-page"]', { timeout: 30_000 })
    await page.waitForTimeout(500)
    const m = await page.evaluate(() => {
      const rect = (sel: string) => {
        const e = document.querySelector(sel)
        if (!e) return null
        const r = e.getBoundingClientRect()
        return { l: r.left, t: r.top, w: r.width, h: r.height }
      }
      const px = (e: Element | null, p: string) => (e ? parseFloat(getComputedStyle(e).getPropertyValue(p)) : NaN)
      const stats = [...document.querySelectorAll('[data-testid="gallery-stat"]')]
      return {
        figure: stats.map((s) => px(s.querySelector('.tabular-nums'), 'font-size')),
        label: stats.map((s) => px(s.querySelector('[data-stat-label]'), 'font-size')),
        padding: px(document.querySelector('[data-testid="gallery-card"]'), 'padding-left'),
        radius: px(document.querySelector('[data-testid="gallery-card"]'), 'border-top-left-radius'),
        main: rect('[data-page-main]'),
        side: rect('[data-page-side]'),
        rows: [...document.querySelectorAll('[data-testid="gallery-list-row"]')].map((r) => r.getBoundingClientRect()).map((r) => ({ h: r.height, w: r.width })),
        strip: [...document.querySelectorAll('[data-testid="gallery-strip"] > *')].map((c) => c.getBoundingClientRect().top),
        docW: [document.documentElement.scrollWidth, document.documentElement.clientWidth],
      }
    })
    const where = `/ui/page @${g.width}`
    console.log(`PAGE ${where}: figures ${m.figure.join('/')} · labels ${m.label.join('/')} · card pad ${m.padding} r${m.radius} · main ${Math.round(m.main?.w ?? 0)} side ${Math.round(m.side?.w ?? 0)} · rows ${Math.round(Math.min(...m.rows.map((r) => r.h)))}..${Math.round(Math.max(...m.rows.map((r) => r.w)))}`)
    for (const f of m.figure) expect(f, `${where}: a stat figure is ${f} px — the law is 24`).toBeGreaterThanOrEqual(24)
    for (const l of m.label) expect(l, `${where}: a stat label is ${l} px — the law is 13`).toBeGreaterThanOrEqual(13)
    expect(m.figure.length, `${where}: the strip drew no stat cards`).toBe(4)
    expect(m.padding, `${where}: a card's padding`).toBe(g.pad)
    // 2026-11-11 (S9, cardStyles.ts): the card's corner is the sheet's 16 px, and its padding 24 from 768 (16 on a phone)
    // 2026-12-03, the port's shapes: a band of the page is 10 px at the corner (it was 16)
    expect(m.radius, `${where}: a card's corner`).toBe(10)
    for (const r of m.rows) {
      expect(r.h, `${where}: a list row is ${r.h} px — the law is ${g.row}`).toBeGreaterThanOrEqual(g.row - 0.5)
      expect(r.w, `${where}: a list row is ${r.w} px wide — never wider than ${ROW_MAX_REM} rem`).toBeLessThanOrEqual(ROW_MAX_REM * 16 + 1)
    }
    expect(m.docW[0], `${where}: the page scrolls sideways`).toBeLessThanOrEqual(m.docW[1])
    if (g.main !== null && g.side !== null) {
      expect(Math.abs(m.main!.w - g.main), `${where}: main is ${m.main!.w} px, the law is ${g.main}`).toBeLessThanOrEqual(1)
      expect(Math.abs(m.side!.w - g.side), `${where}: the side is ${m.side!.w} px, the law is ${g.side}`).toBeLessThanOrEqual(1)
      expect(m.side!.l, `${where}: the side is not right of main`).toBeGreaterThan(m.main!.l + m.main!.w)
    } else {
      expect(m.side!.t, `${where}: on a phone the side comes first (sideFirst)`).toBeLessThan(m.main!.t)
      expect(Math.abs(m.side!.l - m.main!.l), `${where}: the phone is one column`).toBeLessThanOrEqual(1)
    }

    // THE TRAY STANDS OVER THE SIDE COLUMN — the same x, the same width — and nothing under it moves
    const before = await page.evaluate(() => [...document.querySelectorAll('[data-testid="gallery-card"], [data-testid="gallery-strip"]')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height] }))
    await page.getByTestId('gallery-page-open').click()
    const tray = page.getByTestId('gallery-page-tray')
    await expect(tray).toBeVisible()
    await page.waitForTimeout(500)
    const box = await tray.boundingBox()
    expect(box, `${where}: the tray has no box`).not.toBeNull()
    if (g.side !== null) {
      expect(Math.abs(box!.x - m.side!.l), `${where}: the tray stands at x=${box!.x}, the side column at x=${m.side!.l}`).toBeLessThanOrEqual(2)
      expect(Math.abs(box!.width - m.side!.w), `${where}: the tray is ${box!.width} px wide, the side column ${m.side!.w}`).toBeLessThanOrEqual(2)
    }
    const after = await page.evaluate(() => [...document.querySelectorAll('[data-testid="gallery-card"], [data-testid="gallery-strip"]')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height] }))
    expect(after, `${where}: opening the tray moved the cards behind it`).toEqual(before)
    await page.getByTestId('tray-close').click()
    await expect(tray).toHaveCount(0)
    measured++
  }
  expect(measured, 'the page was measured at fewer than four glasses').toBe(4)
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE PORT'S PRIMITIVES (2026-12-03, docs/design/renewal-2026-12-03/b-port.md): tokens, plate, paper, brass button, thick bar,
// choice rows, stepper, chips, and the pictures. Measured on the gallery, like everything above.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** WCAG contrast of two rgb() colours. Self-contained, shipped into the page. */
const CONTRAST = `(function(){
  const lum = (c) => { const m = c.match(/[\\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]) }
  return (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
})()`

test("the port's tokens: the palette is B's, the type scale is 13 · 14 · 16 · 20 · 26 · 34 · 44, and every ink clears 4.5 : 1", async ({ page, request, baseURL }) => {
  await openGallery(page, request, baseURL)
  const d = await page.evaluate((contrastSrc) => {
    const contrast = new Function(`return ${contrastSrc}`)() as (a: string, b: string) => number
    const css = getComputedStyle(document.documentElement)
    const token = (n: string) => css.getPropertyValue(n).trim()
    const bg = (n: string) => getComputedStyle(document.querySelector(`[data-swatch="${n}"]`)!).backgroundColor
    const probe = document.createElement('span')
    document.body.appendChild(probe)
    const rgb = (v: string) => { probe.style.color = v; return getComputedStyle(probe).color }
    const pairs: [string, string, string][] = [
      ['ink on desk', token('--color-ink'), bg('desk')],
      ['muted ink on desk', token('--color-ink-muted'), bg('desk')],
      ['faint ink on desk', token('--color-ink-faint'), bg('desk')],
      ['faint ink on raised desk', token('--color-ink-faint'), bg('desk-raised')],
      ['muted ink on night', token('--color-ink-muted'), bg('night')],
      ['brass on desk', token('--color-brass'), bg('desk')],
      ['brass on raised desk', token('--color-brass'), bg('desk-raised')],
      ['gain on desk', token('--color-gain'), bg('desk')],
      ['loss on desk', token('--color-loss'), bg('desk')],
      ['loss on raised desk', token('--color-loss'), bg('desk-raised')],
      ['at-sea on desk', token('--color-at-sea'), bg('desk')],
      ['paper ink on paper', token('--color-paper-ink'), bg('paper')],
      ['muted paper ink on paper', token('--color-paper-ink-muted'), bg('paper')],
      ['paper gain on paper', token('--color-paper-gain'), bg('paper')],
      ['paper loss on paper', token('--color-paper-loss'), bg('paper')],
      ['paper sea on paper', token('--color-paper-sea'), bg('paper')],
      ['brass ink on brass', token('--color-brass-ink'), bg('brass')],
    ]
    const ratios = pairs.map(([name, fg, back]) => ({ name, ratio: Math.round(contrast(rgb(fg), back) * 100) / 100 }))
    probe.remove()
    const type = [...document.querySelectorAll('[data-type-step]')].map((el) => ({ step: el.getAttribute('data-type-step'), px: parseFloat(getComputedStyle(el).fontSize), face: getComputedStyle(el).fontFamily }))
    return { ratios, type, night: bg('night'), desk: bg('desk'), brass: bg('brass'), paper: bg('paper'), mono: [...document.fonts].some((f) => /JetBrains/i.test(f.family)) }
  }, CONTRAST)
  expect(d.night, 'night is not #0a1220').toBe('rgb(10, 18, 32)')
  expect(d.desk, 'the desk is not #101b2b').toBe('rgb(16, 27, 43)')
  expect(d.brass, 'brass is not #e2b45c').toBe('rgb(226, 180, 92)')
  expect(d.paper, 'paper is not #eddfc0').toBe('rgb(237, 223, 192)')
  expect(d.type.map((t) => t.px), 'the type scale').toEqual([13, 14, 16, 20, 26, 34, 44])
  expect(d.type.find((t) => t.px === 20)!.face, 'the name step does not wear the name face').toMatch(/Iowan|Palatino|Georgia/)
  expect(d.type.find((t) => t.px === 16)!.face, 'the body is not Inter').toMatch(/Inter/)
  expect(d.mono, 'JetBrains Mono is still bundled').toBe(false)
  const low = d.ratios.filter((r) => r.ratio < 4.5)
  console.log('PORT CONTRAST: ' + d.ratios.map((r) => `${r.name} ${r.ratio}`).join(' · '))
  expect(low, 'an ink under 4.5 : 1').toEqual([])
})

test("the port's presses: a plate, a brass button, a line button, a choice row, a stepper square and a chip all clear 44 px; lighting one moves nothing; dead is readable", async ({ page, request, baseURL }) => {
  await openGallery(page, request, baseURL)
  const box = (sel: string) => page.locator(sel).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } })
  const targets = ['[data-testid="gallery-plate-press"]', '[data-testid="gallery-brass-lg"]', '[data-testid="gallery-brass-sm"]', '[data-testid="gallery-line"]', '[data-testid="gallery-choices"] [role="radio"]', '[data-testid="gallery-stepper"] button', '[data-testid="gallery-stepper"] [data-stepper-jump]', '[data-testid="gallery-chips"] button']
  for (const sel of targets) {
    const b = await box(sel)
    expect(Math.min(b.w, b.h), `${sel} is ${b.w} × ${b.h}: under the ${TOUCH_FLOOR}-px floor`).toBeGreaterThanOrEqual(TOUCH_FLOOR)
  }
  expect((await box('[data-testid="gallery-brass-lg"]')).h, 'the one brass button is not 48 px').toBe(48)

  // A PRESS ONLY SELECTS: lighting a plate, a chip or a choice row changes no box on the page
  const all = (sel: string) => page.locator(sel).evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join() }))
  for (const [group, press] of [
    ['[data-testid="gallery-plate"] [data-plate]', '[data-testid="gallery-plate-press-2"]'],
    ['[data-testid="gallery-chips"] button', '[data-testid="gallery-chips"] button:nth-child(5)'],
    ['[data-testid="gallery-choices"] [role="radio"]', '[data-testid="gallery-choices"] [role="radio"]:nth-child(2)'],
  ] as const) {
    await page.locator(press).scrollIntoViewIfNeeded() // the click must not be what moves the row
    const before = await all(group)
    await page.locator(press).click()
    expect(await all(group), `pressing ${press} moved or resized its row`).toEqual(before)
  }
  await expect(page.locator('[data-testid="gallery-choices"] [role="radio"]:nth-child(2)')).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByTestId('gallery-plate-press-2')).toHaveAttribute('data-on', 'true')

  // chips WRAP: the row is taller than one chip and nothing in it scrolls sideways
  const chips = await page.getByTestId('gallery-chips').evaluate((el) => ({ h: el.getBoundingClientRect().height, wider: el.scrollWidth > el.clientWidth + 1, overflow: getComputedStyle(el).overflowX }))
  expect(chips.h, 'six chips did not wrap onto a second line at 390 px').toBeGreaterThan(60)
  expect(chips.wider, 'the chip row is wider than its box').toBe(false)

  // DEAD IS READABLE: a disabled button is a flat plate with a word at 4.5 : 1 or better, never a faded one
  const dead = await page.evaluate((contrastSrc) => {
    const contrast = new Function(`return ${contrastSrc}`)() as (a: string, b: string) => number
    return ['gallery-brass-dead', 'gallery-line-dead'].map((id) => {
      const el = document.querySelector(`[data-testid="${id}"]`)!
      const s = getComputedStyle(el)
      // the dead face is the raised desk (a translucent wash on paper): composite it over the sheet's own ground
      return { id, opacity: s.opacity, ratio: Math.round(contrast(s.color, s.backgroundColor) * 100) / 100, image: s.backgroundImage }
    })
  }, CONTRAST)
  for (const b of dead) {
    expect(b.opacity, `${b.id} is faded`).toBe('1')
    expect(b.image, `${b.id} still wears the brass face`).toBe('none')
    expect(b.ratio, `${b.id}: its word is ${b.ratio} : 1`).toBeGreaterThanOrEqual(4.5)
  }

  // ONE DEAD LOOK ON EVERY PRIMITIVE (dead.ts; 2026-12-03, the review: a dead act cell, row and tile were still faded to 45 %,
  // their words at 2.1 : 1). A disabled ActCell, Row, Tile and choice row: not faded, and EVERY word on it is the one faint ink at
  // 4.5 : 1 or better on the ground it stands on (a figure that is green or brass alive is faint dead). A dead button has no
  // edge, so it cannot be taken for a live second choice (whose edge is brass).
  const deadAll = await page.evaluate((contrastSrc) => {
    const contrast = new Function(`return ${contrastSrc}`)() as (a: string, b: string) => number
    const ground = (el: Element): string => {
      for (let p: Element | null = el; p; p = p.parentElement) {
        const c = getComputedStyle(p).backgroundColor
        const m = c.match(/[\d.]+/g)!.map(Number)
        if (m.length < 4 || m[3] === 1) return c
      }
      return 'rgb(10, 18, 32)'
    }
    const out: { id: string; opacity: string; inks: string[]; low: string[] }[] = []
    for (const sel of ['[data-testid="gallery-dead-cell"]', '[data-testid="gallery-dead-row"]', '[data-testid="gallery-dead-tile"]', '[data-testid="gallery-choices"] [role="radio"]:disabled']) {
      const el = document.querySelector(sel) as HTMLButtonElement | null
      if (!el) { out.push({ id: sel, opacity: 'missing', inks: [], low: [] }); continue }
      const texts = [el, ...el.querySelectorAll('*')].filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && (c.textContent ?? '').trim().length > 0))
      const inks = new Set<string>()
      const low: string[] = []
      for (const n of texts) {
        const ink = getComputedStyle(n).color
        inks.add(ink)
        const r = contrast(ink, ground(n))
        if (r < 4.5) low.push(`"${(n.textContent ?? '').trim().slice(0, 20)}" ${Math.round(r * 100) / 100}`)
      }
      out.push({ id: `${sel}${el.disabled ? '' : ' (NOT disabled)'}`, opacity: getComputedStyle(el).opacity, inks: [...inks], low })
    }
    const edge = (id: string) => { const s = getComputedStyle(document.querySelector(`[data-testid="${id}"]`)!); return s.borderTopColor }
    return { out, liveEdge: edge('gallery-line'), deadEdge: edge('gallery-line-dead') }
  }, CONTRAST)
  for (const d of deadAll.out) {
    expect(d.opacity, `${d.id} is faded`).toBe('1')
    expect(d.inks, `${d.id}: a dead control wears more than the one dead ink`).toHaveLength(1)
    expect(d.low, `${d.id}: a word under 4.5 : 1`).toEqual([])
  }
  expect(deadAll.liveEdge, 'a live line button has no brass edge').not.toBe('rgba(0, 0, 0, 0)')
  expect(deadAll.deadEdge, 'a dead line button still has an edge: it reads as a live second choice').toBe('rgba(0, 0, 0, 0)')

  // A COUNTED BAR WITH NOTHING FILLED still shows its steps: each empty step has a face of its own on the sunk track
  const steps = await page.locator('[role="meter"][aria-label="segments, none filled"] > span').evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor))
  expect(steps, 'the empty counted bar has no five steps').toHaveLength(5)
  expect(steps.filter((c) => c === 'rgba(0, 0, 0, 0)'), 'an empty step has no face: the bar is one dark slab').toEqual([])
})

test("the port's fold: it opens under what was pressed, and the press stays under the finger", async ({ page, request, baseURL }) => {
  await openGallery(page, request, baseURL)
  // THE LAW (owner): a press never moves what is under the finger. A fold used to scroll itself into view when it opened (measured on
  // HQ at 390x844: Report moved 209 px up the glass). The press is brought to the middle of the glass first, so the fold it opens
  // (40 rem tall) runs off the foot of the glass: the old code scrolled here.
  const press = page.getByTestId('gallery-fold-press')
  await press.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(300)
  const read = () =>
    press.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const scrolls = [...document.querySelectorAll<HTMLElement>('*')].filter((e) => e.scrollTop > 0).map((e) => Math.round(e.scrollTop))
      return { box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(), scrolls: scrolls.join(), expanded: el.getAttribute('aria-expanded') }
    })
  const before = await read()
  expect(before.expanded).toBe('false')
  await press.click()
  const fold = page.getByTestId('gallery-fold')
  await expect(fold).toBeVisible()
  await page.waitForTimeout(400)
  const open = await read()
  expect(open.expanded, 'the control that opened the fold is not lit open').toBe('true')
  expect(open.box, 'opening the fold moved the pressed control').toBe(before.box)
  expect(open.scrolls, 'opening the fold scrolled the page').toBe(before.scrolls)
  const under = await fold.evaluate((el, top) => el.getBoundingClientRect().top >= top, (await press.boundingBox())!.y + (await press.boundingBox())!.height - 1)
  expect(under, 'the fold did not open under the pressed control').toBe(true)
  expect(await fold.evaluate((el) => el.getBoundingClientRect().bottom > window.innerHeight), 'the fold fits the glass: this test proves nothing').toBe(true)
  // pressed again it closes, and the press is still where it was
  await press.click()
  await expect(fold).toHaveCount(0)
  await page.waitForTimeout(300)
  const shut = await read()
  expect(shut.box, 'closing the fold moved the pressed control').toBe(before.box)
  expect(shut.expanded).toBe('false')
})

test("the port's paper: ink on cream with its own gain and loss, the stepper has no slider and its Max goes to the ceiling, the keys move the figure", async ({ page, request, baseURL }) => {
  await openGallery(page, request, baseURL)
  const paper = page.getByTestId('gallery-paper')
  const d = await paper.evaluate((el) => {
    const s = getComputedStyle(el)
    const name = el.querySelector('h2')!
    const pairs = [...el.querySelectorAll('[data-figure-pair]')].map((p) => getComputedStyle(p.lastElementChild!.firstElementChild ?? p.lastElementChild!).color)
    return { ink: s.color, bg: s.backgroundColor, face: getComputedStyle(name).fontFamily, pairs, radius: s.borderRadius, fill: getComputedStyle(el.querySelector('.bv-bar-fill')!).backgroundColor }
  })
  expect(d.bg, 'the paper is not #eddfc0').toBe('rgb(237, 223, 192)')
  expect(d.ink, 'the paper\'s ink is not #2b2015').toBe('rgb(43, 32, 21)')
  expect(d.face, 'the name on the paper does not wear the name face').toMatch(/Iowan|Palatino|Georgia/)
  expect(d.pairs, 'the paper\'s figures: ink, its own gain, ink, its own loss').toEqual(['rgb(43, 32, 21)', 'rgb(28, 106, 63)', 'rgb(43, 32, 21)', 'rgb(163, 39, 28)'])
  expect(d.fill, 'a bar on paper is not plain ink').toBe('rgb(43, 32, 21)')

  // THE STEPPER: − figure +, then its chips (a quarter, a half, Max: owner row 406, Leg 0), and no slider anywhere on the page
  await expect(page.locator('input[type="range"]'), 'a slider is back').toHaveCount(0)
  const stepper = page.getByTestId('gallery-stepper')
  const figure = stepper.getByTestId('stepper-figure')
  await expect(figure).toHaveAttribute('role', 'spinbutton')
  await expect(stepper.locator('[data-stepper-jump]'), 'the chips are not a quarter, a half and the most').toHaveText(['¼', '½', 'Max'])
  await stepper.locator('[data-stepper-jump="half"]').click()
  await expect(stepper, 'Half is not half the cap (60 of 120)').toHaveAttribute('data-value', '60')
  await stepper.locator('[data-stepper-jump="quarter"]').click()
  await expect(stepper, 'Quarter is not a quarter of the cap (30 of 120)').toHaveAttribute('data-value', '30')
  await stepper.locator('[data-stepper-jump="most"]').click()
  await expect(stepper, 'Max did not go to the cap (120 of 180)').toHaveAttribute('data-value', '120')
  await expect(stepper.locator('[data-stepper-jump="most"]'), 'Max is not spent at the ceiling').toBeDisabled()
  await figure.focus()
  await figure.press('ArrowDown')
  await expect(stepper).toHaveAttribute('data-value', '119')
  await figure.press('Home')
  await expect(stepper).toHaveAttribute('data-value', '0')
  await figure.press('End')
  await expect(stepper).toHaveAttribute('data-value', '120')
  await figure.fill('7')
  await figure.press('Enter')
  await expect(stepper).toHaveAttribute('data-value', '7')
  // the line does not re-flow as the figure grows: the squares stand where they stood at 7 and at 120
  const squares = () => stepper.locator('button').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().x) + ',' + Math.round(el.getBoundingClientRect().y)))
  const at7 = await squares()
  await figure.focus()
  await figure.press('End')
  expect(await squares(), 'the stepper\'s presses moved as the figure grew').toEqual(at7)
})

test("the port's pictures: every scene has a name, keeps its shape, carries no text of its own, and its plates stand inside it", async ({ page, request, baseURL }) => {
  await openGallery(page, request, baseURL)
  const d = await page.evaluate(() => {
    // a picture the glass does not show (the wide quay on a phone) has no box to measure
    const scenes = [...document.querySelectorAll('[data-scene], [data-paper-chart]')].filter((el) => el.getClientRects().length > 0).map((el) => {
      const svg = el.querySelector('svg')!
      const r = el.getBoundingClientRect()
      const vb = svg.viewBox.baseVal
      return { kind: el.getAttribute('data-scene') ?? 'chart', name: svg.getAttribute('aria-label') ?? '', role: svg.getAttribute('role'), text: svg.querySelectorAll('text').length, shape: Math.abs(r.width / r.height - vb.width / vb.height) < 0.02, wider: r.right > document.documentElement.clientWidth + 1, paths: svg.querySelectorAll('path, rect, circle').length }
    })
    const quay = document.querySelector('[data-testid="gallery-quay"]')!
    const q = quay.getBoundingClientRect()
    const plates = [...quay.querySelectorAll('[data-plate]')].map((p) => { const r = p.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom, inside: r.left >= q.left - 1 && r.right <= q.right + 1 && r.top >= q.top - 1 && r.bottom <= q.bottom + 1, h: r.height, w: r.width, font: Math.min(...[...p.querySelectorAll('span')].map((s) => parseFloat(getComputedStyle(s).fontSize))) } })
    const overlaps: string[] = []
    for (let i = 0; i < plates.length; i++) for (let j = i + 1; j < plates.length; j++) { const a = plates[i], b = plates[j]; if (a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5) overlaps.push(`${i}/${j}`) }
    const skies = [...document.querySelectorAll('[data-testid="gallery-quay-hours"] [data-scene]')].map((el) => el.getAttribute('data-sky'))
    const coast = document.querySelector('[data-testid="gallery-small-chart"] [data-paper-coast] path')?.getAttribute('d')?.length ?? 0
    const course = !!document.querySelector('[data-testid="gallery-small-chart"] [data-paper-course="plan"]')
    const marks = [...document.querySelectorAll('[data-ship-mark][role="img"], [data-compass-rose][role="img"]')].filter((el) => !el.getAttribute('aria-label')).length
    return { scenes, plates, overlaps, skies, coast, course, marks }
  })
  expect(d.scenes.length, 'the gallery shows too few pictures').toBeGreaterThanOrEqual(30)
  for (const s of d.scenes) {
    expect(s.role, `a ${s.kind} picture is not role="img"`).toBe('img')
    expect(s.name.length, `a ${s.kind} picture has no accessible name`).toBeGreaterThan(3)
    expect(s.text, `"${s.name}" carries SVG text (a label on a picture is a Plate, in HTML)`).toBe(0)
    expect(s.shape, `"${s.name}" does not keep its shape`).toBe(true)
    expect(s.wider, `"${s.name}" runs off the glass`).toBe(false)
    expect(s.paths, `"${s.name}" drew nothing`).toBeGreaterThan(5)
  }
  expect(d.plates.length, 'the quay shows five doors and three berths, each with its plate').toBe(8)
  for (const p of d.plates) {
    expect(p.inside, 'a plate stands outside its picture').toBe(true)
    expect(Math.min(p.w, p.h), 'a pressable plate on the quay is under 44 px').toBeGreaterThanOrEqual(TOUCH_FLOOR)
    expect(p.font, 'a plate\'s words are under 13 px').toBeGreaterThanOrEqual(13)
  }
  expect(d.overlaps, 'two plates on the quay overlap').toEqual([])
  expect(d.skies, 'the four hours draw four skies').toEqual(['dawn', 'day', 'dusk', 'night'])
  // the small chart draws the game's REAL coast (thousands of points), and the course on it
  await expect.poll(async () => page.evaluate(() => document.querySelector('[data-testid="gallery-small-chart"] [data-paper-coast] path')?.getAttribute('d')?.length ?? 0), { timeout: 30_000, message: 'the small paper chart never drew the real coast' }).toBeGreaterThan(5000)
  expect(d.course, 'the small paper chart drew no course').toBe(true)
  expect(d.marks, 'a ship mark or rose says it is a picture and has no name').toBe(0)
})
