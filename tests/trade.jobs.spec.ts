import { test, expect, type Page } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { hiddenAtLaunch } from './launchList.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
// SHIP JOBS: TRADE'S THIRD FACE (the worthy plan 2026-12-27, slice 2; migration 0598; src/app/launchList.ts `shipJobs`)
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
//
// A city wants a cargo, pays the sale and a bonus, and the offer has a clock. Trade has a third face, Jobs, for the city in hand:
// one row a job (the good, how many, the time left, what the whole lot pays). The row does not say where to buy (owner row 411).
// What happens with part of a lot and after the clock is said before she commits: a line under the faces and two rows of the tray.
// Where her fleet lies with the good on board, Deliver is one press: on the job's row, and on the Sell face over her hold.
//
// THE WORLD is production's (seen prices, the week's list, the week's fall at half share 1, fleet jobs, the map squares and the hold
// jobs lit). She is founded at Lisbon with 60 cardamom and 30 wine on board, and Lisbon has one job standing for 40 cardamom, written
// as public.hold_request_post writes a row (the dice of the day decide what Lisbon would ask for by itself: a spec cannot wait for
// cardamom). The figures read are the server's: a row's "Pays" is world.contracts' total; where she lies with the good on board the
// row says "You get", the delivery's own dry run, and the delivery moves her purse by exactly that.
// 390 and 1280.

hiddenAtLaunch('shipJobs')

test.use({ locale: 'en-US' })

const WORLD = `
  update public.world_config set value = 'true'::jsonb
   where key in ('seen_prices_enabled', 'week_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled', 'map_squares_on', 'hold_requests_enabled');
  update public.world_config set value = to_jsonb(1) where key = 'price_fall_half_share';
  select public.week_turn(now());
  create function public.spec_job_scene() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
  declare
    v_port uuid := (select p.id from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR');
    v_good uuid := (select g.id from public.goods g where g.code = 'cardamom');
    v_mid  numeric;
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    update public.ships set cargo = '{"cardamom": 60, "wine": 30}'::jsonb, cargo_basis = '{"cardamom": 100, "wine": 10}'::jsonb where id = new.id;
    select round(q.mid, 2) into v_mid from world.price(v_port, v_good) q;
    insert into public.trade_contracts
      (port_id, good_id, posted_day, seq, qty, premium_pct, mid_at_post, premium_per_unit, premium_ducats, expires_day, status, escrow, size)
    values
      (v_port, v_good, world.game_day(), 101, 40, 0.15, v_mid, round(v_mid * 0.15, 2), ceil(round(v_mid * 0.15, 2) * 40), world.game_day() + 2, 'open', 0, 'hold')
    on conflict do nothing;
    return null;
  end $$;
  create trigger spec_job_scene after insert on public.ships for each row when (new.is_flagship) execute function public.spec_job_scene();
`
const coins = (s: string) => Number(s.replace(/[^\d.-]/g, ''))
const shot = async (page: Page, name: string) => {
  if (!process.env.HQ_SHOTS) return
  await page.waitForTimeout(700) // a tray's slide has ended
  await page.screenshot({ path: `${process.env.HQ_SHOTS}/${name}.png` })
}
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)

for (const glass of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
])
  test(`Jobs @${glass.width}: a city's job on Trade, its rules said before she commits, and Deliver in one press where she lies`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(glass)
    await serveWorldImage(page, await patchedWorldImage('ship-jobs', async (pg) => void (await pg.exec(WORLD))))
    await page.goto('command')
    await ready(page)
    const tabs = page.getByTestId('trade-face')
    await expect(tabs).toHaveAttribute('data-face', 'sell', { timeout: 120_000 })
    const home = (await page.getByTestId('trade-board').getAttribute('data-city'))!
    await expect(page.getByTestId('sell-line')).toHaveCount(2, { timeout: 60_000 })

    // ── SELL, WHERE SHE LIES: the job for what she carries stands over her hold, with its one press ──
    const strip = page.locator('[data-testid="job-here"][data-good="cardamom"]')
    await expect(strip).toBeVisible({ timeout: 90_000 })
    await expect(strip).toContainText('Lisbon wants 40 Cardamom')
    await expect(strip.getByTestId('job-here-deliver')).toBeEnabled()
    await expect(strip, 'the strip never said what she would get').toHaveAttribute('data-get', /\d/, { timeout: 60_000 })
    await expect(strip).toContainText('You get')
    expect(await sideways(page), 'Sell scrolls sideways').toBe(false)
    await shot(page, `ship-jobs-sell-${glass.width}`)

    // ── JOBS: the third face ──
    await tabs.getByRole('tab', { name: 'Jobs', exact: true }).click()
    await expect(tabs).toHaveAttribute('data-face', 'jobs')
    const face = page.getByTestId('jobs-face')
    await expect(face).toHaveAttribute('data-city', home)
    // what happens with part of a lot and late, before she commits
    await expect(face.getByTestId('jobs-rules')).toHaveText('Paid on delivery. Part is paid as part. Late: no bonus.')
    const row = face.locator('[data-testid="job-row"][data-good="cardamom"]')
    await expect(row).toBeVisible({ timeout: 60_000 })
    await expect(row).toHaveAttribute('data-units', '40')
    await expect(row).toContainText('40 wanted')
    await expect(row.getByTestId('job-left')).toHaveText(/^\d+h( \d+m)? left$/)
    const pays = Number(await row.getAttribute('data-total'))
    expect(pays, 'the job says no pay').toBeGreaterThan(0)
    // where she lies with the good on board the row says what HER purse would get for what she carries (the delivery's own dry run,
    // after the sale's tax, wages and dock fee): "You get", never over the city's figure for the lot
    const cell = row.getByTestId('job-pays')
    await expect(cell, 'the dry run of her delivery never answered').toHaveAttribute('data-get', /\d/, { timeout: 60_000 })
    const get = Number(await cell.getAttribute('data-get'))
    await expect(cell).toContainText('You get')
    expect(coins(await cell.locator('b').innerText())).toBe(get)
    expect(get, `she would get ${get} of a lot that pays ${pays}`).toBeLessThanOrEqual(pays)
    // the other job of the city (not hers to deliver) says the city's figure, "Pays"
    const others = face.locator('[data-testid="job-row"]:not([data-good="cardamom"])')
    if ((await others.count()) > 0) await expect(others.first().getByTestId('job-pays')).toContainText('Pays')
    // at most two a city, and the row never says where to buy
    expect(await face.getByTestId('job-row').count()).toBeLessThanOrEqual(2)
    await expect(page.getByTestId('request-from')).toHaveCount(0)
    expect(await face.innerText()).not.toMatch(/buy at/i)
    // a job is a row of two lines, not a card: as high as its neighbour without a press
    const heights = await face.getByTestId('job-row').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().height)))
    expect(Math.max(...heights), `the rows are ${heights.join(', ')} px high`).toBeLessThanOrEqual(80)
    expect(await sideways(page), 'Jobs scrolls sideways').toBe(false)
    await shot(page, `ship-jobs-face-${glass.width}`)

    // ── THE JOB'S TRAY: the lot, the pay, the bonus, the clock, and the two rules ──
    await row.click()
    const tray = page.getByTestId('job-tray')
    await expect(tray).toBeVisible()
    await expect(tray.getByTestId('job-tray-lot')).toContainText('40 units')
    expect(coins(await tray.getByTestId('job-tray-pays').innerText())).toBe(pays)
    await expect(tray.getByTestId('job-tray-part')).toContainText('Paid for what you bring')
    await expect(tray.getByTestId('job-tray-late')).toContainText('No bonus. The goods stay yours.')
    await expect(tray.getByTestId('job-tray-deliver')).toBeEnabled()
    await shot(page, `ship-jobs-tray-${glass.width}`)
    await tray.getByTestId('tray-close').click()
    await expect(tray).toHaveCount(0)

    // ── ANOTHER CITY'S BOARD is to read: no Deliver there ──
    const other = page.locator(`[data-testid="city-chip"]:not([data-port="${home}"])`).first()
    await other.click()
    await expect(face).not.toHaveAttribute('data-city', home)
    await expect(face.locator('[data-testid="job-row"], [data-testid="jobs-none"]').first()).toBeVisible({ timeout: 60_000 })
    await expect(face.getByTestId('job-deliver')).toHaveCount(0)
    await shot(page, `ship-jobs-away-${glass.width}`)
    await page.locator(`[data-testid="city-chip"][data-port="${home}"]`).click()
    await expect(face).toHaveAttribute('data-city', home)

    // ── DELIVER, ONE PRESS: her purse moves by what the row said, and the job is done ──
    await expect(row).toBeVisible({ timeout: 60_000 })
    const purse = coins(await page.getByTestId('purse').innerText())
    await row.locator('xpath=ancestor::*[@data-good-line][1]').getByTestId('job-deliver').click()
    const toast = page.getByTestId('trade-toast')
    await expect(toast).toContainText(/^Delivered 40 Cardamom · \+/, { timeout: 60_000 })
    // the toast and the row said what her purse got
    expect(coins((await toast.innerText()).replace(/^Delivered 40 Cardamom · /, ''))).toBe(get)
    await expect.poll(async () => coins(await page.getByTestId('purse').innerText()) - purse, { message: `the row said she gets ${get}`, timeout: 30_000 }).toBe(get)
    await shot(page, `ship-jobs-delivered-${glass.width}`)
    await expect(row).toHaveCount(0, { timeout: 90_000 })
    // the 20 cardamom the job did not want are still hers
    await tabs.getByRole('tab', { name: 'Sell', exact: true }).click()
    await expect(page.locator('[data-testid="sell-line"][data-good="cardamom"]')).toHaveAttribute('data-units', '20', { timeout: 60_000 })
    await expect(page.locator('[data-testid="job-here"][data-good="cardamom"]')).toHaveCount(0)
  })
