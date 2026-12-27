import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { LANDS_WITHIN_MS } from './arrivalWait.fixture'
import { answered, sail, sendTray } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { planDeals, planSales, stopLines, SELL_ALL } from '../src/domain/route/weekPlan'
import { planSaid } from '../src/live/planSaid'
import { t, translateMaybe } from '../src/lib/i18n'

// DELIVER IS A CHOICE ON THE ROUTE (0605). A city's ship job (0598) could be delivered only by a press where she lay: a route planned
// in Send sold the job's good plain, and the bonus was lost unless she was there to press. Now a stop's face in Send has a third choice
// beside Sell and keep: Deliver, where the city has a job for a good she carries in.
//   D1 (pure)  the line is `SELL <good> ALL DELIVER`, the asked sale carries `deliver`, and what the plan could not do is said in a line.
//   D2         on a served build, 390 and 1440: she lies at Lisbon with 60 cardamom, Porto has a job for 40. Send, Porto, its face:
//              "Deliver Cardamom · 40 wanted". Pressed, the face says the bonus the server told and Planned grows by exactly it; nothing
//              on the face moves when that answer lands. Sailed, her week's Earned is what Send planned.
//   D3 (pure)  the new words have their Korean entries (Korean is not served yet).

const WORLD = `
  update public.world_config set value = 'true'::jsonb
   where key in ('seen_prices_enabled', 'week_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled', 'map_squares_on', 'hold_requests_enabled',
                 'economy_closed', 'city_treasury_enabled');
  update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
  insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
  update public.port_treasury set ducats = 50000000, reserve = 0;
  select public.week_turn(now());
  create function public.spec_deliver_scene() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
  declare
    v_port uuid := (select p.id from public.ports p where p.code = 'OPO' and p.kind = 'HARBOUR');
    v_good uuid := (select g.id from public.goods g where g.code = 'cardamom');
    v_mid  numeric;
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    update public.ships set cargo = '{"cardamom": 60}'::jsonb, cargo_basis = '{"cardamom": 100}'::jsonb where id = new.id;
    select round(q.mid, 2) into v_mid from world.price(v_port, v_good) q;
    insert into public.trade_contracts
      (port_id, good_id, posted_day, seq, qty, premium_pct, mid_at_post, premium_per_unit, premium_ducats, expires_day, status, escrow, size)
    values
      (v_port, v_good, world.game_day(), 101, 40, 0.15, v_mid, round(v_mid * 0.15, 2), ceil(round(v_mid * 0.15, 2) * 40), world.game_day() + 2, 'open', 0, 'hold')
    on conflict do nothing;
    return null;
  end $$;
  create trigger spec_deliver_scene after insert on public.ships for each row when (new.is_flagship) execute function public.spec_deliver_scene();
`
const world = () => patchedWorldImage('send-deliver', async (pg) => void (await pg.exec(WORLD)))

const event = (kind: string, payload: Record<string, unknown>) => ({ id: kind, kind, payload, at: '2026-12-27T00:00:00Z', ducats_delta: null, balance_after: null })

test('the line is SELL <good> ALL DELIVER, the asked sale says deliver, and a missed job is said in one line', () => {
  const { deals, into } = planDeals([{ ...SELL_ALL, deliver: ['salt', 'wine'] }, { ...SELL_ALL, deliver: ['salt'] }], { salt: 30, hake: 5 }, () => false)
  // wine is not aboard: a delivery is a way of selling what she carries, never a line of its own
  expect(deals[0]).toEqual({ buy: {}, sell: ['hake', 'salt'], deliver: ['salt'] })
  // sold at the first stop, it is not aboard at the second: no line, no delivery
  expect(deals[1]).toEqual({ buy: {}, sell: [] })
  expect(stopLines(deals)[0].map((l) => l.text)).toEqual(['SELL hake ALL', 'SELL salt ALL DELIVER'])
  expect(planSales(['LIS', 'OPO'], deals, into)).toEqual([
    { stop: 0, port: 'LIS', good: 'hake', units: 5 },
    { stop: 0, port: 'LIS', good: 'salt', units: 30, deliver: true },
  ])
  const good = (g: string) => g
  const reason = (_: string | null, s: string | null) => s ?? ''
  expect(planSaid(event('SOLD', { good: 'Salt', qty: 30, job_missed: 'E_NO_JOB' }), t, good, reason)).toBe('Job gone: Salt sold without bonus')
  expect(planSaid(event('SOLD', { good: 'Salt', qty: 30 }), t, good, reason)).toBeNull()
  expect(planSaid(event('SOLD', { good: 'Salt', qty: 10, after_job: { delivered: 20, bonus: 318 } }), t, good, reason)).toBeNull()
  expect(planSaid(event('NOT_SOLD', { good: 'Salt', code: 'E_DAILY_CAP', sentence: 'Day limit 0 / 10 tons', after_job: true }), t, good, reason)).toBe(
    'Delivered, rest not sold: Salt · Day limit 0 / 10 tons',
  )
})

const num = async (l: Locator, attr: string) => Number((await l.getAttribute(attr)) ?? NaN)
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
const shot = async (page: Page, name: string) => {
  if (!process.env.HQ_SHOTS) return
  await page.waitForTimeout(700)
  await page.screenshot({ path: `${process.env.HQ_SHOTS}/${name}.png` })
}
/** Where a part of the tray stands, in whole pixels. */
const boxOf = async (l: Locator) => {
  const b = (await l.boundingBox())!
  return [b.x, b.y, b.width, b.height].map(Math.round)
}
/** No word of a part is cut: nothing in it is wider than its own box. */
const cut = (l: Locator) => l.evaluate((el) => [el, ...el.querySelectorAll('*')].some((e) => e.scrollWidth > e.clientWidth + 1))

async function openSend(page: Page) {
  await page.getByTestId('nav-cell-/fleets').first().click()
  await page.getByTestId('fleet-send-open').first().click({ timeout: LANDS_WITHIN_MS })
  const tray = sendTray(page)
  await expect(tray).toBeVisible({ timeout: 120_000 })
  return tray
}

async function toPorto(page: Page, find: string) {
  const tray = await openSend(page)
  await tray.getByTestId('send-add').click()
  const row = tray.locator('[data-testid="send-city-row"][data-port="OPO"]')
  // the list is the nearest six; found by name only when Porto is not among them
  if (!(await row.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false))) await tray.getByTestId('send-city-find').fill(find)
  await expect(row).toBeVisible({ timeout: 60_000 })
  await row.click()
  await expect(tray.getByTestId('week-stop').last()).toHaveAttribute('data-port', 'OPO')
  return tray
}

async function planned(page: Page, tray: Locator): Promise<number> {
  expect(await answered(page), 'the plan is refused').toBe(true)
  const figures = tray.getByTestId('week-figures')
  await expect(figures).toHaveAttribute('data-planned', /-?\d/, { timeout: 120_000 })
  await page.waitForTimeout(1500)
  return num(figures, 'data-planned')
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }])
  test.describe(`on a served build, ${viewport.width}`, () => {
    test.use({ locale: 'en-US', viewport })

    test('Deliver is a choice on the stop: its bonus is in Planned, nothing moves, and Earned is what was planned', async ({ page, request, baseURL }) => {
      test.setTimeout(2 * LANDS_WITHIN_MS + 600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await world())
      await page.goto('command')
      await ready(page)
      await page.getByTestId('nav-cell-/city').first().click()
      const week = page.getByTestId('hq-route-row').first()
      await expect(week).toHaveAttribute('data-earned', /-?\d/, { timeout: 120_000 })
      const was = await num(week, 'data-earned')

      const tray = await toPorto(page, 'Porto')
      const plain = await planned(page, tray)
      const figures = tray.getByTestId('week-figures')
      await expect(figures).not.toHaveAttribute('data-bonus', /\d/)

      // ── PORTO'S FACE: the job for what she carries in is a third choice ──
      await tray.getByTestId('week-stop').last().click()
      const chip = tray.getByTestId('week-deliver-cardamom')
      await expect(chip).toBeVisible({ timeout: 90_000 })
      await expect(chip).toHaveText('Deliver Cardamom · 40 wanted')
      await expect(chip).toHaveAttribute('aria-pressed', 'false')
      const says = tray.getByTestId('week-deliver-says')
      await expect(says).toHaveText('Paid on delivery. Part is paid as part. Late: no bonus.')
      await expect(tray.getByTestId('week-sell-cardamom')).toHaveAttribute('aria-pressed', 'true')
      const jobs = tray.getByTestId('week-stop-jobs')
      const sell = tray.getByTestId('week-stop-sell')
      const before = { jobs: await boxOf(jobs), sell: await boxOf(sell), says: await boxOf(says), sail: await boxOf(tray.getByTestId('map-send-ratio-send')) }
      await shot(page, `send-deliver-choice-${viewport.width}`)

      // ── PRESSED: the server's bonus is said, and nothing moved when it landed ──
      await chip.click()
      await expect(chip).toHaveAttribute('aria-pressed', 'true')
      await expect(says).toHaveAttribute('data-bonus', /^[1-9]/, { timeout: 120_000 })
      const bonus = await num(says, 'data-bonus')
      await expect(says).toHaveText(`Bonus +${bonus.toLocaleString('en-US')} · the rest is sold`)
      const after = { jobs: await boxOf(jobs), sell: await boxOf(sell), says: await boxOf(says), sail: await boxOf(tray.getByTestId('map-send-ratio-send')) }
      expect(after, 'the face moved when the bonus landed').toEqual(before)
      expect(await cut(jobs), 'a word of the job line is cut').toBe(false)
      expect(await sideways(page), 'the page scrolls sideways').toBe(false)
      await shot(page, `send-deliver-on-${viewport.width}`)

      // ── PLANNED counts it: the plain plan and the bonus (a coin apart at the most: two sales are two roundings) ──
      await tray.getByTestId('send-face-back').click()
      const plan = await planned(page, tray)
      expect(await num(figures, 'data-bonus')).toBe(bonus)
      expect(Math.abs(plan - (plain + bonus)), `plain ${plain}, bonus ${bonus}, planned ${plan}`).toBeLessThanOrEqual(1)
      await shot(page, `send-deliver-planned-${viewport.width}`)

      // ── REPEAT SELLS PLAIN: the repeated job never delivers, so Planned falls to the plain plan and says no bonus; her choice is kept ──
      const repeat = tray.getByTestId('week-repeat')
      const sailBox = await boxOf(tray.getByTestId('map-send-ratio-send'))
      await repeat.click()
      await expect(figures).not.toHaveAttribute('data-bonus', /\d/, { timeout: 120_000 })
      await expect.poll(async () => num(figures, 'data-planned'), { timeout: 120_000, message: `Repeat on: Planned did not fall to the plain ${plain}` }).toBe(plain)
      await tray.getByTestId('week-stop').last().click()
      await expect(chip).toHaveAttribute('aria-pressed', 'false')
      await expect(says).toHaveText('Repeat sells without the bonus')
      await expect(says).not.toHaveAttribute('data-bonus', /\d/)
      expect({ jobs: await boxOf(jobs), sell: await boxOf(sell), says: await boxOf(says), sail: await boxOf(tray.getByTestId('map-send-ratio-send')) }, 'the face moved under Repeat').toEqual(after)
      await shot(page, `send-deliver-repeat-${viewport.width}`)
      await tray.getByTestId('send-face-back').click()
      await repeat.click()
      await expect(figures).toHaveAttribute('data-bonus', String(bonus), { timeout: 120_000 })
      await expect.poll(async () => num(figures, 'data-planned'), { timeout: 120_000 }).toBe(plan)
      expect(await boxOf(tray.getByTestId('map-send-ratio-send')), 'Sail moved').toEqual(sailBox)
      await tray.getByTestId('week-stop').last().click()
      await expect(chip).toHaveAttribute('aria-pressed', 'true')
      await expect(says).toHaveAttribute('data-bonus', String(bonus))
      await tray.getByTestId('send-face-back').click()
      expect(await planned(page, tray)).toBe(plan)

      // ── SAILED: Earned is what Send planned ──
      await sail(page)
      await page.getByTestId('nav-cell-/city').first().click()
      let now = was
      await expect
        .poll(
          async () => {
            const read = await num(page.getByTestId('hq-route-row').first(), 'data-earned')
            if (!Number.isNaN(read)) now = read
            return Math.abs(now - was - plan)
          },
          { timeout: LANDS_WITHIN_MS, message: `Send planned ${plan}; her week's Earned went from ${was} to ${now}` },
        )
        .toBeLessThanOrEqual(1)
      console.log(`SEND_DELIVER ${JSON.stringify({ width: viewport.width, plain, bonus, planned: plan, earned: now - was })}`)
      await shot(page, `send-deliver-earned-${viewport.width}`)
    })
  })

// Korean is not served yet (the game stays English until the language switch is drawn: docs/KOREAN_LATER.md), so its words are read
// from the dictionary: every new line of this slice has its Korean entry.
test('the choice and what it brings have their Korean words', () => {
  for (const [dict, key] of [['jobs', 'deliver'], ['jobs', 'wants'], ['jobs', 'here'], ['jobs', 'planBonus'], ['jobs', 'planLate'], ['jobs', 'planRepeat'], ['feed', 'jobMissed'], ['feed', 'jobRest']] as const) {
    const ko = translateMaybe('ko', dict, key)
    expect(ko, `${dict}.${key} has no Korean entry`).toMatch(/[가-힣]/)
  }
})
