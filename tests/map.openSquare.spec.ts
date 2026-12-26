import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { readMapSquares, squaresLimit } from '../src/chart/squares'
import { toggleSelection } from '../src/chart/hitTest'
import { headline } from '../src/features/ledger/headline'

// A COMPANY OPENS THE NEXT SQUARE (owner 2026-12-21, remaster plan R3; server 0591, proof 284). Before this a closed square said
// "Closed" and took no press. Now her chart is her company's own (world.my_squares): a closed square that touches her map says its
// price on the chart, a press on it opens its tray (what it holds, the price, Open), Open asks once more (Pay / Cancel), and Pay
// opens it: the dark lifts, the square is hers on every map, and the next square outward is for sale at the next price. A square she
// cannot pay for says so and has no Open. The last part drives the running game (a copy of the world image with the squares lit and
// 60,000 coins more in her purse) at 390 and 1440. MAP_OPEN_SQUARE_SHOTS=<dir> also writes the pictures there.
// COINS OPEN THE SEA TOO (the lead, 2026-12-21): the Canaries' sea asks a level a new company has not, and levels are hidden at launch.
// The buying walk runs in the world AS IT STANDS (only the squares lit): she pays and the square is hers to sail (the server's proof 284
// sails it by the real door). A SQUARE OF PORTS STANDS OUT FROM AN EMPTY STEP on the chart ("3 ports" in brass against "No ports here"
// on a broken slate edge), and an empty square's tray says "No ports here" before she pays. A SQUARE OF NO USE IS NOT SOLD: the last
// walk runs in a world whose Canaries' sea asks a hull no ship sold to her has (one row of sea_zones, the spec's own patch): that
// square is not marked for sale, its tray says why and has no Open.
// HER OWN SHIPS ARE ASKED BEFORE SHE PAYS (server 0592, proof 286; the review of 0591): the square is sold by the best hull she holds OR
// IS SOLD, so a company whose own ships are too weak could pay and then be refused at every harbour. A third world: the Canaries' sea
// asks wave 13, one more than a new company's Barca (12) and within the best hull sold (15). The square is still for sale, and its tray
// says "Your ships cannot sail here yet. Wave resistance 12 / 13" above Open; pressing Open moves nothing. In the world as it stands
// (the sea asks 10) the same tray says "Ships can sail there" and nothing of her hull.

test('her chart is read as the server serves it: the price, the squares for sale and their harbours; the world\'s squares carry none', () => {
  const mine = readMapSquares({
    size: 15, company: true, price: 50000,
    squares: [
      { id: 'N30W015', name: 'European Atlantic', lat: 30, lon: -15, open: true },
      { id: 'N15W030', name: 'Macaronesia', lat: 15, lon: -30, open: false, for_sale: true, harbours: 3, use: 'ports' },
      { id: 'N15W015', name: 'Macaronesia', lat: 15, lon: -15, open: false, for_sale: true, harbours: 0, use: 'step' },
      { id: 'N00W030', name: 'Guinea', lat: 0, lon: -30, open: false },
      // an open square is never for sale, whatever is written on it
      { id: 'N30W030', name: 'Azores', lat: 30, lon: -30, open: true, for_sale: true },
    ],
  })!
  expect(mine.price).toBe(50000)
  expect(mine.squares.map((s) => [s.id, s.forSale, s.harbours])).toEqual([
    ['N30W015', false, null], ['N15W030', true, 3], ['N15W015', true, 0], ['N00W030', false, null], ['N30W030', false, null],
  ])
  // what a square for sale would be to her is the server's word; nothing else carries one
  expect(mine.squares.map((s) => s.use)).toEqual([null, 'ports', 'step', null, null])
  // the box the charts are locked to is the open squares' and nothing of the sale moves it
  expect(squaresLimit(mine)).toEqual({ minLon: -37.5, maxLon: 7.5, minLat: 22.5, maxLat: 52.5 })
  // the snapshot's squares (a visitor, or a server before 0591): no price, nothing for sale
  const world = readMapSquares({ size: 15, squares: [{ id: 'N15W030', name: 'Macaronesia', lat: 15, lon: -30, open: false }] })!
  expect(world.price).toBeNull()
  expect(world.squares[0]).toMatchObject({ forSale: false, harbours: null })
})

test('the same square pressed again closes its tray; the book says what a square cost', () => {
  expect(toggleSelection({ kind: 'square', id: 'N15W030' }, { kind: 'square', id: 'N15W030' })).toBeNull()
  expect(toggleSelection({ kind: 'square', id: 'N15W030' }, { kind: 'square', id: 'N00W030' })).toEqual({ kind: 'square', id: 'N00W030' })
  const line = headline({ kind: 'SQUARE_OPENED', payload: { square: 'N15W030', name: 'Macaronesia', price: 50000, step: 1 } } as never, (code) => code)
  expect(line).toContain('Macaronesia')
  expect(line).toContain('50,000')
})

// ── THE RUNNING GAME, LIT, WITH 60,000 COINS MORE THAN A NEW COMPANY HAS ──
// A new company has 40,000 at most (less after her first cargo), so with 60,000 more she can pay the first square (50,000) and
// cannot pay the second (100,000). The coin is credited as she is founded (the page founds her on its first boot).
const EXTRA = 60_000
const WORLDS = { asItStands: ['map-open-square', null], noHull: ['map-open-square-no-hull', 99], shortHull: ['map-open-square-short-hull', 13] } as const
const world = (kind: keyof typeof WORLDS) => patchedWorldImage(WORLDS[kind][0], async (pg) => {
  await pg.exec(`
    update public.world_config set value = '[50000, 100000, 200000, 400000, 800000]'::jsonb where key = 'square_prices';   -- this spec's own ladder (0596 moved the knob; the screens are what is tested, not the figures)
    update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
    ${WORLDS[kind][1] === null ? '' : `update public.sea_zones set wave_min = ${WORLDS[kind][1]} where code = 'NOR-MAC';`}
    create function public.spec_open_square_purse() returns trigger
    language plpgsql security definer set search_path = public, pg_temp as $$
    begin
      if pg_trigger_depth() > 1 then return null; end if;
      if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
      if exists (select 1 from public.ledger l where l.player_id = new.player_id and l.kind = 'SPEC') then return null; end if;
      perform public.credit(new.player_id, 'SPEC', ${EXTRA});
      return null;
    end $$;
    create trigger spec_open_square_purse after insert on public.ships
      for each row when (new.is_flagship) execute function public.spec_open_square_purse();`)
})

const SHOTS = process.env.MAP_OPEN_SQUARE_SHOTS ?? null
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

/** Where a point of the chart (degrees) stands on the glass. */
async function glassPoint(page: Page, lat: number, lon: number) {
  return page.evaluate(([la, lo]) => {
    const svg = document.querySelector('[data-testid="map-view"]') as SVGSVGElement
    const pt = svg.createSVGPoint()
    pt.x = lo
    pt.y = -la
    const at = pt.matrixTransform(svg.getScreenCTM()!)
    return { x: at.x, y: at.y }
  }, [lat, lon] as const)
}

/** The whole map, then as far south-west as the lock lets the view go (a wide glass shows a narrow band of latitude). */
async function southWest(page: Page) {
  for (let i = 0; i < 12; i++) await page.getByLabel('Zoom out').click()
  const chart = (await page.getByTestId('map-chart').boundingBox())!
  for (let k = 0; k < 3; k++) {
    await page.mouse.move(chart.x + chart.width * 0.35, chart.y + chart.height * 0.75)
    await page.mouse.down()
    await page.mouse.move(chart.x + chart.width * 0.75, chart.y + chart.height * 0.3, { steps: 12 })
    await page.mouse.up()
  }
  await page.waitForTimeout(1500)
}

const closed = (page: Page, id: string) => page.locator(`[data-testid="map-square-closed"][data-square="${id}"]`)

for (const glass of [
  { tag: '390', width: 390, height: 844, touch: true },
  { tag: '1440', width: 1440, height: 900, touch: false },
]) {
  test.describe(`the running game at ${glass.tag}`, () => {
    test.use({ viewport: { width: glass.width, height: glass.height }, hasTouch: glass.touch, deviceScaleFactor: 2, locale: 'en-US' })
    test('a closed square says its price, takes a press, asks once more, and opens for her', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      test.setTimeout(900_000)
      await serveWorldImage(page, await world('asItStands'))
      await page.goto('map')
      await ready(page)
      await expect(page.getByTestId('map-view')).toBeVisible({ timeout: 60_000 })
      await southWest(page)

      // THE CHART: the Canaries' square touches her map, so it is for sale and says the first price; a square past it is only closed
      await expect(closed(page, 'N15W030')).toHaveAttribute('data-for-sale', 'true')
      await expect(closed(page, 'N15W030').getByTestId('map-square-price-mark')).toContainText('50,000')
      // A SQUARE OF PORTS STANDS OUT FROM AN EMPTY STEP: the Canaries say how many ports; the empty square beside them says it has none
      await expect(closed(page, 'N15W030')).toHaveAttribute('data-use', 'ports')
      await expect(closed(page, 'N15W030').getByTestId('map-square-holds')).toHaveText('3 ports')
      await expect(closed(page, 'N15W015')).toHaveAttribute('data-use', 'step')
      await expect(closed(page, 'N15W015').getByTestId('map-square-holds')).toHaveText('No ports here')
      const edges = await page.evaluate(() => {
        const edge = (id: string) => {
          const r = document.querySelectorAll(`[data-testid="map-square-closed"][data-square="${id}"] rect`)[1]
          return { stroke: r.getAttribute('stroke'), dash: r.getAttribute('stroke-dasharray') }
        }
        return { ports: edge('N15W030'), step: edge('N15W015') }
      })
      expect(edges.ports.dash).toBeNull()
      expect(edges.step.dash).not.toBeNull()
      expect(edges.ports.stroke).not.toBe(edges.step.stroke)
      // nothing all land and no dead end is for sale: every square for sale is ports or a step, and none is named Land
      const selling = page.locator('[data-testid="map-square-closed"][data-for-sale="true"]')
      expect(await selling.count()).toBeGreaterThanOrEqual(2)
      expect(await selling.evaluateAll((els) => els.filter((e) => !['ports', 'step'].includes(e.getAttribute('data-use') ?? '') || /(^|\s)Land(\s|$)/.test(e.textContent ?? '')).length)).toBe(0)
      await shot(page, `${glass.tag}-1-for-sale`)

      // AN EMPTY SQUARE SAYS SO BEFORE SHE PAYS
      const empty = await glassPoint(page, 26.5, -10)
      await page.mouse.click(empty.x, empty.y)
      await expect(page.getByTestId('map-square-tray')).toHaveAttribute('data-square', 'N15W015')
      await expect(page.getByTestId('map-square-ports')).toHaveText('0')
      await expect(page.getByTestId('map-square-no-ports')).toContainText('No ports here')
      await expect(page.getByTestId('map-square-price')).toHaveText(/50,000/)
      await shot(page, `${glass.tag}-1b-step`)
      await page.getByTestId('map-square-tray').getByTestId('tray-close').click()
      await expect(page.getByTestId('map-square-tray')).toHaveCount(0)

      // THE PRESS: its tray, with what it holds and the price; the page does not move sideways
      const at = await glassPoint(page, 26.5, -22)
      await page.mouse.click(at.x, at.y)
      const tray = page.getByTestId('map-square-tray')
      await expect(tray).toBeVisible()
      await expect(tray).toHaveAttribute('data-square', 'N15W030')
      await expect(page.getByTestId('map-square-price')).toHaveText(/50,000/)
      await expect(page.getByTestId('map-square-ports')).toHaveText('3')
      await expect(page.getByTestId('map-square-reach')).toHaveText('Ships can sail there')
      // her own ship can enter this sea (a Barca, wave 12, against 10): nothing is said of her hull (0592)
      await expect(page.getByTestId('map-square-hull')).toHaveCount(0)
      await shot(page, `${glass.tag}-2-tray`)

      // OPEN ASKS ONCE MORE: Cancel moves no coin and leaves the square closed
      await page.getByTestId('map-square-open').click()
      await expect(page.getByTestId('map-square-confirm')).toContainText('50,000')
      await shot(page, `${glass.tag}-3-ask`)
      await page.getByTestId('map-square-cancel').click()
      await expect(page.getByTestId('map-square-open')).toBeVisible()
      await expect(closed(page, 'N15W030')).toHaveCount(1)

      // PAY: the moment, and the square is hers
      await page.getByTestId('map-square-open').click()
      await page.getByTestId('map-square-pay').click()
      await expect(page.getByTestId('map-square-done')).toBeVisible({ timeout: 60_000 })
      await expect(page.locator('[data-testid="map-square-opened"][data-square="N15W030"]')).toHaveCount(1)
      await expect(closed(page, 'N15W030')).toHaveCount(0)
      await expect(page.getByTestId('map-square-open')).toHaveCount(0)
      await shot(page, `${glass.tag}-4-opened`)
      await page.getByTestId('map-square-tray').getByTestId('tray-close').click()
      await expect(page.getByTestId('map-square-tray')).toHaveCount(0)
      // her chart as the server now serves it: the next price, and the square south of it is for sale
      await southWest(page)
      await expect(closed(page, 'N00W030')).toHaveAttribute('data-for-sale', 'true')
      await expect(closed(page, 'N00W030').getByTestId('map-square-price-mark')).toContainText('100,000')
      // the map now reaches south of 30N: the lock grew with her chart (15N less half a square)
      const view = await page.evaluate(() => {
        const svg = document.querySelector('[data-testid="map-view"]') as SVGSVGElement
        const [, y, , h] = svg.getAttribute('viewBox')!.split(/\s+/).map(Number)
        return { south: -(y + h) }
      })
      expect(view.south).toBeLessThan(22.5 - 0.01)
      expect(view.south).toBeGreaterThanOrEqual(7.5 - 0.01)

      // THE NEXT SQUARE: 100,000 against what she has left (under 50,000): the tray says so and has no Open
      const next = await glassPoint(page, 11, -22)
      await page.mouse.click(next.x, next.y)
      await expect(page.getByTestId('map-square-tray')).toHaveAttribute('data-square', 'N00W030')
      await expect(page.getByTestId('map-square-price')).toHaveText(/100,000/)
      await expect(page.getByTestId('map-square-why')).toBeVisible()
      await expect(page.getByTestId('map-square-open')).toHaveCount(0)
      await shot(page, `${glass.tag}-5-short`)
      await page.getByTestId('map-square-tray').getByTestId('tray-close').click()

      // a reload reads the same chart from the server
      await page.reload()
      await ready(page)
      await expect(page.getByTestId('map-view')).toBeVisible({ timeout: 60_000 })
      await southWest(page)
      await expect(closed(page, 'N15W030')).toHaveCount(0)
      await expect(closed(page, 'N00W030')).toHaveAttribute('data-for-sale', 'true')
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(wide).toBeLessThanOrEqual(0)
    })

    test('a sea no ship sold to her can enter: its square is not for sale, says why, and has no Open', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      test.setTimeout(900_000)
      await serveWorldImage(page, await world('noHull'))
      await page.goto('map')
      await ready(page)
      await expect(page.getByTestId('map-view')).toBeVisible({ timeout: 60_000 })
      await southWest(page)
      // the Canaries' square touches her map and she has the coin (100,000 against 50,000), yet it is only closed: no price on it
      await expect(closed(page, 'N15W030')).toHaveCount(1)
      await expect(closed(page, 'N15W030')).not.toHaveAttribute('data-for-sale', 'true')
      await expect(closed(page, 'N15W030').getByTestId('map-square-price-mark')).toHaveCount(0)
      // nor is the empty square beside it: a step is sold only when it leads to a port she could then open (0591; it was sold before, a step to nowhere)
      await expect(closed(page, 'N15W015')).toHaveCount(1)
      await expect(closed(page, 'N15W015')).not.toHaveAttribute('data-for-sale', 'true')
      const at = await glassPoint(page, 26.5, -22)
      await page.mouse.click(at.x, at.y)
      const tray = page.getByTestId('map-square-tray')
      await expect(tray).toHaveAttribute('data-square', 'N15W030')
      await expect(page.getByTestId('map-square-ports')).toHaveText('3')
      const why = page.getByTestId('map-square-why')
      await expect(why).toBeVisible()
      await expect(why).toContainText(/No ship sold to you can enter a port|Nothing to reach there yet/)
      await expect(page.getByTestId('map-square-open')).toHaveCount(0)
      await expect(page.getByTestId('map-square-pay')).toHaveCount(0)
      // the reason is whole on the glass: nothing of the tray is cut, the page does not move sideways
      const box = (await why.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(glass.width + 0.5)
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(wide).toBeLessThanOrEqual(0)
      await shot(page, `${glass.tag}-6-no-port`)
    })

    test('her own ships cannot enter the sea yet: the square is still for sale and the tray says so before Open and Pay', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      test.setTimeout(900_000)
      await serveWorldImage(page, await world('shortHull'))
      await page.goto('map')
      await ready(page)
      await expect(page.getByTestId('map-view')).toBeVisible({ timeout: 60_000 })
      await southWest(page)
      // still for sale at the first price: a ship sold to her would do
      await expect(closed(page, 'N15W030')).toHaveAttribute('data-for-sale', 'true')
      await expect(closed(page, 'N15W030').getByTestId('map-square-price-mark')).toContainText('50,000')
      const at = await glassPoint(page, 26.5, -22)
      await page.mouse.click(at.x, at.y)
      await expect(page.getByTestId('map-square-tray')).toHaveAttribute('data-square', 'N15W030')
      const hull = page.getByTestId('map-square-hull')
      await expect(hull).toHaveText(/Your ships cannot sail here yet\. Wave resistance\s12\s\/\s13/)
      // "Ships can sail there" is not said of ships she does not own
      await expect(page.getByTestId('map-square-reach')).toHaveCount(0)
      // it stands ABOVE Open, whole on the glass, and the page does not move sideways
      const open = page.getByTestId('map-square-open')
      await expect(open).toBeVisible()
      const before = (await hull.boundingBox())!
      expect(before.x).toBeGreaterThanOrEqual(0)
      expect(before.x + before.width).toBeLessThanOrEqual(glass.width + 0.5)
      expect(before.y + before.height).toBeLessThanOrEqual((await open.boundingBox())!.y + 0.5)
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(wide).toBeLessThanOrEqual(0)
      await shot(page, `${glass.tag}-7-hull-short`)
      // Open asks once more with the line still there, and the press moves nothing above it
      await open.click()
      await expect(page.getByTestId('map-square-pay')).toBeVisible()
      await expect(hull).toBeVisible()
      const after = (await hull.boundingBox())!
      expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(0.5)
      expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(0.5)
      expect(after.y + after.height).toBeLessThanOrEqual((await page.getByTestId('map-square-pay').boundingBox())!.y + 0.5)
      await shot(page, `${glass.tag}-8-hull-short-ask`)
      await page.getByTestId('map-square-cancel').click()
      await page.getByTestId('map-square-tray').getByTestId('tray-close').click()
      // the empty step beside it leads to the same ports: its tray says the same
      const empty = await glassPoint(page, 26.5, -10)
      await page.mouse.click(empty.x, empty.y)
      await expect(page.getByTestId('map-square-tray')).toHaveAttribute('data-square', 'N15W015')
      await expect(page.getByTestId('map-square-no-ports')).toContainText('No ports here')
      await expect(page.getByTestId('map-square-hull')).toHaveText(/Your ships cannot sail here yet\. Wave resistance\s12\s\/\s13/)
      await shot(page, `${glass.tag}-9-hull-short-step`)
    })
  })
}
