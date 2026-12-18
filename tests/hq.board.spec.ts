import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { shown } from '../src/app/launchList'
import { hiddenAtLaunch } from './launchList.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// HQ'S COMMAND BOARD (owner, 2026-11-23: "all the work (activities) are done in HQ … choosing best options available, finding best
// options"; docs/design/hq-command-2026-11-23.md), and its RANK STRIP (docs/design/hq-corp-2026-11-24.md, slice H2).
//
// THE RATE IS THE SERVER'S (world.company_rate, 0493; Best move left, owner row 411; the board's server functions went in 0574). The client's own
// rate (v1) is deleted.
// Browser (the shipped world with production's switches lit, the sea limits dark; a fresh company, one barca at Lisbon):
//   - the Rank strip: her rank and its bar, what the next level opens, the net per hour as served; no purse figure on the board
//   - a fleet is one row of the one worker list; the board draws no Fleets section, no job chips and no Repeat chip
//   - My route stands in the paper's place (owner row 411 took Best move away); the rate is world.company_rate's (the board is not asked)
//   - no sideways scroll at 320, 390 and 1280
// ═══════════════════════════════════════════════════════════════════════════════════════════════

async function openHq(page: Page, width: number, height: number, jobs = false, contracts = false, race = false, roles = false) {
  await page.setViewportSize({ width, height })
  await serveHqLit(page, { jobs, contracts, race, roles })
  await page.goto('city')
  await ready(page)
  await expect(page.getByTestId('hq-route')).toBeVisible({ timeout: WORLD_BOOT_MS })
}

const sideScroll = (page: Page) =>
  page.evaluate(() => {
    const over = [...document.querySelectorAll('[data-sheet], body, html')].some((el) => el.scrollWidth > el.clientWidth + 1)
    return over || document.documentElement.scrollWidth > window.innerWidth
  })

/** The strip's box and its per-hour slot's box, in whole pixels. */
const stripBoxes = (page: Page) =>
  page.evaluate(() => {
    const h = (id: string) => Math.round(document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect().height)
    return { strip: h('hq-bridge'), slot: h('hq-bridge-rate') }
  })



test.describe('the Rank strip (H2)', () => {
  for (const glass of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    test(`her rank, the next opening and the served net per hour at ${glass.width}`, async ({ page, request, baseURL }) => {
      hiddenAtLaunch('perHour')  // per-hour figures are hidden at launch (UX plan s.5: per hour goes from every place)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      test.setTimeout(600_000)
      await openHq(page, glass.width, glass.height)
      await expect(page.locator('[data-testid="hq-bridge-rate"][data-per-hour]')).toBeVisible({ timeout: 180_000 })
      const strip = page.getByTestId('hq-bridge')
      await expect(strip).toBeVisible()

      // the rank, while the launch list shows it (src/app/launchList.ts, owner row 410)
      if (shown('rank')) {
        // THE RANK: the title's name, its step and the bar to the next
        const rank = page.getByTestId('hq-rank')
        await expect(page.getByTestId('hq-rank-name')).toHaveText(/\S/, { timeout: 120_000 })
        expect(Number(await rank.getAttribute('data-level'))).toBeGreaterThanOrEqual(1)
        await expect(page.getByTestId('hq-rank-block').getByRole('meter')).toHaveAccessibleName(/^Rank \d+ of \d+$/)
        // review 2026-12-06 (desktop #12): the step is said in words, and every plate's figure wears its unit
        await expect(page.getByTestId('hq-rank-step')).toHaveText(/^Rank \d+ of \d+$/)
      }
      const plate = (door: string) => page.getByTestId(`city-building-${door}`)
      const unit = (door: string) => plate(door).locator('[data-plate-unit]')
      await expect(plate('market').locator('[data-plate-figure]')).toHaveText(/^\d[\d,]*$/, { timeout: 120_000 })
      await expect(unit('market')).toHaveText(/^goods?$/)
      await expect(plate('port').locator('[data-plate-figure]')).toHaveText(/^\d+ \/ \d+$/)
      await expect(unit('port')).toHaveText('here')
      await expect(unit('inn')).toHaveText('crew')
      await expect(unit('production')).toHaveText('t free')   // her barca lies here
      // every plate wears its unit, read or not yet ("—"): the line stands from the first frame (tests/pages.standStill.spec.ts)
      for (const door of ['hall', 'market', 'production', 'port', 'inn']) await expect(unit(door)).toHaveCount(1)
      // the rank's next opening, while the launch list shows the rank (src/app/launchList.ts, owner row 410)
      if (shown('rank')) {
        // THE NEXT OPENING: a served level_perks step, named with its level (level_unlocks_enabled is lit in this world)
        const next = page.getByTestId('hq-rank-next')
        await expect(next).toHaveText(/\S/)
        expect(Number(await next.getAttribute('data-level')), 'no next level_perks opening on the strip').toBeGreaterThan(1)
      }

      // NET PER HOUR: the served figure, drawn as served ("+N / hour"), green or red, in its own held slot
      const rate = page.getByTestId('hq-bridge-rate')
      await expect(rate).toBeVisible({ timeout: 180_000 })
      await expect(rate).toHaveAttribute('data-span', '24h')
      const perHour = Number(await rate.getAttribute('data-per-hour'))
      expect(Number.isFinite(perHour)).toBe(true)
      const digits = (await page.getByTestId('hq-rate-figure').innerText()).replace(/[^0-9]/g, '')
      expect(Number(digits), 'the figure drawn is not the served per-hour').toBe(Math.abs(Math.round(perHour)))
      await expect(page.getByTestId('hq-rate-figure')).toHaveText(/\/ hour$/)
      const boxes = await stripBoxes(page)
      expect(boxes.slot, 'the per-hour figure stands in the hero slot').toBeGreaterThanOrEqual(56)

      // NO PURSE ON THE BOARD (the top bar's figure, said once), and none of the old bridge's tiles
      for (const id of ['hq-bridge-purse', 'hq-bridge-fleets', 'hq-bridge-next', 'hq-bridge-threat']) await expect(page.getByTestId(id)).toHaveCount(0)
      // HQ IS A PLACE (2026-12-03): the picture first, then the desk (the hero and the rank), then the one paper, on the first glass
      const board = (await page.getByTestId('hq-route').boundingBox())!
      const places = (await page.getByTestId('city-buildings').boundingBox())!
      expect(board.y).toBeLessThan(glass.height)
      expect(places.y).toBeLessThan(board.y)
      // the strip stands whole inside the glass
      const box = (await strip.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(glass.width + 1)
      expect(await sideScroll(page), 'the HQ scrolls sideways').toBe(false)

      // THE HERO STANDS OVER THE PAPER (the desk's order: the hero and the rank, then the paper)
      expect(box.y, 'the hero is not over the paper (beside it on a desk)').toBeLessThanOrEqual(board.y)
      // A FLEET IS ONE ROW OF THE WORKER LIST: no second Fleets section, no job chips, no Repeat chip
      await expect(page.locator('[data-testid="corp-worker"][data-kind="fleet"]')).toHaveCount(1)
      for (const id of ['hq-fleets', 'hq-fleet', 'hq-job-control', 'hq-move-repeat']) await expect(page.getByTestId(id)).toHaveCount(0)
      if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/rank-${glass.width}.png`, fullPage: true })
      if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/rank-top-${glass.width}.png` })
    })
  }
})

// A STOPPED JOB SAYS WHY IN PLAIN WORDS (owner row 381: the away card's chip read "E_LEG_TOO_FAR"). The world: the board and the jobs
// lit, and every job written is stopped on E_LEG_TOO_FAR by a trigger of this spec's own (the image only; no such trigger ships). She
// sets a job (Assign, Best run); While away then lists it stopped: the chip is the code's label ("Range"), its sentence stands under
// it, and no code is printed anywhere on HQ.
const STOP_EVERY_JOB = `
  update public.world_config set value = 'true'::jsonb where key in ('fleet_jobs_enabled', 'standing_routes_enabled', 'land_enabled', 'level_unlocks_enabled');
  update public.world_config set value = 'false'::jsonb where key = 'sea_conditions_bite';
  create function public.spec_stop_job() returns trigger language plpgsql as $$ begin new.paused_reason := 'E_LEG_TOO_FAR'; return new; end $$;
  create trigger spec_stop_job before insert or update on public.fleet_jobs for each row execute function public.spec_stop_job();`

test.describe('a stopped job (owner row 381)', () => {
  for (const glass of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    test(`its chip and its line are plain words, and no code is printed on the board at ${glass.width}`, async ({ page, request, baseURL }) => {
      hiddenAtLaunch('answers')  // the best-sale answer (Best tag, Profit column, Best run) is hidden at launch (UX plan s.6)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      test.setTimeout(600_000)
      await page.setViewportSize(glass)
      await serveWorldImage(page, await patchedWorldImage('hq-job-stopped', async (pg) => void (await pg.exec(STOP_EVERY_JOB))))
      await page.goto('city')
      await ready(page)
      await expect(page.getByTestId('hq-route')).toBeVisible({ timeout: WORLD_BOOT_MS })
      // she gives her fleet the best run, in the one Assign sheet
      const idle = page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()
      await expect(idle).toBeVisible({ timeout: 180_000 })
      await idle.click()
      const sheet = page.getByTestId('hq-sheet-assign')
      await expect(sheet).toBeVisible({ timeout: 60_000 })
      await sheet.getByRole('tab', { name: 'Best run' }).click()
      await sheet.getByTestId('corp-assign-go').click()
      await expect(sheet).toHaveCount(0, { timeout: 120_000 })
      const row = page.locator('[data-testid="hq-away-job"][data-state="stopped"]')
      await expect(row).toBeVisible({ timeout: 120_000 })
      await expect(row, 'the world did not stop her job on the code under test').toHaveAttribute('data-code', 'E_LEG_TOO_FAR')
      await expect(row.getByTestId('hq-away-stopped')).toHaveText('Range')
      await expect(row.getByTestId('hq-away-why')).toHaveText('Leg too far.')
      const text = await page.getByTestId('hq-company').innerText()
      expect(text.match(/E_[A-Z_]+/g) ?? [], 'a code is printed on HQ').toEqual([])
      expect(await sideScroll(page), 'the HQ scrolls sideways').toBe(false)
      if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/stopped-${glass.width}.png`, fullPage: true })
    })
  }
})

// 0484: THE COUNTRY RACE (nation_race_enabled lit, Castile leading three contested harbours): under the bridge her
// country's flag and place, the countries as bars of the cities they lead, her influence and the week's clock; nothing leaves the glass.
// The map's filter offers Race, and with it on each led city is ringed (a rival's: amber).
test.describe('the country race (0484, lit)', () => {
  for (const glass of [
    { width: 320, height: 640 },
    { width: 1280, height: 800 },
  ]) {
    test(`the race strip on HQ and the Race layer on the map at ${glass.width}`, async ({ page, request, baseURL }) => {
      hiddenAtLaunch('rank')
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      test.setTimeout(600_000)
      await openHq(page, glass.width, glass.height, false, false, true)
      const strip = page.getByTestId('hq-race')
      await expect(strip).toBeVisible({ timeout: 180_000 })
      await expect(strip).toHaveAttribute('data-nation', 'PRT')
      await expect(page.getByTestId('hq-race-place')).toBeVisible()
      await expect(page.locator('[data-testid="hq-race-nations"] li[data-nation="ESP"]')).toBeVisible()
      expect(await sideScroll(page), 'the HQ scrolls sideways').toBe(false)
      if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/race-${glass.width}.png`, fullPage: true })
      await page.goto('map')
      await ready(page)
      await page.getByTestId('map-layer-filter').click()
      await page.getByTestId('map-layer-race').click()
      await expect(page.getByTestId('map-layer-filter')).toHaveAttribute('data-layer', 'race')
      await expect(page.locator('[data-testid="map-event-mark"][data-code="RACE_RIVAL"]').first()).toBeAttached({ timeout: 60_000 })
      if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/race-map-${glass.width}.png` })
    })
  }
})

// 0485: A HULL'S ROLE (ship_roles_enabled lit; the first slot opens at her first hull in this world): her hull's chips stand in her
// fleet's Assign sheet (the board's role card went with Best move's fold, owner row 411); one press sets Guard, one more changes it
// (Fast). Nothing leaves the glass, and every press is 44 px.
test.describe("a hull's role (0485, lit)", () => {
  for (const glass of [
    { width: 320, height: 640 },
    { width: 1280, height: 800 },
  ]) {
    test(`her sheet's role chips at ${glass.width}`, async ({ page, request, baseURL }) => {
      hiddenAtLaunch('jobs') // her hull's role chips stand in the Assign sheet, a standing job's door: hidden at launch (UX plan 2026-12-15, slice B4)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      test.setTimeout(600_000)
      await openHq(page, glass.width, glass.height, true, false, false, true)
      await page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first().click()
      const hull = page.getByTestId('hq-sheet-assign').getByTestId('hq-role-hull').first()
      await expect(hull.getByTestId('hq-role-set-guard')).toBeVisible({ timeout: 180_000 })
      await hull.getByTestId('hq-role-set-guard').click()
      await expect(hull).toHaveAttribute('data-role', 'guard', { timeout: 60_000 })
      await expect(hull.getByTestId('hq-role-set-guard')).toHaveAttribute('aria-pressed', 'true')
      await hull.getByTestId('hq-role-set-fast').click()
      await expect(hull).toHaveAttribute('data-role', 'fast', { timeout: 60_000 })
      await expect(page.getByTestId('hq-role-refusal')).toHaveCount(0)
      expect(await sideScroll(page), 'the HQ scrolls sideways').toBe(false)
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('[data-testid="hq-sheet-assign"] button')]
          .map((b) => b.getBoundingClientRect())
          .filter((r) => r.width > 0 && (r.height < 43.5 || r.width < 43.5)).length,
      )
      expect(small, 'presses under 44 px').toBe(0)
      if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/roles-set-${glass.width}.png`, fullPage: true })
    })
  }
})

for (const glass of [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`no sideways scroll and every name whole at ${glass.width}`, async ({ page, request, baseURL }) => {
    hiddenAtLaunch('hqBooks')  // the company's books are hidden at launch (UX plan 2026-12-15, slice B6)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    test.setTimeout(600_000)
    await openHq(page, glass.width, glass.height)
    await expect(page.getByTestId('hq-route-row').first()).toBeVisible({ timeout: 180_000 })
    expect(await sideScroll(page), 'the HQ scrolls sideways').toBe(false)
    // no card, chip or row stands past the glass, and no name is cut
    const out = await page.evaluate((w) => {
      const bad: string[] = []
      for (const el of document.querySelectorAll('[data-testid="hq-company"] *')) {
        // a small chart cuts what it draws by its own box, which is itself held to the glass here
        if (el.parentElement?.closest('[data-testid="small-chart"]')) continue
        const r = el.getBoundingClientRect()
        if (r.width > 0 && (r.right > w + 1 || r.left < -1)) bad.push(`${el.getAttribute('data-testid') ?? el.tagName} ${Math.round(r.left)}..${Math.round(r.right)}`)
        if (el instanceof HTMLElement && getComputedStyle(el).textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth) bad.push(`cut: ${el.textContent}`)
      }
      return bad
    }, glass.width)
    expect(out, 'past the glass or cut').toEqual([])
    // every press on the board is 44 px at least
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid="hq-company"] button')]
        .map((b) => b.getBoundingClientRect())
        .filter((r) => r.width > 0 && (r.height < 43.5 || r.width < 43.5)).length,
    )
    expect(small, 'presses under 44 px').toBe(0)
  })
}
