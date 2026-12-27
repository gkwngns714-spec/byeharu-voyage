import { test, expect, type Locator, type Page } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { serveHqLit } from './hqLit.fixture'
import { hiddenAtLaunch } from './launchList.fixture'
import { answered, sail, sendTray } from './sendTray.fixture'
import { shown } from '../src/app/launchList'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// OWNER ROW 406, LEG 5 "NEEDS YOU" (docs/design/ux-convenience-2026-12-07/PLAN.md; migration 0567, world.needs_me)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// The world: the lit HQ world (the board and the standing jobs served), and every new company founded with two things that need her
// (a trigger of this spec's own, the image only):
//   her first fleet   lies docked with cargo a voyage landed (her last order is a SAIL)        -> Trade's badge, "Sell"
//   Segunda           her second fleet, its standing job stopped (E_NO_COURSE), hold empty     -> Fleets' badge, "Open"
// THE LAW, on a phone (390×844) and a desk (1440×900):
//   B1  A BADGE A TAB, counted by the server's one read; a badge takes no room: every cell and its word stand where they stood.
//   B2  A BADGED TAB LANDS ON THE THING: Fleets brings Segunda's card onto the glass; Trade takes the fleet with the cargo in hand.
//   W1  WHILE AWAY ON RETURN, with how long, and a "Needs you" line a thing, each with its press; nothing scrolls sideways; no type
//       under 13 px; a fleet's name is whole.
//   W2  IT IS KEPT THROUGH A RELOAD, and on HQ too (HQ stands outside the shell), until Close.
//   W3  A GO LANDS ON THE THING and folds the card to its title line: Sell opens Trade with her in hand; Open opens her sheet on HQ.
//   J1  A JOB STOPPED IS SAID IN ONE LINE that names her; the stop is gone from the card and she is idle there now (Assign).
//   J2  ASSIGN'S BILL SAYS THE FIRST BUY of the run about to be set; the job set is said in one line; her badge is gone (cleared
//       when done).
//   N1  NOTIFICATIONS ARE OFF until she turns them on (Account); on, a thing that newly needs her while the game is out of view is
//       said once by the browser.
//   S1  A JOB WAITING ON PRICES TOO LONG (0567 `stale`; prod 2026-12-07: two fixed jobs set by Repeat waited "prices low" seven hours
//       and nothing said so) badges Fleets and is one plain line on While away, "Terceira: prices low for 7 h", with Best run and
//       Change: Change opens Assign for her; Best run makes her job the Best run, said in one line, and the line is gone.

const SIZES = [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
] as const

const SEGUNDA = 'Segunda'

// THE STANDING JOBS ARE A PART OF THE LAUNCH LIST (`jobs`, UX plan 2026-12-15 slice B4). Hidden, no door sets or stops a job, so this
// spec's second fleet is seeded IDLE (no job) and the law reads:
//   W1  her line is "Segunda · Idle", and its press says Send;
//   W3  Send opens the one Send on the Map, on her (no sheet on HQ);
//   J   sent, her badge is gone (J1 and J2, the job's own lines, wait for the jobs);
//   N1  the news out of view is her coming in idle again after a voyage.
// Shown, every line below is as it was.
const JOBS = shown('jobs')

/** Every new company: cargo landed in her first fleet's hold, and a second fleet whose job is stopped. */
const NEEDS = {
  name: JOBS ? 'needs-you' : 'needs-you-idle',
  sql: `
    create function public.spec_needs_seed() returns trigger
    language plpgsql security definer set search_path = public, pg_temp as $f$
    declare
      v_port  uuid;
      v_fleet uuid;
      v_good  text;
    begin
      if pg_trigger_depth() > 1 then return null; end if;
      if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
      if exists (select 1 from public.fleets f where f.player_id = new.player_id and f.name = '${SEGUNDA}') then return null; end if;
      select f.port_id into v_port from public.fleets f where f.id = new.fleet_id;
      select g.code into v_good from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_port
       where g.bulk > 0 order by g.bulk, g.code limit 1;
      -- her first fleet: five units a voyage landed
      perform public.fleet_load(new.fleet_id, v_good, 5, 7);
      insert into public.orders (fleet_id, player_id, seq, raw_text, verb, args, status, executed_at)
      values (new.fleet_id, new.player_id, 1, 'SAIL', 'SAIL', '{}'::jsonb, 'done', now());
      -- her second fleet: a job that stopped by itself, three hours ago (idle, with the jobs hidden)
      v_fleet := public.form_fleet(new.player_id, '${SEGUNDA}', v_port);
      perform public.commission_ship(new.player_id, v_fleet, 'barca', '${SEGUNDA}', true, true);
      ${
        JOBS
          ? `insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at, paused_reason, runs, last)
      values (v_fleet, new.player_id, 'best', '{}'::jsonb, now() - interval '6 hours', now() - interval '3 hours', 'E_NO_COURSE', 2,
              jsonb_build_object('at', now() - interval '3 hours', 'ok', false, 'code', 'E_NO_COURSE', 'sentence', 'no course is known to that harbour'));`
          : ''
      }
      return null;
    end $f$;
    create trigger spec_needs_seed after insert on public.ships
      for each row when (new.is_flagship) execute function public.spec_needs_seed();`,
}

const TERCEIRA = 'Terceira'

/** Every new company: a second fleet whose fixed job has waited on prices for seven hours (not due again for an hour). */
const STALE = {
  name: 'needs-stale',
  sql: `
    create function public.spec_stale_seed() returns trigger
    language plpgsql security definer set search_path = public, pg_temp as $f$
    declare
      v_port  uuid;
      v_fleet uuid;
      v_good  text;
      v_buy   text;
      v_sell  text;
    begin
      if pg_trigger_depth() > 1 then return null; end if;
      if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
      if exists (select 1 from public.fleets f where f.player_id = new.player_id and f.name = '${TERCEIRA}') then return null; end if;
      select f.port_id into v_port from public.fleets f where f.id = new.fleet_id;
      select g.code into v_good from public.goods g join public.port_goods pg on pg.good_id = g.id and pg.port_id = v_port
       where g.bulk > 0 order by g.bulk, g.code limit 1;
      select p.code into v_buy from public.ports p where p.id = v_port;
      select p.code into v_sell from public.ports p where p.kind = 'HARBOUR' and p.id <> v_port order by p.code limit 1;
      v_fleet := public.form_fleet(new.player_id, '${TERCEIRA}', v_port);
      perform public.commission_ship(new.player_id, v_fleet, 'barca', '${TERCEIRA}', true, true);
      insert into public.fleet_jobs (fleet_id, player_id, kind, params, since, seen_at, next_at, runs, last)
      values (v_fleet, new.player_id, 'fixed', jsonb_build_object('good', v_good, 'buy', v_buy, 'sell', v_sell),
              now() - interval '7 hours', now() - interval '7 hours', now() + interval '1 hour', 3,
              jsonb_build_object('at', now() - interval '5 minutes', 'wait', 'low', 'sentence', 'prices low', 'net', -969));
      return null;
    end $f$;
    create trigger spec_stale_seed after insert on public.ships
      for each row when (new.is_flagship) execute function public.spec_stale_seed();`,
}

const OUT = process.env.UX_SHOTS ?? 'test-results/ux-leg5'

const cell = (page: Page, to: string) => page.locator(`[data-testid="nav-bar"] [data-testid="nav-cell-${to}"]`)
const badge = (page: Page, to: string) => cell(page, to).locator('[data-nav-badge]')

/** Every nav cell's box and its word's box, rounded. */
const navBoxes = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="nav-bar"] [data-testid^="nav-cell-"], [data-testid="nav-bar"] [data-testid^="nav-label-"]')].map((e) => {
      const r = e.getBoundingClientRect()
      return [e.getAttribute('data-testid'), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]
    }),
  )

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)

/** The smallest type drawn under `l`, in px. */
const smallestType = (l: Locator) =>
  l.evaluate((root) => {
    let least = Infinity
    for (const e of root.querySelectorAll<HTMLElement>('*')) {
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '')
      if (own && e.getBoundingClientRect().width > 0) least = Math.min(least, parseFloat(getComputedStyle(e).fontSize))
    }
    return least
  })

/** Whether `l` stands whole on the glass (under the top, over the phone's bar). */
const onGlass = (l: Locator) =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect()
    const bar = document.querySelector('[data-testid="nav-bar"]')?.getBoundingClientRect()
    const foot = bar && bar.top > innerHeight / 2 ? bar.top : innerHeight
    return r.top >= 0 && r.bottom <= foot + 1
  })

/** "After being away": the device's mark set back `minutes`, then the game opened again at `route`. `news`: what needs her now did not
 *  when she left (the mark forgets it); else the mark keeps what she had seen. The old page writes its own
 *  mark as it unloads, so the set-back mark is put in by the NEW document before the app runs (as tests/route.inReach.spec.ts). */
async function comeBack(page: Page, route: string, minutes = 11, news = true) {
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('bv:last-seen:'))), { timeout: 120_000 }).toBe(true)
  const mark = await page.evaluate(() => localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('bv:last-seen:'))!)!)
  await page.evaluate((m) => sessionStorage.setItem('leg5-away', m), JSON.stringify({ ...JSON.parse(mark), at: Date.now() - minutes * 60_000, ...(news ? { needs: [] } : {}) }))
  await page.goto(route)
  await ready(page)
}

async function open(page: Page, route: string, also: { name: string; sql: string } = NEEDS) {
  await page.addInitScript(() => {
    const m = sessionStorage.getItem('leg5-away')
    if (m === null) return
    sessionStorage.removeItem('leg5-away')
    const key = Object.keys(localStorage).find((k) => k.startsWith('bv:last-seen:'))
    if (key) localStorage.setItem(key, m)
  })
  await serveHqLit(page, { jobs: true, also })
  await page.goto(route)
  await ready(page)
}

for (const size of SIZES) {
  test.describe(`Leg 5, Needs you at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('badges on the tabs, While away with a Go a line, a job said in one line, the badge cleared when done', async ({ page, request, baseURL }) => {
      test.setTimeout(900_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await open(page, 'command')

      // ── B1: a badge a tab, and it takes no room ──
      await expect(badge(page, '/fleets'), 'Fleets has no badge for the stopped job').toHaveAttribute('data-count', '1', { timeout: 180_000 })
      await expect(badge(page, '/command'), 'Trade has no badge for the landed cargo').toHaveAttribute('data-count', '1')
      await expect(badge(page, '/map'), 'Map wears a badge with nothing behind it').toHaveCount(0)
      await expect(badge(page, '/fleets')).toHaveAttribute('aria-label', '1 needs you')
      expect(await badge(page, '/fleets').evaluate((e) => parseFloat(getComputedStyle(e).fontSize)), 'the badge figure is under 13 px').toBeGreaterThanOrEqual(13)
      const withBadges = await navBoxes(page)
      const hide = await page.addStyleTag({ content: '[data-nav-badge]{display:none !important}' })
      expect(await navBoxes(page), 'a badge moved a cell or its word').toEqual(withBadges)
      await hide.evaluate((e) => (e as HTMLElement).remove())
      expect(await sideways(page), 'the page scrolls sideways').toBe(false)
      await page.screenshot({ path: `${OUT}/badges-${size.width}.png` })

      // ── B2: a badged tab lands on the thing ──
      await cell(page, '/fleets').click()
      const card = page.locator(`[data-testid="fleet-card"]`).filter({ hasText: SEGUNDA })
      await expect(card).toBeVisible({ timeout: 120_000 })
      await expect.poll(() => onGlass(card), { message: `${SEGUNDA}'s card is not on the glass after the badged tab's press`, timeout: 30_000 }).toBe(true)
      const first = (await page.locator('[data-testid="fleet-card"]').evaluateAll((els, name) => els.find((e) => !(e.textContent ?? '').includes(name))?.getAttribute('data-fleet-id') ?? '', SEGUNDA))!
      const segunda = (await card.getAttribute('data-fleet-id'))!
      expect(first, 'her first fleet has no card').not.toBe('')
      await page.screenshot({ path: `${OUT}/fleets-landed-${size.width}.png` })
      await cell(page, '/command').click()
      await expect(page.getByTestId('fleet-head').first(), 'Trade did not take the fleet with the cargo in hand').toHaveAttribute('data-fleet', first, { timeout: 120_000 })

      // ── W1: While away on return ──
      await expect(page.getByTestId('away-card'), 'a card with no return').toHaveCount(0)
      // back after four minutes with nothing new: what she had already seen opens no card (the tabs' badges say it all the while)
      const known = () => page.evaluate(() => (JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('bv:last-seen:'))!)!) as { needs?: string[] }).needs?.length ?? 0)
      await expect.poll(known, { message: 'the mark does not keep what needs her', timeout: 120_000 }).toBe(2)
      await comeBack(page, 'fleets', 4, false)
      await expect(badge(page, '/command')).toHaveAttribute('data-count', '1', { timeout: 180_000 })
      await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('bv:away-card:'))), { message: 'a card with nothing new is kept', timeout: 60_000 }).toBe(false)
      await expect(page.getByTestId('away-card'), 'the same lines again after four minutes').toHaveCount(0)
      // after an hour and more they are worth saying again
      await comeBack(page, 'fleets', 70, false)
      await expect(page.getByTestId('away-card'), 'nothing said after an hour').toBeVisible({ timeout: 180_000 })
      await page.getByTestId('away-close').click()
      await expect(page.getByTestId('away-card')).toHaveCount(0)
      await comeBack(page, 'fleets')
      const away = page.getByTestId('away-card')
      await expect(away).toBeVisible({ timeout: 180_000 })
      await expect(away.getByTestId('away-title')).toHaveText(/^While away · 11m$/)
      const lines = away.getByTestId('away-need')
      await expect(lines).toHaveCount(2, { timeout: 120_000 })
      const stopped = away.locator(`[data-testid="away-need"][data-kind="${JOBS ? 'stopped' : 'idle'}"]`)
      const cargo = away.locator('[data-testid="away-need"][data-kind="cargo"]')
      await expect(stopped.getByTestId('away-need-what')).toHaveText(`${SEGUNDA} · ${JOBS ? 'Job stopped' : 'Idle'}`)
      if (JOBS) await expect(stopped).toHaveAttribute('data-code', 'E_NO_COURSE')
      await expect(stopped.getByTestId('away-need-why')).toContainText('Lisbon')
      await expect(stopped.getByTestId('away-go')).toHaveText(JOBS ? 'Open' : 'Send')
      await expect(cargo.getByTestId('away-need-what')).toContainText('Cargo landed')
      await expect(cargo.getByTestId('away-need-why')).toHaveText(/Lisbon · 1 good in hold/)
      await expect(cargo.getByTestId('away-go')).toHaveText('Sell')
      expect(await smallestType(away), 'type under 13 px on the card').toBeGreaterThanOrEqual(13)
      expect(await away.evaluate((e) => /…|\.\.\.|—/.test(e.textContent ?? '')), 'the card cuts a name or draws a dash').toBe(false)
      expect(await sideways(page), 'the page scrolls sideways under the card').toBe(false)
      expect(await away.evaluate((e) => e.getBoundingClientRect().right <= innerWidth && e.getBoundingClientRect().left >= 0), 'the card leaves the glass').toBe(true)
      // the card has faded in whole before its picture is taken
      await away.evaluate((e) => Promise.all(e.getAnimations().map((x) => x.finished)))
      await page.screenshot({ path: `${OUT}/while-away-${size.width}.png` })

      // ── W2: kept through a reload, and on HQ too ──
      await page.reload()
      await ready(page)
      await expect(away, 'While away was gone after a reload').toBeVisible({ timeout: 180_000 })
      await expect(away.getByTestId('away-title')).toHaveText(/^While away · 11m$/)
      await expect(lines).toHaveCount(2, { timeout: 120_000 })
      await page.goto('city')
      await ready(page)
      await expect(away, 'While away does not stand on HQ').toBeVisible({ timeout: 180_000 })
      await expect(badge(page, '/fleets')).toHaveAttribute('data-count', '1', { timeout: 120_000 })
      await page.screenshot({ path: `${OUT}/while-away-hq-${size.width}.png` })

      // ── W3: a Go lands on the thing and folds the card ──
      await expect(lines).toHaveCount(2, { timeout: 120_000 })
      await cargo.getByTestId('away-go').click()
      await expect(page).toHaveURL(/\/command$/)
      await expect(away).toHaveAttribute('data-folded', 'true')
      await expect(page.getByTestId('fleet-head').first()).toHaveAttribute('data-fleet', first, { timeout: 120_000 })
      await page.screenshot({ path: `${OUT}/go-sell-${size.width}.png` })
      await away.getByTestId('away-open').click()
      await expect(lines).toHaveCount(2)
      await stopped.getByTestId('away-go').click()
      const said = page.getByTestId('job-line')
      if (!JOBS) {
        // THE ONE SEND: her press opens the tray on the Map, on her, and no sheet on HQ
        await expect(sendTray(page), 'Send did not open the tray').toBeVisible({ timeout: 180_000 })
        await expect(page).toHaveURL(/\/map$/)
        await expect(sendTray(page)).toHaveAttribute('data-fleet-id', segunda)
        await expect(page.getByTestId('hq-sheet-assign').or(page.getByTestId('hq-sheet-worker'))).toHaveCount(0)
        await expect(away).toHaveAttribute('data-folded', 'true')
        await page.screenshot({ path: `${OUT}/go-send-${size.width}.png` })
        // sent, she no longer needs her: the nearest city by name, Sail, and her badge is gone
        await sendTray(page).getByTestId('send-add').click()
        await sendTray(page).getByTestId('send-city-row').first().click()
        expect(await answered(page), 'the nearest city is refused').toBe(true)
        await sail(page)
      } else {
        await expect(page).toHaveURL(/\/city/)
        const hers = page.getByTestId('hq-sheet-worker')
        await expect(hers, "Open did not open Segunda's sheet on HQ").toBeVisible({ timeout: 180_000 })
        await expect(hers).toContainText(SEGUNDA)
        await page.screenshot({ path: `${OUT}/go-open-${size.width}.png` })

        // ── J1: the job stopped is said in one line; she is idle on the card now ──
        await hers.getByTestId('corp-sheet-stop').click()
        await expect(said, 'the stop was not said').toHaveText(`${SEGUNDA}: job stopped`, { timeout: 120_000 })
        expect(await said.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(13)
        await page.screenshot({ path: `${OUT}/job-stopped-${size.width}.png` })
        await away.getByTestId('away-open').click()
        const idle = away.locator(`[data-testid="away-need"][data-kind="idle"][data-fleet="${segunda}"]`)
        await expect(idle, 'Segunda is not idle on the card after her job was stopped').toBeVisible({ timeout: 120_000 })
        await expect(away.locator('[data-testid="away-need"][data-kind="stopped"]')).toHaveCount(0)
        await expect(idle.getByTestId('away-need-why')).toHaveText('Lisbon · hold empty')
        await expect(idle.getByTestId('away-go')).toHaveText('Assign')
        await expect(badge(page, '/fleets'), 'an idle fleet is not counted on Fleets').toHaveAttribute('data-count', '1')

        // ── J2: Assign says the first buy; the job set is said; her badge is gone ──
        await idle.getByTestId('away-go').click()
        const sheet = page.getByTestId('corp-assign-sea')
        await expect(sheet).toBeVisible({ timeout: 180_000 })
        await expect(sheet).toHaveAttribute('data-fleet', segunda)
        const firstBuy = page.getByTestId('corp-assign-first-buy')
        await expect(firstBuy).toBeAttached({ timeout: 120_000 })
        const run = page.getByTestId('corp-assign-run').first()
        const losses = page.getByTestId('corp-assign-losses')
        await expect(run.or(losses).or(page.getByTestId('corp-assign-norun')).first()).toBeVisible({ timeout: 180_000 })
        if ((await run.count()) === 0 && (await losses.count()) > 0) await losses.click()
        const go = page.getByTestId('corp-assign-go')
        const before = await go.evaluate((e) => Math.round(e.getBoundingClientRect().height))
        const fixed = (await run.count()) > 0
        if (fixed) {
          await run.click()
          await expect(run).toHaveAttribute('aria-pressed', 'true')
          // the run's own buy, the served figure on its row, is the first purchase the bill states
          const cost = Number(await run.getAttribute('data-cost'))
          await expect(firstBuy, 'the bill does not state the first purchase').toHaveAttribute('data-coin', String(cost))
          await expect(firstBuy).toHaveText(/^First buy: [\d,]+/)
        } else {
          await sheet.getByText('Best run', { exact: true }).first().click()
        }
        expect(await go.evaluate((e) => Math.round(e.getBoundingClientRect().height)), 'the press changed its size with the first-buy line').toBe(before)
        await go.evaluate((e) => e.scrollIntoView({ block: 'center' }))
        await page.screenshot({ path: `${OUT}/assign-first-buy-${size.width}.png` })
        await expect(go).toBeEnabled()
        await go.click()
        await expect(said, 'the job set was not said').toHaveText(new RegExp(`^${SEGUNDA}: job started( · .+)?$`), { timeout: 120_000 })
        await page.screenshot({ path: `${OUT}/job-started-${size.width}.png` })
      }
      await expect(badge(page, '/fleets'), 'her badge did not clear when she was put to work').toHaveCount(0, { timeout: 120_000 })
      await expect(badge(page, '/command'), 'the landed cargo lost its badge with nothing sold').toHaveAttribute('data-count', '1')
      await page.screenshot({ path: `${OUT}/badge-cleared-${size.width}.png` })

      // Close is the card's only end: closed, a reload draws none
      await away.getByTestId('away-close').click()
      await expect(away).toHaveCount(0)
      await page.reload()
      await ready(page)
      await expect(badge(page, '/command')).toHaveAttribute('data-count', '1', { timeout: 180_000 })
      await expect(away, 'a closed card came back').toHaveCount(0)
    })
  })
}

test.describe('Leg 5, notifications', () => {
  test.use({ viewport: SIZES[0] })

  test('off until she turns them on; on, a thing that newly needs her out of view is said once by the browser', async ({ page, request, baseURL }) => {
    test.setTimeout(900_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    // the browser's notifications, stood in for: granted when asked (and kept granted across a load, as a browser keeps it), and
    // every one sent is kept
    await page.addInitScript(() => {
      const w = window as unknown as { __notes: { title: string; tag: string }[]; __asked: number }
      w.__notes = []
      w.__asked = 0
      class FakeNotification {
        static get permission() {
          return localStorage.getItem('leg5-permission') ?? 'default'
        }
        static requestPermission() {
          w.__asked += 1
          localStorage.setItem('leg5-permission', 'granted')
          return Promise.resolve('granted')
        }
        constructor(title: string, opts?: { tag?: string }) {
          w.__notes.push({ title, tag: opts?.tag ?? '' })
        }
      }
      Object.defineProperty(window, 'Notification', { value: FakeNotification, configurable: true, writable: true })
    })
    await open(page, 'profile')

    // OFF BY DEFAULT, and the browser is not asked until her press
    const sw = page.getByTestId('notify-switch')
    await expect(sw).toHaveAttribute('data-on', 'false', { timeout: 180_000 })
    expect(await page.evaluate(() => (window as unknown as { __asked: number }).__asked), 'the browser was asked before her press').toBe(0)
    expect(await smallestType(page.getByTestId('profile-notify'))).toBeGreaterThanOrEqual(13)
    await page.screenshot({ path: `${OUT}/notify-off-${SIZES[0].width}.png` })
    await sw.getByText('On', { exact: true }).click()
    await expect(sw).toHaveAttribute('data-on', 'true')
    await expect(sw).toHaveAttribute('data-permission', 'granted')
    await page.screenshot({ path: `${OUT}/notify-on-${SIZES[0].width}.png` })

    // her job is stopped on HQ; the game goes out of view first, so the idle fleet it leaves is news she is not looking at
    await page.goto('city')
    await ready(page)
    await expect(badge(page, '/fleets')).toHaveAttribute('data-count', '1', { timeout: 180_000 })
    expect(await page.evaluate(() => (window as unknown as { __notes: unknown[] }).__notes.length), 'what already stood when she opened the game was notified').toBe(0)
    const hide = () =>
      page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true })
        document.dispatchEvent(new Event('visibilitychange'))
      })
    if (JOBS) {
      const hers = page.locator('[data-testid="corp-worker"]').filter({ hasText: SEGUNDA })
      await expect(hers).toBeVisible({ timeout: 180_000 })
      await hers.evaluate((e) => e.scrollIntoView({ block: 'center' }))
      await hers.click()
      const sheet = page.getByTestId('hq-sheet-worker')
      await expect(sheet).toBeVisible({ timeout: 120_000 })
      await hide()
      await sheet.getByTestId('corp-sheet-stop').click()
    } else {
      // THE JOBS HIDDEN: she lies idle already (no news). She is sent to Porto, a voyage of minutes, so the slow read sees her gone and
      // then in again: idle once more is the news
      const row = page.locator('[data-testid="hq-route-row"]').filter({ hasText: SEGUNDA })
      await row.getByTestId('hq-route-plan').click({ timeout: 180_000 })
      await expect(sendTray(page)).toBeVisible({ timeout: 180_000 })
      await sendTray(page).getByTestId('send-add').click()
      await sendTray(page).getByTestId('send-city-find').fill('Porto')
      await sendTray(page).getByTestId('send-city-row').first().click()
      expect(await answered(page), 'Porto is refused').toBe(true)
      await hide()
      await sail(page)
    }
    // out of view the read is asked on its slow clock alone (60 s), for the notification
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __notes: { title: string }[] }).__notes.map((n) => n.title)), { timeout: JOBS ? 180_000 : 600_000, intervals: [5_000] })
      .toEqual([`${SEGUNDA} is idle`])
    // said once: the next asks send nothing more for the same thing
    await page.waitForTimeout(75_000)
    expect(await page.evaluate(() => (window as unknown as { __notes: unknown[] }).__notes.length), 'the same thing was notified twice').toBe(1)
  })
})

for (const size of SIZES) {
  test.describe(`Leg 5, a job waiting on prices too long at ${size.width}×${size.height}`, () => {
    test.use({ viewport: size })

    test('badges Fleets, one plain line on While away with Best run and Change', async ({ page, request, baseURL }) => {
      hiddenAtLaunch('answers')  // the best-sale answer (Best tag, Profit column, Best run) is hidden at launch (UX plan s.6)
      test.setTimeout(900_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      await open(page, 'fleets', STALE)

      // ── S1: Fleets wears it (with her first fleet, idle) ──
      await expect(badge(page, '/fleets'), 'Fleets does not count the job waiting on prices').toHaveAttribute('data-count', '2', { timeout: 180_000 })
      await comeBack(page, 'fleets')
      const away = page.getByTestId('away-card')
      await expect(away).toBeVisible({ timeout: 180_000 })
      const stale = away.locator('[data-testid="away-need"][data-kind="stale"]')
      await expect(stale).toHaveCount(1, { timeout: 120_000 })
      const terceira = (await stale.getAttribute('data-fleet'))!
      await expect(stale).toHaveAttribute('data-code', 'low')
      await expect(stale.getByTestId('away-need-what')).toHaveText(`${TERCEIRA}: prices low for 7 h`)
      await expect(stale.getByTestId('away-need-why')).toHaveText('Lisbon')
      await expect(stale.getByTestId('away-best')).toHaveText('Best run')
      await expect(stale.getByTestId('away-go')).toHaveText('Change')
      expect(await smallestType(away), 'type under 13 px on the card').toBeGreaterThanOrEqual(13)
      expect(await sideways(page), 'the page scrolls sideways under the card').toBe(false)
      await away.evaluate((e) => Promise.all(e.getAnimations().map((x) => x.finished)))
      await page.screenshot({ path: `${OUT}/stale-${size.width}.png` })

      // Change opens Assign for her
      await stale.getByTestId('away-go').click()
      const sheet = page.getByTestId('corp-assign-sea')
      await expect(sheet, 'Change did not open Assign').toBeVisible({ timeout: 180_000 })
      await expect(sheet).toHaveAttribute('data-fleet', terceira)
      await expect(away).toHaveAttribute('data-folded', 'true')
      await page.screenshot({ path: `${OUT}/stale-change-${size.width}.png` })

      // Best run: her job becomes the Best run, said in one line, and the line and its count are gone
      await away.getByTestId('away-open').click()
      await stale.getByTestId('away-best').click()
      await expect(page.getByTestId('job-line'), 'the Best run set was not said').toHaveText(new RegExp(`^${TERCEIRA}: job changed( · .+)?$`), { timeout: 120_000 })
      await expect(stale, 'the stale line stayed after the Best run').toHaveCount(0, { timeout: 120_000 })
      await expect(badge(page, '/fleets'), 'the Fleets count did not drop').not.toHaveAttribute('data-count', '2', { timeout: 120_000 })
      await page.screenshot({ path: `${OUT}/stale-best-${size.width}.png` })
    })
  })
}
