import { test, expect } from '@playwright/test'
import { PHONE, reachable, ready } from './appReady.fixture'

// THE MENU OPENED WHILE THE LAST SCREEN IS STILL ON ITS WAY STAYS OPEN (2026-12-06; the intermittent red of nav.geometry.spec.ts
// "shell: one top bar…": `locator.click` on the Menu's "You" tile, "element was detached from the DOM", for seven minutes).
//
// The router moves its location inside a React TRANSITION (react-router's BrowserRouter wraps every location change in
// `startTransition`): the address bar says /compendium at once, but the screens — and the NavBar's `useLocation()` — still read
// /rank until the new screen is ready to draw. A Menu pressed in that gap was stored as "opened on /rank"; when the Codex landed the
// NavBar read /compendium, decided the tray belonged to another route, and shut it under the finger. On CI the gap was the Codex's
// 629 rows rendering on a loaded runner; on a player's slow phone it is the same gap. The trace's frames showed it: the Menu open
// over the Rank screen with the URL already on /compendium, then gone.
//
// Here the gap is held open on purpose: the Codex's script is not served until the Menu is open, so the router's transition
// suspends (the route's Suspense boundary is the one Rank already filled, so React keeps Rank on the glass). Then the script is
// let through, the Codex draws, and the Menu must still be the SAME panel node, and its "You" tile must take the press.

test.use({ viewport: PHONE })

test('menu: opened while the next screen is still loading, it stays open when that screen lands', async ({ page, request, baseURL }) => {
  test.setTimeout(420_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)

  let release!: () => void
  const held = new Promise<void>((r) => (release = r))
  let asked = 0
  await page.route(/\/assets\/CompendiumScreen-[^/]*\.js$/, async (route) => {
    asked++
    await held
    await route.continue()
  })

  await page.goto('rank')
  await ready(page)
  const h1 = page.getByTestId('top-bar').locator('h1:visible')
  await expect(h1).toHaveText('Rank', { timeout: 60_000 })

  // the Codex pressed from the Menu: the address moves, the Rank screen stays while the Codex's script is held
  await page.getByTestId('nav-cell-cabin').click()
  await page.getByTestId('nav-group-panel').locator('a[href$="/compendium"]').click()
  await expect(page).toHaveURL(/\/compendium$/)
  await expect(page.getByTestId('nav-group-panel')).toHaveCount(0)
  await expect.poll(() => asked, { message: "the Codex's script was never asked for: the held route matches nothing" }).toBeGreaterThan(0)
  await expect(h1, 'the router committed the Codex before its script came: the gap this spec needs is not there').toHaveText('Rank')

  // the Menu pressed in the gap
  await page.getByTestId('nav-cell-cabin').click()
  await expect(page.getByTestId('nav-group-panel')).toBeVisible()
  await page.getByTestId('nav-group-panel').evaluate((el) => el.setAttribute('data-probe', 'first'))

  // the Codex lands
  release()
  await expect(h1).toHaveText('Codex', { timeout: 60_000 })
  // a few frames and the beat's half-second for anything that follows the commit
  await page.waitForTimeout(1_000)
  await expect(page.getByTestId('nav-group-panel'), 'the Menu shut itself when the screen it was opened over landed').toBeVisible()
  expect(
    await page.getByTestId('nav-group-panel').getAttribute('data-probe'),
    'the Menu is not the panel that was opened: it was re-mounted',
  ).toBe('first')

  // and its tile takes the press (the line that timed out on CI)
  await page.getByTestId('nav-group-panel').locator('a[href$="/you"]').click({ timeout: 30_000 })
  await expect(page).toHaveURL(/\/you$/)
  await expect(page.getByTestId('nav-group-panel')).toHaveCount(0)
})
