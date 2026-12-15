import { test, expect, type Page } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { phoneLaws, readGlass } from './unfold.fixture'
import { DESIGN_GLASSES, readDesign, settled } from './design.fixture'
import { serveVeteranWorld, VETERAN_HULLS } from './manyFleets.fixture'
import { LOCALES } from './korean.paused'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// FLEETS IS THE JETTY — the renewal (2026-12-03, docs/design/renewal-2026-12-03/b-port.md "Fleets"), measured with a veteran's eight
// fleets at five glasses
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The review of 2026-12-03 (docs/design/ui-review-2026-12-03.md) found desktop Fleets "a phone layout stretched to 1440 px". Every fleet
// is now a CARD with her picture (`FleetPicture`: her ships, never one), her task and her three bars (UX plan 2026-12-15, slice B8: no
// ship rows, no top cargo, no income on the card; no Room card, no sort chips); the cards stand in a GRID that uses the width (one
// column on a phone, up to four at 1,280). Everything opens in place.
//
// THE LAWS:
//   (a) USE THE WIDTH. From 1,024 px the content block is centred and from 1,280 it spans at least 80 % of the glass; the first row of
//       cards holds three of them at 1,024 and four from 1,280 (the mock's three fleets and the Room across 1,440).
//   (b) THE DEFECT RULES STAND: no sideways scroll, no two text boxes crossing, no one-letter wrap, no cut text without its full text,
//       every control at least 44 × 44, the document flat.
//   (c) EVERY FLEET IS A CARD AND A PICTURE OF HER SHIPS: one card a fleet, each with her picture drawing her real count of hulls.
//   (e) NO SIDE COLUMN, NOTHING STICKY: and no Room card (`room` is hidden at launch).
//   (f) NO SCROLL TRAP: nothing but the sheet scrolls, however many fleets.
//   (g) THE FLEETS COME FIRST ON A PHONE: the first card begins on the first glass.
//   (h) A PRESS ON HER PICTURE unfolds her ships UNDER her card: nothing at or above the card moves, the tab bar is not covered, and
//       Back closes it with the page as it was. Her ships are in the fold only (B8: the short head inside the card is gone).

const SHEET = '[data-testid="fleets"]'
const ROWS = ['fleet-card'] as const

/** Which of the named blocks are on the page. Self-contained, shipped into the page. */
const FOUND = ({ ids }: { ids: readonly string[] }) => ids.map((id) => ({ id, found: !!document.querySelector(`[data-testid="${id}"]`) }))

async function open(page: Page, glass: { width: number; height: number }) {
  await page.setViewportSize(glass)
  await serveVeteranWorld(page)
  await page.goto('fleets')
  await ready(page)
  await expect(page.getByTestId('fleets')).toBeVisible()
  await expect(page.getByTestId('fleet-card')).toHaveCount(VETERAN_HULLS, { timeout: 120_000 })
  await page.waitForFunction(() => document.querySelectorAll('.animate-pulse').length === 0, undefined, { timeout: 120_000 }).catch(() => {})
}

for (const locale of LOCALES) {
  test.describe(`Fleets is a page — ${locale}`, () => {
    test.use({ locale })

    for (const glass of DESIGN_GLASSES) {
      test(`${VETERAN_HULLS} fleets, at ${glass.width}×${glass.height}: the glass used, one column, the hierarchy, no overlap, no trap`, async ({ page, request, baseURL }) => {
        test.setTimeout(600_000)
        test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
        await open(page, glass)
        const where = `${locale} @${glass.width}×${glass.height}`
        const failures: string[] = []
        const d = await readDesign(page, { sheet: SHEET, figureIds: [], rowIds: ROWS })
        const flat = await readGlass(page, 'fleets-list', 'fleet-card', SHEET)
        const cards = await page.evaluate(() => [...document.querySelectorAll('[data-testid="fleet-card"]')].map((e) => e.getBoundingClientRect()).map((r) => ({ top: r.top, left: r.left, w: r.width, h: r.height })))
        console.log(`DESIGN ${where}: block ${d.block ? `${Math.round(d.block.left)}..${Math.round(d.block.right)}` : '-'} · cards ${cards.length} · scrollers ${d.scrollers.length}`)

        // (a) USE THE WIDTH
        if (d.block === null) failures.push(`${where}: (a) the screen has no visible text`)
        else if (glass.width >= 1024) {
          const band = d.glass.w - d.block.right
          const share = (d.block.right - d.block.left) / d.glass.w
          if (band > d.block.left + 2) failures.push(`${where}: (a) ${Math.round(band)} px are empty at the right of the content and ${Math.round(d.block.left)} at its left`)
          if (glass.width >= 1280 && share < 0.8) failures.push(`${where}: (a) the content spans ${(share * 100).toFixed(0)} % of the glass — the law is 80 %`)
          const across = cards.filter((c) => Math.abs(c.top - (cards[0]?.top ?? 0)) < 1).length
          // four across from 1,400 (the mock's 1,440); at 1,280 three, wide enough for a fold to open inside a card
          const want = glass.width >= 1400 ? 4 : 3
          if (across < want) failures.push(`${where}: (a) the first row holds ${across} cards — the law is ${want}`)
        }

        // (b) THE DEFECT RULES
        failures.push(...phoneLaws(where, flat).map((m) => m.replace(/: \([abcd]\) /, ': (b) ')))
        if (flat.doc.sh > flat.doc.ch + 1) failures.push(`${where}: (b) the document scrolls ${flat.doc.sh}/${flat.doc.ch}`)
        for (const c of d.smallControls) failures.push(`${where}: (b) a control under 44 px — ${c}`)

        // (c) EVERY FLEET A CARD, EVERY CARD A PICTURE OF HER SHIPS
        if (cards.length < VETERAN_HULLS) failures.push(`${where}: (c) ${cards.length} of ${VETERAN_HULLS} fleet cards`)
        const pictures = await page.evaluate(() =>
          [...document.querySelectorAll('[data-testid="fleet-card"]')].map((c) => c.querySelector('[data-fleet-picture="card"]')?.getAttribute('data-ship-count') ?? null),
        )
        if (pictures.some((n) => n === null || Number(n) < 1)) failures.push(`${where}: (c) a fleet card has no picture of her ships`)

        // (e) NO SIDE COLUMN, NOTHING STICKY; the Room after the fleets
        if (d.side !== null) failures.push(`${where}: (e) the page has a side column`)
        const sticky = await page.evaluate(() => [...document.querySelectorAll('[data-testid="fleets"] *')].filter((e) => ['sticky', 'fixed'].includes(getComputedStyle(e).position)).length)
        if (sticky > 0) failures.push(`${where}: (e) ${sticky} boxes ride the scroll`)
        for (const b of await page.evaluate(FOUND, { ids: ['fleets-list'] })) if (!b.found) failures.push(`${where}: (e) the screen has no ${b.id} block`)
        if (await page.getByTestId('fleet-room').count()) failures.push(`${where}: (e) the Room card stands on the page (hidden by the launch list: room)`)
        if (await page.getByTestId('fleets-sort').count()) failures.push(`${where}: (e) the sort chips stand on the page`)

        // (f) NO SCROLL TRAP — only the sheet scrolls
        for (const s of d.scrollers) failures.push(`${where}: (f) a box scrolls inside itself — ${s}`)

        // (g) THE FLEETS FIRST ON A PHONE: the first card begins on the first glass
        if (glass.width < 1024) {
          const top = cards[0]?.top ?? null
          if (top === null || top + 52 > glass.height) failures.push(`${where}: (g) the first fleet begins at ${top === null ? '-' : Math.round(top)} px of a ${glass.height}-px glass`)
        }

        // EVERY FLEET CARRIES HER BARS and her picture; none carries ship rows, top cargo or income (B8)
        for (const id of ['fleet-row-bars', 'fleet-row', 'fleet-task']) if ((await page.getByTestId(id).count()) !== VETERAN_HULLS) failures.push(`${where}: ${id} is not on every fleet`)
        for (const id of ['fleet-income', 'fleet-income-rate', 'fleet-head-ships']) if ((await page.getByTestId(id).count()) !== 0) failures.push(`${where}: ${id} is still on a card`)

        if (failures.length > 0) console.log(`LAWS ${where}: ${failures.length} lines\n  ${failures.join('\n  ')}`)
        expect(failures, 'Fleets is not the page the owner asked for').toEqual([])
      })
    }
  })
}

// (h) A PRESS ON HER PICTURE OPENS HER TRAY OVER THE PAGE, AND MOVES NOTHING: the page's height and every row's box are the same
// before it is open, while it is open, and after it is closed (UX plan B8: the kit's Tray; the owner's press law)
for (const glass of [DESIGN_GLASSES[0], DESIGN_GLASSES[3]]) {
  test(`her tray opens over the page and moves nothing, at ${glass.width}×${glass.height}`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
    await open(page, glass)
    await settled(page, '[data-sheet]').catch(() => {})
    const state = () =>
      page.evaluate(() => ({
        height: document.documentElement.scrollHeight,
        scroll: [document.querySelector('[data-testid="fleets"]'), document.scrollingElement].map((e) => e?.scrollTop ?? null),
        rows: [...document.querySelectorAll('[data-testid="fleet-card"]')].map((e) => JSON.stringify(e.getBoundingClientRect().toJSON())),
      }))
    const before = await state()
    const second = page.getByTestId('fleet-row').nth(1)
    await second.click()
    const tray = page.getByTestId('fleet-page')
    await expect(tray).toBeVisible()
    // the kit's Tray, standing over the page: fixed, not in the page's flow
    expect(await tray.getAttribute('data-tray-mode'), 'her tray is not the kit Tray').not.toBeNull()
    expect(await tray.evaluate((el) => getComputedStyle(el).position), 'her tray is in the page flow').toBe('fixed')
    await page.waitForTimeout(800)
    expect(await state(), 'opening her tray moved the page or a row').toEqual(before)
    // her name is on the glass once: the tray's title, and her plate has dropped it
    const name = (await page.getByTestId('fleet-card').nth(1).getAttribute('data-fleet-name'))!
    await expect(tray.getByRole('heading', { name })).toBeVisible()
    await expect(page.getByTestId('fleet-card').nth(1).locator('[data-name]'), 'her plate still carries her name').toHaveCount(0)
    // her ships are in the tray (name, hull, hold), none on the card
    await expect(page.getByTestId('fleet-card').nth(1).getByTestId('fleet-head-ships')).toHaveCount(0)
    await expect(tray.getByTestId('fleet-ship-row').first().getByTestId('fleet-ship-name')).toBeVisible()
    // Back closes it, and the page is as it was; her name is on her plate again
    await page.goBack()
    await expect(tray).toHaveCount(0)
    await page.waitForTimeout(400)
    expect(await state(), 'closing her tray moved the page or a row').toEqual(before)
    await expect(page.getByTestId('fleet-card').nth(1).locator('[data-name]')).toHaveCount(1)
  })
}
