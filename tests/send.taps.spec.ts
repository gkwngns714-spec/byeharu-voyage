import { test, expect, type Page } from '@playwright/test'
import { ready, reachable, WORLD_BOOT_MS } from './appReady.fixture'
import { mapAtRest } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// A TAP ON A HARBOUR'S MARK ADDS THAT HARBOUR (the play-test of 2026-12-28: 4 of 8 taps on the phone added the wrong city, off Lisbon and
// in the Low Countries, where Bruges, Middelburg and Antwerp stand within 20 px). On a served build, 390x844 and 1440x900, with her
// lying in Lisbon, in Antwerp and in Bruges and the Send tray open as HQ opens it: every harbour's mark in sight (the fourteen nearest
// her, on glass the tray and the buttons leave clear) is tapped at its middle, and the stop that comes is that harbour. A cape or a
// strait is a point of sea and comes as one. Her own city is not tapped: it is never the next stop from itself.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const
const LIES = ['LIS', 'ARP', 'BRU'] as const

const world = (code: string) =>
  patchedWorldImage(`send-taps-${code}`, async (pg) => {
    await pg.exec(`
      update public.world_config set value = 'true'::jsonb where key = 'seen_prices_enabled';
      create function public.spec_lies() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
      begin
        if pg_trigger_depth() > 1 then return null; end if;
        if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
        update public.fleets set port_id = (select p.id from public.ports p where p.code = '${code}' and p.kind = 'HARBOUR') where id = new.fleet_id;
        return null;
      end $$;
      create trigger spec_lies after insert on public.ships for each row when (new.is_flagship) execute function public.spec_lies();`)
  })

/** The harbour marks in sight on clear glass, nearest her first: code and the middle of the mark. */
const marks = (page: Page, own: string) =>
  page.evaluate((mine) => {
    const all = [...document.querySelectorAll('[data-testid="map-ports"] [data-port-code]')].map((e) => {
      const r = e.getBoundingClientRect()
      return { code: e.getAttribute('data-port-code')!, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }
    })
    const me = all.find((m) => m.code === mine)
    return all
      .filter((m) => m.w > 0 && m.code !== mine && !!document.elementFromPoint(m.x, m.y)?.closest('[data-testid="map-view"]'))
      .sort((a, b) => (me ? Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y) : 0))
      .slice(0, 14)
  }, own)

for (const glass of SIZES) {
  for (const lies of LIES) {
    test(`taps @${glass.width}, lying in ${lies}: a tap on a harbour's mark adds that harbour`, async ({ page, request, baseURL }) => {
      test.setTimeout(900_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await page.setViewportSize(glass)
      await serveWorldImage(page, await world(lies))
      await page.goto('city')
      await ready(page)
      const door = page.getByTestId('hq-route').getByTestId('hq-route-plan')
      await expect(door).toBeVisible({ timeout: WORLD_BOOT_MS })
      await door.click()
      const tray = page.getByTestId('send-sheet')
      await expect(tray).toBeVisible({ timeout: 120_000 })
      await expect(tray.locator(`[data-testid="week-stop"][data-port="${lies}"]`)).toBeVisible()
      await mapAtRest(page)

      const seen = await marks(page, lies)
      expect(seen.length, 'fewer than three harbours in sight beside her own').toBeGreaterThanOrEqual(3)
      const wrong: string[] = []
      for (const m of seen) {
        await page.mouse.click(m.x, m.y)
        // the stop that came: a harbour's row, or a point of sea (a cape, a strait); or nothing
        const came = tray.locator(`[data-testid="week-stop"]:not([data-port="${lies}"]), [data-testid="send-stop-sea"]`)
        const any = await came.first().waitFor({ state: 'visible', timeout: 10_000 }).then(() => true, () => false)
        const got = !any ? 'nothing' : (await tray.getByTestId('send-stop-sea').count()) > 0 ? 'sea' : await tray.getByTestId('week-stop').last().getAttribute('data-port')
        if (got !== m.code && got !== 'sea') wrong.push(`${m.code} at ${Math.round(m.x)},${Math.round(m.y)} gave ${got}`)
        if (any) {
          await tray.getByTestId('send-undo').click()
          await expect(came).toHaveCount(0)
        }
      }
      console.log(`@${glass.width} ${lies}: ${seen.length} marks tapped (${seen.map((m) => m.code).join(' ')}), ${wrong.length} wrong`)
      expect(wrong, `${wrong.length} of ${seen.length} taps did not add the harbour tapped`).toEqual([])
    })
  }
}
