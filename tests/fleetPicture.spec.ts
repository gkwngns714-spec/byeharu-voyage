import { test, expect } from '@playwright/test'
import { reachable } from './appReady.fixture'

// A FLEET IS NEVER ONE SHIP (owner 2026-12-03: "the picture portraits as ships, but it is fleet - multiple ships").
// Read off the /ui gallery (src/features/gallery/PortGallery.tsx), which draws fleets of 1, 2, 4 and 9 ships of mixed hulls in every
// place FleetPicture has (src/components/ui/art/FleetPicture.tsx): for each picture, the count mark on her plate says her ship count,
// a picture that draws her draws one hull per ship (the chart's mark: her flagship and up to two astern), the flagship is drawn once,
// and every picture and plate stands inside its box with nothing running sideways, at a phone's and the owner's desktop width.

const SIZES = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 731 },
] as const

for (const size of SIZES) {
  test(`fleet pictures at ${size.width}px: the count mark is her ship count, one hull per ship, all inside its box`, async ({ page, request, baseURL }) => {
    test.setTimeout(120_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}: run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL)`)
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.goto('ui')
    await page.waitForSelector('[data-fleet-picture]', { timeout: 30_000 })

    const d = await page.evaluate(() => {
      const inside = (a: DOMRect, b: DOMRect) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1
      return {
        sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        fleets: [...document.querySelectorAll<HTMLElement>('[data-fleet-picture]')]
          .filter((el) => el.getClientRects().length > 0)
          .map((el) => {
            const box = el.getBoundingClientRect()
            // the box a picture must stay inside: the scene it is laid over (quay), else its own
            const frame = (el.closest('[data-scene="quay"], [data-scene="market"]') as HTMLElement | null)?.getBoundingClientRect() ?? box
            // a picture whose caption stands elsewhere (the market's berth: Trade's fleet chip names her) draws no plate
            const plate = el.querySelector('[data-fleet-count]')?.closest('[data-plate]')?.getBoundingClientRect() ?? null
            return {
              place: el.dataset.fleetPicture!,
              ships: Number(el.dataset.shipCount),
              drawnSaid: Number(el.dataset.hullsDrawn),
              count: el.querySelector('[data-fleet-count]')?.textContent ?? '',
              countOf: Number(el.querySelector('[data-fleet-count]')?.getAttribute('data-fleet-count')),
              hulls: el.querySelectorAll('[data-fleet-hull]').length,
              flagships: el.querySelectorAll('[data-fleet-hull][data-flagship]').length,
              word: el.querySelector('[data-state-glyph]')?.textContent?.trim() ?? '',
              boxInFrame: inside(box, frame),
              plated: plate !== null,
              plateInFrame: plate === null ? true : inside(plate, frame),
              wider: box.right > document.documentElement.clientWidth + 1,
            }
          }),
      }
    })

    expect(d.sideways, 'the gallery scrolls sideways').toBe(false)
    const counts = new Set(d.fleets.map((f) => f.ships))
    for (const n of [1, 2, 4, 9]) expect(counts.has(n), `the gallery draws no fleet of ${n}`).toBe(true)
    expect(new Set(d.fleets.map((f) => f.place)), 'a place of FleetPicture is missing from the gallery').toEqual(new Set(['card', 'quay', 'map']))
    for (const f of d.fleets) {
      const who = `a ${f.place} picture of ${f.ships} ships`
      if (f.plated) {
        expect(f.count, `${who}: the count mark`).toBe(`×${f.ships}`)
        expect(f.countOf, `${who}: the count mark's number`).toBe(f.ships)
        expect(f.word.length, `${who}: her state has no word`).toBeGreaterThan(1)
      }
      // one hull per ship wherever she is drawn; the chart's mark draws her flagship and up to two astern; a quay berth whose fleet
      // is at sea is empty water
      expect(f.hulls, `${who}: hull drawings`).toBe(f.drawnSaid)
      if (f.place === 'card') expect(f.hulls, `${who}: a card does not draw every ship`).toBe(f.ships)
      if (f.place === 'map') expect(f.hulls, `${who}: the chart's mark`).toBe(Math.min(3, f.ships))
      if (f.place === 'quay' && f.drawnSaid > 0) expect(f.hulls, `${who}: a berth does not draw every ship`).toBe(f.ships)
      if (f.hulls > 0) {
        expect(f.flagships, `${who}: her flagship is not drawn exactly once`).toBe(1)
        if (f.ships > 1) expect(f.hulls, `${who}: a fleet drawn as one ship`).toBeGreaterThan(1)
      }
      expect(f.boxInFrame, `${who}: the picture stands outside its box`).toBe(true)
      expect(f.plateInFrame, `${who}: her plate stands outside its picture`).toBe(true)
      expect(f.wider, `${who}: runs off the glass`).toBe(false)
    }
  })
}
