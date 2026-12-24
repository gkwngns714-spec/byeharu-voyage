import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { SECOND_FLEET_SQL } from './twoFleets.fixture'
import { sendFarthest } from './sendFromMap.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// ONE FLEET LINE (UX plan 2026-12-15, item A2: docs/design/ux-review-2026-12-15/PLAN.md section 8, STRUCTURE.md 3.3)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A fleet in one state reads the same words wherever she is shown. The words are domain/fleet `fleetLine`; every screen draws them
// with components/fleet (`FleetRow`, `FleetLineText`), and each drawn line is `data-testid="fleet-line"` with her id on it.
//
// A company of two fleets at Lisbon (tests/twoFleets.fixture.ts), at 390 x 844 and 1440 x 900:
//   L1  IN PORT: HQ, Fleets, Cargo, the Map's corner and her Map tray print one line for each fleet, and it is the same line.
//   L2  AT SEA: one fleet is sent from the Map. The same five places and Trade (she is the fleet in hand there) print the same place
//       ("to <city>") and a countdown in the one time-to-arrive text. The other fleet still reads her city everywhere. A screen is
//       read only once it is the one on the glass, inside its own block for her; a screen that says nothing of her fails.
//   L3  The city she left stands beside the line, never in it: Fleets and Cargo name the same one.
//   L4  Nothing scrolls sideways on any of the screens read.
//   L5  Trade's top bar says the same place in the same words, without a countdown; in port it is her city's name.
// Before this slice the same fleet at sea read "to Cadiz · 3m" on HQ and the Map, "Lisbon [bar] Cadiz 3m" on Fleets and
// "At sea · Lisbon → Cadiz · 3m" on Cargo (seen red on that code: docs/dev-log/2026-12-24-a2-one-fleet-line.md).

test.use({ locale: 'en-US' })

const SHOTS = process.env.SHOT_DIR ?? 'test-results/fleet-oneLine'
/** The one time-to-arrive text (src/lib/format/time.ts `formatArrival`). */
const CLOCK = /^(\d+s|\d+m|\d+h( \d+m)?|\d+d( \d+h)?|due|soon)$/
const SCREENS = ['/city', '/fleets', '/cargo', '/map'] as const

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim()

/** THE SCREEN'S OWN BLOCK FOR THIS FLEET. A line is read inside it, so a row of the screen just left is never read for this one. */
const BLOCK: Record<string, (fleet: string) => string> = {
  '/city': (f) => `[data-testid="hq-route-row"][data-fleet="${f}"]`,
  '/fleets': (f) => `[data-testid="fleet-card"][data-fleet-id="${f}"]`,
  '/cargo': (f) => `[data-testid="cargo-fleet"][data-fleet="${f}"]`,
  '/command': () => '[data-testid="trade-status"]',
}

/** Every line drawn for this fleet in this screen's own block now. */
async function linesOf(page: Page, to: string, fleet: string): Promise<string[]> {
  const all = page.locator(`${BLOCK[to](fleet)} [data-testid="fleet-line"][data-fleet-id="${fleet}"]`)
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
    await expect(page, `the press did not open ${to}`).toHaveURL(new RegExp(`${to}/?([?#].*)?$`), { timeout: 30_000 })
    await expect(page.locator(BLOCK[to](fleet)).first(), `${to} draws no block for the fleet`).toBeVisible({ timeout: 60_000 })
    await expect.poll(async () => (lines = await linesOf(page, to, fleet)).length, { message: `${to} prints no line for the fleet`, timeout: 60_000 }).toBeGreaterThan(0)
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
      // L5: in port Trade's top bar is her city's name
      await page.getByTestId('nav-cell-/command').first().click()
      await expect(page.getByTestId('trade-place')).toHaveAttribute('data-state', 'docked', { timeout: 60_000 })
      expect(oneLine(await page.getByTestId('trade-place').innerText())).toBe('Lisbon')
    })

    let sailing = ''
    await test.step('send one fleet to sea from the Map', async () => {
      await sendFarthest(page)
      await page.getByTestId('nav-cell-/fleets').first().click()
      const atSea = page.locator('[data-testid="fleet-card"][data-berth="sea"]')
      await expect(atSea, 'no fleet is at sea').toHaveCount(1, { timeout: 60_000 })
      sailing = (await atSea.getAttribute('data-fleet-id')) ?? ''
      expect(fleets).toContain(sailing)
    })

    await test.step('L2, L3: at sea, every screen prints the same place and the one clock', async () => {
      const said = await readAll(page, sailing, `${w}-sea`)
      // TRADE shows the fleet that was sent (she is the fleet in hand): its absence fails. On a wide glass the pane prints the line; on
      // a phone the top bar says where and the strip beside her name says when, the one line in two places and no place said twice.
      await page.getByTestId('nav-cell-/command').first().click()
      const status = page.getByTestId('trade-status')
      await expect(status, 'Trade does not show the fleet that was sent').toHaveAttribute('data-state', 'sailing', { timeout: 60_000 })
      const bar = page.getByTestId('trade-place')
      await expect(bar, `Trade's top bar says nothing of the fleet that was sent`).toHaveAttribute('data-state', 'sailing')
      // L5: Trade's top bar says the same place and no countdown (the shell has one clock)
      const barSaid = oneLine(await bar.getByTestId('trade-place-line').innerText())
      const clock = status.locator(`[data-testid="fleet-clock"][data-fleet-id="${sailing}"]`)
      if (await clock.count()) {
        expect(await linesOf(page, '/command', sailing), 'the phone strip says where a second time').toEqual([])
        said['/command'] = [`${barSaid} · ${oneLine(await clock.innerText())}`]
      } else {
        let lines: string[] = []
        await expect.poll(async () => (lines = await linesOf(page, '/command', sailing)).length, { message: 'Trade prints neither the line nor its clock for her', timeout: 30_000 }).toBe(1)
        said['/command'] = lines
      }
      await page.screenshot({ path: `${SHOTS}/${w}-sea-command.png` })
      console.log(`@${w} at sea: ${JSON.stringify(said)}`)
      const all = Object.entries(said).flatMap(([where, lines]) => lines.map((line) => ({ where, line })))
      expect(Object.keys(said).sort(), 'a screen prints no line').toEqual(['/cargo', '/city', '/command', '/fleets', '/map corner', '/map tray'])
      const place = said['/city'][0].split(' · ')[0]
      expect(place, 'HQ does not say where she is bound').toMatch(/^to \S/)
      for (const { where, line } of all) {
        const [where0, clock, ...more] = line.split(' · ')
        expect(where0, `${where} names another place than HQ ("${line}")`).toBe(place)
        expect(clock ?? '', `${where} prints no countdown in the one time text ("${line}")`).toMatch(CLOCK)
        expect(more, `${where} prints more than where and when ("${line}")`).toEqual([])
      }
      console.log(`@${w} at sea, Trade's top bar: ${JSON.stringify(oneLine(await bar.innerText()))}`)
      expect(barSaid, `Trade's top bar names another place than HQ`).toBe(place)
      expect(oneLine(await bar.innerText()), 'a countdown stands in the top bar').not.toMatch(/\d+(s|m|h|d)\b/)
      // the other fleet still lies in her city, in the same words
      const other = fleets.find((f) => f !== sailing)!
      await page.getByTestId('nav-cell-/cargo').first().click()
      await expect(page).toHaveURL(/\/cargo\/?([?#].*)?$/)
      await expect.poll(() => linesOf(page, '/cargo', other), { timeout: 60_000 }).toEqual(['Lisbon'])
      // L3: the city she left stands beside the line on Cargo and on Fleets, the same one. Its absence on either fails.
      const fromCargo = page.locator(`${BLOCK['/cargo'](sailing)} [data-testid="fleet-from"]`)
      await expect(fromCargo, 'Cargo does not say the city she left').toHaveCount(1, { timeout: 60_000 })
      const left = oneLine(await fromCargo.innerText())
      expect(left).toBe('from Lisbon')
      await page.getByTestId('nav-cell-/fleets').first().click()
      await expect(page).toHaveURL(/\/fleets\/?([?#].*)?$/)
      const fromFleets = page.locator(`${BLOCK['/fleets'](sailing)} [data-testid="fleet-from"]`)
      await expect(fromFleets, 'Fleets does not say the city she left').toHaveCount(1, { timeout: 60_000 })
      expect(oneLine(await fromFleets.innerText())).toBe(left)
    })
  })
}
