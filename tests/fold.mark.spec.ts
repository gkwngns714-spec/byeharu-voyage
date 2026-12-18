import { test, expect, type Page } from '@playwright/test'
import { PHONE, reachable, ready } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { shown } from '../src/app/launchList'
import { hiddenAtLaunch } from './launchList.fixture'

// THE FOLD MARK (owner 2026-12-02: "i can't distinguish which to fold"; components/ui/Fold.tsx `FoldMark`, foldPlace.ts `FOLD`).
// Every control on HQ that opens a fold wears the one chevron and `aria-expanded`; the one whose fold stands is open (true) and lit;
// a control that does not fold wears none: the five places' plates on HQ's picture (their open state is the brass halo, 2026-12-03) and
// the filter chips; nothing is wider than the glass.

test.beforeEach(async ({ request, baseURL }) => {
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
})

const GLASSES = [
  { name: '320', width: 320, height: 700 },
  { name: '390', ...PHONE },
  { name: '1280', width: 1280, height: 900 },
] as const

/** The marks on HQ now: every fold trigger, by its test id and index (a test id may stand on several controls). */
async function triggers(page: Page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-fold-trigger]')).map((el, i) => ({
      i,
      id: el.getAttribute('data-testid') ?? `#${i}`,
      mark: el.querySelector('svg.fold-mark') !== null,
      expanded: el.getAttribute('aria-expanded'),
    })),
  )
}

for (const glass of GLASSES) {
  test(`HQ at ${glass.name}: every fold trigger wears the mark and aria-expanded, the open one is lit, the rest wear none`, async ({ page }) => {
    hiddenAtLaunch('hqBooks')  // HQ's fold triggers (worker rows, Ledger) are hidden at launch (UX plan 2026-12-15, slice B6): no press on HQ opens a fold
    test.setTimeout(600_000)
    await page.setViewportSize({ width: glass.width, height: glass.height })
    await serveHqLit(page, { jobs: true, roles: true })
    await page.goto('city')
    await ready(page)
    await expect(page.getByTestId('corp-worker').first()).toBeVisible()
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `test-results/fold-mark/closed-${glass.name}.png`, fullPage: true })

    // CLOSED: each trigger has the chevron and says it is closed; the places that only select, and the chips, have none
    const closed = await triggers(page)
    // her fleet's row and the Ledger's Report; the party's row is a third, and it is drawn with the standing jobs (launch list `jobs`)
    expect(closed.length, 'HQ shows no fold trigger').toBeGreaterThanOrEqual(shown('jobs') ? 3 : 2)
    for (const c of closed) {
      expect(c.mark, `${c.id} opens a fold and wears no chevron`).toBe(true)
      expect(c.expanded, `${c.id} is closed`).toBe('false')
    }
    expect(await page.locator('[data-testid^="city-building-"] svg.fold-mark, [data-testid^="hq-filter-"] svg.fold-mark').count()).toBe(0)
    expect(await page.locator('[data-testid^="city-building-"][data-fold-trigger], [data-testid^="hq-filter-"][data-fold-trigger]').count()).toBe(0)

    // OPEN: press a worker's row, the Invest door and the Ledger's Report in turn; the control pressed is open and lit while its fold stands
    for (const id of ['corp-worker', 'city-office-invest', 'corp-ledger-open']) {
      const trigger = page.getByTestId(id).first()
      if ((await trigger.count()) === 0 || !(await trigger.isEnabled())) continue
      await trigger.scrollIntoViewIfNeeded()
      const before = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      await trigger.click()
      await expect(page.locator('[data-detail-fold]').last()).toBeVisible()
      await expect(trigger, `${id} is open while its fold stands`).toHaveAttribute('aria-expanded', 'true')
      // lit: an accent outline; the chevron turned down
      expect(await trigger.evaluate((el) => getComputedStyle(el).outlineStyle), `${id} is not lit`).toBe('solid')
      const turned = await trigger.locator('svg.fold-mark').first().evaluate((el) => getComputedStyle(el).transform)
      expect(turned, `${id}'s chevron did not turn down`).not.toBe('none')
      // tied: the fold's left edge is the accent
      const edge = await page.locator('[data-detail-fold]').last().evaluate((el) => getComputedStyle(el).borderLeftColor)
      expect(edge).not.toBe(await page.locator('[data-detail-fold]').last().evaluate((el) => getComputedStyle(el).borderTopColor))
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'a fold made the page scroll sideways').toBeLessThanOrEqual(before)
      await page.screenshot({ path: `test-results/fold-mark/open-${id}-${glass.name}.png`, fullPage: true })
      await page.locator('[data-detail-fold]').last().locator('[data-detail-back]').first().click()
      await expect(page.locator('[data-detail-fold]')).toHaveCount(0)
      await expect(trigger, `${id} is closed again`).toHaveAttribute('aria-expanded', 'false')
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  })
}
