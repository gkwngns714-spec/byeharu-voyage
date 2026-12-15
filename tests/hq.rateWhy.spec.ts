import { test, expect, type Page } from '@playwright/test'
import { reachable, ready, WORLD_BOOT_MS } from './appReady.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'
import { hiddenAtLaunch } from './launchList.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE RATE SAYS WHY (0493; owner 2026-11-24: "i am -19.649 / hour. it should say why", then "why investing causes les money? wtf?").
//
// The world: the shipped image, and every new company handed the owner's own day as ledger rows: she invested twice (SHARE -461,384), was towed (-6,932),
// signed a captain (-3,250) and paid wages (-480); a probe row, which the rate leaves out, squares her purse.
//   - the headline is her running costs only (the tow and the wages), never the investment;
//   - under it one fixed-height line names the biggest causes, and a neutral line says "Invested 461,384 · one time";
//   - a press on the figure (44 px) opens the Company page over HQ (board/CompanyPage.tsx; its other blocks: tests/hq.company.spec.ts).
//     Its Money block: the running lines (under Income and Costs) and One time; each group's lines sum to its figure;
//   - its back arrow and Escape each close it and leave HQ as it was (the browser's back is DetailPage's own: useBackLayer);
//   - no sideways scroll at 320, 390 and 1440.
// ═══════════════════════════════════════════════════════════════════════════════════════════════

const OWNERS_DAY = `
  create function public.spec_rate_why_day() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
  begin
    if not new.is_npc then
      insert into public.ledger (player_id, kind, ducats_delta, balance_after, created_at) values
        (new.id, 'SHARE',        -400000, new.ducats, now() - interval '2 hours'),
        (new.id, 'SHARE',         -61384, new.ducats, now() - interval '3 hours'),
        (new.id, 'TOW',            -6932, new.ducats, now() - interval '4 hours'),
        (new.id, 'OFFICER_WAGE',   -3250, new.ducats, now() - interval '5 hours'),
        (new.id, 'WAGES',           -480, new.ducats, now() - interval '6 hours'),
        -- the boot reconciles her purse against her ledger: a probe row (which the rate leaves out, as 0480 did) squares the five above
        (new.id, 'PROBE_RATE_WHY', 472046, new.ducats, now() - interval '7 hours');
    end if;
    return new;
  end $f$;
  create trigger spec_rate_why_day after insert on public.players for each row execute function public.spec_rate_why_day();`

/** 0501, lit: the owner's day, and she also bought cargo for 25,654 that she still holds (a probe row squares her purse). */
const CARGO_DAY = `${OWNERS_DAY}
  update public.world_config set value = 'true'::jsonb where key = 'cargo_at_cost_enabled';
  -- 0501's deploy time, pinned to the spec's own hour: the world image is built once and kept for days, and 24 hours after it was built
  -- the window would be "exact" and the since line gone (a clock bomb, red on #871 on 2026-11-29).
  update public.world_config set value = to_jsonb(now() - interval '1 hour') where key = 'cargo_at_cost_since';
  create function public.spec_cargo_day() returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
  begin
    if not new.is_npc then
      insert into public.ledger (player_id, kind, ducats_delta, balance_after, created_at) values
        (new.id, 'BUY',            -25654, new.ducats, now() - interval '2 hours'),
        (new.id, 'PROBE_CARGO_DAY', 25654, new.ducats, now() - interval '7 hours');
    end if;
    return new;
  end $f$;
  create trigger spec_cargo_day after insert on public.players for each row execute function public.spec_cargo_day();`

async function openHq(page: Page, width: number, height: number, world: 'hq-rate-why' | 'hq-rate-cargo' = 'hq-rate-why') {
  await page.setViewportSize({ width, height })
  await serveWorldImage(page, await patchedWorldImage(world, async (pg) => void (await pg.exec(world === 'hq-rate-cargo' ? CARGO_DAY : OWNERS_DAY))))
  await page.goto('city')
  await ready(page)
  await expect(page.getByTestId('hq-route')).toBeVisible({ timeout: WORLD_BOOT_MS })
  await expect(page.locator('[data-testid="hq-bridge-rate"][data-per-hour]')).toBeVisible({ timeout: 180_000 })
}

const noSideways = (page: Page) =>
  page.evaluate(() => {
    const over = [...document.querySelectorAll('[data-sheet], [data-testid="hq-rate-sheet"], body, html')].some((el) => el.scrollWidth > el.clientWidth + 1)
    return !(over || document.documentElement.scrollWidth > window.innerWidth)
  })

const num = async (page: Page, testid: string, attr: string) => Number(await page.getByTestId(testid).getAttribute(attr))

for (const glass of [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`the per-hour figure says why, and its sheet opens and closes (${glass.width})`, async ({ page, request, baseURL }) => {
    hiddenAtLaunch('perHour')  // per-hour figures are hidden at launch (UX plan s.5: per hour goes from every place)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    test.setTimeout(600_000)
    await openHq(page, glass.width, glass.height)

    // THE BRIDGE: the figure is a 44 px press; the causes line has one fixed height; the investment is neutral and apart
    const figure = page.getByTestId('hq-bridge-rate')
    await expect(figure).toHaveAttribute('data-span', '24h')
    // figures, not sentences (2026-12-03): the hero says "/ hour"; which hours it is of is the company sheet's head (hq.company.spec.ts)
    await expect(figure).toContainText('/ hour')
    const box = (await figure.boundingBox())!
    expect(box.height, 'the figure is a 44 px target').toBeGreaterThanOrEqual(44)
    const perHour = await num(page, 'hq-bridge-rate', 'data-per-hour')
    expect(perHour, 'the headline is the running costs, not the investment (which alone is -19,224 an hour)').toBeGreaterThan(-1000)
    expect(perHour).toBeLessThan(0)
    const causes = page.getByTestId('hq-rate-causes')
    await expect(causes).toContainText('Tow −6,932')
    await expect(causes).toContainText('Wages −480')
    await expect(causes).not.toContainText('Invested')
    expect((await causes.boundingBox())!.height, 'the causes line has a fixed height').toBe(18)
    const once = page.getByTestId('hq-rate-once')
    await expect(once).toHaveText(/Invested 461,384\s*· one time/)
    expect(await once.evaluate((el) => getComputedStyle(el).color === getComputedStyle(document.querySelector('[data-testid="hq-rate-causes"]')!).color), 'a purchase is neutral, not red').toBe(true)
    expect(await noSideways(page), 'no sideways scroll on HQ').toBe(true)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/rate-why-${glass.width}.png` })

    // THE SHEET: two groups; each line's total sums to its group's figure; the headline is the bridge's
    await figure.click()
    const sheet = page.getByTestId('hq-rate-sheet')
    await expect(sheet).toBeVisible()
    expect(await num(page, 'hq-rate-sheet-figure', 'data-per-hour')).toBe(perHour)
    for (const group of ['hq-rate-running', 'hq-rate-onetime']) {
      const totals = await sheet.getByTestId(group).getByTestId('hq-rate-line').evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-total'))))
      expect(totals.length, `${group} lists its lines`).toBeGreaterThan(0)
      expect(totals.reduce((a, b) => a + b, 0), `${group}: the lines sum to the group's figure`).toBe(await num(page, group, 'data-total'))
    }
    const invest = sheet.getByTestId('hq-rate-onetime').locator('[data-line="invest"]')
    await expect(invest).toHaveAttribute('data-total', '-461384')
    await expect(invest.getByTestId('hq-rate-tag')).toHaveText('One time')
    await expect(invest).toContainText('×2')
    await expect(sheet.getByTestId('hq-rate-running').locator('[data-line="invest"]')).toHaveCount(0)
    await expect(sheet.getByTestId('hq-rate-running').locator('[data-line="tow"]')).toHaveAttribute('data-total', '-6932')
    const back = sheet.locator('[data-detail-back]')
    expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect(await noSideways(page), 'no sideways scroll with the sheet open').toBe(true)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/rate-why-sheet-${glass.width}.png` })

    // THE WAYS OUT: the page's back arrow and Escape; HQ stays
    await back.click()
    await expect(sheet).toHaveCount(0)
    await figure.click()
    await expect(sheet).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(page).toHaveURL(/\/city/)
    await expect(page.getByTestId('hq-route')).toBeVisible()
    await expect(figure).toHaveAttribute('data-per-hour', String(perHour))
  })
}

// 0501 (cargo_at_cost_enabled lit): cargo she bought and still holds is not a loss. The sheet shows it apart, neutral, and adds up.
for (const glass of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`cargo bought and held is shown at cost, neutral, and the sheet adds up (${glass.width})`, async ({ page, request, baseURL }) => {
    hiddenAtLaunch('perHour')  // per-hour figures are hidden at launch (UX plan s.5: per hour goes from every place)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    test.setTimeout(600_000)
    await openHq(page, glass.width, glass.height, 'hq-rate-cargo')

    // the headline is still her running costs: the 25,654 of cargo is not in it
    const figure = page.getByTestId('hq-bridge-rate')
    const perHour = await num(page, 'hq-bridge-rate', 'data-per-hour')
    expect(perHour, 'the cargo she holds is not an hourly loss (with it the figure would be under -1,000)').toBeGreaterThan(-1000)
    await figure.click()
    const sheet = page.getByTestId('hq-rate-sheet')
    await expect(sheet).toBeVisible()
    await expect(sheet.getByTestId('hq-rate-running').locator('[data-line="trade"]')).toHaveAttribute('data-total', '0')

    const cargo = sheet.getByTestId('hq-rate-cargo')
    await expect(cargo).toHaveAttribute('data-at-cost', '25654')
    await expect(cargo).toHaveAttribute('data-total', '-25654')
    const line = cargo.getByTestId('hq-rate-cargo-line')
    await expect(line).toContainText('Cargo 25,654')
    await expect(line).toContainText('At cost')
    const red = await sheet.getByTestId('hq-rate-running').locator('[data-line="tow"] span').last().evaluate((el) => getComputedStyle(el).color)
    expect(await line.locator('span').last().evaluate((el) => getComputedStyle(el).color), 'cargo is neutral, not red').not.toBe(red)
    await expect(cargo.getByTestId('hq-rate-cargo-since')).toBeVisible()

    // Running + One time + Cargo = All coin (every figure the server's; the spec does the adding)
    const total = async (id: string) => Number(await sheet.getByTestId(id).getAttribute('data-total'))
    expect((await total('hq-rate-running')) + (await total('hq-rate-onetime')) + (await total('hq-rate-cargo'))).toBe(await total('hq-rate-all'))
    expect(await noSideways(page), 'no sideways scroll with the sheet open').toBe(true)
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/rate-cargo-sheet-${glass.width}.png` })
  })
}
