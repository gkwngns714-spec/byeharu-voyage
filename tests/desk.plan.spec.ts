import { test, expect } from '@playwright/test'
import { openDetail, ready, reachable } from './appReady.fixture'
import { openGood, pressFirstPricedCard, pressNearCity } from './deskMap.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// SAIL & BUY, DRIVEN (owner row 229; the trip's lines since docs/COMMAND_REDESIGN.md §2) — on a local build, at the phone:
//   Trade → a city she is not at (the chip strip) → a good's Buy button → THE panel's one button says "Sail & buy" →
//   pressed → the trip's lines are queued: SAIL there (it runs at once in port: she leaves), then BUY. No sell list
//   stands anywhere (row 229).
// Nothing here asserts a price; the lines and the button's word are the claim.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

test.use({ viewport: { width: 390, height: 844 }, locale: 'en-US' })

test('a trip from a city she is not at is queued whole and stands on Trade', async ({ page, request, baseURL }) => {
  hiddenAtLaunch('answers')  // the best-sale answer (Best tag, Profit column, Best run) is hidden at launch (UX plan s.6)
  test.setTimeout(420_000)
  test.skip(
    !(await reachable(request, baseURL ?? '')),
    `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
  )
  await page.goto('command')
  await ready(page)
  const face = page.getByTestId('desk-trade')
  await expect(face.getByTestId('trade-good').first()).toBeVisible({ timeout: 120_000 })
  const city = await pressNearCity(face)
  await expect(face.getByTestId('trade-board')).toHaveAttribute('data-docked', 'false')
  // 2026-12-03 (the port renewal): a good pressed at another city opens its best paying sale as a trip (Buy & sell); a good with no paying
  // sale opens the trip there alone (Sail & buy). The one-ended trip is pinned here: the first good whose row names no paying sale; with none,
  // the trip that sells, and its SELL is then the queue's last line.
  // THE CITY'S GOODS AND THEIR SALES HAVE LANDED before they are read (since Leg 1 the goods stand before their sales are read: CI
  // counted no good with no paying sale while the board was still empty, then opened a good whose sale did not pay)
  await expect(face.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 120_000 })
  await expect(face.locator('[data-testid="trade-good-sale"]').first()).toBeVisible({ timeout: 120_000 })
  await page.waitForTimeout(1_000)
  const plain = face.locator('[data-testid="trade-good"][data-buy]:not(:has([data-testid="trade-good-sale"] .text-success))')
  const oneEnded = (await plain.count()) > 0
  if (oneEnded) await openGood(face, (await plain.first().getAttribute('data-good'))!, 'buy')
  else await pressFirstPricedCard(face)

  const act = page.getByTestId('trade-act')
  await expect(act).toHaveAttribute('data-act', oneEnded ? 'sail-buy' : 'buy-sell')
  await expect(act).toHaveText(oneEnded ? 'Sail & buy' : 'Buy & sell', { timeout: 60_000 })
  await expect(page.getByTestId('trade-sell-list')).toHaveCount(0)
  await expect(page.getByTestId('plan-days')).not.toContainText('—', { timeout: 60_000 })
  await act.click()
  await expect(page.getByTestId('trade-toast')).toContainText('Sailing to', { timeout: 60_000 })
  await expect(page.getByTestId('good-detail')).toHaveCount(0)
  await expect(face).toBeVisible()
  // the queue is inside the folded Orders on a phone (the one-page law)
  await openDetail(page, 'command-queue')
  const queued = page.getByTestId('queue-row')
  await expect(queued.first()).toBeVisible({ timeout: 30_000 })
  const texts = (await queued.allInnerTexts()).map((t) => t.replace(/\s+/g, ' '))
  console.log(`queued trip to ${city}: ${JSON.stringify(texts)}`)
  // the SAIL runs at once in port (she leaves within the minute), so the queue may hold only the BUY that waits for her
  expect(texts.some((t) => /buy/i.test(t)), 'no BUY was queued').toBe(true)
  // …and a near city is reached in seconds (0242: arrivals every second): the SAIL is queued, under way, or done
  // (she lies at the city in hand)
  await expect
    .poll(
      async () =>
        (await page.getByTestId('queue-passage').count()) > 0 ||
        (await queued.filter({ hasText: /sail/i }).count()) > 0 ||
        (await face.getByTestId('trade-board').getAttribute('data-city')) === city && (await face.getByTestId('trade-board').getAttribute('data-docked')) === 'true',
      { timeout: 90_000, message: 'no SAIL there' },
    )
    .toBe(true)
  if (oneEnded) expect(texts.some((t) => /sell/i.test(t)), 'a Sail & buy wrote a SELL').toBe(false)
  else expect(/sell/i.test(texts[texts.length - 1]), "a Buy & sell's SELL is not last").toBe(true)
  expect(texts.some((t) => /provision/i.test(t)), "the plan wrote a PROVISION line: supplies are the SAIL's own (0225)").toBe(false)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
})
