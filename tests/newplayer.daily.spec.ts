import { test, expect, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ready, reachable } from './appReady.fixture'
import { arrivalCard, LANDING_TEST_TIMEOUT_MS } from './arrivalWait.fixture'
import { openHqSheet } from './desk.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═════════════════════════════════════════════════════════════════════════════════════════════════
// THE DAILY NEW-COMPANY RUN (plan page row "A daily new-company test run"; owner row 402, the systems audit's
// "A new company makes its first profitable sale in under 5 minutes and 6 presses (the daily headless run proves it)")
// ═════════════════════════════════════════════════════════════════════════════════════════════════
//
// A brand-new company's first ten minutes, on a phone (390×844), in the LOCAL world (the served build, its PGlite image):
//   1 found     the local world founds her at its boot, as the sign-up door does on a real server; the welcome card greets her and names Sail & sell
//   2 cargo     her first cargo (0569): one good of Lisbon aboard, paid out of her 40,000
//   3 trade     Trade opens on its sale: the Sell face, another city, that good's bill, the one press "Sail & sell"
//   4 sell      one press sails her there and sells it; her purse ends above 40,000
//   5 basket    at that city: two goods in the Buy basket, one bill, one press buys both
//   6 send      Fleets: Send on her card opens the one Send sheet; a city chosen there; Sail; she is under way
//   7 cargo tab the Cargo tab shows her worth and the basket aboard
//   8 report    HQ's Report is the voyage log, with the sale she made
// Each step's time and the purse after it go to `run.json` and `summary.md` (NEWPLAYER_OUT, default test-results/newplayer-daily):
// .github/workflows/newplayer-daily.yml prints them as the job summary and keeps them as an artifact, so a slower or poorer first hour shows.
//
// THE WORLD: the shipped image with every switch production runs lit, lit here too. Production has lit every switch since the owner's
// "make everything live" (2026-11-29) except those it keeps dark; DARK below is that list as docs/WORK_QUEUE.md and
// docs/design/gameplay-2026-12-07/player-run.md record it (read from the docs, not from production). A key the image does not carry
// is not changed. Nothing here touches production or makes a real company.
//
// NOT IN THE PR SHARDS: one landing and eight steps is several minutes, so the test exists only with NEWPLAYER_DAILY=1 (the daily
// workflow sets it). Without it this file holds no test, so `playwright test --list` (the shard plan and the verdict's count) never sees it.

const DAILY = process.env.NEWPLAYER_DAILY === '1'
const OUT = process.env.NEWPLAYER_OUT ?? path.join('test-results', 'newplayer-daily')
const START = 40_000

/** The boolean switches production keeps dark (docs/WORK_QUEUE.md; player-run.md's "Left dark"). Every other one is lit. */
const DARK = [
  'sea_conditions_bite',
  'sea_conditions_bite_npc',
  'economy_closed',
  'npc_traders_enabled',
  'convoys_enabled',
  'convoy_armed_enabled',
  'convoy_rich_enabled',
  'npc_refits_enabled',
  'city_wants',
  'influence_enabled',
  'captain_places_enabled',
] as const

const PROD_LIT_SQL = `
  update public.world_config set value = 'true'::jsonb
   where jsonb_typeof(value) = 'boolean' and value = 'false'::jsonb
     and key not in (${DARK.map((k) => `'${k}'`).join(', ')})`

type Step = { step: string; what: string; ok: boolean; ms: number; purse: number | null; note?: string }

async function purse(page: Page): Promise<number> {
  const p = page.getByTestId('purse').first()
  await expect(p).toContainText(/\d/, { timeout: 120_000 })
  return Number((await p.innerText()).replace(/[^\d]/g, ''))
}

function write(steps: Step[], began: number, failed: string | null, lit: string[], welcome: boolean | null) {
  mkdirSync(OUT, { recursive: true })
  const total = Date.now() - began
  writeFileSync(path.join(OUT, 'run.json'), JSON.stringify({ ok: failed === null, failed, welcome, totalMs: total, start: START, steps, lit }, null, 2))
  const s = (ms: number) => `${(ms / 1000).toFixed(1)} s`
  const coin = (n: number | null) => (n === null ? 'not read' : n.toLocaleString('en-US'))
  const lines = [
    `### New company, first ten minutes: ${failed === null ? 'PASSED' : `FAILED at "${failed}"`}`,
    '',
    `Phone 390×844, local world (served build, every production switch lit but ${DARK.length} kept dark). Total ${s(total)}.`,
    '',
    '| # | Step | What a new player must manage | Result | Time | Purse after |',
    '|---|---|---|---|---|---|',
    ...steps.map((x, i) => `| ${i + 1} | ${x.step} | ${x.what} | ${x.ok ? 'ok' : 'FAILED'} | ${s(x.ms)} | ${coin(x.purse)}${x.note ? ` (${x.note})` : ''} |`),
    '',
  ]
  writeFileSync(path.join(OUT, 'summary.md'), lines.join('\n'))
}

if (DAILY) {
  test.describe('a new company, her first ten minutes, at 390×844', () => {
    test.use({ viewport: { width: 390, height: 844 }, locale: 'en-US', storageState: { cookies: [], origins: [] } })

    test('she founds, sees her first cargo, sells it at a profit, buys a basket, sends her fleet, reads Cargo and the Report', async ({ page, request, baseURL }) => {
      test.setTimeout(LANDING_TEST_TIMEOUT_MS + 600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)

      let lit: string[] = []
      const image = await patchedWorldImage('newplayer-daily', async (pg) => {
        const r = await pg.query<{ key: string }>(`${PROD_LIT_SQL} returning key`)
        lit = r.rows.map((x) => x.key).sort()
        // the city purses: production's are filled by its own trade; the shipped image's are empty, so a lit purse would refuse every
        // sale. Each harbour gets 50,000,000, as player-run.md's world did (tests/fightWorld.fixture.ts does the same).
        await pg.exec(`
          insert into public.port_treasury (port_id) select p.id from public.ports p where p.kind = 'HARBOUR' on conflict (port_id) do nothing;
          update public.port_treasury set ducats = 50000000, reserve = 0;`)
      })
      expect(lit, 'not one switch was lit: the world is the shipped one').not.toEqual([])
      expect(lit, 'her first cargo is lit on production').toContain('first_cargo_enabled')
      await serveWorldImage(page, image)

      const steps: Step[] = []
      const began = Date.now()
      let failed: string | null = null
      let note: string | undefined
      let welcome: boolean | null = null
      const step = async (name: string, what: string, body: () => Promise<void>) => {
        const t0 = Date.now()
        note = undefined
        try {
          await test.step(`${name}: ${what}`, body)
        } catch (e) {
          failed = name
          steps.push({ step: name, what, ok: false, ms: Date.now() - t0, purse: await purse(page).catch(() => null), note })
          throw e
        }
        steps.push({ step: name, what, ok: true, ms: Date.now() - t0, purse: await purse(page).catch(() => null), note })
      }

      try {
        let paid = 0
        let code = ''
        let city = ''
        const face = page.getByTestId('desk-trade')
        const board = face.getByTestId('trade-board')

        await step('found', 'a company is founded and welcomed', async () => {
          await page.goto('command')
          await ready(page)
          // she exists: her purse, and Trade on a city
          await expect(page.getByTestId('purse').first()).toContainText(/\d/, { timeout: 120_000 })
          await expect(board).toHaveAttribute('data-city', /\S/, { timeout: 120_000 })
          // the welcome card greets her, and its first press is the one Trade opens on for her
          const card = page.getByTestId('welcome-card')
          welcome = await card.waitFor({ state: 'visible', timeout: 60_000 }).then(() => true, () => false)
          expect(welcome, 'the new company was not welcomed').toBe(true)
          await expect(card.getByTestId('welcome-who')).toHaveText(/^Your trading house · \S.*, 1[5-6]\d\d$/)
          await expect(card.getByTestId('welcome-first')).toHaveText('First: your cargo is on board. Press Sail & sell.')
          await card.getByTestId('welcome-start').click()
          await expect(card).toHaveCount(0)
          note = 'welcomed'
        })

        await step('first cargo', 'her first cargo is aboard, paid from 40,000', async () => {
          await expect.poll(() => purse(page), { timeout: 120_000 }).toBeLessThan(START)
          paid = START - (await purse(page))
          expect(paid, 'the first cargo costs at most half her purse').toBeLessThanOrEqual(START / 2)
          note = `paid ${paid.toLocaleString('en-US')}`
        })

        await step('trade', "Trade opens on the cargo's sale", async () => {
          await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'sell', { timeout: 120_000 })
          await expect(board).not.toHaveAttribute('data-city', 'LIS', { timeout: 60_000 })
          city = (await board.getAttribute('data-city')) ?? ''
          const bill = page.getByTestId('good-detail')
          await expect(bill).toBeVisible({ timeout: 60_000 })
          await expect(bill).toHaveAttribute('data-side', 'sell')
          await expect(bill).toHaveAttribute('data-city', city)
          code = (await bill.getAttribute('data-good')) ?? ''
          expect(code, 'the bill names no good').not.toBe('')
          expect(Number(await face.locator(`[data-testid="trade-good"][data-good="${code}"]`).getAttribute('data-units')), 'the good is not aboard').toBeGreaterThan(0)
          const act = page.getByTestId('trade-act')
          await expect(act).toHaveAttribute('data-act', 'sail-sell')
          await expect(act).toHaveText('Sail & sell', { timeout: 60_000 })
          await expect(act).toBeEnabled()
          await expect(page.locator('body')).not.toContainText('E_')
          note = `${code} to ${city}`
        })

        await step('sell', 'one press sails and sells it at a profit', async () => {
          const toast = page.getByTestId('trade-toast').filter({ hasText: /^Sailing to/ }).waitFor({ state: 'visible', timeout: 60_000 })
          await page.getByTestId('trade-act').click()
          await toast
          await arrivalCard(page, 'the daily new company')
          await expect(page.getByTestId('arrival-sale').first()).toContainText(/^Sold \d/)
          await expect.poll(() => purse(page), { timeout: 120_000, message: 'she did not end above her 40,000' }).toBeGreaterThan(START)
          note = `profit ${((await purse(page)) - START).toLocaleString('en-US')} over 40,000`
          await page.getByTestId('arrival-close').click()
          await expect(page.getByTestId('arrival-card')).toHaveCount(0, { timeout: 30_000 })
          // her first sale ends the welcome: without the mark, a fresh load does not greet her again
          await page.evaluate(() => localStorage.removeItem('bv:welcome-seen'))
          await page.reload()
          await ready(page)
          await expect(page.getByTestId('trade-face')).toBeVisible({ timeout: 120_000 })
          await page.waitForTimeout(5_000)
          await expect(page.getByTestId('welcome-card'), 'the welcome came back after her first sale').toHaveCount(0)
        })

        await step('basket', 'two goods in the Buy basket, one press', async () => {
          await page.goto('command')
          await ready(page)
          await expect(board).toHaveAttribute('data-docked', 'true', { timeout: 60_000 })
          await expect(board).toHaveAttribute('data-city', city)
          const tradeFace = page.getByTestId('trade-face')
          if ((await tradeFace.getAttribute('data-face')) !== 'buy') await tradeFace.getByRole('tab', { name: 'Buy', exact: true }).click()
          await expect(tradeFace).toHaveAttribute('data-face', 'buy')
          const goods = face.locator('[data-testid="trade-good"][data-buy]')
          await expect(goods.first()).toBeVisible({ timeout: 120_000 })
          const codes = (await goods.evaluateAll((es) => es.map((e) => e.getAttribute('data-good') ?? ''))).slice(0, 2)
          expect(codes.length, 'the city sells fewer than two goods').toBe(2)
          for (const [c, n] of [[codes[0], 3], [codes[1], 2]] as const) {
            const add = page.locator(`[data-testid="basket-add"][data-good="${c}"]`)
            await add.evaluate((e) => e.scrollIntoView({ block: 'center' }))
            await add.click()
            const line = page.locator(`[data-testid="basket-line"][data-good="${c}"]`)
            const figure = line.getByTestId('stepper-figure')
            await expect(figure).toBeVisible({ timeout: 60_000 })
            await figure.click()
            await figure.fill(String(n))
            await figure.press('Enter')
            await expect(line).toHaveAttribute('data-qty', String(n))
          }
          const go = page.getByTestId('basket-go')
          await expect(page.getByTestId('basket')).not.toHaveAttribute('data-pending', 'true', { timeout: 60_000 })
          await expect(go).toHaveText('Buy 2 goods')
          await expect(go).toBeEnabled({ timeout: 60_000 })
          await go.click()
          await expect(page.getByTestId('trade-toast')).toContainText(/^Bought 2 goods · /, { timeout: 60_000 })
          await expect(face.locator(`[data-testid="trade-good"][data-good="${codes[0]}"]`)).toHaveAttribute('data-units', '3', { timeout: 60_000 })
          await expect(face.locator(`[data-testid="trade-good"][data-good="${codes[1]}"]`)).toHaveAttribute('data-units', '2', { timeout: 60_000 })
          code = codes[0]
          note = `${codes[0]} ×3, ${codes[1]} ×2`
        })

        await step('send', 'the one Send sheet sends her fleet', async () => {
          await page.goto('fleets')
          await ready(page)
          const open = page.getByTestId('fleet-send-open').first()
          await expect(open).toBeVisible({ timeout: 120_000 })
          const fleetId = (await page.getByTestId('fleet-card').filter({ has: open }).first().getAttribute('data-fleet-id'))!
          await open.click()
          const sheet = page.getByTestId('send-sheet')
          await expect(sheet).toBeVisible()
          await expect(sheet.getByTestId('send-city')).toHaveAttribute('data-fleet-id', fleetId)
          const row = sheet.getByTestId('send-city-row').first()
          await expect(row).toBeVisible({ timeout: 60_000 })
          const dest = (await row.getAttribute('data-port'))!
          await row.click()
          await expect(sheet.getByTestId('send-to')).toHaveAttribute('data-dest', dest)
          await expect(sheet.getByTestId('map-send-passage')).toBeVisible({ timeout: 180_000 })
          const sail = sheet.getByTestId('map-send-ratio-send')
          await expect(sail).toBeEnabled({ timeout: 60_000 })
          await sail.click()
          await expect(sheet.getByTestId('map-send-row-note').first()).toContainText('Under way', { timeout: 120_000 })
          await page.goBack()
          await expect(sheet).toHaveCount(0)
          await expect(page.locator(`[data-testid="fleet-card"][data-fleet-id="${fleetId}"]`)).toHaveAttribute('data-berth', 'sea', { timeout: 120_000 })
          note = `to ${dest}`
        })

        await step('cargo tab', 'the Cargo tab shows her worth and the basket aboard', async () => {
          await page.getByTestId('nav-cell-/cargo').click()
          await expect(page.getByTestId('cargo')).toBeVisible({ timeout: 60_000 })
          await expect(page.getByTestId('page-title')).toHaveText('Cargo')
          await expect(page.getByTestId('cargo-worth-total')).toBeVisible({ timeout: 60_000 })
          expect(Number(await page.getByTestId('cargo-worth-total').getAttribute('data-figure')), 'her worth is nothing').toBeGreaterThan(0)
          await expect(page.locator(`[data-testid="cargo-fleet"] [data-testid="cargo-line"][data-good="${code}"]`).first()).toHaveAttribute('data-units', '3', { timeout: 60_000 })
        })

        await step('report', "HQ's Report logs her sale", async () => {
          await openHqSheet(page, 'report')
          const log = page.getByTestId('report-log')
          await expect(log).toBeVisible({ timeout: 60_000 })
          await expect.poll(() => log.getByTestId('log-stop').count(), { timeout: 60_000, message: 'the log has fewer than two stops' }).toBeGreaterThanOrEqual(2)
          await expect(log.getByTestId('log-sold').first()).toContainText(/^Sold/)
          note = `${await log.getByTestId('log-stop').count()} stops`
        })
      } finally {
        write(steps, began, failed, lit, welcome)
      }
    })
  })
}
