import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { buyHere, findCarry, sailAndSell } from './deskMap.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE SALE IS THE REWARD MOMENT (the play reviews of 2026-12-06: desktop 6, phone 14; src/app/ArrivalCard.tsx, LevelUpCard.tsx,
// arrivalShown.ts, arrivalPorts.ts). A new company sails Lisbon → a near harbour and back, sitting on Trade both times:
//   - the arrival card's brass press never leads to the tab she is on: on Trade it is not drawn, and Close is its one press;
//   - the level-up card never covers it: while the arrival card stands no reward strip is drawn; a level the arrival brought has its
//     card once the arrival card is closed;
//   - "New port" is said for the near harbour (truly new) and NOT for Lisbon, her founding city, on her way back (the served
//     `ports_reached` rises for Lisbon too: she was founded there without arriving).
// ═══════════════════════════════════════════════════════════════════════════════════════════════

test.use({ locale: 'en-US', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 })

type Said = { __levelsSaid: string[] }

/** WHICH LEVELS HAVE HAD THEIR CARD ALREADY. A level's own card comes the moment the ledger says the level (LevelUpCard.tsx), and the
 *  arrival card ALSO lists every level crossed since the last arrival card (ArrivalCard.tsx, `held`). So a level line on the arrival
 *  card is one of two things: a level that came with this arrival (its card is held and comes when the arrival card closes), or a level
 *  that landed between two arrivals and had its whole card then (it does not come twice). Which one it is depends on when the
 *  server's level lands, so this spec does not guess: from the first read it writes down each level card that stood its whole time
 *  (its row left the glass while no arrival card stood; a row that leaves BECAUSE the arrival card came is held, not said). */
async function watchLevelCards(page: Page) {
  await page.evaluate(() => {
    const said: string[] = []
    ;(window as unknown as Said).__levelsSaid = said
    let up: string[] = []
    const read = () => {
      const now = [...document.querySelectorAll('[data-testid="level-up-row"]')].map((e) => `${e.getAttribute('data-track')}:${e.getAttribute('data-level')}`)
      const held = document.querySelector('[data-testid="arrival-card"]') !== null
      if (!held) for (const k of up) if (!now.includes(k)) said.push(k)
      up = now
    }
    new MutationObserver(read).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-level', 'data-track'] })
    read()
  })
}

/** The card stands: no level card over it, no press to Trade; returns the levels on the card whose own card is still to come. */
async function onTheCard(page: Page, where: string): Promise<string[]> {
  const card = await arrivalCard(page, where)
  await expect(card.getByTestId('arrival-sale').first()).toContainText(/^Sold \d/)
  console.log(`${where}: ${JSON.stringify((await card.innerText()).replace(/\s+/g, ' '))}`)
  await expect(card.getByTestId('arrival-next'), 'the card offers Trade while she is on Trade').toHaveCount(0)
  await expect(card.getByTestId('arrival-close')).toBeVisible()
  // the level card waits while the arrival card stands (checked for a while, as a level may land on a later read)
  for (let i = 0; i < 6; i++) {
    expect(await page.getByTestId('reward-strip').count(), `${where}: the level card stands over the arrival card`).toBe(0)
    await page.waitForTimeout(500)
  }
  const onCard = await card.getByTestId('arrival-level').evaluateAll((els) => els.map((e) => `${e.getAttribute('data-track')}:${e.getAttribute('data-level')}`))
  const said = await page.evaluate(() => (window as unknown as Said).__levelsSaid)
  const held = onCard.filter((k) => !said.includes(k))
  console.log(`${where}: levels on the card ${JSON.stringify(onCard)}, their own card already stood for ${JSON.stringify(said)}, held ${JSON.stringify(held)}`)
  return held
}

/** Close the card; each level it held has its own card now. */
async function closeCard(page: Page, held: string[]) {
  await page.getByTestId('arrival-close').click()
  await expect(page.getByTestId('arrival-card')).toHaveCount(0)
  for (const k of held) {
    const [track, level] = k.split(':')
    await expect(
      page.getByTestId('reward-strip').locator(`[data-testid="level-up-row"][data-track="${track}"][data-level="${level}"]`),
      `the held level line (${k}) did not come after the arrival card`,
    ).toBeVisible({ timeout: 8_000 })
    // it stands IN THE TOP BAR's own place and nowhere else: never over the page (2026-12-14: it ghosted through the Trade basket)
    await page.screenshot({ path: test.info().outputPath(`reward-strip-${track}.png`) })
    const strip = (await page.getByTestId('reward-strip').boundingBox())!
    const bar = (await page.getByTestId('top-bar').boundingBox())!
    expect(strip.y, 'the reward strip is not at the top edge').toBeLessThanOrEqual(1)
    expect(strip.y + strip.height, 'the reward strip reaches below the top bar').toBeLessThanOrEqual(bar.y + bar.height + 1)
  }
}

test('sitting on Trade: no Trade press on the card, the level waits for it, and the founding city is not a "New port"', async ({ page, request, baseURL }) => {
  test.setTimeout(2 * LANDING_TEST_TIMEOUT_MS)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await page.goto('command')
  await ready(page)
  await watchLevelCards(page)
  const { code, city, home } = await findCarry(page)

  // OUT: Lisbon → the near harbour, a harbour she has never been to
  await buyHere(page, code)
  await sailAndSell(page, code, city)
  const out = await onTheCard(page, `the arrival at ${city}`)
  // the served "New port", or the logbook's "Discovered" moment that stands for it when the logbook is lit
  await expect(page.getByTestId('arrival-newport').or(page.getByTestId('arrival-discovered')).first(), `${city} is new to her`).toBeVisible()
  await closeCard(page, out)
  // the reward strip's moment (4.5 s, by its own clock) is over, so the next card starts clean
  await expect(page.getByTestId('reward-strip')).toHaveCount(0, { timeout: 30_000 })

  // BACK: the same good (sold where she now lies), to Lisbon, where she was founded
  await expect(page.getByTestId('trade-board')).toHaveAttribute('data-docked', 'true', { timeout: 60_000 })
  await buyHere(page, code)
  await sailAndSell(page, code, home)
  const back = await onTheCard(page, `the arrival at ${home}`)
  await expect(page.getByTestId('arrival-newport'), `${home} is her founding city, not a new port`).toHaveCount(0)
  await closeCard(page, back)
})
