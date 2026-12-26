/// <reference types="node" />
import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ready } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { buyHere, sailAndSell, toFace } from './deskMap.fixture'

// THE FRONT PAGE'S PICTURES (src/features/front/FrontPage.tsx; the share picture index.html names).
//
// Real screens of the game, taken headless from a LOCAL build's own world (PGlite in the tab: one ship at Lisbon, no account, no other
// player's company), so no real company or email can be in them. The world is PLAYED first, the way the specs play it (the same
// helpers): one unit of each good is bought to read what the harbours on her chips pay for it, the best of them is bought in bulk,
// sailed there and sold, so HQ shows what the week earned; then a second cargo is bought and sent, and HQ and the Map are taken with
// the ship under way, once the game's own sky is in daylight (a game day is an hour). One world, both cuts. Nothing on the
// glass is written by this file.
//
//   npm run build && npx vite preview --port 4391 --strictPort          (a build made WITHOUT .env.local)
//   PLAYWRIGHT_BASE_URL=http://localhost:4391/byeharu-voyage/ npx playwright test --config playwright.front-shots.config.ts
//
// A cloud build opens /auth and `ready()` skips it: the pictures are taken from a local build only. Each screen is cut twice, for a
// wide glass and for a phone, and written as WebP by the browser's own encoder (no image library is installed); the share picture is a
// JPEG, which every link preview reads. The sizes are named again in FrontPage.tsx (width and height of each file).

const OUT = path.resolve('public', 'front')
const CUTS = [
  // HQ's page is short on a wide glass: its cut stops under its last line
  { name: 'wide', width: 1120, height: 700, hqHeight: 540, scale: 1.5 },
  { name: 'phone', width: 390, height: 600, hqHeight: 600, scale: 2 },
] as const
const SHARE = { width: 1200, height: 630 }
/** The one density the glass is taken at; a cut's own `scale` is what its file keeps of it. */
const DENSITY = 2
/** One cargo: the good, where it is bought and sold, and one unit's price at each end. */
type Carry = { code: string; city: string; home: string; here: number; there: number }
/** THE TRADING GROUND: the harbours of the south that lie a minute or two apart (Cadiz, Gibraltar, Seville, Sanlucar, Malaga). A
 *  passage that carries samples only is steered there, so the looking costs minutes and not the long passages of the north. */
const GROUND = ['CAD', 'GIB', 'SVQ', 'SNL', 'MLG']
/** A sale must stand this far over the cost to be worth a whole hold (a sale of many units pays less a unit than a sale of one). */
const MARGIN = 1.03
/** A good is sampled (one unit bought to read its sale elsewhere) only under this price. The dear goods are where a short hop pays (a new
 *  company at Lisbon: cardamom to Setubal), so they are sampled too; only what a new purse cannot carry a hold of is left out. */
const SAMPLE_UNDER = 1500
/** HQ's week is worth a picture as soon as it is up (a short hop pays a new company 10 to 17%, a whole week's trading takes hours); she trades on until it is, for at most this many passages. */
const WORTH = 1
const LEGS = 12

/** PNG bytes re-encoded by the browser (WebP or JPEG), so the repository carries no image library. */
async function write(page: Page, file: string, type: 'image/webp' | 'image/jpeg', quality: number, keep: number): Promise<void> {
  const png = (await page.screenshot({ type: 'png' })).toString('base64')
  const b64 = await page.evaluate(
    async ([data, type, quality, keep]) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
      const canvas = new OffscreenCanvas(Math.round(bitmap.width * (keep as number)), Math.round(bitmap.height * (keep as number)))
      const ink = canvas.getContext('2d')!
      ink.imageSmoothingQuality = 'high'
      ink.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const blob = await canvas.convertToBlob({ type: type as string, quality: quality as number })
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      return btoa(s)
    },
    [png, type, quality, keep] as const,
  )
  const bytes = Buffer.from(b64, 'base64')
  writeFileSync(path.join(OUT, file), bytes)
  console.log(`${file}  ${(bytes.length / 1024).toFixed(0)} KB`)
}

type Prices = Record<string, number>
const BUYABLE = '[data-testid="trade-good"][data-buy]'

/** THE BEST CARRY ON THE GLASS, FOUND THE WAY A PLAYER FINDS ONE: the prices where she lies, then each harbour on her chips pressed, and
 *  the good whose price there stands highest over its price here. Returns it, that city and the two prices; the face is left on where she lies. */
async function bestCarry(page: Page): Promise<{ code: string; city: string; here: number; there: number }> {
  const face = page.getByTestId('desk-trade')
  const board = face.getByTestId('trade-board')
  const chips = face.getByTestId('city-chip')
  await expect(chips.first()).toBeVisible({ timeout: 60_000 })
  const home = (await chips.first().getAttribute('data-port'))!
  const prices = async (): Promise<Prices> => {
    await expect(face.locator(BUYABLE).first().or(face.getByTestId('trade-board-empty'))).toBeVisible({ timeout: 60_000 })
    return Object.fromEntries(await face.locator(BUYABLE).evaluateAll((es) => es.map((e) => [e.getAttribute('data-good') ?? '', Number(e.getAttribute('data-price'))])))
  }
  await chips.first().click()
  await expect(board).toHaveAttribute('data-city', home)
  const here = await prices()
  let best: { code: string; city: string; here: number; there: number } | null = null
  for (const city of (await chips.evaluateAll((es) => es.map((e) => e.getAttribute('data-port') ?? ''))).slice(1)) {
    if (!city) continue
    await face.locator(`[data-testid="city-chip"][data-port="${city}"]`).click()
    if (!(await expect(board).toHaveAttribute('data-city', city, { timeout: 3_000 }).then(() => true, () => false))) continue
    for (const [code, there] of Object.entries(await prices().catch(() => ({}) as Prices))) {
      const h = here[code]
      if (h > 0 && there > 0 && (best === null || there / h > best.there / best.here)) best = { code, city, here: h, there }
    }
  }
  await face.locator(`[data-testid="city-chip"][data-port="${home}"]`).click()
  await expect(board).toHaveAttribute('data-city', home)
  if (best === null) throw new Error('no harbour deals in a good sold where she lies')
  return best
}

/** A CARGO THAT PAYS, FOUND THE WAY A PLAYER FINDS ONE: one unit of each good sold where she lies is bought, then the Sell face is read at
 *  each harbour on her chips, and the pair whose sale stands highest over what she paid is returned. The face is left on where she lies. */
async function payingCarry(page: Page): Promise<Carry> {
  const face = page.getByTestId('desk-trade')
  const board = face.getByTestId('trade-board')
  const chips = face.getByTestId('city-chip')
  await expect(chips.first()).toBeVisible({ timeout: 60_000 })
  const home = (await chips.first().getAttribute('data-port'))!
  await chips.first().click()
  await expect(board).toHaveAttribute('data-city', home)
  await toFace(face, 'buy')
  await expect(face.locator(BUYABLE).first()).toBeVisible({ timeout: 60_000 })
  const here: Prices = Object.fromEntries(await face.locator(BUYABLE).evaluateAll((es) => es.map((e) => [e.getAttribute('data-good') ?? '', Number(e.getAttribute('data-price'))])))
  // a sample is sold at a loss wherever it does not pay, so a good dearer than a new purse can fill a hold with is not sampled
  const sampled = Object.keys(here).filter((code) => here[code] < SAMPLE_UNDER).slice(0, 12)
  for (const code of sampled) await buyHere(page, code, 1)
  let best: Carry | null = null
  let onward: Carry | null = null
  for (const city of (await chips.evaluateAll((es) => es.map((e) => e.getAttribute('data-port') ?? ''))).slice(1)) {
    if (!city) continue
    await face.locator(`[data-testid="city-chip"][data-port="${city}"]`).click()
    if (!(await expect(board).toHaveAttribute('data-city', city, { timeout: 3_000 }).then(() => true, () => false))) continue
    await toFace(face, 'sell')
    await expect(face.locator('.animate-pulse')).toHaveCount(0, { timeout: 60_000 })
    const sales = await face.locator('[data-testid="trade-good"][data-sell]').evaluateAll((es) =>
      es.map((e) => [e.getAttribute('data-good') ?? '', Number((e.querySelector('b[data-testid="trade-good-sell"]')?.textContent ?? '').replace(/,/g, ''))] as const),
    )
    for (const [code, there] of sales) {
      const h = here[code]
      if (!(h > 0 && there > 0)) continue
      // a cargo that pays goes wherever it pays; one that does not is only her way on, and that way leads to the trading ground
      const better = (was: Carry | null) => was === null || there / h > was.there / was.here
      if (better(best)) best = { code, city, home, here: h, there }
      if (GROUND.includes(city) && better(onward)) onward = { code, city, home, here: h, there }
    }
  }
  await face.locator(`[data-testid="city-chip"][data-port="${home}"]`).click()
  await expect(board).toHaveAttribute('data-city', home)
  await toFace(face, 'buy')
  if (best !== null && best.there <= best.here * MARGIN && onward !== null) return onward
  // nobody on her chips buys what is sold here: the nearest harbour, to look again from there
  return best ?? { code: Object.keys(here)[0] ?? '', city: (await chips.nth(1).getAttribute('data-port')) ?? '', home, here: 1, there: 0 }
}

/** One screen, opened by its tab, settled, with nothing standing over it. */
async function at(page: Page, tab: string, settle: number): Promise<void> {
  await page.getByTestId(`nav-cell-${tab}`).click()
  await expect(page.locator('.animate-pulse')).toHaveCount(0, { timeout: 60_000 })
  await page.waitForTimeout(settle)
  await expect(page.getByTestId('arrival-card'), 'she landed before the picture: an arrival card stands over the screen').toHaveCount(0)
}

/** The glass set to one cut's shape, and the page given a moment to lay itself out again. */
async function glass(page: Page, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height })
  await page.waitForTimeout(1500)
  await expect(page.getByTestId('arrival-card'), 'she landed before the picture: an arrival card stands over the screen').toHaveCount(0)
}

// ONE WORLD, BOTH CUTS: the same played moment is taken at the wide shape and at the phone's, so the two cuts of a screen agree.
test.use({ viewport: { width: CUTS[0].width, height: CUTS[0].height }, deviceScaleFactor: DENSITY })

test("the front page's pictures: played, then taken", async ({ page }) => {
  test.setTimeout(LEGS * LANDING_TEST_TIMEOUT_MS + 60 * 60_000)
  mkdirSync(OUT, { recursive: true })
  await page.goto('command')
  await ready(page)

  // THE TRADING: bought, sailed, sold, until HQ's week has earnings to show. From each harbour the cargo that pays best on her chips is
  // carried (a whole hold where it pays, her samples alone where nothing does), and what the week earned is read off HQ itself.
  const land = async (city: string) => {
    const card = await arrivalCard(page, `the arrival at ${city}`)
    await card.getByTestId('arrival-close').click()
    await expect(card).toHaveCount(0)
  }
  const earned = async (): Promise<number> => {
    await at(page, '/city', 1500)
    const said = (await page.locator('main').first().innerText()).replace(/\s+/g, ' ').match(/Earned ([+−-]?)([\d,]+)/)
    await at(page, '/command', 1500)
    return said ? (said[1] === '' || said[1] === '+' ? 1 : -1) * Number(said[2].replace(/,/g, '')) : 0
  }
  let week = 0
  for (let leg = 0; leg < LEGS && week < WORTH; leg++) {
    const carry = await payingCarry(page)
    const pays = carry.there > carry.here * MARGIN
    if (pays) await buyHere(page, carry.code)
    await sailAndSell(page, carry.code, carry.city)
    await land(carry.city)
    week = await earned()
    console.log(`${carry.home} -> ${carry.city}: ${carry.code} ${carry.here} -> ${carry.there}, ${pays ? 'a whole hold' : 'samples only'}; the week stands at ${week}`)
  }
  expect(week, 'the week shows no earnings: HQ would look empty').toBeGreaterThan(0)

  // TRADE, in the harbour she landed in, with the next cargo in the basket. The pictures are taken in the game's light: from its dawn
  // or day there is dusk still ahead of the night, long enough for every cut (the market's own sky says which it is).
  await expect(page.locator('[data-scene="market"]').first(), 'the game stayed in the dark').toHaveAttribute('data-sky', /^(dawn|day)$/, { timeout: 50 * 60_000 })
  const second = await bestCarry(page)
  console.log(`second trip ${second.code} ${second.here} -> ${second.city} ${second.there}`)
  const add = page.getByTestId('desk-trade').locator(`[data-testid="basket-add"][data-good="${second.code}"]`)
  await add.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  await add.click()
  await expect(add).toHaveAttribute('data-qty', /[1-9]/, { timeout: 60_000 })
  for (const cut of CUTS) {
    await glass(page, cut.width, cut.height)
    await page.evaluate(() => window.scrollTo(0, 0))
    await write(page, `trade-${cut.name}.webp`, 'image/webp', 0.82, cut.scale / DENSITY)
  }
  await glass(page, CUTS[0].width, CUTS[0].height)

  // THE SECOND TRIP, and the two screens with her under way
  await buyHere(page, second.code)
  await sailAndSell(page, second.code, second.city)
  await at(page, '/city', 2500)
  console.log(`HQ says ${JSON.stringify((await page.locator('main').first().innerText()).replace(/\s+/g, ' ').slice(0, 400))}`)
  for (const cut of CUTS) {
    await glass(page, cut.width, cut.hqHeight)
    // on a phone her row stands under the harbour and the week's paper: down to it, so the cut shows what she earned
    if (cut.name === 'phone') {
      await page.getByText('Earned', { exact: true }).first().evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await page.waitForTimeout(500)
    }
    await write(page, `hq-${cut.name}.webp`, 'image/webp', 0.82, cut.scale / DENSITY)
  }
  // the share picture: the same HQ, at a link preview's own shape
  await glass(page, SHARE.width, SHARE.height)
  await write(page, 'share.jpg', 'image/jpeg', 0.86, 1 / DENSITY)
  await glass(page, CUTS[0].width, CUTS[0].height)
  await at(page, '/map', 6000)
  await write(page, `map-${CUTS[0].name}.webp`, 'image/webp', 0.82, CUTS[0].scale / DENSITY)
  await glass(page, CUTS[1].width, CUTS[1].height)
  await page.waitForTimeout(2500)
  await write(page, `map-${CUTS[1].name}.webp`, 'image/webp', 0.82, CUTS[1].scale / DENSITY)
})
