// THE TRADE TAB, DRIVEN AS A PLAYER DRIVES IT (UX plan 2026-12-15, slice B5). A harbour is pressed on the chips; a good's Add puts it in the
// basket, its row opens its tray (count, Prices); the bill line carries the one brass button. She is sent from Fleets (the one Send). `pressCity`
// presses a harbour on a chart (the Map's): on its NAME where one is drawn, else on its mark, through the chart's own tap.
import { expect, type Locator, type Page } from '@playwright/test'
import { answered, sail, sendTray } from './sendTray.fixture'

/** A CITY'S NAME, AS THE PAGE SAYS IT (the world's own table is keyed by another id, so no file is read for it): its chip on Trade, else
 *  the quest line when it names that city. Null: the page does not name it, and it is looked for among the nearest the Send tray lists. */
async function cityName(page: Page, city: string): Promise<string | null> {
  const chip = page.locator(`[data-testid="city-chip"][data-port="${city}"]`).first()
  if (await chip.count()) return (await chip.innerText()).trim()
  const quest = page.locator(`[data-testid="quest-title"][data-city="${city}"]`).first()
  if (await quest.count()) return (await quest.innerText()).match(/ to (.+)$/)?.[1].trim() ?? null
  return null
}

/** A HARBOUR PRESSED ON A CHART (the Map's, or any `[data-port-code]` chart): the mark's name, else the mark, once the chart is still.
 *  (2026-12-03, the port renewal: Trade carries no chart of its own; a harbour is pressed on its chips there.) */
export async function pressCity(page: Page, map: Locator, code: string): Promise<void> {
  const mark = map.locator(`[data-port-code="${code}"]`).first()
  await expect(mark).toBeAttached({ timeout: 60_000 })
  await mark.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  const name = map.locator(`[data-label-id="port:${code}"]`).first()
  const middle = async (l: Locator) => {
    const box = await l.boundingBox()
    return box && { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }
  // the name, if it is drawn on the glass and nothing (the zoom buttons) stands over its middle
  const open = async (p: { x: number; y: number }) =>
    map.evaluate((m, q) => {
      const hit = document.elementFromPoint(q.x, q.y)
      return !!hit && m.contains(hit) && !hit.closest('button')
    }, p)
  const centre = async () => {
    if (await name.count()) {
      const p = await middle(name)
      if (p && (await open(p))) return p
    }
    return (await middle(mark))!
  }
  let at = await centre()
  await expect
    .poll(
      async () => {
        await page.waitForTimeout(100)
        const now = await centre()
        const still = Math.abs(now.x - at.x) < 0.05 && Math.abs(now.y - at.y) < 0.05
        at = now
        return still
      },
      { message: `the map under ${code} stops moving`, timeout: 10_000 },
    )
    .toBe(true)
  await page.mouse.click(at.x, at.y)
}

/** THE NEAREST CITY SHE IS NOT AT (owner row 229): the second chip (the first is where she lies). Pressed; its code returned. */
export async function pressNearCity(face: Locator): Promise<string> {
  const chip = face.getByTestId('city-chip').nth(1)
  await expect(chip).toBeVisible({ timeout: 60_000 })
  const code = (await chip.getAttribute('data-port'))!
  await chip.click()
  await expect(face.getByTestId('trade-board')).toHaveAttribute('data-city', code)
  return code
}

/** THE GOODS THIS CITY SELLS (2026-12-03, the port renewal: a good is a row on a phone, a crate on the desk; `data-buy` marks the ones the
 *  city sells). */
const BUYABLE = '[data-testid="trade-good"][data-buy]'

/** TRADE'S FACE (owner row 406, Leg 1): Buy (the goods the city sells) or Sell (her hold). Pressed only when it is not the one open. */
export async function toFace(face: Locator, side: 'buy' | 'sell'): Promise<void> {
  const tabs = face.page().getByTestId('trade-face')
  await expect(tabs).toBeVisible({ timeout: 60_000 })
  if ((await tabs.getAttribute('data-face')) !== side) await tabs.getByRole('tab', { name: side === 'buy' ? 'Buy' : 'Sell', exact: true }).click()
  await expect(tabs).toHaveAttribute('data-face', side)
}

/** A GOOD PRESSED: its tray opens over the page. Pressing the open one closes it, so an open one is left as it is. `side`: the face it is
 *  pressed on (Buy: a good the city sells; Sell: a good she carries). */
export async function openGood(face: Locator, code: string, side?: 'buy' | 'sell'): Promise<Locator> {
  if (side) await toFace(face, side)
  const tray = face.page().getByTestId('good-tray')
  const good = face.locator(`[data-testid="trade-good"][data-good="${code}"], [data-testid="sell-line"][data-good="${code}"] [data-testid="sell-line-open"]`)
  await expect(good).toBeVisible({ timeout: 60_000 })
  if ((await tray.count()) === 0 || (await tray.getAttribute('data-good')) !== code) await good.click()
  await expect(tray).toHaveAttribute('data-good', code, { timeout: 60_000 })
  if (side) await expect(tray).toHaveAttribute('data-side', side)
  return tray
}

/** The good's tray closed by its own close, and gone (its slide out has ended). */
export async function closeGood(page: Page): Promise<void> {
  const tray = page.getByTestId('good-tray')
  if ((await tray.count()) === 0) return
  await tray.getByTestId('tray-close').click()
  await expect(tray).toHaveCount(0)
}

/** A COUNT TYPED in the open good's tray (Enter commits it). */
export async function typeCount(page: Page, n: number): Promise<void> {
  const figure = page.getByTestId('good-tray').getByTestId('stepper-figure')
  await expect(figure, 'the tray has no count').toBeVisible({ timeout: 60_000 })
  await figure.click()
  await figure.fill(String(n))
  await figure.press('Enter')
}

/** SELL WHERE SHE LIES (owner row 406, Leg 1): the Sell face on her hold, only `code` ticked (`n` of it; all of it by default), the one
 *  press, and its toast. Other goods aboard are held back. */
export async function sellHere(page: Page, code: string, n?: number): Promise<void> {
  const face = page.getByTestId('desk-trade')
  await toFace(face, 'sell')
  const lines = page.getByTestId('sell-line')
  await expect(page.locator(`[data-testid="sell-line"][data-good="${code}"]`)).toBeVisible({ timeout: 60_000 })
  for (const l of await lines.all()) {
    const mine = (await l.getAttribute('data-good')) === code
    if (((await l.getAttribute('data-on')) !== null) !== mine) await l.getByTestId('sell-tick').click()
  }
  const line = page.locator(`[data-testid="sell-line"][data-good="${code}"]`)
  if (n !== undefined) {
    await openGood(face, code)
    await typeCount(page, n)
    await expect(line).toHaveAttribute('data-qty', String(n))
    await closeGood(page)
  }
  const go = page.getByTestId('sell-go')
  await expect(go).toBeEnabled({ timeout: 60_000 })
  const toast = page.getByTestId('trade-toast').filter({ hasText: /^Sold / }).waitFor({ state: 'visible', timeout: 60_000 })
  await go.click()
  await toast
}

/** A good to BUY: the first good the city sells, pressed — its code. */
export async function pressFirstPricedCard(face: Locator): Promise<string> {
  const good = face.locator(BUYABLE).first()
  await expect(good).toBeVisible({ timeout: 120_000 })
  const code = (await good.getAttribute('data-good'))!
  await openGood(face, code, 'buy')
  return code
}

/** A GOOD TO CARRY, FOUND THE WAY A PLAYER FINDS ONE (owner row 229: press cities): the goods where she lies, then the harbours on her
 *  chips pressed one by one until one deals in a good she can buy here (a city that sells a good buys it too). Returns the good, that city
 *  and where she lies; the face is left back on where she lies. */
export async function findCarry(page: Page, skip: readonly string[] = []): Promise<{ code: string; city: string; home: string }> {
  const face = page.getByTestId('desk-trade')
  const board = face.getByTestId('trade-board')
  const chips = face.getByTestId('city-chip')
  await expect(chips.first()).toBeVisible({ timeout: 60_000 })
  const home = (await chips.first().getAttribute('data-port'))!
  const goodsOf = async () => {
    await expect(face.locator(BUYABLE).first().or(face.getByTestId('trade-board-empty'))).toBeVisible({ timeout: 60_000 })
    return face.locator(BUYABLE).evaluateAll((es) => es.map((e) => e.getAttribute('data-good') ?? ''))
  }
  await chips.first().click()
  await expect(board).toHaveAttribute('data-city', home)
  const here = new Set(await goodsOf())
  const near = (await chips.evaluateAll((es) => es.map((e) => e.getAttribute('data-port') ?? ''))).slice(1)
  const tried = new Set<string>([home, ...skip])
  for (const city of near) {
    if (!city || tried.has(city)) continue
    tried.add(city)
    await face.locator(`[data-testid="city-chip"][data-port="${city}"]`).click()
    if (!(await expect(board).toHaveAttribute('data-city', city, { timeout: 3_000 }).then(() => true, () => false))) continue
    const there = await goodsOf().catch(() => [] as string[])
    const code = there.find((c) => here.has(c))
    if (!code) continue
    await face.locator(`[data-testid="city-chip"][data-port="${home}"]`).click()
    await expect(board).toHaveAttribute('data-city', home)
    return { code, city, home }
  }
  throw new Error('no harbour deals in a good sold where she lies')
}

/** SENT TO THAT CITY, WHERE HER CARGO IS SOLD (the one Send, UX plan 2026-12-15 slice B3): Fleets, her Send, the city found by its name,
 *  Sail; every stop sells all by default. She is left on Trade, where the trip was asked from. */
export async function sailAndSell(page: Page, code: string, city: string): Promise<void> {
  const face = page.getByTestId('desk-trade')
  await closeGood(page)
  const name = await cityName(page, city)
  await page.getByTestId('nav-cell-/fleets').click()
  await page.getByTestId('fleet-send-open').first().click({ timeout: 120_000 })
  const tray = sendTray(page)
  await expect(tray).toBeVisible({ timeout: 120_000 })
  await tray.getByTestId('send-add').click()
  if (name) await tray.getByTestId('send-city-find').fill(name)
  await tray.locator(`[data-testid="send-city-row"][data-port="${city}"]`).click()
  await expect(tray.getByTestId('week-stop').last()).toHaveAttribute('data-port', city)
  expect(await answered(page), `${city} is refused with ${code} aboard`).toBe(true)
  await sail(page)
  await page.getByTestId('nav-cell-/command').click()
  await expect(face).toBeVisible({ timeout: 60_000 })
}

/** BUY WHERE SHE LIES (owner row 408, 2026-12-08: "Buy paths = basket only"): the good's Add press on Trade's Buy face, its count
 *  (`n`; else the count the basket opens it on), the basket's one press, and its toast. A good already in the basket is not added twice. */
export async function buyHere(page: Page, code: string, n?: number): Promise<void> {
  const face = page.getByTestId('desk-trade')
  await toFace(face, 'buy')
  const add = face.locator(`[data-testid="basket-add"][data-good="${code}"]`)
  await expect(add).toBeVisible({ timeout: 60_000 })
  await add.evaluate((e) => e.scrollIntoView({ block: 'center' }))
  if ((await add.getAttribute('data-on')) === null) await add.click()
  await expect(add, `${code}: its first count was never served`).toHaveAttribute('data-qty', /[1-9]/, { timeout: 60_000 })
  if (n !== undefined) {
    await openGood(face, code, 'buy')
    await typeCount(page, n)
    await expect(add).toHaveAttribute('data-qty', String(n))
    await closeGood(page)
  }
  const go = page.getByTestId('basket-go')
  await expect(go).toBeEnabled({ timeout: 60_000 })
  const toast = page.getByTestId('trade-toast').filter({ hasText: /^Bought / }).waitFor({ state: 'visible', timeout: 60_000 })
  await go.click()
  await toast
}
