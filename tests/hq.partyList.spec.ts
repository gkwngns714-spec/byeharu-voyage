import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { corpWorld } from './corpWorld.fixture'
import { serveWorldImage } from './worldImage.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// Assign, the worker sheet and the standing-route row are a standing job's doors: hidden at launch (UX plan B4, s.3; launch list `jobs`)
hiddenAtLaunch('jobs')

// THE PARTY'S JOBS ON HQ, SHORT, AND EVERY WORD IN ITS BOX (owner row 407, 2026-12-07: *"when pressed party in HQ, there comes a list
// words that are outside boxes and again, a long list that goes too far. i want you to fix this"*; AssignSheet.tsx LandAssign).
// A company of high levels is offered the Land's whole catalogue (88 jobs in the `veteran` world): the sheet drew them all as tiles,
// 5,816 px of them at 390 and 10,896 px at 1,440 (one tile a line in the desk's 337-px column), under a foot that stood over them.
// Now, at 390 and 1,440:
//   * the sheet lists the best four by the served XP an hour, then "All jobs · n": its height is bounded and the same whatever is pressed;
//   * All jobs opens the panel at the window's right edge with every job, best first; nothing under it moves;
//   * a press there picks the job, the panel leaves, the foot says its terms, and no row of the sheet or of HQ has moved;
//   * no run of text leaves a box it stands in, none is cut with "…", none is under 13 px, and nothing scrolls sideways.

const GLASSES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

/** Every run of text under `root` that leaves a box it stands in (any block ancestor up to `root`), or is cut by one. */
async function wordsOutside(root: Locator): Promise<string[]> {
  return root.evaluate((top) => {
    const out: string[] = []
    const walker = document.createTreeWalker(top, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = (n.textContent ?? '').trim()
      if (!text) continue
      const range = document.createRange()
      range.selectNodeContents(n)
      const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
      if (rects.length === 0) continue
      let scrolls = false
      for (let p = n.parentElement; p; p = p === top ? null : p.parentElement) {
        const cs = getComputedStyle(p)
        if (cs.display === 'inline' || cs.display === 'contents') continue
        const box = p.getBoundingClientRect()
        // a box that scrolls down holds what is scrolled out of it: of it and of every box round it only the sides are asked
        scrolls ||= cs.overflowY === 'auto' || cs.overflowY === 'scroll'
        const bad = rects.find((r) => r.left < box.left - 1 || r.right > box.right + 1 || (!scrolls && (r.top < box.top - 2 || r.bottom > box.bottom + 2)))
        if (bad) {
          out.push(`${JSON.stringify(text)} leaves <${p.tagName.toLowerCase()} ${p.getAttribute('data-testid') ?? p.className.toString().slice(0, 40)}> by ${Math.round(Math.max(box.left - bad.left, bad.right - box.right, box.top - bad.top, bad.bottom - box.bottom))}px`)
          break
        }
      }
    }
    return out
  })
}

/** The smallest type under `root`, in px, with its words. */
async function smallestType(root: Locator): Promise<{ px: number; text: string }> {
  return root.evaluate((top) => {
    let least = { px: Infinity, text: '' }
    const walker = document.createTreeWalker(top, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = (n.textContent ?? '').trim()
      if (!text || !n.parentElement) continue
      const px = parseFloat(getComputedStyle(n.parentElement).fontSize)
      if (px < least.px) least = { px, text }
    }
    return least
  })
}

/** Where every row of HQ's worker list and of the sheet's short list stands (page coordinates do not serve: HQ scrolls in its own box). */
const places = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="corp-worker"], [data-testid="corp-assign-jobs"] > *, [data-testid="corp-assign-go"]')].map((el) => {
      const r = el.getBoundingClientRect()
      return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(',')
    }),
  )

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)

for (const glass of GLASSES)
  test.describe(`HQ > Party at ${glass.width}`, () => {
    test.use({ locale: 'en-US', viewport: glass })
    test('the jobs are a short list, the rest a press away in the side panel, every word in its box', async ({ page, request, baseURL }, info) => {
      test.setTimeout(900_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await corpWorld({ veteran: true }))
      await page.goto('city')
      await ready(page)
      const party = page.locator('[data-testid="corp-worker"][data-kind="party"]')
      await expect(party).toBeVisible({ timeout: 300_000 })
      await party.click()
      const sheet = page.getByTestId('hq-sheet-assign')
      const list = sheet.getByTestId('corp-assign-jobs')
      const rows = list.getByTestId('corp-assign-job')
      await expect(rows.first()).toBeVisible({ timeout: 120_000 })

      // SHORT: the best four by the served XP an hour, then the one press to the rest
      const offered = Number(await sheet.getByTestId('corp-assign-land').getAttribute('data-options'))
      expect(offered, 'the veteran world offers no long list').toBeGreaterThan(20)
      await expect(rows).toHaveCount(4)
      const all = sheet.getByTestId('corp-assign-all')
      await expect(all).toHaveText(`All jobs · ${offered}`)
      const xp = await rows.evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-xp-hour'))))
      expect(xp, 'the short list is not the best XP an hour first').toEqual([...xp].sort((a, b) => b - a))
      const listBox = (await list.boundingBox())!
      const sheetBox = (await sheet.boundingBox())!
      console.log(`@${glass.width}: ${offered} jobs offered; the list is ${Math.round(listBox.height)} px, the sheet ${Math.round(sheetBox.height)} px`)
      expect(listBox.height, 'the job list is long').toBeLessThanOrEqual(5 * 72)
      expect(sheetBox.height, 'the sheet is taller than the glass').toBeLessThanOrEqual(glass.height)
      expect(await wordsOutside(sheet), 'a word leaves its box on the sheet').toEqual([])
      expect((await smallestType(sheet)).px, `type under 13 px: ${JSON.stringify(await smallestType(sheet))}`).toBeGreaterThanOrEqual(13)
      await expect(sheet).not.toContainText(/…|\.\.\.|—/)
      expect(await sideways(page), 'HQ scrolls sideways').toBe(false)
      await sheet.scrollIntoViewIfNeeded()
      await page.screenshot({ path: info.outputPath(`party-list-${glass.width}.png`) })

      // A PRESS ONLY SELECTS: nothing moves
      const before = await places(page)
      await rows.nth(1).click()
      await expect(rows.nth(1)).toHaveAttribute('aria-pressed', 'true')
      await expect(sheet.getByTestId('corp-assign-terms')).toHaveAttribute('data-job', (await rows.nth(1).getAttribute('data-job'))!)
      expect(await places(page), 'picking a job moved a row').toEqual(before)
      expect(await wordsOutside(sheet), 'a word leaves its box once a job is picked').toEqual([])

      // ALL JOBS: the panel at the window's right edge, every job, best first; the page under it has not moved
      await all.click()
      const tray = page.getByTestId('corp-assign-all-tray')
      await expect(tray).toBeVisible()
      await expect(tray).toHaveAttribute('data-tray-mode', 'side')
      const every = tray.getByTestId('corp-assign-job')
      await expect(every).toHaveCount(offered)
      // the slide has ended once the panel's right edge is the window's
      await expect.poll(async () => Math.round(((await tray.boundingBox())?.x ?? 0) + ((await tray.boundingBox())?.width ?? 0)), { message: 'the panel is not at the right edge' }).toBe(glass.width)
      const trayBox = (await tray.boundingBox())!
      expect(trayBox.y, 'the panel starts over the glass').toBeGreaterThanOrEqual(0)
      expect(trayBox.y + trayBox.height, 'the panel runs past the glass').toBeLessThanOrEqual(glass.height)
      if (glass.width >= 1024) expect(trayBox.width, 'on a desk the panel is a side panel, not the whole glass').toBeLessThan(glass.width / 2)
      expect(await places(page), 'opening All jobs moved a row').toEqual(before)
      const allXp = await every.evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-xp-hour'))))
      expect(allXp, 'All jobs is not the best XP an hour first').toEqual([...allXp].sort((a, b) => b - a))
      expect(await wordsOutside(tray), 'a word leaves its box in All jobs').toEqual([])
      expect((await smallestType(tray)).px, `type under 13 px: ${JSON.stringify(await smallestType(tray))}`).toBeGreaterThanOrEqual(13)
      await expect(tray).not.toContainText(/…|\.\.\.|—/)
      expect(await sideways(page), 'All jobs scrolls the page sideways').toBe(false)
      await page.screenshot({ path: info.outputPath(`party-all-${glass.width}.png`) })

      // A JOB FROM THE PANEL: picked, the panel leaves, the foot says its terms; the short list is as it stood
      const last = every.nth(offered - 1)
      const far = (await last.getAttribute('data-job'))!
      await last.scrollIntoViewIfNeeded()
      expect(await wordsOutside(tray), 'a word leaves its box at the foot of All jobs').toEqual([])
      await last.click()
      await expect(tray).toHaveCount(0)
      await expect(sheet.getByTestId('corp-assign-terms')).toHaveAttribute('data-job', far)
      await expect(all).toHaveAttribute('aria-pressed', 'true')
      await expect(rows.nth(1)).toHaveAttribute('aria-pressed', 'false')
      expect(await places(page), 'picking from All jobs moved a row').toEqual(before)
      expect(await wordsOutside(sheet), 'a word leaves its box once a far job is picked').toEqual([])
      await page.screenshot({ path: info.outputPath(`party-picked-${glass.width}.png`) })

      // ASSIGN sends her on it; her own sheet keeps its words in their boxes too
      await sheet.getByTestId('corp-assign-go').click()
      await expect(sheet).toHaveCount(0, { timeout: 120_000 })
      await expect(party).toHaveAttribute('data-state', 'working', { timeout: 120_000 })
      expect(await wordsOutside(party), 'a word leaves the party row').toEqual([])
      await party.click()
      const hers = page.getByTestId('hq-sheet-worker')
      await expect(hers.getByTestId('corp-sheet-action')).toBeVisible({ timeout: 60_000 })
      expect(await wordsOutside(hers), 'a word leaves its box on the party sheet').toEqual([])
      expect(await sideways(page), 'the party sheet scrolls sideways').toBe(false)
      await page.screenshot({ path: info.outputPath(`party-sheet-${glass.width}.png`) })
    })
  })
