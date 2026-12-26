import { test, expect, type Page } from '@playwright/test'
import { reachable, ready } from './appReady.fixture'
import { closeGood, openGood } from './deskMap.fixture'
import { hiddenAtLaunch } from './launchList.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
// YOUR GOODS: HER LEVEL OF A GOOD IS SHOWN (the worthy plan 2026-12-27, slice 4; src/app/launchList.ts `mastery`)
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════
//
// The server has counted her sales of each good since 0479 (public.goods_mastery: a ladder 1 to 10 at 1, 100, 250 ... 16,000 units; each
// level +0.5 % on her sale price of the good and +5 % on her day's limit of it). The launch list hid every face of it. This part brings
// back three, on screens that exist:
//   THE RING   after the good's name on Trade's rows and Cargo's lines: the figure is her level, the ring her way to the next one. A
//              good's row is as high with the ring as without it.
//   THE LINE   when a sale wins a level (2 and over: level 1 is only her first sale of a good): "Mastery 2 · Sells up to +1% · Day limit +10%"
//              on the arrival card's sale, or in the top bar for a sale where she lies.
//   SPECIALTY  her highest good, under her company's name on Account.
// THE WORLD is production's (seen prices, the week's list, the week's fall at half share 1, fleet jobs, goods mastery lit). She is founded
// at Lisbon with 60 cardamom and 30 wine aboard, and the server's rows say she has sold 95 cardamom (level 1) and 16,000 wine (level 10).
// She sells the hold: 155 cardamom is level 2, and the game says so. 390 and 1280. Every figure read here is the server's.

hiddenAtLaunch('mastery')

test.use({ locale: 'en-US' })

const WORLD = `
  update public.world_config set value = 'true'::jsonb
   where key in ('seen_prices_enabled', 'week_prices_enabled', 'price_fall_enabled', 'fleet_jobs_enabled', 'goods_mastery_enabled');
  update public.world_config set value = to_jsonb(1) where key = 'price_fall_half_share';
  select public.week_turn(now());
  create function public.spec_goods_cargo() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
  begin
    if pg_trigger_depth() > 1 then return null; end if;
    if exists (select 1 from public.players p where p.id = new.player_id and p.is_npc) then return null; end if;
    update public.ships set cargo = '{"cardamom": 60, "wine": 30}'::jsonb, cargo_basis = '{"cardamom": 100, "wine": 10}'::jsonb where id = new.id;
    insert into public.goods_mastery (player_id, good_id, units, level)
    select new.player_id, g.id, case g.code when 'wine' then 16000 else 95 end, case g.code when 'wine' then 10 else 1 end
      from public.goods g where g.code in ('cardamom', 'wine')
    on conflict do nothing;
    return null;
  end $$;
  create trigger spec_goods_cargo after insert on public.ships for each row when (new.is_flagship) execute function public.spec_goods_cargo();
`
const shot = async (page: Page, name: string) => {
  if (!process.env.HQ_SHOTS) return
  await page.waitForTimeout(700) // a tray's slide has ended
  await page.screenshot({ path: `${process.env.HQ_SHOTS}/${name}.png` })
}
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
const ringOf = (page: Page, row: string, good: string) => page.locator(`[data-testid="${row}"][data-good="${good}"] [data-testid="good-mastery"]`)

for (const glass of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
])
  test(`Your goods @${glass.width}: the ring on Trade and Cargo, the line when a level is won, the specialty on Account`, async ({ page, request, baseURL }) => {
    test.setTimeout(600_000)
    test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
    await page.setViewportSize(glass)
    await serveWorldImage(page, await patchedWorldImage('your-goods', async (pg) => void (await pg.exec(WORLD))))
    await page.goto('command')
    await ready(page)
    const face = page.getByTestId('desk-trade')
    await expect(page.getByTestId('trade-face')).toHaveAttribute('data-face', 'sell', { timeout: 120_000 })
    await expect(page.getByTestId('sell-line')).toHaveCount(2, { timeout: 60_000 })

    // ── TRADE: the ring after the good's name, her level in it ──
    await expect(ringOf(page, 'sell-line', 'cardamom')).toHaveAttribute('data-level', '1', { timeout: 60_000 })
    await expect(ringOf(page, 'sell-line', 'wine')).toHaveAttribute('data-level', '10')
    await expect(ringOf(page, 'sell-line', 'cardamom')).toHaveText('1')
    await expect(ringOf(page, 'sell-line', 'cardamom')).toHaveAttribute('aria-label', 'Cardamom mastery 1: 95 of 100 sold')
    // A RING, NEVER A CARD: the row is as high with it as without it
    const rowHeights = () => page.getByTestId('sell-line').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().height)))
    const withRing = await rowHeights()
    await page.addStyleTag({ content: '[data-testid="good-mastery"] { display: none !important; }' }).then(async (tag) => {
      expect(await rowHeights(), 'a row grew for its ring').toEqual(withRing)
      await tag.evaluate((e) => (e as HTMLElement).remove())
    })
    expect(await sideways(page), 'Trade scrolls sideways').toBe(false)
    await shot(page, `your-goods-trade-${glass.width}`)

    // ── THE GOOD'S TRAY: how far to the next level, and what the level gives ──
    const tray = await openGood(face, 'cardamom', 'sell')
    const line = tray.getByTestId('good-tray-mastery')
    await expect(line).toHaveAttribute('data-level', '1')
    await expect(line).toContainText('Mastery 1')
    await expect(line).toContainText('95 / 100 sold')
    await expect(line).toContainText('Sells up to +0.5%')
    await expect(line).toContainText('Day limit +5%')
    await shot(page, `your-goods-tray-${glass.width}`)
    await closeGood(page)

    // ── CARGO: the same ring on her hold's lines ──
    await page.goto('cargo')
    await ready(page)
    await expect(page.getByTestId('cargo-line')).toHaveCount(2, { timeout: 60_000 })
    await expect(ringOf(page, 'cargo-line', 'cardamom')).toHaveAttribute('data-level', '1', { timeout: 60_000 })
    await expect(ringOf(page, 'cargo-line', 'wine')).toHaveAttribute('data-level', '10')
    expect(await sideways(page), 'Cargo scrolls sideways').toBe(false)
    await shot(page, `your-goods-cargo-${glass.width}`)

    // ── ACCOUNT: her specialty under her company's name ──
    await page.goto('profile')
    await ready(page)
    const specialty = page.getByTestId('house-line').getByTestId('house-specialty')
    await expect(specialty).toHaveAttribute('data-good', 'wine', { timeout: 60_000 })
    await expect(specialty).toContainText('Specialty')
    await expect(specialty).toContainText('Wine')
    await shot(page, `your-goods-account-${glass.width}`)

    // ── A LEVEL WON: she sells her hold where she lies; 95 + 60 cardamom is level 2, and the top bar says so ──
    await page.goto('command')
    await ready(page)
    await expect(page.getByTestId('sell-line')).toHaveCount(2, { timeout: 60_000 })
    const go = page.getByTestId('sell-go')
    await expect(go).toBeEnabled({ timeout: 60_000 })
    await go.click()
    const won = page.getByTestId('mastery-toast')
    await expect(won).toBeVisible({ timeout: 60_000 })
    await expect(won).toHaveAttribute('data-good', 'cardamom')
    await expect(won).toHaveAttribute('data-level', '2')
    await expect(won).toContainText('Mastery 2')
    await expect(won).toContainText('Sells up to +1%')
    await expect(won).toContainText('Day limit +10%')
    await expect(page.getByTestId('mastery-toast')).toHaveCount(1) // the wine stood at the top: its sale won nothing
    if (process.env.HQ_SHOTS) await page.screenshot({ path: `${process.env.HQ_SHOTS}/your-goods-won-${glass.width}.png` })
    expect(await sideways(page), 'the line made the page scroll sideways').toBe(false)
  })
