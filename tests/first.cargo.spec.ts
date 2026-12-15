import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═════════════════════════════════════════════════════════════════════════════════════
// HER FIRST CARGO (migration 0569; the gameplay plan of 2026-12-07, "First cargo, not a quest")
// ═════════════════════════════════════════════════════════════════════════════════════
//
// 4 of 4 real sign-ups left before their first trade. Lit (`first_cargo_enabled`), a new company starts with one good of her founding city
// in her hold, bought there at its price out of her 40,000, and Trade opens on that good's best sale.
//
//   LIT (a copy of the shipped world with the switch lit; the local world founds her at its boot, as the sign-up door does on a real
//     server): her purse is under 40,000 by what she paid; Trade opens on the Sell face at another city, on that good's bill, its one
//     press "Sail & sell"; the good is aboard. The quest line's first open step is the same act, naming that city (0581). One press sends her; she lands and sells it; her purse ends above her 40,000.
//   DARK, as shipped: Trade opens as it always did, on Buy at Lisbon, and her hold is empty.
// The server half: proof 272 and the migration's own self-assert.

// as production: the week's prices stand (0572), so the sale chosen at her founding is the sale she is shown
const LIT = `update public.world_config set value = 'true'::jsonb where key in ('first_cargo_enabled', 'week_prices_enabled')`
const START = 40_000

function lit(): Promise<Buffer> {
  return patchedWorldImage('first-cargo-week', async (pg) => {
    await pg.exec(LIT)
  })
}

async function purse(page: Page): Promise<number> {
  const p = page.getByTestId('purse').first()
  await expect(p).toContainText(/\d/, { timeout: 120_000 })
  return Number((await p.innerText()).replace(/[^\d]/g, ''))
}

for (const glass of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test.describe(`her first cargo at ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass, locale: 'en-US' })

    test('lit: her hold has the good, Trade opens on its sale, and one press sells it at a profit', async ({ page, request, baseURL }, info) => {
      test.setTimeout(LANDING_TEST_TIMEOUT_MS)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await serveWorldImage(page, await lit())
      await page.goto('command')
      await ready(page)

      // she paid for it: her purse is under the start, by at most half of it
      await expect.poll(() => purse(page), { timeout: 120_000 }).toBeLessThan(START)
      const paid = START - (await purse(page))
      expect(paid, 'the first cargo costs at most half her purse').toBeLessThanOrEqual(START / 2)

      // Trade opens on the good's sale: the Sell face, another city in hand, that good's bill, its one press
      const face = page.getByTestId('desk-trade')
      const board = face.getByTestId('trade-board')
      await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'sell', { timeout: 120_000 })
      await expect(board).not.toHaveAttribute('data-city', 'LIS', { timeout: 60_000 })
      await expect(board).toHaveAttribute('data-docked', 'false')
      const city = (await board.getAttribute('data-city')) ?? ''
      // one voice: the quest line's step is the sail step, and it names the city Trade opened on
      const quest = page.getByTestId('quest-title')
      await expect(page.getByTestId('quest-count')).toHaveText('Quest 2/9', { timeout: 60_000 })
      await expect(quest).toHaveText(/^Sail your first cargo to \S/)
      await expect(quest).toHaveAttribute('data-city', city)
      const bill = page.getByTestId('good-detail')
      await expect(bill).toBeVisible({ timeout: 60_000 })
      await expect(bill).toHaveAttribute('data-side', 'sell')
      await expect(bill).toHaveAttribute('data-city', city)
      const code = (await bill.getAttribute('data-good')) ?? ''
      expect(code).not.toBe('')
      // the good is aboard (her hold is the Sell face's rows)
      const row = face.locator(`[data-testid="trade-good"][data-good="${code}"]`)
      expect(Number(await row.getAttribute('data-units'))).toBeGreaterThan(0)
      const act = page.getByTestId('trade-act')
      await expect(act).toHaveAttribute('data-act', 'sail-sell')
      await expect(act).toHaveText('Sail & sell', { timeout: 60_000 })
      await expect(act).toBeEnabled()
      await expect(page.locator('body')).not.toContainText('E_')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
      await page.screenshot({ path: info.outputPath('1-opens-on-sale.png') })

      // one press sends her; she lands and sells it; her purse ends above her start
      const toast = page.getByTestId('trade-toast').filter({ hasText: /^Sailing to/ }).waitFor({ state: 'visible', timeout: 60_000 })
      await act.click()
      await toast
      await arrivalCard(page, `her first cargo at ${glass.width}×${glass.height}`)
      await expect(page.getByTestId('arrival-sale').first()).toContainText(/^Sold \d/)
      await page.screenshot({ path: info.outputPath('2-sold.png') })
      await expect.poll(() => purse(page), { timeout: 120_000 }).toBeGreaterThan(START)
      // sailed: the step is done by the server's fact, whichever button sent her
      await expect(quest).toHaveText('Read the prices', { timeout: 60_000 })
      console.log(`first cargo: ${code} for ${paid}, sold at ${city}: purse ${await purse(page)}`)

      // once: a reload does not hand Trade a sale again (her hold is empty, and the device has opened on it): the city in hand is hers
      await page.goto('command')
      await ready(page)
      await expect(page.getByTestId('desk-trade').getByTestId('trade-board')).toHaveAttribute('data-docked', 'true', { timeout: 60_000 })
    })

    test('dark, as shipped: Trade opens on Buy at Lisbon with her hold empty and her whole purse', async ({ page, request, baseURL }) => {
      test.setTimeout(300_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await page.goto('command')
      await ready(page)
      await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'buy', { timeout: 60_000 })
      await expect(page.getByTestId('desk-trade').getByTestId('trade-board')).toHaveAttribute('data-city', 'LIS', { timeout: 60_000 })
      expect(await purse(page)).toBe(START)
    })
  })
}
