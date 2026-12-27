import { test, expect, type Page } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { arrivedFleetId } from '../src/app/arrivalFleet'
import { canSend, repeatEnded } from '../src/features/fleets/fleetBerth'
import type { FleetView, WorkerRow } from '../src/lib/rpc'

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
// THE DEAD ENDS A NEWCOMER MET (the play-test of 2026-12-27; ~/dev/playtest-tools/play.log)
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
//
//   1. AFTER REPEAT'S RUNS THE FLEET HAD NO SEND on Fleets (55 minutes, across a reload), and nothing said Repeat had ended. An ended
//      Repeat is a job STOPPED on E_RUNS_DONE (0596) that still names its action; Send asked for no action at all.
//      Now: Send stands whenever she lies in port and will not act by herself, and her row says "Repeat ended · 5 runs".
//   2. SEARCH DID NOTHING for a good not sold where she lies: it opened Stats, which the launch list hides.
//      Now: it opens the good's Prices table (what she has seen, no best).
//   3. THE ARRIVAL CARD'S TRADE PRESS opened the fleet in hand, not the fleet that arrived.
//   4. "Done +16,000" stood in the top bar with no reason (the starter steps' pay). Now: "Starter reward +N" over what it was for.
//   5. "Owed 631" was explained nowhere. Now: a press opens a tray: to whom, for what, how it is paid.
// (6 and 7 are not this file's: a map square is the server's; the course refused at Safi is tests/sea.shutCourse.spec.ts.)
//
// THE WORLD: the shipped one with seen prices, the fleet jobs and the starter steps lit. Her company is founded with a Repeat that has
// made its 5 runs (the row public.fleet_job_note writes: paused E_RUNS_DONE, "5 runs done"), a debt of 631 to Lisbon, and one starter
// step she has already met (a ship: paid at her first read, as production pays a step met). 390 and 1440.

test.use({ locale: 'en-US' })

const WORLD = `
  update public.world_config set value = 'true'::jsonb where key in ('seen_prices_enabled', 'fleet_jobs_enabled', 'first_voyages_enabled', 'map_squares_on');
  update public.world_config set value = '[{"code": "hull", "need": 1, "ducats": 2000, "reputation": 0}]'::jsonb where key = 'first_voyages_steps';
  create function public.spec_dead_ends() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at, paused_reason, last, trips)
    values (new.fleet_id, new.player_id, 'fixed', '{"good": "cork", "buy": "LIS", "sell": "SET"}'::jsonb, now(), now(), 'E_RUNS_DONE', '{"sentence": "5 runs done"}'::jsonb, 5)
    on conflict do nothing;
    insert into public.port_fee_debts (player_id, port_id, ducats, kind)
    select new.player_id, p.id, 631, 'PORT_FEE' from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR'
    on conflict do nothing;
    return null;
  end $$;
  create trigger spec_dead_ends after insert on public.ships for each row when (new.is_flagship) execute function public.spec_dead_ends();
`
const shot = async (page: Page, name: string) => {
  if (!process.env.HQ_SHOTS) return
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${process.env.HQ_SHOTS}/${name}.png` })
}
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)

// ── PURE: the two rules, without a page ──
const fleet = { id: 'f1', name: 'Gaivota', port: 'LIS', ships: [{}] } as unknown as FleetView
const row = (over: Partial<WorkerRow>): WorkerRow => ({ id: 'fleet:f1', kind: 'fleet', name: 'Gaivota', at: 'LIS', state: 'idle', worker_state: 'port', action: null, progress: null, stop: null, runs: 0, measured: 0, ...over })
const action = { id: 'sea:fixed:cork:LIS:SET:sell' } as unknown as WorkerRow['action']

test('Send: in port with no job, or with a job that is stopped or waits; never while her job works, never at sea', () => {
  expect(canSend(fleet, row({}))).toBe(true)
  // an ended Repeat still names its action (world.workers): it must not hide Send
  const ended = row({ state: 'stopped', action, stop: { code: 'E_RUNS_DONE', sentence: '5 runs done' } })
  expect(canSend(fleet, ended)).toBe(true)
  expect(repeatEnded(ended)).toEqual({ runs: 5 })
  // a job stopped for another reason is hers to send too, and is not called an ended Repeat
  const broke = row({ state: 'stopped', action, stop: { code: 'E_NO_COIN', sentence: 'no coin' } })
  expect(canSend(fleet, broke)).toBe(true)
  expect(repeatEnded(broke)).toBeNull()
  // a job that is working keeps the card as it was; one that waits is hers to send (0609: her row says why it waits)
  expect(canSend(fleet, row({ state: 'working', action }))).toBe(false)
  expect(canSend(fleet, row({ state: 'waiting', action }))).toBe(true)
  expect(canSend(fleet, row({ state: 'stopped', action, worker_state: 'sea', stop: { code: 'E_RUNS_DONE', sentence: '5 runs done' } }))).toBe(false)
  expect(repeatEnded(row({ state: 'working', action }))).toBeNull()
  expect(repeatEnded(row({ state: 'stopped', action, stop: { code: 'E_RUNS_DONE', sentence: null } }))).toEqual({ runs: null })
  expect(canSend(fleet, null)).toBe(false)
})

test('the arrival card opens Trade for the fleet that arrived, not the fleet in hand', () => {
  const fleets = [
    { id: 'a', name: 'Gaivota', ships: [{}] },
    { id: 'b', name: 'Andorinha', ships: [{}] },
  ]
  expect(arrivedFleetId([{ fleet: 'Andorinha', sales: [{}] }], fleets)).toBe('b')
  // several arrivals on one card: the one that sold
  expect(arrivedFleetId([{ fleet: 'Gaivota', sales: [] }, { fleet: 'Andorinha', sales: [{}] }], fleets)).toBe('b')
  expect(arrivedFleetId([{ fleet: 'Gaivota', sales: [] }, { fleet: 'Andorinha', sales: [] }], fleets)).toBe('a')
  // a name no fleet of hers has (renamed since, or an event that names none): the hand stays
  expect(arrivedFleetId([{ fleet: 'Vendida', sales: [{}] }], fleets)).toBeNull()
  expect(arrivedFleetId([{ fleet: null, sales: [{}] }], fleets)).toBeNull()
  expect(arrivedFleetId([], fleets)).toBeNull()
})

for (const glass of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
])
  test(`dead ends @${glass.width}: Send after an ended Repeat, Owed explained, the starter reward named, Search opens Prices`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(glass)
    await serveWorldImage(page, await patchedWorldImage('no-dead-ends', async (pg) => void (await pg.exec(WORLD))))

    // ── 4. THE STARTER REWARD says what it was for (it is paid at her first read, on any screen) ──
    await page.goto('fleets')
    const paid = page.getByTestId('starter-paid')
    await expect(paid).toBeVisible({ timeout: 240_000 })
    await expect(paid).toHaveAttribute('data-ducats', '2000')
    await expect(paid).toContainText('Starter reward +2,000')
    await expect(paid.getByTestId('starter-paid-for')).toHaveText('Second ship')
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/dead-ends-reward-${glass.width}.png` })
    await ready(page)

    // ── 1. FLEETS: her Repeat has ended; her row says so once, and Send is there ──
    const card = page.getByTestId('fleet-card').first()
    await expect(card.getByTestId('fleet-send-open'), 'no Send on a fleet whose Repeat has ended').toBeVisible({ timeout: 120_000 })
    await expect(card.getByTestId('fleet-notes')).toContainText('Repeat ended · 5 runs')
    expect((await card.innerText()).match(/Repeat ended/g) ?? []).toHaveLength(1)
    expect(await sideways(page), 'Fleets scrolls sideways').toBe(false)
    await shot(page, `dead-ends-fleets-${glass.width}`)
    // across a reload
    await page.reload()
    await ready(page)
    await expect(page.getByTestId('fleet-card').first().getByTestId('fleet-send-open')).toBeVisible({ timeout: 120_000 })

    // ── 5. OWED: the figure is a press, and its tray says to whom, for what and how it is paid ──
    const owed = page.getByTestId('owed')
    await expect(owed).toHaveText('Owed 631', { timeout: 60_000 })
    await owed.click()
    const tray = page.getByTestId('owed-tray')
    await expect(tray.getByTestId('owed-sum')).toContainText('631')
    await expect(tray.getByTestId('owed-to')).toContainText('The cities you called at')
    await expect(tray.getByTestId('owed-for')).toContainText('Dock fees and supplies you could not pay')
    await expect(tray.getByTestId('owed-paid')).toContainText('From your next sales, first')
    await shot(page, `dead-ends-owed-${glass.width}`)
    await tray.getByTestId('tray-close').click()
    await expect(tray.getByTestId('owed-sum')).toHaveCount(0)

    // ── 2. SEARCH: a good that is not sold where she lies opens its Prices table ──
    await page.getByTestId('find-open').click()
    const find = page.getByTestId('find')
    await expect(find).toBeVisible()
    // a good Lisbon neither sells nor she carries: the row says "Prices", and the press opens them
    await page.getByTestId('find-box').fill('amber')
    const good = find.locator('[data-testid="find-good"]').filter({ hasText: 'Prices' }).first()
    await expect(good).toBeVisible({ timeout: 60_000 })
    await good.click()
    const panel = page.getByTestId('prices-panel')
    await expect(panel, 'the search press on a good not sold here opened nothing').toBeVisible({ timeout: 60_000 })
    await expect(find).toHaveCount(0)
    // only what she may know, and no answer
    await expect(panel.getByTestId('price-row-best')).toHaveCount(0)
    expect(await panel.innerText()).not.toMatch(/\bbest\b/i)
    await shot(page, `dead-ends-search-${glass.width}`)
  })
