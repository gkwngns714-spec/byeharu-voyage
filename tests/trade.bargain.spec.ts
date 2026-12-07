/// <reference types="node" />
import { test, expect, type Page } from '@playwright/test'
import { readdirSync } from 'node:fs'
import { ready, reachable } from './appReady.fixture'
import { openGood, toFace } from './deskMap.fixture'
import { corpWorld } from './corpWorld.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// THE BARGAIN, THE PURCHASE TAX, THE PREMIUM SALE AND A FRESH RUN'S RATE, DRIVEN (0506, 0507, 0517; the owner, 2026-11-25). Each registered
// only where its migration is in the chain (no skip: CI's floor counts every registered test). The dice and the premium good's city are the
// world's own rows, set here; nothing in the product is told.

const OUT = process.env.BARGAIN_SHOTS ?? 'test-results/bargain'
const has = (re: RegExp) => readdirSync('supabase/migrations').some((f) => re.test(f))
const when = (on: boolean) => (on ? test : () => undefined) as typeof test
const testBargain = when(has(/_ten_bargains/) && has(/_a_tax_when_buying/))
const testPremium = when(has(/_premium_goods/))
const testRun = when(has(/_jobs_never_lose/))
const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const
const PURSES = `insert into public.port_treasury (port_id, ducats) select p.id, 50000000 from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do update set ducats = 50000000;`
const on = (...keys: string[]) => `update public.world_config set value = 'true'::jsonb where key in (${keys.map((k) => `'${k}'`).join(', ')});`

/** The bargain and the tax lit; `odds`: the chance of every try. */
const bargainWorld = (odds: 0 | 1) =>
  patchedWorldImage(`bargain-${odds}`, async (pg) => {
    await pg.exec(`${on('bargain_total_enabled', 'buy_tax_enabled', 'city_treasury_enabled')} ${PURSES}
      update public.world_config set value = '${odds}'::jsonb where key in ('bargain_p1_base', 'bargain_p1_max');
      update public.world_config set value = '1'::jsonb where key = 'bargain_decay';`)
  })
/** Attar of Roses is Lisbon's own premium good, and a new company has what makes one in its shed there. */
const premiumWorld = () =>
  patchedWorldImage('premium-lis', async (pg) => {
    await pg.exec(`${on('premium_goods_enabled', 'city_treasury_enabled', 'economy_closed', 'storage_enabled')} ${PURSES}
      update public.goods set premium_port_id = null where premium_port_id = (select id from public.ports where code = 'LIS');
      update public.goods set premium_port_id = (select id from public.ports where code = 'LIS') where code = 'attar-of-roses';
      create function public.spec_shed() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
      begin
        insert into public.player_storage (player_id, port_id, good_id, qty, basis)
        select new.player_id, p.id, g.id, 12, 10 from public.ports p, public.goods g where p.code = 'LIS' and g.code in ('rose', 'tallow', 'fresh-water')
          and not exists (select 1 from public.player_storage s where s.player_id = new.player_id and s.good_id = g.id);
        return null;
      end $f$;
      create trigger spec_shed after insert on public.fleets for each row execute function public.spec_shed();`)
  })

const figure = (s: string) => Number(s.replace(/[^0-9.\-−]/g, '').replace('−', '-'))
const total = async (page: Page) => figure((await page.getByTestId('good-detail-total').innerText()).split('\n')[1] ?? '')

/** What a sale pays: the hold's bill, "You get" (owner row 406, Leg 1: where she lies her hold is sold from the Sell face). */
const sells = async (page: Page) => figure(await page.getByTestId('sell-bill-total').locator('[data-figure]').innerText())

/** THE PLAIN BUY WHERE SHE LIES (2026-12-03, the port renewal): a good's bill. A good whose best sale pays opens on its trip (Buy & sell);
 *  a good whose row names no paying sale is taken first, else the bill's Buy chip turns the trip into the docked buy (the bargain, the tax). */
async function openBuy(page: Page, units: string) {
  await page.goto('command')
  await ready(page)
  const face = page.getByTestId('desk-trade')
  const board = face.getByTestId('trade-board')
  await expect(board.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 120_000 })
  await page.waitForTimeout(3_000)
  const plain = board.locator('[data-testid="trade-good"][data-buy]:not(:has([data-testid="trade-good-sale"] .text-success))')
  const good = (await plain.count()) > 0 ? plain.first() : board.locator('[data-testid="trade-good"][data-buy]').first()
  const code = (await good.getAttribute('data-good'))!
  await openGood(face, code, 'buy')
  // a good whose best sale pays opens on its trip; the first line of its Details is the plain buy where she lies (the bargain is its own)
  await expect(page.getByTestId('trade-act')).toBeVisible({ timeout: 60_000 })
  if ((await page.getByTestId('trade-act').getAttribute('data-act')) !== 'buy') {
    await page.getByTestId('bill-more').click()
    await page.locator('[data-testid="bill-mode"] [data-side="plain"]').click()
  }
  await expect(page.getByTestId('trade-act'), 'the bill is not the plain buy where she lies (a trip opened)').toHaveAttribute('data-act', 'buy')
  const box = page.getByTestId('good-detail').getByTestId('stepper-figure')
  await box.fill(units)
  await box.press('Enter')
  await expect(page.getByTestId('trade-act')).toBeEnabled({ timeout: 60_000 })
  await page.waitForTimeout(1500)
  return { code, card: board.locator(`[data-testid="trade-good"][data-good="${code}"]`) }
}

/** The same good on the Sell face (her hold, where she lies): its line opened, so its count and its bargain stand under it. */
const openSell = async (page: Page, code: string) => {
  await toFace(page.getByTestId('desk-trade'), 'sell')
  const line = page.locator(`[data-testid="sell-line"][data-good="${code}"]`)
  await expect(line).toBeVisible({ timeout: 60_000 })
  if ((await line.getByTestId('sell-line-amount').count()) === 0) await line.getByTestId('sell-line-open').click()
  await expect(line.getByTestId('sell-line-amount')).toBeVisible()
  return line
}

for (const size of SIZES) {
  testBargain(`a won bargain lowers the buy and raises the sale @${size.width}`, async ({ page, request, baseURL }) => {
    test.setTimeout(400_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await bargainWorld(1))
    await page.setViewportSize(size)
    const { code } = await openBuy(page, '20')
    const press = page.getByTestId('bargain-press')
    // 44 px, with the tax inside the cost; the bill is in the page (2026-12-03), so it is brought onto the glass first
    await press.scrollIntoViewIfNeeded()
    await expect(press).toBeInViewport({ ratio: 1 })
    expect((await press.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await expect(page.getByTestId('trade-tray-qty')).toBeInViewport()
    await expect(page.getByTestId('buy-tax')).toHaveText(/^Tax\s*[\d,.]+/)
    await page.screenshot({ path: `${OUT}/${size.width}-buy.png` })
    const plain = await total(page)
    const where = (await page.getByTestId('trade-act').boundingBox())!
    await press.click()
    await expect(page.getByTestId('bargain-held')).toHaveText('Won · 5% off', { timeout: 60_000 })
    await expect.poll(() => total(page), { timeout: 60_000 }).toBeLessThan(plain)
    expect(Math.abs((await total(page)) / plain - 0.95)).toBeLessThan(0.01)
    expect(await page.getByTestId('trade-act').boundingBox(), 'a won try moved the button').toEqual(where)
    await page.screenshot({ path: `${OUT}/${size.width}-buy-won.png` })
    await page.getByTestId('trade-act').click()
    await expect(page.getByTestId('trade-toast')).toBeVisible({ timeout: 60_000 })

    // THE SELL SIDE, the other good of the board's: the same day's row of this good is the buy's (the server says so)
    await openSell(page, code)
    await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'sell')
    await press.scrollIntoViewIfNeeded()
    await expect(press).toBeInViewport({ ratio: 1 })
    await page.waitForTimeout(1500)
    await press.click()
    await expect(page.getByTestId('bargain-said')).toHaveAttribute('data-tone', 'refused', { timeout: 60_000 })
    expect((await page.getByTestId('bargain-said').innerText()).trim(), 'a refusal is not in words').toMatch(/^[A-Z].+/)
    if (size.width === 390) expect((await page.getByTestId('bargain-said').boundingBox())!.height, 'the refusal takes more than two lines').toBeLessThanOrEqual(40)
    await page.screenshot({ path: `${OUT}/${size.width}-sell-same-day.png` })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })

  testBargain(`a sale bargained up; a sale at a loss reads as a loss @${size.width}`, async ({ page, request, baseURL }) => {
    test.setTimeout(400_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await bargainWorld(1))
    await page.setViewportSize(size)
    const { code } = await openBuy(page, '20')
    await page.getByTestId('trade-act').click()
    await expect(page.getByTestId('trade-toast')).toBeVisible({ timeout: 60_000 })
    await openSell(page, code)
    await expect(page.getByTestId('sell-bill-profit')).toContainText(/\d/, { timeout: 60_000 })
    await page.waitForTimeout(1500)
    const plain = await sells(page)
    // bought and sold at once she loses: the sheet's figure is that loss, with its sign and its colour
    // (2026-12-07) the sale's own figure is the hold's bill's Profit / Loss line
    const last = page.getByTestId('sell-bill-profit')
    await expect(last).toContainText('Loss')
    await expect(last).toContainText(/−\d/)
    await expect(last, 'a plus sign stands on a loss').not.toContainText('+')
    await page.screenshot({ path: `${OUT}/${size.width}-sell-loss.png` })
    await page.getByTestId('bargain-press').click()
    await expect(page.getByTestId('bargain-held')).toHaveText('Won · 5% more', { timeout: 60_000 })
    await expect.poll(() => sells(page), { timeout: 60_000 }).toBeGreaterThan(plain)
    await page.screenshot({ path: `${OUT}/${size.width}-sell-won.png` })
    await expect(page.getByTestId('sell-go')).toBeEnabled({ timeout: 60_000 })
    await page.getByTestId('sell-go').click()
    await expect(page.getByTestId('trade-toast')).toContainText(/^Sold 20 /, { timeout: 60_000 })
  })

  testPremium(`a premium good is made in the Forge and sold at its city @${size.width}`, async ({ page, request, baseURL }) => {
    test.setTimeout(400_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await premiumWorld())
    await page.setViewportSize(size)
    await page.goto('city')
    await ready(page)
    await page.getByTestId('city-building-production').click()
    await page.getByTestId('port-production').waitFor()
    const tab = (name: string) => page.getByTestId('port-production').getByRole('tab', { name, exact: true })
    if ((await tab('Recipes').count()) > 0) await tab('Recipes').click()
    await page.getByTestId('forge-product-attar-of-roses').click()
    const tray = page.getByTestId('forge-tray')
    await expect(tray.getByTestId('premium-city')).toContainText('Lisbon')
    await expect(tray.getByTestId('premium-pays')).toContainText('make it first')
    await page.screenshot({ path: `${OUT}/${size.width}-premium-before.png` })
    await tray.getByTestId('forge-make-attar-of-roses').click()
    await expect(tray).toHaveCount(0, { timeout: 60_000 })
    const take = page.getByTestId('production-recipes').getByRole('button', { name: /^Take on board/ }).first()
    await expect(take).toBeVisible({ timeout: 60_000 })
    await page.getByTestId('forge-product-attar-of-roses').click()
    await expect(tray.getByTestId('premium-pays')).toContainText('1 left', { timeout: 60_000 })
    await page.screenshot({ path: `${OUT}/${size.width}-premium-made.png` })
    await tray.getByTestId('tray-close').click()
    await take.click()
    await page.getByRole('button', { name: 'Take 1 unit on board', exact: true }).click()
    await page.waitForTimeout(2500)
    await page.screenshot({ path: `${OUT}/${size.width}-premium-aboard.png` })
    await page.goto('command')
    await ready(page)
    // a good the city does not sell is not on Buy: it is a line of her hold, on Sell
    const line = await openSell(page, 'attar-of-roses')
    const go = page.getByTestId('sell-go')
    await expect(go).toBeEnabled({ timeout: 60_000 })
    // the sale's served figure is its dry run, which lands before the press is ready
    await expect(page.getByTestId('sell-bill-total').locator('[data-figure]'), 'the sale was never quoted').toHaveText(/\d/, { timeout: 60_000 })
    const got = await sells(page)
    // the city's plain bid a unit: the line's own (the market's row)
    const normal = Number(await line.getAttribute('data-each'))
    await page.screenshot({ path: `${OUT}/${size.width}-premium-sell.png` })
    console.log(`premium @${size.width}: one unit, price ${normal}, total ${got}`)
    await go.click()
    await expect(page.getByTestId('trade-toast')).toContainText(/^Sold 1 /, { timeout: 60_000 })
    expect(got, 'the city did not pay a premium').toBeGreaterThan(normal * 2.5)
  })

  testRun(`a fresh run's company says Measuring, not a loss an hour @${size.width}`, async ({ page, request, baseURL }) => {
    test.setTimeout(500_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await corpWorld({ courses: true, home: true }))
    await page.setViewportSize(size)
    await page.goto('city')
    await ready(page)
    const hers = page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()
    await hers.click({ position: { x: 30, y: 24 }, timeout: 300_000 })
    const sheet = page.getByTestId('hq-sheet-assign')
    await expect(sheet.getByTestId('corp-assign-run').first().or(sheet.getByTestId('corp-assign-losses')).first()).toBeVisible({ timeout: 180_000 })
    if ((await sheet.getByTestId('corp-assign-run').count()) === 0) await sheet.getByTestId('corp-assign-losses').click()
    await sheet.getByTestId('corp-assign-run').first().click()
    await sheet.getByTestId('corp-assign-go').click()
    await expect(sheet).toHaveCount(0, { timeout: 120_000 })
    await expect(page.getByTestId('hq-rate-figure')).toHaveText(/Measuring/, { timeout: 120_000 })
    await page.screenshot({ path: `${OUT}/${size.width}-measuring.png` })
  })
}
