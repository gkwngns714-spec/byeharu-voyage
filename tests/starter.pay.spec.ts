import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { buyHere, sailAndSell } from './deskMap.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE STARTER STEPS ARE PAID WITH THEIR LINE HIDDEN (migration 0476; UX plan 2026-12-15, slice B5; src/app/useStarterPay.ts)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// `world.first_voyages` pays a met step when it is read, and nothing else does. The first-voyage line left Trade with the launch list
// (`levels`), and its read with it, so no step was paid. The shell asks it now.
//   P1  a new company completes a step by playing (a trade profit): her purse grows by the step's pay, once;
//   P2  the top bar's reward strip says it, once; no first-voyage line is drawn anywhere;
//   P3  a reload asks again and pays nothing more;
//   D1  dark, as shipped: asked once, and never again when her purse moves.
// The world is the shipped one with the switch lit and the chain cut to the one step a short trip meets (the read, the pay and the guard
// are the server's own, untouched). THE PROFIT IS THE SERVER'S OWN, NOT THE MARKET'S LUCK: her first cargo is lit as production founds her
// (0569; the week's prices stand, 0572), so she starts with a good aboard and the quest line names the city it sells at for more than she
// paid (tests/first.cargo.spec.ts). Two near cities' prices compared by the spec were under a profit on two runs of two (2026-12-18).
// Never on production: the read writes.

const PAY = 2_000
const LIT = `
  update public.world_config set value = 'true'::jsonb where key in ('first_voyages_enabled', 'first_cargo_enabled', 'week_prices_enabled');
  update public.world_config set value = '[{"code":"profit","need":1,"ducats":${PAY},"reputation":20},{"code":"hull","need":9,"ducats":5000,"reputation":50}]'::jsonb where key = 'first_voyages_steps';`

/** In the page: every figure her purse has shown, in order; every reward strip drawn; every ask of the read. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __purse: number[]; __paid: string[]; __asks: number }
    w.__purse = []
    w.__paid = []
    w.__asks = 0
    const debug = console.debug.bind(console)
    console.debug = (...args: unknown[]) => {
      if (args[0] === '[rpc]' && typeof args[1] === 'string' && args[1].startsWith('world.first_voyages')) w.__asks++
      debug(...args)
    }
    let drawn: Element | null = null
    setInterval(() => {
      const text = document.querySelector('[data-testid="purse"]')?.textContent ?? ''
      const n = Number(text.replace(/[^\d]/g, ''))
      if (/\d/.test(text) && w.__purse.at(-1) !== n) w.__purse.push(n)
      const strip = document.querySelector('[data-testid="starter-paid"]')
      if (strip && strip !== drawn) w.__paid.push((strip.textContent ?? '').trim())
      drawn = strip
    }, 50)
  })
}
const seen = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __purse: number[]; __paid: string[]; __asks: number }
    return { purse: w.__purse, paid: w.__paid, asks: w.__asks }
  })
const purse = async (page: Page) => Number((await page.getByTestId('purse').first().innerText()).replace(/[^\d]/g, ''))

for (const glass of [
  { width: 390, height: 844, on: 'Trade' },
  { width: 1440, height: 900, on: 'HQ' },
] as const) {
  test.describe(`starter steps at ${glass.width}×${glass.height}`, () => {
    test.use({ locale: 'en-US', viewport: { width: glass.width, height: glass.height } })

    test(`a step met by a profitable trip is paid once and said on the top bar, landing on ${glass.on}`, async ({ page, request, baseURL }, info) => {
      test.setTimeout(LANDING_TEST_TIMEOUT_MS)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await watch(page)
      await serveWorldImage(page, await patchedWorldImage('starter-steps-cargo', async (pg) => void (await pg.exec(LIT))))
      await page.goto('command')
      await ready(page)
      await expect.poll(async () => (await seen(page)).asks, { message: 'the read is not asked', timeout: 60_000 }).toBeGreaterThan(0)

      // her first cargo is aboard, bought out of her purse: a purchase alone is no profit, and nothing is paid
      const line = page.getByTestId('sell-line')
      await expect(line).toHaveCount(1, { timeout: 120_000 })
      const code = (await line.getAttribute('data-good'))!
      const quest = page.getByTestId('quest-title')
      await expect(quest).toHaveText(/^Sail your first cargo to \S/, { timeout: 60_000 })
      const city = (await quest.getAttribute('data-city')) ?? ''
      expect(city, 'the quest line names no city for her cargo').not.toBe('')
      await page.waitForTimeout(3_000)
      expect((await seen(page)).paid, 'a step was paid before it was met').toEqual([])

      await sailAndSell(page, code, city)
      // P1, P2: the strip says the pay, and the purse grew by it, in one step of its own. The arrival card comes first on both pages, and
      // since 2026-12-27 it waits for a press while her fleet lies idle (src/app/arrivalWaits.ts); the strip is held until it is closed.
      const strip = page.getByTestId('starter-paid')
      if (glass.on === 'HQ') await page.getByTestId('nav-cell-/city').click()
      await arrivalCard(page, `${code} to ${city}`)
      await expect(strip, 'the pay is said over the arrival card').toHaveCount(0)
      await page.getByTestId('arrival-close').click()
      await expect(strip, `${code} to ${city}: no pay said on ${glass.on}`).toBeVisible({ timeout: 60_000 })
      // the coins, and what they were for (the served `just`): it said "Done +2,000" and no more until 2026-12-27
      await expect(strip).toContainText(`Starter reward +${PAY.toLocaleString('en-US')}`)
      await expect(strip.getByTestId('starter-paid-for')).toHaveText('Trade profit')
      await page.screenshot({ path: info.outputPath(`starter-paid-${glass.width}.png`) })
      await expect(strip).toHaveCount(0, { timeout: 60_000 })
      await page.waitForTimeout(3_000)
      const after = await seen(page)
      console.log(`starter @${glass.width}: purse ${after.purse.join(' → ')}; said ${after.paid.join(' · ')}; asked ${after.asks}`)
      const steps = after.purse.slice(1).map((n, i) => n - after.purse[i])
      expect(steps.filter((d) => d === PAY), 'the purse did not grow by the pay, once').toHaveLength(1)
      expect(after.paid, 'the pay was said more than once').toHaveLength(1)
      for (const id of ['first-voyage', 'goal-card']) await expect(page.getByTestId(id), id).toHaveCount(0)

      // P3: asked again, nothing more
      const had = await purse(page)
      await page.reload()
      await ready(page)
      await expect.poll(async () => (await seen(page)).asks, { timeout: 60_000 }).toBeGreaterThan(0)
      await page.waitForTimeout(5_000)
      expect(await purse(page), 'a second read paid again').toBe(had)
      expect((await seen(page)).paid).toEqual([])
    })
  })
}

test.describe('dark, as shipped', () => {
  test.use({ locale: 'en-US', viewport: { width: 390, height: 844 } })
  test('asked once, and not again when her purse moves', async ({ page, request, baseURL }) => {
    test.setTimeout(420_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await watch(page)
    await page.goto('command')
    await ready(page)
    const first = page.locator('[data-testid="trade-good"][data-buy]').first()
    await expect(first).toBeVisible({ timeout: 120_000 })
    await buyHere(page, (await first.getAttribute('data-good'))!, 1)
    await page.waitForTimeout(5_000)
    const s = await seen(page)
    expect(s.asks).toBe(1)
    expect(s.paid).toEqual([])
  })
})
