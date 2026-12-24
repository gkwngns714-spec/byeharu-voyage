/// <reference types="node" />
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { test, expect, type Page } from '@playwright/test'
import { fleetLine } from '../src/domain/fleet'
import { setLocale } from '../src/lib/i18n'
import type { FleetView } from '../src/lib/rpc'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { dockedFleet, sailingFleet } from './mapWorld.fixture'
import { sendFarthest } from './sendFromMap.fixture'
import { SECOND_FLEET_SQL } from './twoFleets.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE FLEET LINE KEEPS ONE HEIGHT (UX plan 2026-12-15, item A2; review of PR #1035)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// The one fleet line (domain/fleet `fleetLine`) says where she is and when she arrives; a battle, the navy, her peace, her port time
// and a repair stand beside it as notes. Whatever it says, the row that prints it is one height: a fleet that leaves, lands, fights
// or is given peace moves nothing on the page. The review measured the Fleets card's task box at 44, 58, 66 and 80 px and Trade's
// 40-px strip holding 54 to 72 px.
//
// HOW: a company of two fleets at 390 x 844, one sent to sea. The words are the REAL ones: `fleetLine` is asked, in this process, for
// every state with the two longest city names the world is seeded with (data/ports.json) and each form of the countdown ("59s", "12m",
// "3h 20m", "2d 11h", "due"). Each answer is then put in her row's own cells (`fleet-line` / `fleet-clock`, `fleet-notes`,
// `fleet-from`) on HQ, Fleets, Cargo, Trade and her Map tray, and the row is measured:
//   H1  the row's height is the one it has as served, in every case;
//   H2  every cell stands inside its row (nothing runs out of it, sideways or down), and the page does not scroll sideways;
//   H3  a fleet in port and a fleet at sea have the same heading on HQ, and the same task box on Fleets.
// Trade's strip stands on a phone only while she is under way (Trade.tsx), so it is fed the cases at sea.
// The cells are put in beside the app's own (which are hidden for the measure and shown again), inside one synchronous step, so the
// app never draws between a case and its measure.

test.use({ locale: 'en-US', viewport: { width: 390, height: 844 } })
test.beforeAll(() => setLocale('en'))

const T0 = Date.UTC(2026, 11, 24, 12, 0, 0)
const iso = (ms: number): string => new Date(ms).toISOString()
const S = 1000
const MIN = 60 * S
const HOUR = 60 * MIN
const DAY = 24 * HOUR

/** The two longest city names in the seeded world. */
function longestCities(): [string, string] {
  const raw = JSON.parse(readFileSync(path.resolve(process.cwd(), 'data/ports.json'), 'utf8')) as unknown
  const rows = (Array.isArray(raw) ? raw : ((raw as { ports?: unknown[] }).ports ?? Object.values(raw as object))) as { name?: string }[]
  const names = rows.map((r) => r.name ?? '').filter(Boolean).sort((a, b) => b.length - a.length)
  return [names[0], names[1]]
}

interface Case {
  what: string
  line: string
  clock: string | null
  notes: string[]
  from: string | null
}

function cases(): { sea: Case[]; port: Case[] } {
  const [longest, second] = longestCities()
  const name = (code: string) => (code === 'FNC' ? longest : code === 'LIS' ? second : code)
  const said = (what: string, f: FleetView, from: string | null, portName = name): Case => {
    const l = fleetLine(f, portName, T0)
    return { what, line: l.text, clock: l.arrive, notes: l.notes, from }
  }
  const at = (left: number) => sailingFleet({ id: 's', name: 'Gaivota', from: 'LIS', to: 'FNC', legFrac: 0.3, segNm: 500, etaMs: T0 + left })
  const far = at(2 * DAY + 11 * HOUR)
  const from = `from ${second}`
  const sea: Case[] = [
    said('59s', at(59 * S), from),
    said('12m', at(12 * MIN), from),
    said('3h 20m', at(3 * HOUR + 20 * MIN), from),
    said('2d 11h', far, from),
    said('due', at(-5 * S), from),
    said('peace', { ...far, peace_until: iso(T0 + 4 * MIN + 48 * S) } as FleetView, from),
    said('battle', { ...far, busy_until: iso(T0 + 12 * MIN) } as FleetView, from),
    said('battle, navy on her way', { ...far, busy_until: iso(T0 + 12 * MIN), navy_at: iso(T0 + 11 * MIN) } as FleetView, from),
  ]
  const home = dockedFleet('p', 'Segunda', 'FNC')
  const port: Case[] = [
    said('in port', home, null),
    said('port time', { ...home, ready_at: iso(T0 + 42 * S) } as FleetView, null),
    said('repair', { ...home, status: 'REPAIRING', busy_until: iso(T0 + 3 * HOUR + 20 * MIN) } as FleetView, null),
    said('battle in port', { ...home, status: 'IN_BATTLE', busy_until: iso(T0 + 12 * MIN) } as FleetView, null),
    said('battle in port, navy on her way', { ...home, status: 'IN_BATTLE', busy_until: iso(T0 + 12 * MIN), navy_at: iso(T0 + 11 * MIN) } as FleetView, null),
    said('peace in port', { ...home, peace_until: iso(T0 + 4 * MIN + 48 * S) } as FleetView, null),
  ]
  return { sea, port }
}

interface Measure {
  what: string
  /** The row's height. */
  h: number
  /** The height of the box the measure is taken on a second time (Fleets: the task box), or null. */
  inner: number | null
  /** Cells that run out of the row. */
  out: string[]
  sideways: boolean
}

/** Put each case's words in the row's own cells and measure the row. The first entry is the row as served. */
async function measure(page: Page, block: string, inner: string | null, cs: readonly Case[]): Promise<Measure[]> {
  return page.evaluate(
    ({ block, inner, cs }) => {
      const row = document.querySelector<HTMLElement>(block)
      if (!row) throw new Error(`no row ${block}`)
      const lineEl = row.querySelector<HTMLElement>('[data-testid="fleet-line"], [data-testid="fleet-clock"]')
      const notesEl = row.querySelector<HTMLElement>('[data-testid="fleet-notes"]')
      const fromEl = row.querySelector<HTMLElement>('[data-testid="fleet-from"]')
      if (!lineEl && !notesEl) throw new Error(`${block} has neither a line nor a notes slot`)
      const clockOnly = lineEl?.getAttribute('data-testid') === 'fleet-clock'
      const read = (what: string, cells: HTMLElement[]) => {
        const r = row.getBoundingClientRect()
        const out: string[] = []
        for (const c of cells) {
          const b = c.getBoundingClientRect()
          if (b.width === 0 && b.height === 0) continue
          if (b.left < r.left - 0.5 || b.right > r.right + 0.5 || b.top < r.top - 0.5 || b.bottom > r.bottom + 0.5) out.push(`"${c.textContent}" ${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)} in ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`)
          if (c.scrollWidth > c.clientWidth + 1 && c.clientWidth > 0) out.push(`"${c.textContent}" is wider than its own cell`)
        }
        const box = inner ? row.querySelector<HTMLElement>(inner) : null
        return { what, h: r.height, inner: box ? box.getBoundingClientRect().height : null, out, sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }
      }
      const result = [read('as served', [])]
      for (const c of cs) {
        const made: HTMLElement[] = []
        const hidden: HTMLElement[] = []
        const cells: HTMLElement[] = []
        const stand = (el: HTMLElement, fill: (clone: HTMLElement) => void) => {
          const clone = el.cloneNode(false) as HTMLElement
          fill(clone)
          el.after(clone)
          el.style.display = 'none'
          made.push(clone)
          hidden.push(el)
          return clone
        }
        if (lineEl) {
          const words = clockOnly ? c.clock : c.line
          if (words !== null) {
            cells.push(
              stand(lineEl, (clone) => {
                // a flag the screen stands before the line stays before it
                const first = lineEl.firstElementChild
                if (first && (first.textContent ?? '').trim() === '') clone.append(first.cloneNode(true), ' ')
                clone.append(words)
              }),
            )
          }
        }
        if (notesEl) {
          const like = notesEl.querySelector('[data-testid="fleet-note"]')?.className ?? 'whitespace-nowrap tabular-nums'
          stand(notesEl, (clone) => {
            for (const n of c.notes) {
              const cell = document.createElement('span')
              cell.className = like
              cell.dataset.testid = 'fleet-note'
              cell.textContent = n
              clone.append(cell)
              cells.push(cell)
            }
          })
        }
        if (fromEl && c.from !== null) cells.push(stand(fromEl, (clone) => clone.append(c.from!)))
        result.push(read(c.what, cells))
        for (const m of made) m.remove()
        for (const h of hidden) h.style.display = ''
      }
      return result
    },
    { block, inner, cs },
  )
}

async function open(page: Page, to: string, block: string) {
  await page.getByTestId(`nav-cell-${to}`).first().click()
  await expect(page, `the press did not open ${to}`).toHaveURL(new RegExp(`${to}/?([?#].*)?$`), { timeout: 30_000 })
  await expect(page.locator(block).first(), `${to} draws no row for the fleet`).toBeVisible({ timeout: 60_000 })
  await expect(page.locator(`${block} [data-testid="fleet-line"], ${block} [data-testid="fleet-clock"], ${block} [data-testid="fleet-notes"]`).first()).toBeAttached({ timeout: 60_000 })
}

test('the fleet line keeps one height with the longest names and every countdown, on HQ, Fleets, Cargo, Trade and the Map tray @390', async ({ page, request, baseURL }) => {
  test.setTimeout(900_000)
  test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
  await serveWorldImage(page, await patchedWorldImage('two-fleets', async (pg) => void (await pg.exec(SECOND_FLEET_SQL))))
  await page.goto('city')
  await ready(page)
  const rows = page.getByTestId('hq-route-row')
  await expect(rows).toHaveCount(2, { timeout: WORLD_BOOT_MS })
  const fleets = await rows.evaluateAll((els) => els.map((e) => e.getAttribute('data-fleet') ?? ''))
  await sendFarthest(page)
  await page.getByTestId('nav-cell-/fleets').first().click()
  const atSea = page.locator('[data-testid="fleet-card"][data-berth="sea"]')
  await expect(atSea, 'no fleet is at sea').toHaveCount(1, { timeout: 60_000 })
  const sailing = (await atSea.getAttribute('data-fleet-id')) ?? ''
  const docked = fleets.find((f) => f !== sailing)!
  const { sea, port } = cases()
  console.log(`the words fed: ${JSON.stringify([...sea, ...port].map((c) => [c.line, ...c.notes, c.from].filter(Boolean).join(' | ')))}`)

  const seen: Record<string, Measure[]> = {}
  const law = (where: string, ms: Measure[]) => {
    seen[where] = ms
    console.log(`${where}: ${ms.map((m) => `${m.what} ${m.h}${m.inner === null ? '' : `/${m.inner}`}`).join(', ')}`)
    const served = ms[0]
    for (const m of ms) {
      expect.soft(m.h, `H1 ${where}: "${m.what}" changed the row's height`).toBe(served.h)
      if (served.inner !== null) expect.soft(m.inner, `H1 ${where}: "${m.what}" changed the box's height`).toBe(served.inner)
      expect.soft(m.out, `H2 ${where}: "${m.what}" runs out of its row`).toEqual([])
      expect.soft(m.sideways, `H2 ${where}: "${m.what}" makes the page scroll sideways`).toBe(false)
    }
  }

  for (const [fleet, state, cs] of [
    [sailing, 'at sea', sea],
    [docked, 'in port', port],
  ] as const) {
    await test.step(`HQ, ${state}`, async () => {
      const block = `[data-testid="hq-route-row"][data-fleet="${fleet}"]`
      await open(page, '/city', block)
      // the row, and her heading in it (her name, the line, Send): the first row of the list has no rule above it, so two rows are
      // compared by their headings
      law(`HQ ${state}`, await measure(page, block, 'div[data-fleet-id]', cs))
    })
    await test.step(`Fleets, ${state}`, async () => {
      const block = `[data-testid="fleet-card"][data-fleet-id="${fleet}"]`
      await open(page, '/fleets', block)
      law(`Fleets ${state}`, await measure(page, block, '[data-testid="fleet-task"]', cs))
    })
    await test.step(`Cargo, ${state}`, async () => {
      const block = `[data-testid="cargo-fleet"][data-fleet="${fleet}"]`
      await open(page, '/cargo', block)
      law(`Cargo ${state}`, await measure(page, block, '[data-testid="cargo-where"]', cs))
    })
    await test.step(`the Map tray, ${state}`, async () => {
      await page.getByTestId('nav-cell-/map').first().click()
      await page.waitForSelector('[data-testid="map-chart"]', { timeout: 60_000 })
      const corner = page.getByTestId('map-fleets-corner')
      const row = corner.locator(`[data-testid="map-fleet-row"][data-fleet-id="${fleet}"]`)
      if (!(await row.isVisible())) await corner.locator('button[aria-expanded]').first().click()
      await expect(row).toBeVisible({ timeout: 30_000 })
      if ((await row.getAttribute('data-selected')) !== 'true') await row.click()
      const tray = '[data-testid="map-detail-tray"]'
      await expect(page.locator(`${tray} [data-testid="fleet-line"][data-fleet-id="${fleet}"]`).first(), 'her Map tray prints no line').toBeVisible({ timeout: 30_000 })
      // the tray's head: the box the title and the line stand in
      law(`Map tray ${state}`, await measure(page, tray, 'span:has(> span > [data-testid="fleet-line"])', cs))
      await page.locator(tray).getByTestId('tray-close').click()
    })
    if (state === 'at sea') await test.step('Trade, at sea (she is the fleet in hand: her Map tray was the last one opened)', async () => {
      // the plate on the picture that holds her strip (it may grow, the strip may not): both are measured
      const block = '[data-testid="trade-ship-head"]'
      await page.getByTestId('nav-cell-/command').first().click()
      await expect(page.getByTestId('trade-status'), 'Trade does not show the fleet that was sent').toHaveAttribute('data-state', 'sailing', { timeout: 60_000 })
      const ms = await measure(page, block, '[data-testid="trade-status"]', sea)
      law('Trade at sea', ms)
      expect(ms[0].inner, `Trade's strip is not its 40 px`).toBe(40)
    })
  }

  await test.step('H3: in port and at sea are one height', async () => {
    expect(seen['HQ at sea'][0].inner, 'HQ: a fleet at sea and a fleet in port have headings of two heights').toBe(seen['HQ in port'][0].inner)
    expect(seen['Fleets at sea'][0].inner, 'Fleets: the task box at sea and in port are two heights').toBe(seen['Fleets in port'][0].inner)
  })
})
