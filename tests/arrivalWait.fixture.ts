// HOW LONG A SPEC WAITS FOR A NEAR TRIP TO LAND — one figure, for every spec that sends a fleet and waits for her.
//
// THE ARITHMETIC, read off the chain (0602, "short weather"; docs/dev-log/2026-12-27-short-weather.md):
//   * A voyage-day is 24 sim-hours; `time_compression` is 192 (0413), so a voyage-day is 450 real seconds.
//   * A near trip (Lisbon to Setubal or Porto, what `findCarry` and the first cargo pick for a new company) is a fraction of a
//     voyage-day: 55 to 210 real seconds.
//   * Every voyage-day is rolled once (`voyage.hazard_roll`), and a STORM or a CALM day adds hours (`voyage.day_delay_hours`: 36, and
//     24 to 96). Before 0602 those hours were added whatever the trip's length, and the days they added were rolled again: a 45 second
//     trip could take 7.5 to 30 minutes, with no greatest delay, and this wait was TEN voyage-days (75 minutes).
//   * SINCE 0602 all the weather on one trip of a company adds AT MOST A QUARTER OF THE TRIP'S OWN LENGTH (`voyage.delay_capped`,
//     the knob `hazard_delay_max_share` 0.25), so a trip of up to one voyage-day lands within 1.25 voyage-days and grows no second day.
//
// THE WAIT is a voyage-day and a half: the longest a trip of one voyage-day can take (1.25), and a quarter of a day for the arrivals
// beat, the sale and the page's own read. It is paid only by a run that fails: a spec goes on the moment the card stands. A red here
// is a card that never came (the message below says where she is), not the weather.
import { expect, type Locator, type Page } from '@playwright/test'
import { realMsPerVoyageDay } from '../src/lib/format/time'

/** A voyage-day in real milliseconds, at the rate the clock's authority assumes before a snapshot (the served `time_compression`). */
export const VOYAGE_DAY_MS = realMsPerVoyageDay()

/** How long a near trip may take to land: a voyage-day and a half (see the arithmetic above). */
export const LANDS_WITHIN_MS = 1.5 * VOYAGE_DAY_MS

/** The per-test timeout of a spec that waits for one landing: the wait, and five minutes for everything else
 *  (the world's first load, the buy, the send, what is read after the card, and the failure's own read of Fleets). */
export const LANDING_TEST_TIMEOUT_MS = LANDS_WITHIN_MS + 300_000

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim()

/** The places a page says where a fleet is: the Trade status line (PR #600), a fleet's row (Fleets, the desk's
 *  picker), the desk's fleet strip, the queue's passage line. */
const VOYAGE_WORDS = ['trade-status', 'fleet-task', 'fleet-strip', 'queue-passage'] as const

/** What THIS page says about the voyage, as it stands now: every line that names where she is, or that it has none. */
export async function voyageWords(page: Page): Promise<string> {
  const said: string[] = []
  for (const id of VOYAGE_WORDS) {
    const texts = await page.getByTestId(id).allInnerTexts().catch(() => [] as string[])
    for (const t of texts) if (oneLine(t)) said.push(`${id} ${JSON.stringify(oneLine(t))}`)
  }
  return said.length ? said.join('; ') : 'nothing (this page has no line about a voyage)'
}

/** WAIT FOR THE ARRIVAL CARD, up to LANDS_WITHIN_MS, and return it. When it does not come, the failure says what the
 *  page said about the voyage at that moment, and what the Fleets page says (it is opened for that: the test has failed). */
export async function arrivalCard(page: Page, where: string): Promise<Locator> {
  const card = page.getByTestId('arrival-card')
  const began = Date.now()
  let failed: unknown = null
  try {
    await expect(card).toBeVisible({ timeout: LANDS_WITHIN_MS })
  } catch (e) {
    failed = e
  }
  if (failed === null) return card

  const waited = Math.round((Date.now() - began) / 1000)
  const here = await voyageWords(page).catch((e: unknown) => `(not read: ${String(e)})`)
  let fleets: string
  try {
    await page.goto('fleets')
    const rows = page.getByTestId('fleet-card')
    await expect(rows.first()).toBeVisible({ timeout: 30_000 })
    fleets = (await rows.allInnerTexts()).map((t) => JSON.stringify(oneLine(t))).join('; ')
  } catch (e) {
    fleets = `(the Fleets page did not answer: ${oneLine(String(e)).slice(0, 200)})`
  }
  throw new Error(
    `${where}: no arrival card ${waited} s after the wait began (the bound is ${LANDS_WITHIN_MS / 1000} s, a voyage-day and a half; ` +
      `tests/arrivalWait.fixture.ts). The page said: ${here}. Fleets says: ${fleets}. ` +
      `A fleet still "to" a harbour is the sea's delay (three on one hop); a fleet lying in port is a card that never came.\n` +
      oneLine(String(failed)).slice(0, 400),
  )
}
