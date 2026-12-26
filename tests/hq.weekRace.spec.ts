import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════
// THE WEEK IS A RACE (owner 2026-12-27: "make this game a game"; migration 0594; src/features/city/route/WeekRace.tsx)
// ═══════════════════════════════════════════════════════════════════════════
//
// HQ says her place among the trading houses, ranked by the Earned her rows print over the same week (world.houses_week, the read
// Rank's Week board draws). The world: the shipped image with the houses' board lit and, at her founding, five merchant houses ahead
// of her this week, a last week she finished 3rd in and a week before it she finished 8th in.
//   R1  "This week" says her place of the houses and the gap to the house just ahead, its name whole.
//   R2  The place is ranked by her Earned: the figure of her fleet rows is the figure she is ranked at.
//   R3  The quest's rings keep their places: hq-route, hq-route-row, hq-route-last.
//   R4  "Last week" opens on her final place, how it moved, and the top three; her fleets' rows stand under them.
//   R5  A company that has sold nothing reads an invitation, never a last place.
//   R6  Nothing scrolls sideways at 390 or 1280.
//   R7  Just after a turn, until the houses are counted into the new week, HQ says the week has begun: no place, never "1 of 1".

test.use({ locale: 'en-US' })

const EARNED = 2_600_000

/** At her founding (the flagship's insert, the last of public.new_house): the board lit and counted whole, the houses' three weeks,
 *  and, with `sold`, one sale of hers whose trip profit is EARNED. */
const raceSql = (sold: boolean, turned = false) => `
  create function public.spec_week_race() returns trigger
  language plpgsql security definer set search_path = public, pg_temp as $$
  declare
    v_wk   timestamptz := public.week_start(now());
    v_week date := (public.week_start(now()) at time zone 'Asia/Seoul')::date;
    v_name text;
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    update public.world_config set value = 'true'::jsonb where key = 'houses_board_enabled';
    update public.history_mark set ledger_through = now(), houses_through = now(), houses_since = v_wk - interval '21 days', houses_whole = array[v_week - 14, v_week - 7];
    delete from public.houses_week;
    insert into public.houses_week (week, player_id, net)
    select v_week, h.player_id, coalesce((array[9000000, 7000000, 5800000, 4000000, 3000000])[h.rn], 0)
      from (select nh.player_id, row_number() over (order by nh.roster_ord)::int as rn from public.npc_houses nh) h
    union all
    select v_week - 7, h.player_id, coalesce((array[8000000, 6000000, 5000000])[h.rn], 0)
      from (select nh.player_id, row_number() over (order by nh.roster_ord)::int as rn from public.npc_houses nh) h
    union all
    select v_week - 14, h.player_id, case when h.rn <= 7 then 1000 else 0 end
      from (select nh.player_id, row_number() over (order by nh.roster_ord)::int as rn from public.npc_houses nh) h
    union all select v_week - 7, new.player_id, 5500000
    union all select v_week - 14, new.player_id, 100;
    ${
      turned
        ? `-- THE TURN: no row of the new week yet, and the count's mark a second before the week's start. The job's runs in this tab
    -- find no new window (the lag is a year) and no gap (a merchant's rows live long), so it stays the minute after a turn.
    delete from public.houses_week where week = v_week;
    update public.world_config set value = to_jsonb(31536000) where key = 'history_ledger_lag_seconds';
    update public.world_config set value = to_jsonb(400) where key = 'npc_retention_hours';
    update public.history_mark set ledger_through = v_wk - interval '1 second', houses_through = v_wk - interval '1 second';`
        : ''
    }
    ${
      sold
        ? `select f.name into v_name from public.fleets f where f.id = new.fleet_id;
    perform public.credit(new.player_id, 'SELL', ${EARNED}, public.emit_event(new.player_id, 'SOLD', jsonb_build_object(
      'port', 'LIS', 'fleet', v_name, 'good', 'Salt', 'qty', 10, 'total', ${EARNED}, 'cost', 0, 'profit', ${EARNED}, 'trip_net', ${EARNED})));`
        : ''
    }
    return null;
  end $$;
  create trigger spec_week_race after insert on public.ships
    for each row when (new.is_flagship) execute function public.spec_week_race();
`

async function openHq(page: Page, sold: boolean, turned = false) {
  await serveWorldImage(page, await patchedWorldImage(turned ? 'week-race-turned' : sold ? 'week-race' : 'week-race-idle', async (pg) => void (await pg.exec(raceSql(sold, turned)))))
  await page.goto('city')
  await ready(page)
  await expect(page.getByTestId('hq-route-row')).toHaveCount(1, { timeout: WORLD_BOOT_MS })
}

for (const glass of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`the week is a race @${glass.width}: her place by her Earned, the house ahead, last week's final place`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(glass)
    await openHq(page, true)

    // R1
    const place = page.getByTestId('hq-week-place')
    await expect(place).toHaveAttribute('data-state', 'placed', { timeout: 180_000 })
    await expect(place).toHaveAttribute('data-place', '6')
    await expect(page.getByTestId('hq-week-paper')).toContainText('This week')
    const figure = (await page.getByTestId('hq-week-place-figure').textContent()) ?? ''
    expect(figure, 'the place is not "6 of N"').toMatch(/^6 of \d{1,3}(,\d{3})*$/)
    expect(Number(figure.split(' of ')[1].replace(/,/g, '')), 'fewer houses than the six she is among').toBeGreaterThan(6)
    const line = (await page.getByTestId('hq-week-place-line').textContent()) ?? ''
    expect(line, 'the gap to the house ahead is not told').toMatch(/^400,000 behind \S.*\S$/)
    expect(line, 'the name of the house ahead is cut').not.toMatch(/\.\.\.|…/)
    expect(await page.getByTestId('hq-week-place-line').evaluate((e) => e.scrollWidth <= e.clientWidth), 'the line is clipped').toBe(true)
    expect(await place.textContent(), 'a raw id is on the line').not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-/)

    // R2: the figure she is ranked at is the Earned of her rows
    await expect(page.getByTestId('hq-route-row')).toHaveAttribute('data-earned', String(EARNED))

    // R3
    for (const id of ['hq-route', 'hq-route-row', 'hq-route-last']) await expect(page.getByTestId(id), `${id} is not on HQ`).toBeVisible()

    // R6
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'HQ scrolls sideways').toBe(true)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/week-race-hq-${glass.width}.png`, fullPage: true })

    // R4
    await page.getByTestId('hq-route-last').click()
    const tray = page.getByTestId('hq-last-tray')
    await expect(tray).toBeVisible()
    await expect(tray.getByTestId('hq-last-race')).toHaveAttribute('data-place', '3')
    await expect(tray.getByTestId('hq-last-place')).toContainText(/3 of \d/)
    await expect(tray.getByTestId('hq-last-moved')).toHaveText('Up 5')
    await expect(tray.getByTestId('hq-last-ahead')).toHaveText(/^500,000 behind \S.*\S$/)
    await expect(tray.getByTestId('rank-podium-step')).toHaveCount(3)
    await expect(tray.locator('[data-testid="rank-podium-step"][data-mine]')).toHaveAttribute('data-place', '3')
    await expect(tray.getByTestId('hq-route-last-row')).toHaveCount(1)
    for (const name of await tray.getByTestId('rank-podium-name').allTextContents()) expect(name, 'a podium name is cut').not.toMatch(/\.\.\.|…/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the tray scrolls the page sideways').toBe(true)
    await page.waitForTimeout(400)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/week-race-last-${glass.width}.png` })
    await page.keyboard.press('Escape')
    await expect(tray).toHaveCount(0)
  })
}

test('the week is a race: a company that has sold nothing reads an invitation, not a last place', async ({ page, request, baseURL }) => {
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await page.setViewportSize({ width: 390, height: 844 })
  await openHq(page, false)
  // R5
  const place = page.getByTestId('hq-week-place')
  await expect(place).toHaveAttribute('data-state', 'invite', { timeout: 180_000 })
  await expect(page.getByTestId('hq-week-place-line')).toHaveText(/^Sell a cargo to race \d{1,3}(,\d{3})* houses$/)
  await expect(page.getByTestId('hq-week-place-figure')).toHaveCount(0)
  await expect(place).not.toContainText(' of ')
  if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/week-race-idle-390.png`, fullPage: true })
})

test('the week is a race: just after a turn HQ says the week has begun, and tells no place', async ({ page, request, baseURL }) => {
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await page.setViewportSize({ width: 390, height: 844 })
  await openHq(page, true, true)
  // R7
  const place = page.getByTestId('hq-week-place')
  await expect(place).toHaveAttribute('data-state', 'starting', { timeout: 180_000 })
  await expect(page.getByTestId('hq-week-place-line')).toHaveText('New week. Places in a few minutes')
  await expect(page.getByTestId('hq-week-place-figure')).toHaveCount(0)
  await expect(place).not.toContainText(/\d of \d|houses|lead/i)
  if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/week-race-turned-390.png`, fullPage: true })
})
