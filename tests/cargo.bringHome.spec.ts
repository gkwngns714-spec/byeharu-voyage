import { shown } from '../src/app/launchList'
import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// OWNER ROW 408: "BRING HOME FROM ANY CITY (one-press job fetching Storage goods to HQ)" — THE CARGO TAB'S PRESS (0568's door)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A local world where her company is founded with goods in the Storage of the nearest city with a Storage (a trigger on the founding
// flagship, as tests/twoFleets.fixture.ts makes its fleet: there is no player in the image to give goods to), at 320 and 1440:
//   B1  LIT (bring_home_enabled, fleet_jobs_enabled, the Land naming her home): that Storage's block carries "Bring home"; one press
//       sends her free fleet (the server's choice) on a job of kind `fetch`, and the answer under the press names her fleet and where
//       she goes, in whole words, at 13 px or more, with nothing sideways.
//   B2  THE JOB READS AS WHAT IT IS on HQ: her fleet's row says "Bring home", not a haul.
//   B3  DARK (bring_home_enabled false): the same Storage stands with no press.

const SIZES = [
  { width: 320, height: 760 },
  { width: 1440, height: 900 },
] as const

/** The world: her goods put in the Storage of the nearest city that keeps one, as her house is founded; `lit` the press's switches. */
const storedAway = (lit: boolean, alsoHome = false) =>
  patchedWorldImage(`bring-home-${lit ? 'lit' : 'dark'}${alsoHome ? '-home' : ''}`, async (pg) => {
    await pg.exec(`
      update public.world_config set value = 'true'::jsonb where key in ('land_enabled', 'fleet_jobs_enabled');
      update public.world_config set value = '${lit}'::jsonb where key = 'bring_home_enabled';
      create function public.spec_stored_away() returns trigger
      language plpgsql security definer set search_path = public, pg_temp as $$
      declare
        v_home uuid;
        v_near uuid;
      begin
        if pg_trigger_depth() > 1 then return null; end if;
        if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
        select f.port_id into v_home from public.fleets f where f.id = new.fleet_id;
        select k.to_port into v_near from public.npc_known_legs(v_home) k join public.ports p on p.id = k.to_port
         where p.kind = 'HARBOUR' and k.to_port <> v_home and public.storage_cap(k.to_port) > 0 order by k.nm, k.code limit 1;
        perform public.storage_put(new.player_id, v_near, (select g.id from public.goods g where g.bulk > 0 order by g.bulk, g.code limit 1), 4, 10);
        ${alsoHome ? "perform public.storage_put(new.player_id, v_home, (select g.id from public.goods g where g.bulk > 0 order by g.bulk, g.code limit 1), 4, 10);" : ''}
        return null;
      end $$;
      create trigger spec_stored_away after insert on public.ships
        for each row when (new.is_flagship) execute function public.spec_stored_away();`)
  })

/** Every drawn text under `sel` is at least 13 px, no word is cut across a box's edge, and nothing scrolls sideways. */
async function laws(page: Page, sel: string, where: string) {
  const bad = await page.evaluate((s) => {
    const out: string[] = []
    for (const root of document.querySelectorAll<HTMLElement>(s)) {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const text = (n.textContent ?? '').trim()
        const el = n.parentElement
        if (!text || !el) continue
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        const px = parseFloat(getComputedStyle(el).fontSize)
        if (px < 13) out.push(`"${text}" is ${px}px`)
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') out.push(`"${text}" leaves its box`)
      }
      if (root.scrollWidth > root.clientWidth + 1) out.push(`${s} scrolls sideways (${root.scrollWidth} > ${root.clientWidth})`)
    }
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('the page scrolls sideways')
    return out
  }, sel)
  expect(bad, `${where}: ${bad.join('; ')}`).toEqual([])
}

async function openCargo(page: Page) {
  await page.goto('cargo')
  await ready(page)
  await expect(page.getByTestId('cargo')).toBeVisible({ timeout: 120_000 })
  // HER HOME STORAGE IS LISTED EVEN WHEN EMPTY (UX plan B8), so the blocks are two: the one that holds goods is the one away from home
  const blocks = page.getByTestId('cargo-storage')
  await expect(blocks).toHaveCount(2, { timeout: 120_000 })
  const away = blocks.filter({ has: page.getByTestId('cargo-line') })
  await expect(away).toHaveCount(1)
  return away
}

for (const size of SIZES) {
  test.describe(`Bring home at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, locale: 'en-US' })

    test('lit: a Storage away from home carries Bring home; a press sends her fleet on a fetch job, said under it and on HQ', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await storedAway(true))
      const away = await openCargo(page)

      // B1: the press, and the answer
      const act = away.getByTestId('cargo-bring-act')
      await expect(act).toBeVisible({ timeout: 60_000 })
      await expect(act).toHaveText('Bring home')
      await act.click()
      const sent = away.getByTestId('cargo-bring-sent')
      await expect(sent).toBeVisible({ timeout: 60_000 })
      await expect(away.getByTestId('cargo-bring-refused')).toHaveCount(0)
      const fleet = (await sent.getAttribute('data-fleet'))!
      expect(fleet).toMatch(/^[0-9a-f-]{36}$/)
      await expect(sent).toHaveText(/^\S.* (sails to|sails for|loads in|sets out soon)/)
      await laws(page, '[data-testid="cargo-bring"]', 'the press and its answer')
      await page.screenshot({ path: `test-results/cargo-bring-home/sent-${size.width}.png`, fullPage: true })

      // B2: on HQ her fleet's worker row names the job for what it is (the worker rows are hidden at launch: src/app/launchList.ts
      // `hqBooks`, UX plan 2026-12-15, slice B6; Cargo's own line above is what says it)
      if (shown('hqBooks')) {
        await page.goto('city')
        await ready(page)
        const row = page.locator(`[data-testid="corp-worker"][data-worker="${fleet}"]`)
        await expect(row.getByTestId('corp-worker-action')).toHaveText(/^Bring home/, { timeout: 120_000 })
      }
    })

    test('lit: the Storage in her home city has no Bring home press, the one away from it has', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await storedAway(true, true))
      await page.goto('cargo')
      await ready(page)
      await expect(page.getByTestId('cargo')).toBeVisible({ timeout: 120_000 })
      const blocks = page.getByTestId('cargo-storage')
      await expect(blocks).toHaveCount(2, { timeout: 120_000 })
      await expect(blocks.filter({ has: page.getByTestId('cargo-line') })).toHaveCount(2)
      // the press waits for the Land's read to name home: exactly one block carries it, and it is not the home one
      await expect(page.getByTestId('cargo-bring-act')).toHaveCount(1, { timeout: 60_000 })
      await page.waitForTimeout(2_000)
      await expect(page.getByTestId('cargo-bring-act')).toHaveCount(1)
      const withPress = blocks.filter({ has: page.getByTestId('cargo-bring-act') })
      const without = blocks.filter({ hasNot: page.getByTestId('cargo-bring-act') })
      await expect(withPress).toHaveCount(1)
      await expect(without).toHaveCount(1)
      expect(await withPress.getAttribute('data-port')).not.toBe(await without.getAttribute('data-port'))
    })

    test('lit: her home Storage is listed while it is empty, and carries no Bring home press', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await storedAway(true))
      await openCargo(page)
      const empty = page.getByTestId('cargo-storage').filter({ hasNot: page.getByTestId('cargo-line') })
      await expect(empty).toHaveCount(1)
      await expect(empty.getByTestId('cargo-bring')).toHaveCount(0)
      await expect(empty.getByTestId('cargo-bring-act')).toHaveCount(0)
    })

    test('dark: the Storage stands with no press', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      // every ask the page makes prints one debug line (src/lib/rpc/backend.ts): the door's one ask is waited for
      let asked = false
      page.on('console', (m) => {
        if (m.type() === 'debug' && m.text().includes('bring_home')) asked = true
      })
      await serveWorldImage(page, await storedAway(false))
      const away = await openCargo(page)
      await expect(away.getByTestId('cargo-line').first()).toBeVisible({ timeout: 60_000 })
      await expect.poll(() => asked, { timeout: 60_000 }).toBe(true)
      await page.waitForTimeout(1_000)
      await expect(page.getByTestId('cargo-bring')).toHaveCount(0)
    })
  })
}
