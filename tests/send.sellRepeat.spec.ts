import { test, expect } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { mapAtRest } from './sendTray.fixture'
import { cityRefuses } from '../src/domain/route/weekPlan'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE SEND TRAY SELLS WHAT THE SERVER SELLS, AND REPEAT ALWAYS STANDS (launch audit 2026-12-21)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// THE SERVER'S RULE (cmd.do_sell): a city refuses a good only by its culture (public.culture_refuses). Every harbour keeps a market
// row for every good, so a good its price list does not name (world.port_prices: what the city sells, what she carries now, what she
// pinned) is sold there all the same. The tray read a missing row of a live list as "Not bought here", so the plan every new player
// makes, "buy here, sell at the next stop", left its sale out (and with it Planned and Repeat).
// In the browser (the shipped world, seen prices and standing jobs lit; a fresh company, one barca at Lisbon), at 390 and 1440:
//   S1  a load bought at Lisbon that Porto's list does not name is SOLD at Porto: "Sell all" on its row, its chip "No price", never
//       "Not bought here"; the sale is counted as unpriced;
//       what the load costs is said on the status line;
//   S2  Repeat stands in the tray for any plan (quest "Sail a route twice: turn Repeat on" has its press): on over a plan the server
//       cannot run again, the status line says what Repeat takes and Sail waits; on over one good bought and sold, Sail is ready.

test.use({ locale: 'en-US' })

const SEEN_LIT = `update public.world_config set value = 'true'::jsonb where key = 'seen_prices_enabled';`
/** She is founded with 30 wine aboard: a hold part full, for Max. */
const PART_FULL = `${SEEN_LIT}
  create function public.spec_part_cargo() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    update public.ships set cargo = '{"wine": 30}'::jsonb, cargo_basis = '{"wine": 10}'::jsonb where id = new.id;
    return null;
  end $$;
  create trigger spec_part_cargo after insert on public.ships for each row when (new.is_flagship) execute function public.spec_part_cargo();`
const NEEDS = 'Repeat: buy one good, sell it at a later stop'

test('a city refuses a good by its culture only: no culture, no mask or another culture is not a refusal', () => {
  expect(cityRefuses('islamic', ['islamic'])).toBe(true)
  expect(cityRefuses('iberian', ['islamic'])).toBe(false)
  expect(cityRefuses('iberian', [])).toBe(false)
  expect(cityRefuses('iberian', undefined)).toBe(false)
  expect(cityRefuses(undefined, ['islamic'])).toBe(false)
})

for (const glass of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
])
  test(`Send @${glass.width}: a load Porto's list does not name is sold there, and Repeat stands for any plan`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(glass)
    await serveHqLit(page, { jobs: true, also: { name: 'seen', sql: SEEN_LIT } })
    await page.goto('city')
    await ready(page)
    await page.getByTestId('hq-route-plan').first().click({ timeout: WORLD_BOOT_MS })
    const tray = page.getByTestId('send-sheet')
    await expect(tray).toBeVisible({ timeout: 120_000 })
    await mapAtRest(page)
    const shots = process.env.HQ_SHOTS
    const status = tray.getByTestId('send-status')
    const sail = tray.getByTestId('map-send-ratio-send')
    const repeat = tray.getByTestId('week-repeat')

    // S2: REPEAT STANDS BEFORE ANY STOP. On, with nothing to run again, the line says what it takes and Sail waits
    await expect(repeat, 'Repeat is not in the tray').toBeVisible()
    await repeat.click()
    await expect(repeat).toHaveAttribute('aria-checked', 'true')
    await expect(status).toHaveText(NEEDS)
    await expect(sail).toBeDisabled()
    await repeat.click()
    await expect(repeat).toHaveAttribute('aria-checked', 'false')
    await expect(status).not.toHaveText(NEEDS)

    // a stop: Porto, by its name; what its list names is read off its own face
    await tray.getByTestId('send-add').click()
    await tray.getByTestId('send-city-find').fill('Porto')
    await tray.getByTestId('send-city-row').first().click()
    await expect(tray.getByTestId('week-stop')).toHaveCount(2)
    const porto = tray.getByTestId('week-stop').last()
    await porto.click()
    await expect(tray.getByTestId('week-stop-buy'), "Porto's prices never answered").toBeVisible({ timeout: 60_000 })
    const codes = (root: typeof tray, prefix: string) =>
      root.locator(`[data-testid^="${prefix}"]`).evaluateAll((els, p) => els.map((e) => e.getAttribute('data-testid')!.slice((p as string).length)), prefix)
    const named = new Set([...(await codes(tray, 'week-buy-')), ...(await codes(tray, 'week-sell-'))])
    await tray.getByTestId('send-face-back').click()

    // S1: a load of the first good of Lisbon's that Porto's list does not name
    await tray.getByTestId('week-stop').first().click()
    const buys = tray.locator('[data-testid^="week-buy-"]')
    await expect(buys.first()).toBeVisible({ timeout: 60_000 })
    const good = (await codes(tray, 'week-buy-')).find((g) => !named.has(g))
    expect(good, "every good Lisbon sells is on Porto's list: nothing to prove here").toBeTruthy()
    await tray.getByTestId(`week-buy-${good}`).locator('button', { hasText: '½' }).click({ timeout: 30_000 })
    await tray.getByTestId('send-face-back').click()
    await expect(tray.getByTestId('week-figures')).not.toHaveAttribute('data-cost', '0')
    // what the load costs is said (the status line, while nothing stands in her way)
    const cost = Number(await tray.getByTestId('week-figures').getAttribute('data-cost'))
    await expect(status).toHaveText(`Cost ${cost.toLocaleString('en-US')}`)
    await expect(porto, 'the load is not sold at Porto').toContainText('Sell all')
    if (shots) await page.screenshot({ path: `${shots}/send-sold-unlisted-${glass.width}.png` })
    await porto.click()
    const chip = tray.getByTestId(`week-sell-${good}`)
    await expect(chip, 'no Sell chip for the load').toBeVisible()
    await expect(chip).toHaveAttribute('aria-pressed', 'true')
    await expect(chip).toContainText('No price')
    await expect(tray.getByTestId('send-face')).not.toContainText('Not bought here')
    if (shots) await page.screenshot({ path: `${shots}/send-porto-lines-${glass.width}.png` })
    // only the load is sold there, so the plan is one the server runs again (what she carried in is kept aboard)
    for (const other of (await codes(tray, 'week-sell-')).filter((g) => g !== good)) {
      const c = tray.getByTestId(`week-sell-${other}`)
      if ((await c.getAttribute('aria-pressed')) === 'true') await c.click()
    }
    await tray.getByTestId('send-face-back').click()
    await expect(tray.getByTestId('send-stops')).toContainText('1 sale unpriced')

    // S2: one good bought and sold: Repeat on, and Sail is ready
    await repeat.click()
    await expect(repeat).toHaveAttribute('aria-checked', 'true')
    await expect(sail).toBeEnabled({ timeout: 120_000 })
    await expect(status).not.toHaveText(NEEDS)
    // a second good bought is no plan the server runs again: the line says what Repeat takes, and Sail waits
    await tray.getByTestId('week-stop').first().click()
    const second = (await codes(tray, 'week-buy-')).find((g) => g !== good)!
    await tray.getByTestId(`week-buy-${second}`).locator('button', { hasText: '¼' }).click({ timeout: 30_000 })
    await tray.getByTestId('send-face-back').click()
    await expect(status).toHaveText(NEEDS)
    await expect(status).toHaveAttribute('data-why', '')
    await expect(sail).toBeDisabled()
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1), 'the page scrolls sideways').toBe(false)
    if (shots) await page.screenshot({ path: `${shots}/send-repeat-needs-${glass.width}.png` })
    // off, the same plan sails once
    await repeat.click()
    await expect(status).not.toHaveText(NEEDS)
    await expect(sail).toBeEnabled({ timeout: 120_000 })
    await page.goBack()
    await expect(tray).toHaveCount(0)
  })

test('Max with cargo aboard is the room that was left: Repeat keeps its units, not "all"', async ({ page, request, baseURL }) => {
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await page.setViewportSize({ width: 390, height: 844 })
  await serveHqLit(page, { jobs: true, also: { name: 'part-full', sql: PART_FULL } })
  await page.goto('city')
  await ready(page)
  await page.getByTestId('hq-route-plan').first().click({ timeout: WORLD_BOOT_MS })
  const tray = page.getByTestId('send-sheet')
  await expect(tray).toBeVisible({ timeout: 120_000 })
  await mapAtRest(page)
  await tray.getByTestId('send-add').click()
  await tray.getByTestId('send-city-find').fill('Porto')
  await tray.getByTestId('send-city-row').first().click()
  const [quay, porto] = [tray.getByTestId('week-stop').first(), tray.getByTestId('week-stop').last()]
  const max = async () => {
    await quay.click()
    const buy = tray.locator('[data-testid^="week-buy-"]').first()
    await buy.locator('button', { hasText: /^(Max|All)$/ }).first().click({ timeout: 60_000 })
    const units = Number(await buy.locator('[data-value]').first().getAttribute('data-value'))
    return units
  }
  const figures = tray.getByTestId('week-figures')
  // the wine stays aboard at Porto: Max is the room beside it
  const part = await max()
  await tray.getByTestId('send-face-back').click()
  await porto.click()
  await tray.getByTestId('week-sell-wine').click()
  await tray.getByTestId('send-face-back').click()
  await expect(figures).toHaveAttribute('data-repeat', String(part))
  expect(part).toBeGreaterThan(0)
})
