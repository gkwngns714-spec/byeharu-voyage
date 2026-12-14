import { test, expect } from '@playwright/test'
import { ready, reachable, openMore } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// THE FIRST-RUN WELCOME (src/app/WelcomeCard.tsx; P0 of docs/design/playable-2026-11-22.md). A fresh company that has never traded
// meets one card on the Trade tab: who she is (a trading house in Lisbon, the world's year), the goal (the second ship) and the
// first press (a good's green line, then Buy & sell: it buys, sails and sells). It is an overlay (nothing under it moves, nothing scrolls sideways), and Start closes it
// for good in this browser. Every other spec starts with the mark set (playwright.config.ts); this one starts without it.
// 2026-11-23 (the visual overhaul's slice 10, fewer words): the card opens on a picture (her city's skyline, her ship on its water),
// then one short line (her house, the city, the year), the goal as a ring with the goal card's own line beside it (the second ship:
// here, the yard taking no orders in the shipped world, the materials stored at Lisbon's yard, 0 / 4), and the first press.

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, storageState: { cookies: [], origins: [] } })

test('a new company is welcomed once: who, the goal, the first press; Start closes it for good', async ({ page, request, baseURL }, info) => {
  test.setTimeout(480_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await page.goto('command')
  await ready(page)
  const card = page.getByTestId('welcome-card')
  await expect(card).toBeVisible({ timeout: 120_000 })
  await expect(card.getByTestId('welcome-picture')).toBeVisible()
  await expect(card.getByTestId('welcome-who')).toHaveText(/^Your trading house · Lisbon, 1[5-6]\d\d$/)
  // the goal: the goal card's own line, and a ring that says the same to a screen reader
  await expect(card.getByTestId('welcome-goal')).toHaveText('Second ship · materials 0 / 4', { timeout: 60_000 })
  await expect(card.getByTestId('welcome-bar').getByRole('meter')).toHaveAttribute('aria-label', 'Second ship · materials 0 / 4')
  await openMore(page)
  await expect(page.getByTestId('goal-second-ship')).toHaveText('Second ship · materials 0 / 4')
  await expect(card.getByTestId('welcome-first')).toHaveText('First: pick a good, then press Buy & sell.')
  // an overlay: out of the flow (fixed), and the page does not scroll sideways
  expect(await page.getByTestId('welcome-card-wrap').evaluate((el) => getComputedStyle(el).position)).toBe('fixed')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the page scrolls sideways').toBe(true)
  await page.screenshot({ path: info.outputPath('welcome-390.png') })

  await card.getByTestId('welcome-start').click()
  await expect(card).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('bv:welcome-seen'))).toBe('1')
  await page.reload()
  await ready(page)
  await openMore(page)
  await expect(page.getByTestId('goal-card')).toBeVisible({ timeout: 120_000 })
  await expect(page.getByTestId('welcome-card')).toHaveCount(0)
})

// HER FIRST CARGO LIT (0569, live on production since 2026-12-08). A new company starts with one good aboard, bought for her at her
// founding, so her turnover is that buy, not 0. She has still never traded: the card greets her, and its one instruction is the press
// Trade opens on for her, Sail & sell, not "pick a good". Found missing by the daily new-company run (tests/newplayer.daily.spec.ts).
// On a phone and a desk: every word whole (nothing cut, nothing outside its box), no text under 13 px.

const FIRST_CARGO_LIT = `update public.world_config set value = 'true'::jsonb where key = 'first_cargo_enabled'`

for (const glass of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test.describe(`the welcome with her first cargo at ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass, locale: 'en-US', deviceScaleFactor: 1 })

    test('lit: the card greets her, and its first press is the Sail & sell Trade opens on', async ({ page, request, baseURL }, info) => {
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await patchedWorldImage('welcome-first-cargo', async (pg) => void (await pg.exec(FIRST_CARGO_LIT))))
      await page.goto('command')
      await ready(page)
      const card = page.getByTestId('welcome-card')
      await expect(card).toBeVisible({ timeout: 120_000 })
      await expect(card.getByTestId('welcome-who')).toHaveText(/^Your trading house · Lisbon, 1[5-6]\d\d$/)
      // the goal stays: the goal card's own line, with its bar
      await openMore(page)
      const goal = await page.getByTestId('goal-second-ship').innerText()
      await expect(card.getByTestId('welcome-goal')).toHaveText(goal)
      await expect(card.getByTestId('welcome-bar').getByRole('meter')).toHaveAttribute('aria-label', goal)
      // the one instruction is the press she sees
      const first = card.getByTestId('welcome-first')
      await expect(first).toHaveAttribute('data-first', 'cargo')
      await expect(first).toHaveText('First: your cargo is on board. Press Sail & sell.')
      await expect(page.getByTestId('trade-act')).toHaveText('Sail & sell', { timeout: 60_000 })
      // every word whole, and the 13-px floor
      const bad = await card.evaluate((root) => {
        const out: string[] = []
        const box = root.getBoundingClientRect()
        for (const el of root.querySelectorAll<HTMLElement>('*')) {
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '')
          if (!own || el.closest('svg')) continue
          const r = el.getBoundingClientRect()
          if (r.width === 0 || r.height === 0) continue
          const txt = (el.textContent ?? '').trim()
          const css = getComputedStyle(el)
          if (parseFloat(css.fontSize) < 13) out.push(`"${txt}" is ${css.fontSize}`)
          if (el.scrollWidth > el.clientWidth + 1 || css.textOverflow === 'ellipsis' || txt.includes('…')) out.push(`"${txt}" is cut`)
          if (r.right > box.right + 1 || r.left < box.left - 1) out.push(`"${txt}" is outside the card`)
        }
        return out
      })
      expect(bad, bad.join('; ')).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the page scrolls sideways').toBe(true)
      await page.screenshot({ path: info.outputPath(`welcome-first-cargo-${glass.width}.png`) })

      // Start closes it for good
      await card.getByTestId('welcome-start').click()
      await expect(card).toHaveCount(0)
      await page.reload()
      await ready(page)
      await expect(page.getByTestId('trade-face')).toBeVisible({ timeout: 120_000 })
      await expect(page.getByTestId('welcome-card')).toHaveCount(0)
    })
  })
}
