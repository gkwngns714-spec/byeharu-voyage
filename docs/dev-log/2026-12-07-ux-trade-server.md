# 2026-12-07: a basket answers each line, and a price says what is usual (owner row 406, convenience plan Leg 1, server half)

Leg 1 ("Trade in one visit", `docs/design/ux-convenience-2026-12-07/PLAN.md`) asks the server for two things: one door that takes several
trade lines and answers each of them, and a usual-price figure per good and city. This is that half. No screen changes here: Trade's
two faces (Sell on the hold, the Buy basket) come after Leg 0 lands and call what this adds.

## Can the order queue carry it? No.

Read on the head world (0555), from the live bodies:

- `cmd.issue_lines` (0175) queues a plan whole or not at all; a line refused as it runs cancels the rest of its plan
  (`cmd.release_failed`, 0186); since 0555 a plan that bought and is then refused is taken back whole; and a queue holds
  `order_queue_max` lines. It is made for a plan (BUY, SAIL, SELL). A hold of mixed goods sold through it stops at the first line the
  city will not take.
- The plan names `cmd.issue_manifest`; there is no such function. The basket's doors are `cmd.trade_basket` / `cmd.preview_basket`
  (0083), over the one runner `cmd.run_manifest`. `store/manifest.ts` is their client store. They are all or none: the first refused
  line takes every line back, and a dry run with one refused line has no figures at all. No screen calls them today.

So neither existing door answers each line. The basket's runner is the right body; it needed a door that asks it line by line.

## What changed (migration 0564)

1. **`cmd.trade_each(fleet, lines, expected_version, dry)`**, a new client door. The lines are the basket's (`{side, good, qty}`) and
   the runner is the basket's. It hands the lines to `cmd.run_manifest`; when the runner refuses a line, that line is set aside with
   the runner's own refusal and the rest is handed over again, until the runner takes what is left or nothing is left.
   - Answers `{ok, dry, receipt, refused, version}`. `receipt` is the runner's own receipt for the lines that went through (each
     line's `index` is its place in what was sent), or null. `refused` lists the others with code, sentence, figures and fixes.
   - No rule of the trade is written a second time: the shape of a line, one line per good, the locks, sells before buys, the verbs
     and every figure of the receipt are `cmd.run_manifest`'s. One good line through this door and through `cmd.preview_basket` is the
     same receipt (asserted in the migration and in proof 267).
   - Refused whole (nothing moved): a fleet not hers, no lines, over 40 lines (`E_MANIFEST_LONG`, new), `E_STALE` (the fleet's version,
     as `cmd.trade_basket`: a second tap trades once), and a refusal no line caused (`E_BUSY`).
   - `dry` true runs it and rolls it back: the bill before the press. A basket none of whose lines can go leaves nothing, the
     fleet's version included.
   - Decided by default: a refused line leaves no row (no failed order in her queue, unlike a refused `cmd.issue`): the answer carries
     the reason and the screen keeps the line.
   - Found while testing, not changed: a sell line that asks more than she carries sells what she has (`cmd.do_sell` cuts it). So
     "Sell all" may send any large count; it does not need the exact figure.
2. **`usual` on every goods row of `world.market`** (one hunk), from the new server-only `world.usual_mid`: the one price expression
   (`world.mid_from_terms`) with the market's own swing at rest: the stock at its normal level, no drift, no season, no glut. What
   stays is what does not pass: the good's base, the haul, the city's affinity and taste, its development, the band. `mid / usual`
   is the share Trade will colour.
   - Why not an average of the price record: `price_history*` is kept only for goods a city sells or a company watches, so a carried
     good would have no figure, and it would be a read of a growing table on the hottest read in the game. The expression at rest
     costs one arithmetic call a row, reads nothing, and covers every row.
   - It rides on `world.market`, the read Trade already makes for the city in view: no extra request.
3. **Client**: `cmdTradeEach`, `cmdPreviewTradeEach` (the same door, `p_dry`), `readTradeEach` (the receipt by the one receipt reader,
   each refused line by the one refusal reader), `TradeEach` / `TradeEachRefused`, `MarketGood.usual`. No screen calls them yet.

4. **A sold line says the sale's own profit** (added after the Trade builder's finding, PR #965: the Sell face's Profit could stand
   above what the arrival card and the Report print). One hunk of `cmd.run_manifest`: a line of its receipt forwards four more keys
   of what `cmd.do_sell` itself answered: `net`, `dock_fee`, `trip_net` (the one profit of the trip, 0490: profit - tax - wages -
   dock fee) and `debt_paid`; it forwarded `tax` and `wages` already. Nothing is worked out a second time. Null on a bought line. Every
   receipt of the runner gains them (`cmd.trade_each` dry and pressed, `cmd.trade_basket`, `cmd.preview_basket`, `cmd.fulfil`); no
   total moved. `ManifestReceiptLine` reads `tax`, `wages`, `dock_fee`, `net`, `trip_net` (nullable). The face prints `trip_net`.
   Pinned against the line's own SOLD event in the self-assert, proof 267 (TE_PROFIT) and `rpc.tradeEach`.

Not changed: `cmd.trade_basket`, `cmd.preview_basket`, `cmd.do_sell`, `cmd.do_buy`, `cmd.issue_lines` (0555 stands); `cmd.run_manifest`
but for those four keys.

## Load

With no line refused the door costs what `cmd.trade_basket` costs (one pass of the runner). Each refused line costs one more pass: the
runner reads her progress once a pass (`public.player_progress`, a scan of her own ledger and events) and runs the verbs up to the
refused line. 40 lines at most. The dry run costs the same and will be asked when the Sell face or the basket opens or changes, so the
face should ask it on a settled basket, not on every keystroke. `world.market`: one immutable arithmetic call more a row.

## Checks

- The migration on the cached head world (0555 + this file): self-assert ok, 274 ms: "buy anise 3 + black-pepper 3 with an unknown good
  and a second line: 2 bought for 695, 2 refused (E_NO_SUCH_GOOD, E_MANIFEST_DUPLICATE), dry = pressed; the same version again
  E_STALE; Sell all: anise sold, abaca not aboard stays with its reason (E_NO_CARGO); nothing can go: all as it was; one line = the
  basket's receipt; 10 rows of the quay carry `usual`, a row at rest is priced at it".
- Proof 267: 6 markers pass (TE_BUY, TE_SELL, TE_PROFIT, TE_NONE, TE_WHOLE, TE_USUAL). Proof 10 (the manifest) still passes, 10 markers.
- Run again over main at 0559 with the third hunk: self-assert ok, 259 ms; before-0564 on prod (gate green, beat 79 ms): head 0559,
  the three hunks found once each, nothing of 0564 there.
- `scripts/ops/harness/ux-trade/before-0564.sql` on prod (read only, gate green first: beat 134 ms, 1,015 MB): head 0555, both hunks
  found once, nothing of 0564 there, the probe's name free. Lisbon's ten goods today, price as a share of usual: iron 0.68,
  black-pepper 0.81, porcelain 0.86, silk-raw 0.89, quicksilver 1.00, anise 1.04, cork 1.12, cinnamon 1.20, silk-cloth 1.22,
  wool-cloth 1.32. The figure separates cheap from dear as the plan wants.
- tsc, eslint, build; `tests/rpc.tradeEach.spec.ts` (new, 5 tests through the client wrappers), `rpc.surface`, `rpc.issueLines`,
  `harness.guard`, `db.budget`.

## Not verified

- The self-assert on prod (it runs at deploy), behind 0556-0563: each of those that adds a door hunks
  `public.client_rpc_entry_points` too. This file's two hunks are single lines none of them touches (checked against the open
  branches of 0556-0560; 0561-0563 were not pushed when this was written). If one of them moves those lines, 0564 refuses at its
  guard and nothing is applied.
- The cost of a pass on prod for a company with a long history (`public.player_progress` is the runner's, twice a pass, as for
  `cmd.trade_basket` today). Not measured: no screen calls the basket's doors on prod yet.
- Any screen. Trade's two faces are the next PR.
