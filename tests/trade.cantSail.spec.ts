// A FLEET THAT CANNOT SAIL IS TOLD SO WHERE BUY & SELL WAS (owner row 402; docs/design/gameplay-2026-12-07/player-run.md problem 3).
// The play test: seven Buy & sell presses in a row bought the cargo and the sail was refused ("Gaivota: Crew 7 / 8"), the purse 20,366 -> 33.
// The server now refuses such a plan whole (cmd.issue_lines, 0555: proof 255); and Trade no longer offers the trip to a docked fleet that
// is not fit: the reason and its one press ("Hire crew 100") stand where the trip's press was. It names issue_lines so CI's rule S selects
// it whenever a migration re-defines it.
//
// The world is the shipped image with a trigger that founds the house one man short (the patch of tests/worldImage.fixture.ts).

import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { pressFirstPricedCard } from './deskMap.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { sailFix } from '../src/domain/fleet'
import { hiddenAtLaunch } from './launchList.fixture'

test.use({ locale: 'en-US' })

const ship = (crew: number, durability = 100, is_flagship = true) => ({ is_flagship, durability, crew, crew_required: 8 })

test('sailFix reads the server fitness rule off the served ships: crew first, then the flagship; only for a docked fleet', () => {
  expect(sailFix({ status: 'DOCKED', ships: [ship(8)] })).toBeNull()
  expect(sailFix({ status: 'DOCKED', ships: [ship(7), ship(20, 100, false)] })).toEqual({ code: 'E_CREW_SHORT', fix: 'hire', have: 7, need: 8 })
  expect(sailFix({ status: 'DOCKED', ships: [ship(7), ship(6, 100, false)] })).toEqual({ code: 'E_CREW_SHORT', fix: 'hire', have: 13, need: 16 })
  expect(sailFix({ status: 'DOCKED', ships: [ship(8, 0)] })).toEqual({ code: 'E_FLAGSHIP_DISABLED', fix: 'repair' })
  expect(sailFix({ status: 'DOCKED', ships: [ship(7, 0)] })?.code).toBe('E_CREW_SHORT')
  expect(sailFix({ status: 'SAILING', ships: [ship(7)] })).toBeNull()
  expect(sailFix({ status: 'DOCKED', ships: [] })).toBeNull()
  expect(sailFix(null)).toBeNull()
})

function oneManShort(): Promise<Buffer> {
  return patchedWorldImage('one-man-short', async (pg) => {
    await pg.exec(`
      create function public.spec_one_man_short() returns trigger
      language plpgsql security definer set search_path = public, pg_temp as $$
      begin
        if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
        update public.ships s set crew = c.crew_required - 1 from public.ship_classes c where c.id = s.class_id and s.id = new.id;
        return null;
      end $$;
      create trigger spec_one_man_short after insert on public.ships
        for each row when (new.is_flagship) execute function public.spec_one_man_short();
    `)
  })
}

async function openTrade(page: Page) {
  await page.goto('command')
  await ready(page)
  const face = page.getByTestId('desk-trade')
  await expect(face).toBeVisible()
  return face
}

for (const size of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const) {
  test(`at ${size.width}px: one man short, the bill says "Crew 7 / 8" and offers Hire crew where Buy & sell was; hired, Buy & sell is back and she sails`, async ({ page, request, baseURL }) => {
    hiddenAtLaunch('answers')  // the bill's trip and its Buy & sell are hidden at launch (UX plan s.7 Trade); the Send tray offers the hire (tests/ux.leg4.send.spec.ts S2)
    test.setTimeout(480_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`)
    await page.setViewportSize(size)
    await serveWorldImage(page, await oneManShort())
    const face = await openTrade(page)
    await pressFirstPricedCard(face)
    const bill = page.getByTestId('good-detail')

    // the reason and the one press, where the trip's press was; the trip is not offered
    const cant = bill.getByTestId('trade-cant-sail')
    await expect(cant).toBeVisible({ timeout: 60_000 })
    await expect(cant).toHaveAttribute('data-code', 'E_CREW_SHORT')
    await expect(cant.getByTestId('trade-cant-sail-why')).toHaveText('Crew 7 / 8')
    await expect(bill.getByTestId('trade-act')).toHaveCount(0)
    const fix = cant.getByTestId('corp-fix')
    await expect(fix).toHaveAttribute('data-fix', 'hire', { timeout: 60_000 })
    await expect(fix).toHaveText(/^Hire crew \d/, { timeout: 60_000 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

    // one press mends it: the purse pays the hire, the trip's press returns, and it sails
    const purse = async () => Number((await page.getByTestId('purse').innerText()).replace(/[^0-9]/g, ''))
    const had = await purse()
    const hire = Number((await fix.innerText()).replace(/[^0-9]/g, ''))
    expect(hire, 'the hire has a price').toBeGreaterThan(0)
    await fix.click()
    await expect(cant).toHaveCount(0, { timeout: 60_000 })
    await expect.poll(purse, { message: 'the purse paid the hire', timeout: 60_000 }).toBe(had - hire)
    const act = bill.getByTestId('trade-act')
    await expect(act).toHaveAttribute('data-act', /^(buy-sell|sail-buy)$/, { timeout: 60_000 })
    if ((await act.getAttribute('data-act')) === 'buy-sell') {
      // THE TRIP WAS PRICED BEFORE THE HIRE (2026-12-07). The card's units are the server's, sized to her whole purse when the card was
      // read (40,000), and which good stands first and at what price moves with the world's clock: a load of 35,000 leaves the hire's
      // 100, a load of 39,935 does not, and the press then truthfully says "No money" (useTripGo: the served cost against her purse)
      // for as long as the plan stands. 3 of 40 local runs met that, at either width, on an idle machine. So both are read: where the purse no
      // longer covers the load, the press says so and one unit less (the stepper, a player's own press) brings Buy & sell back.
      await expect(act).toHaveText(/^(Buy & sell|No money)$/, { timeout: 60_000 })
      const qty = bill.getByTestId('trade-tray-qty')
      const cost = bill.getByTestId('good-detail-total')
      for (let less = 0; (await act.innerText()) === 'No money'; less++) {
        expect(less, 'the hire cost 100 and five units less did not free it').toBeLessThan(5)
        await expect(page.getByTestId('trade-why'), 'No money is said without its reason').toBeVisible()
        const was = await cost.innerText()
        console.log(`at ${size.width}: her purse of ${had - hire} no longer covers the load (${was.replace(/\s+/g, ' ')}); one unit less`)
        await qty.locator('button').first().click()
        // the board prices the smaller load (the last board stands until it answers), and the press is judged on that
        await expect.poll(() => cost.innerText(), { message: 'the smaller load was not priced', timeout: 60_000 }).not.toBe(was)
        await expect(act).toHaveText(/^(Buy & sell|No money)$/, { timeout: 60_000 })
      }
      await expect(act).toHaveText('Buy & sell', { timeout: 60_000 })
      await expect(act).toBeEnabled({ timeout: 60_000 })
      const toast = page.getByTestId('trade-toast').filter({ hasText: /^Sailing to/ }).waitFor({ state: 'visible', timeout: 60_000 })
      await act.click()
      await toast
      await expect(page.getByTestId('trade-tray-refusal')).toHaveCount(0)
    }
  })
}
