// ═══════════════════════════════════════════════════════════════════════════
// PUT EXTRA SUPPLIES ASHORE (migration 0612)
// ═══════════════════════════════════════════════════════════════════════════
//
// Until 0609 one press of Make ready filled a ship to 45% of her hold with stores. 0609 stopped that and could not mend the ships
// already filled: nothing in the game took stores off a ship (a live company's two ships held 161 and 298 days in 79 of 180 and 83 of
// 186 tons). NOW Make ready's bill carries one line for such a fleet: the days she holds and the room they take, a press "Keep 7 days",
// and, before she commits, "Nothing is paid for them." After the press her hold is hers again, and History has one line.
//
// TWO PARTS: the door a browser holds, against the build's own world; and the screens at 390 and 1440.

import { test, expect, type Page } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { builtWorldImage } from './builtWorld.fixture'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { headline } from '../src/features/ledger/headline'
import { clearBackend, cmdLandStores, cmdPreviewLandStores, cmdPreviewMakeReady, createLocalBackend, expectOk, setBackend, worldFleets, worldLedger, type LedgerEvent } from '../src/lib/rpc'

/** A ship as the old Make ready left her: stores to the full mark, 0.45 of her hold. */
const FILL = `update public.ships s set hold_grace_until = null,
                     water_t = round(public.ship_hold_capacity(s.id) * 0.45 * w.w / (w.w + w.f), 3), food_t = round(public.ship_hold_capacity(s.id) * 0.45 * w.f / (w.w + w.f), 3)
                from (select public.wc_num('water_per_crew_day') as w, public.wc_num('food_per_crew_day') as f) w`

test('History says it in one line', () => {
  const e = { id: 'e', kind: 'STORES_LANDED', payload: { fleet: 'Gaivota', tons: 79.04, keep: 7, days: 289.3 }, at: '', ducats_delta: null, balance_after: null } as unknown as LedgerEvent
  expect(headline(e, (c) => c)).toBe('Gaivota put 79 tons of supplies ashore, kept 7 days.')
})

test.describe('the door', () => {
  let db: LocalDb
  test.beforeAll(async () => {
    test.setTimeout(360_000)
    db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
    setBackend(createLocalBackend(db))
    await db.pg.exec(`update public.world_config set value = 'false'::jsonb where key = 'ship_stores_separate'`)
  })
  test.afterAll(async () => {
    clearBackend()
    await db?.close()
  })

  test('the bill says the days and the tons; the press frees her hold for no coin; Make ready then has nothing to buy', async () => {
    const f = expectOk(await worldFleets())[0]
    await db.pg.query(`update public.fleets set status = 'DOCKED', ready_at = null where id = $1`, [f.id])
    await db.pg.query(`${FILL} where s.fleet_id = $1`, [f.id])
    const before = expectOk(await worldFleets())[0]
    const purse = async () => Number((await db.pg.query<{ ducats: string }>('select ducats from public.players where auth_uid = $1', [db.authUid])).rows[0].ducats)
    const coin = await purse()

    const bill = expectOk(await cmdPreviewLandStores(null))
    expect(bill.lines).toHaveLength(1)
    const line = bill.lines[0]
    expect(line.fleet_id).toBe(f.id)
    expect(line.keep).toBe(7)
    expect(line.days).toBeGreaterThan(100)
    // near half her hold, as the old press left it
    expect(line.tons).toBeGreaterThan(line.hold * 0.4)
    // a dry run moves nothing
    expect(expectOk(await worldFleets())[0].free_hold).toBe(before.free_hold)

    const done = expectOk(await cmdLandStores(f.id))
    expect(done.lines[0].tons).toBe(line.tons)
    const after = expectOk(await worldFleets())[0]
    // the hold she got back is the tons the bill said, to the ton, and it cost and paid nothing
    expect(after.free_hold - before.free_hold).toBeCloseTo(line.tons, 1)
    expect(after.endurance_days).toBeGreaterThanOrEqual(6.9)
    expect(await purse()).toBe(coin)
    // nothing more to land, and Make ready's supplies are not due: she holds the week
    expect(expectOk(await cmdPreviewLandStores(f.id)).lines).toHaveLength(0)
    expect(expectOk(await cmdPreviewMakeReady(f.id, ['supplies'])).lines).toHaveLength(0)
    // one History line, with no money beside it
    const told = expectOk(await worldLedger(null, 50)).events.filter((e) => e.kind === 'STORES_LANDED')
    expect(told).toHaveLength(1)
    expect(told[0].ducats_delta).toBeNull()
  })
})

// The shipped image with stores in the hold, and every new company's first ship filled as the old Make ready filled her.
const FULL_SHIP = `
  update public.world_config set value = 'false'::jsonb where key in ('ship_stores_separate', 'sea_conditions_bite');
  create function public.spec_extra_stores() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    ${FILL} where s.id = new.id;
    return null;
  end $$;
  create trigger spec_extra_stores after insert on public.ships for each row when (new.is_flagship) execute function public.spec_extra_stores();
`
const world = () => patchedWorldImage('extra-stores', (pg) => pg.exec(FULL_SHIP).then(() => undefined))
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)

for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const) {
  test.describe(`${size.width}`, () => {
    test.use({ locale: 'en-US', viewport: size })

    test('Make ready offers to put extra supplies ashore, says nothing is paid, and her hold is hers after the press', async ({ page, request, baseURL }, info) => {
      test.setTimeout(900_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      const shot = async (name: string) => {
        await page.waitForTimeout(500)
        await page.screenshot({ path: info.outputPath(`${size.width}-${name}.png`) })
        if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/extra-${size.width}-${name}.png` })
      }
      await serveWorldImage(page, await world())
      await page.goto('fleets')
      await ready(page)
      const card = page.getByTestId('fleet-card').first()
      // her hold as the old press left it: near half taken, nothing aboard but stores
      const holdFigure = card.getByTestId('fleet-row-bars').getByText(/^\d+ \/ \d+$/).first()
      await expect(holdFigure).toBeVisible({ timeout: 180_000 })
      const [used0, total] = (await holdFigure.innerText()).split(' / ').map(Number)
      expect(used0).toBeGreaterThan(total * 0.4)

      await page.getByTestId('fleets-ready-open').click()
      const line = page.getByTestId('fleets-ready').getByTestId('land-stores-line')
      await expect(line).toBeVisible({ timeout: 120_000 })
      await expect(line.getByTestId('land-stores-what')).toHaveText(/^\d[\d,.]* days take \d+ tons of hold$/)
      await expect(line.getByTestId('land-stores-free')).toHaveText('Nothing is paid for them.')
      await expect(line.getByTestId('land-stores-go')).toHaveText('Keep 7 days')
      // whole on the glass
      for (const id of ['land-stores-what', 'land-stores-free', 'land-stores-go'])
        expect(await line.getByTestId(id).evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth), id).toBe(true)
      // not part of the one press: with her casks full nothing else is due, and no "Make ready N" stands over it
      await expect(page.getByTestId('fleets-ready').getByTestId('make-ready-go')).toHaveCount(0)
      expect(await sideways(page)).toBe(false)
      await shot('bill')
      const tons = Number(await line.getAttribute('data-tons'))

      await line.getByTestId('land-stores-go').click()
      await expect(line).toHaveCount(0, { timeout: 60_000 })
      // her hold figure is right on her card: what the stores took is free again
      await expect.poll(async () => Number((await holdFigure.innerText()).split(' / ')[0]), { timeout: 60_000 }).toBeLessThan(total * 0.05)
      expect(used0 - Number((await holdFigure.innerText()).split(' / ')[0])).toBeGreaterThan(tons - 2)
      await shot('after')

      await page.goto('ledger')
      await ready(page)
      await expect(page.getByText(/put \d+ tons of supplies ashore, kept 7 days\./).first()).toBeVisible({ timeout: 120_000 })
      await shot('history')
    })
  })
}
