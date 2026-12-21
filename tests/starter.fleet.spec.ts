import { test, expect, type Page } from '@playwright/test'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import { reachable, ready } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { clearBackend, cmdBuyStarterFleet, createLocalBackend, setBackend, worldFleets, worldLedger, worldPlayer, worldStarterFleet } from '../src/lib/rpc'
import { headline } from '../src/features/ledger/headline'
import { shown } from '../src/app/launchList'

// ═════════════════════════════════════════════════════════════════════════════════════
// THE STARTER FLEET (migration 0556; owner row 403, "Growth = Fast start"): "New fleet · Barca · 8 crew · 25,000 · Buy"
// ═════════════════════════════════════════════════════════════════════════════════════
//
// The play test of 2026-12-07 (problem 4): the second ship cost most of a first purse, joined the first fleet with no crew and made
// it slower. The owner: a starter Barca for coin alone, about 25,000, launched with crew, as a fleet of her own.
//
//   THE SEAM (no browser): the read and the door through the client's one RPC layer, on the built world. Dark, as shipped: {on: false}
//     and E_NOT_IN_USE. Lit: the offer is open at 25,000; the buy takes exactly 25,000 from a founding purse (40,000) and the company
//     keeps TWO fleets, the new one docked at Lisbon with one Barca crewed to sail; the offer is then shut and a second press refused.
//   THE FACE, at 390×844 and 1440×900 (a copy of the shipped world with the switch lit): the offer stands on FLEETS and NOWHERE ELSE
//     (UX plan B8: HQ's desk and the Yard no longer draw it). It says "New fleet", "Barca · n crew", "25,000" and "Buy"; no word
//     under 13 px, no control under 44 px, nothing sideways. Two presses buy (Buy, then Confirm): the row says "<name> ready" and the
//     Fleets page lists two fleets, the new one with her crew.
//   DARK, as shipped: no face draws the row.
// The server half: proof 259 and the migration's own self-assert.

const LIT = `update public.world_config set value = 'true'::jsonb where key = 'starter_fleet_enabled'`

test.describe('the seam', () => {
  let db: LocalDb
  let lis: string

  test.beforeAll(async () => {
    test.setTimeout(360_000)
    db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
    setBackend(createLocalBackend(db))
    await db.callAs(`select cmd.found_house('Casa Rapida', 'PRT') as result`)
    lis = await db.callAs<string>(`select p.id::text as result from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR'`)
  })

  test.afterAll(async () => {
    clearBackend()
    await db?.close()
  })

  async function purse(): Promise<number> {
    const r = await worldPlayer()
    expect(r.ok).toBe(true)
    return r.ok && r.value.player ? r.value.player.ducats : -1
  }

  test('dark, as shipped: the read says off and the door refuses and takes nothing', async () => {
    const offer = await worldStarterFleet(lis)
    expect(offer.ok && offer.value).toEqual({ on: false })
    const before = await purse()
    const buy = await cmdBuyStarterFleet(lis)
    expect(!buy.ok && buy.refusal.code).toBe('E_NOT_IN_USE')
    expect(await purse()).toBe(before)
    const fleets = await worldFleets()
    expect(fleets.ok && fleets.value.length).toBe(1)
  })

  test('lit: 25,000 buys a second fleet, crewed and docked; once', async () => {
    await db.callAs(`with lit as (${LIT} returning 1) select count(*)::int as result from lit`)
    const offer = await worldStarterFleet(lis)
    expect(offer.ok && offer.value).toMatchObject({ on: true, open: true, why: null, price: 25000, class: 'barca', name: 'Barca' })
    const crew = offer.ok && offer.value.on ? offer.value.crew : 0
    expect(crew).toBeGreaterThan(0)

    const before = await purse()
    expect(before, 'a founding purse covers the starter fleet').toBeGreaterThanOrEqual(25000)
    const buy = await cmdBuyStarterFleet(lis)
    expect(buy.ok && buy.value).toMatchObject({ ok: true, class: 'barca', port: 'LIS', price: 25000, crew, purse: before - 25000 })
    expect(await purse()).toBe(before - 25000)

    const fleets = await worldFleets()
    expect(fleets.ok).toBe(true)
    if (!fleets.ok || !buy.ok) return
    expect(fleets.value).toHaveLength(2)
    const fresh = fleets.value.find((f) => f.id === buy.value.fleet_id)!
    expect(fresh).toMatchObject({ name: buy.value.fleet, port: 'LIS' })
    expect(fresh.ships).toHaveLength(1)
    expect(fresh.ships[0]).toMatchObject({ class_code: 'barca', crew, crew_required: crew })
    expect(fresh.totals?.short_crew ?? []).toEqual([])
    // the first fleet is as it was: one ship, not two
    expect(fleets.value.find((f) => f.id !== buy.value.fleet_id)!.ships).toHaveLength(1)

    // once: the offer is shut with its reason, and the door refuses and takes nothing
    const after = await worldStarterFleet(lis)
    expect(after.ok && after.value).toMatchObject({ on: true, open: false, why: 'E_STARTER_TAKEN' })
    const again = await cmdBuyStarterFleet(lis)
    expect(!again.ok && again.refusal.code).toBe('E_STARTER_TAKEN')
    expect(await purse()).toBe(before - 25000)

    // the book carries it, in words
    const ledger = await worldLedger(null, 50)
    const event = ledger.ok ? ledger.value.events.find((e) => e.kind === 'FLEET_BOUGHT') : undefined
    expect(event, 'the ledger carries the buy').toBeTruthy()
    expect(headline(event as never, (code) => code)).toMatch(new RegExp(`^Fleet ${buy.value.fleet} bought, 25,000`))
  })
})

// ── THE FACES ────────────────────────────────────────────────────────────────────────

function lit(): Promise<Buffer> {
  return patchedWorldImage('starter-fleet-lit', async (pg) => {
    await pg.exec(LIT)
  })
}

/** The owner's laws on the row: no word under 13 px, no control under 44 px, nothing off the glass, nothing sideways. */
async function laws(page: Page, width: number, what: string) {
  const row = page.getByTestId('starter-fleet').first()
  const small = await row.evaluate((el) =>
    [...el.querySelectorAll('*')]
      .filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && (c.textContent ?? '').trim() !== ''))
      .map((n) => ({ text: (n.textContent ?? '').trim(), px: parseFloat(getComputedStyle(n).fontSize) }))
      .filter((x) => x.px < 13),
  )
  expect(small, `${what}: a word under 13 px: ${JSON.stringify(small)}`).toEqual([])
  const buy = await row.getByTestId('starter-fleet-buy').boundingBox()
  expect(buy!.height, `${what}: the Buy press is under 44 px`).toBeGreaterThanOrEqual(44)
  expect(buy!.width, `${what}: the Buy press is under 44 px`).toBeGreaterThanOrEqual(44)
  const box = await row.boundingBox()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width, `${what}: the row runs off the glass`).toBeLessThanOrEqual(width + 0.5)
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(over, `${what} scrolls sideways by ${over} px`).toBeLessThanOrEqual(0)
}

async function openYard(page: Page) {
  await page.goto('city?place=port')
  await ready(page)
  await page.getByTestId('city-port-yard').click({ timeout: 60_000 })
  await expect(page.getByTestId('port-yard')).toBeVisible({ timeout: 60_000 })
  return page.getByTestId('port-yard')
}

for (const glass of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test.describe(`the starter fleet at ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass })

    test('dark, as shipped: Fleets, HQ and the Yard draw no starter fleet', async ({ page, request, baseURL }) => {
      test.setTimeout(300_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await page.goto('fleets')
      await ready(page)
      await expect(page.getByTestId('fleet-card').first()).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('starter-fleet')).toHaveCount(0)
      await page.goto('city')
      await ready(page)
      await expect(page.getByTestId('hq-route-row').first()).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('starter-fleet')).toHaveCount(0)
      // the Yard is behind HQ's plates (src/app/launchList.ts `plates`): hidden, its address opens HQ itself, so it is looked at only
      // while the plates are shown
      if (shown('plates')) {
        const yard = await openYard(page)
        await expect(yard.getByTestId('yard-now')).toBeVisible({ timeout: 60_000 })
        await expect(page.getByTestId('starter-fleet')).toHaveCount(0)
      }
    })

    test('lit: the offer is on Fleets and nowhere else; two presses buy her, crewed, in a fleet of her own', async ({ page, request, baseURL }, info) => {
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await serveWorldImage(page, await lit())

      // NOT on HQ's desk (it stood under her fleets until UX plan B8)
      await page.goto('city')
      await ready(page)
      await expect(page.getByTestId('hq-route-row').first()).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('starter-fleet')).toHaveCount(0)
      // NOT at the top of the Yard (it stood there too)
      // the Yard is behind HQ's plates (src/app/launchList.ts `plates`): hidden, its address opens HQ itself, so it is looked at only
      // while the plates are shown
      if (shown('plates')) {
        const yard = await openYard(page)
        await expect(yard.getByTestId('yard-now')).toBeVisible({ timeout: 60_000 })
        await expect(page.getByTestId('starter-fleet')).toHaveCount(0)
      }

      // FLEETS: the one door, after her rows
      await page.goto('fleets')
      await ready(page)
      await expect(page.getByTestId('fleet-card').first()).toBeVisible({ timeout: 60_000 })
      const row = page.getByTestId('starter-fleet')
      await expect(row).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('starter-fleet')).toHaveCount(1)
      await expect(row).toContainText('New fleet')
      await expect(row.getByTestId('starter-fleet-price')).toContainText('25,000')
      const buy = row.getByTestId('starter-fleet-buy')
      await expect(buy).toHaveText('Buy')
      await expect(row.getByTestId('starter-fleet-hull')).toHaveText(/^Barca · \d+ crew$/)
      await laws(page, glass.width, 'Fleets')
      await page.screenshot({ path: info.outputPath('1-fleets.png') })

      // two presses spend the money: the first arms it and buys nothing
      await buy.click()
      await expect(buy).toHaveAttribute('data-armed', 'true')
      await expect(buy).toHaveText('Confirm')
      await expect(row.getByTestId('starter-fleet-bought')).toHaveCount(0)
      await buy.click()
      const done = row.getByTestId('starter-fleet-bought')
      await expect(done).toBeVisible({ timeout: 60_000 })
      await expect(done).toHaveText(/^\S+ ready$/)
      const name = (await done.getAttribute('data-fleet')) ?? ''
      expect(name.length).toBeGreaterThanOrEqual(3)
      await expect(row.getByTestId('starter-fleet-buy')).toHaveCount(0)
      await expect(page.locator('body')).not.toContainText('E_')
      // the purse falls by the price: a founding 40,000 is 15,000
      await expect.poll(async () => Number(((await page.getByTestId('purse').first().textContent()) ?? '').replace(/[^\d]/g, '')), { timeout: 60_000 }).toBe(15_000)
      // her new row stands among the rows, by its name
      await expect(page.getByTestId('fleet-card')).toHaveCount(2, { timeout: 60_000 })
      await expect(page.getByTestId('fleets-list')).toContainText(name)
      await page.screenshot({ path: info.outputPath('2-bought.png') })

      // and no door offers it again: Fleets read afresh, HQ
      await page.goto('fleets')
      await ready(page)
      await expect(page.getByTestId('fleet-card')).toHaveCount(2, { timeout: 60_000 })
      await expect(page.getByTestId('starter-fleet')).toHaveCount(0)
      await page.goto('city')
      await ready(page)
      await expect(page.getByTestId('hq-route-row').first()).toBeVisible({ timeout: 60_000 })
      await expect(page.getByTestId('starter-fleet')).toHaveCount(0)
    })
  })
}
