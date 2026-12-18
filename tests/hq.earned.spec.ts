import { test, expect } from '@playwright/test'
import { PHONE, reachable, ready } from './appReady.fixture'
import { buyHere, findCarry } from './deskMap.fixture'

// EARNED IS PROFIT, NOT CASH (UX plan 2026-12-15, slice B7; migration 0583, world.week_prices). She buys a cargo and has not sold it: HQ's
// fleet row must not tell the cost of the goods in her hold as a loss ("Earned -35,704" before 0583, when Earned was her ledger's coin in
// less coin out). Earned is the sum of her sales' profit, so before a sale it is 0.
test('a cargo bought and not sold does not make Earned negative', async ({ page, request, baseURL }) => {
  test.setTimeout(600_000)
  expect(await reachable(request, baseURL ?? ''), `nothing served at ${baseURL}`).toBe(true)
  await page.setViewportSize(PHONE)
  await page.goto('command')
  await ready(page)
  const purse = async () => Number(((await page.getByTestId('purse').innerText()).match(/[\d,]+/)?.[0] ?? '').replace(/,/g, ''))
  const before = await purse()
  const { code } = await findCarry(page)
  await buyHere(page, code)
  // the coin really went out: the purse fell
  await expect.poll(purse, { timeout: 120_000, message: 'the buy took no coin' }).toBeLessThan(before)

  // HQ, on a fresh read of her week
  await page.goto('city')
  await ready(page)
  const row = page.getByTestId('hq-route-row').first()
  await expect(row, 'HQ does not show her fleet').toBeVisible({ timeout: 120_000 })
  await expect(row, 'her week was not served').toHaveAttribute('data-earned', /^-?\d+$/, { timeout: 120_000 })
  expect(Number(await row.getAttribute('data-earned')), 'the cargo she holds is told as a loss').toBe(0)
})
