import { test, expect, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// RENEWAL 2 (2026-12-04, docs/design/renewal-2026-12-03/b-port.md): the screens a player meets about herself (the front of the
// game, the founding, You, the logbook) are drawn in the port's language: a picture leads, ONE paper holds the one decision
// with its one brass button, figures stand on the desk with thick bars. These are the laws of that language, read off the
// running screens at a phone and at the owner's short desktop: the picture and the paper are there, a press moves nothing,
// nothing scrolls sideways, and the one button is big enough to press.

const GLASSES = [
  { width: 390, height: 844 },
  { width: 1440, height: 731 },
] as const

const lit = () =>
  patchedWorldImage('renewal-player-lit', async (pg) => {
    await pg.exec(`update public.world_config set value = 'true'::jsonb where key = 'logbook_enabled'`)
  })

async function noSideways(page: Page, where: string) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${where}: the page scrolls sideways`).toBe(true)
}

const box = async (page: Page, testid: string) => {
  const b = await page.getByTestId(testid).boundingBox()
  return b === null ? null : { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }
}

for (const glass of GLASSES) {
  test.describe(`the port's language, ${glass.width}×${glass.height}`, () => {
    test.use({ viewport: glass })

    test('the front of the game: a harbour, one paper, one brass button; changing the mode moves nothing', async ({ page, request, baseURL }) => {
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await page.goto('auth')
      const paper = page.getByTestId('auth-paper')
      await expect(paper).toBeVisible()
      await expect(paper).toHaveAttribute('data-paper', /.*/)
      await expect(page.locator('[data-paper]')).toHaveCount(1)
      await expect(page.getByTestId('auth-picture')).toHaveAttribute('data-scene', 'harbour')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Byeharu Voyage')
      const submit = paper.locator('button[type="submit"]')
      const toggle = paper.locator('button[type="button"]')
      const before = { paper: await box(page, 'auth-paper'), submit: await submit.boundingBox(), toggle: await toggle.boundingBox() }
      expect(before.submit!.height, 'the one brass button is at least 44 px').toBeGreaterThanOrEqual(44)
      // the whole paper stands on the first glass: the button is pressed without scrolling
      expect(before.toggle!.y + before.toggle!.height, 'the paper ends inside the glass').toBeLessThanOrEqual(glass.height)
      await toggle.click()
      await expect(submit).toHaveText('Create account')
      expect({ paper: await box(page, 'auth-paper'), submit: await submit.boundingBox(), toggle: await toggle.boundingBox() }, 'the mode press moved the paper').toEqual(before)
      await noSideways(page, 'the front')
    })

    test('founding: the harbour with her one ship, and the paper with the name, the country and Start', async ({ page, request, baseURL }) => {
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await page.goto('ui/gates/found')
      await ready(page)
      const paper = page.getByTestId('found-form')
      await expect(paper).toBeVisible({ timeout: 120_000 })
      await expect(paper).toHaveAttribute('data-paper', /.*/)
      await expect(page.locator('[data-paper]')).toHaveCount(1)
      await expect(page.getByTestId('found-picture')).toHaveAttribute('data-scene', 'harbour')
      const start = page.getByTestId('found-start')
      await expect(start).toBeDisabled() // no name yet
      expect((await start.boundingBox())!.height, 'Start is at least 44 px').toBeGreaterThanOrEqual(44)
      // choosing a country only selects: the field, the picker and the button stay where they were. The country is brought onto the
      // glass first (2026-12-11: the founding map, owner row 412 slice 2, stands over the picker, so at 1440×731 England is under the
      // fold, and the click's own scroll-into-view moved the paper 380 px; a dispatched press measured nothing moved)
      await page.getByTestId('nation-ENG').scrollIntoViewIfNeeded()
      const before = [await box(page, 'nation-picker'), await box(page, 'found-start'), await box(page, 'found-form')]
      await page.getByTestId('nation-ENG').click()
      await expect(page.getByTestId('nation-ENG')).toHaveAttribute('aria-checked', 'true')
      expect([await box(page, 'nation-picker'), await box(page, 'found-start'), await box(page, 'found-form')], 'choosing a country moved the paper').toEqual(before)
      await page.locator('#house-name').fill('Casa Nova')
      await expect(start).toBeEnabled()
      await noSideways(page, 'the founding')
    })

    test('You: her harbour with her ship, her name on its plate, her figures as bars; the logbook lists by a press that moves nothing', async ({ page, request, baseURL }) => {
      hiddenAtLaunch('you')
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveWorldImage(page, await lit())
      await page.goto('you')
      await ready(page)
      const picture = page.getByTestId('you-picture')
      await expect(picture).toHaveAttribute('data-scene', 'harbour')
      // the name is a plate on the picture, whole (the mark names.whole reads), and it stands inside the picture
      const name = page.getByTestId('you-plate-name')
      await expect(name.locator('[data-name]')).not.toHaveText('')
      const p = (await picture.boundingBox())!
      const n = (await name.boundingBox())!
      expect(n.x >= p.x && n.x + n.width <= p.x + p.width + 0.5 && n.y >= p.y && n.y + n.height <= p.y + p.height + 0.5, 'the name plate stands inside the picture').toBe(true)
      // the title, the Reputation's day, the room and the levels are bars
      for (const id of ['levels-title', 'you-reputation', 'you-room', 'you-levels']) expect(await page.getByTestId(id).locator('[data-track]').count(), `${id} draws a bar`).toBeGreaterThan(0)
      await noSideways(page, 'You')

      await page.getByTestId('you-logbook-door').click()
      await expect(page.getByTestId('logbook-totals')).toBeVisible()
      const tabs = page.getByRole('tablist')
      const before = [await tabs.boundingBox(), await box(page, 'logbook-totals')]
      await page.getByRole('tab', { name: 'Hulls' }).click()
      await expect(page.locator('[data-testid="logbook-slot"] [data-ship-mark]').first()).toBeVisible()
      expect([await tabs.boundingBox(), await box(page, 'logbook-totals')], 'choosing a collection moved the choice').toEqual(before)
      await page.getByRole('tab', { name: 'Goods' }).click()
      await expect(page.getByTestId('logbook-set').first()).toBeVisible()
      expect([await tabs.boundingBox(), await box(page, 'logbook-totals')], 'choosing a collection moved the choice').toEqual(before)
      await noSideways(page, 'the logbook')
    })
  })
}
