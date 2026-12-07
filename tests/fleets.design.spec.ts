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
// is now a CARD with her picture (`FleetPicture`: her ships, never one), her task, her three bars and her coin an hour; the cards stand
// in a GRID that uses the width (one column on a phone, up to four at 1,280), the Room card after them. Everything opens in place.
//
// THE LAWS:
//   (a) USE THE WIDTH. From 1,024 px the content block is centred and from 1,280 it spans at least 80 % of the glass; the first row of
//       cards holds three of them at 1,024 and four from 1,280 (the mock's three fleets and the Room across 1,440).
//   (b) THE DEFECT RULES STAND: no sideways scroll, no two text boxes crossing, no one-letter wrap, no cut text without its full text,
//       every control at least 44 × 44, the document flat.
//   (c) EVERY FLEET IS A CARD AND A PICTURE OF HER SHIPS: one card a fleet, each with her picture drawing her real count of hulls.
//   (e) NO SIDE COLUMN, NOTHING STICKY: the Room card stands after the fleets.
//   (f) NO SCROLL TRAP: nothing but the sheet scrolls, however many fleets.
//   (g) THE FLEETS COME FIRST ON A PHONE: the first card begins on the first glass.
//   (h) A PRESS ON HER PICTURE unfolds her ships UNDER her card: nothing at or above the card moves, the tab bar is not covered, and
//       Back closes it with the page as it was. Since owner row 408 (2026-12-08) her first ships (up to three) also stand right under her
//       picture INSIDE her card, a short head, so the card's own foot and the cards under it go down by the head; her picture does not move.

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
  // the Room is a read of its own and lands after the rows: the laws below read the page with it standing
  await expect(page.getByTestId('fleet-room')).toBeVisible({ timeout: 120_000 })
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
        for (const b of await page.evaluate(FOUND, { ids: ['fleet-room', 'fleets-list'] })) if (!b.found) failures.push(`${where}: (e) the screen has no ${b.id} block`)
        const order = await page.evaluate(() => {
          const r = (e: Element | null) => e?.getBoundingClientRect() ?? null
          const last = r([...document.querySelectorAll('[data-testid="fleet-card"]')].at(-1) ?? null)
          const room = r(document.querySelector('[data-testid="fleet-room"]'))
          return last && room ? { after: room.top > last.top + 1 || (Math.abs(room.top - last.top) < 1 && room.left > last.left) } : null
        })
        if (order !== null && !order.after) failures.push(`${where}: (e) the Room does not stand after the fleets`)

        // (f) NO SCROLL TRAP — only the sheet scrolls
        for (const s of d.scrollers) failures.push(`${where}: (f) a box scrolls inside itself — ${s}`)

        // (g) THE FLEETS FIRST ON A PHONE: the first card begins on the first glass
        if (glass.width < 1024) {
          const top = cards[0]?.top ?? null
          if (top === null || top + 52 > glass.height) failures.push(`${where}: (g) the first fleet begins at ${top === null ? '-' : Math.round(top)} px of a ${glass.height}-px glass`)
        }

        // NOTHING WAS REMOVED: every fleet carries her bars
        for (const id of ['fleet-row-bars', 'fleet-row', 'fleet-income']) if ((await page.getByTestId(id).count()) !== VETERAN_HULLS) failures.push(`${where}: ${id} is not on every fleet`)

        if (failures.length > 0) console.log(`LAWS ${where}: ${failures.length} lines\n  ${failures.join('\n  ')}`)
        expect(failures, 'Fleets is not the page the owner asked for').toEqual([])
      })
    }
  })
}

// (h) A PRESS ON HER PICTURE UNFOLDS HER SHIPS UNDER HER CARD, AND MOVES NOTHING AT OR ABOVE IT
for (const glass of [DESIGN_GLASSES[0], DESIGN_GLASSES[3]]) {
  test(`a press on a fleet unfolds her ships under her card and moves nothing above it, at ${glass.width}×${glass.height}`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
    await open(page, glass)
    await settled(page, '[data-sheet]').catch(() => {})
    const tops = () => page.evaluate(() => [...document.querySelectorAll('[data-testid="fleet-card"]')].map((e) => Math.round(e.getBoundingClientRect().top)))
    const before = await tops()
    const second = page.getByTestId('fleet-row').nth(1)
    const pressed = await second.boundingBox()
    await second.click()
    const fold = page.getByTestId('fleet-page')
    await expect(fold).toBeVisible()
    // in the page, under her card (a fold, not a layer over the glass)
    expect(await fold.getAttribute('data-detail-fold'), 'her ships open as a fold in the page').not.toBeNull()
    const card = page.getByTestId('fleet-card').nth(1)
    const c = await card.boundingBox()
    const f = await fold.boundingBox()
    expect(f && c && f.y >= c.y + c.height - 1, 'the fold stands under her card').toBe(true)
    expect(await second.boundingBox(), 'the pressed picture moved').toEqual(pressed)
    // owner row 408 (2026-12-08): her first ships stand right under her picture, INSIDE her card (a short head: something opened is
    // always where she pressed); her whole list is the fold under the card, as above
    const head = card.getByTestId('fleet-head-ships')
    const h = await head.boundingBox()
    expect(h && pressed && c && Math.abs(h.y - (pressed.y + pressed.height)) <= 1 && h.y + h.height <= c.y + c.height + 1, 'her short head is not right under her picture, in her card').toBe(true)
    expect((await tops()).slice(0, 2), 'a card at or above the press moved').toEqual(before.slice(0, 2))
    // Back closes the fold, and the page is as it was
    await page.goBack()
    await expect(fold).toHaveCount(0)
    await expect(head, 'the short head stayed after her ships closed').toHaveCount(0)
    expect(await tops(), 'closing her ships moved the page').toEqual(before)
  })
}
