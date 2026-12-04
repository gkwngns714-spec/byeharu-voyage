import { test, expect, type Page } from '@playwright/test'
import { KO_PORTS } from '../src/lib/i18n/names/ports'
import { reachable, ready } from './appReady.fixture'
import { phoneLaws, readGlass } from './unfold.fixture'
import { LOCALES } from './korean.paused'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE TRADE DESK'S LOOK — measured at three wide glasses and a phone (2026-11-05; redrawn 2026-12-03 for the port renewal)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The 2026-11-05 laws held a trading terminal of three card panes. The port renewal (docs/design/renewal-2026-12-03/b-port.md, "Trade,
// desktop: three columns") replaced it: the place (the market's picture, the harbour chips, her fleet, her hold, supplies and crew), the
// goods as crates, and the bill on paper. The behaviour each law guarded stands on the new shape:
//   (a) THE THREE COLUMNS stand apart: at least 12 px between them, none touching the glass's right edge; the bill is PAPER (`[data-paper]`).
//   (c) THE HIERARCHY: the screen's name in the top bar is at least 18 px; her three key figures (hold, supplies, crew) are at least the
//       body's 16 px over thick bars (at least 10 px); a crate's name runs at most two lines.
//   (b) THE DEFECT RULES STAND (the unfold apparatus), from 1,024, with the four longest city words planted on the first crates' sales:
//       no overlap, no one-letter wrap, no cut text without a way to read it, no sideways scroll.
//   (g) A PHONE: no sideways scroll, and no terminal (`data-desk` absent). The phone's own laws (no scroll box in the page, a row unfolds
//       in place) are tests/trade.port.spec.ts's.

const SIZES = [
  { width: 1440, height: 900 },
  { width: 1280, height: 800 },
  { width: 1024, height: 768 },
] as const

async function open(page: Page, glass: { width: number; height: number }) {
  await page.setViewportSize(glass)
  await page.goto('command')
  await ready(page)
  await expect(page.getByTestId('trade-good').first()).toBeVisible({ timeout: 120_000 })
  await page.waitForTimeout(500)
}

/** The desk's three columns, the title and the key figures, as boxes and sizes. Self-contained, shipped into the page. */
const READ = () => {
  const px = (e: Element | null) => (e ? parseFloat(getComputedStyle(e).fontSize) : 0)
  const box = (e: Element | null) => {
    if (!e) return null
    const r = e.getBoundingClientRect()
    return { l: r.left, t: r.top, r: r.right, b: r.bottom }
  }
  const panes = ['desk-pane-list', 'trade-board', 'desk-pane-ticket'].map((id) => ({ id, box: box(document.querySelector(`[data-testid="${id}"]`)) }))
  const line = document.querySelector('[data-testid="command-line"]')
  // her three meters: the figure over each, and the bar under it
  const figures = [...(line?.querySelectorAll('b.tabular-nums') ?? [])].map(px)
  const bars = [...(line?.querySelectorAll('[role="meter"]') ?? [])].map((e) => e.getBoundingClientRect().height)
  const names = [...document.querySelectorAll('[data-testid="trade-good"] b')].slice(0, 12).map((e) => {
    const lh = parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.3
    return { txt: e.textContent ?? '', lines: Math.round(e.getBoundingClientRect().height / lh) }
  })
  return {
    glass: innerWidth,
    // the screen's name is in the top bar (BarPlace: the one <h1>, 22 px in the name face)
    title: px(document.querySelector('[data-testid="page-title"]')),
    paper: document.querySelector('[data-testid="desk-pane-ticket"] [data-paper]') !== null,
    figures,
    bars,
    names,
    panes,
  }
}

/** THE WIDE CASE, PLANTED (not left to which sale the world shows): the first four crates' sales name the four cities with the longest
 *  single word of the language shown (a word is never broken, so a column is never narrower than it). */
async function plantLongCities(page: Page, ko: boolean) {
  const names = (ko ? Object.values(KO_PORTS) : Object.keys(KO_PORTS))
    .sort((a, b) => Math.max(...b.split(' ').map((w) => w.length)) - Math.max(...a.split(' ').map((w) => w.length)))
    .slice(0, 4)
  const where = '[data-testid="trade-good"] [data-testid="trade-good-sale"] > span'
  await expect.poll(() => page.locator(where).count(), { timeout: 60_000 }).toBeGreaterThanOrEqual(4)
  const planted = await page.evaluate((list) => {
    const slots = [...document.querySelectorAll('[data-testid="trade-good"]')]
      .map((c) => c.querySelector('[data-testid="trade-good-sale"] > span'))
      .filter(Boolean)
      .slice(0, 4)
    slots.forEach((e, i) => {
      if (e) e.textContent = list[i]
    })
    return slots.length
  }, names)
  expect(planted, 'the first crates have no best sale to plant a city in').toBe(4)
  await page.waitForTimeout(300)
}

for (const locale of LOCALES) {
  test.describe(`the Command desk is a card page — ${locale}`, () => {
    test.use({ locale })

    for (const glass of SIZES) {
      test(`the desk at ${glass.width}×${glass.height}: three columns, the type scale, no overlap`, async ({ page, request, baseURL }) => {
        test.setTimeout(420_000)
        test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
        await open(page, glass)
        const where = `${locale} desk @${glass.width}×${glass.height}`
        const failures: string[] = []
        if (glass.width >= 1024) await plantLongCities(page, locale === 'ko-KR')
        const d = await page.evaluate(READ)

        // (a) THE THREE COLUMNS
        if (!d.paper) failures.push(`${where}: (a) the bill is not paper`)
        const boxes = d.panes.map((p) => p.box)
        for (const [k, p] of d.panes.entries()) if (!p.box) failures.push(`${where}: (a) ${p.id} is not on the glass (column ${k + 1})`)
        for (let i = 1; i < boxes.length; i++) {
          const a = boxes[i - 1]
          const b = boxes[i]
          if (!a || !b) continue
          const gap = b.l - a.r
          if (gap < 11.5) failures.push(`${where}: (a) columns ${i} and ${i + 1} stand ${Math.round(gap)} px apart — the law is 12`)
        }
        const last = boxes[boxes.length - 1]
        if (last && d.glass - last.r < 11.5) failures.push(`${where}: (a) the bill stands ${Math.round(d.glass - last.r)} px from the glass's edge`)

        // (c) THE HIERARCHY
        if (d.title < 17.5) failures.push(`${where}: (c) the screen's name is ${d.title} px — the law is 18`)
        if (d.figures.length < 3 || Math.min(...d.figures) < 15.5) failures.push(`${where}: (c) a key figure is ${d.figures.join('/')} px — the law is 16, three of them`)
        if (d.bars.length < 2 || Math.min(...d.bars) < 9.5) failures.push(`${where}: (c) a meter's bar is ${d.bars.join('/')} px thick — the law is 10`)
        for (const n of d.names) if (n.lines > 2) failures.push(`${where}: (c) the crate name "${n.txt}" runs ${n.lines} lines`)

        // (b) THE DEFECT RULES (from 1,024, the narrowest desk: the goods' column must keep its names and figures readable)
        const flat = await readGlass(page, 'trade-board', 'trade-good', '[data-testid="command"]')
        failures.push(...phoneLaws(where, flat).map((m) => m.replace(/: \([abcd]\) /, ': (b) ')))

        if (failures.length > 0) console.log(`LAWS ${where}: ${failures.length} lines\n  ${failures.join('\n  ')}`)
        expect(failures, 'The Trade desk is not on its columns and type scale').toEqual([])
      })
    }

    test('the desk at 390×844: no terminal, no sideways scroll', async ({ page, request, baseURL }) => {
      test.setTimeout(420_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      await open(page, { width: 390, height: 844 })
      expect(await page.locator('[data-testid="command"][data-desk]').count()).toBe(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
    })

    // THE PHONE NEVER RUNS PAST THE GLASS, WHATEVER SHE CARRIES (2026-12-03, the review of the port's foundation: a four-digit hold ran the
    // desk's header 23 px past the glass). The Office keeps the desk's header line (the figures, and the thick cargo bar on its own line,
    // the row's 52 px). Trade has no header line since the port renewal: her hold is figured on the Sell row (and the desk's Hold meter);
    // with a three- and a four-digit hold written into that figure, at 320, 360 and 390, nothing scrolls sideways, the row ends inside the
    // glass, and it keeps its height (a purchase must not move the page under the finger).
    test('the phone at 320, 360 and 390: no sideways scroll with a three- and a four-digit hold, and the hold\'s line keeps its size', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL} — run \`npm run preview\` and re-run`)
      const faults: string[] = []
      const sidewaysOf = () =>
        [document.documentElement, ...document.querySelectorAll<HTMLElement>('body *')]
          .filter((el) => el.scrollWidth > el.clientWidth + 1 && (el === document.documentElement || /auto|scroll/.test(getComputedStyle(el).overflowX)))
          .map((el) => `${el.getAttribute('data-testid') ?? el.tagName} ${el.scrollWidth} > ${el.clientWidth}`)
      // TRADE: the Sell row's hold figure
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto('command')
      await ready(page)
      await expect(page.getByTestId('trade-hold')).toBeAttached({ timeout: 120_000 })
      for (const width of [320, 360, 390]) {
        await page.setViewportSize({ width, height: 844 })
        await page.waitForTimeout(300)
        let h0: number | null = null
        for (const hold of [null, '120 / 180', '1,240 / 1,800']) {
          const d = await page.evaluate(
            ({ hold, src }) => {
              const sideways = new Function(`return (${src})()`) as () => string[]
              const row = document.querySelector('[data-testid="trade-hold"]')!
              const fig = row.querySelector('b.tabular-nums')!
              const was = fig.textContent
              if (hold !== null) fig.textContent = hold
              const r = row.getBoundingClientRect()
              const right = Math.max(...[...row.querySelectorAll('*')].map((el) => el.getBoundingClientRect().right))
              const out = { sideways: sideways(), right: Math.round(right), h: Math.round(r.height), glass: window.innerWidth }
              fig.textContent = was
              return out
            },
            { hold, src: sidewaysOf.toString() },
          )
          const tag = `${locale} /command @${width}${hold ? ` hold ${hold}` : ''}`
          if (d.sideways.length > 0) faults.push(`${tag}: scrolls sideways: ${d.sideways.join(' · ')}`)
          if (d.right > d.glass) faults.push(`${tag}: the hold's line ends at ${d.right} px, past the ${d.glass}-px glass`)
          if (h0 === null) h0 = d.h
          else if (d.h !== h0) faults.push(`${tag}: the hold's line is ${d.h} px tall, it was ${h0}`)
        }
      }
      // THE OFFICE: the desk's header line, as before
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto('office')
      await ready(page)
      await expect(page.getByTestId('command-line')).toBeVisible({ timeout: 120_000 })
      for (const width of [320, 360, 390]) {
        await page.setViewportSize({ width, height: 844 })
        await page.waitForTimeout(300)
        for (const hold of [null, '120 / 180', '1,240 / 1,800']) {
          const d = await page.evaluate(
            ({ hold, src }) => {
              const sideways = new Function(`return (${src})()`) as () => string[]
              const cargo = document.querySelector('[data-testid="command-cargo"]')!
              const node = document.createTreeWalker(cargo.querySelector('[data-figure-box]')!, NodeFilter.SHOW_TEXT).nextNode() as Text
              const was = node.data
              if (hold !== null) node.data = hold
              const line = document.querySelector('[data-testid="command-line"]')!
              const right = Math.max(...[...line.querySelectorAll('*')].map((el) => el.getBoundingClientRect().right))
              const bar = line.querySelector('[role="meter"]')!.getBoundingClientRect()
              const out = { sideways: sideways(), right: Math.round(right), bar: Math.round(bar.width), barH: Math.round(bar.height), lineH: Math.round(line.getBoundingClientRect().height), glass: window.innerWidth }
              node.data = was
              return out
            },
            { hold, src: sidewaysOf.toString() },
          )
          const tag = `${locale} /office @${width}${hold ? ` hold ${hold}` : ''}`
          if (d.sideways.length > 0) faults.push(`${tag}: scrolls sideways: ${d.sideways.join(' · ')}`)
          if (d.right > d.glass) faults.push(`${tag}: the header line ends at ${d.right} px, past the ${d.glass}-px glass`)
          if (d.bar < d.glass - 64) faults.push(`${tag}: the cargo bar is ${d.bar} px wide, not the line`)
          if (d.barH < 10) faults.push(`${tag}: the cargo bar is ${d.barH} px thick`)
          if (d.lineH !== 52) faults.push(`${tag}: the header line is ${d.lineH} px tall, not the row's 52`)
        }
      }
      expect(faults, 'the phone never runs past the glass').toEqual([])
    })
  })
}
