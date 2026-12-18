# 2026-12-18: Trade is one row a good, one bill line, one press; the starter coins are paid again (UX plan slice B5)

Plan: `docs/design/ux-review-2026-12-15/PLAN.md` section 7 "Trade: goods and prices", section 6 (the answers) and section 11 (B5).
Client only, no migration. Built 2026-12-15 (WIP commit 90904ee9), checked and finished 2026-12-18.

## What it is now
From the top: the market's picture with her fleet on it (a short band on a phone), the city chips (where she lies first, and chosen),
Buy | Sell, one bill line of one height with the one brass press, and the goods, one row each. Under them the week's news of this city.

- **Opens on the right face** (`buysell/Trade.tsx`): Sell with cargo, Buy with none, at the city she lies in: on a visit, for another
  fleet, after every arrival; a hold sold empty turns to Buy. A city or good handed over by another screen is opened as asked, once.
- **Buy**: a row is crate, name, price, % of usual, Add (then ×n). The bill line says Hold after, Cost, **Buy** (`BuyBasket.tsx`).
- **Sell**: her hold, every good ticked; the bill line says Hold after, Profit or Loss, You get, **Sell all** (`SellFace.tsx`). With
  nothing aboard there is no paper and no dead press.
- **The good's tray** over the page (`TradeGoodTray.tsx`): how many (Stepper) and Prices. No press in it buys or sells.
- **Where she cannot trade** (at sea, another city's board) the prices are to read: no Add, and the bill line says "At sea" or
  "Prices only" in the press's place. The way there is the Map's one Send.
- **Gone**, each behind its launch-list name so it comes back by one word: the best city / profit / time on a row, the Profit sort, the
  good's one-press trip, her first cargo opening on another city's sale (`answers`); Bargain, Insure, sea orders, skills; the goal card
  and the first-voyage line (`levels`); the world-event line (`events`). The More fold is not drawn while every part in it is hidden.
  The countdown (`command/PricesClock.tsx`) and `store/deskHandoff.ts` are deleted.
- Ring targets kept for the quest line: `trade-good`, `basket-add`, `trade-face-buy`.

## The starter coins (the 0581 entry's open point)
`world.first_voyages` pays a met step only when it is read. B2 hid the line that read it, so no step was ever paid.
`src/app/useStarterPay.ts`, called by the shell's frame (`ShellFrame.tsx`, so on HQ and on every tab): it asks the read once on a visit
and again when her purse moves; a paid step is said on the top bar's reward strip ("Done +2,000") and the world is read again. The line
stays hidden. A company with nothing more to earn (switch dark, old company, chain done) is asked once a page load and no more.

Proven on a local world with the switch lit (`tests/starter.pay.spec.ts`): at 390 her purse went 20,228 → 43,065 (the sale) → 45,065
(the pay); said once; the read asked 3 times; a reload paid nothing more. Dark, as the image ships: asked once, never again.

## What the first runs found (2026-12-18), and what changed
1. **`tests/deskMap.fixture.ts` `sailAndSell` could not send anyone.** It looked a city's name up in `data/ports.json` by `code`; that
   file is keyed by `id`, so every spec that sails (14 files) threw before the Send tray. Now the name is the page's own (the city's
   chip on Trade, else the quest line that names it).
2. **`starter.pay` looked for a profit by luck.** It compared two near cities' Buy prices and wanted 15% more; two runs of two found
   11% and 14%. It now uses the server's own profitable trip: her first cargo, lit as production founds her, sold at the city the quest
   line names. On HQ it waits for the pay strip, not for an arrival card: HQ's frame draws none until slice B6.
3. **`ux.prices`** ran for the first time since B1 (it was skipped with `answers`). Back on Trade with the good aboard the page opens on
   Sell, so the pin is read after turning to Buy; on the Map the filter menu is hidden (`mapTools`) and Prices is the one press
   `map-layer-prices-toggle`.
4. **`trade.home`** has the arrival case: she buys, turns to Sell herself, is sent to a near city where the stop sells her hold; landed,
   Trade stands on that city's Buy face with goods to buy, no empty Sell paper, no dead press.
5. **Three specs still read the old page**, and now read the plan's: `consistency` looked for a good's price by the old markup
   (`b + span`; ten "carries no price" at both sizes); `trade.tab` (a fleet with cargo picked back opens on Sell) and `ux.leg1.trade`'s
   capped sale (she is founded with cargo, so Trade opens on Sell) turn to Buy before they read the Buy rows.
6. `ux.leg6.find` K1/W1 (the known flake): 6 of 6 passed here. Not seen, so its cause is still unproven.

## Found after the rebase on B8 and B4, and by the PR's first run
- Two module names stood twice (`BoardRow`, `GoodTray`): Trade's are `TradeBoardRow` and `TradeGoodTray` (`duplication`).
- **A long fleet name stood over the top bar on a phone**: the picture band was a fixed 64 px with her chip pinned to its foot, and a
  name of three lines grew upward out of it (`names.whole`). The band is now as high as the chip needs; 64 px for a name of one line.
- The three refusal lines that keep a row's height are on the cut list with their reason (`names.whole` LINT): they cut a sentence,
  never a name.
- Specs that read the page as it was: `verbHomes` (the route row is in `TradeMore.tsx`), `small.screens` and `layout` (the price by the
  old markup), `command.sellCargo` (B4's word is "Send"), `second.ship` (no More fold to open), `market.shortTray` and `news.dotSize`
  (HQ Market's bill is a bill of facts and opens on its details; a press folded them), `align` (Add and the tick are presses beside a
  two-line row, not cells of its first line; said in the law's file).

## Run here (headless, a served local build, 2026-12-18)
Green: `starter.pay` (3), `trade.strips`, `ux.prices`, `ux.leg6.find`, `trade.home` (3), `trade.tab` (5), `consistency`,
`desk.fleetpicker`, `ux.leg2.cargo`, `quests.bar`, `launch.hidden`, `arrival.card`, `arrival.reward`, `report.log`, `drive.market`,
`city.goodTrades`, `hq.*`, `trade.flow`, `command.buySell`, `command.sellCargo`, `trade.layout`, `ux.leg1.trade`, `first.cargo`,
`trade.loop`, `wide.layout`. `reputation` and `levels.tiles` skip with their hidden parts.
Red here, not this slice's: `hq.myRoute:143` (the Map's view drifts a little after a stop is added at 390; slice B4 owns it) and
`ux.leg0.trade` T0 on this PC only (a Korean machine writes "12초"; CI's is English).

## Looked at (headless, 390×844 at DPR 2 and 1440×900)
Buy with an empty hold, two goods added, the good's tray, Sell with two goods, another city's board (Prices only), the Prices table
and the pinned good first. The first good's row is on the first screen at 390. Nothing scrolls sideways.

Seen, not changed: on a phone the "Bought ..." toast stands over the quest line for its 3 seconds. The top bar still shows the game
date (slice B7 makes it the week's clock).

## Decided by default
- The starter pay is asked by the shell on every screen, not by Trade, so a step met away from Trade is still paid.
- The picture band on a phone is 64 px high: her ships and the quay show, the sky is cut.
