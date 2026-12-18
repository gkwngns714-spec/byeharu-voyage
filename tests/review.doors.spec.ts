import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// TWO DOORS THE WHOLE-GAME REVIEW FOUND MISSING (owner row 391, 2026-11-30, desktop)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
//   (1) ASSIGN, COMBAT, NO GUNS: the sheet said "She has no guns. Fit guns first." and offered nothing. Starter Guns are sold at every
//       harbour (0424, the Gear face): the note now carries Buy guns, and its press opens the Gear face.
//   (2) OPEN AN HQ: 0512 lit HQ cities (world.hq_open, cmd.open_hq) and no screen pressed them. In a city that is not hers, HQ's city
//       list now says what her next HQ asks there, have against need, and Open; the press opens it and the city joins her list.
//
// THE WORLD: the shipped image with every switch production runs lit (each key ending _enabled, _bite or _on), HQ 2's step set to
// 1,000 coin and nothing else, and her founding fleet docked at Porto (a fleet of hers must lie in the city where she opens an HQ).

const doorsWorld = () =>
  patchedWorldImage('review-doors', async (pg) => {
    await pg.exec(
      `update public.world_config set value = 'true'::jsonb where jsonb_typeof(value) = 'boolean' and (key like '%\\_enabled' or key like '%\\_bite' or key like '%\\_on')`,
    )
    await pg.exec(`update public.hq_steps set total_level = 0, ducats = 1000, reputation = 0 where slot = 2`)
    await pg.exec(`
      create function public.spec_dock_at_porto() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
      begin
        if exists (select 1 from public.players p where p.id = new.player_id and not p.is_npc) then
          update public.fleets set port_id = (select p.id from public.ports p where p.code = 'OPO') where id = new.fleet_id;
        end if;
        return null;
      end $f$;
      create trigger spec_dock_at_porto after insert on public.ships for each row when (new.is_flagship) execute function public.spec_dock_at_porto();`)
  })

test.describe('the review doors at 1440 x 900', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test("Combat with no guns offers Buy guns, and it opens the Gear face", async ({ page, request, baseURL }) => {
    hiddenAtLaunch('combat', 'gear')
    test.setTimeout(480_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await doorsWorld())
    await page.goto('city')
    await ready(page)
    const hers = page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()
    await expect(hers).toBeVisible({ timeout: 300_000 })
    await hers.getByTestId('corp-worker-assign').click()
    const sheet = page.getByTestId('hq-sheet-assign')
    await expect(sheet).toBeVisible({ timeout: 60_000 })
    await sheet.getByText('Combat', { exact: true }).first().click()
    await expect(sheet.getByTestId('round-shut')).toContainText('no guns', { timeout: 60_000 })
    await sheet.getByTestId('round-gear').click()
    // the gear stands in HQ's Port place (renewal slice 3: the Office is gone), one row under the yard
    await expect(page).toHaveURL(/\/city(\?|$)/)
    await page.getByTestId('city-port-gear').click({ timeout: 60_000 })
    await expect(page.getByTestId('port-gear')).toBeVisible({ timeout: 60_000 })
    await expect(page.getByTestId('gear-starter-guns')).toBeVisible()
  })

  test('HQ cities: in Porto, where her fleet lies, she opens her second HQ', async ({ page, request, baseURL }) => {
    hiddenAtLaunch('hqBooks')  // the HQ cities switch is hidden at launch (UX plan 2026-12-15, slice B6)
    test.setTimeout(480_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await serveWorldImage(page, await doorsWorld())
    await page.goto('city?port=OPO')
    await ready(page)
    await page.getByTestId('hq-city-switch').click()
    const list = page.getByTestId('hq-cities-page')
    await expect(list).toBeVisible()
    const open = list.getByTestId('hq-open')
    await expect(open, 'no Open in a city that is not hers').toBeVisible({ timeout: 60_000 })
    await expect(open.getByTestId('hq-open-needs')).toContainText('1,000')
    await expect(open.getByTestId('hq-open-why')).toHaveCount(0)
    await open.getByTestId('hq-open-press').click()
    // opened: Porto is in her list (shown here), and there is no Open for it any more
    await expect(list.getByTestId('hq-open')).toHaveCount(0, { timeout: 60_000 })
    await expect(list.getByText('Porto', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)
  })
})
