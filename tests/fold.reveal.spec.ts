import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// A FOLD OPENED OUT OF SIGHT IS BROUGHT ONTO THE GLASS (the play reviews of 2026-12-06: desktop 11, phone 10; components/ui/Fold.tsx
// `useRevealOpened`, foldPlace.ts `revealOpened`). Invest on HQ and Orders on Trade opened under the glass's foot (or behind the tab
// bar) and only the chevron turned. THE LAW: pressed where its fold opens in sight, the page does not move at all; pressed at the
// glass's foot, the page scrolls by the least that shows the fold's head, the control pressed stays on the glass, and the fold's close
// gives the page back as it stood at the press.

test.use({ locale: 'en-US' })

test.beforeEach(async ({ request, baseURL }) => {
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
})

/** The scroll of the box that scrolls round `el`, once it has stopped moving (a smooth scroll takes a few frames). */
async function restingScroll(el: Locator): Promise<number> {
  const read = () =>
    el.evaluate((node) => {
      for (let p = node.parentElement; p; p = p.parentElement) {
        const y = getComputedStyle(p).overflowY
        if ((y === 'auto' || y === 'scroll') && p.scrollHeight > p.clientHeight) return Math.round(p.scrollTop)
      }
      return Math.round(document.scrollingElement?.scrollTop ?? 0)
    })
  let was = await read()
  for (let i = 0; i < 40; i++) {
    await el.page().waitForTimeout(150)
    const now = await read()
    if (now === was) return now
    was = now
  }
  return was
}

/** Where the glass ends: the window's foot, or the top of the phone's tab bar standing over it. */
async function glassFoot(page: Page): Promise<number> {
  return page.evaluate(() => {
    const bar = document.querySelector('[data-testid="nav-bar"]')?.getBoundingClientRect()
    // a phone's bar across the foot; from `lg` the nav is a rail down the side, never the foot
    return bar && bar.height > 0 && bar.top > window.innerHeight / 2 && bar.top < window.innerHeight ? bar.top : window.innerHeight
  })
}

/** Bring the control to the glass's head or foot (as the player would have scrolled), and wait for the page to stand still. */
async function place(control: Locator, where: 'start' | 'end') {
  await control.evaluate((el, block) => el.scrollIntoView({ block, behavior: 'instant' as ScrollBehavior }), where)
  if (where === 'end') {
    // at the very foot: under the tab bar on a phone, so lift it just over the bar
    const foot = await glassFoot(control.page())
    await control.evaluate((el, f) => {
      const r = el.getBoundingClientRect()
      if (r.bottom > f) {
        for (let p = el.parentElement; p; p = p.parentElement) {
          const y = getComputedStyle(p).overflowY
          if ((y === 'auto' || y === 'scroll') && p.scrollHeight > p.clientHeight) {
            p.scrollTop += r.bottom - f + 2
            return
          }
        }
        document.scrollingElement!.scrollTop += r.bottom - f + 2
      }
    }, foot)
  }
  return restingScroll(control)
}

/** A glass tall enough that the fold opens on it wherever the page stands: the page's own height, and the room for a fold under its foot.
 *  (A fixed 2400 held on a developer's page and not on CI's, whose goods list stood 50 px longer: the fold's head then opened under the
 *  glass and the page was rightly brought to it. The law is about a glass that is tall enough, so the glass is made so.) */
async function tallGlass(control: Locator): Promise<number> {
  const page = control.page()
  const content = await control.evaluate((el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const y = getComputedStyle(p).overflowY
      if ((y === 'auto' || y === 'scroll') && p.scrollHeight > p.clientHeight) return p.scrollHeight
    }
    return document.documentElement.scrollHeight
  })
  return Math.max(2400, content + (page.viewportSize()?.height ?? 0) + 400)
}

/** Press `control` at the glass's head: nothing moves. Then at its foot: the fold's head comes onto the glass and the control stays. */
async function law(page: Page, what: string, control: Locator, fold: Locator, close: () => Promise<void>) {
  // IN SIGHT: on a glass tall enough that the control's fold opens on it wherever the page stands, nothing moves
  const size = page.viewportSize()!
  await page.setViewportSize({ width: size.width, height: await tallGlass(control) })
  await atHead(what, control, fold, close)
  // OUT OF SIGHT: on the review's own glass, at its foot
  await page.setViewportSize(size)
  await atFoot(page, what, control, fold, close)
}

/** The page at rest: the control's place unchanged for three reads half a second apart (CI 2026-12-06, Trade at 390: the bill above
 *  Orders was still filling after it showed, and the press was measured against a page that had not finished laying out). */
async function atRest(control: Locator) {
  let last = Number.NaN
  let same = 0
  for (let i = 0; i < 60 && same < 3; i++) {
    const y = (await control.boundingBox())?.y ?? Number.NaN
    same = Math.abs(y - last) < 0.5 ? same + 1 : 0
    last = y
    await control.page().waitForTimeout(500)
  }
}

async function atHead(what: string, control: Locator, fold: Locator, close: () => Promise<void>) {
  // AT THE HEAD: its fold opens in sight, and the page does not move
  await atRest(control)
  await place(control, 'start')
  await atRest(control)
  const top = await restingScroll(control)
  const y = (await control.boundingBox())!.y
  await control.click()
  await expect(fold).toBeVisible({ timeout: 60_000 })
  expect(await restingScroll(control), `${what} pressed at the glass's head moved the page`).toBe(top)
  expect(Math.round((await control.boundingBox())!.y), `${what} moved under the finger`).toBe(Math.round(y))
  await close()
  await expect(fold).toHaveCount(0)
}

async function atFoot(page: Page, what: string, control: Locator, fold: Locator, close: () => Promise<void>) {
  // AT THE FOOT: the fold would open out of sight; its head is brought onto the glass, the control stays on it
  const before = await place(control, 'end')
  await control.click()
  await expect(fold).toBeVisible({ timeout: 60_000 })
  const after = await restingScroll(control)
  const foot = await glassFoot(page)
  const head = (await fold.boundingBox())!
  const pressed = (await control.boundingBox())!
  console.log(`${what}: scrolled ${after - before} px; the fold's head at ${Math.round(head.y)} of a glass ending at ${Math.round(foot)}; the control at ${Math.round(pressed.y)}`)
  expect(after, `${what}: the page did not bring the fold onto the glass`).toBeGreaterThan(before)
  expect(head.y + Math.min(head.height, 100), `${what}: the fold's head is still under the glass's foot`).toBeLessThanOrEqual(foot)
  expect(pressed.y, `${what}: the control pressed was scrolled off the glass`).toBeGreaterThanOrEqual(0)
  await page.screenshot({ path: test.info().outputPath(`${what}.png`) })
  await close()
  await expect(fold).toHaveCount(0)
}

test('HQ at 1440×731: Invest pressed at the glass foot opens onto the glass; at its head it moves nothing; closed, HQ is back', async ({ page }) => {
  hiddenAtLaunch('invest')
  test.setTimeout(600_000)
  await page.setViewportSize({ width: 1440, height: 731 })
  await page.goto('city')
  await ready(page)
  await expect(page.getByTestId('city-picture')).toBeVisible({ timeout: 300_000 })
  await expect(page.locator('.animate-pulse')).toHaveCount(0, { timeout: 120_000 })
  const invest = page.getByTestId('city-office-invest')
  const sheet = page.getByTestId('hq-sheet-invest')
  await law(page, 'hq-invest-1440', invest, sheet, async () => {
    await sheet.locator('[data-detail-back]').first().click()
  })
  // closed at the foot, HQ is where it stood at the press (the scroll-back law, Fold.tsx useScrollBack)
  const before = await place(invest, 'end')
  await invest.click()
  await expect(sheet).toBeVisible()
  await restingScroll(invest)
  await sheet.locator('[data-detail-back]').first().click()
  await expect(sheet).toHaveCount(0)
  expect(await restingScroll(invest), 'the close did not give HQ back as it stood at the press').toBe(before)
})

test('Trade at 390×844: Orders pressed over the tab bar opens onto the glass', async ({ page }) => {
  test.setTimeout(600_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('command')
  await ready(page)
  const orders = page.getByTestId('command-queue')
  await expect(orders).toBeVisible({ timeout: 120_000 })
  await expect(page.locator('[data-testid="trade-good"][data-buy]').first()).toBeVisible({ timeout: 120_000 })
  // the page at rest first: docked, a phone opens the city's best good once its market and sales land (Trade.tsx); measured before that,
  // the bill opening above Orders moved it (CI 2026-12-06: 1824 -> 1708 with no scroll)
  await expect(page.getByTestId('good-detail')).toBeVisible({ timeout: 120_000 })
  await law(page, 'trade-orders-390', orders, page.getByTestId('command-queue-page'), async () => {
    await orders.click()
  })
})
