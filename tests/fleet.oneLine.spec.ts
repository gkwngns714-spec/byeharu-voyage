import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { SECOND_FLEET_SQL } from './twoFleets.fixture'
import { sail } from './sendTray.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// ONE FLEET LINE (UX plan 2026-12-15, item A2: docs/design/ux-review-2026-12-15/PLAN.md section 8, STRUCTURE.md 3.3)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A fleet in one state reads the same words wherever she is shown. The words are domain/fleet `fleetLine`; every screen draws them
// with components/fleet (`FleetRow`, `FleetLineText`), and each drawn line is `data-testid="fleet-line"` with her id on it.
//
// A company of two fleets at Lisbon (tests/twoFleets.fixture.ts), at 390 x 844 and 1440 x 900:
//   L1  IN PORT: HQ, Fleets, Cargo, the Map's corner and her Map tray print one line for each fleet, and it is the same line.
//   L2  AT SEA: one fleet is sent from the Map. The same five places (and Trade's line, when she is the fleet in hand) print the same
//       place ("to <city>") and a countdown in the one time-to-arrive text. The other fleet still reads her city everywhere.
//   L3  The city she left stands beside the line, never in it: Fleets and Cargo name the same one.
//   L4  Nothing scrolls sideways on any of the screens read.
// Before this slice the same fleet at sea read "to Cadiz · 3m" on HQ and the Map, "Lisbon [bar] Cadiz 3m" on Fleets and
// "At sea · Lisbon → Cadiz · 3m" on Cargo (seen red on that code: docs/dev-log/2026-12-24-a2-one-fleet-line.md).

test.use({ locale: 'en-US' })

const SHOTS = process.env.SHOT_DIR ?? 'test-results/fleet-oneLine'
/** The one time-to-arrive text (src/lib/format/time.ts `formatArrival`). */
const CLOCK = /^(\d+s|\d+m|\d+h( \d+m)?|\d+d( \d+h)?|due|soon)$/
const SCREENS = ['/city', '/fleets', '/cargo', '/map'] as const

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim()

/** Every line drawn for this fleet on the glass now. */
async function linesOf(page: Page, fleet: string): Promise<string[]> {
  const all = page.locator(`[data-testid="fleet-line"][data-fleet-id="${fleet}"]`)
  const out: string[] = []
  for (const el of await all.all()) if (await el.isVisible()) out.push(oneLine(await el.innerText()))
  return out
}

async function noSideways(page: Page, where: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${where}: the page scrolls sideways`).toBe(true)
}

/** The app's own navigation (a tab press), then the fleet's line on that screen. On the Map: the corner's list, then her tray. */
async function read(page: Page, to: (typeof SCREENS)[number], fleet: string, shot: string): Promise<Record<string, string[]>> {
  await page.getByTestId(`nav-cell-${to}`).first().click()
  const said: Record<string, string[]> = {}
  if (to !== '/map') {
    // the read that draws her block may still be on its way: the first line that stands is the screen's
    let lines: string[] = []
    await expect.poll(async () => (lines = await linesOf(page, fleet)).length, { message: `${to} prints no line for the fleet`, timeout: 60_000 }).toBeGreaterThan(0)
    said[to] = lines
  } else {
    await page.waitForSelector('[data-testid="map-chart"]', { timeout: 60_000 })
    const corner = page.getByTestId('map-fleets-corner')
    const row = corner.locator(`[data-testid="map-fleet-row"][data-fleet-id="${fleet}"]`)
    if (!(await row.isVisible())) await corner.locator('button[aria-expanded]').first().click()
    await expect(row).toBeVisible({ timeout: 30_000 })
    said['/map corner'] = [oneLine(await row.getByTestId('fleet-line').innerText())]
    if ((await row.getAttribute('data-selected')) !== 'true') await row.click()
    const tray = page.getByTestId('map-detail-tray').locator(`[data-testid="fleet-line"][data-fleet-id="${fleet}"]`).first()
    await expect(tray, 'her Map tray prints no line').toBeVisible({ timeout: 30_000 })
    said['/map tray'] = [oneLine(await tray.innerText())]
  }
  await noSideways(page, to)
  await page.screenshot({ path: `${SHOTS}/${shot}-${to.slice(1)}.png` })
  return said
}

async function readAll(page: Page, fleet: string, shot: string): Promise<Record<string, string[]>> {
  let said: Record<string, string[]> = {}
  for (const to of SCREENS) said = { ...said, ...(await read(page, to, fleet, shot)) }
  return said
}

for (const glass of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`one fleet line @${glass.width}: the same fleet reads the same words on HQ, Fleets, Cargo and the Map`, async ({ page, request, baseURL }) => {
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(glass)
    await serveWorldImage(page, await patchedWorldImage('two-fleets', async (pg) => void (await pg.exec(SECOND_FLEET_SQL))))
    await page.goto('city')
    await ready(page)
    const rows = page.getByTestId('hq-route-row')
    await expect(rows).toHaveCount(2, { timeout: WORLD_BOOT_MS })
    const fleets = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-fleet') ?? ''))
    const w = glass.width

    await test.step('L1: in port, every screen prints her city and nothing else', async () => {
      for (const [i, fleet] of fleets.entries()) {
        const said = await readAll(page, fleet, `${w}-port-${i}`)
        console.log(`@${w} in port, fleet ${i}: ${JSON.stringify(said)}`)
        const all = Object.entries(said).flatMap(([where, lines]) => lines.map((line) => ({ where, line })))
        expect(all.length, 'a screen prints no line').toBeGreaterThanOrEqual(5)
        for (const { where, line } of all) expect(line, `${where} reads differently from HQ`).toBe(said['/city'][0])
        expect(said['/city'][0]).toBe('Lisbon')
      }
    })

    let sailing = ''
    await test.step('send one fleet to sea from the Map', async () => {
      await page.getByTestId('nav-cell-/map').first().click()
      await page.waitForSelector('[data-testid="map-chart"]', { timeout: 60_000 })
      // close her tray, so a tap on the chart is a tap on a city
      const tray = page.getByTestId('map-detail-tray')
      if (await tray.count()) await tray.getByTestId('tray-close').click()
      await expect(tray).toHaveCount(0)
      await page.waitForTimeout(1500)
      // the harbour FARTHEST from the chart's centre that stands clear of the chrome: the longest passage the glass offers
      const at = await page.evaluate(() => {
        const chart = document.querySelector('[data-testid="map-chart"]')?.getBoundingClientRect()
        if (!chart) return null
        const cx = chart.left + chart.width / 2
        const cy = chart.top + chart.height / 2
        const found: { x: number; y: number; d: number }[] = []
        for (const e of document.querySelectorAll('[data-testid="map-ports"] [data-port-code]')) {
          const r = e.getBoundingClientRect()
          const x = r.x + r.width / 2
          const y = r.y + r.height / 2
          if (r.width <= 0 || x < chart.left + 40 || x > chart.right - 40 || y < chart.top + 90 || y > chart.bottom - 70) continue
          if (!document.elementFromPoint(x, y)?.closest('[data-testid="map-view"]')) continue
          found.push({ x, y, d: Math.hypot(x - cx, y - cy) })
        }
        return found.sort((a, b) => b.d - a.d)
      })
      expect(at && at.length > 0, 'no harbour on the chart to sail to').toBe(true)
      let sent = false
      for (const p of at!) {
        await page.mouse.click(p.x, p.y)
        const press = page.getByTestId('map-send-fleet')
        if (!(await press.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false))) continue
        await press.click()
        const ok = await page
          .locator('[data-testid="send-sheet"] [data-testid="map-send-ratio-send"]:enabled')
          .waitFor({ state: 'visible', timeout: 60_000 })
          .then(() => true, () => false)
        if (ok) {
          await sail(page)
          sent = true
          break
        }
        await page.goBack()
      }
      expect(sent, 'no city on the glass could be sailed to').toBe(true)
      await page.getByTestId('nav-cell-/fleets').first().click()
      const atSea = page.locator('[data-testid="fleet-card"][data-berth="sea"]')
      await expect(atSea, 'no fleet is at sea').toHaveCount(1, { timeout: 60_000 })
      sailing = (await atSea.getAttribute('data-fleet-id')) ?? ''
      expect(fleets).toContain(sailing)
    })

    await test.step('L2, L3: at sea, every screen prints the same place and the one clock', async () => {
      const said = await readAll(page, sailing, `${w}-sea`)
      // Trade prints the line of the fleet in hand (on a wide glass, and beside her name on a phone)
      await page.getByTestId('nav-cell-/command').first().click()
      await page.waitForTimeout(1500)
      const trade = await linesOf(page, sailing)
      if (trade.length > 0) said['/command'] = trade
      await page.screenshot({ path: `${SHOTS}/${w}-sea-command.png` })
      console.log(`@${w} at sea: ${JSON.stringify(said)}`)
      const all = Object.entries(said).flatMap(([where, lines]) => lines.map((line) => ({ where, line })))
      expect(all.length, 'a screen prints no line').toBeGreaterThanOrEqual(5)
      const place = said['/city'][0].split(' · ')[0]
      expect(place, 'HQ does not say where she is bound').toMatch(/^to \S/)
      for (const { where, line } of all) {
        const [where0, clock, ...more] = line.split(' · ')
        expect(where0, `${where} names another place than HQ ("${line}")`).toBe(place)
        expect(clock ?? '', `${where} prints no countdown in the one time text ("${line}")`).toMatch(CLOCK)
        expect(more, `${where} prints more than where and when ("${line}")`).toEqual([])
      }
      // the other fleet still lies in her city, in the same words
      const other = fleets.find((f) => f !== sailing)!
      await page.getByTestId('nav-cell-/cargo').first().click()
      await expect.poll(() => linesOf(page, other), { timeout: 60_000 }).toEqual(['Lisbon'])
      // L3: the city she left, beside the line, where the read serves it (the same one on Cargo and Fleets)
      const fromCargo = page.locator(`[data-testid="cargo-fleet"][data-fleet="${sailing}"] [data-testid="fleet-from"]`)
      if (await fromCargo.count()) {
        const left = oneLine(await fromCargo.innerText())
        expect(left).toBe('from Lisbon')
        await page.getByTestId('nav-cell-/fleets').first().click()
        const fromFleets = page.locator(`[data-testid="fleet-card"][data-fleet-id="${sailing}"] [data-testid="fleet-from"]`)
        if (await fromFleets.count()) expect(oneLine(await fromFleets.innerText())).toBe(left)
      }
    })
  })
}
