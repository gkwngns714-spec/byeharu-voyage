// ═══════════════════════════════════════════════════════════════════════════
// AN HONEST IDLE (migration 0609; the play-test of 2026-12-28, a tester from zero, two hours)
// ═══════════════════════════════════════════════════════════════════════════
//
// What she found, and what must hold now:
//   1. MAKE READY filled 45% of both holds with ten months of stores. NOW it tops a fleet up to a week (world_config make_ready_days),
//      never sells stores she has, and its line says the days and the room they take of her hold before the press.
//   2. A FLEET LAY IDLE UNDER "REPEAT", no Send, no reason. NOW a Repeat that is not working says why on her row (the server's own
//      word, and when it is asked again), on Fleets and on HQ, with Send beside it; and a route sent over a Repeat ends the Repeat
//      (proof 303).
//   3. STORE GOODS did nothing on a Repeat fleet: the order was queued behind her waiting orders. NOW it runs at once (cmd.move_stored).
//   4. WHILE AWAY told two windows. NOW its Done lines, and the records its History press opens, are of the card's own window.
//   5. AFTER THE WEEK TURNED a fleet in mid-trip read "No plan". NOW her row says where she goes by her own orders; and under a
//      Repeat the Planned figure is labelled "one run".
//   6. HISTORY did not add up to the purse. NOW a starter reward is a line of its own, a sale's line moves what the purse moved (its
//      tax and wages are its own rows), and the Money card says what it adds up.
//
// THREE PARTS: the rules with no page; the doors a browser holds, against the build's own world; and the screens at 390 and 1440.

import { test, expect, type Page } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { builtWorldImage } from './builtWorld.fixture'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { askOfParams, hqHref } from '../src/app/hqPlace'
import { stopsAhead } from '../src/domain/order'
import { canSend } from '../src/features/fleets/fleetBerth'
import { repeatIdleOfJob, repeatIdleOfWorker, repeatIdleWords } from '../src/domain/fleet'
import { workerRows } from '../src/features/city/corp/workerRows'
import { headline } from '../src/features/ledger/headline'
import { t } from '../src/lib/i18n'
import {
  clearBackend,
  cmdIssue,
  cmdMakeReady,
  cmdMoveStored,
  cmdPreviewMakeReady,
  createLocalBackend,
  expectOk,
  setBackend,
  worldAwayDone,
  worldFleets,
  worldLedger,
  type FleetJobRow,
  type FleetView,
  type LedgerEvent,
  type WorkerRow,
} from '../src/lib/rpc'

// ── 1. THE RULES, WITHOUT A PAGE ──────────────────────────────────────────────────────────────────────────────

const NOW = Date.parse('2026-12-28T12:00:00Z')
const fleet = { id: 'f1', name: 'Gaivota', port: 'LIS', status: 'DOCKED', ships: [{}], voyage: null, queue: [] } as unknown as FleetView
const action = { id: 'sea:fixed:cork:LIS:SET:sell' } as unknown as WorkerRow['action']
const row = (over: Partial<WorkerRow>): WorkerRow => ({ id: 'fleet:f1', kind: 'fleet', name: 'Gaivota', at: 'LIS', state: 'idle', worker_state: 'port', action: null, progress: null, stop: null, runs: 0, measured: 0, ...over })
const say = (idle: Parameters<typeof repeatIdleWords>[2]) => repeatIdleWords(t, 'en', idle, NOW)

test('a Repeat that is not working says why, with Send beside it; one that works says nothing and keeps the card', () => {
  // it waits: the server's own word, and when it is asked again
  const waits = row({ state: 'waiting', action, wait: { code: 'low', sentence: 'nothing to buy now', retry_at: new Date(NOW + 8 * 60_000).toISOString() } })
  expect(canSend(fleet, waits)).toBe(true)
  expect(say(repeatIdleOfWorker(waits)!)).toBe('Repeat waits · nothing to buy now · asks again in 8m')
  // due, the next sweep starts it: still hers to send
  const soon = row({ state: 'waiting', action })
  expect(canSend(fleet, soon)).toBe(true)
  expect(say(repeatIdleOfWorker(soon)!)).toBe('Repeat · next run soon')
  // stopped on a refusal: its plain sentence
  const stopped = row({ state: 'stopped', action, stop: { code: 'E_NO_SUCH_CODE_HERE', sentence: 'the quay sells none' } })
  expect(canSend(fleet, stopped)).toBe(true)
  expect(say(repeatIdleOfWorker(stopped)!)).toBe('Repeat stopped · the quay sells none')
  // working, at sea, or no job at all: nothing to say
  expect(repeatIdleOfWorker(row({ state: 'working', action }))).toBeNull()
  expect(canSend(fleet, row({ state: 'working', action }))).toBe(false)
  expect(repeatIdleOfWorker(row({ state: 'waiting', action, worker_state: 'sea' }))).toBeNull()
  expect(repeatIdleOfWorker(row({}))).toBeNull()
  expect(repeatIdleOfWorker(null)).toBeNull()
})

test("HQ's quay draws a fleet whose Repeat only waits as idle, one that works as loading, one that sails at sea", () => {
  const berth = (over: Parameters<typeof row>[0]) => workerRows([row(over)], [], null)[0].berth
  expect(berth({ state: 'waiting', action })).toBe('idle')
  expect(berth({ state: 'working', action })).toBe('loading')
  expect(berth({ state: 'waiting', action, worker_state: 'sea' })).toBe('sea')
})

test('HQ reads the same of her job in the away report', () => {
  const job = (over: Partial<FleetJobRow>): FleetJobRow =>
    ({ fleet: 'f1', fleet_name: 'Gaivota', kind: 'fixed', params: { good: 'felt', buy: 'ANT', sell: 'BRU', units: 150 }, state: 'waiting', fleet_state: 'port', runs: 3, earned: 0, last: null, paused: null, since: '', seen_at: '', next_at: null, ...over }) as FleetJobRow
  const waits = job({ last: { at: '', wait: 'purse', sentence: 'the purse cannot bear the run' }, next_at: new Date(NOW + 5 * 60_000).toISOString() })
  expect(say(repeatIdleOfJob(waits, NOW)!)).toBe('Repeat waits · the purse cannot bear the run · asks again in 5m')
  // its wait is over: the next sweep asks it
  expect(say(repeatIdleOfJob(job({ last: { at: '', wait: 'low', sentence: 'prices low' }, next_at: new Date(NOW - 1000).toISOString() }), NOW)!)).toBe('Repeat · next run soon')
  expect(say(repeatIdleOfJob(job({ state: 'stopped', paused: 'E_RUNS_DONE', last: { at: '', sentence: '5 runs done' } }), NOW)!)).toBe('Repeat stopped · 5 runs done')
  expect(repeatIdleOfJob(job({ state: 'working', fleet_state: 'sea' }), NOW)).toBeNull()
  expect(repeatIdleOfJob(null, NOW)).toBeNull()
})

test('where she goes is read off her own orders: the leg she sails, then every SAIL still queued', () => {
  const isPort = (c: string) => ['LIS', 'SET', 'SVQ', 'OPO'].includes(c)
  const order = (text: string, status = 'pending') => ({ id: text, seq: 1, text, verb: text.split(' ')[0], status, error_code: null, error_message: null, figures: null, result: null })
  const atSea = { ...fleet, status: 'SAILING', port: null, voyage: { id: 'v', to: 'SVQ' }, queue: [order('SAIL SVQ', 'active'), order('SELL cork ALL'), order('SAIL SET'), order('BUY salt 10'), order('SAIL OPO'), order('SAIL LIS', 'cancelled')] } as unknown as FleetView
  expect(stopsAhead(atSea, isPort)).toEqual(['SVQ', 'SET', 'OPO'])
  // in port with nothing queued: nowhere
  expect(stopsAhead(fleet, isPort)).toEqual([])
})

test('a starter reward has a History line; the away records link carries the card\'s window', () => {
  const reward = { id: 'e1', kind: 'STARTER_REWARD', payload: { step: 5, code: 'hull', ducats: 5000, reputation: 50 }, at: '', ducats_delta: 5000, balance_after: 0 } as unknown as LedgerEvent
  expect(headline(reward, (c) => c)).toBe('Starter reward: Second ship.')
  expect(headline({ ...reward, payload: { step: 9, code: 'something-new' } } as unknown as LedgerEvent, (c) => c)).toBe('Starter reward.')
  const href = hqHref({ ask: { sheet: 'away', since: 1000, until: 601000 } })
  expect(askOfParams(new URLSearchParams(href.split('?')[1]))).toEqual({ sheet: 'away', since: 1000, until: 601000 })
  expect(askOfParams(new URLSearchParams('sheet=away'))).toEqual({ sheet: 'away' })
})

// ── 2. THE DOORS A BROWSER HOLDS, against the build's own world ──────────────────────────────────────────────────

test.describe('the doors', () => {
  let db: LocalDb

  test.beforeAll(async () => {
    test.setTimeout(360_000)
    db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
    setBackend(createLocalBackend(db))
    // stores in the hold, as production keeps them; her casks at one day; her hold empty
    await db.pg.exec(`update public.world_config set value = 'false'::jsonb where key = 'ship_stores_separate'`)
  })
  test.afterAll(async () => {
    clearBackend()
    await db?.close()
  })

  const q1 = async <T>(sql: string, params: unknown[] = []) => (await db.pg.query<T>(sql, params)).rows[0]
  const theFleet = async () => expectOk(await worldFleets())[0]
  const oneDay = (fleetId: string) =>
    db.pg.query(
      `update public.ships s set cargo = '{}'::jsonb, cargo_basis = '{}'::jsonb, hold_grace_until = null,
              water_t = round(s.crew * public.wc_num('water_per_crew_day'), 3), food_t = round(s.crew * public.wc_num('food_per_crew_day'), 3)
        where s.fleet_id = $1`,
      [fleetId],
    )

  test('Make ready buys a week of stores, says the days and the hold room first, and never sells what she has', async () => {
    const f = await theFleet()
    await db.pg.query(`update public.fleets set status = 'DOCKED', ready_at = null where id = $1`, [f.id])
    await oneDay(f.id)
    const hold = Number((await q1<{ n: string }>('select sum(public.ship_hold_capacity(s.id)) as n from public.ships s where s.fleet_id = $1', [f.id])).n)

    const bill = expectOk(await cmdPreviewMakeReady(f.id, ['supplies']))
    expect(bill.lines).toHaveLength(1)
    const line = bill.lines[0]
    expect(line.fix).toBe('supplies')
    expect(line.days).toBe(7)
    expect(line.endurance_days).toBeGreaterThanOrEqual(6.9)
    // the room it takes: said, more than nothing, and far under the old full mark (45% of her hold)
    expect(line.hold_t).toBeGreaterThan(0)
    expect(line.hold_t!).toBeLessThan(hold * 0.1)

    const paid = expectOk(await cmdMakeReady(f.id, ['supplies']))
    expect(paid.total).toBe(bill.total)
    const stores = Number((await q1<{ n: string }>('select sum(s.water_t + s.food_t) as n from public.ships s where s.fleet_id = $1', [f.id])).n)
    expect(stores).toBeLessThan(hold * 0.1)
    // pressed again: nothing due
    expect(expectOk(await cmdPreviewMakeReady(f.id, ['supplies'])).lines).toHaveLength(0)

    // forty days aboard: no line, and not a ton gone
    await db.pg.query(
      `update public.ships s set water_t = round(s.crew * public.wc_num('water_per_crew_day') * 40, 3), food_t = round(s.crew * public.wc_num('food_per_crew_day') * 40, 3) where s.fleet_id = $1`,
      [f.id],
    )
    const before = (await q1<{ n: string }>('select sum(s.water_t + s.food_t) as n from public.ships s where s.fleet_id = $1', [f.id])).n
    expect(expectOk(await cmdMakeReady(f.id, ['supplies'])).lines).toHaveLength(0)
    expect((await q1<{ n: string }>('select sum(s.water_t + s.food_t) as n from public.ships s where s.fleet_id = $1', [f.id])).n).toBe(before)
  })

  test('goods are stored at once, with an order waiting ahead in her queue', async () => {
    const f = await theFleet()
    const here = await q1<{ id: string; code: string }>(`select p.id, p.code from public.ports p join public.fleets f on f.port_id = p.id where f.id = $1`, [f.id])
    await db.pg.query(`insert into public.port_buildings (port_id, kind) select $1, 'warehouse' where not exists (select 1 from public.port_buildings b where b.port_id = $1 and b.kind = 'warehouse')`, [here.id])
    const good = await q1<{ id: string; code: string }>(`select g.id, g.code from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = $1 where g.bulk > 0 and g.bulk <= 1 order by g.code limit 1`, [here.id])
    await db.pg.query(`update public.ships s set cargo = jsonb_build_object($2::text, 10), cargo_basis = jsonb_build_object($2::text, 1) where s.id = (select x.id from public.ships x where x.fleet_id = $1 order by x.is_flagship desc, x.id limit 1)`, [f.id, good.code])
    // her minute in port: a SAIL waits in her queue, as a Repeat's does
    const to = await q1<{ code: string; course: [number, number][] }>(
      `select p.code, public.sea_course($1, r.port_id) as course from voyage.reach_from($1) r join public.ports p on p.id = r.port_id and p.kind = 'HARBOUR'
        where r.nm between 20 and 420 and public.sea_course($1, r.port_id) is not null order by r.nm, p.code limit 1`,
      [here.id],
    )
    await db.pg.query(`update public.fleets set ready_at = now() + interval '5 minutes' where id = $1`, [f.id])
    expect(expectOk(await cmdIssue(f.id, `SAIL ${to.code}`, null, to.course)).order.status).toBe('pending')

    const stored = async () => Number((await q1<{ n: string | null }>(`select (select ps.qty from public.player_storage ps where ps.port_id = $1 and ps.good_id = $2 and ps.player_id = (select f.player_id from public.fleets f where f.id = $3)) as n`, [here.id, good.id, f.id])).n ?? 0)
    const put = expectOk(await cmdMoveStored(f.id, `STORE ${good.code} 4`))
    expect(put.verb).toBe('STORE')
    expect(await stored()).toBe(4)
    // her SAIL still waits: nothing of her queue was touched
    expect(put.queue.filter((o) => o.status === 'pending')).toHaveLength(1)
    expectOk(await cmdMoveStored(f.id, `TAKE ${good.code} 1`, put.version))
    expect(await stored()).toBe(3)
    // only STORE and TAKE
    const no = await cmdMoveStored(f.id, `SELL ${good.code} ALL`)
    expect(no.ok).toBe(false)
    if (!no.ok) expect(no.refusal.code).toBe('E_PARSE')
    expect(await stored()).toBe(3)
    await cmdIssue(f.id, 'CLEAR')
    await db.pg.query(`update public.fleets set ready_at = null where id = $1`, [f.id])
  })

  test('the away window is one window, and History adds up to the purse', async () => {
    const f = await theFleet()
    const t0 = new Date(Date.now() - 60_000).toISOString()
    const done = expectOk(await worldAwayDone(t0))
    // everything this spec did was in the last minute: her one fleet, and the coin its rows came to
    const ledger = await q1<{ fleet: string; all: string }>(
      `select coalesce(sum(l.ducats_delta) filter (where l.fleet_id = $1), 0) as fleet, coalesce(sum(l.ducats_delta), 0) as all
         from public.ledger l where l.player_id = (select f.player_id from public.fleets f where f.id = $1) and l.created_at > $2::timestamptz and l.kind <> 'FOUNDING'`,
      [f.id, t0],
    )
    expect(done.fleets.map((x) => x.fleet)).toEqual([f.id])
    expect(done.fleets[0].earned).toBe(Number(ledger.fleet))
    expect(done.coin).toBe(Number(ledger.all))
    // a window before it: nobody
    expect(expectOk(await worldAwayDone(new Date(Date.now() - 3_600_000).toISOString(), new Date(Date.now() - 1_800_000).toISOString())).fleets).toHaveLength(0)
    // every coin that moved since the founding is on a line of History
    const page = expectOk(await worldLedger(null, 200))
    const lines = page.events.filter((e) => e.kind !== 'FOUNDED').reduce((n, e) => n + (e.ducats_delta ?? 0), 0)
    expect(lines).toBe(Number(ledger.all))
  })
})

// ── 3. THE SCREENS, at 390 and at 1440 ────────────────────────────────────────────────────────────────────────

// The shipped image with the standing jobs lit, stores in the hold, and every new company's first ship handed: her casks at one day, and
// a Repeat (Lisbon to Setubal) that WAITS: "nothing to buy now", asked again in eight minutes. She sent no plan this week.
const WAITING_REPEAT = `
  update public.world_config set value = 'true'::jsonb where key = 'fleet_jobs_enabled';
  update public.world_config set value = 'false'::jsonb where key in ('ship_stores_separate', 'sea_conditions_bite');
  create function public.spec_honest_idle() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    update public.ships s set hold_grace_until = null, water_t = round(s.crew * public.wc_num('water_per_crew_day'), 3), food_t = round(s.crew * public.wc_num('food_per_crew_day'), 3)
     where s.id = new.id;
    insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at, next_at, last)
    values (new.fleet_id, new.player_id, 'fixed', '{"good": "cork", "buy": "LIS", "sell": "SET", "stops": []}'::jsonb, now(), now(), now() + interval '8 minutes',
            jsonb_build_object('at', now(), 'wait', 'low', 'sentence', 'nothing to buy now'))
    on conflict do nothing;
    return null;
  end $$;
  create trigger spec_honest_idle after insert on public.ships for each row when (new.is_flagship) execute function public.spec_honest_idle();
`
const world = () => patchedWorldImage('honest-idle', (pg) => pg.exec(WAITING_REPEAT).then(() => undefined))

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)

for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const) {
  test.describe(`${size.width}`, () => {
    test.use({ locale: 'en-US', viewport: size })

    test('a waiting Repeat says why with Send beside it; Make ready says days and hold; the away card is one window', async ({ page, request, baseURL }, info) => {
      test.setTimeout(900_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      const shot = async (name: string) => {
        await page.waitForTimeout(500)
        await page.screenshot({ path: info.outputPath(`${size.width}-${name}.png`) })
        if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/honest-${size.width}-${name}.png` })
      }
      // the away card of a return: this device's mark set back by the NEW document, before the app runs
      await page.addInitScript(() => {
        const m = sessionStorage.getItem('honest-idle-away')
        if (m === null) return
        sessionStorage.removeItem('honest-idle-away')
        const key = Object.keys(localStorage).find((k) => k.startsWith('bv:last-seen:'))
        if (key) localStorage.setItem(key, m)
      })
      await serveWorldImage(page, await world())

      // ── FLEETS: the waiting Repeat says why, and Send stands on her card ──
      await page.goto('fleets')
      await ready(page)
      const card = page.getByTestId('fleet-card').first()
      const said = card.getByTestId('repeat-idle')
      await expect(said).toHaveText(/^Repeat waits · nothing to buy now · asks again in \d+m$/, { timeout: 180_000 })
      // whole on the glass: nothing of the sentence is cut off or hidden behind Send
      expect(await said.evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth)).toBe(true)
      await expect(card.getByTestId('fleet-send-open')).toBeVisible()
      expect(await sideways(page)).toBe(false)
      await shot('fleets-repeat-waits')

      // ── HQ: the same words on her row, where she goes instead of "No plan", and Send ──
      await page.goto('city')
      await ready(page)
      const hq = page.getByTestId('hq-route-row').first()
      await expect(hq).toHaveAttribute('data-repeat-idle', 'waits', { timeout: 180_000 })
      await expect(hq.getByTestId('repeat-idle')).toHaveText(/^Repeat waits · nothing to buy now · asks again in \d+m$/)
      expect(await hq.getByTestId('repeat-idle').evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth)).toBe(true)
      await expect(hq.getByTestId('hq-route-stops')).toHaveText(/^Lisbon → Set[úu]bal$/)
      await expect(hq.getByTestId('hq-route-plan')).toBeVisible()
      expect(await sideways(page)).toBe(false)
      await hq.getByTestId('repeat-idle').scrollIntoViewIfNeeded()
      await shot('hq-repeat-waits')
      // her Repeat taken away (the chip's own press): the row is a plain idle fleet again
      await hq.getByTestId('hq-route-repeat').click()
      await expect(hq).not.toHaveAttribute('data-repeat-idle', /.+/, { timeout: 60_000 })

      // ── MAKE READY: the days she will hold and the room they take, before the press; pressed, her hold is still hers ──
      await page.goto('fleets')
      await ready(page)
      await page.getByTestId('fleets-ready-open').click()
      const bill = page.getByTestId('fleets-ready')
      const stores = bill.getByTestId('make-ready-stores')
      await expect(stores).toBeVisible({ timeout: 120_000 })
      await expect(stores).toHaveText(/^7\.0 days · \d+(\.\d)? tons? of hold$/)
      const tons = Number(await stores.getAttribute('data-hold'))
      expect(tons).toBeGreaterThan(0)
      expect(tons).toBeLessThan(10)
      await expect(bill.getByTestId('make-ready-fix')).toHaveText('Top up')
      expect(await sideways(page)).toBe(false)
      await shot('make-ready-bill')
      await bill.getByTestId('make-ready-go').click()
      await expect(bill.getByTestId('make-ready-none')).toBeVisible({ timeout: 60_000 })

      // ── WHILE AWAY: one window. Ten minutes back: Money, Done and the records are all of those ten minutes ──
      await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('bv:last-seen:'))), { timeout: 120_000 }).toBe(true)
      const mark = JSON.parse(await page.evaluate(() => localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('bv:last-seen:'))!)!)) as { ducats: number }
      await page.evaluate((m) => sessionStorage.setItem('honest-idle-away', m), JSON.stringify({ ...mark, ducats: mark.ducats - 500, at: Date.now() - 10 * 60_000 }))
      await page.goto('city')
      await ready(page)
      const away = page.getByTestId('away-card')
      await expect(away).toBeVisible({ timeout: 120_000 })
      await expect(away.getByTestId('away-title')).toHaveText('While away · 10m')
      const done = away.getByTestId('away-done')
      await expect(done).toBeVisible({ timeout: 60_000 })
      // the stores she bought a moment ago are in the window: her fleet's line is that coin, no "runs" (she landed no sale)
      const job = done.getByTestId('away-done-job')
      await expect(job).toHaveCount(1)
      expect(Number(await job.getAttribute('data-earned'))).toBeLessThan(0)
      expect(Number(await job.getAttribute('data-runs'))).toBe(0)
      const since = Number(await done.getAttribute('data-since'))
      const until = Number(await done.getAttribute('data-until'))
      expect(until - since).toBeGreaterThan(9.5 * 60_000)
      expect(until - since).toBeLessThan(11 * 60_000)
      await shot('away-one-window')
      await away.getByTestId('away-records').click()
      const records = page.getByTestId('hq-sheet-away').getByTestId('away-records')
      await expect(page.getByTestId('hq-sheet-away')).toBeVisible({ timeout: 60_000 })
      expect(Date.parse((await records.getAttribute('data-since'))!)).toBe(since)
      expect(Number(await records.getAttribute('data-until'))).toBe(until)
      await shot('away-records')

      // ── HISTORY: the Money card says what it adds up ──
      await page.goto('ledger')
      await ready(page)
      await expect(page.getByTestId('ledger-money-of')).toHaveText(/^Coin in and out, the \d+ entr(y|ies) listed\. Earned is profit on goods sold\.$/, { timeout: 120_000 })
      expect(await sideways(page)).toBe(false)
      await shot('history-money')
    })
  })
}
