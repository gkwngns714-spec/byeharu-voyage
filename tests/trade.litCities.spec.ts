import { test, expect, type Page } from '@playwright/test'
import { haversineNm } from '../src/lib/geo/greatCircle'
import { ready, reachable } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// TRADE NAMES THE CITIES IN HER LIGHT (owner 2026-12-01: "in trade, there are cities nearby, but i want the cities that are shown by light
// (the location where i am at) are shown. the light radius should be bigger by skill ... navigation skill perhaps").
//
// The fog is lit (0526) and nothing is charted. Trade's city picker (`city-chips`) must name EXACTLY the harbours inside the clear circle
// round her fleet: the radius is the server's (world.chart().sight_nm = public.chart_sight_nm: the knob chart_sight_nm and a third of it
// more a NAVIGATION level), the same figure the map's fog draws (`map-fog` data-fog-sight), and the set is every harbour of the world
// within it of the quay she lies at (the chart places a docked fleet at her port), measured here with the client's own haversine.
// A second world gives every company NAVIGATION 6 at its first fleet: her sight is then the knob times three, and her picker names more.

interface Harbour { code: string; lat: number; lon: number }
let harbours: Harbour[] = []
let knob = 0

const SEE_PORTS = async (pg: Parameters<Parameters<typeof patchedWorldImage>[1]>[0]) => {
  await pg.exec(`update public.world_config set value = 'true'::jsonb where key = 'chart_fog_enabled';`)
  const ports = await pg.query<Harbour>(`select code, lat::float8 as lat, lon::float8 as lon from public.ports where kind <> 'SEA_PLACE'`)
  harbours = ports.rows
  const k = await pg.query<{ v: number }>(`select public.wc_num('chart_sight_nm')::float8 as v`)
  knob = k.rows[0].v
}

const lit = () => patchedWorldImage('trade-lit', SEE_PORTS)

const NAV = 6
const litNav = () => patchedWorldImage('trade-lit-nav', async (pg) => {
  await SEE_PORTS(pg)
  await pg.exec(`
    create function public.test_nav_seed() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
    begin
      if not coalesce((select pl.is_npc from public.players pl where pl.id = new.player_id), true) then
        insert into public.player_skills (player_id, skill_id, level)
        select new.player_id, s.id, ${NAV} from public.skills s where s.code = 'NAVIGATION'
        on conflict (player_id, skill_id) do update set level = ${NAV};
      end if;
      return new;
    end $f$;
    create trigger test_nav_seed after insert on public.fleets for each row execute function public.test_nav_seed();`)
})

/** Trade's picker as it stands: the served sight it reads, and the chips' ports in order. */
async function readPicker(page: Page) {
  await page.goto('command')
  await ready(page)
  const grid = page.getByTestId('city-chips')
  await expect(grid).toHaveAttribute('data-lit', /\d/, { timeout: 120_000 })
  const sight = Number(await grid.getAttribute('data-lit'))
  const chips = await grid.getByTestId('city-chip').evaluateAll((els) => els.map((e) => e.getAttribute('data-port') ?? ''))
  return { sight, chips }
}

/** The sight the map's fog draws. */
async function mapSight(page: Page) {
  await page.goto('map')
  await ready(page)
  const fog = page.getByTestId('map-fog')
  await expect(fog).toBeAttached({ timeout: 60_000 })
  return Number(await fog.getAttribute('data-fog-sight'))
}

function expectLit(sight: number, chips: string[]) {
  const at = harbours.find((h) => h.code === chips[0])
  expect(at, 'the first chip is a harbour: the one she lies at').toBeDefined()
  const want = harbours.filter((h) => haversineNm(at!, h) <= sight).map((h) => h.code).sort()
  expect([...chips].sort(), `the picker names exactly the harbours within ${sight} nm of ${at!.code}`).toEqual(want)
  // nearest first
  const nm = chips.map((c) => haversineNm(at!, harbours.find((h) => h.code === c)!))
  for (let i = 1; i < nm.length; i++) expect(nm[i]).toBeGreaterThanOrEqual(nm[i - 1])
}

for (const width of [390, 1280]) {
  test(`Trade's cities are the cities in her light @${width}`, async ({ page, request, baseURL }) => {
    hiddenAtLaunch('fog')  // the fog of unseen water is hidden at launch (UX plan s.7: fog)
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), 'no served build')
    await page.setViewportSize({ width, height: 800 })
    await serveWorldImage(page, await lit())
    const p = await readPicker(page)
    console.log(`LIT @${width}: sight ${p.sight} nm (knob ${knob}), ${p.chips.length} cities: ${p.chips.join(' ')}`)
    expect(p.sight, 'a new company sees the knob (NAVIGATION 0)').toBe(knob)
    expectLit(p.sight, p.chips)
    expect(p.chips.length).toBeGreaterThan(0)
    expect(await mapSight(page), 'the map draws the same sight').toBe(p.sight)
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(wide).toBeLessThanOrEqual(0)
  })

  test(`a higher NAVIGATION lights more cities on Trade @${width}`, async ({ page, request, baseURL }) => {
    hiddenAtLaunch('fog')  // the fog of unseen water is hidden at launch (UX plan s.7: fog)
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), 'no served build')
    await page.setViewportSize({ width, height: 800 })
    await serveWorldImage(page, await litNav())
    const p = await readPicker(page)
    console.log(`LIT NAVIGATION ${NAV} @${width}: sight ${p.sight} nm, ${p.chips.length} cities: ${p.chips.join(' ')}`)
    expect(p.sight, `NAVIGATION ${NAV}: the knob and a third of it a level`).toBe(Math.round((knob * (3 + NAV)) / 3))
    expect(p.sight).toBeGreaterThan(knob)
    expectLit(p.sight, p.chips)
    const base = harbours.find((h) => h.code === p.chips[0])!
    const atKnob = harbours.filter((h) => haversineNm(base, h) <= knob).length
    expect(p.chips.length, 'a wider light names more cities').toBeGreaterThan(atKnob)
    expect(await mapSight(page), 'the map draws the same sight').toBe(p.sight)
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(wide).toBeLessThanOrEqual(0)
  })
}
