import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { PHONE, reachable, ready } from './appReady.fixture'
import { GLASSES, ONE_LINE_PX } from './trayLaw.fixture'
import { LOCALES } from './korean.paused'

// CODEX → CAPTAINS (0156, K4; docs/SKILLS_AND_CAPTAINS.md §4.1, §8 K4): world.officers / worldOfficers
// serves every captain WITH her card (world.captain_card — the same card world.inn / worldInn serves
// every guest), and the face prints it as served: the grade on the tile, the Grade / Role / Job filters
// built from the served values, and in the tray the traits she knows with their lines and the
// "Speaks …" sentence. The preconditions come from the data files the world guard holds the database
// to (data/officers.json, data/captains.generated.json) — never a literal count.

const read = (rel: string) => JSON.parse(readFileSync(path.join(process.cwd(), rel), 'utf8'))
const people = (read('data/officers.json') as { officers: { code: string; name: string }[] }).officers
const cards = (read('data/captains.generated.json') as { captains: { code: string; grade: string; job: string }[] }).captains
const sCount = cards.filter((c) => c.grade === 'S').length

test('Codex → Captains: every captain carries her grade, and the Grade filter keeps exactly that grade', async ({ page, request, baseURL }) => {
  test.setTimeout(300_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await page.setViewportSize(PHONE)
  await page.goto('compendium')
  await ready(page)
  await page.getByRole('tab', { name: /^Captains/i }).first().click()
  // THE CATALOGUE STANDS ON THE GLASS (the unfold slice, 2026-11-02: it was a pop-up page behind `codex-open`): the face
  // strip selects, and the captains and their three filters are the Codex's own list panel.
  const tiles = page.getByTestId('officer-tile')
  await expect(tiles).toHaveCount(people.length, { timeout: 60_000 })

  // the three filters are there, with the served words (pickers in the panel's header, one option each)
  await expect(page.getByTestId('filter-pick-grade')).toBeVisible()
  await expect(page.getByTestId('filter-pick-focus').locator('option', { hasText: 'Exploration' })).toHaveCount(1)
  await expect(page.getByTestId('filter-pick-job').locator('option', { hasText: 'Gem trader' })).toHaveCount(1)

  // Grade S keeps exactly the S captains, and every one of them says S on its tile
  expect(sCount, 'the data holds no S captain — the filter would prove nothing').toBeGreaterThan(0)
  await page.getByTestId('filter-pick-grade').selectOption('S')
  await expect(tiles).toHaveCount(sCount)
  for (const text of await tiles.allInnerTexts()) expect(text).toMatch(/\bS\b/)

  // a captain's paper (unfolded under her row): her job line, the traits she knows (S: ten), and the languages sentence
  await tiles.first().click()
  const tray = page.getByTestId('officer-tray')
  await expect(tray.getByTestId('captain-grade')).toContainText('S')
  await expect(tray.locator('[data-testid^="captain-trait-"]')).toHaveCount(10)
  await expect(tray.getByTestId('captain-speaks')).toContainText(/^Speaks /)
  await expect(tray).toContainText('%')
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE CAPTAIN'S PAPER IS AS WIDE AS THE PAPER (the layout sweep of 2026-11-02, row 10; the tray is now her paper, 2026-12-03)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Measured on origin/main e6bf38d1, 105 captains: the trait rows passed their sentence as the row's `value` into a cell that never
// wraps, so the tray's content stood 74 px wider than the tray at 390×844 and "Surgeon" was left 0 px wide. A trait is its name on
// line 1 and its sentence on line 2 (CaptainsFace.tsx `CaptainPaper`), where it wraps; this holds that, with the numbers, at the
// three glasses and in both languages: nothing in the paper stands past it, the page never scrolls sideways, a trait's name is one line.
//
// WHICH CAPTAINS. The first of every grade the data holds (the rows' order is the served one), because the grades carry different
// traits — and the law is made to prove something: at least one of them must know Surgeon, the widest sentence in the book, or the
// data has changed and this would pass over nothing.

const grades = [...new Set(cards.map((c) => c.grade))]

/** How far the paper's content, the page, and each trait's name break the width law. Self-contained: shipped into the page. */
const READ_PAPER = (id: string) => {
  const paper = document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
  if (paper === null) throw new Error(`no paper ${id}`)
  const edge = paper.getBoundingClientRect().right
  const past = [...paper.querySelectorAll('*')]
    .filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > edge + 1)
    .map((e) => `${e.tagName.toLowerCase()} +${Math.round(e.getBoundingClientRect().right - edge)}`)
  const traits = [...paper.querySelectorAll('[data-testid^="captain-trait-"]')].map((t) => ({
    id: t.getAttribute('data-testid') ?? '',
    nameH: Math.round((t.firstElementChild as HTMLElement).getBoundingClientRect().height),
  }))
  return { paperOverflow: paper.scrollWidth - paper.clientWidth, page: document.documentElement.scrollWidth - document.documentElement.clientWidth, past, traits }
}

for (const [locale, tag] of ([['en-US', 'English'], ['ko-KR', 'Korean']] as const).filter(([l]) => LOCALES.includes(l))) {
  test.describe(`the officer paper, ${tag}`, () => {
    test.use({ locale })

    test(`Codex → Captains: no trait sideways-scrolls the paper or wraps its name — at ${GLASSES.map((g) => `${g.width}×${g.height}`).join(', ')}`, async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await page.setViewportSize(PHONE)
      await page.goto('compendium')
      await ready(page)
      await page.locator('[data-testid="codex"] [role="tab"]').nth(2).click()
      const tiles = page.getByTestId('officer-tile')
      await expect(tiles).toHaveCount(people.length, { timeout: 60_000 })
      expect(grades.length, 'the data holds no grades — nothing to open').toBeGreaterThan(1)

      const broken: string[] = []
      let surgeons = 0
      let traitRows = 0
      for (const glass of GLASSES) {
        await page.setViewportSize(glass)
        for (const grade of grades) {
          const where = `${glass.width}×${glass.height} · grade ${grade} · ${tag}`
          await page.getByTestId('filter-pick-grade').selectOption(grade)
          await tiles.first().click()
          const tray = page.getByTestId('officer-tray')
          await expect(tray.getByTestId('captain-grade')).toBeVisible()
          await expect(tray.locator('[data-testid^="captain-trait-"]').first()).toBeVisible()
          const read = await page.evaluate(READ_PAPER, 'officer-tray')
          if (read.paperOverflow > 0) broken.push(`${where}: the paper's content is ${read.paperOverflow}px wider than the paper`)
          if (read.page > 0) broken.push(`${where}: the page scrolls ${read.page}px sideways`)
          for (const p of read.past) broken.push(`${where}: ${p} stands past the paper's edge`)
          for (const tr of read.traits) if (tr.nameH >= ONE_LINE_PX) broken.push(`${where}: ${tr.id}: its name wrapped (${tr.nameH}px tall)`)
          traitRows += read.traits.length
          surgeons += read.traits.filter((tr) => tr.id === 'captain-trait-SURGEON').length
          await tiles.first().click()
          await expect(tray).toHaveCount(0)
        }
      }
      expect(traitRows, 'no trait was measured — the paper draws none, so nothing was proved').toBeGreaterThan(0)
      expect(surgeons, 'no opened captain knows Surgeon — the widest sentence in the book was not measured').toBeGreaterThan(0)
      expect(broken, `the officer paper is wider than itself, or a trait's name wrapped:\n${broken.join('\n')}`).toEqual([])
    })
  })
}
