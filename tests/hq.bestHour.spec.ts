// BEST MOVE BY THE REAL HOUR (owner row 402; docs/design/gameplay-2026-12-07/player-run.md problems 5 and 6; the server's rule is 0552,
// proof 256). The play test: HQ's Best move offered a 53-minute trip beside 1-minute hops, a trip her fleet could not sail, and a contract
// that locked 91% of her purse; and its "/ hour" agreed with nothing else on the card.
//
//   * a trade card's coin an hour is its own profit x 3600 over its own seconds (world.hq_board's `score`, public.hq_board_for), the cards
//     stand best an hour first, and HQ's paper holds the first of them and says that figure in its bill;
//   * a contract on the paper says what it locks, over her purse, and its coin an hour;
//   * a fleet one man short is offered no trip: the paper names her, says the sail's own refusal ("Crew 7 / 8") and its button is Hire crew;
//   * the paper's second source (the board dark) picks the sale that pays most for her time, not the largest total.
// It names hq_board_for and courier_moves so CI's rule S selects it whenever a migration re-defines either.

import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { openMoves } from './hqMoves.fixture'
import { bestForTime } from '../src/features/city/board/bestSend'
import { mendFirst } from '../src/features/city/board/useBoard'
import type { BestSale, HqUnfit } from '../src/lib/rpc'

test.use({ locale: 'en-US' })

const sale = (good: string, profit: number | null, seconds: number | null, pays = true, port: string | null = 'SET'): BestSale =>
  ({ good, basis: 'capacity', port, units: 10, profit, days: 1, pays, cost: 100, seconds, short: false, far: null }) as unknown as BestSale

test('the second source picks the sale that pays most for her time: a 1-minute hop before a 53-minute trip', () => {
  const hop = sale('black-pepper', 3002, 60)
  const far = sale('horses', 7565, 53 * 60)
  expect(bestForTime([far, hop])?.good).toBe('black-pepper')
  expect(bestForTime([hop, far])?.good).toBe('black-pepper')
  // a sale that does not pay, or names no harbour, is never the pick; none paying: nothing
  expect(bestForTime([sale('iron', 9000, 10, false), far])?.good).toBe('horses')
  expect(bestForTime([sale('iron', 9000, 10, true, null)])).toBeNull()
  expect(bestForTime([])).toBeNull()
  // a sale with no time served stands after every one with; two with none: the larger profit
  expect(bestForTime([sale('cork', 9000, null), hop])?.good).toBe('black-pepper')
  expect(bestForTime([sale('cork', 100, null), sale('wine', 900, null)])?.good).toBe('wine')
})

test('the fleet to mend first: only while the board serves no trip to anyone', () => {
  const unfit: HqUnfit = { fleet: 'f1', fleet_name: 'Gaivota', at: 'LIS', code: 'E_CREW_SHORT', sentence: 'Crew 7 / 8', figures: { have: 7, need: 8, unit: 'crew' } }
  const move = (kind: 'trade' | 'contract' | 'request' | 'crew' | 'yard') => ({ kind })
  expect(mendFirst({ moves: [], unfit: [] })).toBeNull()
  expect(mendFirst({ moves: [move('crew'), move('yard')], unfit: [unfit] })).toBe(unfit)
  expect(mendFirst({ moves: [move('crew'), move('trade')], unfit: [unfit] })).toBeNull()
  expect(mendFirst({ moves: [move('contract')], unfit: [unfit] })).toBeNull()
  expect(mendFirst({ moves: [move('request')], unfit: [unfit] })).toBeNull()
})

async function openHq(page: Page, size: { width: number; height: number }, opts: Parameters<typeof serveHqLit>[1]) {
  await page.setViewportSize(size)
  await serveHqLit(page, opts)
  await page.goto('city')
  await ready(page)
  await expect(page.getByTestId('hq-board')).toBeVisible({ timeout: WORLD_BOOT_MS })
  await expect(page.getByTestId('hq-board')).toHaveAttribute('data-source', 'served', { timeout: 180_000 })
}

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
const num = (s: string | null) => Number((s ?? '').replace(/[^0-9.-]/g, ''))

/** The house is founded one man short (a trigger on her first hull, as tests/trade.cantSail.spec.ts). */
const ONE_MAN_SHORT = `
  create function public.spec_one_man_short() returns trigger
  language plpgsql security definer set search_path = public, pg_temp as $$
  begin
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    update public.ships s set crew = c.crew_required - 1 from public.ship_classes c where c.id = s.class_id and s.id = new.id;
    return null;
  end $$;
  create trigger spec_one_man_short after insert on public.ships
    for each row when (new.is_flagship) execute function public.spec_one_man_short();`

for (const size of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const) {
  test(`HQ @${size.width}: a trade card's coin an hour is its trip's, the best an hour stands first and the paper says it`, async ({ page, request, baseURL }) => {
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    test.setTimeout(600_000)
    await openHq(page, size, { served: true, jobs: true })

    // THE PAPER holds the board's first move: a trade, with its bill, and the bill's Profit line says coin an hour
    const paper = page.getByTestId('hq-best')
    const bill = paper.getByTestId('hq-best-bill')
    await expect(bill).toBeVisible({ timeout: 180_000 })
    const paperRate = num(await bill.getAttribute('data-per-hour'))
    expect(paperRate, 'the paper says no coin an hour').toBeGreaterThan(0)
    await expect(bill.getByTestId('run-bill-rate')).toHaveText(/^\+[\d,]+ \/ h$/)

    // EVERY TRADE CARD: coin an hour = its profit x 3600 over its seconds, the two figures the card shows; best an hour first
    await openMoves(page)
    const trades = page.locator('[data-testid="hq-moves"] [data-testid="hq-move"][data-kind="trade"]')
    await expect(trades.first()).toBeVisible({ timeout: 180_000 })
    const cards = await trades.evaluateAll((els) =>
      els.map((e) => ({ rate: Number(e.getAttribute('data-per-hour')), profit: Number(e.getAttribute('data-profit')), seconds: Number(e.getAttribute('data-seconds')) })),
    )
    expect(cards.length).toBeGreaterThan(0)
    for (const c of cards) {
      expect(c.seconds, 'a trade card serves no time').toBeGreaterThan(0)
      expect(c.rate, `+${c.profit} in ${c.seconds} s is not ${c.rate} an hour`).toBe(Math.round((c.profit * 3600) / c.seconds))
    }
    expect(cards.map((c) => c.rate), 'the trade cards do not stand best an hour first').toEqual([...cards.map((c) => c.rate)].sort((a, b) => b - a))
    expect(paperRate, "the paper's figure is not its card's").toBe(cards[0].rate)
    expect(await sideways(page), 'HQ scrolls sideways').toBe(false)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/best-hour-${size.width}.png` })
  })

  test(`HQ @${size.width}: a contract on the paper says what it locks, over her purse, and its coin an hour`, async ({ page, request, baseURL }) => {
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    test.setTimeout(600_000)
    // no trade card is drawn (hq_board_runs 0), so the posted contract is the board's first move with a time
    await openHq(page, size, { served: true, contracts: true, also: { name: 'no-runs', sql: `update public.world_config set value = to_jsonb(0) where key = 'hq_board_runs'` } })
    const deal = page.locator('[data-testid="hq-best"] [data-kind="contract"]')
    await expect(deal).toBeVisible({ timeout: 180_000 })
    await expect(deal).toHaveAttribute('data-act', 'cmd.take_contract')
    const locks = deal.getByTestId('hq-best-locks')
    await expect(locks, 'the paper does not say what the contract locks').toContainText('Locks')
    await expect(locks).toContainText(/1,000 \/ [\d,]+/)
    const rate = deal.getByTestId('hq-best-rate')
    await expect(rate).toContainText('Per hour')
    await expect(rate).toContainText(/\+[\d,]+/)
    expect(await sideways(page), 'HQ scrolls sideways').toBe(false)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/best-locks-${size.width}.png` })
  })

  test(`HQ @${size.width}: one man short, no trip is offered: the paper names her, says "Crew 7 / 8" and its button is Hire crew`, async ({ page, request, baseURL }) => {
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    test.setTimeout(600_000)
    await openHq(page, size, { served: true, contracts: true, also: { name: 'one-man-short', sql: ONE_MAN_SHORT } })
    const board = page.getByTestId('hq-board')
    await expect(board).toHaveAttribute('data-paper-source', 'next', { timeout: 180_000 })
    const unfit = page.getByTestId('hq-best-unfit')
    await expect(unfit).toBeVisible()
    await expect(unfit).toHaveAttribute('data-code', 'E_CREW_SHORT')
    await expect(page.getByTestId('hq-best-unfit-why')).toHaveText('Crew 7 / 8')
    // no trip anywhere on HQ: not on the paper, not in the rows under it
    await expect(page.locator('[data-testid="hq-best"] [data-kind="trade"], [data-testid="hq-best"] [data-kind="contract"]')).toHaveCount(0)
    await expect(page.locator('[data-testid="hq-next-move"][data-kind="trade"], [data-testid="hq-next-move"][data-kind="contract"]')).toHaveCount(0)
    const go = page.getByTestId('hq-best-go')
    await expect(go).toHaveAttribute('data-fix', 'hire')
    await expect(go).toContainText('Hire crew')
    expect(await sideways(page), 'HQ scrolls sideways').toBe(false)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/best-unfit-${size.width}.png` })
    // the one press opens the Inn where she lies
    await go.click()
    await expect(page.getByTestId('hq-sheet-inn')).toBeVisible({ timeout: 60_000 })
  })
}
