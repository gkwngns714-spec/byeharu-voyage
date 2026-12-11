import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { openMoves } from './hqMoves.fixture'
import { corpWorld } from './corpWorld.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE PHONE REVIEW'S LINES (2026-11-30, owner row 391: "review the whole game ... and fix any issues that comes up"), at 320 and 390 px
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//   (1) LAND'S FACES STAND ON THE GLASS: with Mining, Smithing and Woodcutting open, no face stands past the glass's edge (the strip of
//       four stood 40 px past a 320-px glass, "Woodcutting" cut to "Woo", and pressing it scrolled the whole page sideways).
//   (2) AN EXPEDITION'S SEAS KEEP THEIR NAMES: no sea's name is turned inside a word ("Aegean" stood as "Aegea / n" at 320 px).
//   (3) HQ'S FIGURES: the rate per hour is one line (at 320 px "+125,000 / hour" stood as "+125,000 /" over "hour", out of its 44-px
//       button), and no best move's title runs under its figure (at 320 px "Quicksilver" stood under "+27,583 / hour").
// Nothing here asserts a price, a count or a level: only boxes and lines.

const landLit = () =>
  patchedWorldImage('land-skills-lit', async (pg) => {
    await pg.exec(`update public.world_config set value = 'true'::jsonb where key in ('land_enabled', 'land_smith_enabled', 'land_wood_enabled')`)
  })

/** The words under `scope` that stand on two lines. Self-contained: Playwright ships it into the page. */
const BROKEN_WORDS = (scope: string) => {
  const out: string[] = []
  for (const root of document.querySelectorAll(scope)) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const node = n as Text
      for (const m of node.data.matchAll(/[^\s-]+-?/g)) {
        const r = document.createRange()
        r.setStart(node, m.index)
        r.setEnd(node, m.index + m[0].length)
        const tops: number[] = []
        for (const b of r.getClientRects()) if (b.width > 0.5 && !tops.some((t) => Math.abs(t - b.top) < 4)) tops.push(b.top)
        if (tops.length > 1) out.push(`"${node.data.trim()}": "${m[0]}"`)
      }
    }
  }
  return out
}

async function open(page: Page, route: string) {
  await page.goto(route)
  await ready(page)
  await page.evaluate(() => document.fonts.ready)
}

for (const glass of [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
] as const) {
  test.describe(`phone review at ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass })

    test("(1) Land's four faces stand on the glass", async ({ page, request, baseURL }) => {
      hiddenAtLaunch('land')
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await landLit())
      await open(page, 'land')
      const faces = page.getByRole('tablist').first().getByRole('tab')
      await expect(faces, 'Land has not four faces').toHaveCount(4, { timeout: 120_000 })
      for (const face of await faces.all()) {
        const b = (await face.boundingBox())!
        expect(b.x + b.width, `"${await face.innerText()}" stands past the glass`).toBeLessThanOrEqual(glass.width + 0.5)
        expect(await face.evaluate((e) => e.scrollWidth <= e.clientWidth + 1), `"${await face.innerText()}" is cut inside its face`).toBe(true)
      }
      await faces.last().click()
      expect(await page.evaluate(() => [...document.querySelectorAll('*')].every((e) => e.scrollLeft === 0)), 'a press on a face scrolled sideways').toBe(true)
    })

    test("(2) an expedition's seas keep their names whole", async ({ page, request, baseURL }) => {
      hiddenAtLaunch('expeditions')
      test.setTimeout(900_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await corpWorld({ courses: true, rounds: true }))
      await open(page, 'city')
      const hers = page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()
      await expect(hers).toBeVisible({ timeout: 300_000 })
      await hers.getByTestId('corp-worker-assign').click()
      const sheet = page.getByTestId('hq-sheet-assign')
      await expect(sheet).toBeVisible({ timeout: 60_000 })
      await sheet.getByText('Expedition', { exact: true }).first().click()
      await expect(sheet.getByTestId('round-sea').first()).toBeVisible({ timeout: 120_000 })
      expect(await sheet.getByTestId('round-sea').count(), 'too few seas to read').toBeGreaterThan(3)
      expect(await page.evaluate(BROKEN_WORDS, '[data-testid="round-sea"] > span:first-child'), 'a sea name is turned inside a word').toEqual([])
    })

    test("(3) HQ's rate is one line and no move's title runs under its figure", async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await corpWorld())
      await open(page, 'city')
      const figure = page.getByTestId('hq-rate-figure')
      await expect(figure).toBeVisible({ timeout: 120_000 })
      expect(await figure.evaluate((e) => getComputedStyle(e).whiteSpace), 'the rate may turn inside itself').toBe('nowrap')
      const button = (await page.getByTestId('hq-bridge-rate').boundingBox())!
      const fig = (await figure.boundingBox())!
      expect(fig.y + fig.height, 'the rate stands out of its button').toBeLessThanOrEqual(button.y + button.height + 0.5)
      await openMoves(page)
      const moves = page.getByTestId('hq-move')
      await expect(moves.first()).toBeVisible({ timeout: 180_000 })
      for (const m of await moves.all()) {
        // one reading of both (2026-12-07): a fold opened below the glass now glides onto it, so two reads were two scroll places
        const { title, right } = await m.evaluate((el) => {
          const box = (id: string) => {
            const r = el.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect()
            return { x: r.x, y: r.y, width: r.width, height: r.height }
          }
          return { title: box('hq-move-title'), right: box('hq-move-figure') }
        })
        // beside it on one line, the title ends before its figure; under 360 px the figure has its own line under the title
        if (right.y < title.y + title.height) expect(title.x + title.width, `"${await m.getByTestId('hq-move-title').innerText()}" runs under its figure`).toBeLessThanOrEqual(right.x + 0.5)
      }
    })
  })
}
