import { test, expect, type Page } from '@playwright/test'
import { PHONE, ready, reachable } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { LANGS } from './korean.paused'
import { hiddenAtLaunch } from './launchList.fixture'

// THE FLEET'S TOTALS, THE RENAME DOOR AND THE ROOM ROWS, ON THE PAGE (0354). The shipped world is LIT since 0370. A world set dark: the room card says "Not open yet" and draws no Buy, the fleet's page
// carries her totals line and Rename, and a rename shows on the row. A world with the room lit offers one Buy, and a press raises the ships a fleet may hold.

const lit = () => patchedWorldImage('fleet-room', async (pg) => {
  await pg.exec(`update public.world_config set value = 'true'::jsonb where key = 'fleet_room_bite'`)
})

// 0370 lit fleet room in the shipped world. The dark page is still proven, on a copy of the image with the switch set back (what a rollback of 0370 would show).
const dark = () => patchedWorldImage('fleet-room-dark', async (pg) => {
  await pg.exec(`update public.world_config set value = 'false'::jsonb where key = 'fleet_room_bite'`)
})

async function openFleets(page: Page) {
  await page.goto('fleets')
  await ready(page)
  await expect(page.getByTestId('fleet-row').first()).toBeVisible()
}

test.use({ viewport: PHONE })

test('dark: the room says it is not open and offers no press; the fleet shows her totals and takes a new name', async ({ page, request, baseURL }) => {
  hiddenAtLaunch('room')  // the Room card is hidden at launch (UX plan s.7 Fleets table: room)
  test.setTimeout(480_000)
  test.skip(!(await reachable(request, baseURL ?? '')), 'no served build')
  await serveWorldImage(page, await dark())
  await openFleets(page)

  const room = page.getByTestId('fleet-room')
  await expect(room).toBeVisible()
  await expect(room.getByTestId('fleet-room-dark')).toHaveText('Not open yet')
  await expect(room.getByTestId('fleet-room-buy')).toHaveCount(0)
  await expect(room.locator('button')).toHaveCount(0)
  // 2026-11-22 second play-test: the next place only, by level or by price, not the whole ladder
  // slice 5 (2026-11-23): the room is two bars; the next step is its marks, the level and the price ("Next:", "or", "Price" and "max 6" left the glass)
  await expect(room.getByTestId('fleet-room-fleet').getByTestId('fleet-room-next')).toContainText('Trading level 1 / 3')
  await expect(room.getByTestId('fleet-room-fleet').getByTestId('fleet-room-next')).toContainText('20,000')
  await expect(room.getByTestId('fleet-room-fleet').getByTestId('fleet-room-have')).toContainText('1 / 2')
  // the most there is is the bar's length: one segment a place, six of them, two lit (the bar's name still says "max 6")
  const fleetBar = room.getByTestId('fleet-room-fleet').getByRole('meter')
  await expect(fleetBar).toHaveAttribute('aria-valuemax', '6')
  await expect(fleetBar).toHaveAttribute('aria-valuenow', '2')
  await expect(fleetBar).toHaveAttribute('aria-label', /max 6/)
  await expect(room.getByTestId('fleet-room-ship')).toContainText('Seamanship or Command level 0 / 1')   // have / need (2026-11-15): a new company has neither level yet
  await expect(room.getByTestId('fleet-room-next')).toHaveCount(2)
  // nothing in the card shears sideways on a phone
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)

  await page.getByTestId('fleet-row').first().click()
  await expect(page.getByTestId('fleet-fold')).toBeVisible()
  // 2026-11-14 (owner: "when pressed a fleet, show only ships"): the totals and Rename are the fleet's, one row further
  await page.getByTestId('fleet-more').click()
  const fold = page.getByTestId('fleet-more-page')
  await expect(fold).toBeVisible()
  const totals = fold.getByTestId('fleet-totals')
  await expect(totals).toBeVisible()
  for (const id of ['fleet-total-attack', 'fleet-total-hull', 'fleet-total-crew', 'fleet-total-wages', 'fleet-total-slowest']) await expect(totals.getByTestId(id)).toBeVisible()
  // the slowest ship is named whole: nothing in the line is clipped or cut with dots
  const cut = await totals.evaluate((el) => [...el.querySelectorAll('span')].filter((n) => n.scrollWidth > n.clientWidth + 1 || (n.textContent ?? '').includes('…')).length)
  expect(cut, 'a figure or a name on the totals line is cut').toBe(0)
  expect(await totals.getByTestId('fleet-total-slowest').textContent()).toMatch(/Slowest \S.* \d/)

  await fold.getByTestId('fleet-rename').click()
  const renamePage = page.getByTestId('fleet-rename-page')
  await expect(renamePage).toBeVisible()
  await renamePage.getByTestId('fleet-rename-name').fill('ab')
  await expect(renamePage.getByTestId('fleet-rename-save')).toBeDisabled()
  await renamePage.getByTestId('fleet-rename-name').fill('Armada de Sao Vicente')
  await renamePage.getByTestId('fleet-rename-save').click()
  await expect(renamePage).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(fold).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('fleet-row').first()).toContainText('Armada de Sao Vicente')
})

test('lit: a Buy stands on each price she can pay, and two presses open room for a third ship', async ({ page, request, baseURL }) => {
  hiddenAtLaunch('room')  // the Room card is hidden at launch (UX plan s.7 Fleets table: room)
  test.setTimeout(480_000)
  test.skip(!(await reachable(request, baseURL ?? '')), 'no served build')
  await serveWorldImage(page, await lit())
  await openFleets(page)
  const room = page.getByTestId('fleet-room')
  await expect(room).toBeVisible()
  await expect(room.getByTestId('fleet-room-dark')).toHaveCount(0)
  const ships = room.getByTestId('fleet-room-ship')
  await expect(ships.getByTestId('fleet-room-have')).toContainText('1 / 2')
  // a founding purse (40,000) covers the first ship step (10,000) and, since 0556, the first fleet step (20,000; it was 60,000): two Buys
  await expect(room.getByTestId('fleet-room-buy')).toHaveCount(2)
  // TWO PRESSES (review 2026-12-06): the first arms it ("Confirm") and spends nothing; the second buys and says so
  await ships.getByTestId('fleet-room-buy').click()
  await expect(ships.getByTestId('fleet-room-buy')).toHaveAttribute('data-armed', 'true')
  await expect(ships.getByTestId('fleet-room-buy')).toContainText('Confirm')
  await expect(ships.getByTestId('fleet-room-have')).toContainText('1 / 2')
  await ships.getByTestId('fleet-room-buy').click()
  await expect(ships.getByTestId('fleet-room-have')).toContainText('1 / 3')
  await expect(ships.getByTestId('fleet-room-bought')).toContainText('Bought')
  await expect(page.locator('body')).not.toContainText('E_')
})

// THE ROOM CARD, LIT, AS SHIPPED (0370: fleet_room_bite true, fleet_hard_max 6), ON A PHONE AND ON A WIDE SCREEN, IN ENGLISH AND IN KOREAN. No patch: this is the world a player
// gets. The fleet ladder is the way to SIX fleets (the free two, Trading 3, Trading 6, then 20,000, 150,000 and 600,000: 0556, owner row 403; 60,000 and 1,000,000 before); since the 2026-11-22 second play-test the card says what she
// has, the most there is, and the NEXT place only: the level or the price that opens it. A locked level step reads HAVE / NEED (2026-11-15, owner: requirements as
// have / need): a new company's Trading is 1, so "Trading level 1 / 3".
const ROOM_WORDS = {
  // slice 5 (2026-11-23): the have is the bar's figure and the most is the bar's length (its name says it); the next step is a level and a price as marks
  en: { have: '1 / 2', top: 'max 6', next: 'Trading level 1 / 3', price: '20,000', notOpen: 'Not open yet', buy: 'Buy' },
  ko: { have: '1 / 2', top: '최대 6', next: '교역 레벨 1 / 3', price: '20,000', notOpen: '아직 안 열림', buy: '구매' },
} as const

for (const glass of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  for (const lang of LANGS) {
    test.describe(`the room card as shipped, ${glass.width}px ${lang}`, () => {
      test.use({ viewport: glass, locale: lang === 'ko' ? 'ko-KR' : 'en-US' })

      test('lit: the fleet room says what she has, the most, and the next place by level or price; a Buy on each price she can pay, nothing cut', async ({ page, request, baseURL }) => {
        hiddenAtLaunch('room')  // the Room card is hidden at launch (UX plan s.7 Fleets table: room)
        test.setTimeout(480_000)
        test.skip(!(await reachable(request, baseURL ?? '')), 'no served build')
        await openFleets(page)
        const w = ROOM_WORDS[lang]
        const room = page.getByTestId('fleet-room')
        await expect(room).toBeVisible()
        await expect(room.getByTestId('fleet-room-dark')).toHaveCount(0)
        await expect(room).not.toContainText(w.notOpen)
        await expect(room.getByTestId('fleet-room-fleet').getByTestId('fleet-room-next')).toContainText(w.next)
        await expect(room.getByTestId('fleet-room-fleet').getByTestId('fleet-room-next')).toContainText(w.price)
        await expect(room.getByTestId('fleet-room-fleet').getByTestId('fleet-room-have')).toContainText(w.have)
        await expect(room.getByTestId('fleet-room-fleet').getByRole('meter')).toHaveAttribute('aria-label', new RegExp(w.top))
        await expect(room.getByTestId('fleet-room-fleet').getByRole('meter')).toHaveAttribute('aria-valuemax', '6')
        // a founding purse (40,000) pays the first ship step (10,000) and, since 0556, the first fleet step (20,000): two Buys, in her language
        await expect(room.getByTestId('fleet-room-buy')).toHaveCount(2)
        const shipBuy = room.getByTestId('fleet-room-ship').getByTestId('fleet-room-buy')
        await expect(room.getByTestId('fleet-room-fleet').getByTestId('fleet-room-buy')).toContainText('20,000')
        // the price is the press (renewal 2026-12-03, b-port.mock.html "+ Ship 10,000"): it names the place and its price, and is read as Buy
        await expect(shipBuy).toHaveAccessibleName(new RegExp(`^${w.buy} `))
        await expect(shipBuy).toContainText('10,000')
        // nothing in the card is clipped, cut with dots, or pushed off the glass
        const cut = await room.evaluate((el) => [...el.querySelectorAll('span, li')].filter((n) => n.scrollWidth > n.clientWidth + 1 || (n.textContent ?? '').includes('…')).length)
        expect(cut, 'a step of the room card is cut').toBe(0)
        const box = await room.boundingBox()
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(glass.width + 0.5)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
        if (process.env.FLEET_ROOM_SHOTS) {
          await room.scrollIntoViewIfNeeded()
          await page.screenshot({ path: `${process.env.FLEET_ROOM_SHOTS}/fleet-room-lit-${glass.width}-${lang}.png` })
        }
      })
    })
  }
}
