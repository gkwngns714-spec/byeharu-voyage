/// <reference types="node" />
import { readdirSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { assignRunsShown, corpWorld } from './corpWorld.fixture'
import { serveWorldImage } from './worldImage.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// Assign, the worker sheet and the standing-route row are a standing job's doors: hidden at launch (UX plan B4, s.3; launch list `jobs`)
hiddenAtLaunch('jobs')

// A CLOSED SEA ON HER COURSE IS SAILED AROUND (0545). Torshavn lies in Europe, but its stored course from Lisbon crosses Iceland's waters,
// which 0541's boundary closes. Before 0545 a fixed job to Torshavn (offered on Assign: CI 2026-12-05, PR #929's run 47565851489, hq.corp
// and passive.settings.drive "Silk Cloth · Lisbon → Torshavn · Sell ... Stopped") stopped on its first SAIL: "Iceland and Greenland
// waters closed for now". Now her job's legs go harbour by harbour around it: she sails, and her sheet has no stop. Registered only where
// 0545 is in the chain (no skip: CI's floor counts every registered test).

const HAS_0545 = readdirSync('supabase/migrations').some((f) => /_a_closed_sea_is_sailed_around\.sql$/.test(f))
const test0545 = (HAS_0545 ? test : () => undefined) as typeof test

test0545('a fixed job to Torshavn from Lisbon sails around Iceland’s closed waters, and does not stop', async ({ page, request, baseURL }) => {
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  // whatever run is pressed, the job set is silk cloth from Lisbon to Torshavn (the world's own trigger on her job's row)
  await serveWorldImage(page, await corpWorld({ courses: true, sellAt: 'TOR', sellGood: 'silk-cloth' }))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('city')
  await ready(page)
  const hers = page.locator('[data-testid="corp-worker"][data-kind="fleet"]').first()
  await expect(hers).toBeVisible({ timeout: 300_000 })
  await hers.click({ position: { x: 30, y: 24 } })
  const sheet = page.getByTestId('hq-sheet-assign')
  await assignRunsShown(sheet, 'a run on Assign')
  await sheet.getByTestId('corp-assign-run').first().click()
  await sheet.getByTestId('corp-assign-go').click()
  await expect(sheet).toHaveCount(0, { timeout: 120_000 })
  await expect(hers.getByTestId('corp-worker-action')).toHaveText(/Lisbon → Torshavn · Sell/, { timeout: 120_000 })
  // her first run is opened at the press (0544) and its first SAIL judged then: she is working, and stays so
  await expect(hers, 'her job to Torshavn stopped').toHaveAttribute('data-state', 'working', { timeout: 120_000 })
  await expect(hers, 'her job to Torshavn stopped').not.toHaveAttribute('data-state', 'stopped', { timeout: 1 })
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(5_000)
    expect(await hers.getAttribute('data-state'), 'her job to Torshavn stopped after it started').not.toBe('stopped')
  }
  await hers.click({ position: { x: 30, y: 24 } })
  const worker = page.getByTestId('hq-sheet-worker')
  await expect(worker).toBeVisible({ timeout: 60_000 })
  await expect(worker.getByTestId('corp-sheet-why'), 'her sheet says why she stopped').toHaveCount(0)
})
