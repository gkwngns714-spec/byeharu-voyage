import { expect, type Locator, type Page } from '@playwright/test'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A ROW UNFOLDS ITS PAPER IN PLACE (renewal 2026-12-03, docs/design/renewal-2026-12-03/b-port.md "Where things open")
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The record screens (History, Rank, Lanes, Codex, Stats) opened a row's detail as a docked tray: it covered the tab bar on a
// phone, and Back left the screen (the review's breaches 7 and 8). A row now unfolds ITS ONE PAPER under itself (`PaperFold`).
// This is the one measuring apparatus for that, so every screen is held to the same laws:
//   P1  THE PRESS MOVES NOTHING ABOVE OR BESIDE: the pressed row and every row of the list that stood before it or on its line
//       keep their boxes, and the sheet's scroll is what it was;
//   P2  THE PAPER IS IN THE PAGE: it is a paper (`[data-paper]`), in flow (nothing fixed or sticky up to the sheet), it begins
//       under the pressed row, inside the glass's width, and the page does not scroll sideways;
//   P3  NOTHING COVERS THE TAB BAR: every nav cell is the top thing at its own centre;
//   P4  BACK CLOSES IT AND STAYS: the browser's back takes the paper away, the path is the same, the row is where it was;
//   P5  THE ROW PRESSED AGAIN CLOSES IT, and the row says which state it is in (`aria-expanded`).

/** The boxes (rounded, viewport px) of the pressed row and of every row matching `rows` that starts above the pressed row's
 *  bottom edge: the rows before it and the rows on its own line. Shipped into the page. */
const HELD = ({ rows, at }: { rows: string; at: number }) => {
  const all = [...document.querySelectorAll(rows)]
  const pressed = all[at]
  if (!pressed) return null
  const edge = pressed.getBoundingClientRect().bottom
  const box = (e: Element): [number, number, number, number] => {
    const r = e.getBoundingClientRect()
    return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]
  }
  return { pressed: box(pressed), held: all.filter((e) => e.getBoundingClientRect().top < edge - 1).map(box) }
}

/** What the open paper is, measured. Shipped into the page. */
const PAPER = ({ paper, sheet }: { paper: string; sheet: string }) => {
  const host = document.querySelector(`[data-testid="${paper}"]`)
  if (!host) return null
  const sheetEl = document.querySelector(sheet)
  const pinned: string[] = []
  for (let p: Element | null = host; p && p !== sheetEl; p = p.parentElement) {
    const pos = getComputedStyle(p).position
    if (pos === 'fixed' || pos === 'sticky') pinned.push(`${p.tagName.toLowerCase()} is ${pos}`)
  }
  const r = host.getBoundingClientRect()
  const covered: string[] = []
  for (const cell of document.querySelectorAll('nav a, nav button')) {
    const c = cell.getBoundingClientRect()
    if (c.width === 0 || c.height === 0) continue
    const top = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)
    if (top === null || !(cell === top || cell.contains(top))) covered.push((cell.textContent ?? '').trim())
  }
  return {
    isPaper: host.matches('[data-paper]') || host.querySelector('[data-paper]') !== null,
    box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] as [number, number, number, number],
    pinned,
    covered,
    sideways: document.documentElement.scrollWidth - innerWidth,
    glass: innerWidth,
  }
}

const scrollOf = (page: Page, sheet: string) => page.locator(sheet).evaluate((e) => Math.round(e.scrollTop))

/**
 * Press the `at`-th element of `rows` (a CSS selector of the list's pressable rows), and hold the fold it opens to P1-P5.
 * `paper` is the paper's test id. Returns the law lines broken (empty when none); it leaves the fold shut.
 */
export async function paperFoldLaws(page: Page, o: { sheet: string; rows: string; at?: number; paper: string; where: string }): Promise<string[]> {
  const at = o.at ?? 0
  const failures: string[] = []
  const row: Locator = page.locator(o.rows).nth(at)
  await row.scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  const path = new URL(page.url()).pathname
  const before = await page.evaluate(HELD, { rows: o.rows, at })
  const scrollBefore = await scrollOf(page, o.sheet)
  expect(before, `${o.where}: no row ${at} of ${o.rows} to press`).not.toBeNull()
  const paper = page.getByTestId(o.paper)

  await row.click()
  await expect(paper, `${o.where}: the row's press opened no ${o.paper}`).toBeVisible()
  await page.waitForTimeout(300)

  // P1
  const open = await page.evaluate(HELD, { rows: o.rows, at })
  if (JSON.stringify(open) !== JSON.stringify(before)) failures.push(`${o.where}: P1 the press moved a row above or beside the fold: ${JSON.stringify(before?.pressed)} → ${JSON.stringify(open?.pressed)}`)
  const scrollOpen = await scrollOf(page, o.sheet)
  if (scrollOpen !== scrollBefore) failures.push(`${o.where}: P1 the press scrolled the sheet ${scrollBefore} → ${scrollOpen}`)
  if ((await row.getAttribute('aria-expanded')) !== 'true') failures.push(`${o.where}: P5 the pressed row does not say it is open (aria-expanded)`)

  // P2, P3
  const m = await page.evaluate(PAPER, { paper: o.paper, sheet: o.sheet })
  if (m === null) failures.push(`${o.where}: P2 no ${o.paper} on the page`)
  else {
    if (!m.isPaper) failures.push(`${o.where}: P2 ${o.paper} is not a paper`)
    for (const p of m.pinned) failures.push(`${o.where}: P2 the paper is not in flow: ${p}`)
    if (before && m.box[1] < before.pressed[1] + before.pressed[3] - 1) failures.push(`${o.where}: P2 the paper begins at y=${m.box[1]}, above the pressed row's foot ${before.pressed[1] + before.pressed[3]}`)
    if (m.box[0] < -1 || m.box[0] + m.box[2] > m.glass + 1) failures.push(`${o.where}: P2 the paper runs off the glass (${m.box[0]}..${m.box[0] + m.box[2]} of ${m.glass})`)
    if (m.sideways > 1) failures.push(`${o.where}: P2 the page scrolls sideways by ${m.sideways} px with the paper open`)
    for (const c of m.covered) failures.push(`${o.where}: P3 the tab bar's ${c} is covered while the paper stands`)
  }

  // P4
  await page.goBack()
  await expect(paper, `${o.where}: P4 Back did not close the paper`).toHaveCount(0)
  if (new URL(page.url()).pathname !== path) failures.push(`${o.where}: P4 Back left the screen (${new URL(page.url()).pathname})`)
  await page.waitForTimeout(300)
  const shut = await page.evaluate(HELD, { rows: o.rows, at })
  if (JSON.stringify(shut) !== JSON.stringify(before)) failures.push(`${o.where}: P4 after Back the rows are not where they were`)
  if ((await scrollOf(page, o.sheet)) !== scrollBefore) failures.push(`${o.where}: P4 after Back the sheet's scroll is not what it was`)

  // P5
  await row.click()
  await expect(paper, `${o.where}: P5 the second opening`).toBeVisible()
  await row.click()
  await expect(paper, `${o.where}: P5 the row pressed again did not close its paper`).toHaveCount(0)
  if ((await row.getAttribute('aria-expanded')) !== 'false') failures.push(`${o.where}: P5 the row still says it is open after its paper closed`)
  return failures
}
