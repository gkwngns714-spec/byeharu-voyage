import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// THE CHART SHOWS HER HQ (0540, owner 2026-12-01: "i want the map to be visible around the HQ city - for me it is lisbon"). The fog is
// lit and NO chart is seeded: a new company has charted nothing, so whatever is uncovered round her HQ city is the server's own
// (world.chart() serves her chart with a circle of `chart_hq_nm` round each HQ city). The HQ city is drawn (not hidden by the fog), the
// fog over it is not black, and the page stands still, at 320, 390 and 1280.

const lit = () => patchedWorldImage('chart-fog-hq', async (pg) => {
  await pg.exec(`update public.world_config set value = 'true'::jsonb where key = 'chart_fog_enabled';`)
})

async function hqOnTheGlass(page: Page) {
  return page.evaluate(() => {
    const svg = document.querySelector('[data-testid="map-view"]') as SVGSVGElement | null
    const fog = document.querySelector('[data-testid="map-fog"]') as HTMLCanvasElement | null
    if (!svg || !fog) return null
    const box = svg.getBoundingClientRect()
    const fb = fog.getBoundingClientRect()
    const [vx, vy, vw, vh] = svg.getAttribute('viewBox')!.split(/\s+/).map(Number)
    const hq = svg.querySelector('[data-port-code][data-port-hq]') as SVGGElement | null
    const sx = fog.width / fb.width
    const sy = fog.height / fb.height
    const alphaOf = (g: Element) => {
      const px = box.left + ((Number(g.getAttribute('data-port-x')) - vx) / vw) * box.width
      const py = box.top + ((Number(g.getAttribute('data-port-y')) - vy) / vh) * box.height
      return fog.getContext('2d')!.getImageData(Math.round((px - fb.left) * sx), Math.round((py - fb.top) * sy), 1, 1).data[3]
    }
    const all = [...svg.querySelectorAll('[data-port-code][data-port-x]')]
    const drawn = all.map((g) => g.getAttribute('data-port-code')!)
    // a city under the grey: charted, not in sight of her fleet (the circle round the HQ is what charts it)
    const grey = all.filter((g) => { const a = alphaOf(g); return a > 0 && a < 250 }).length
    if (!hq) return { hq: null, drawn: drawn.length, alpha: -1, grey }
    const alpha = alphaOf(hq)
    return { hq: hq.getAttribute('data-port-code'), drawn: drawn.length, alpha, grey }
  })
}

for (const width of [320, 390, 1280]) {
  test(`her HQ city is uncovered under the fog, uncharted otherwise @${width}`, async ({ page, request, baseURL }) => {
    hiddenAtLaunch('fog')  // the fog of unseen water is hidden at launch (UX plan s.7: fog)
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), 'no served build')
    await page.setViewportSize({ width, height: width < 600 ? 700 : 800 })
    await serveWorldImage(page, await lit())
    await page.goto('map')
    await ready(page)
    await expect(page.getByTestId('map-fog')).toBeVisible({ timeout: 60_000 })
    await page.waitForTimeout(1500)
    const at = await hqOnTheGlass(page)
    console.log(`HQ UNDER FOG @${width}: ${JSON.stringify(at)}`)
    expect(at, 'the map carries the fog').not.toBeNull()
    expect(at!.hq, 'her HQ city is drawn on the fogged map').not.toBeNull()
    expect(at!.alpha, 'the fog over her HQ city is not black').toBeLessThan(250)
    expect(at!.grey, 'cities round her HQ are charted grey beyond the fleet sight').toBeGreaterThan(0)
    expect(at!.drawn, 'the circle holds her neighbours too, and not the world').toBeGreaterThan(1)
    expect(at!.drawn).toBeLessThan(60)
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(wide).toBeLessThanOrEqual(0)
  })
}
