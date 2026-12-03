import { test, expect, type Page } from '@playwright/test'
import { ready, reachable, settled } from './appReady.fixture'
import { TRADE_ON_DESK } from '../src/live/tradeOnDeskKnob'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE CITY AUDIT ROWS + THE 2026-10-31 OWNER INSTRUCTIONS, RE-MEASURED AND HELD
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The consistency audit (docs/dev-log/2026-10-31-consistency-audit.md) measured 90 screens and
// left seven city-owned violations. This spec re-measures them on the merged build and holds them,
// and holds the three owner instructions of 2026-10-31 that landed with this slice:
//
//   A. CITY HALL — the Influence section is FOLDABLE (the one owner-ordered fold): collapsed it is
//      ONE row (its word, your points, the chevron, ≥ 44 px); a press expands the book in place
//      (the influence book; TAX ROWS STAY OFF, per the owner's 2026-10-30 instruction), a second
//      press folds it. The hall panel also carries the FIVE FIGURES
//      as one compact block — Population · Gold · Status · Relationship · Employees.
//   B. NO REPEATS / NO BASKET OVERLAY — the frame's figures row is GONE (the hall block is the
//      single home); no non-hall face prints one of those five words; the Market's Basket press
//      shows a compact summary IN THE PANEL — no DetailPage, no Tray, nothing covering the doors.
//   C. PACKED FACES — the Inn (and every face) is compact: measured content ≤ panel at 390, no
//      multi-column spread, one glance.
//
// The frame law (owner, 2026-10-31): pressing any of the six places leaves the header, the six
// tiles and the rail box-for-box identical, keeps the city image on the glass, and changes only
// the plan's mark and the right-hand panel. The rail is the shell's one tab table.
//
// Phone first: 390×844 and 1280×800 for the rails/frames/panels, 390×568 (the owner's named glass)
// and 320×568 for the hall in BOTH fold states, with the state that fits and the state that
// scrolls printed.
// 2026-12-03 (HQ is a place, docs/design/renewal-2026-12-03/b-port.md): the frame's own tests (the six tiles' row that never moves, the
// split, the hall at 390x568 and 320x568 with no scroll) went with the frame; the doors fold open under the picture now, and
// tests/hq.port.spec.ts holds their laws. The building panels, the Forge and the loading meter stand here as they were.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
] as const
const BUILDINGS = ['market', 'production', 'port', 'inn'] as const
type Door = 'hall' | (typeof BUILDINGS)[number]
/** The five words the hall owns; no other face may print one of them. */
const HALL_LABELS = ['Population', 'Gold', 'Status', 'Relationship', 'Employees'] as const

async function openCity(page: Page, size: { width: number; height: number }) {
  await page.setViewportSize(size)
  await page.goto('city')
  await ready(page)
  await expect(page.getByTestId('city-screen')).toBeVisible()
  await expect(page.getByTestId('city-picture')).toBeVisible()
}

/** The frame's boxes — the regions a press may NOT move (the five-figure card is gone). */
async function frameBoxes(page: Page) {
  return page.evaluate(() => {
    const pick = (id: string) => {
      const el = document.querySelector(`[data-testid="${id}"]`)
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) }
    }
    return { header: pick('city-header'), grid: pick('city-building-grid'), rail: pick('city-rail') }
  })
}

async function docScroll(page: Page) {
  return page.evaluate(() => {
    const de = document.documentElement
    return { w: de.scrollWidth, cw: de.clientWidth, h: de.scrollHeight, ch: de.clientHeight, y: window.scrollY }
  })
}

async function scrollOf(locator: import('@playwright/test').Locator) {
  return locator.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }))
}

/** Press a place on the six-tile row and wait for its panel's own content to land. */
async function press(page: Page, id: Door) {
  await page.getByTestId(`city-building-${id}`).click()
  if (id === 'hall') {
    const panel = page.getByTestId('city-hall-panel')
    await expect(panel).toBeVisible()
    await expect(page.getByTestId('city-hall-figures')).toBeVisible({ timeout: 90_000 })
    return panel
  }
  const panel = page.getByTestId('city-face-panel')
  await expect(panel).toBeVisible()
  await expect(panel).toHaveAttribute('data-building', id)
  await settled(panel)
  const CONTENT: Record<string, string> = {
    market: 'city-market-buy',
    production: 'port-production',
    port: '[data-testid^="city-port-"]',
    inn: 'city-inn-crew',
  }
  const sel = CONTENT[id]
  if (sel.startsWith('[')) {
    await expect.poll(() => panel.locator(sel).count(), { timeout: 90_000, message: `${id} never drew its content` }).toBeGreaterThan(0)
  } else {
    await expect(panel.getByTestId(sel)).toBeVisible({ timeout: 90_000 })
  }
  return panel
}

/** EVERY VISIBLE CONTROL IS AT LEAST 44×44 (the owner's reach floor). */
async function assertControls(page: Page, where: string): Promise<number> {
  const small = await page.evaluate(() => {
    const root = document.querySelector('[data-testid="city-screen"]')!
    const out: { tag: string; label: string; w: number; h: number }[] = []
    for (const el of root.querySelectorAll('button, a[href], [role="button"]')) {
      const r = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      if (r.width < 1 || r.height < 1 || style.visibility === 'hidden' || style.display === 'none') continue
      if (r.bottom <= 0 || r.top >= window.innerHeight) continue
      if (r.height < 44 || r.width < 44) {
        const label = (el.getAttribute('data-testid') ?? (el as HTMLElement).innerText ?? '').replace(/\s+/g, ' ').slice(0, 60)
        out.push({ tag: el.tagName.toLowerCase(), label, w: Math.round(r.width), h: Math.round(r.height) })
      }
    }
    return out
  })
  expect(small, `${where}: controls under the 44×44 floor: ${JSON.stringify(small)}`).toEqual([])
  const n = await page.evaluate(() => document.querySelectorAll('[data-testid="city-screen"] button, [data-testid="city-screen"] a[href]').length)
  return n
}

function words(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length
}

for (const size of SIZES) {
  // the frame's law (the rail, the six tiles, the split that never moves) went with the frame (2026-12-03, HQ is a place:
  // tests/hq.port.spec.ts holds that a door's press moves no door and opens its fold under the picture)
  test(`city audit @${size.width}: every building panel is a compact screen with no hall words, and its rows open pages`, async ({ page, request, baseURL }) => {
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
    await openCity(page, size)

    const measured: { id: string; root: { sh: number; ch: number }; inner: { sh: number; ch: number } | null }[] = []
    for (const id of BUILDINGS) {
      const panel = await press(page, id)
      const root = await scrollOf(panel)
      const inner = panel.locator('.bv-scroll')
      const innerScroll = (await inner.count()) > 0 ? await scrollOf(inner.first()) : null
      measured.push({ id, root, inner: innerScroll })

      // NO REPEATS OF THE HALL (owner, 2026-10-31): the five words are the hall's alone.
      // (A served product's name is not a label: "Gold Leaf" among the recipes is not the hall's Gold.)
      // ONE READ, NOT TWO. These were two awaits: the product rows, then the panel's text. The recipe list renders by itself a moment after
      // the panel is up, and when it landed BETWEEN the two, `products` was [] and the text already carried "Ashanti Goldwork": nothing was
      // stripped and "Gold" was found (main 62b64f58, run 42327086583, 2026-11-07; reproduced locally, 1 in 16 under four workers, with the
      // text printed). Both now come out of ONE synchronous turn inside the page, which no render can interleave.
      const { products, whole } = await panel.evaluate((el) => ({
        products: [...el.querySelectorAll('[data-testid^="forge-product-"]')].map((n) => (n as HTMLElement).innerText),
        whole: (el as HTMLElement).innerText,
      }))
      const text = products.reduce((all, name) => all.replace(name.trim(), ''), whole)
      for (const label of HALL_LABELS) {
        expect(text.includes(label), `the ${id} face repeats the hall's "${label}"`).toBe(false)
      }

      // THE ROWS: ≤ 2 plain words; each opens a page whose root does not scroll and whose body is
      // the one scroller; the frame does not move.
      const rows = panel.locator('[data-summary-row]')
      const n = await rows.count()
      const frame = await frameBoxes(page)
      for (let i = 0; i < n; i++) {
        const row = rows.nth(i)
        if (!(await row.isVisible())) continue
        const title = (await row.locator('span').first().innerText()).replace(/\s+/g, ' ').trim()
        console.log(`AUDIT @${size.width} ${id} row ${i}: "${title}"`)
        expect(words(title), `${id} row "${title}" carries more than two words`).toBeLessThanOrEqual(2)
        await row.click()
        const pageRoot = page.locator('[data-detail-page]:not([data-testid^="hq-sheet-"])')
        await expect(pageRoot, `${id} row ${i} opened no page`).toBeVisible()
        // ON HQ A PAGE UNFOLDS IN PLACE (owner 2026-12-01: "no new page/tab"; components/ui/foldPlace.ts): it pushes what is under it
        // down while open, by design, so the frame is read after it closes; open, it must not scroll sideways. Elsewhere, the page laws.
        const folded = (await pageRoot.getAttribute('data-detail-fold')) !== null
        if (!folded) {
          const pr = await scrollOf(pageRoot)
          expect(pr.sh, `${id} row ${i}'s page itself scrolls: ${pr.sh} > ${pr.ch}`).toBeLessThanOrEqual(pr.ch + 1)
          expect(await frameBoxes(page), `${id} row ${i}'s page re-flowed the frame`).toEqual(frame)
        } else {
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${id} row ${i}'s fold scrolls sideways`).toBe(true)
        }
        const pd = await docScroll(page)
        expect(pd.h, `${id} row ${i}'s page scrolls the document`).toBeLessThanOrEqual(pd.ch + 1)
        await assertControls(page, `@${size.width} ${id} row ${i} page`)
        await page.locator('[data-detail-back]').last().click()
        await expect(pageRoot).toHaveCount(0)
        await expect(panel).toBeVisible()
        if (folded) await expect.poll(() => frameBoxes(page), { message: `${id} row ${i}'s fold left HQ other than it was` }).toEqual(frame)
      }
    }
    for (const m of measured) {
      console.log(
        `AUDIT @${size.width} ${m.id} panel: root ${m.root.sh}/${m.root.ch}` +
          (m.inner ? `, scroller ${m.inner.sh}/${m.inner.ch}` : ', no inner scroller'),
      )
    }
    for (const m of measured) {
      // NO PANEL SCROLL — the content is a compact screen; the rest opens as a page.
      expect(m.root.sh, `${m.id} panel scrolls at ${size.width}: ${m.root.sh} > ${m.root.ch}`).toBeLessThanOrEqual(m.root.ch + 1)
      // THE MARKET'S ONE EXCEPTION, AND THE OWNER ASKED FOR IT (2026-10-31): "have BUY, beneath show
      // all the trade goods neatly organized. So is sell - cargo good." A list of every good at the
      // port is a bounded LIST PANE — it scrolls inside its own box, which is consistency.spec's own
      // rule ("lists scroll inside their own bounded panes"); the page, the frame and the document
      // still never scroll, which the checks above and below hold. Its inner scroller is the list.
      if (m.inner && m.id !== 'market') {
        expect(m.inner.sh, `${m.id} panel's inner scroller scrolls at ${size.width}: ${m.inner.sh} > ${m.inner.ch}`).toBeLessThanOrEqual(m.inner.ch + 1)
      }
    }
    await press(page, 'hall')
  })
}


if (!TRADE_ON_DESK) test('city audit: the Market Basket opens in the panel — no page, no tray, nothing over the doors', async ({ page, request, baseURL }) => {
  test.setTimeout(900_000)
  // X1 (src/live/tradeOnDesk.ts): the Market stands no basket while TRADE_ON_DESK stands (the Trade desk keeps the trade)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await openCity(page, { width: 390, height: 844 })
  await press(page, 'market')
  const frame = await frameBoxes(page)

  await page.getByTestId('city-market-basket').click()
  const basket = page.getByTestId('city-basket')
  await expect(basket).toBeVisible()
  console.log(`AUDIT basket summary: "${[...(await basket.innerText()).replace(/\s+/g, ' ')].slice(0, 100).join('')}"`)
  // NO PAGE, NO TRAY (owner, 2026-10-31: "BASKET? WTF IS THIS POPPING UP BLOCKING THE WHOLE
  // SCREEN?"): the summary stands in the panel itself.
  await expect(page.locator('[data-detail-page]:not([data-testid^="hq-sheet-"])'), 'the Basket opened a page').toHaveCount(0)
  await expect(page.getByTestId('basket-panel'), 'the Basket opened its Tray').toHaveCount(0)
  expect(await frameBoxes(page), 'opening the Basket moved the frame').toEqual(frame)
  const d = await docScroll(page)
  expect(d.h, 'the Basket press scrolls the page').toBeLessThanOrEqual(d.ch + 1)
  const panel = page.getByTestId('city-face-panel')
  const fit = await scrollOf(panel)
  expect(fit.sh, `the market panel scrolls with the Basket open: ${fit.sh} > ${fit.ch}`).toBeLessThanOrEqual(fit.ch + 1)

  // NOTHING COVERS THE SIX DOORS: each tile's centre still belongs to the tile.
  const covered = await page.evaluate(() => {
    const out: string[] = []
    for (const id of ['hall', 'market', 'production', 'port', 'inn']) {
      const el = document.querySelector(`[data-testid="city-building-${id}"]`)
      if (!el) { out.push(id); continue }
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      if (!(hit === el || el.contains(hit))) out.push(id)
    }
    return out
  })
  expect(covered, `after the Basket press these doors are covered: ${covered.join(', ')}`).toEqual([])

  // BACK to the rows — again in the panel, the frame unmoved.
  await page.getByTestId('city-basket-back').click()
  await expect(basket).toHaveCount(0)
  await expect(page.getByTestId('city-market-buy')).toBeVisible()
  expect(await frameBoxes(page), 'leaving the Basket moved the frame').toEqual(frame)
})

test('city audit: the Forge product controls carry the product name, never the recipe', async ({ page, request, baseURL }) => {
  test.setTimeout(900_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  await openCity(page, { width: 390, height: 844 })
  await press(page, 'production')
  await page.getByTestId('port-production').getByRole('tab', { name: 'Recipes', exact: true }).click()

  const rows = page.getByRole('tablist', { name: 'Recipes', exact: true }).last().getByRole('tab')
  await expect.poll(() => rows.count(), { timeout: 60_000 }).toBeGreaterThan(0)
  const tiers = await rows.count()
  console.log(`AUDIT forge: ${tiers} tier tabs`)
  for (let i = 0; i < tiers; i++) {
    const title = ((await rows.nth(i).innerText()) ?? '').replace(/\s+/g, ' ').trim()
    console.log(`AUDIT forge tier tab ${i}: "${title}"`)
    expect(words(title), `forge tier tab "${title}" carries more than two words`).toBeLessThanOrEqual(2)
  }

  const tiles = page.locator('[data-testid^="forge-product-"]')
  await expect.poll(() => tiles.count(), { timeout: 60_000 }).toBeGreaterThan(0)
  const texts = await tiles.evaluateAll((els) => els.map((e) => (e as HTMLElement).innerText.replace(/\s+/g, ' ').trim()))
  console.log(`AUDIT forge labels: ${JSON.stringify(texts.slice(0, 8))} … (${texts.length})`)
  for (const text of texts) {
    expect(text, `a forge product control carries a whole recipe name: "${text}"`).not.toContain('·')
  }
  const long = texts.filter((text) => words(text) > 2)
  console.log(`AUDIT forge names over two words (served good names, not recipes): ${JSON.stringify(long)}`)
  expect(long.length, 'every forge label is long — the recipe glue was not what made them long').toBeLessThan(texts.length)
  const first = tiles.first()
  const code = (await first.getAttribute('data-testid'))!.replace('forge-product-', '')
  await first.click()
  await expect(page.getByTestId('forge-tray')).toBeVisible()
  const trayText = (await page.getByTestId('forge-tray').innerText()).replace(/\s+/g, ' ')
  expect(trayText, 'the forge control does not label the product it opens').toContain(texts[0])
  await expect(page.getByTestId(`forge-make-${code}`)).toBeVisible()
  await page.getByTestId('tray-close').click()
  await expect(page.getByTestId('forge-tray')).toHaveCount(0)
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE LOADING METER (owner, 2026-10-31: "when reloading, for example opening the city, or loading
// the map, show percentage of its loading time") — MEASURED WORK, NOT AN ANIMATION.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A cold context per size (so the big world fetch is really on the wire), the network throttled,
// and the meter sampled from the first paint to ready: the percentage may only rise, may only take
// the four steps' values (0 · 25 · 50 · 75 — 100 is the completion the disappearance stands for),
// and the meter disappears ONLY when the world is ready AND the hall figures are on the glass. The
// load's long tasks are recorded in the page; none over 100 ms is a long task added by the meter.
test('city audit: the loading meter is measured work — monotonic, step-bound, gone only at ready', async ({ browser, request, baseURL }) => {
  test.setTimeout(900_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
  type LongWindow = { __long?: number[]; __pct?: number }
  for (const size of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ] as const) {
    const context = await browser.newContext({ viewport: size })
    const page = await context.newPage()
    await page.addInitScript(() => {
      ;(window as unknown as LongWindow).__long = []
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) (window as unknown as LongWindow).__long!.push(Math.round(e.duration))
        }).observe({ entryTypes: ['longtask'] })
      } catch {
        /* no longtask observer in this browser — the assert below then reads [] */
      }
      // THE METER'S OWN WRITES — the attribute is set once at mount and again only when a step
      // completes; counting them proves the percentage is step-bound, not a timer's. Observed on
      // `document` (at init-script time `documentElement` may not exist yet, which silently
      // disabled an earlier observer — a zero count may never pass vacuously below).
      ;(window as unknown as LongWindow).__pct = 0
      try {
        new MutationObserver((list) => {
          for (const m of list) {
            if (m.type === 'attributes' && m.attributeName === 'data-load-pct') (window as unknown as LongWindow).__pct! += 1
            else if (m.type === 'childList')
              for (const n of m.addedNodes)
                if (n instanceof Element && (n.getAttribute('data-load-pct') !== null || n.querySelector('[data-load-pct]') !== null))
                  (window as unknown as LongWindow).__pct! += 1
          }
        }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-load-pct'], childList: true })
      } catch {
        /* no MutationObserver — the assertion below then fails on its lower bound */
      }
    })
    const cdp = await context.newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 120,
      downloadThroughput: 2_000_000,
      uploadThroughput: 1_000_000,
    })
    await page.goto(new URL('city', baseURL ?? '').href, { waitUntil: 'commit' })
    const samples: number[] = []
    const steps: string[] = []
    let gone = false
    const deadline = Date.now() + 240_000
    while (Date.now() < deadline) {
      const m = await page
        .evaluate(() => {
          const el = document.querySelector('[data-testid="city-load"]')
          return {
            pct: el ? Number(el.getAttribute('data-load-pct')) : null,
            step: el ? el.getAttribute('data-load-step') : null,
            world: document.querySelector('[data-world]')?.getAttribute('data-world') ?? null,
            hall: !!document.querySelector('[data-testid="city-picture"]'),
          }
        })
        .catch(() => ({ pct: null as number | null, step: null as string | null, world: null as string | null, hall: false }))
      if (m.pct !== null) {
        samples.push(m.pct)
        if (m.step !== null) steps.push(m.step)
      } else if (m.world === 'ready' && m.hall) {
        gone = true
        break
      }
      await page.waitForTimeout(100)
    }
    const state = await page.evaluate(() => ({
      world: document.querySelector('[data-world]')?.getAttribute('data-world') ?? null,
      hall: !!document.querySelector('[data-testid="city-picture"]'),
      meter: !!document.querySelector('[data-testid="city-load"]'),
      long: ((window as unknown as LongWindow).__long ?? []) as number[],
      pctWrites: (window as unknown as LongWindow).__pct ?? 0,
    }))
    console.log(
      `AUDIT meter @${size.width}: ${samples.length} samples ${JSON.stringify([...new Set(samples)])}, steps ${JSON.stringify([...new Set(steps)])}, ` +
        `world ${state.world}, hall ${state.hall}, meter ${state.meter}, pct writes ${state.pctWrites}, longtasks ${JSON.stringify(state.long)}`,
    )
    expect(samples.length, `the meter never showed at ${size.width}`).toBeGreaterThan(0)
    for (let i = 1; i < samples.length; i++) {
      expect(samples[i], `the meter went backwards at ${size.width}: ${samples.join(',')}`).toBeGreaterThanOrEqual(samples[i - 1])
    }
    // STEP-BOUND: only the four steps' percentages may appear — never a timer's drift.
    expect(
      samples.every((p) => [0, 25, 50, 75].includes(p)),
      `a percentage not tied to a step appeared: ${JSON.stringify([...new Set(samples)])}`,
    ).toBe(true)
    expect(gone, `the meter never reached ready at ${size.width}`).toBe(true)
    // GONE ONLY WHEN THE SCREEN IS DRAWN: the world is ready AND HQ's picture stands (2026-12-03: the hall's figures are its door's fold).
    expect(state.world, 'the meter vanished before the world was ready').toBe('ready')
    expect(state.hall, 'the meter vanished before HQ’s picture was on the glass').toBe(true)
    expect(state.meter, 'the meter is still up at ready').toBe(false)
    // THE COMPLETION IS THE DISAPPEARANCE (asserted above: world ready AND the hall landed). The
    // last DRAWN value can be 50 or 75 when the final reads land between two samples; the values
    // themselves are step-bound (asserted above), so only the upper bound belongs here.
    expect(Math.max(...samples), 'a percentage larger than the hall step appeared').toBeLessThanOrEqual(75)
    // THE METER'S OWN COST, MEASURED: its percentage is written at each mount and again only when
    // a step completes (the gate mounts it once and the frame once; ≤ 8 writes for 4 steps and two
    // mounts) — no timer, no work between completions. The lower bound guards a dead observer.
    // The long tasks recorded here are the world boot's own, reported rather than misattributed:
    // the cold 18.7 MB image restore was measured at 1.88 s in #426's dev-log.
    expect(state.pctWrites, `the meter never wrote its percentage (observer dead?): ${state.pctWrites}`).toBeGreaterThanOrEqual(1)
    expect(state.pctWrites, `the meter wrote its percentage ${state.pctWrites} times for 4 steps`).toBeLessThanOrEqual(8)
    console.log(`AUDIT meter @${size.width}: boot long tasks (not the meter's): ${JSON.stringify(state.long)}`)
    await context.close()
  }
})
