// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE FLEET PICKER (the owner, 2026-10-20: "when i have multiple fleets, how should this change?"
// — of this shape, "good. we need that"), made to fail.
//
// 2026-12-03 (the port renewal): TRADE no longer carries the picker. Its fleets are drawn (FleetPicture: a fleet is her ships, never
// one ship): one fleet stands alongside the market's quay (a phone) or beside her status (the desk); several stand as a wrapping strip
// of plates over the harbour chips, the one in hand lit, a press selects, and nothing above the strip moves. The old picker
// (FleetPicker.tsx, on the Office's desk header) went with the Office (renewal slice 3, 2026-12-05); the signal word
// (domain/fleet `fleetSignal`) is still one rule: sailing · waiting · stuck.
//
// The several-fleet world is the shipped image with a trigger that founds the house with a second
// fleet carrying one refused order (tests/twoFleets.fixture.ts); the one-fleet world is the shipped
// image as it is. Nothing here asserts a figure — only words, counts and geometry.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

import { test, expect, type Page } from '@playwright/test'
import { PHONE, ready, reachable } from './appReady.fixture'
import { SECOND_FLEET, serveTwoFleets } from './twoFleets.fixture'
import { fleetSignal } from '../src/domain/fleet'
import type { FleetView, QueuedOrder } from '../src/lib/rpc'

// ── 1. THE SIGNAL, IN NODE ───────────────────────────────────────────────────────────────────────

const order = (status: QueuedOrder['status']): QueuedOrder =>
  ({ id: status, seq: 1, text: 'SAIL', verb: 'SAIL', status, error_code: status === 'failed' ? 'E_X' : null, error_message: null, figures: null, result: null }) as QueuedOrder

const fleet = (over: Partial<FleetView>): FleetView =>
  ({ id: 'f', name: 'F', status: 'DOCKED', port: 'LIS', anchor: null, voyage: null, queue: [], ...over }) as unknown as FleetView

test('fleetSignal: a sailing voyage is green, a docked or anchored fleet is grey, a refused order or a crippled status is red', () => {
  expect(fleetSignal(fleet({}))).toBe('waiting')
  expect(fleetSignal(fleet({ queue: [order('pending')] }))).toBe('waiting')
  expect(fleetSignal(fleet({ status: 'ANCHORED', port: null, anchor: [33, -15] }))).toBe('waiting')
  expect(fleetSignal(fleet({ status: 'SAILING', port: null, voyage: { to: 'CAD', eta: '2026-01-01T00:00:00Z' } as FleetView['voyage'] }))).toBe('sailing')
  expect(fleetSignal(fleet({ queue: [order('done'), order('failed')] }))).toBe('stuck')
  expect(fleetSignal(fleet({ status: 'ADRIFT', port: null }))).toBe('stuck')
  expect(fleetSignal(fleet({ status: 'UNABLE_TO_SAIL' }))).toBe('stuck')
  // A refused order outranks the voyage: she may still be moving, and she still needs you.
  expect(fleetSignal(fleet({ status: 'SAILING', port: null, voyage: { to: 'CAD', eta: '2026-01-01T00:00:00Z' } as FleetView['voyage'], queue: [order('failed')] }))).toBe('stuck')
})

// ── 2. THE BROWSER ───────────────────────────────────────────────────────────────────────────────

const WIDE = { width: 1440, height: 900 }

const rect = (page: Page, sel: string) =>
  page.evaluate((s) => {
    const e = document.querySelector(s)
    if (!e) return null
    const r = e.getBoundingClientRect()
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }
  }, sel)

// ── TRADE: HER FLEETS ARE DRAWN (2026-12-03, the port renewal) ─────────────────────────────────────

async function openTrade(page: Page, request: Parameters<typeof reachable>[0], baseURL: string | undefined) {
  test.setTimeout(480_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`)
  await page.goto('command')
  await ready(page)
  await expect(page.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 120_000 })
}

for (const size of [WIDE, PHONE]) {
  test(`Trade, one fleet at ${size.width}px: one chip or strip names her with her hold; no picker, no list`, async ({ page, request, baseURL }) => {
    await page.setViewportSize(size)
    await openTrade(page, request, baseURL)
    await expect(page.getByTestId('fleet-picker')).toHaveCount(0)
    await expect(page.getByTestId('fleet-strip')).toHaveCount(0)
    const head = page.getByTestId('fleet-head')
    await expect(head).toHaveCount(1)
    await expect(head).toBeVisible()
    await expect(head).toContainText('Gaivota')
    await expect(head, 'one fleet has nothing to choose: no press').not.toHaveAttribute('aria-expanded', /.*/)
    // the strip draws her real ships (the desk); the chip says her hold (the phone)
    if (size === WIDE) await expect(head.locator('[data-fleet-picture="hulls"]')).toHaveAttribute('data-ship-count', /^[1-9]/)
    else await expect(head.getByTestId('fleet-head-hold')).toContainText(/\d+ \/ \d+/)
    // her ships at the quay are drawn without a plate over the picture: her name stands on the chip or the strip
    await expect(page.getByTestId('trade-scene').locator('[data-fleet-picture="quay"]')).toHaveAttribute('data-ship-count', /^[1-9]/)
    await expect(page.getByTestId('trade-scene').getByText('Gaivota')).toHaveCount(0)
  })
}

test.describe('Trade, several fleets', () => {
  test.beforeEach(async ({ page }) => {
    await serveTwoFleets(page)
  })

  for (const size of [WIDE, PHONE]) {
    test(`at ${size.width}px: one chip or strip; pressed it opens her fleets as rows in place, the one in hand lit; a row chosen folds the list and moves nothing above it`, async ({ page, request, baseURL }) => {
      await page.setViewportSize(size)
      await openTrade(page, request, baseURL)
      const head = page.getByTestId('fleet-head')
      await expect(head).toHaveAttribute('aria-expanded', 'false')
      await expect(page.getByTestId('fleet-strip'), 'the list opens by itself').toHaveCount(0)
      const before = { scene: await rect(page, '[data-testid="trade-scene"]'), head: (await rect(page, '[data-testid="fleet-head"]'))!.y }
      await head.click()
      const strip = page.getByTestId('fleet-strip')
      await expect(strip).toBeVisible()
      await expect(head).toHaveAttribute('aria-expanded', 'true')
      const rows = strip.getByTestId('fleet-row')
      await expect(rows).toHaveCount(2)
      for (const r of await rows.all()) await expect(r.locator('[data-fleet-picture="hulls"]')).toHaveAttribute('data-ship-count', /^[1-9]/)
      await expect(strip.locator('[data-testid="fleet-row"][aria-pressed="true"]')).toHaveCount(1)
      await expect(strip.locator('[data-testid="fleet-row"][aria-pressed="true"]')).toContainText('Gaivota')
      expect({ scene: await rect(page, '[data-testid="trade-scene"]'), head: (await rect(page, '[data-testid="fleet-head"]'))!.y }, 'opening the list moved the picture or the head').toEqual(before)
      await rows.filter({ hasText: SECOND_FLEET }).click()
      await expect(strip, 'a fleet chosen folds the list').toHaveCount(0)
      await expect(head).toContainText(SECOND_FLEET)
      expect({ scene: await rect(page, '[data-testid="trade-scene"]'), head: (await rect(page, '[data-testid="fleet-head"]'))!.y }, 'the press moved the picture or the head').toEqual(before)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })
  }
})
