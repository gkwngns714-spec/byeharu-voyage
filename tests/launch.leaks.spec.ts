import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { buyHere, findCarry, sailAndSell } from './deskMap.fixture'
import { shown, type LaunchPart } from '../src/app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// NOTHING HIDDEN LEAKS (2026-12-21, the day before launch; src/app/launchList.ts, owner rows 410 and 413). Three ways a part the
// launch list hides still reached a player, each asked here at a phone's glass and a desktop's:
//   1. LANGUAGE. A Korean browser was given Korean (src/lib/i18n/locale.ts read `navigator.language` at its own word) with the switch hidden and the
//      Korean dictionary not whole: half Korean, half English, no way back. While `language` is hidden the game is English to
//      everyone, whatever the browser says and whatever choice an older visit remembered.
//   2. THE PLATES. `/city?place=market` (production, port, inn) opened the place though its plate is hidden (`plates`), and
//      `/city?sheet=yard&at=…` and `?sheet=inn&at=…` opened the Port's yard and the Inn as sheets. While every door to them is
//      hidden the address opens HQ itself (src/app/hqPlace.ts `sheetShown`).
//   3. THE ARRIVAL CARD, THE REWARD STRIP AND HISTORY (its LEVEL_UP entries: src/features/ledger/ledgerFigures.ts `told`) named Mastery, Exploration (a level's track, the logbook's "Discovered") and Reputation.
//      Those lines go with `levels` and `logbook`. A good's Mastery has its own part since 2026-12-27 (`mastery`, the worthy plan's
//      slice 4): while it is shown its line is no leak (tests/mastery.ring.spec.ts speaks for it), and the rest is still asked here.
// Each block exists only while its part is hidden (not registered otherwise: no skip, so the CI's no-skips floor holds); the day the
// part is shown its own specs speak for it.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** `test.describe` for a block about parts that are ALL hidden; with one of them shown the block is not registered. */
const hidden = (...parts: LaunchPart[]) => (parts.some(shown) ? () => undefined : test.describe) as typeof test.describe

const GLASSES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

const NOT_SERVED = (base: string | undefined) => `nothing served at ${base} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`
/** A new company's HQ city, by its code. */
const HOME = 'LIS'
/** A good's mastery is its own launch part: shown, its chip, its toast and its word are not asked about. */
const MASTERY_HIDDEN = !shown('mastery')
const HIDDEN_WORDS = MASTERY_HIDDEN ? /mastery|exploration|reputation|level|discovered/i : /exploration|reputation|level|discovered/i
const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]+/g

/** The Korean on the glass: every run of Hangul in the page's words (and in its labels and titles). */
async function koreanOn(page: Page): Promise<string[]> {
  const said = await page.evaluate(() =>
    [document.body.innerText, ...[...document.querySelectorAll('[aria-label], [title], [placeholder]')].flatMap((e) => [e.getAttribute('aria-label'), e.getAttribute('title'), e.getAttribute('placeholder')])].filter(Boolean).join('\n'),
  )
  return [...new Set(said.match(HANGUL) ?? [])]
}

for (const glass of GLASSES) {
  hidden('language')(`a Korean browser at ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass, locale: 'ko-KR' })

    for (const remembered of [false, true]) {
      test(`reads English on every screen${remembered ? ', also with Korean remembered from an older visit' : ''}`, async ({ page, request, baseURL }, info) => {
        test.setTimeout(600_000)
        test.skip(!(await reachable(request, baseURL ?? '')), NOT_SERVED(baseURL))
        if (remembered) await page.addInitScript(() => window.localStorage.setItem('bv.locale', 'ko'))
        expect(await page.evaluate(() => navigator.language), 'the browser is not a Korean one: this test proves nothing').toBe('ko-KR')
        // the page a new player meets first (outside the shell: it reads nothing from the world)
        await page.goto('auth')
        await expect(page.getByTestId('auth')).toBeVisible({ timeout: 60_000 })
        expect(await page.evaluate(() => document.documentElement.lang), 'the sign-up page says it is in Korean').toBe('en')
        expect(await koreanOn(page), 'the sign-up page: Korean words on the glass').toEqual([])
        await page.screenshot({ path: info.outputPath(`korean-browser-signup-${glass.width}.png`) })
        for (const route of ['city', 'command', 'cargo', 'map', 'fleets', 'ledger', 'profile']) {
          await page.goto(route)
          await ready(page)
          expect(await page.evaluate(() => navigator.language)).toBe('ko-KR')
          expect(await page.evaluate(() => document.documentElement.lang), `${route}: the page says it is in Korean`).toBe('en')
          await expect(page.getByTestId('language-switch'), `${route}: a language switch is drawn while it is hidden`).toHaveCount(0)
          expect(await koreanOn(page), `${route}: Korean words on the glass`).toEqual([])
        }
        await page.goto('city')
        await ready(page)
        await page.screenshot({ path: info.outputPath(`korean-browser-hq-${glass.width}.png`) })
      })
    }
  })

  hidden('plates')(`a hidden place's address at ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass, locale: 'en-US' })

    test('opens HQ itself: no Market, Production, Port or Inn, and no Yard or Inn as a sheet', async ({ page, request, baseURL }, info) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), NOT_SERVED(baseURL))
      // the four places, and the two of them that are also a sheet of a link (src/app/hqPlace.ts `hqHref`): the Port's yard and the Inn,
      // at her own city (a new company's HQ is Lisbon)
      // (a sheet is asked only while every door to it is hidden: the goal card's press is the yard's other door, the company page's the Inn's)
      const sheets = [...(shown('levels') ? [] : [`sheet=yard&at=${HOME}`]), ...(shown('hqBooks') ? [] : [`sheet=inn&at=${HOME}`])]
      for (const ask of ['place=market', 'place=production', 'place=port', 'place=inn', ...sheets]) {
        await page.goto(`city?${ask}`)
        await ready(page)
        // HQ stands: its picture and its week
        await expect(page.getByTestId('city-page')).toBeVisible({ timeout: 120_000 })
        await expect(page.getByTestId('city-header'), 'HQ is not the city the sheets are asked at: the yard and the Inn were asked nowhere').toContainText('Lisbon')
        await expect(page.getByTestId('hq-route-row').first(), `${ask}: HQ's fleet rows are not drawn`).toBeVisible({ timeout: 120_000 })
        // nothing opens, now or a moment later (it opened in an effect after HQ's first frame)
        await page.waitForTimeout(3_000)
        await expect(page.locator('[data-testid^="hq-sheet-"]'), `/city?${ask} opened a hidden sheet`).toHaveCount(0)
        await expect(page.getByTestId('city-open-panel'), `/city?${ask} opened a hidden place`).toHaveCount(0)
        await expect(page.getByTestId('city-face-panel'), `/city?${ask} opened a hidden place`).toHaveCount(0)
        await expect(page.locator('[data-testid="port-yard"], [data-testid="inn-crew-face"]'), `/city?${ask} drew the yard or the Inn`).toHaveCount(0)
        await expect(page.locator('[data-testid^="city-building-"]'), 'a plate is drawn').toHaveCount(0)
      }
      await page.screenshot({ path: info.outputPath(`place-address-hq-${glass.width}.png`) })
    })
  })

  hidden('levels', 'logbook')(`an arrival at ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass, locale: 'en-US' })

    test('the card, the top bar and History name no Mastery, Exploration, Reputation or level', async ({ page, request, baseURL }, info) => {
      test.setTimeout(LANDING_TEST_TIMEOUT_MS)
      test.skip(!(await reachable(request, baseURL ?? '')), NOT_SERVED(baseURL))
      await page.goto('command')
      await ready(page)
      // every reward line that ever stands in the top bar, from the first read on (it goes by itself after 4.5 s)
      await page.evaluate((sel) => {
        const seen: string[] = []
        ;(window as unknown as { __strip: string[] }).__strip = seen
        const read = () => {
          for (const e of document.querySelectorAll(sel)) {
            const k = `${e.getAttribute('data-testid')}: ${(e as HTMLElement).innerText.replace(/\s+/g, ' ')}`
            if (!seen.includes(k)) seen.push(k)
          }
        }
        new MutationObserver(read).observe(document.body, { childList: true, subtree: true })
        read()
      }, MASTERY_HIDDEN ? '[data-testid="level-up-row"], [data-testid="mastery-toast"]' : '[data-testid="level-up-row"]')
      const { code, city } = await findCarry(page)
      await buyHere(page, code)
      await sailAndSell(page, code, city)
      const card = await arrivalCard(page, `the arrival at ${city}`)
      await expect(card.getByTestId('arrival-sale').first()).toContainText(/^Sold \d/)
      // the levels and the Reputation land on the read of the arrival or the one after it: the card is read once they could have
      await page.waitForTimeout(8_000)
      const words = (await card.innerText()).replace(/\s+/g, ' ')
      console.log(`the arrival card at ${glass.width}: ${JSON.stringify(words)}`)
      await page.screenshot({ path: info.outputPath(`arrival-card-${glass.width}.png`) })
      for (const id of ['arrival-level', 'arrival-reputation', ...(MASTERY_HIDDEN ? ['mastery-up'] : []), 'arrival-discovered', 'arrival-new-good', 'arrival-set-done']) {
        await expect(card.getByTestId(id), `the card draws ${id}`).toHaveCount(0)
      }
      expect(words, 'the card names a hidden system').not.toMatch(HIDDEN_WORDS)
      await card.getByTestId('arrival-close').click()
      await expect(card).toHaveCount(0)
      // a level the card held had its strip over the top bar once the card closed
      await page.waitForTimeout(6_000)
      expect(await page.evaluate(() => (window as unknown as { __strip: string[] }).__strip), 'a level or a mastery stood over the top bar').toEqual([])
      // HISTORY lists the ledger's entries, the level's own among them (LEVEL_UP, "Exploration level 2 · +20 Reputation")
      await page.goto('ledger')
      await ready(page)
      const history = page.getByTestId('ledger')
      await expect(history.getByTestId('ledger-row').first(), 'History lists no entry: this reads nothing').toBeVisible({ timeout: 120_000 })
      const listed = (await history.innerText()).replace(/\s+/g, ' ')
      console.log(`History at ${glass.width}: ${JSON.stringify(listed.slice(0, 600))}`)
      expect(listed, 'History names a hidden system').not.toMatch(HIDDEN_WORDS)
    })
  })
}
