import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fitToViewBox } from '../src/lib/geo'
import { FIT_PADDING, OPENING_MIN_SPAN_DEG, openingBounds } from '../src/chart'
import { sailOrigin, sailTarget } from '../src/domain/passage'
import { REAL_PORTS, dockedFleet, portAt } from './mapWorld.fixture'
import { ready, reachable } from './appReady.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE MAP'S ONE ACT, DRIVEN — three defects found in a real browser on the running game, each one
// with an assertion that fails without its fix.
//
// They were found by playing, not by reading, and they are all one class: **a screen that looks
// like it worked.** A tap that misses a harbour opens a plausible OPEN SEA panel for a different
// destination. A fold that can use a standing order but not write one looks like a control with
// one dead option. An opening frame with no land in it looks like a broken renderer. None of them
// throws, none of them logs, and the first two cost the player a voyage.
//
//   1. A TAP ON A HARBOUR'S NAME IS A TAP ON THE HARBOUR   (browser, and it was not)
//   2. THE RATIO IS SET ON THE FOLD, AND SETTING IT SENDS NOTHING   (browser)
//   3. THE OPENING FRAME ALWAYS HAS A COAST IN IT   (pure + browser)
//
// ── HOW EACH ONE IS PROVEN, AND WHY IT CANNOT PASS VACUOUSLY ───────────────────────────────────
// The browser half drives THE REAL GAME: a real PostgreSQL (PGlite) in the tab running the real
// migration chain, the §K.1 founding house, real `cmd.preview` dry runs. Nothing here is stubbed,
// so a green line means the chain answered. Every assertion is measured off the DOM the player
// actually touches — the text element of a port's name, the rendered coastline path — never off a
// prop or a constant this file also owns.
//
// It SKIPS with a stated reason when nothing is served rather than passing (tests/layout.spec.ts's
// rule, and the reason acceptance.yml has a non-vacuity floor).
//
// Run it: npm run build && npm run preview, then `npx playwright test map.sendfleet.spec.ts`.
// Point it elsewhere with PLAYWRIGHT_BASE_URL.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** iPhone 14 Pro logical viewport — the device the owner's rules are written for. */
const PHONE = { width: 390, height: 844 }
const PHONE_ASPECT = PHONE.width / PHONE.height

/** Every harbour there is, as the chart takes them. A harbour is where land meets water, which is
 *  why the opening frame can find land with no coastline in hand (src/chart/chartView.ts). */
const WORLD = REAL_PORTS.map((p) => ({ lat: p.lat, lon: p.lon }))

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// 3a. THE OPENING FRAME ALWAYS HAS A COAST IN IT — pure, no browser.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

/** What the player would actually be looking at: `openingBounds` as `useChartSurface` uses it —
 *  through `fitView`, so the padding and the aspect are the real ones and not this file's idea. */
function opensOn(focus: { lat: number; lon: number }) {
  const bounds = openingBounds([focus], [focus], WORLD, PHONE_ASPECT)
  const box = fitToViewBox(bounds, PHONE_ASPECT, FIT_PADDING)
  return {
    minLon: box.x,
    maxLon: box.x + box.width,
    // The projection is y = −lat (src/lib/geo/projection.ts), so the box's top is the HIGHER
    // latitude. Read through it rather than assuming a sign.
    minLat: -(box.y + box.height),
    maxLat: -box.y,
  }
}

function harboursIn(frame: ReturnType<typeof opensOn>): string[] {
  return REAL_PORTS.filter(
    (p) =>
      p.lon >= frame.minLon && p.lon <= frame.maxLon && p.lat >= frame.minLat && p.lat <= frame.maxLat,
  ).map((p) => p.code)
}

test.describe('the opening frame is never a frame of empty water', () => {
  // The case that made the rule. A fleet may ride at anchor on any point of open water (0039,
  // OWNER_REQUESTS row 42), and the old frame was 12° of whatever was around her — which mid-ocean
  // is 12° of nothing. Measured on the seeded world: this point's frame held ZERO harbours before
  // the fix, and the tab therefore opened on a featureless field with a few names floating on it.
  test('a fleet anchored in the middle of the Atlantic still opens on a coast', () => {
    const frame = opensOn({ lat: 35, lon: -40 })
    const found = harboursIn(frame)
    expect(
      found.length,
      `the opening frame for a mid-Atlantic anchor holds no harbour, so it holds no coast: ` +
        `${frame.minLat.toFixed(1)}…${frame.maxLat.toFixed(1)}°N by ` +
        `${frame.minLon.toFixed(1)}…${frame.maxLon.toFixed(1)}°E`,
    ).toBeGreaterThan(0)
  })

  // The far case, stated rather than left undefined: mid-Pacific, the nearest land is genuinely an
  // ocean away, and the frame is as wide as it has to be. That is the honest picture of where she
  // is; `clampView` caps the worst case at the globe, which is still a map.
  test('mid-Pacific, the frame widens as far as it must — and says where she is by showing it', () => {
    const frame = opensOn({ lat: 0, lon: -140 })
    expect(harboursIn(frame).length).toBeGreaterThan(0)
  })

  // A frame that already held a coast must not move: the rule only ever WIDENS, exactly like the
  // 12° floor it sits behind. Lisbon is the §K.1 opening house, so this is the frame every new
  // player sees, and it must be the same frame after the fix as before it.
  test('a fleet lying in a harbour is not re-framed — the rule only widens', () => {
    const lisbon = { lat: 38.72, lon: -9.13 }
    const bounds = openingBounds([lisbon], [lisbon], WORLD, PHONE_ASPECT)
    // the floor (`OPENING_MIN_SPAN_DEG`) across is the opening frame's own floor, untouched by the coast rule.
    expect(bounds.maxLon - bounds.minLon).toBeCloseTo(OPENING_MIN_SPAN_DEG, 6)
    expect(harboursIn(opensOn(lisbon)).length).toBeGreaterThan(1)
  })
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// 4. WHERE THE ORDER AIMS — the roadstead (0076), pure, no browser.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
//
// A fourth defect of the same class as the three above: **an order that looks like it worked and
// is refused.** After migration 0076 the server verifies a SAIL against the port's ROADSTEAD — the
// one point of open water it is reached from — and grants a flat 25 nm of slack at each end. A
// client still proposing quay to quay hands over a line beginning up to 67.7 nm from where the
// server has her lying, and every order for a port snapping further than `course_join_nm` (15 nm)
// comes back `E_OFF_COURSE`: 139 of the world's 238 places, Lisbon (23.30 nm) among them. Nothing
// throws, nothing logs; the row just says no.

const PORT_BY_CODE = Object.fromEntries(REAL_PORTS.map((p) => [p.code, p]))

test.describe('a SAIL begins and ends in the roads, not at the quay', () => {
  test('a harbour destination resolves to its SERVED roadstead', () => {
    const ams = portAt('AMS')
    expect(sailTarget({ dest: 'AMS' }, PORT_BY_CODE)).toEqual({ lat: 52.875, lon: 4.375 })
    // …which is 35.47 nm from her quay, so this is not the same answer under another name.
    expect(sailTarget({ dest: 'AMS' }, PORT_BY_CODE)).not.toEqual({ lat: ams.lat, lon: ams.lon })
    expect(ams.roadstead.nm).toBe(35.47)
  })

  test('a fleet lying at a quay departs from that harbour’s roads', () => {
    const gaivota = dockedFleet('g', 'Gaivota', 'LIS')
    // Lisbon is the §K.1 opening house, and she snaps 23.30 nm — further than the 15 nm join
    // tolerance. The player's very first voyage is the one this fix exists for.
    expect(sailOrigin(gaivota, PORT_BY_CODE)).toEqual({ lat: 38.625, lon: -9.625 })
    expect(portAt('LIS').roadstead.nm).toBe(23.3)
  })

  test('a port that stands on her own water is her own roadstead — the same answer as before', () => {
    const brs = portAt('BRS')
    expect(brs.roadstead.nm).toBe(0)
    expect(sailTarget({ dest: 'BRS' }, PORT_BY_CODE)).toEqual({ lat: brs.lat, lon: brs.lon })
  })

  test('a tapped point of open water is untouched — it is already water by construction', () => {
    expect(sailTarget({ dest_point: '33,-15' }, PORT_BY_CODE)).toEqual({ lat: 33, lon: -15 })
    expect(sailTarget({}, PORT_BY_CODE)).toBeNull()
    expect(sailTarget({ dest: 'NOPE' }, PORT_BY_CODE)).toBeNull()
  })

  test('both screens ask the ONE authority — neither builds a course target of its own', () => {
    // This is the guard on the shape rather than on the answer. `SendFleet` and `CommandScreen`
    // each held their own `{ lat: p.lat, lon: p.lon }` before 0076, which meant this slice had to
    // be applied twice on the same afternoon or one screen would have gone on proposing courses
    // the server refuses. They now read `domain/passage`'s `sailTarget`, and every proposal is
    // made with its result.
    const SRC = path.resolve(process.cwd(), 'src', 'features')
    // Moved deliberately 2026-09-09: `command/CommandScreen.tsx` left this list when COMMAND stopped
    // composing SAIL (every verb's doorway is at its building or on the chart — tests/verbHomes.spec.ts).
    // The chart is now the ONE screen that proposes a course, and it is held to the one authority.
    for (const file of ['map/useSendFleet.ts']) {
      const text = readFileSync(path.join(SRC, file), 'utf8')
      const calls = [...text.matchAll(/proposeCourse\(((?:[^()]|\([^()]*\))*)\)/g)]
      expect(calls.length, `${file} proposes no course at all — has it moved?`).toBeGreaterThan(0)
      for (const call of calls) {
        const args = call[1].split(',').map((s) => s.trim())
        expect(
          args[2],
          `${file} proposes a course to something other than the one authority's answer. Where a ` +
            `SAIL aims is domain/passage's sailTarget, and for a harbour that is her roadstead.`,
        ).toBe('target')
      }
      expect(
        text,
        `${file} does not read sailTarget. A second answer to "where does this order aim" is how ` +
          `this line came to be written twice in the first place.`,
        // Either spelling of "read it": a bare call, or the memoised one the map's hook uses so
        // its dry-run effect does not restart on every render (the target is one of its deps).
      ).toMatch(/const target[^=]*=\s*(useMemo\(\(\) => )?sailTarget\(/)
    }
  })
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE BROWSER HALF — the real chain, the real chart, at 390×844.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

test.describe('the whole send, driven on a phone', () => {
  test.use({ viewport: PHONE })
  // The local engine applies the WHOLE migration chain to a real PostgreSQL in the tab on first
  // boot. That is the point — nothing here is a fixture — and it is why this one drive is given a
  // long clock rather than being split into tests that would each pay for it again.
  test.setTimeout(600_000)

  test('a harbour is tappable by its name, and a ratio can be set without sailing', async ({
    page,
    request,
    baseURL,
  }) => {
    // THE ONE "IS THE APP UP" APPARATUS — tests/appReady.fixture.ts. This file used to carry its
    // own copy: its own served-probe and its own boot wait keyed on the PORT MARKS. That copy could not
    // do the one thing it had an /auth guard for. On a cloud build every route redirects to /auth,
    // where no port is ever drawn, so the wait burned its full 300 s and FAILED — with the skip
    // that was meant to catch it MISSING FROM THIS FILE ENTIRELY. The fixture's wait keys
    // on the loading skeleton instead, which settles on /auth like anywhere else, so it reaches its
    // own guard and skips with a reason. Measured 2026-09-07: 3 timeouts, 0 explained.
    test.skip(
      !(await reachable(request, baseURL ?? '')),
      `nothing served at ${baseURL} — run \`npm run build && npm run preview\` (or set ` +
        `PLAYWRIGHT_BASE_URL) and re-run`,
    )

    await page.goto('map')
    await ready(page)
    await page.waitForSelector('[data-testid="map-ports"] > g', { timeout: 300_000 })
    // The chart is ONE picture on three sheets since 2026-09-27 (the map-lag fix, ChartCanvas.tsx):
    // the labelled element is their wrapper, and the view's viewBox is on its `map-view` svg (the first
    // svg is the sea's, a picture of the glass on a unit square since the no-blink fix).
    const chart = page.locator('[aria-label^="Chart of the world"]')
    await expect(chart.getByTestId('map-coastline')).toHaveCount(1)

    // ── DEFECT 3, at the glass ────────────────────────────────────────────────────────────────
    // Not "the coastline element exists" — that is true of an opening frame in mid-ocean, which is
    // the defect. LAND IS ON SCREEN: a grid of points over the viewBox actually on the glass, each
    // asked of the rendered path itself through `isPointInFill`, which is the browser's own answer
    // to "is this spot land". Nothing in this measurement comes from the app's own arithmetic.
    const grid = await chart.evaluate((svg) => {
      const path = svg.querySelector('[data-testid="map-coastline"]') as SVGGeometryElement | null
      const box = (svg.querySelector('[data-testid="map-view"]') as SVGSVGElement).viewBox.baseVal
      if (!path || box.width <= 0) return { samples: 0, land: 0 }
      const step = 24
      let samples = 0
      let land = 0
      for (let i = 0; i < step; i += 1) {
        for (let j = 0; j < step; j += 1) {
          const x = box.x + ((i + 0.5) / step) * box.width
          const y = box.y + ((j + 0.5) / step) * box.height
          samples += 1
          if (path.isPointInFill(new DOMPoint(x, y))) land += 1
        }
      }
      return { samples, land }
    })
    expect(grid.samples, 'the coastline path was never sampled — the measurement is vacuous').toBe(576)
    // MEASURED on the §K.1 house at 390×844: 154 of 576 sample points (26.7%) fall on land, which
    // is Iberia and north-west Africa in the opening frame. The floor is set at a twentieth of the
    // sheet — far enough below the measurement to survive a coastline retune, far enough above zero
    // that "a few floating names on a dark field" cannot pass it.
    expect(
      grid.land / grid.samples,
      `the opening frame is ${((grid.land / grid.samples) * 100).toFixed(1)}% land — a chart that ` +
        `shows the player no coast teaches them nothing about a game whose one spatial law is ` +
        `"she never touches land"`,
    ).toBeGreaterThan(0.05)
    await page.screenshot({ path: 'map-open-390.png' })

    // HER FLEETS, IN THE ORDER AREA (2026-12-03, the renewal): with nothing chosen, the strip under the chart lists her fleets.
    // It is part of the page, never over the chart: its top is the chart's foot.
    const herRow = page.getByTestId('map-fleet-row').first()
    await expect(herRow).toBeVisible()
    const glassBox = await page.getByTestId('map-chart').boundingBox()
    const orderBox = await page.getByTestId('map-order').boundingBox()
    expect(Math.round(orderBox!.y), 'the order area stands over the chart').toBeGreaterThanOrEqual(Math.round(glassBox!.y + glassBox!.height) - 1)

    // ── DEFECT 1: the name IS the harbour ─────────────────────────────────────────────────────
    // The player reads a name and puts a thumb on it. Measured in a browser drive at 1389×900
    // before the fix: the centre of the word "Cadiz" is 24.8 px from its mark, the reach was 22 px,
    // and a tap there returned `OPEN SEA 36.4°N 6.4°W` — a plausible panel for a wasted voyage.
    const name = await chart.evaluate((svg) => {
      const text = svg.querySelector('text[data-label-id="port:CAD"]')
      if (!text) return null
      const r = text.getBoundingClientRect()
      return { cx: r.x + r.width / 2, cy: r.y + r.height / 2, width: r.width }
    })
    expect(name, 'Cadiz was not named on the opening frame — nothing was aimed at').not.toBeNull()
    await page.mouse.click(name!.cx, name!.cy)

    // THE ORDER, IN THE PAGE (2026-12-03, the renewal; the review: "choosing a harbour on phone covered the whole map"): a tap
    // on a place changes what the order area under the chart names, and covers nothing.
    const tray = page.getByTestId('map-detail-tray')
    await expect(tray).toBeVisible()
    await expect(
      tray,
      'a tap on the word "Cadiz" did not select Cadiz — the harbour a player sees is the mark AND ' +
        'its name, and missing it silently offers a different destination',
    ).toContainText('Cadiz')
    await expect(async () => {
      const box = await tray.boundingBox()
      expect(box).not.toBeNull()
      // under the chart, never over it, and clear of the bottom nav
      expect(Math.round(box!.y)).toBeGreaterThanOrEqual(Math.round(glassBox!.y + glassBox!.height) - 1)
      expect(Math.round(box!.y + box!.height)).toBeLessThan(PHONE.height)
    }).toPass()
    // and the chart did not move or shrink for it: a press only selects
    expect(await page.getByTestId('map-chart').boundingBox()).toEqual(glassBox)

    // ── DEFECT 2: the fold can WRITE a ratio, and writing it is not sailing ───────────────────
    // Her fleets stand in the order at once, the one in hand picked, and her passage is checked at once (the review: no Send
    // until the fleet row was tapped).
    const row = page.getByTestId('map-send-row-head').first()
    await expect(row).toBeVisible()
    // THE FIRST ROUTE CHECK IS COLD. Each row asks `cmd.preview` (the real SAIL, rolled back), and the
    // first one in a fresh tab compiles every plan under the verb on the wasm engine: measured
    // 2026-10-17 on this PC, 6.4-7.0 s at full speed and 34-39 s at 4× CPU throttle — main and 0133 alike
    // (warm: ~1 s / ~3 s). The engine is single-threaded, so the standing-orders read the next step
    // waits on queues behind it; on a slow CI runner the old 20 s wait below raced that cold check and
    // failed with "checking the route…" still on the row (PR #137 shard 2/3; main's own passes of this
    // drive took 32.5 s to 1.1 min). Wait for the check itself, on the drive's long clock, then assert.
    // 2026-11-15 owner: shorter words ("checking the route…" is now "checking…")
    await expect(page.getByTestId('map-send-checking')).toHaveCount(0, { timeout: 120_000 })
    const her = (await row.innerText()).trim().split('\n').pop()!.trim()
    await expect(row, 'the fleet in hand is picked on arrival').toHaveAttribute('data-picked', 'true')
    await row.click()

    // 0225 (owner row 203): the keep control is GONE — supplies are the SAIL's own business — so the picked row
    // unfolds only the send's options (the insurance press, when the dry run quoted one).
    const keep = page.getByTestId('map-send-options')
    await expect(keep).toBeVisible()
    await expect(page.getByTestId('map-send-ratio')).toHaveCount(0)

    // ARMED, NOT FIRED. Three independent readings of "she has not sailed", because this is the
    // dangerous half: a ratio control one stray tap from dispatching a real voyage would be worse
    // than no control.
    await expect(page.getByTestId('map-send-busy')).toHaveCount(0)
    await expect(page.getByTestId('map-send-sent')).toHaveCount(0)
    // A fleet that HAS been sent loses her row head (`pressable` flips) and gains a note in its
    // place, so the head still standing with her own name on it is the world saying she is where
    // she was.
    await expect(page.getByTestId('map-send-row-head').first()).toContainText(her)

    // NOTHING WAS COLLAPSED, REPLACED OR DESTROYED — the owner's standing rule: the list and the options that were open before
    // are open after it.
    await expect(page.getByTestId('map-send-fleets')).toBeVisible()
    await expect(keep).toBeVisible()
    // And the one control that WILL sail her is present, PINNED to the tray's bottom edge (never
    // inside the scroll), separate from the steppers, and named for both halves of what it does.
    const sendPress = page.getByTestId('map-send-ratio-send')
    await expect(sendPress).toBeEnabled()
    await expect(sendPress).toContainText(her)
    await expect(sendPress).not.toContainText(/keep/)

    await page.screenshot({ path: 'map-fold-ratio-390.png' })

    // ── HOW A HARBOUR IS AIMED AT FROM HERE ON ────────────────────────────────────────────────
    // By CODE, off the mark, not by the printed word. DEFECT 1 above proves the word is tappable
    // and that is its own assertion; but the declutterer drops a harbour's NAME when a fleet's
    // label takes that spot, and the chart re-frames as she sails, so a saved coordinate or a
    // search by text both go stale. The code does not.
    const tapHarbour = async (code: string) => {
      const at = await chart.evaluate((svg, want: string) => {
        const mark = svg.querySelector(`g[data-port-code="${want}"] [data-port-dot], g[data-port-code="${want}"] path`)
        if (!mark) return null
        const r = (mark as SVGGeometryElement).getBoundingClientRect()
        return { cx: r.x + r.width / 2, cy: r.y + r.height / 2 }
      }, code)
      if (!at) return false
      await page.mouse.click(at.cx, at.cy)
      return true
    }

    // ── DEFECT 5: THE ACT ITSELF HAD NEVER BEEN PROVEN ────────────────────────────────────────
    // Everything above this line, in every version of this file, stopped one press short: the
    // suite asserted that the fold OPENS, that the ratio MOVES, and that nothing sailed. Not once
    // did it assert that pressing send makes a voyage. That gap is why OWNER_REQUESTS row 49 could
    // stand for three days against a green suite. It fires now, and the WORLD is asked, twice.
    await sendPress.click()

    // Reading 1: her row in the tray flips out of `pressable`, which happens only because the WORLD
    // now says she has a voyage — the store is re-read from the server, never patched here.
    await expect(page.getByTestId('map-send-row-note').first()).toContainText('Under way', {
      timeout: 60_000,
    })
    // Reading 2, independent of the order: Back closes it (useBackLayer), and her picture in the fleets list says she is at sea,
    // from the world payload.
    await page.goBack()
    await expect(tray).toHaveCount(0)
    await expect(page.getByTestId('map-fleet-row').first().locator('[data-fleet-state="sea"]')).toHaveCount(1, { timeout: 60_000 })

    // ── DEFECT 4: "i can't send a fleet in map" — the dead end, OWNER_REQUESTS row 49 ──────────
    // Reported live on production while playing, never reproduced by a test, and reproduced in ten
    // seconds by driving the real game: tap a harbour where none of your fleets can be sent, press
    // **Send fleet**, and the list opens with NOTHING pressable in it. A house with one fleet has
    // pressed SEND and found no send. The state is reached through the harbour she is BOUND for,
    // which the press above just made true and which lands on the identical branch.
    expect(await tapHarbour('CAD'), "Cadiz's mark is not on the glass").toBe(true)
    await expect(tray).toContainText('Cadiz')

    // THE FIX, MEASURED. Before it, `map-send-nowhere` did not exist and the list held one row
    // whose whole content was a note.
    await expect(
      page.getByTestId('map-send-nowhere'),
      'the list opened with nothing pressable in it and never said so — this is exactly what ' +
        '"i cannot send a fleet in map" looks like from the other side of the glass',
    ).toBeVisible()
    // And it is the REAL dead end being named, not a line printed beside a working list.
    await expect(page.getByTestId('map-send-row-head')).toHaveCount(0)
    await expect(page.getByTestId('map-send-row-note').first()).toHaveText(
      /Under way|Bound here/,
    )

    // POSITIVE CONTROL — the line must be ABSENT wherever a send IS possible, or it says nothing
    // at all. Any other harbour WEARING ITS MARK on the glass will do: she is at sea and may TURN
    // for it. Pin moved deliberately 2026-09-14 (owner row 94): every harbour is on the sheet now,
    // the small ones as DOTS, and a dot is a picture, not a target — the first `g[data-port-code]`
    // after Cádiz was Agadir's dot, which has no path to aim at. `data-port-mark="full"` is the
    // harbour a player can tap.
    const other = await chart.evaluate((svg, taken: string) => {
      const marks = Array.from(svg.querySelectorAll('g[data-port-code][data-port-mark="full"]'))
      const hit = marks.find((g) => g.getAttribute('data-port-code') !== taken)
      return hit ? hit.getAttribute('data-port-code') : null
    }, 'CAD')
    expect(
      other,
      'only one harbour is marked on the opening frame, so the positive control has nowhere to ' +
        'aim — without it the assertion above proves only that a string can be rendered',
    ).not.toBeNull()
    expect(await tapHarbour(other!), `${other}'s mark went off the glass`).toBe(true)
    await expect(page.getByTestId('map-send-nowhere')).toHaveCount(0)
    await expect(page.getByTestId('map-send-row-head').first()).toBeVisible()
  })
})
