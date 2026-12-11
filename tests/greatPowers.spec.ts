import { test, expect } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { GREAT_POWERS, NATIONS, PIRATE_POWER } from '../scripts/lib/world-derive.mjs'
import { PHONE, reachable, ready } from './appReady.fixture'
import { openCityPanel } from './openCity.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE GREAT POWERS (0187, docs/GREAT_POWERS.md slice GP1). The owner, 2026-10-18: "make it 7 big
// power like uncharted island, spread mainly on europe and asia, as well as islamic region" … "in
// asia add korea, in europe add more". Ten powers race for cities; the thirteen other nations are
// LOCAL RULERS of the cities they founded. W16 (0338) adds the eleventh, the pirates (PIRATE_POWER): a great power
// with four homes and no crown, which a company may NOT sail for while the knob pirates_joinable is false.
// Names this spec selects by: public.great_powers,
// public.great_power, public.port_ruler, public.port_countries, world.allegiance / worldAllegiance,
// world.nation_standings / worldNationStandings, cmd.found_house / cmdFoundHouse,
// cmd.change_country / cmdChangeCountry, world.snapshot.
//
//   * one list: world-derive.mjs GREAT_POWERS = the homes in data/home-ports.json = what 0187 seeds (the ten) and
//     0338 seeds (the pirates); four homes each, a capital first;
//   * Start / Profile offer the ten and no ruler, and not the pirates;
//   * a ruler's city says so: Safi → "ruled by Morocco", with the ruler's flag;
//   * the Codex lists the eleven as Great powers and the thirteen as Local rulers.
// Preconditions are the data files the world guard holds the database to — never a literal count
// of the world (proofs never assert ambient defaults).
// Run it: npm run build && npx vite preview --port 4350, then
//   PLAYWRIGHT_BASE_URL=http://localhost:4350/byeharu-voyage/ npx playwright test greatPowers.spec.ts
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const ROOT = process.cwd()
const homes = (JSON.parse(readFileSync(path.join(ROOT, 'data', 'home-ports.json'), 'utf8')) as {
  homes: Record<string, string[]>
}).homes
const minors = NATIONS.filter(([c]) => !GREAT_POWERS.includes(c))
const nameOf = (code: string) => NATIONS.find(([c]) => c === code)?.[1] ?? code

test('one list of eleven: GREAT_POWERS = the home cities\' powers = what 0187 seeds (the ten) and 0338 seeds (the pirates), four homes each', () => {
  expect(GREAT_POWERS).toHaveLength(11)
  expect(GREAT_POWERS).toContain(PIRATE_POWER)
  expect(Object.keys(homes).sort()).toEqual([...GREAT_POWERS].sort())
  for (const c of GREAT_POWERS) expect(homes[c], c).toHaveLength(4)
  const all = Object.values(homes).flat()
  expect(new Set(all).size, 'no harbour is home to two powers').toBe(all.length)
  // Europe, the Islamic world and Asia (the owner's three regions) — Joseon and Japan both in
  for (const c of ['PRT', 'ESP', 'ENG', 'NLD', 'FRA', 'OTT', 'MUG', 'MNG', 'JOS', 'JPN']) expect(GREAT_POWERS).toContain(c)
  const dir = path.join(ROOT, 'supabase', 'migrations')
  const file = readdirSync(dir).find((f) => f.endsWith('_the_great_powers.sql'))
  expect(file, 'the GP1 migration').toBeTruthy()
  const sql = readFileSync(path.join(dir, file as string), 'utf8')
  const seeded = /insert into public\.great_powers \(nation_id\)\s+select n\.id from public\.nations n\s+where n\.code in \(([^)]*)\)/.exec(sql)?.[1].match(/'([A-Z]{3})'/g)?.map((s) => s.slice(1, 4)) ?? []
  expect(seeded.sort()).toEqual(GREAT_POWERS.filter((c: string) => c !== PIRATE_POWER).sort())
  for (const [c, ports] of Object.entries(homes)) {
    if (c === PIRATE_POWER) continue
    expect(sql, `0187 seeds ${c}'s homes as data/home-ports.json lists them`).toContain(
      `('${c}', array[${ports.map((p) => `'${p}'`).join(', ')}])`,
    )
  }
  // the eleventh is 0338's: its four homes are the list that file claims
  const brethren = readFileSync(path.join(dir, readdirSync(dir).find((f) => f.endsWith('_the_brethren.sql')) as string), 'utf8')
  expect(brethren, "0338 claims the pirates' homes as data/home-ports.json lists them").toContain(
    `array[${homes[PIRATE_POWER].map((p) => `'${p}'`).join(', ')}]`,
  )
})

test('the picker offers the ten great powers a company may sail for, no local ruler and not the pirates', async ({ page, request, baseURL }) => {
  test.setTimeout(300_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await page.setViewportSize(PHONE)
  await page.goto('profile')
  await ready(page)
  await page.getByTestId('country-change').click()
  const picker = page.getByTestId('nation-picker')
  const joinable = GREAT_POWERS.filter((c: string) => c !== PIRATE_POWER)   // W16 (0338): the knob pirates_joinable ships false
  await expect(picker.locator('[data-testid^="nation-"]')).toHaveCount(joinable.length, { timeout: 60_000 })
  for (const c of joinable) await expect(picker.getByTestId(`nation-${c}`)).toBeVisible()
  await expect(picker.getByTestId(`nation-${PIRATE_POWER}`)).toHaveCount(0)
  for (const [c] of minors) await expect(picker.getByTestId(`nation-${c}`)).toHaveCount(0)
})

test('a city a minor nation founded names its local ruler: Safi, ruled by Morocco', async ({ page, request, baseURL }) => {
  test.setTimeout(300_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await page.setViewportSize(PHONE)
  await page.goto('map')
  await ready(page)
  // Safi: Morocco's seat (data/ports.json), one of the thirteen; it lies in Lisbon's first view, clear of a strait
  await openCityPanel(page, 'SAF', 'Safi')
  const ruler = page.getByTestId('city-ruler').first()
  await expect(ruler).toBeVisible({ timeout: 30_000 })
  await expect(ruler).toContainText(`ruled by ${nameOf('MAR')}`)
  await expect(ruler.getByTestId('flag')).toHaveAttribute('data-nation', 'MAR')
  // the ruler is not a holder: Morocco's former home is contested now, flying no country or a power's
  await expect(page.getByTestId('city-flag').first()).not.toContainText('Home city')
  // (a great power's home names no ruler: Lisbon, in map.flag.spec.ts's title-line test)
})

test('the Codex lists the eleven as Great powers (the pirates among them) and the thirteen as Local rulers', async ({ page, request, baseURL }) => {
  hiddenAtLaunch('codex')
  test.setTimeout(300_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await page.setViewportSize(PHONE)
  await page.goto('compendium')
  await ready(page)
  await page.getByRole('tab', { name: /^Nations/i }).first().click()
  // THE CATALOGUE STANDS ON THE GLASS (the unfold slice, 2026-11-02: it was a pop-up page behind `codex-open`): the
  // face strip selects, and the nations are rows in the Codex's own list panel, no press to read them.
  await expect(page.getByTestId('nation-great').locator('[data-testid="flag"]')).toHaveCount(GREAT_POWERS.length, { timeout: 60_000 })
  await expect(page.getByTestId('nation-rulers').locator('[data-testid="flag"]')).toHaveCount(minors.length)
})
