// SCRATCH (not committed): screenshots of the renewed Fleets screen.
import { test, expect, type Page } from '@playwright/test'
import { ready } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

const OUT = process.env.SHOTS_DIR ?? 'C:/tmp'
const world = () =>
  patchedWorldImage('zz-fleetshots-4', async (pg) => {
    await pg.exec(`update public.world_config set value = 'true'::jsonb where key in ('fleet_room_bite', 'fleet_jobs_enabled')`)
    await pg.exec(`update public.world_config set value = '6'::jsonb where key in ('fleet_max', 'fleet_hard_max')`)
    await pg.exec(`
      create function public.spec_zz() returns trigger language plpgsql security definer set search_path = public, pg_temp as $fn$
      declare v_port uuid; v_fleet uuid; g record;
      begin
        if pg_trigger_depth() > 1 then return null; end if;
        if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
        if exists (select 1 from public.fleets f where f.player_id = new.player_id and f.name = 'Andorinha') then return null; end if;
        select f.port_id into v_port from public.fleets f where f.id = new.fleet_id;
        perform public.commission_ship(new.player_id, new.fleet_id, 'nau', 'Andorinha do Mar', false, true);
        v_fleet := public.form_fleet(new.player_id, 'Andorinha', v_port);
        perform public.commission_ship(new.player_id, v_fleet, 'nau', 'Andorinha', true, true);
        for g in select gd.code from public.goods gd order by gd.code limit 2 loop
          perform public.fleet_load(v_fleet, g.code, 20, 1);
        end loop;
        v_fleet := public.form_fleet(new.player_id, 'Nossa Senhora da Estrela', v_port);
        perform public.commission_ship(new.player_id, v_fleet, 'carlat', 'Nossa Senhora da Estrela', true, true);
        perform public.commission_ship(new.player_id, v_fleet, 'barca', 'Flor', false, true);
        perform public.credit(new.player_id, 'SPEC', 200000);
        return null;
      end $fn$;
      create trigger spec_zz after insert on public.ships for each row when (new.is_flagship) execute function public.spec_zz();
    `)
  })

async function open(page: Page, w: number, h: number) {
  await page.setViewportSize({ width: w, height: h })
  await serveWorldImage(page, await world())
  await page.goto('fleets')
  await ready(page)
  await expect(page.getByTestId('fleet-card')).toHaveCount(3, { timeout: 120_000 })
  await expect(page.getByTestId('fleet-room')).toBeVisible({ timeout: 120_000 })
  await page.waitForTimeout(3000)
}

for (const [w, h, dpr, tag] of [
  [390, 844, 3, 'phone'],
  [1440, 731, 2, 'desk'],
] as const) {
  test.describe(tag, () => {
    test.use({ locale: 'en-US', deviceScaleFactor: dpr })
    test(`fleets ${tag}`, async ({ page }) => {
      test.setTimeout(600_000)
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(String(e)))
      await open(page, w, h)
      await page.screenshot({ path: `${OUT}/fleets-${tag}-1.png` })
      await page.screenshot({ path: `${OUT}/fleets-${tag}-full.png`, fullPage: true })
      // send fold
      const sendBtn = page.getByTestId('fleet-send-open').first()
      await sendBtn.scrollIntoViewIfNeeded()
      const before = await sendBtn.boundingBox()
      await sendBtn.click()
      await expect(page.getByTestId('fleet-send')).toBeVisible()
      await page.waitForTimeout(6000)
      const after = await sendBtn.boundingBox()
      console.log('send moved', before?.y, after?.y)
      await page.screenshot({ path: `${OUT}/fleets-${tag}-send.png`, fullPage: true })
      // back closes
      await page.goBack()
      await expect(page.getByTestId('fleet-send')).toHaveCount(0)
      await expect(page).toHaveURL(/fleets/)
      // open again, press again closes
      await sendBtn.click()
      await expect(page.getByTestId('fleet-send')).toBeVisible()
      await sendBtn.click()
      await expect(page.getByTestId('fleet-send')).toHaveCount(0)
      // ships fold
      await page.getByTestId('fleet-row').first().click()
      await expect(page.getByTestId('fleet-page')).toBeVisible()
      await page.waitForTimeout(1500)
      await page.screenshot({ path: `${OUT}/fleets-${tag}-ships.png`, fullPage: true })
      await page.getByTestId('fleet-row').first().click()
      await expect(page.getByTestId('fleet-page')).toHaveCount(0)
      // overflow
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      console.log('sideways', wide, 'errors', errors.join(' | '))
      // send for real
      await sendBtn.click()
      await expect(page.getByTestId('fleet-send-go')).toBeEnabled({ timeout: 60_000 })
      await page.getByTestId('fleet-send-go').click()
      await expect(page.getByTestId('fleet-send')).toHaveCount(0, { timeout: 60_000 })
      for (let i = 0; i < 6; i++) {
        await page.waitForTimeout(5000)
        console.log('after send', await page.getByTestId('fleet-card').first().getAttribute('data-berth'), await page.getByTestId('fleet-income-rate').first().getAttribute('data-per-hour'), (await page.getByTestId('fleet-task').first().innerText()).replace(/\s+/g, ' '))
      }
      await page.screenshot({ path: `${OUT}/fleets-${tag}-sent.png`, fullPage: true })
    })
  })
}
