import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { openHqPlace, tradeOnDesk } from './desk.fixture'
import { buyHere } from './deskMap.fixture'
import { SECOND_FLEET, serveTwoFleets } from './twoFleets.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { shown } from '../src/app/launchList'
import { hiddenAtLaunch } from './launchList.fixture'
import { goodActions } from '../src/live/goodActions'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// OWNER ROW 406, LEG 2 "CARGO": THE CARGO TAB AND THE ONE GOOD PANEL (docs/design/ux-convenience-2026-12-07/PLAN.md)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// On the shipped world with a second fleet in her home port (tests/twoFleets.fixture.ts), on a phone (390×844) and a desk (1440×900):
//   C1  THE TAB: the bar is HQ · Trade · Cargo · Fleets · Map · Menu (the rail adds You · Stats); Cargo's screen says the cell's word.
//   C2  WORTH: coin, cargo, storage, ships and their sum; the sum is the four figures added (a figure against itself).
//   C3  ONE BLOCK A PLACE: each fleet with where she lies and her room; a good bought on Trade stands in her block with its units.
//   C4  A GOOD OPENS THE ONE PANEL: it slides in at the window's right edge, the page under it does not move, and it carries the
//       four actions in order: Sell, Move, Prices, Info.
//   C5  MOVE LISTS WHERE IT CAN GO NOW: this city's Storage and the other fleet in port, each with its room; the room after the move
//       is drawn for both sides; "Move 2 units" moves two to the other fleet at once (cmd.move_cargo), and the blocks say so.
//   C6  FLEET TO STORAGE through the same panel (STORE): the city's Storage block appears with the unit.
//   C7  BY GOOD: one block for the good, a row each place it lies (two fleets and the Storage), the units adding to what was bought.
//   C8  A STORED LINE SELLS from the same panel (cmd.sell_stored); Prices and Info are its other two actions.
//   C9  THE LAWS: nothing scrolls sideways, no text under 13 px, no "—" on the tab or in the panel.
//   L1  LAND IS IN THE MENU ON A PHONE (its own cell on the rail), and wears a dot while a collect waits; with nothing waiting, no dot.
//   D1  THE DOORS: HQ's Storage bar and Production's Storage and Cargo columns open the Cargo tab.
// Nothing here compares a price with a number: only words, boxes, order, counts she chose, and a figure with itself.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

const GOOD = 'silk-cloth'
// the shots stand under test-results (emptied by the next run); SHOT_DIR keeps a copy elsewhere
const SHOTS = process.env.SHOT_DIR ?? 'test-results/ux-leg2-cargo'

const figure = async (page: Page, id: string) => Number(await page.getByTestId(`cargo-worth-${id}`).getAttribute('data-figure'))
const noSideways = async (page: Page, where: string) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${where}: the page scrolls sideways`).toBe(true)

/** Every drawn text under `sel` is at least 13 px, and none is the placeholder dash. */
async function laws(page: Page, sel: string, where: string) {
  const bad = await page.evaluate((s) => {
    const out: string[] = []
    for (const root of document.querySelectorAll<HTMLElement>(s)) {
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const text = (n.textContent ?? '').trim()
        const el = n.parentElement
        if (!text || !el) continue
        const r = el.getBoundingClientRect()
        if (r.width === 0 || r.height === 0) continue
        const px = parseFloat(getComputedStyle(el).fontSize)
        if (px < 13) out.push(`"${text}" is ${px}px`)
        if (text === '—') out.push('a placeholder dash')
      }
      if (root.scrollWidth > root.clientWidth + 1) out.push(`${s} scrolls sideways (${root.scrollWidth} > ${root.clientWidth})`)
    }
    return out
  }, sel)
  expect(bad, `${where}: ${bad.join('; ')}`).toEqual([])
}

async function buyAtHq(page: Page, n: number) {
  // HQ's Market is behind the plates (src/app/launchList.ts `plates`): hidden, its address opens HQ itself, and the good is bought
  // where a player buys it, on Trade (the basket)
  if (!shown('plates')) {
    await page.goto('command')
    await ready(page)
    await buyHere(page, GOOD, n)
    return
  }
  await page.goto('city')
  await ready(page)
  await openHqPlace(page, 'market')
  const card = page.locator(`[data-testid="trade-good"][data-good="${GOOD}"]`)
  await expect(card).toBeVisible({ timeout: 60_000 })
  await card.getByRole('button').filter({ hasText: /^buy/i }).first().click()
  await tradeOnDesk(page, n)
  await page.goBack()
  await expect(page.getByTestId('good-detail')).toHaveCount(0, { timeout: 30_000 })
}

/** The Land lit. `waits`: her party is made at the founding with three units come home and not collected (a trigger on the founding
 *  flagship, as tests/twoFleets.fixture.ts makes the second fleet: there is no player in the image to give a party to). */
const landLit = (waits: boolean) =>
  patchedWorldImage(waits ? 'cargo-land-waits' : 'cargo-land-lit', async (pg) => {
    await pg.exec(`update public.world_config set value = 'true'::jsonb where key = 'land_enabled'`)
    if (!waits) return
    await pg.exec(`
      create function public.spec_land_waits() returns trigger
      language plpgsql security definer set search_path = public, pg_temp as $$
      begin
        if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
        insert into public.land_parties (player_id, port_id, waiting, waiting_good)
        select new.player_id, f.port_id, 3, (select g.id from public.goods g order by g.code limit 1)
          from public.fleets f where f.id = new.fleet_id
        on conflict do nothing;
        return null;
      end $$;
      create trigger spec_land_waits after insert on public.ships
        for each row when (new.is_flagship) execute function public.spec_land_waits();`)
  })

// B8: a fleet AT SEA sells nothing and moves nothing, so her good's tray offers Prices only; in port, and in a Storage, all four
test('the good tray offers Prices only on a fleet at sea, and Sell, Move, Prices, Info in port', () => {
  expect(goodActions(true)).toEqual(['prices'])
  expect(goodActions(false)).toEqual(['sell', 'move', 'prices', 'info'])
})

const count = async (page: Page, sel: string) => Number(await page.locator(sel).first().getAttribute('data-units'))

for (const size of SIZES) {
  const phone = size.width < 1024
  test.describe(`Leg 2, Cargo at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, locale: 'en-US' })

    test('the tab, Worth, a block a place, the one good panel: move, store, sell', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveTwoFleets(page)
      await buyAtHq(page, 5)

      // C1: the bar, and the screen's word
      // a cell's word, without the count a "needs you" badge draws on its glyph (0567, app/NavBar.tsx): '2 Fleets' reads Fleets
      const labels = (await page.getByTestId('nav-bar').locator('a, button').allInnerTexts()).map((l) => l.trim().replace(/^\d+\+?\s*/, ''))
      // THE LAUNCH LIST (owner row 410, src/app/launchList.ts): the five screens and the Menu on the phone and the rail alike
      expect(labels).toEqual(['HQ', 'Trade', 'Cargo', 'Fleets', 'Map', 'Menu'])
      await page.getByTestId('nav-cell-/cargo').click()
      const tab = page.getByTestId('cargo')
      await expect(tab).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('nav-cell-/cargo')).toHaveAttribute('aria-current', 'page')
      await expect(page.getByTestId('page-title')).toHaveText('Cargo')

      // C2: Worth is its four parts added
      await expect(page.getByTestId('cargo-worth-total')).toBeVisible({ timeout: 60_000 })
      const parts = await Promise.all(['coin', 'cargo', 'storage', 'ships'].map((id) => figure(page, id)))
      const total = await figure(page, 'total')
      expect(Math.abs(total - parts.reduce((a, b) => a + b, 0)), `Worth ${total} is not ${parts.join(' + ')}`).toBeLessThanOrEqual(2)
      expect(parts[1], 'the cargo bought has no worth').toBeGreaterThan(0)
      expect(parts[3], 'her ships have no worth').toBeGreaterThan(0)
      await expect(page.getByTestId('cargo-worth')).toContainText(/Coin[\s\S]*Cargo[\s\S]*Storage[\s\S]*Ships[\s\S]*Worth/)

      // C3: a block a fleet, where she lies, her room, the good bought
      const fleets = page.getByTestId('cargo-fleet')
      await expect(fleets).toHaveCount(2)
      const second = fleets.filter({ hasText: SECOND_FLEET })
      const first = fleets.filter({ hasNotText: SECOND_FLEET })
      await expect(first.getByTestId('cargo-where')).toHaveText('Lisbon')
      await expect(second.getByTestId('cargo-where')).toHaveText('Lisbon')
      await expect(first.getByTestId('cargo-room')).toContainText(/\d+ \/ \d+\s*tons?/)
      const line = first.locator(`[data-testid="cargo-line"][data-good="${GOOD}"]`)
      await expect(line).toHaveAttribute('data-units', '5')
      await expect(line).toContainText(/5 units · paid \d/)
      await expect(second.getByTestId('cargo-line')).toHaveCount(0)
      // B8: no sort chips; and no home is guessed: with the Land dark no read names her home city, so no empty Storage is added
      // (tests/cargo.bringHome.spec.ts lights the Land and expects her empty home Storage listed)
      await expect(page.getByTestId('cargo-storage')).toHaveCount(0)
      await expect(page.getByTestId('cargo-sort')).toHaveCount(0)
      await laws(page, '[data-testid="cargo"]', 'the Cargo tab')
      await noSideways(page, 'the Cargo tab')
      await page.screenshot({ path: `${SHOTS}/${size.width}-1-by-place.png` })

      // C4: the one panel, at the right edge; the page does not move; the four actions
      const boxes = () => page.getByTestId('cargo-fleet').evaluateAll((es) => es.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width)] }))
      // the line is brought onto the glass first (2026-12-11: the quest bar, #983, takes 44 px off the page, so the line stands at the
      // fold at 390×844 and the click's own scroll-into-view moved the blocks 22 px; the page itself moves nothing)
      await line.scrollIntoViewIfNeeded()
      const before = await boxes()
      await line.click()
      const panel = page.getByTestId('good-panel')
      await expect(panel).toBeVisible()
      await expect(panel).toHaveAttribute('data-tray-mode', 'side')
      await page.waitForTimeout(600)
      const box = (await panel.boundingBox())!
      expect(Math.round(box.x + box.width), 'the panel does not stand at the right edge').toBe(size.width)
      expect(await boxes(), 'opening a good moved the blocks').toEqual(before)
      expect((await panel.getByTestId('good-actions').locator('button').allInnerTexts()).map((s) => s.trim())).toEqual(['Sell', 'Move', 'Prices', 'Info'])
      await expect(panel.getByTestId('good-action-move')).toHaveAttribute('aria-pressed', 'true')

      // C5: where it can go now, the room after, and the move to the other fleet
      const to = panel.getByTestId('good-move-to')
      await expect(to.locator('[data-choice]')).toHaveCount(2, { timeout: 60_000 })
      await expect(to).toContainText('Lisbon storage')
      await expect(to).toContainText(SECOND_FLEET)
      await expect(to).toContainText(/\d+\s*tons? free/)
      await to.locator('[data-choice]').filter({ hasText: SECOND_FLEET }).click()
      const qty = panel.getByTestId('storage-qty').getByTestId('stepper-figure')
      await qty.fill('2')
      await qty.press('Enter')
      const act = panel.getByTestId('storage-act')
      await expect(act).toHaveText('Move 2 units')
      await expect(panel.getByTestId('good-move-taker')).toContainText(new RegExp(`${SECOND_FLEET} after`))
      await expect(panel.getByTestId('good-move-taker')).toContainText(/\d+ \/ \d+\s*tons?/)
      await expect(panel.getByTestId('good-move-giver')).toContainText(/after/)
      await laws(page, '[data-testid="good-panel"]', 'the Move panel')
      await page.screenshot({ path: `${SHOTS}/${size.width}-2-move.png` })
      await expect(act).toBeEnabled()
      await act.click()
      await expect(panel).toHaveCount(0, { timeout: 60_000 })
      await expect(second.locator(`[data-testid="cargo-line"][data-good="${GOOD}"]`)).toHaveAttribute('data-units', '2', { timeout: 60_000 })
      await expect(line).toHaveAttribute('data-units', '3', { timeout: 60_000 })

      // C6: one unit to this city's Storage (STORE), through the same panel
      await line.click()
      await expect(panel).toBeVisible()
      await panel.getByTestId('good-move-to').locator('[data-choice]').filter({ hasText: 'Lisbon storage' }).click()
      await qty.fill('1')
      await qty.press('Enter')
      await expect(act).toHaveText('Put 1 unit in storage', { timeout: 30_000 })
      await expect(act).toBeEnabled({ timeout: 30_000 })
      await act.click()
      await expect(panel).toHaveCount(0, { timeout: 60_000 })
      const storage = page.getByTestId('cargo-storage')
      await expect(storage).toHaveCount(1, { timeout: 60_000 })
      await expect(storage).toContainText('Lisbon storage')
      await expect(storage.locator(`[data-testid="cargo-line"][data-good="${GOOD}"]`)).toHaveAttribute('data-units', '1')
      await expect(line).toHaveAttribute('data-units', '2', { timeout: 60_000 })

      // C7: by good, a row each place, the units adding to what was bought
      await tab.getByRole('tab', { name: 'By good' }).click()
      const good = page.locator(`[data-testid="cargo-good"][data-good="${GOOD}"]`)
      await expect(good).toBeVisible()
      await expect(good.getByTestId('cargo-lie')).toHaveCount(3)
      await expect(good.getByTestId('cargo-good-total')).toContainText('5 units')
      await expect(good).toContainText(SECOND_FLEET)
      await expect(good).toContainText('Lisbon storage')
      await laws(page, '[data-testid="cargo"]', 'By good')
      await noSideways(page, 'By good')
      await page.screenshot({ path: `${SHOTS}/${size.width}-3-by-good.png` })

      // C8: the stored line sells from the same panel; Prices and Info
      await good.getByTestId('cargo-lie').filter({ hasText: 'Lisbon storage' }).click()
      await expect(panel).toBeVisible()
      await panel.getByTestId('good-action-sell').click()
      const sell = panel.getByTestId('storage-sell-act')
      await expect(sell).toHaveText('Sell 1 unit', { timeout: 30_000 })
      await expect(panel.getByTestId('storage-sell-total')).toHaveAttribute('data-total', /^\d/, { timeout: 30_000 })
      await expect(sell).toBeEnabled({ timeout: 30_000 })
      await laws(page, '[data-testid="good-panel"]', 'the Sell panel')
      await page.screenshot({ path: `${SHOTS}/${size.width}-4-sell.png` })
      await sell.click()
      await expect(panel.getByTestId('storage-sold')).toHaveAttribute('data-units', '1', { timeout: 60_000 })
      await expect(good.getByTestId('cargo-lie')).toHaveCount(2, { timeout: 60_000 })
      await expect(good.getByTestId('cargo-good-total')).toContainText('4 units')
      await panel.getByRole('button', { name: 'Close', exact: true }).click()
      await expect(panel).toHaveCount(0, { timeout: 30_000 })

      await good.getByTestId('cargo-lie').first().click()
      await expect(panel).toBeVisible()
      await panel.getByTestId('good-action-prices').click()
      await expect(panel.getByTestId('good-prices')).toContainText(/Paid each/)
      await expect(panel.getByTestId('good-prices-bid')).toContainText(/Price in Lisbon/)
      // the door to Stats > Markets, while the launch list shows Stats (src/app/launchList.ts, owner row 410)
      if (shown('stats')) await expect(panel.getByTestId('good-prices-door')).toHaveText('Markets')
      else await expect(panel.getByTestId('good-prices-door')).toHaveCount(0)
      await laws(page, '[data-testid="good-panel"]', 'the Prices panel')
      await panel.getByTestId('good-action-info').click()
      await expect(panel.getByTestId('good-info')).toContainText(/Kind[\s\S]*Units[\s\S]*Tons/)
      await laws(page, '[data-testid="good-panel"]', 'the Info panel')
      await page.screenshot({ path: `${SHOTS}/${size.width}-5-info.png` })
      await noSideways(page, 'the panel open')
      expect(await count(page, '[data-testid="good-panel-line"]')).toBeGreaterThan(0)
    })

    for (const waits of [true, false]) {
      test(`Land: in the Menu on a phone, its own cell on the rail; ${waits ? 'a dot while a collect waits' : 'no dot with nothing waiting'}`, async ({ page, request, baseURL }) => {
        hiddenAtLaunch('land')
        test.setTimeout(480_000)
        test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
        await serveWorldImage(page, await landLit(waits))
        await page.goto('command')
        await ready(page)
        const bar = page.getByTestId('nav-bar')
        const dots = waits ? 1 : 0
        if (phone) {
          await expect(bar.getByTestId('nav-cell-/land')).toHaveCount(0)
          if (waits) await expect(bar.getByTestId('nav-cell-cabin').locator('[data-nav-badge]')).toHaveCount(1, { timeout: 60_000 })
          await bar.getByTestId('nav-cell-cabin').click()
          const tile = page.getByTestId('nav-group-panel').locator('a[href$="/land"]')
          await expect(tile).toHaveText(/^(\d+\+?)?\s*Land$/) // its word, after the badge's count when one waits
          if (waits) {
            // the Land's dot is the one "needs you" badge (world.needs_me's `collect`, 0567; app/NavBar.tsx), said with its count
            await expect(tile.locator('[data-nav-badge]')).toHaveAttribute('aria-label', /needs? you/, { timeout: 60_000 })
            await page.screenshot({ path: `${SHOTS}/${size.width}-7-land-in-menu.png` })
          }
          else await expect(tile.locator('[data-nav-badge]')).toHaveCount(0)
          await tile.click()
          await expect(page.getByTestId('land')).toBeVisible({ timeout: 60_000 })
          await expect(page.getByTestId('land-party')).toBeVisible({ timeout: 90_000 })
        } else {
          await expect(bar.getByTestId('nav-cell-/land')).toBeVisible()
          if (waits) {
            await expect(bar.getByTestId('nav-cell-/land').locator('[data-nav-badge]')).toHaveCount(1, { timeout: 60_000 })
            await page.screenshot({ path: `${SHOTS}/${size.width}-7-land-on-rail.png` })
          }
          await bar.getByTestId('nav-cell-/land').click()
          await expect(page.getByTestId('land-party')).toBeVisible({ timeout: 90_000 })
          // the Land's own cell: other tabs may wear their own "needs you" (an idle fleet on Fleets), so only the Land's is counted
          await expect(bar.getByTestId('nav-cell-/land').locator('[data-nav-badge]')).toHaveCount(dots)
        }
      })
    }

    test('the doors: HQ Storage bar and Production columns open Cargo', async ({ page, request, baseURL }) => {
      hiddenAtLaunch('hqBooks', 'plates')  // HQ's Storage bar and the Production plate are hidden at launch (UX plan 2026-12-15, slice B6)
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await page.goto('city')
      await ready(page)
      const bar = page.getByTestId('corp-warehouse-door')
      await expect(bar).toBeVisible({ timeout: 120_000 })
      await bar.scrollIntoViewIfNeeded()
      expect((await bar.boundingBox())!.height, 'the Storage door is under the 44-px floor').toBeGreaterThanOrEqual(44)
      await bar.click()
      await expect(page.getByTestId('cargo')).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('cargo-worth-total')).toBeVisible({ timeout: 60_000 })

      await openHqPlace(page, 'production')
      await expect(page.getByTestId('port-production')).toBeVisible({ timeout: 60_000 })
      // one column at a time on a phone (Storage first); both columns stand on a desk
      const doors = page.getByTestId('production-cargo-door')
      await expect(doors.first()).toBeVisible({ timeout: 60_000 })
      expect(await doors.evaluateAll((es) => es.filter((e) => (e as HTMLElement).offsetParent !== null).length)).toBe(phone ? 1 : 2)
      await page.screenshot({ path: `${SHOTS}/${size.width}-6-production-doors.png` })
      await doors.first().click()
      await expect(page.getByTestId('cargo')).toBeVisible({ timeout: 60_000 })
    })
  })
}
