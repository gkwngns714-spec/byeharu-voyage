import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ'S WHILE AWAY: RECORDS AND A PICTURE (owner 2026-12-01: "While away i need records, a visual part too";
// docs/design/hq-board-2026-12-01.md, slice 3).
//
// The records are the events the server already keeps (world.ledger); nothing new is stored. The world: the shipped image with the board and
// the standing jobs lit, and every new company handed (by a trigger of this spec's own, the image only) a standing job that ran 4 times
// since she last pressed OK three hours ago, and:
//   SALES world  - four sales since OK (three gains, one loss) and one sale from before OK, each carrying its own `trip_net`;
//   HAUL world   - no sale at all, and 210 other entries since OK (more than one page of the ledger's 200).
// THE LAW, at 320, 390 and 1280:
//   - While away draws one bar for each sale since OK, each its event's `trip_net`; a loss is a bar down (red);
//   - Records opens the sheet over HQ: its rows are History's own row, the entries since OK, and none from before it; Back and Escape
//     close it and While away stands where it stood;
//   - OK takes the block away, and History still holds the same entries;
//   - a job that sells nothing draws no bars and leaves no gap;
//   - with more than one page, Older and Newer swap the rows and do not move themselves;
//   - nothing scrolls sideways.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const JOB = `
  insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at, next_at, runs)
  values (new.id, new.player_id, 'best', '{}'::jsonb, now() - interval '6 hours', now() - interval '3 hours', now() + interval '30 days', 4);`

const sold = (minutes: number, net: number) =>
  `(new.player_id, 'SOLD', jsonb_build_object('fleet', new.name, 'port', 'SET', 'good', 'Raw Silk', 'qty', 46, 'avg_price', 520, 'total', 23920, 'profit', ${net + 170}, 'tax', 100, 'wages', 50, 'dock_fee', 20, 'trip_net', ${net}), now() - interval '${minutes} minutes')`

const seed = (name: string, events: string) => ({
  name,
  sql: `
    create function public.spec_away_seed() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
    begin
      if exists (select 1 from public.players p where p.id = new.player_id and not p.is_npc) then
        ${JOB}
        ${events}
      end if;
      return new;
    end $f$;
    create trigger spec_away_seed after insert on public.fleets for each row execute function public.spec_away_seed();`,
})

const SALES = seed(
  'away-sales',
  `insert into public.events (player_id, kind, payload, created_at) values
     ${sold(300, 999)},
     ${sold(150, 4071)},
     ${sold(120, -800)},
     ${sold(90, 2500)},
     ${sold(60, 3100)},
     (new.player_id, 'VOYAGE_REPORT', jsonb_build_object('fleet', new.name, 'lines', jsonb_build_array('Day 1. Fair wind.', 'Day 2. Landfall.')), now() - interval '100 minutes');`,
)
const HAUL = seed(
  'away-haul',
  `insert into public.events (player_id, kind, payload, created_at)
     select new.player_id, 'DEPARTED', jsonb_build_object('fleet', new.name, 'total_nm', 22, 'dest', 'SET'), now() - i * interval '20 seconds'
       from generate_series(1, 210) i;`,
)

async function openHq(page: Page, width: number, height: number, world: typeof SALES) {
  await page.setViewportSize({ width, height })
  await serveHqLit(page, { served: true, jobs: true, also: world })
  await page.goto('city')
  await ready(page)
  await expect(page.getByTestId('hq-board')).toBeVisible({ timeout: WORLD_BOOT_MS })
  await expect(page.getByTestId('hq-away')).toBeVisible({ timeout: 180_000 })
}

const sideScroll = (page: Page) =>
  page.evaluate(() => {
    const over = [...document.querySelectorAll('[data-sheet], [data-detail-page], body, html')].some((el) => el.scrollWidth > el.clientWidth + 1)
    return over || document.documentElement.scrollWidth > window.innerWidth
  })

const box = (page: Page, testid: string) =>
  page.evaluate((id) => {
    const r = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect()
    return [r.x, r.y, r.width, r.height].map(Math.round)
  }, testid)

const GLASSES = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]

for (const glass of GLASSES) {
  test(`While away draws a bar a sale, Records lists the entries since OK, OK takes it away (${glass.width})`, async ({ page, request, baseURL }) => {
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    test.setTimeout(600_000)
    await openHq(page, glass.width, glass.height, SALES)

    // THE BARS: four sales since OK (the fifth is from before it); three up (green), one down (red)
    const bars = page.getByTestId('hq-away-bars')
    await expect(bars).toBeVisible()
    await expect(bars.locator('.bg-success')).toHaveCount(3)
    await expect(bars.locator('.bg-danger')).toHaveCount(1)
    await expect(bars, "each bar is its sale's trip_net, the oldest first").toHaveAttribute('data-values', '4071 -800 2500 3100')
    expect(await sideScroll(page), 'HQ scrolls sideways').toBe(false)
    // Records itself in view (a press on a control under the glass scrolls the page first: that is the click's, not the fold's)
    await page.getByTestId('hq-away-records').scrollIntoViewIfNeeded()
    const before = await box(page, 'hq-away')
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/away-sales-hq-${glass.width}.png` })

    // RECORDS: the sheet over HQ; History's own rows; the entries since OK and none from before
    await page.getByTestId('hq-away-records').click()
    const sheet = page.getByTestId('hq-sheet-away')
    await expect(sheet).toBeVisible()
    await expect(sheet.getByTestId('away-bars').locator('.bg-success')).toHaveCount(3)
    await expect(sheet.getByTestId('away-bars').locator('.bg-danger')).toHaveCount(1)
    const rows = sheet.locator('[data-testid="ledger-row"]')
    await expect(rows.first()).toBeVisible({ timeout: 60_000 })
    await expect(sheet.locator('[data-testid="ledger-row"][data-kind="SOLD"]')).toHaveCount(4)
    await expect(sheet.getByTestId('away-bars')).toHaveAttribute('data-values', '4071 -800 2500 3100')
    // A RECORD WITH A REPORT opens it as on History: its report unfolds under its row, INSIDE the sheet (renewal 2026-12-03: the tray
    // is gone), it is not covered by anything, and Escape closes the report, not the sheet
    const reported = sheet.locator('[data-testid="ledger-row"][data-kind="VOYAGE_REPORT"]')
    await reported.click()
    const tray = page.getByTestId('ledger-report')
    await expect(tray).toBeVisible()
    await expect(tray).toContainText('Fair wind')
    expect(await sheet.evaluate((el, t) => el.contains(t), await tray.elementHandle()), 'the report does not stand in the sheet').toBe(true)
    const rowBottom = await reported.evaluate((el) => el.getBoundingClientRect().bottom)
    expect(await tray.evaluate((el) => el.getBoundingClientRect().top), 'the report does not stand under its row').toBeGreaterThanOrEqual(rowBottom - 1)
    await tray.scrollIntoViewIfNeeded()
    expect(
      await tray.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 60))
        return top !== null && el.contains(top)
      }),
      'the report is covered',
    ).toBe(true)
    await page.keyboard.press('Escape')
    await expect(tray).toHaveCount(0)
    await expect(sheet).toBeVisible()
    expect(await sideScroll(page), 'the records scroll sideways').toBe(false)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/away-sales-sheet-${glass.width}.png` })
    // Escape closes it, and While away stands where it stood
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    expect(await box(page, 'hq-away'), 'Records moved While away').toEqual(before)
    // and the sheet's own Back
    await page.getByTestId('hq-away-records').click()
    await expect(sheet).toBeVisible()
    await sheet.locator('[data-detail-back]').click()
    await expect(sheet).toHaveCount(0)
    expect(await box(page, 'hq-away')).toEqual(before)

    // OK: the block goes; the same entries still stand on History
    await page.getByTestId('hq-away-seen').click()
    await expect(page.getByTestId('hq-away')).toHaveCount(0, { timeout: 60_000 })
    await page.goto('ledger')
    await ready(page)
    await expect(page.locator('[data-testid="ledger-row"][data-kind="SOLD"]')).toHaveCount(5, { timeout: 120_000 })
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/away-history-${glass.width}.png` })
  })

  test(`a job that sells nothing draws no bars, and Older and Newer swap the pages in place (${glass.width})`, async ({ page, request, baseURL }) => {
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    test.setTimeout(600_000)
    await openHq(page, glass.width, glass.height, HAUL)
    await expect(page.getByTestId('hq-away-bars')).toHaveCount(0)
    expect(await sideScroll(page), 'HQ scrolls sideways').toBe(false)

    await page.getByTestId('hq-away-records').click()
    const sheet = page.getByTestId('hq-sheet-away')
    await expect(sheet).toBeVisible()
    await expect(sheet.getByTestId('away-bars')).toHaveCount(0)
    const rows = sheet.locator('[data-testid="ledger-row"]')
    await expect(rows).toHaveCount(200, { timeout: 60_000 })
    const older = sheet.getByTestId('away-older')
    const newer = sheet.getByTestId('away-newer')
    await expect(older).toBeEnabled()
    await expect(newer).toBeDisabled()
    // the pager is brought onto the glass first (the fold opens under Records and scrolls nothing, so it may stand under the
    // glass's foot): the click's own scroll must not be what is read as a move
    await older.scrollIntoViewIfNeeded()
    const pager = await box(page, 'away-pager')
    await older.click()
    await expect(sheet.getByTestId('away-pager')).toHaveAttribute('data-page', '1')
    const second = await rows.count()
    expect(second, 'the second page holds the rest').toBeGreaterThan(0)
    expect(second, 'the second page is not the first').toBeLessThan(200)
    expect(await box(page, 'away-pager'), 'Older moved itself').toEqual(pager)
    await expect(newer).toBeEnabled()
    await newer.click()
    await expect(sheet.getByTestId('away-pager')).toHaveAttribute('data-page', '0')
    await expect(rows).toHaveCount(200)
    expect(await box(page, 'away-pager'), 'Newer moved itself').toEqual(pager)
    expect(await sideScroll(page), 'the records scroll sideways').toBe(false)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/away-records-${glass.width}.png` })
  })
}
