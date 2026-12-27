import { test, expect } from '@playwright/test'
import { ready, reachable } from './appReady.fixture'
import { openSendTo, sendTray } from './sendTray.fixture'
import { patchedWorldImage, serveWorldImage } from './worldImage.fixture'

// ═══════════════════════════════════════════════════════════════════════════════════════════════
// A PRESS ON SAIL IS NEVER LOST (2026-12-28; main's Acceptance on e75d912: Sail pressed, and the tray stood 120 s with Sail lit and
// the status line empty)
// ═══════════════════════════════════════════════════════════════════════════════════════════════
// THE CAUSE, READ: Sail was `disabled` while any figure of the plan was being asked (`known`), and a figure is asked again without a
// press of hers: 300 ms after a change of the plan (its loads), when her arrival crosses a minute, when a buy's answer moves another
// buy's room. A press that fell in that moment did nothing and said nothing; one whose mouse-down fell while Sail was lit and whose
// mouse-up fell while it was out never became a click. MEASURED on the build before the fix: a plan standing still for 30 s put Sail
// out 0 times (the legs' re-ask on the world's beat does not: the last answer stands), so the beat alone was not it; a figure asked
// again after a change does (this spec, P2, fails there). On a served build, 390 and 1440:
//   P1  with a plan standing in the tray, Sail is not put out over ten seconds of the world's beat.
//   P2  she changes a buy, and at the very moment the figures are asked again (seen from inside the page, on the change itself) Sail
//       is pressed, twice. Sail was never put out; the press is held and sent once the figures stand: the tray goes, and she was sent once.

/** The shipped world with the week's prices lit: a city's list has goods to buy in the tray. */
const priced = () =>
  patchedWorldImage('send-sail-press', async (pg) => {
    await pg.exec(`
      update public.world_config set value = 'true'::jsonb where key in ('seen_prices_enabled', 'week_prices_enabled');
      update public.world_config set value = to_jsonb(0) where key = 'hazard_p_max';
      select public.week_turn(now());`)
  })

const SIZES = [
  { tag: '390', width: 390, height: 844 },
  { tag: '1440', width: 1440, height: 900 },
] as const

for (const size of SIZES) {
  test.describe(`Sail at ${size.tag}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, locale: 'en-US' })

    test('P1 and P2: a figure asked again never puts Sail out, and a press made while one is asked is sent once', async ({ page, request, baseURL }) => {
      test.setTimeout(600_000)
      test.skip(!(await reachable(request, baseURL ?? '')), `nothing served at ${baseURL}`)
      const sent: string[] = []
      page.on('console', (m) => {
        if (/replace_lines|issue_lines/.test(m.text())) sent.push(m.text())
      })
      await serveWorldImage(page, await priced())
      await page.goto('map')
      await ready(page)
      expect(await openSendTo(page, ['SET', 'OPO', 'CAD']), 'no near city to open Send on').not.toBeNull()
      const tray = sendTray(page)

      // P1: ten seconds of the world's beat with the plan standing
      const still = await page.evaluate(
        () =>
          new Promise<number>((done) => {
            const sail = document.querySelector('[data-testid="send-sheet"] [data-testid="map-send-ratio-send"]') as HTMLButtonElement
            let out = 0
            const watch = new MutationObserver(() => {
              if (sail.disabled) out += 1
            })
            watch.observe(sail, { attributes: true, attributeFilter: ['disabled'] })
            window.setTimeout(() => {
              watch.disconnect()
              done(out)
            }, 10_000)
          }),
      )
      expect(still, `Sail was put out ${still} time(s) while the plan stood still`).toBe(0)

      // P2: a buy where she lies; then the buy is changed, and Sail is pressed on the very change that says the figures are asked again
      await tray.getByTestId('week-stop').first().click()
      const units = tray.locator('[data-testid^="week-buy-"]').first().locator('input')
      await expect(units).toBeVisible({ timeout: 60_000 })
      await units.fill('3')
      await units.press('Enter')
      await expect(tray.locator('[data-testid="map-send-ratio-send"][data-ready]')).toBeVisible({ timeout: 120_000 })
      const pressed = page.evaluate(
        () =>
          new Promise<{ out: number; lit: boolean }>((done) => {
            const sail = document.querySelector('[data-testid="send-sheet"] [data-testid="map-send-ratio-send"]') as HTMLButtonElement
            let out = 0
            const watch = new MutationObserver(() => {
              if (sail.disabled && !sail.hasAttribute('data-held')) out += 1
              if (sail.hasAttribute('data-ready') || sail.hasAttribute('data-held')) return
              const lit = !sail.disabled
              sail.click()
              sail.click()
              window.setTimeout(() => {
                watch.disconnect()
                done({ out, lit })
              }, 0)
            })
            watch.observe(sail, { attributes: true })
          }),
      )
      await units.fill('4')
      await units.press('Enter')
      const was = await pressed
      expect(was.lit, 'Sail was out at the moment the figures were asked again').toBe(true)
      expect(was.out, 'a figure asked again put Sail out').toBe(0)
      await expect(tray, 'the press made while the figures were asked was lost').toHaveCount(0, { timeout: 120_000 })
      // she was sent, once, and with the plan as she pressed it
      await expect.poll(() => sent.length, { timeout: 30_000 }).toBeGreaterThan(0)
      await page.waitForTimeout(3000)
      expect(sent.length, `she was sent ${sent.length} times: ${sent.join(' | ')}`).toBe(1)
    })
  })
}
