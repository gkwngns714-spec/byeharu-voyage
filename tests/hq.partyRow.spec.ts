import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { corpWorld } from './corpWorld.fixture'
import { serveWorldImage } from './worldImage.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// THE LAUNCH LIST (owner row 410): this file is about a part hidden at launch; it runs again the day the part is shown.
hiddenAtLaunch('land')

// THE PARTY'S ROW AT 320 PX (the phone review of 2026-12-06, finding 16: "Ir / on / · / Ib / er / ia"; src/features/city/corp/WorkerRow.tsx).
// The party sent to dig Iron at home, HQ's worker list on a 320-px glass: its figures ("5.5 goods / h", "XP / h") turn onto lines of
// their own at the right, and the name and the action keep the row's middle: no word is broken a letter a line, nothing scrolls sideways.

test.use({ locale: 'en-US', viewport: { width: 320, height: 700 } })

test('at 320 px the digging party keeps its action on whole words', async ({ page, request, baseURL }, info) => {
  test.setTimeout(600_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await serveWorldImage(page, await corpWorld())
  await page.goto('land')
  await ready(page)
  await expect(page.getByTestId('land-party')).toBeVisible({ timeout: 90_000 })
  await page.getByRole('tab', { name: /Mining/ }).click()
  await page.locator('[data-testid="land-job"][data-job="iron"]').click()
  const tray = page.getByTestId('land-send-tray')
  await tray.getByTestId('land-send').click()
  await expect(tray.getByTestId('land-send')).toHaveCount(0, { timeout: 30_000 })

  await page.goto('city')
  await ready(page)
  const row = page.locator('[data-testid="corp-worker"][data-kind="party"]')
  await expect(row).toBeVisible({ timeout: 120_000 })
  await row.scrollIntoViewIfNeeded()
  // its figures, once served
  await expect(row.getByTestId('corp-worker-figures')).not.toBeEmpty({ timeout: 60_000 })
  const action = row.getByTestId('corp-worker-action')
  const said = (await action.innerText()).trim()
  console.log(`party row at 320: action ${JSON.stringify(said)}, figures ${JSON.stringify((await row.getByTestId('corp-worker-figures').innerText()).replace(/\s+/g, ' '))}`)
  await page.screenshot({ path: info.outputPath('party-row-320.png') })
  // the middle column holds the longest word of its action whole: no word is broken inside
  const broken = await action.evaluate((el) => {
    const words = (el.textContent ?? '').split(/\s+/).filter(Boolean)
    const probe = document.createElement('span')
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
    el.appendChild(probe)
    const widest = Math.max(0, ...words.map((w) => { probe.textContent = w; return probe.getBoundingClientRect().width }))
    probe.remove()
    return { widest: Math.ceil(widest), room: Math.floor(el.getBoundingClientRect().width) }
  })
  expect(broken.room, `the action has ${broken.room} px for a word of ${broken.widest} px`).toBeGreaterThanOrEqual(broken.widest)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'HQ scrolls sideways').toBe(true)
})
