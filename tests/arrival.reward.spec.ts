import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { buyHere, findCarry, sailAndSell } from './deskMap.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE SALE IS THE REWARD MOMENT (the play reviews of 2026-12-06: desktop 6, phone 14; src/app/ArrivalCard.tsx, LevelUpCard.tsx,
// arrivalShown.ts, arrivalPorts.ts). A new company sails Lisbon → a near harbour and back, sitting on Trade both times:
//   - the arrival card's brass press never leads to the tab she is on: on Trade it is not drawn, and Close is its one press;
//   - the level-up card never covers it: while the arrival card stands no level card is drawn; a level the arrival brought has its
//     card once the arrival card is closed;
//   - "New port" is said for the near harbour (truly new) and NOT for Lisbon, her founding city, on her way back (the served
//     `ports_reached` rises for Lisbon too: she was founded there without arriving).
// ═══════════════════════════════════════════════════════════════════════════════════════════════

test.use({ locale: 'en-US', viewport: { width: 390, height: 844 } })

/** The card stands: no level card over it, no press to Trade; returns whether the card carried a level line. */
async function onTheCard(page: Page, where: string): Promise<boolean> {
  const card = await arrivalCard(page, where)
  await expect(card.getByTestId('arrival-sale').first()).toContainText(/^Sold \d/)
  console.log(`${where}: ${JSON.stringify((await card.innerText()).replace(/\s+/g, ' '))}`)
  await expect(card.getByTestId('arrival-next'), 'the card offers Trade while she is on Trade').toHaveCount(0)
  await expect(card.getByTestId('arrival-close')).toBeVisible()
  // the level card waits while the arrival card stands (checked for a while, as a level may land on a later read)
  for (let i = 0; i < 6; i++) {
    expect(await page.getByTestId('level-up-card').count(), `${where}: the level card stands over the arrival card`).toBe(0)
    await page.waitForTimeout(500)
  }
  return (await card.getByTestId('arrival-level').count()) > 0
}

/** Close the card; a level it carried has its own card now. */
async function closeCard(page: Page, leveled: boolean) {
  await page.getByTestId('arrival-close').click()
  await expect(page.getByTestId('arrival-card')).toHaveCount(0)
  if (leveled) await expect(page.getByTestId('level-up-card'), 'the held level card did not come after the arrival card').toBeVisible({ timeout: 5_000 })
}

test('sitting on Trade: no Trade press on the card, the level waits for it, and the founding city is not a "New port"', async ({ page, request, baseURL }) => {
  test.setTimeout(2 * LANDING_TEST_TIMEOUT_MS)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await page.goto('command')
  await ready(page)
  const { code, city, home } = await findCarry(page)

  // OUT: Lisbon → the near harbour, a harbour she has never been to
  await buyHere(page, code)
  await sailAndSell(page, code, city)
  const out = await onTheCard(page, `the arrival at ${city}`)
  // the served "New port", or the logbook's "Discovered" moment that stands for it when the logbook is lit
  await expect(page.getByTestId('arrival-newport').or(page.getByTestId('arrival-discovered')).first(), `${city} is new to her`).toBeVisible()
  await closeCard(page, out)
  await page.waitForTimeout(6_500) // the level card's own moment, so the next card starts clean

  // BACK: the same good (sold where she now lies), to Lisbon, where she was founded
  await expect(page.getByTestId('trade-board')).toHaveAttribute('data-docked', 'true', { timeout: 60_000 })
  await buyHere(page, code)
  await sailAndSell(page, code, home)
  const back = await onTheCard(page, `the arrival at ${home}`)
  await expect(page.getByTestId('arrival-newport'), `${home} is her founding city, not a new port`).toHaveCount(0)
  await closeCard(page, back)
})
