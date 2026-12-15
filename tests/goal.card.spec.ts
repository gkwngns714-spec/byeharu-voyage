import { test, expect, type Page } from '@playwright/test'
import { openMore, ready, reachable, settled } from './appReady.fixture'
import { shown } from '../src/app/launchList'
import { hiddenAtLaunch } from './launchList.fixture'

// THE GOAL CARD (remaster S6, src/features/command/GoalCard.tsx): one line on the Trade screen with the next Title and the
// progress toward it, read from the same `world.levels()` the You page's levels read. Pinned on a local build at the phone and the desk:
//   · a fresh player sees the card, and its figures are the You page's own (the next title, Trading and Exploration levels);
//   · the card stands at the same height and place before and after the read lands (no re-flow), and nothing scrolls sideways;
//   · pressing it opens the step that is next (2026-11-22): with the second ship's count on it, the build yard (Office > City);
//     the You page, where the levels stand, is read for the card's figures.
// 0363 (S3 of docs/SECOND_SHIP.md): while the company has ONE ship the second line is "Second ship n / of" in place of the two
// tracks (one line for the other, no height added); a fresh player at Lisbon reads "Second ship · materials 0 / 4". The tracks are then the
// You page's alone, and come back to the card with the second ship (tests/second.ship.spec.ts plays that).

// the goal card is hidden with the levels (owner's UX plan 2026-12-15 §4: one guide, the quest line)
hiddenAtLaunch('levels')

const SIZES = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const

const box = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const e = document.querySelector(s)
    if (!e) return null
    const r = e.getBoundingClientRect()
    return { y: Math.round(r.y), h: Math.round(r.height) }
  }, sel)

for (const size of SIZES) {
  test.describe(`the goal card at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, deviceScaleFactor: 2 })

    test('shows the next title with the You page level figures, holds its height, and opens the yard', async ({ page, request, baseURL }) => {
      hiddenAtLaunch('levels')  // the levels read and the goal card are hidden at launch (UX plan s.7: levels)
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await page.goto('command')
      // the status place exists from the first paint (buysell/TradeStrips.tsx: ONE strip stands over the More row): the hold, then the
      // goal card or, when the first voyage or a world event outranks it, that strip, at one top edge and one height once the goods stand. The goal card
      // itself then stands behind More, still at its 44-px height.
      const slot = page.getByTestId('trade-strip')
      await ready(page)
      await expect(slot).toBeVisible({ timeout: 120_000 })
      const edge = async () => {
        const b = await slot.boundingBox()
        return { y: b!.y, h: b!.height }
      }
      // (on a phone the strip stands under the goods, so the goods land first)
      await expect(page.getByTestId('trade-good').first()).toBeVisible({ timeout: 120_000 })
      await settled(page.getByTestId('desk-trade'))
      const first = await edge()
      await page.waitForTimeout(4000)
      expect(await edge(), 'the strip moved when the reads landed').toEqual(first)
      await openMore(page)
      const card = page.getByTestId('goal-card')
      await expect(card).toBeVisible({ timeout: 120_000 })
      const loaded = await box(page, '[data-testid="goal-card"]')
      expect(loaded!.h, 'the card is not a fixed two-line height').toBe(44)

      // the card's text, read before the press
      const text = (await card.innerText()).replace(/\s+/g, ' ')
      // two lines since 2026-11-12: the title's name and Reputation, then (0363, a company of one ship) the second ship
      const m = /^Next: (.+?) (?:Reputation [\d,]+ )?Second ship · materials (\d+) \/ (\d+)$/.exec(text)
      expect(m, `the card says: ${text}`).not.toBeNull()
      expect([m![2], m![3]], 'a fresh company at Lisbon has none of the Barca\'s four lines stored').toEqual(['0', '4'])
      await expect(page.getByTestId('goal-tracks')).toHaveCount(0)

      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
        'the card scrolls the page sideways',
      ).toBe(true)

      // press it: the next step, the build yard where the four materials are stored (2026-11-22)
      await expect(card).toHaveAttribute('data-next', 'yard')
      await card.click()
      await expect(page).toHaveURL(/\/city(\?|$)/)
      await expect(page.getByTestId('port-yard')).toBeVisible({ timeout: 60_000 })
      // it lands on WHAT IS NEEDED (2026-12-06, the desktop review 9: the sheet opened on the hull's fight figures and a dead Build,
      // and what was missing and Plan trip stood below the glass): what is missing and Plan trip stand on the glass as the sheet opens
      const tray = page.getByTestId('yard-tray')
      await expect(tray).toBeVisible({ timeout: 60_000 })
      await expect(tray.getByTestId('yard-plan-trip')).toBeVisible({ timeout: 60_000 })
      await page.waitForTimeout(800) // the sheet's rise
      await expect(tray.getByTestId('yard-missing'), 'what is missing is not on the glass').toBeInViewport()
      await expect(tray.getByTestId('yard-plan-trip'), 'Plan trip is not on the glass').toBeInViewport({ ratio: 1 })
      await page.screenshot({ path: test.info().outputPath(`goal-yard-${size.width}.png`) })
      // the You page: its levels door (roadmap slice 10) and its house plate carry the card's figures
      // the rest is You's, hidden at launch (src/app/launchList.ts, owner row 410)
      if (!shown('you')) return
      await page.goto('you')
      await ready(page)
      await expect(page.getByTestId('you-levels').first()).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('you-level-trading').first()).toBeVisible()
      await expect(page.getByTestId('you-level-exploration').first()).toBeVisible()
      // the next title is the title ring's target, under the plate's two rings (visual slice 9 moved it there)
      await expect(page.getByTestId('levels-title-next')).toContainText(`${m![1]}`)
    })
  })
}
