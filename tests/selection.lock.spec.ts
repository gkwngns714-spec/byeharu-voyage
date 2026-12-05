import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { openHqPlace } from './desk.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A PRESS AFTER A TEXT SELECTION MUST ACT — the owner, 2026-09-14, desktop Chrome:
//   "when i drag to copy paste multiple words, i can't seem to press anything else."
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// WHAT WAS FOUND, measured on the built app before the fix (docs/DEV_LOG.md, 2026-09-14). A mouse
// selection over the trade board, a tray, the Menu tray, the chart, the Codex, Command, Fleets,
// History, Rank and Profile — twenty-three drags in Chromium and six on the live site in the
// owner's own Chrome — never stopped a press. ONE thing did, deterministically: a drag INSIDE the
// port field (the natural place to copy a harbour's name). Its focus empties the field and stands
// ten harbour chips under it IN FLOW, so the whole board drops (the first live buy cell from
// y=330 to y=434 at 1545 px). The next press anywhere lands on that lowered board: its MOUSEDOWN
// blurs the field, the field's blur exit unmounted the chips, the board jumped back up 104 px, and
// the MOUSEUP landed on something else — Chrome fires no click across two elements, and the press
// opened nothing. One dead press per visit to the field, each time.
//
// The fix is in `src/live/PortField.tsx` (moved from features/port/ 2026-09-30) and it is one decision: the picker folds on a
// pick, on Escape, or AFTER a press has landed outside it (`click`) — never on a blur, which is a
// mousedown-time signal. These proofs press where the control STANDS at the moment of the press,
// exactly as a hand does, and require the press to have acted.

const DESKTOP = { width: 1545, height: 900 }
test.use({ viewport: DESKTOP })

/** A person's drag: down, a first small move, the sweep, up. */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 5, from.y + 1, { steps: 3 })
  await page.mouse.move(to.x, to.y, { steps: 12 })
  await page.mouse.up()
  await page.waitForTimeout(100)
}

/** Press a control at the centre of where it stands NOW — `locator.click()` would scroll and
 *  re-measure, which is not what a hand does after the board has moved. */
async function pressWhereItStands(page: Page, target: import('@playwright/test').Locator) {
  const box = await target.boundingBox()
  expect(box, 'the control to press has no box').not.toBeNull()
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2)
  await page.waitForTimeout(400)
}

function up() {
  return async ({ request, baseURL }: { request: { get: (url: string) => Promise<{ ok(): boolean }> }; baseURL?: string }) => {
    test.setTimeout(420_000)
    test.skip(
      !(await reachable(request, baseURL ?? '')),
      `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`,
    )
  }
}

test.beforeEach(up())

// PORT went under COMMAND on 2026-10-18 (docs/COMMAND_DESK.md D8): this port-field-over-the-board test went with PORT's field. The City face draws
// no field above its board, so the board cannot drop under a press; PortField's fold-on-click rule is unchanged
// and the route editor's field is pressed in route.stopface.spec.

// PORT went under COMMAND on 2026-10-18 (docs/COMMAND_DESK.md D8): this port-field-over-the-board test went with PORT's field. The City face draws
// no field above its board, so the board cannot drop under a press; PortField's fold-on-click rule is unchanged
// and the route editor's field is pressed in route.stopface.spec.

// PORT went under COMMAND on 2026-10-18 (docs/COMMAND_DESK.md D8): this port-field-over-the-board test went with PORT's field. The City face draws
// no field above its board, so the board cannot drop under a press; PortField's fold-on-click rule is unchanged
// and the route editor's field is pressed in route.stopface.spec.

// THE BOARD IS HQ's MARKET (renewal slice 3, 2026-12-05: the Office's City face is gone): its goods are the rows a sweep crosses.
test('HQ Market: a selection swept across the goods, ending on the nav bar, then a nav press — it acts', async ({ page }) => {
  await page.goto('command')
  await ready(page)
  await openHqPlace(page, 'market')
  await page.getByTestId('trade-good').nth(0).scrollIntoViewIfNeeded()
  const first = await page.getByTestId('trade-good').nth(0).boundingBox()
  const nav = await page.getByTestId('nav-bar').boundingBox()
  await drag(page, { x: first!.x + 4, y: first!.y + 10 }, { x: nav!.x + 300, y: nav!.y + 20 })
  const selected = await page.evaluate(() => (document.getSelection()?.toString() ?? '').trim())
  expect(selected.length, 'the sweep selected nothing — this proof measured no selection').toBeGreaterThan(20)

  // The bar has no Command cell since 2026-10-31 (owner: "i told you to remove the command tab");
  // this proof needs only SOME nav press after a selection — Map is the destination beside it.
  await pressWhereItStands(page, page.getByTestId('nav-cell-/map'))
  expect(new URL(page.url()).pathname, 'the nav press after a selection did not route').toMatch(/\/map$/)
})
