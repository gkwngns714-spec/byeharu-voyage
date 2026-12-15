import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { tradeOnDesk } from './desk.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE DRIVE AUDIT, 2026-11-08 — THE HQ, DRIVEN AS THE OWNER WOULD
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// Row 277: the hall's Population and Gold are LIVE like Stats. Driven in the local PGlite world (no .env.local: never production), with
// DPR-2 pictures under docs/dev-log/2026-11-08-drive-audit/.
// 2026-12-03 (HQ is a place, docs/design/renewal-2026-12-03/b-port.md): the town plan with its walking citizens (rows 241-245, 248) and
// the hall's side drawer (rows 247/251/255) are gone with the old frame: the picture is the quay, and the Investors unfold in place.
// Their laws now are tests/hq.port.spec.ts's (a press moves no door, the Investors fold in place, Back closes them).

const OUT = 'docs/dev-log/2026-11-08-drive-audit'
const WIDE = { width: 1280, height: 800 }

test.use({ deviceScaleFactor: 2 })

async function shot(page: Page, name: string, dir = OUT) {
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${dir}/${name}.png` })
}

/** HQ with the City hall's fold open (its door on the picture). */
async function openHq(page: Page, request: Parameters<typeof reachable>[0], baseURL: string | undefined, size: { width: number; height: number }) {
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await page.setViewportSize(size)
  await page.goto('city')
  await ready(page)
  await page.getByTestId('city-building-hall').click()
  await expect(page.getByTestId('city-hall-figures')).toBeVisible({ timeout: 120_000 })
  await expect(page.locator('.animate-pulse')).toHaveCount(0, { timeout: 120_000 })
  await page.waitForTimeout(500)
}

// ── ROW 277 (AND THE PURSES OF 280/290): THE HALL IS LIVE ────────────────────────────────────────
// A world whose city purses are LIT (the shipped image keeps them dark): one purchase at the Market must
// show on the hall's Gold within a few seconds, with no reload — "can it be live like stats?".
async function litWorld(): Promise<Buffer> {
  return patchedWorldImage('drive-lit-purses', async (pg) => {
    const above = await pg.query<{ v: unknown }>(`select value as v from public.world_config where key = 'npc_invest_above'`)
    await pg.exec(`update public.world_config set value = to_jsonb(0) where key = 'npc_invest_above'`)
    const sw = await pg.query<{ j: { enabled: boolean } }>(`select public.city_treasury_switch(true) as j`)
    if (!sw.rows[0].j.enabled) throw new Error(`the switch did not light the purses: ${JSON.stringify(sw.rows[0].j)}`)
    await pg.query(`update public.world_config set value = $1::jsonb where key = 'npc_invest_above'`, [JSON.stringify(above.rows[0].v)])
  })
}

test('HQ: with the purses lit, a purchase at the Market shows on the hall\'s Gold within seconds, with no reload (row 277)', async ({ page, request, baseURL }) => {
  hiddenAtLaunch('townHall')  // the town hall door is hidden at launch (UX plan s.7: town hall)
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await serveWorldImage(page, await litWorld())
  await openHq(page, request, baseURL, WIDE)
  const gold = page.getByTestId('city-gold')
  const goldBefore = (await gold.innerText()).replace(/\s+/g, ' ')
  const purseBefore = (await page.getByTestId('purse').innerText()).replace(/\s+/g, ' ')
  console.log(`hall before: gold "${goldBefore}", your purse "${purseBefore}"`)

  // buy ONE unit of the first good on the Buy face, pressed on the City page's own Market face
  await page.getByTestId('city-building-market').click()
  await expect(page.getByTestId('city-market-buy')).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('.animate-pulse')).toHaveCount(0, { timeout: 60_000 })
  const row = page.locator('[data-testid="city-market-buy"] [data-testid="trade-good"]').first()
  const good = (await row.getByTestId('trade-good-name').innerText()).split('\n')[0].trim()
  await row.getByRole('button', { name: /^buy/i }).first().click()
  // S1 (2026-11-24, src/app/HqSheet.tsx): the Buy opens THE trade sheet over HQ on that good; the buy runs there, and the
  // browser's back closes it — HQ is under it, as it was
  console.log(`buying: ${good} in the trade sheet over HQ`)
  await tradeOnDesk(page)
  await page.goBack()
  await expect(page.getByTestId('good-detail')).toHaveCount(0)
  await expect(page.getByTestId('city-building-hall')).toBeVisible({ timeout: 60_000 })

  // back to the hall: the city's Gold must have moved on its own
  await page.getByTestId('city-building-hall').click()
  await expect(page.getByTestId('city-hall-figures')).toBeVisible({ timeout: 60_000 })
  await expect
    .poll(async () => (await gold.innerText()).replace(/\s+/g, ' '), { timeout: 15_000, intervals: [500] })
    .not.toBe(goldBefore)
  const goldAfter = (await gold.innerText()).replace(/\s+/g, ' ')
  // the purse lands with the world read back, which since #935 runs behind the trade's answer: asked for, not read once
  await expect
    .poll(async () => (await page.getByTestId('purse').innerText()).replace(/\s+/g, ' '), { timeout: 15_000, intervals: [500] })
    .not.toBe(purseBefore)
  const purseAfter = (await page.getByTestId('purse').innerText()).replace(/\s+/g, ' ')
  console.log(`hall after: gold "${goldAfter}", your purse "${purseAfter}"`)
  expect(purseAfter, 'your purse did not fall after the purchase').not.toBe(purseBefore)
  await shot(page, 'hq-hall-live-gold-1280@2x')
})
