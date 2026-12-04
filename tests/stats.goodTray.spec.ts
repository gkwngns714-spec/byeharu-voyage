import { test, expect } from '@playwright/test'
import { PHONE, reachable, ready } from './appReady.fixture'

import { paperFoldLaws } from './paperFold.fixture'

// A GOOD ON STATS → MARKETS IS A PRESS TARGET (owner, 2026-11-02: "on stats, market - trade goods. nothing opened… when i
// click i want to see the charts and info"; GoodPaper.tsx). Pressing it UNFOLDS ITS PAPER under its row (renewal 2026-12-03; it was a
// docked tray): the good's name and the price chart, in the page, holding the fold's laws (tests/paperFold.fixture.ts). Names
// Markets.tsx and GoodPaper.tsx so CI's rule N selects it.

const WIDE = { width: 1280, height: 707 }

for (const vp of [PHONE, WIDE]) {
  test(`a good on Stats → Markets unfolds its paper with a chart at ${vp.width}px`, async ({ page, request, baseURL }) => {
    test.setTimeout(420_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
    await page.setViewportSize(vp)
    await page.goto('stats')
    await ready(page)
    await page.getByRole('tab', { name: /markets/i }).first().click()
    const rows = page.getByTestId('stats-good')
    await expect(rows.first()).toBeVisible({ timeout: 120_000 })
    // a row that can be pressed is a button
    expect(await rows.first().evaluate((el) => el.tagName)).toBe('BUTTON')
    await expect(page.getByTestId('stats-good-tray')).toHaveCount(0)
    expect(await paperFoldLaws(page, { sheet: '[data-testid="stats"]', rows: 'button[data-testid="stats-good"]', paper: 'stats-good-tray', where: `Stats good @${vp.width}` }), "a good's paper breaks the fold's laws").toEqual([])

    await rows.first().click()
    const paper = page.getByTestId('stats-good-tray')
    await expect(paper).toBeVisible()
    // the paper names the good
    expect(await paper.getAttribute('data-good')).toBeTruthy()
    await expect(paper.getByRole('heading').first()).not.toBeEmpty()
    // the WORLD chart stands at once, drawn from the 24 recorded mids the server serves with the good. A fresh test world may have
    // recorded none: the paper then says so, and never leaves a gap where a chart is owed. So the law is: the chart container stands,
    // and it draws exactly one chart iff it holds two or more points, else the note.
    const chart = paper.getByTestId('stats-good-chart')
    await expect(chart).toBeVisible()
    const pts = Number(await chart.getAttribute('data-points'))
    if (pts >= 2) {
      await expect(chart.locator('[role="img"]')).toHaveCount(1)
    } else {
      await expect(chart.locator('[role="img"]')).toHaveCount(0)
      await expect(chart).toContainText(/no data|기록 없음/i)
    }
  })
}
