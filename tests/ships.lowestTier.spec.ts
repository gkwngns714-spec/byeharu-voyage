import { test, expect } from '@playwright/test'
import { openLocalDb, type LocalDb } from '../src/lib/db/localDb'
import { loadChain } from '../src/lib/db/chainSource.node.mjs'
import { builtWorldImage } from './builtWorld.fixture'
import { reachable, ready } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { clearBackend, cmdBuyStarterFleet, cmdOrderHull, createLocalBackend, setBackend, worldBuildingYard, worldFleets, worldPlayer, worldStarterFleet } from '../src/lib/rpc'
import { hiddenAtLaunch } from './launchList.fixture'

// ═════════════════════════════════════════════════════════════════════════════════════
// ONLY THE SMALLEST SHIPS ARE SOLD (migration 0585; the owner, 2026-12-21: at launch only the lowest tier ships)
// ═════════════════════════════════════════════════════════════════════════════════════
//
// ONE RULE ON THE SERVER (public.hull_shut, the knob world_config.player_hull_tier_max = 1). The client keeps no list of hulls: the
// yard's list is the server's read and the starter offer is the server's card, so what a player is shown is what the rule allows.
//
//   THE SEAM (no browser): through the client's one RPC layer, on the built world with the yard taking orders (as on production).
//     The yard's list at Lisbon is tier 1 hulls and no other. An order of a tier 2 hull is refused E_HULL_NOT_YET and takes nothing.
//     With the knob lifted to 5 the same read lists the bigger hulls and the same order is not refused by the rule.
//   THE FACE, at 390×844 and 1440×900: Fleets offers one hull, the Barca (tier 1), and names no other. On a world whose starter hull
//     is a tier 2 hull, Fleets offers nothing at all, and the door refuses it. The Yard is hidden by the launch list but its address
//     still opens it: it lists tier 1 hulls and no other.
// The server half: proof 279 and the migration's own self-assert.

const LIT = `update public.world_config set value = 'true'::jsonb where key in ('starter_fleet_enabled', 'yard_order_enabled')`
const BIG_STARTER = `update public.world_config set value = '"carabela"'::jsonb where key = 'starter_fleet_class'`

test.describe('the seam', () => {
  let db: LocalDb
  let lis: string

  test.beforeAll(async () => {
    test.setTimeout(360_000)
    db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
    setBackend(createLocalBackend(db))
    await db.callAs(`select cmd.found_house('Casa Pequena', 'PRT') as result`)
    lis = await db.callAs<string>(`select p.id::text as result from public.ports p where p.code = 'LIS' and p.kind = 'HARBOUR'`)
    await db.callAs(`with lit as (${LIT} returning 1) select count(*)::int as result from lit`)
  })

  test.afterAll(async () => {
    clearBackend()
    await db?.close()
  })

  async function purse(): Promise<number> {
    const r = await worldPlayer()
    return r.ok && r.value.player ? r.value.player.ducats : -1
  }

  test('the knob is 1, and the yard lists tier 1 hulls and no other', async () => {
    expect(await db.callAs<number>(`select public.wc_int('player_hull_tier_max') as result`)).toBe(1)
    const low = await db.callAs<number>(`select count(*)::int as result from public.hull_recipes h join public.ship_classes c on c.code = h.class_code where c.tier = 1`)
    const yard = await worldBuildingYard(lis)
    expect(yard.ok).toBe(true)
    if (!yard.ok) return
    expect(yard.value.hulls.length).toBe(low)
    expect(low).toBeGreaterThan(0)
    expect(yard.value.hulls.filter((h) => h.tier !== 1).map((h) => h.class)).toEqual([])
    expect(yard.value.hulls.map((h) => h.class)).toContain('barca')
  })

  test('the server refuses a higher tier: an order of a tier 2 hull takes nothing', async () => {
    const before = await purse()
    expect(before).toBeGreaterThan(0)
    const order = await cmdOrderHull(lis, 'carabela')
    expect(!order.ok && order.refusal.code).toBe('E_HULL_NOT_YET')
    expect(!order.ok && order.refusal.sentence).toMatch(/^The Carabela.* is not sold yet\.$/)
    expect(await purse()).toBe(before)
    const fleets = await worldFleets()
    expect(fleets.ok && fleets.value.flatMap((f) => f.ships).length).toBe(1)
    expect(await db.callAs<number>(`select count(*)::int as result from public.hull_orders`)).toBe(0)
  })

  test('a starter hull above the tier is not offered, and its door refuses', async () => {
    const barca = await worldStarterFleet(lis)
    expect(barca.ok && barca.value).toMatchObject({ on: true, open: true, class: 'barca' })
    await db.callAs(`with big as (${BIG_STARTER} returning 1) select count(*)::int as result from big`)
    const big = await worldStarterFleet(lis)
    expect(big.ok && big.value).toMatchObject({ on: true, open: false, why: 'E_HULL_NOT_YET' })
    const buy = await cmdBuyStarterFleet(lis)
    expect(!buy.ok && buy.refusal.code).toBe('E_HULL_NOT_YET')
    const fleets = await worldFleets()
    expect(fleets.ok && fleets.value.length).toBe(1)
    await db.callAs(`with back as (update public.world_config set value = '"barca"'::jsonb where key = 'starter_fleet_class' returning 1) select count(*)::int as result from back`)
  })

  test('the knob lifted to 5: the same read lists the bigger hulls, and the rule no longer refuses the order', async () => {
    await db.callAs(`with up as (update public.world_config set value = '5'::jsonb where key = 'player_hull_tier_max' returning 1) select count(*)::int as result from up`)
    const all = await db.callAs<number>(`select count(*)::int as result from public.hull_recipes`)
    const yard = await worldBuildingYard(lis)
    expect(yard.ok && yard.value.hulls.length).toBe(all)
    expect(yard.ok && yard.value.hulls.some((h) => h.tier === 5)).toBe(true)
    const order = await cmdOrderHull(lis, 'carabela')
    expect(order.ok ? 'ok' : order.refusal.code).not.toBe('E_HULL_NOT_YET')
  })
})

// ── THE FACES ────────────────────────────────────────────────────────────────────────

function lit(): Promise<Buffer> {
  return patchedWorldImage('lowest-tier-lit', async (pg) => {
    await pg.exec(LIT)
  })
}

function bigStarter(): Promise<Buffer> {
  return patchedWorldImage('lowest-tier-big-starter', async (pg) => {
    await pg.exec(LIT)
    await pg.exec(BIG_STARTER)
  })
}

/** Every hull of tier 2 to 5, by its code. Read from the build's own world. */
async function biggerHullCodes(): Promise<string[]> {
  const db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
  try {
    return await db.callAs<string[]>(`select jsonb_agg(c.code order by c.code) as result from public.ship_classes c where c.tier > 1`)
  } finally {
    await db.close()
  }
}

/** Every hull of tier 2 to 5, by the name a screen would print. Read from the build's own world. */
async function biggerHullNames(): Promise<string[]> {
  const db = await openLocalDb({ loadChain, loadImage: builtWorldImage, dataDir: 'memory://', log: () => {} })
  try {
    const names = await db.callAs<string[]>(`select jsonb_agg(c.name order by c.name) as result from public.ship_classes c where c.tier > 1`)
    return names
  } finally {
    await db.close()
  }
}

for (const glass of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  test.describe(`only the smallest ships at ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass })

    test('Fleets offers the Barca and names no bigger hull', async ({ page, request, baseURL }, info) => {
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      const bigger = await biggerHullNames()
      expect(bigger.length).toBeGreaterThan(100)
      await serveWorldImage(page, await lit())
      await page.goto('fleets')
      await ready(page)
      await expect(page.getByTestId('fleet-card').first()).toBeVisible({ timeout: 60_000 })
      const row = page.getByTestId('starter-fleet')
      await expect(row).toBeVisible({ timeout: 60_000 })
      await expect(row.getByTestId('starter-fleet-hull')).toHaveText(/^Barca · \d+ crew$/)
      const words = (await page.getByTestId('fleets').innerText()).toLowerCase()
      const named = bigger.filter((n) => new RegExp(`(^|[^a-z])${n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(words))
      expect(named, `Fleets names a hull above tier 1: ${named.join(', ')}`).toEqual([])
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(over, `Fleets scrolls sideways by ${over} px`).toBeLessThanOrEqual(0)
      await page.screenshot({ path: info.outputPath(`fleets-lowest-tier-${glass.width}.png`) })
    })

    test('the Yard, opened by its address, lists tier 1 hulls and no other', async ({ page, request, baseURL }, info) => {
      hiddenAtLaunch('plates') // the Port place is behind HQ's plates, hidden at launch: hidden, its address opens HQ itself
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      const bigger = new Set(await biggerHullCodes())
      expect(bigger.size).toBeGreaterThan(100)
      await serveWorldImage(page, await lit())
      await page.goto('city?place=port')
      await ready(page)
      await page.getByTestId('city-port-yard').click({ timeout: 60_000 })
      const yard = page.getByTestId('port-yard')
      await expect(yard).toBeVisible({ timeout: 60_000 })
      await expect(yard.getByTestId('yard-now').getByTestId('hull-barca')).toBeVisible({ timeout: 60_000 })
      // the hulls not buildable here and now wait under one More row: open it, so every listed hull is on the glass
      const more = page.getByTestId('yard-more')
      if ((await more.count()) > 0) await more.click()
      const listed = await yard.locator('[data-testid^="hull-"]').evaluateAll((els) => els.map((e) => (e.getAttribute('data-testid') ?? '').slice(5)))
      expect(listed).toContain('barca')
      expect(listed.filter((c) => bigger.has(c)), 'the Yard lists a hull above tier 1').toEqual([])
      await page.screenshot({ path: info.outputPath(`yard-lowest-tier-${glass.width}.png`) })
    })

    test('a starter hull above the tier: Fleets offers nothing', async ({ page, request, baseURL }, info) => {
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await serveWorldImage(page, await bigStarter())
      await page.goto('fleets')
      await ready(page)
      await expect(page.getByTestId('fleet-card').first()).toBeVisible({ timeout: 60_000 })
      // the offer's read has answered (shut) before the row is judged absent
      await page.waitForLoadState('networkidle')
      await expect(page.getByTestId('fleet-card')).toHaveCount(1)
      await expect(page.getByTestId('starter-fleet')).toHaveCount(0)
      await expect(page.getByTestId('fleets')).not.toContainText('Carabela')
      await page.screenshot({ path: info.outputPath(`fleets-big-starter-shut-${glass.width}.png`) })
    })
  })
}
