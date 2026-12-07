# 2026-12-07: Trade in one visit: Buy is a basket, Sell is the whole hold (owner row 406, convenience plan Leg 1, client half)

Leg 1 of `docs/design/ux-convenience-2026-12-07/PLAN.md`. The server half is PR #954 (migration 0564: `cmd.trade_each`, and `usual` on
every row of `world.market`); the shared quantity control and Trade's repaired loop are PR #960 (Leg 0). This PR is STACKED on both: it
is cut from `ux-trade-server` and has `ux-leg0-trade` merged in. It changes no migration.

## What the player gets

Trade has two faces, **Buy** and **Sell**, one switch over the goods (`FaceTabs`, the game's own `Segmented`).

- **Buy.** The goods the city sells. Each says its price as a share of its usual price ("82%"): green when it is cheap (95% or
  under), red when it is dear (105% or over), plain between. The cheap ones stand first under **Good buys**, the rest under **Other
  goods**; the order is taken once per city and does not move while she stays (nothing moves by itself).
  Where she lies, every good has an **Add** press. A good added shows its count on the press ("×20") and its count control under its
  name (the one `Stepper`: ¼ ½ Max, the reason for the ceiling). The basket's head: **Hold after** (the bar previews the purchase),
  **Tax**, **Cost**, and ONE press, "Buy 2 goods". On a phone the head always stands over the goods, as high empty as full, so the
  press is on the first screen and a good added moves nothing above it. On the desk the basket stands over the bill once it holds a
  good (empty, it draws nothing there: the bill keeps its place and its press on the glass on arrival, `tests/trade.port.spec.ts`).
  A good's row or crate still opens its bill (the trip Buy & sell, Sail & buy), as before.
- **Sell.** Where she lies it opens on her hold: every good ticked at all she carries, ONE bill (Profit or Loss against what she paid,
  Tax, You get), and "Sell all" at the head. A good unticked, or its count set lower (press the line), stays aboard; the press then
  reads "Sell 2 goods". A line the city will not take stays on the face with the server's own reason and the rest are sold. A line over
  the day's allowance of its good carries its fix: one press, "Sell 210", sets it to what the city still takes today.
  Under the lines: **Other cities**, where each good sells elsewhere (`CargoBest`, as before, without its "Here" row).
- **After a sale** she stays on Sell while cargo is left, and is turned to Buy once the hold is empty. A good she held back stays
  held back until the face is opened again.
- **Row 401.** At sea the Sell face says "At sea. Sell in port." at its head and has neither a tick nor a press; a good pressed still
  opens its bill, which has no Sell either. At a city she does not lie in, a good of her hold pressed is its trip (Sail & sell).

## How it is built

| Part | Home |
| --- | --- |
| The price's share of the usual, and what it means on a side | `src/domain/market/usual.ts` (`usualShare`, `shareTone`, `goodBuy`): two served figures divided |
| The chip | `features/command/buysell/UsualPct.tsx` |
| The bill before the press for several lines | `src/live/useTradeEach.ts` (`cmd.trade_each` asked dry) |
| The press | worldStore `tradeEach` (replaces the never-called `issueManifest`) |
| Buy: the basket | `buysell/useBasket.ts` (state over `store/manifest.ts`), `BuyBasket.tsx` (`BasketHead`, `AddPress`, `BasketLine`) |
| Sell: the hold | `buysell/useSellSheet.ts`, `SellFace.tsx` (`SellBill`, `SellLines`) |
| Both faces' shared parts | `buysell/faceParts.tsx` (`FaceTabs`, `HoldAfter`, `BillLine`), `buysell/billRules.ts` |

Every figure is served. Each line's ceiling on Buy is `world.buy_capacity`'s. Each line's cost or proceeds, its gain or loss, the
tax and the hold after are the dry run's. "Cost" and "You get" are the purse the server read before and after the lines
(`receipt.purse`), so anything the press charges is in them.

**The dry run is asked on a settled basket** (the server note's rule): the lines must stand still 400 ms, and the same lines are asked
again only when her fleet's version moves, the market's prices move, or a bargain was tried. It does not ride the world's beat, and
it is not asked for lines the press has just spent (seen in a trace while building: the world read after a sale landed while the old
lines were still settling, and one dry run was asked for goods no longer aboard; fixed).

## Deleted (what the faces replace)

- Trade's hold crate / hold row and its fold (`HOLD`, `pressHold`, `CrateMark`): the Sell face is the hold.
- The bill's Buy / Sell switch (`flip`, `bill-side`) and `sideOf`: the face is the side.
- The "no dead end after a sale" effect of Leg 0 (`sold`): the Sell face's own rule replaces it.
- `CargoBest`'s "Here" row and its dry run on the Trade tab (HQ's sheet keeps it: `here` prop).
- worldStore `issueManifest` (`cmd.trade_basket`: all or none, no caller).
- `useTrade`'s `onStage` and `TradeAct.stage` (the old tray's "Add to basket" door, no caller).
- `store/manifest.ts`: the receipt half (`receipt`, `settle`, `receiptFor`, `dismissReceipt`, `clear`): written by one caller, read
  by none since the tray that printed it went. `lineDelta` (no reader).

## Decided by default (the owner may reverse)

1. "Good buy" is 95% of the usual price or under; "dear" is 105% or over.
2. The basket's one press stands at the HEAD of the Buy face (the mock drew it under the goods), so it needs no scroll on a phone.
3. A good's row still opens its own bill (trip, details); Add is a separate press on the row. The bill's own plain Buy stays for one
   good; it is the same sheet HQ's Market opens.
4. After a sale, a good she unticked stays unticked while the face stays open; opening Sell again ticks everything.
5. A line over the day's allowance is refused whole by the server (the count is explicit); the face offers the one-press fix.
6. One label, one control (`tests/consistency.spec.ts`). The faces' switch reads "Buy" and "Sell", so: the bill's own press for one
   good where she lies reads **"Buy now"** (it read "Buy"; HQ's Market sheet is the same bill and reads the same), and the faces' one
   press reads "Buy 0 goods" / "Sell 0 goods" when nothing is on it, never a bare "Buy" or "Sell".
7. On the desk an empty basket draws nothing over the bill (see above).

## A fault found and mended on the way

**A toast could be wiped by the toast before it.** `TradeToast` clears its words after 3.2 s. When a second trade landed about three
seconds after the first (Buy, then Sell all: the pace the faces now allow), the first toast's timer could come due between the new
words being set and the old timer being cancelled (the read-back after a trade keeps the tab busy just then), and it cleared the new
words: the sale said nothing. Seen twice in served runs at 1440. The timer now names the words whose time is up and the caller clears
only those (Trade and HQ's sheet).

## Not built here, and one thing for the server PR

- The mock's line "Iron sells at a loss here. Best known: Famagusta." is Leg 3 (Prices).
- **The hold's bill cannot show THE ONE PROFIT (0474 / 0490, `trip_net`).** `cmd.run_manifest`'s receipt line carries `profit` (0081:
  the proceeds less what she paid) but not `trip_net`, `wages`, `dock_fee` or the profit tax, which the one-good Sell bill read from
  `cmd.preview`. So the Sell face's "Profit" is the gain against what she paid; after a voyage, when wages or a dock fee are due with
  the sale, it can stand above the figure the arrival card and Report print. "You get" is right either way (it is the purse's own
  movement). To close it, the runner's sell line would forward `trip_net`, `wages`, `dock_fee` and `tax` (four keys from
  `cmd.do_sell`'s own answer) and the totals their sum; the face would then print `trip_net`. Not done here: this PR changes no
  migration.

## Checks

See the PR body for the runs (tsc, eslint, build; the specs at 390 and 1440 against a served build on port 4253).
