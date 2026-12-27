import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { answered, mapAtRest, openSendTo, sail, sailPress, sendTray } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE SEND TRAY, AFTER THE PLAY-TEST OF 2026-12-28 (a served build, 390x844 and 1440x900)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//   M1  A PLAN IS NOT LOST WHEN SHE SAILS MID-PLAN. She lies at Lisbon with port time still to run (the world's patch: four minutes)
//       and an order to Setubal behind it. Send is opened again: a buy is chosen where she lies, and Porto is a stop. When her port
//       time runs out she leaves on the old order. The tray then says in one sentence that she has sailed and what is not bought,
//       Sail waits, and the plan is not sent by a press. Turn back: Lisbon is her first stop again with the buy she chose.
//   M2  THE SQUARE SHE PAYS FOR. The Canaries' sheet names its three ports before she pays. Paid, Las Palmas (whose straight course
//       clips the closed Sahara coast) is a stop she can sail to: no "Shut". THE CITY SHE LIES IN is found as a later stop (there and
//       back), never as the next stop from itself, and is named on the chart ("Now Lisbon"). ON THE GLASS THE TRAY LEAVES IN SIGHT: her ship, picked from the fleet list, and
//       then zoomed in on three times, stands in the part of the map the tray does not cover.
// SEND_SHOTS=<dir> also writes the pictures there.

const SIZES = [
  { tag: '390', width: 390, height: 844, touch: true },
  { tag: '1440', width: 1440, height: 900, touch: false },
] as const

const SHOTS = process.env.SEND_SHOTS ?? null
async function shot(page: Page, name: string) {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await page.waitForTimeout(600)
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) })
}

/** On founding (the page founds her on its first boot): what a patch wants done for her flagship's fleet. */
const onFounding = (name: string, body: string) => `
  create function public.${name}() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    ${body}
    return null;
  end $$;
  create trigger ${name} after insert on public.ships for each row when (new.is_flagship) execute function public.${name}();`

// M1: her port time runs four minutes from her founding (fleets.ready_at: she may not sail before it)
const PORT_TIME_S = 240
const held = () =>
  patchedWorldImage('send-sails-mid-plan', async (pg) => {
    await pg.exec(`
      update public.world_config set value = 'true'::jsonb where key in ('seen_prices_enabled', 'week_prices_enabled');
      update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
      select public.week_turn(now());
      ${onFounding('spec_port_time', `update public.fleets set ready_at = now() + interval '${PORT_TIME_S} seconds' where id = new.fleet_id;`)}`)
  })

// M2: the squares lit, this spec's own price ladder, and coin for the first square
const squaresLit = () =>
  patchedWorldImage('send-square-paid', async (pg) => {
    await pg.exec(`
      update public.world_config set value = '[50000, 100000, 200000, 400000, 800000]'::jsonb where key = 'square_prices';
      update public.world_config set value = 'true'::jsonb where key = 'map_squares_on';
      ${onFounding('spec_square_purse', `if not exists (select 1 from public.ledger l where l.player_id = new.player_id and l.kind = 'SPEC') then perform public.credit(new.player_id, 'SPEC', 60000); end if;`)}`)
  })

/** Where a point of the chart (degrees) stands on the glass. */
const glassPoint = (page: Page, lat: number, lon: number) =>
  page.evaluate(([la, lo]) => {
    const svg = document.querySelector('[data-testid="map-view"]') as SVGSVGElement
    const pt = svg.createSVGPoint()
    pt.x = lo
    pt.y = -la
    const at = pt.matrixTransform(svg.getScreenCTM()!)
    return { x: at.x, y: at.y }
  }, [lat, lon] as const)

/** Add a stop by Find city: the typed name's row, pressed. */
async function addStop(page: Page, name: string, code: string) {
  const tray = sendTray(page)
  await tray.getByTestId('send-add').click()
  await tray.getByTestId('send-city-find').fill(name)
  await tray.locator(`[data-testid="send-city-row"][data-port="${code}"]`).click()
  await expect(tray.getByTestId('week-stop').last()).toHaveAttribute('data-port', code)
}

/** Where her ship lies (Lisbon's mark: a fleet in port is drawn at its harbour) and the part of the map the tray leaves in sight, in page pixels. */
const shipAndClear = (page: Page) =>
  page.evaluate(() => {
    const box = (e: Element) => e.getBoundingClientRect()
    const glass = box(document.querySelector('[data-testid="map-chart"]')!)
    const tray = box(document.querySelector('[data-testid="send-sheet"]')!)
    const ship = box(document.querySelector('[data-testid="map-ports"] [data-port-code="LIS"]')!)
    const beside = tray.width < glass.width - 1
    return {
      ship: { x: ship.x + ship.width / 2, y: ship.y + ship.height / 2 },
      clear: beside ? { left: glass.left, right: tray.left, top: glass.top, bottom: glass.bottom } : { left: glass.left, right: glass.right, top: glass.top, bottom: tray.top },
    }
  })

for (const size of SIZES) {
  test.describe(`Send at ${size.tag}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.touch, locale: 'en-US' })

    test('M1: she sails mid-plan, and the tray keeps her plan, says so, and waits for her word', async ({ page, request, baseURL }) => {
      test.setTimeout(900_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await held())
      await page.goto('map')
      await ready(page)

      // HER OLD ORDER: Setubal, sent while her port time runs. She stays at the quay until it is over
      expect(await openSendTo(page, ['SET']), 'Setubal is not a city she can be sent to from the Map').toBe('SET')
      await sail(page)

      // THE NEW PLAN, made while she waits: a buy where she lies, then Porto
      expect(await openSendTo(page, ['OPO', 'CAD']), 'no second city to plan for').not.toBeNull()
      const tray = sendTray(page)
      await expect(tray.getByTestId('send-status')).toHaveText('Replaces 1 order')
      const now = tray.getByTestId('week-stop').first()
      await expect(now).toHaveAttribute('data-port', 'LIS')
      await now.click()
      const line = tray.locator('[data-testid^="week-buy-"]').first()
      await expect(line).toBeVisible({ timeout: 60_000 })
      const good = (await line.getAttribute('data-testid'))!.slice('week-buy-'.length)
      const goodName = ((await line.locator('span').first().evaluate((e) => e.firstChild?.textContent)) ?? '').trim()
      const units = line.locator('input')
      await units.fill('3')
      await units.press('Enter')
      await tray.getByTestId('send-face-back').click()
      await expect(now).toContainText('Buy 3')
      expect(await answered(page), 'the plan with a buy at Lisbon is not open').toBe(true)
      await shot(page, `${size.tag}-m1-1-planned`)

      // SHE LEAVES on her old order while the tray stands open: one sentence, her two answers, and Sail waits
      const status = tray.locator('[data-testid="send-status"][data-why]')
      await expect(status, 'she never left the quay, or the tray said nothing when she did').toContainText('has sailed from Lisbon', { timeout: (PORT_TIME_S + 180) * 1000 })
      await expect(status).toContainText(`Not bought: 3 ${goodName}.`)
      await expect(tray.getByTestId('send-left')).toBeVisible()
      await expect(sailPress(page)).toBeDisabled()
      await expect(tray.getByTestId('send-now')).toBeVisible()
      await shot(page, `${size.tag}-m1-2-sailed`)
      // a press on Sail sends nothing: the tray stands
      await sailPress(page).click({ force: true })
      await expect(tray).toBeVisible()

      // TURN BACK: Lisbon is her first stop again, with the buy she chose there; the sentence goes
      await tray.getByTestId('send-left-back').click()
      const first = tray.getByTestId('week-stop').first()
      await expect(first).toHaveAttribute('data-port', 'LIS')
      await expect(first).toContainText('Buy 3')
      await expect(tray.getByTestId('send-left')).toHaveCount(0)
      await first.click()
      await expect(tray.locator(`[data-testid="week-buy-${good}"] input`)).toHaveValue('3')
      await tray.getByTestId('send-face-back').click()
      await expect(status.filter({ hasText: 'has sailed' })).toHaveCount(0)
      await shot(page, `${size.tag}-m1-3-turn-back`)
      // and it can be sailed: every figure of the plan stands again (in the first seconds out of the harbour the leg back has no length yet)
      await expect(tray.locator('[data-testid="map-send-ratio-send"][data-ready]'), `the plan she turned back to cannot sail: ${await tray.getByTestId('send-status').innerText()}`).toBeVisible({ timeout: 120_000 })
      await shot(page, `${size.tag}-m1-4-can-sail`)
    })

    test('M2: the square she pays for names its ports and is sailed to; her own city is a later stop; her ship stays in sight', async ({ page, request, baseURL }) => {
      test.setTimeout(900_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await squaresLit())
      await page.goto('map')
      await ready(page)
      await expect(page.getByTestId('map-view')).toBeVisible({ timeout: 60_000 })

      // THE SHEET OF THE CLOSED SQUARE: its ports by name, before she pays
      for (let i = 0; i < 12; i++) await page.getByLabel('Zoom out').click()
      const chart = (await page.getByTestId('map-chart').boundingBox())!
      for (let k = 0; k < 3; k++) {
        await page.mouse.move(chart.x + chart.width * 0.35, chart.y + chart.height * 0.75)
        await page.mouse.down()
        await page.mouse.move(chart.x + chart.width * 0.75, chart.y + chart.height * 0.3, { steps: 12 })
        await page.mouse.up()
      }
      await page.waitForTimeout(1500)
      const at = await glassPoint(page, 26.5, -22)
      await page.mouse.click(at.x, at.y)
      const sheet = page.getByTestId('map-square-tray')
      await expect(sheet).toHaveAttribute('data-square', 'N15W030')
      await expect(page.getByTestId('map-square-ports')).toHaveText('3')
      await expect(page.getByTestId('map-square-port-names')).toHaveText('Las Palmas, Saint-Louis, Santa Cruz de Tenerife')
      // a ship of hers could sail to all three at once: none lies behind another closed square
      await page.waitForTimeout(1500)
      await expect(page.getByTestId('map-square-far')).toHaveCount(0)
      await expect(page.getByTestId('map-square-reach')).toHaveText('Ships can sail there')
      await shot(page, `${size.tag}-m2-1-square`)
      await page.getByTestId('map-square-open').click()
      await page.getByTestId('map-square-pay').click()
      await expect(page.getByTestId('map-square-done')).toBeVisible({ timeout: 60_000 })
      await sheet.getByTestId('tray-close').click()
      await expect(sheet).toHaveCount(0)

      // LAS PALMAS, whose straight course clips the closed Sahara coast, is a stop she sails to: no "Shut", and Planned has a figure
      await page.getByTestId('map-find').click()
      expect(await openSendTo(page, ['SET', 'OPO', 'CAD']), 'no near city to open Send on').not.toBeNull()
      const tray = sendTray(page)
      const firstCode = (await tray.getByTestId('week-stop').last().getAttribute('data-port'))!
      // HER OWN CITY IS NAMED on the chart while she lies there: the word on her mark is "Now" and the city
      await expect(page.getByTestId('map-path-now').first()).toHaveText('Now Lisbon')
      await addStop(page, 'Las Palmas', 'LPA')
      expect(await answered(page), `Las Palmas is not open to her: ${await tray.getByTestId('send-status').innerText()}`).toBe(true)
      await expect(tray.getByTestId('week-stop-shut')).toHaveCount(0)
      await expect(tray.getByTestId('send-planned-none')).toHaveCount(0)
      await shot(page, `${size.tag}-m2-2-las-palmas`)

      // THE CITY SHE LIES IN is a later stop (there and back); the last stop is never offered as the next one
      await tray.getByTestId('send-add').click()
      await tray.getByTestId('send-city-find').fill('Las Palmas')
      await expect(tray.getByTestId('send-city-none')).toBeVisible()
      await tray.getByTestId('send-city-find').fill('Lisbon')
      await expect(tray.locator('[data-testid="send-city-row"][data-port="LIS"]')).toBeVisible()
      await shot(page, `${size.tag}-m2-3-own-city`)
      await tray.locator('[data-testid="send-city-row"][data-port="LIS"]').click()
      await expect(tray.getByTestId('week-stop').last()).toHaveAttribute('data-port', 'LIS')
      expect(await tray.getByTestId('week-stop').evaluateAll((els) => els.map((e) => e.getAttribute('data-port')))).toEqual(['LIS', firstCode, 'LPA', 'LIS'])
      await tray.getByTestId('send-add').click()
      await tray.getByTestId('send-city-find').fill('Lisbon')
      await expect(tray.getByTestId('send-city-none')).toBeVisible()
      await tray.getByTestId('send-face-back').click()

      // HER SHIP IN THE GLASS THE TRAY LEAVES IN SIGHT: picked from the fleet list, then zoomed in on three times
      const corner = page.getByTestId('map-fleets-corner')
      if ((await page.getByTestId('map-fleet-row').count()) === 0) await corner.getByRole('button').first().click()
      await page.getByTestId('map-fleet-row').first().click()
      await mapAtRest(page)
      const inSight = async (what: string) => {
        const { ship, clear } = await shipAndClear(page)
        expect(ship.x, `${what}: her ship is off the side of the glass in sight`).toBeGreaterThan(clear.left + 20)
        expect(ship.x, `${what}: her ship is off the side of the glass in sight`).toBeLessThan(clear.right - 20)
        expect(ship.y, `${what}: her ship is above the glass`).toBeGreaterThan(clear.top + 20)
        expect(ship.y, `${what}: her ship is under the tray`).toBeLessThan(clear.bottom - 20)
      }
      await inSight('picked from the fleet list')
      for (let i = 0; i < 3; i++) await page.getByLabel('Zoom in').click()
      await mapAtRest(page)
      await inSight('zoomed in three times')
      await shot(page, `${size.tag}-m2-4-in-sight`)
    })
  })
}
