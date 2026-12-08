import { test, expect, type Locator, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { reachable, ready } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// OWNER ROW 406, LEG 1 "TRADE IN ONE VISIT" (docs/design/ux-convenience-2026-12-07/PLAN.md), the client half
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// Trade has two faces, on a phone (390×844) and a desk (1440×900):
//   B1  BUY: every good says its price as a share of its usual price, coloured; the cheap ones first, under "Good buys" when there are any.
//   B2  BUY IS A BASKET: Add on two goods, a count each; the hold bar previews the purchase; one bill; ONE press buys both.
//   B3  NOTHING MOVES ABOVE THE GOOD PRESSED: the basket's head is as high empty as full.
//   S1  SELL OPENS ON THE HOLD: every good ticked at all of it, one bill (profit or loss, tax, what she gets), "Sell all" at the head.
//   S2  A LINE THAT CANNOT SELL STAYS WITH ITS REASON, the rest go through (a good over the day's allowance, put aboard by the world's patch);
//       the reason carries its fix: one press sets the line to what the city still takes.
//   S3  AFTER A SALE: on Sell while cargo is left; on Buy once the hold is empty.
//   S4  A GOOD HELD BACK: unticked, it is not sold; the press then names the count ("Sell 1 good").
// Nothing here compares a price with a number: only words, boxes, order, and a figure with itself.
// The pictures of each face are written to SHOTS (the owner looks at them; not compared).

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

const SHOTS = process.env.UX_SHOTS ?? 'test-results/ux-leg1-shots'
mkdirSync(SHOTS, { recursive: true })

const BUYABLE = '[data-testid="trade-good"][data-buy]'
const num = (s: string) => Number(s.replace(/[^\d.]/g, ''))

/** A GOOD THE CITY TAKES ONLY TWO OF A DAY, FOUR OF IT ABOARD AS SHE IS FOUNDED. Every city keeps a market row for every good and
 *  Lisbon's culture refuses none, so the line that cannot sell is made by the day's allowance (world.daily_cap_remaining: a share of the
 *  good's normal stock): the first good by code that Lisbon does not offer is given a normal stock that allows two a day, and her
 *  flagship is commissioned with four. Sold as four, the line is refused whole (E_DAILY_CAP), with what the city still takes. */
const CAPPED_SQL = `
  create function public.spec_capped_good() returns text language sql stable set search_path = public, pg_temp as $$
    select g.code from public.goods g
     where not public.port_offers((select p.id from public.ports p where p.code = 'LIS'), g.id)
     order by g.code limit 1
  $$;
  update public.port_goods set stock_target = ceil(2.5 / public.wc_num('daily_cap_fraction'))
   where good_id = (select g.id from public.goods g where g.code = public.spec_capped_good());
  create function public.spec_capped_cargo() returns trigger
  language plpgsql security definer set search_path = public, pg_temp as $$
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    update public.ships
       set cargo = coalesce(cargo, '{}'::jsonb) || jsonb_build_object(public.spec_capped_good(), 4),
           cargo_basis = coalesce(cargo_basis, '{}'::jsonb) || jsonb_build_object(public.spec_capped_good(), 10)
     where id = new.id;
    return null;
  end $$;
  create trigger spec_capped_cargo after insert on public.ships
    for each row when (new.is_flagship) execute function public.spec_capped_cargo();
`

async function serveCapped(page: Page): Promise<void> {
  await serveWorldImage(page, await patchedWorldImage('leg1-capped', async (pg) => void (await pg.exec(CAPPED_SQL))))
}

const noSideways = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'the page scrolls sideways').toBe(true)

/** The smallest text drawn on the face, in px: the owner's floor is 13. */
const smallestText = (face: Locator) =>
  face.evaluate((root) => {
    let least = 99
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement
      if (!el || !(n.textContent ?? '').trim()) continue
      const box = el.getBoundingClientRect()
      if (box.width === 0 || box.height === 0) continue
      least = Math.min(least, parseFloat(getComputedStyle(el).fontSize))
    }
    return least
  })

const toFace = async (page: Page, face: 'Buy' | 'Sell') => {
  await page.getByTestId('trade-face').getByRole('tab', { name: face, exact: true }).click()
  await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', face.toLowerCase())
}

/** Add a good to the basket and set its count; the basket's bill is then waited for. */
async function addToBasket(page: Page, code: string, n: number): Promise<void> {
  const add = page.locator(`[data-testid="basket-add"][data-good="${code}"]`)
  await add.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  await add.click()
  const line = page.locator(`[data-testid="basket-line"][data-good="${code}"]`)
  const figure = line.getByTestId('stepper-figure')
  await expect(figure, `${code}: its count did not open`).toBeVisible({ timeout: 60_000 })
  await figure.click()
  await figure.fill(String(n))
  await figure.press('Enter')
  await expect(line).toHaveAttribute('data-qty', String(n))
}

for (const size of SIZES) {
  const phone = size.width < 1024
  const tag = `${size.width}`
  test.describe(`Leg 1, Trade in one visit at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, locale: 'en-US' })

    test('Buy is a basket: the price against the usual, one bill, one press; then Sell all and back to Buy', async ({ page, request, baseURL }) => {
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await page.goto('command')
      await ready(page)
      const face = page.getByTestId('desk-trade')
      const goods = face.locator(BUYABLE)
      await expect(goods.first()).toBeVisible({ timeout: 120_000 })
      await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'buy')

      // B1: every good the city sells says its price against the usual; the cheap first; "Good buys" heads them when there are any
      const shares = await face.locator(`${BUYABLE} [data-testid="usual-pct"]`).evaluateAll((es) => es.map((e) => ({ share: Number(e.getAttribute('data-share')), tone: e.getAttribute('data-tone'), text: e.textContent ?? '' })))
      expect(shares.length, 'a good has no share of its usual price').toBe(await goods.count())
      for (const s of shares) expect(s.text).toMatch(/^\d+%$/)
      expect(shares.map((s) => s.share), 'the goods are not listed cheapest first').toEqual([...shares.map((s) => s.share)].sort((a, b) => a - b))
      const cheap = shares.filter((s) => s.tone === 'good').length
      const headings = await face.getByTestId('trade-goods').locator('h3').allInnerTexts()
      expect(headings, 'the groups of the Buy face').toEqual(cheap > 0 && cheap < shares.length ? ['Good buys', 'Other goods'] : cheap > 0 ? ['Good buys'] : [])

      // B2 / B3: on a phone the basket's head stands empty over the goods (on the desk an empty basket draws nothing: the bill keeps its
      // place); two goods added; nothing above the goods moved
      const basket = page.getByTestId('basket')
      const go = page.getByTestId('basket-go')
      const hold = page.getByTestId('trade-hold')
      if (phone) {
        await expect(go).toBeDisabled()
        await expect(go).toHaveText('Buy 0 goods')
        expect(Number(await hold.getAttribute('data-after'))).toBe(Number(await hold.getAttribute('data-now')))
      } else {
        await expect(basket).toHaveCount(0)
      }
      const codes = (await goods.evaluateAll((es) => es.map((e) => e.getAttribute('data-good') ?? ''))).slice(0, 2)
      const goAt = phone ? (await go.boundingBox())! : null
      const firstAt = (await goods.first().boundingBox())!
      await addToBasket(page, codes[0], 3)
      await addToBasket(page, codes[1], 2)
      await page.locator('[data-testid="desk-trade"]').evaluate((e) => (e.scrollTop = 0))
      await page.evaluate(() => window.scrollTo(0, 0))
      if (goAt) expect((await go.boundingBox())!.y, 'the Buy press moved when goods were added').toBeCloseTo(goAt.y, 0)
      expect((await goods.first().boundingBox())!.y, 'the first good moved when goods were added').toBeCloseTo(firstAt.y, 0)
      const now = Number(await hold.getAttribute('data-now'))
      await expect(basket).toHaveAttribute('data-lines', '2')
      await expect(basket).not.toHaveAttribute('data-pending', 'true', { timeout: 60_000 })
      await expect(go).toHaveText('Buy 2 goods')
      await expect(go).toBeEnabled({ timeout: 60_000 })
      // the hold bar previews the purchase; the cost is a figure, and is the two lines' own
      await expect.poll(async () => Number(await hold.getAttribute('data-after')), { message: 'the hold bar does not preview the purchase' }).toBeGreaterThan(now)
      const cost = num(await page.getByTestId('basket-cost').locator('[data-figure]').innerText())
      expect(cost).toBeGreaterThan(0)
      const lineCosts = await page.getByTestId('basket-line-cost').allInnerTexts()
      expect(lineCosts.map(num).reduce((a, b) => a + b, 0), 'the lines do not add up to the cost').toBeCloseTo(cost, 0)
      if (phone) {
        const nav = (await page.getByTestId('nav-bar').boundingBox())!
        const at = (await go.boundingBox())!
        expect(at.y + at.height, 'the one Buy is not on the glass without a scroll').toBeLessThanOrEqual(nav.y)
      }
      expect(await smallestText(face), 'text under the 13 px floor').toBeGreaterThanOrEqual(13)
      await noSideways(page)
      await page.screenshot({ path: `${SHOTS}/buy-basket-${tag}.png` })

      // ONE PRESS buys both
      await go.click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Bought 2 goods · /, { timeout: 60_000 })
      await expect(face.locator(`[data-testid="trade-good"][data-good="${codes[0]}"]`)).toHaveAttribute('data-units', '3', { timeout: 60_000 })
      await expect(face.locator(`[data-testid="trade-good"][data-good="${codes[1]}"]`)).toHaveAttribute('data-units', '2', { timeout: 60_000 })
      // what was bought has left the basket
      if (phone) {
        await expect(basket).toHaveAttribute('data-goods', '0')
        await expect(go).toHaveText('Buy 0 goods')
      } else {
        await expect(basket).toHaveCount(0)
      }

      // S1: Sell opens on the hold, every good ticked at all of it; one bill; "Sell all" at the head
      await toFace(page, 'Sell')
      const lines = page.getByTestId('sell-line')
      await expect(lines).toHaveCount(2, { timeout: 60_000 })
      for (const l of await lines.all()) expect(await l.getAttribute('data-qty'), 'a line is not at all she carries').toBe(await l.getAttribute('data-units'))
      const sell = page.getByTestId('sell-go')
      await expect(sell).toHaveText('Sell all')
      await expect(sell).toBeEnabled({ timeout: 60_000 })
      await expect(page.getByTestId('sell-bill-total').locator('[data-figure]')).toHaveText(/\d/)
      await expect(page.getByTestId('sell-bill-tax').locator('[data-figure]')).toHaveText(/\d/)
      await expect(page.getByTestId('sell-bill-profit').locator('[data-figure]')).toHaveText(/\d/)
      // the bill's profit is the trip's one profit (the sold lines' own `trip_net`, 0564), with what it has paid beside it
      await expect(page.getByTestId('sell-bill-wages').locator('[data-figure]')).toHaveText(/\d/)
      await expect(page.getByTestId('sell-bill-dock').locator('[data-figure]')).toHaveText(/\d/)
      const each = await page.getByTestId('sell-line-profit').evaluateAll((es) => es.map((e) => Number(e.getAttribute('data-profit'))))
      expect(each.length, 'a sold line has no profit of its own').toBe(2)
      expect(Number(await page.getByTestId('sell-bill').getAttribute('data-profit')), "the bill's profit is not its lines'").toBe(each[0] + each[1])
      await expect(page.getByTestId('sell-line-paid').first()).toHaveText(/paid \d/)
      expect((await sell.boundingBox())!.y, '"Sell all" is not above the hold\'s lines').toBeLessThan(phone ? (await lines.first().boundingBox())!.y : 9e9)
      if (phone) {
        const nav = (await page.getByTestId('nav-bar').boundingBox())!
        const at = (await sell.boundingBox())!
        expect(at.y + at.height, '"Sell all" is not on the glass without a scroll').toBeLessThanOrEqual(nav.y)
      }
      expect(await smallestText(face), 'text under the 13 px floor').toBeGreaterThanOrEqual(13)
      await noSideways(page)
      await page.screenshot({ path: `${SHOTS}/sell-hold-${tag}.png` })

      // S4: one good held back; the press names the count, and the bill follows
      const total0 = await page.getByTestId('sell-bill-total').locator('[data-figure]').innerText()
      await lines.first().getByTestId('sell-tick').click()
      await expect(sell).toHaveText('Sell 1 good')
      await expect(page.getByTestId('sell-bill')).not.toHaveAttribute('data-pending', 'true', { timeout: 60_000 })
      await expect(page.getByTestId('sell-bill-total').locator('[data-figure]'), 'the bill did not follow the tick').not.toHaveText(total0)
      await page.screenshot({ path: `${SHOTS}/sell-held-back-${tag}.png` })
      await sell.click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Sold \d+ /, { timeout: 60_000 })
      // S3: cargo is left, so she stays on Sell, with the one line left; what she held back is still held back (nothing ticks itself)
      await expect(lines).toHaveCount(1, { timeout: 60_000 })
      await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'sell')
      await expect(lines.first()).not.toHaveAttribute('data-on', /./)
      await expect(sell).toBeDisabled()
      // the face opened again starts from the whole hold: every good ticked at all of it
      await toFace(page, 'Buy')
      await toFace(page, 'Sell')
      await expect(lines.first()).toHaveAttribute('data-on', 'true')
      await expect(sell).toHaveText('Sell all')
      await expect(sell).toBeEnabled({ timeout: 60_000 })
      await sell.click()
      // the hold is empty: she is turned to Buy, never left on "No cargo"
      await expect(page.getByTestId('trade-face'), 'the face stayed on an empty Sell').toHaveAttribute('data-face', 'buy', { timeout: 60_000 })
      await expect(goods.first()).toBeVisible()
      await expect(page.getByTestId('sell-empty')).toHaveCount(0)
      await noSideways(page)
    })

    test('Sell all: a line that cannot sell stays with its reason, the rest go through', async ({ page, request, baseURL }) => {
      test.setTimeout(480_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await serveCapped(page)
      await page.goto('command')
      await ready(page)
      const face = page.getByTestId('desk-trade')
      const goods = face.locator(BUYABLE)
      await expect(goods.first()).toBeVisible({ timeout: 120_000 })
      const code = (await goods.first().getAttribute('data-good'))!
      await addToBasket(page, code, 2)
      const go = page.getByTestId('basket-go')
      await expect(go).toHaveText('Buy 1 good')
      await expect(go).toBeEnabled({ timeout: 60_000 })
      await go.click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Bought 2 /, { timeout: 60_000 })

      await toFace(page, 'Sell')
      const lines = page.getByTestId('sell-line')
      await expect(lines).toHaveCount(2, { timeout: 60_000 })
      const capped = page.locator(`[data-testid="sell-line"]:not([data-good="${code}"])`)
      await expect(capped).toHaveAttribute('data-units', '4')
      // S2: the dry run already says which line cannot go, in the server's words; the bill is the other line's
      await expect(capped).toHaveAttribute('data-refused', 'E_DAILY_CAP', { timeout: 60_000 })
      await expect(capped.getByTestId('sell-line-refusal')).toContainText(/\w+ \w+/)
      const sell = page.getByTestId('sell-go')
      await expect(sell).toHaveText('Sell all')
      await expect(sell).toBeEnabled({ timeout: 60_000 })
      expect(await smallestText(face), 'text under the 13 px floor').toBeGreaterThanOrEqual(13)
      await page.screenshot({ path: `${SHOTS}/sell-refused-line-${tag}.png` })
      await sell.click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Sold 2 .+ · 1 not sold$/, { timeout: 60_000 })
      // the line that could not sell stays, with its reason; the other is gone; she is still on Sell
      await expect(lines).toHaveCount(1, { timeout: 60_000 })
      await expect(capped).toHaveAttribute('data-units', '4')
      await expect(capped.getByTestId('sell-line-refusal')).toBeVisible()
      await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'sell')
      // with only that line, nothing can be sold: the press is dead and the reason stands
      await expect(sell).toBeDisabled()
      await page.screenshot({ path: `${SHOTS}/sell-after-${tag}.png` })
      // the reason carries its fix: one press sets the line to what the city still takes today, and that is sold
      const fix = capped.getByTestId('sell-line-fix')
      await expect(fix).toHaveText('Sell 2')
      await fix.click()
      await expect(capped).toHaveAttribute('data-qty', '2')
      await expect(capped).not.toHaveAttribute('data-refused', /./, { timeout: 60_000 })
      await expect(sell).toHaveText('Sell 1 good')
      await expect(sell).toBeEnabled({ timeout: 60_000 })
      await sell.click()
      await expect(page.getByTestId('trade-toast')).toContainText(/^Sold 2 /, { timeout: 60_000 })
      await expect(capped).toHaveAttribute('data-units', '2', { timeout: 60_000 })
      await expect(page.getByTestId('trade-face'), 'cargo is left: she stays on Sell').toHaveAttribute('data-face', 'sell')
      await noSideways(page)
    })
  })
}
