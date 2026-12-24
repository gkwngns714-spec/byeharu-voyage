import { test, expect, type Page } from '@playwright/test'
import { reachable, PHONE } from './appReady.fixture'

// THE FRONT PAGE (2026-12-24, owner: "there is no website for the game"; src/features/front/FrontPage.tsx, src/app/frontDoor.ts).
// A signed-out visitor at the game's own address reads what the game is, sees real screens of it, and has one Play and a Sign in.
// A signed-in player goes straight into the game and the front page is never drawn. Deep links and /auth keep working on the
// sub-path, through a refresh and through GitHub Pages' 404 turn (public/404.html -> `?/path`).
//
// The served build is a LOCAL build with no auth server, so a signed-out visitor is stood at the door through
// `window.__BV_AUTH_FIXTURE__` (`email: null`, store/authFixture.ts), which a cloud build never reads.

const NOT_SERVED = (base: string | undefined) => `nothing served at ${base} — run \`npm run preview\` (or set PLAYWRIGHT_BASE_URL) and re-run`
const GLASSES = [PHONE, { width: 1440, height: 900 }] as const
/** The game's own script (src/app/Root.tsx fetches it apart from the first one). */
const GAME_SCRIPT = /\/assets\/App-[^/]+\.js$/

/** Nobody is signed in. `known`: someone signed in on this browser before (store/knownBrowser.ts), so the game's script loads first
 *  and its route table draws the page; a browser with no mark is drawn the page by the first script alone. */
const visitor = (page: Page, known = false) =>
  page.addInitScript((k) => {
    ;(window as unknown as { __BV_AUTH_FIXTURE__?: { email: null } }).__BV_AUTH_FIXTURE__ = { email: null }
    if (k) localStorage.setItem('bv:signed-in', '1')
  }, known)

/** Was the front page ever in the document? Asked of every frame from the first, so a flash counts. */
const watchFront = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __sawFront?: boolean }
    w.__sawFront = false
    new MutationObserver(() => {
      if (document.querySelector('[data-testid="front"]')) w.__sawFront = true
    }).observe(document, { childList: true, subtree: true })
  })
const sawFront = (page: Page) => page.evaluate(() => (window as unknown as { __sawFront?: boolean }).__sawFront)

const submit = (page: Page) => page.getByTestId('auth-paper').locator('button[type="submit"]')
const noSidewaysScroll = async (page: Page, where: string) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${where}: the page scrolls sideways`).toBeLessThanOrEqual(0)

for (const glass of GLASSES) {
  test.describe(`The front page at ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass })

    test('a new visitor reads the page before the game is fetched; Play opens Create account; Back returns', async ({ page, request, baseURL }, info) => {
      test.skip(!(await reachable(request, baseURL ?? '')), NOT_SERVED(baseURL))
      await visitor(page)
      // the game's script is held on the wire: the page must stand without it
      let held = 0
      let release: () => void = () => undefined
      const gate = new Promise<void>((r) => (release = r))
      await page.route(GAME_SCRIPT, async (route) => {
        held++
        await gate
        await route.continue()
      })
      await page.goto('')
      const front = page.getByTestId('front')
      await expect(front).toBeVisible({ timeout: 60_000 })
      await expect(page).toHaveTitle('Byeharu Voyage: a trading game')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Byeharu Voyage')
      await expect(front).toContainText('A trading game.')

      // real pictures, each landed (the later two are fetched as they near the glass)
      for (const shot of ['hq', 'trade', 'map']) {
        const img = page.getByTestId(`front-shot-${shot}`).locator('img')
        await img.scrollIntoViewIfNeeded()
        await expect.poll(() => img.evaluate((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth), { message: `${shot}: the picture did not land`, timeout: 30_000 }).toBeGreaterThan(300)
        expect((await img.getAttribute('alt'))?.length, `${shot}: the picture says nothing to a screen reader`).toBeGreaterThan(10)
        const box = (await img.boundingBox())!
        expect(box.x, `${shot}: the picture starts off the glass`).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width, `${shot}: the picture runs off the glass`).toBeLessThanOrEqual(glass.width)
      }
      await noSidewaysScroll(page, 'front')
      // a wide glass is used: the first picture stands beside the words, not under them
      if (glass.width >= 1024) {
        const words = (await page.getByRole('heading', { level: 1 }).boundingBox())!
        const picture = (await page.getByTestId('front-shot-hq').locator('img').boundingBox())!
        expect(picture.x, 'the first picture is not beside the words').toBeGreaterThan(words.x + words.width)
        expect(picture.x + picture.width, 'the page keeps to a narrow column').toBeGreaterThan(glass.width * 0.85)
      }
      // every press is a finger wide and tall
      for (const press of await page.locator('[data-testid="front"] button').all()) {
        const box = (await press.boundingBox())!
        expect(Math.min(box.width, box.height), `"${await press.innerText()}" is under 44 px`).toBeGreaterThanOrEqual(44)
      }
      await expect(page.getByTestId('front-play')).toHaveCount(2)
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: info.outputPath(`front-${glass.width}.png`), fullPage: true })

      // Play: the game is let through, and its sign-up paper opens
      await page.getByTestId('front-play').first().click()
      release()
      await expect(submit(page)).toHaveText('Create account', { timeout: 60_000 })
      expect(held, 'the held address is not the game\'s script: this test held nothing').toBeGreaterThan(0)
      await expect(page).toHaveURL(/\/byeharu-voyage\/auth\?mode=signup$/)
      await noSidewaysScroll(page, 'sign-up')
      // Back: the front page again (the route table draws it now), and the paper's name leads there too
      await page.goBack()
      await expect(front).toBeVisible({ timeout: 30_000 })
      await page.goForward()
      await page.getByTestId('auth-front').click()
      await expect(front).toBeVisible({ timeout: 30_000 })
      await expect(page).toHaveURL(/\/byeharu-voyage\/$/)
    })

    test('Sign in opens the sign-in paper, on a new browser and on one she signed in on before', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), NOT_SERVED(baseURL))
      await visitor(page)
      await page.goto('')
      await page.getByTestId('front-signin').first().click()
      await expect(submit(page)).toHaveText('Sign in', { timeout: 60_000 })
      await expect(page).toHaveURL(/\/auth\?mode=signin$/)
      // a browser someone signed in on: the game's route table draws the same page, and Play still means a new account
      await page.evaluate(() => localStorage.setItem('bv:signed-in', '1'))
      await page.goto('')
      await expect(page.getByTestId('front')).toBeVisible({ timeout: 60_000 })
      await page.getByTestId('front-play').first().click()
      await expect(submit(page)).toHaveText('Create account', { timeout: 60_000 })
      // a bare /auth still asks the browser's own mark (tests/auth.signUp.spec.ts)
      await page.goto('auth')
      await expect(submit(page)).toHaveText('Sign in', { timeout: 60_000 })
    })

    test('a signed-in player goes straight into the game: the front page is never drawn', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), NOT_SERVED(baseURL))
      await watchFront(page)
      await page.addInitScript(() => {
        ;(window as unknown as { __BV_AUTH_FIXTURE__?: { email: string } }).__BV_AUTH_FIXTURE__ = { email: 'captain@example.test' }
      })
      await page.goto('')
      await expect(page).toHaveURL(/\/city$/, { timeout: 60_000 })
      await expect(page.getByTestId('nav-bar')).toBeVisible({ timeout: 60_000 })
      expect(await sawFront(page), 'the front page was drawn to a signed-in player').toBe(false)
    })

    test('a refresh and a deep link hold on the sub-path', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), NOT_SERVED(baseURL))
      await visitor(page)
      await page.goto('')
      await expect(page.getByTestId('front')).toBeVisible({ timeout: 60_000 })
      await page.reload()
      await expect(page.getByTestId('front')).toBeVisible({ timeout: 60_000 })
      await expect(page).toHaveURL(/\/byeharu-voyage\/$/)
      // GitHub Pages' turn for a path it has no file for (public/404.html): `?/auth&mode=signin` is /auth?mode=signin
      await page.goto('?/auth&mode=signin')
      await expect(submit(page)).toHaveText('Sign in', { timeout: 60_000 })
      await expect(page).toHaveURL(/\/byeharu-voyage\/auth\?mode=signin$/)
      await expect(page.getByTestId('front')).toHaveCount(0)
      await page.reload()
      await expect(submit(page)).toHaveText('Sign in', { timeout: 60_000 })
      // a screen's own address, signed out: the sign-in page as before, not the front page
      await page.goto('?/command')
      await expect(page).toHaveURL(/\/auth$/, { timeout: 60_000 })
      await expect(page.getByTestId('auth-paper')).toBeVisible()
    })
  })
}

test('a pasted link has a title, a line and a picture the site serves', async ({ page, request, baseURL }) => {
  test.skip(!(await reachable(request, baseURL ?? '')), NOT_SERVED(baseURL))
  const html = await (await request.get(baseURL ?? '')).text()
  const meta = (key: string) => html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`))?.[1] ?? ''
  expect(html).toContain('<title>Byeharu Voyage: a trading game</title>')
  expect(meta('description').length).toBeGreaterThan(40)
  expect(meta('og:title')).toBe('Byeharu Voyage: a trading game')
  expect(meta('og:description').length).toBeGreaterThan(40)
  expect(meta('twitter:card')).toBe('summary_large_image')
  // a preview reads a whole address; the same file is served under this build's own base
  const image = meta('og:image')
  expect(image).toMatch(/^https:\/\/.+\/byeharu-voyage\/front\/share\.jpg$/)
  expect(meta('twitter:image')).toBe(image)
  const served = await request.get(new URL('front/share.jpg', baseURL).href)
  expect(served.ok(), 'the share picture is not served').toBe(true)
  expect(served.headers()['content-type']).toContain('image/jpeg')
  // a signed-in tab's title still ends with the name alone (tests/nav.geometry.spec.ts reads each route's)
  await page.goto('ui')
  await expect(page).toHaveTitle('Byeharu Voyage: a trading game')
})
