import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE COMPANY PAGE (docs/design/hq-board-2026-12-01.md slice 1; the owner, 2026-12-01: "income per hour ... more info when clicked ...
// showing your incomes, your labor force, your captains at hand, your idle ships, crews etc. - so that i can assign them").
//
// The per-hour press opens ONE page over HQ: Money (the plus lines under Income, the minus ones under Costs, then the server's Total),
// Workers (HQ's own list), Captains (the You screen's roster) and Ships (a line a fleet, a row a ship). The world: the
// jobs and the Land lit, and every new company handed a day of ledger rows (a sale, a dividend, wages, a tow, one investment); a probe
// row squares her purse. No row in 24 hours: the spec's second test.
//   - the blocks stand in the owner's order (Money, Workers, Captains, Ships; from 1,024 px Money left, Captains and Ships right,
//     Workers under both);
//   - every Money line's figures are the board's own; Income holds only the plus lines, Costs only the minus ones;
//   - an idle worker's row opens Assign over the page, and Back shows the page as it was;
//   - a fleet's line shows her crew as the server serves it; Inn opens the Inn for her; a captain signed there stands on the page,
//     in her ship's row; a ship's row opens her ship sheet with its Cabins; put ashore the captain reads "Ashore" and the row says Seat;
//   - nothing scrolls sideways, and no box on the page moves when a sheet opens and closes.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const DAY = `
  update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled', 'land_enabled');
  create function public.spec_company_day() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
  begin
    if not new.is_npc then
      insert into public.ledger (player_id, kind, ducats_delta, balance_after, created_at) values
        (new.id, 'SELL',      39600, new.ducats, now() - interval '2 hours'),
        (new.id, 'DIVIDEND',   2880, new.ducats, now() - interval '3 hours'),
        (new.id, 'WAGES',     -7440, new.ducats, now() - interval '4 hours'),
        (new.id, 'TOW',       -3600, new.ducats, now() - interval '5 hours'),
        (new.id, 'SHARE',    -50000, new.ducats, now() - interval '6 hours'),
        (new.id, 'PROBE_COMPANY_DAY', 18560, new.ducats, now() - interval '7 hours');
    end if;
    return new;
  end $f$;
  create trigger spec_company_day after insert on public.players for each row execute function public.spec_company_day();`

const EMPTY_DAY = `
  update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled', 'land_enabled');
  create function public.spec_company_day() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
  begin
    if not new.is_npc then
      insert into public.ledger (player_id, kind, ducats_delta, balance_after, created_at) values
        (new.id, 'SHARE', -1000, new.ducats, now() - interval '30 hours'),
        (new.id, 'PROBE_COMPANY_DAY', 1000, new.ducats, now() - interval '31 hours');
    end if;
    return new;
  end $f$;
  create trigger spec_company_day after insert on public.players for each row execute function public.spec_company_day();`

async function openHq(page: Page, glass: { width: number; height: number }, world: 'hq-company-day' | 'hq-company-empty') {
  await page.setViewportSize(glass)
  await serveWorldImage(page, await patchedWorldImage(world, async (pg) => void (await pg.exec(world === 'hq-company-day' ? DAY : EMPTY_DAY))))
  await page.goto('city')
  await ready(page, { quietMs: 30_000 })
  await expect(page.getByTestId('hq-route')).toBeVisible({ timeout: WORLD_BOOT_MS })
  await expect(page.locator('[data-testid="hq-bridge-rate"][data-per-hour]')).toBeVisible({ timeout: 180_000 })
}

const noSideways = (page: Page) =>
  page.evaluate(() => {
    const over = [...document.querySelectorAll('[data-detail-page], [data-sheet], body, html')].some((el) => el.scrollWidth > el.clientWidth + 1)
    return !(over || document.documentElement.scrollWidth > window.innerWidth)
  })

/** The boxes of the page that must not move when a sheet opens over it and closes (the page's own, not the sheet's). Each is read
 *  from the page's own corner, so the scroll a press makes to bring its row into view is not a move. */
const boxes = (page: Page) =>
  page.evaluate(() => {
    const from = document.querySelector('[data-testid="company-page"]')!.getBoundingClientRect()
    return ['company-money', 'company-workers', 'company-captains', 'company-ships'].map((id) => {
      const r = document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect()
      return r ? `${id} ${Math.round(r.top - from.top)} ${Math.round(r.left - from.left)} ${Math.round(r.width)} ${Math.round(r.height)}` : `${id} none`
    })
  })


for (const glass of [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`the per-hour press opens the company: money, workers, captains, ships (${glass.width})`, async ({ page, request, baseURL }) => {
    hiddenAtLaunch('perHour')  // per-hour figures are hidden at launch (UX plan s.5: per hour goes from every place)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    test.setTimeout(900_000)
    await openHq(page, glass, 'hq-company-day')
    const strip = Number(await page.getByTestId('hq-bridge-rate').getAttribute('data-per-hour'))
    await page.getByTestId('hq-bridge-rate').click()
    const sheet = page.getByTestId('hq-rate-sheet')
    await expect(sheet).toBeVisible()
    await expect(sheet.getByTestId('company-ships')).toBeVisible({ timeout: 60_000 })
    await expect(sheet.getByTestId('corp-worker-list')).toBeVisible({ timeout: 120_000 })
    expect(Number(await page.getByTestId('hq-rate-sheet-figure').getAttribute('data-per-hour')), 'the head figure is the strip\'s').toBe(strip)
    await expect(sheet.getByRole('heading', { name: 'Company' })).toBeVisible()
    await expect(sheet.locator('header'), 'the head still says which hours the figure is of').toContainText('last 24 h')

    // THE ORDER: Money, Workers, Captains, Ships; from 1,024 px Money left, Captains and Ships right, Workers under both
    // ONE READING of the four (2026-12-06): a fold opened below the glass is now scrolled onto it, smoothly, so four reads one after the
    // other were taken at four scroll places mid-glide and compared as if they were one page
    const at = await page.evaluate(() =>
      Object.fromEntries(
        ['company-money', 'company-workers', 'company-captains', 'company-ships'].map((id) => {
          const r = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect()
          return [id, { x: r.x, y: r.y, width: r.width, height: r.height }]
        }),
      ),
    )
    const money = at['company-money']
    const workers = at['company-workers']
    const captains = at['company-captains']
    const ships = at['company-ships']
    if (glass.width >= 1024) {
      expect(captains.x, 'Captains stand right of Money').toBeGreaterThan(money.x + money.width - 2)
      expect(ships.x).toBeGreaterThan(money.x + money.width - 2)
      expect(ships.y, 'Ships under Captains').toBeGreaterThan(captains.y)
      expect(workers.y, 'Workers under both').toBeGreaterThan(Math.max(money.y + money.height, ships.y + ships.height) - 2)
    } else {
      expect(workers.y).toBeGreaterThan(money.y)
      expect(captains.y).toBeGreaterThan(workers.y)
      expect(ships.y).toBeGreaterThan(captains.y)
    }

    // MONEY: Income holds only plus lines, Costs only minus ones; each line's figures are the board's own; the lines sum to the Total
    const figures = (group: string) =>
      sheet.getByTestId(group).getByTestId('hq-rate-line').evaluateAll((els) => els.map((e) => ({ line: e.getAttribute('data-line'), total: Number(e.getAttribute('data-total')) })))
    const income = await figures('hq-rate-income')
    const costs = await figures('hq-rate-costs')
    expect(income.map((l) => l.line).sort()).toEqual(['dividends', 'trade'])
    expect(costs.map((l) => l.line).sort()).toEqual(['tow', 'wages'])
    expect(income.every((l) => l.total >= 0) && costs.every((l) => l.total < 0)).toBe(true)
    expect(income.find((l) => l.line === 'trade')?.total).toBe(39600)
    expect(costs.find((l) => l.line === 'wages')?.total).toBe(-7440)
    const running = Number(await sheet.getByTestId('hq-rate-running').getAttribute('data-total'))
    expect([...income, ...costs].reduce((a, l) => a + l.total, 0)).toBe(running)
    await expect(sheet.getByTestId('hq-rate-onetime').locator('[data-line="invest"]')).toHaveAttribute('data-total', '-50000')

    // SHIPS: the fleet's crew is the server's (`world.fleets`), her wages a day are served
    const fleet = sheet.getByTestId('company-fleet').first()
    await expect(fleet.getByTestId('company-crew')).toContainText(/Crew \d+ \/ \d+/)
    await expect(fleet.getByTestId('company-wages')).toContainText('a day')
    expect(await noSideways(page), 'no sideways scroll with the page open').toBe(true)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/company-${glass.width}.png` })

    // ASSIGN: an idle worker's row opens the one Assign sheet over the page; Back shows the page as it was
    const before = await boxes(page)
    const idle = sheet.locator('[data-testid="corp-worker"][data-state="idle"]').first()
    await expect(idle).toBeVisible()
    await idle.click()
    await expect(page.getByTestId('hq-sheet-assign')).toBeVisible()
    await page.getByTestId('hq-sheet-assign').locator('[data-detail-back]').click()
    await expect(page.getByTestId('hq-sheet-assign')).toHaveCount(0)
    await expect(sheet).toBeVisible()
    expect(await boxes(page), 'a box of the page moved when Assign opened and closed').toEqual(before)

    // INN: the fleet's Inn opens over the page; a captain signed there stands on the page
    await fleet.getByTestId('company-inn').click()
    const inn = page.getByTestId('hq-sheet-inn')
    await expect(inn).toBeVisible()
    const guests = inn.locator('[data-testid^="guest-"]:not([data-testid="guest-job-figure"])')
    await expect(guests.first(), 'the Inn seats no captain').toBeVisible({ timeout: 120_000 })
    await guests.first().click()
    await page.getByTestId('inn-tray').locator('[data-testid^="sign-"]').click()
    await expect(page.getByTestId('inn-tray')).toHaveCount(0, { timeout: 60_000 })
    await inn.locator('[data-detail-back]').click()
    await expect(inn).toHaveCount(0)
    const captain = sheet.getByTestId('your-captain')
    await expect(captain, 'the signed captain stands on the page').toHaveCount(1, { timeout: 60_000 })
    const shipName = (await fleet.getByTestId('company-ship').first().innerText()).split('\n')[0]
    await expect(captain).toContainText(shipName)
    expect(await boxes(page).then((b) => b.length)).toBe(4)

    // HER SHEET: a captain's row opens her own sheet over the page, and it closes
    await captain.click()
    await expect(page.getByTestId('captain-sheet')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('captain-sheet')).toHaveCount(0)
    await expect(sheet).toBeVisible()

    // A SHIP'S ROW: her ship sheet with its Cabins; put ashore, the captain reads Ashore and the ship's row says Seat
    await fleet.getByTestId('company-ship').first().click()
    const cabins = page.getByTestId('ship-cabins')
    await expect(cabins).toBeVisible({ timeout: 30_000 })
    await cabins.locator('[data-testid^="cabin-ashore-"]').first().click()
    await expect(cabins.locator('[data-testid^="cabin-ashore-"]')).toHaveCount(0, { timeout: 60_000 })
    await page.keyboard.press('Escape')
    await expect(cabins).toHaveCount(0)
    await expect(sheet.getByTestId('your-captain')).toContainText('Ashore')
    await expect(fleet.getByTestId('company-ship').first()).toHaveAttribute('data-seat', 'true')
    await expect(fleet.getByTestId('company-ship').first()).toContainText('Seat')
    expect(await noSideways(page), 'no sideways scroll after the sheets').toBe(true)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/company-after-${glass.width}.png` })

    // BACK: the page closes and HQ stands
    await sheet.locator('[data-detail-back]').click()
    await expect(sheet).toHaveCount(0)
    await expect(page.getByTestId('hq-route')).toBeVisible()
  })
}

test('with no coin moved in 24 hours the money says so and the other blocks still stand (390)', async ({ page, request, baseURL }) => {
  hiddenAtLaunch('perHour')  // per-hour figures are hidden at launch (UX plan s.5: per hour goes from every place)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  test.setTimeout(900_000)
  await openHq(page, { width: 390, height: 844 }, 'hq-company-empty')
  await page.getByTestId('hq-bridge-rate').click()
  const sheet = page.getByTestId('hq-rate-sheet')
  await expect(sheet).toBeVisible()
  await expect(sheet.getByTestId('hq-rate-running')).toContainText('Nothing yet')
  await expect(sheet.getByTestId('company-ships')).toBeVisible({ timeout: 60_000 })
  await expect(sheet.getByTestId('corp-workers')).toBeVisible({ timeout: 120_000 })
  await expect(sheet.getByTestId('company-captains')).toBeVisible()
  expect(await noSideways(page)).toBe(true)
})
