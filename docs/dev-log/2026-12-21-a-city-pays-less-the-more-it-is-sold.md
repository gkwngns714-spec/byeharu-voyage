# A city pays less the more it is sold (migration 0590, launch decision 1 "Prices")

**State: built dark (`price_fall_enabled` false). Nothing changes on production until the switch is lit.**

## Why

The launch audit found one hop that pays the same all week: Lisbon to Setubal, cardamom, 72 units bought for 19,788 and sold for
100,211, flat for 720 units; 56 of 91 start ports have one dominant destination. Since 0572 the week's price list stands whatever is
sold, so the best short hop never stops paying.

## The rule

A city pays less for a good the more units of it were sold there **this week**, by anyone it counts, and the count starts again at the
week's turn (Monday 00:00 Korean time).

- One rule, `public.price_fall_at(sold, step, half, power, floor)`: the share of its listed price a city pays for the next unit is
  `greatest(floor, 1 / (1 + (sold / half) ^ power))`, with `sold` cut down to its step of 10 units.
- The count lives on the market row the sale already writes (`port_goods.week_sold`, `week_sold_from`). A row whose `week_sold_from`
  is not this week's start counts as nothing sold, so **the week's turn writes nothing**.
- Read by the one sale walk (`world.quote_priced`, so `world.quote`, `cmd.do_sell`, storage sales, Repeat, the standing jobs, the
  merchants' planner, best sales, the goods board), by the listed sell price (`world.price`'s bid: Trade, the city's list, seen prices,
  the Cargo tab) and by the Send tray's Planned figure (`world.sale_totals`, a new read).

## Knobs (world_config)

| knob | default | meaning |
|---|---|---|
| `price_fall_enabled` | false | the switch |
| `price_fall_half_share` | 0.2 | units at which the city pays half, as a share of the row's depth (`stock_target`) |
| `price_fall_min_target` | 400 | a row's depth counts as at least this (so half is at least 80 units) |
| `price_fall_power` | 2 | the bend: a small sale is almost untouched, then it falls fast |
| `price_fall_floor` | 0.1 | a city never pays under this share of its list |
| `price_fall_npc_share` | 0 | how much of a merchant's sale counts (0: not counted) |

## Measured (local chain world, proof 285, through `cmd.do_sell`)

Setubal cardamom: depth 760, so half at 152 units. A hold is 72 units.

| | share of the list | at the audit's price (100,211 a hold) |
|---|---|---|
| first 10 units | 100 % | |
| first 20 units | 99.8 % | |
| hold 1 | 94.6 % | 94,769 |
| hold 2 | 68.7 % | 68,845 |
| hold 3 | 43.5 % | 43,592 |
| hold 4 | 27.8 % | 27,859 |
| hold 5 | 18.7 % | 18,699: under the 19,788 paid, the hop stops paying |
| hold 8 on | 10 % (the floor) | 10,021 |

A hold sold as 30 units and then 42 paid 23,153 + 26,158 = 49,311; quoted at once: 49,312 (each sale's total is floored to the coin, so a
split never pays more).

## Every place that prices a sale, and how it behaves lit

- `cmd.do_sell`, `public.storage_sale_for`: pay `world.quote`'s total and add the units to the count in the UPDATE they already run.
- Repeat and the standing jobs (`public.fleet_run_quote`, `run_need`, `job_settings_judge`, `sale_fit`, `sale_lines`): judge a run by
  `world.quote`, so a run into a city that has fallen is judged at the fallen price. A SELL with a floor (`AT >=`) sells the units still
  paid at or over the floor and keeps the rest aboard, as a limit always did.
- Merchants (`cmd.standing_route_lines`, `public.npc_leg_lines`, `public.pirate_cargo_plan`): read the same fallen price; their sales
  are not counted (below).
- Best sales and the goods board (`world.best_sales`, `world.board_sell_memo`, `world.trade_routes`, `world.fleet_hold`): through
  `world.quote_priced`.
- Bargains (`public.bargain_factor`): a share of the walked total. Premium and wanted goods: the walked unit times their multiple.
- `world.port_prices`, `world.good_prices`, `world.market`, seen prices: `world.price`'s bid, the price of the next unit now.
- Not changed: the mid, the ask, the price history, the week's news, every buy.

## Merchants are not counted (decided by default)

Production runs up to 885 merchant fleets on standing laps, and a route can close 100+ laps a day into the same city. Against a half of
80 to a few hundred units, counting them would hold every merchant sink at the floor within hours, and no player would be paid its list.
So `price_fall_npc_share` is 0. Merchants still read the fallen price where companies sold. The read
`scripts/ops/harness/price-fall/npc-volume.sql` measures this on production before anyone raises the knob.

## Load

No new table, no cron job, no index. Lit: no new row a sale (two more columns in the UPDATE of the row the sale already writes;
neither is indexed, so the update stays HOT); one row lock a sale on that same row, taken before the quote (review, below); one read of
the knobs and one primary-key read of the seller a sale. A
listed price reads the knobs only on a row something was sold to this week. The week's turn writes nothing for it. The Send tray asks
`world.sale_totals` once when the plan's sales change (one `world.quote` a planned sale), never on a timer.

## Not done, and risks

- Nothing was read on production. The audit's row may be deeper or shallower there than 760; `before-0590.sql` reads it.
- With the floor at 10 % a hop whose sale is over ten times its cost still pays at the floor.
- A city out of her light is planned from the price her fleet saw, walked from nothing sold: an estimate.
- Trade's listed sell price is now the next unit's; the sale's own estimate (the server's dry run) is the lot's.

## Adversarial review (2026-12-21, before any deploy; the file was applied nowhere, so it was edited in place)

Four things were real and are fixed in this branch; each has its proof.

1. **Two sales at once were both paid the price before either.** `cmd.do_sell` read its quote and only later locked the market row (its
   UPDATE), so two fleets selling the same good in the same city at the same moment both read the same count: a company with several
   fleets in one harbour pressing Sell together was paid the first hold's price for every hold (at the worked row: 94,769 four times,
   not 94,769 / 68,845 / 43,592 / 27,859). The count itself was right (the UPDATE re-reads the row), only the money was wrong. Fix:
   `public.price_fall_hold(port, good)`, asked before the quote in `cmd.do_sell` and `public.storage_sale_for`: lit, it locks the row
   the way `public.premium_hold` does (FOR NO KEY UPDATE, the lock the sale's UPDATE takes anyway, a moment earlier); dark it does
   nothing. Proof 285 `PF_HELD` (the row's xmax is the transaction's after the hold; both bodies ask it before `world.quote`) and the
   file's own assert. Not reproduced with two sessions: the local engine has one.
2. **`world.sale_totals` could be asked for 24 walks of a million units**: 12.5 s of the database for one call from any signed-in client
   (a walk is a step every 10 units; a second sale of the same good re-walked the first). Fix: a sale over 10,000 units of a good at a
   city, alone or added up in the plan, is not answered (`total` null; the tray falls back to the listed price). Proof 285 `PF_MOST`
   (24 sales of a million units: 1 ms).
3. **Trade's Sell called a crushed price a good one.** The line's "% of usual" is the MID against the usual price, and the fall is on
   the sell side only: a good the city paid 23 % of its list for stood at a green "146%" and nothing said why. "You get" was right
   (the server's dry run). Fix: `world.market` serves `fall` on a row the city pays less for (absent dark and at 1, so dark the payload
   is unchanged); the client multiplies the share by it on the sell side (`usualShare(row, 'sell')`: a red "29%") and the good's Sell
   tray says "Much sold here this week. The city pays less until the week turns." Proof 285 `PF_TOLD`; `tests/send.priceFall.spec.ts`
   "Trade @390 / @1440" (the tone, the words, and "You get" equal to what her purse moves by, to the coin).
4. The proof is number 285 (280 to 283 are other open slices').

Tried and found sound: a hold as 72 one-unit sales pays 67,834 against 67,863 at once, as 144 half-unit sales 67,804 (each total is
floored: splitting never pays more); a limit (`AT >=`) sells only the units still paid at or over it (160 of 400) and counts those;
buying back does not lower the count; a merchant, a storage sale, Repeat and a dry run all go through the same two doors; contracts,
requests and couriers pay their own posted price (the mid) and are not sales to the market. The week's turn: the count is read against
`public.week_start(now())`, the same instant for the quote and the write of one sale.

Measured (PGlite, the week's list lit, ms a call, main -> this branch dark): `world.price` 0.123 -> 0.131, a 72-unit sale quote 0.229 ->
0.245, `world.best_sales` 276 -> 274, `world.good_board` 271 -> 282, `world.trade_routes` 268 -> 270, `world.market` 29 -> 30,
`world.cargo` 2.1 -> 2.2. Lit, nothing sold: a sale quote 0.30. Lit, 100 units counted on every row: `world.price` 0.19, a sale quote
0.39; the boards unmoved. The whole file applies in 0.3 s; the ALTER's lock is held for less than that.

### Not fixed: the owner's to decide before lighting

- **A crowd of newcomers.** The count is everyone's (the approved rule), and half is 0.2 x the row's depth: at the worked row five holds
  in a WEEK, by all companies together, end the hop. A new company's first cargo is bought at its founding; those founded before the
  earlier ones have sold arrive at a fallen price. At the audit's figures (72 units for 19,788; depth 760 assumed): the 1st to arrive is
  paid 94,768, the 2nd 68,863, the 3rd 43,547, the 4th 27,812, the 5th 18,699 (a loss of 1,089 on her first trade), the 8th and on
  10,021 (a loss of 9,767, a quarter of her 40,000). A company founded after they sold is given another good (`first_cargo_pick` reads
  the fallen price). Gentler knobs for a launch week: `price_fall_half_share` 1.0 (half at the row's whole depth): 99,969 / 98,333 /
  95,109 / 90,602 / 85,188 / 79,221 / 73,085 / 67,018 for the first eight, the first losing hold the 22nd; 0.5: 99,257 / 93,152 /
  82,613 / 70,484 / 58,868 / 48,736 / 40,397 / 33,661, the first losing hold the 12th.
- **Small markets.** In the chain's world 27 % of market rows are under 400 deep (median 700): half is 80 units there, so a second
  72-unit hold is paid 39 % of the list and a third 18 %.
- **One company can do it alone.** The day's allowance is 0.35 x depth a company a good a city: 266 cardamom a day at Setubal, so one
  company takes that price to a quarter of its list in a day and to the floor on the second.
- **A sale at arrival is not guarded.** Repeat judges a run when it starts (it waits when the quote no longer pays), but a load already
  at sea is sold at whatever the city pays when she arrives; before this slice the week's list could not move under her. The arrival
  card and While away say what it fetched. A floor on a planned sale (`AT >=` what it cost) would be a new rule: not built.
- `port_goods` is readable by a signed-in client (0005's grant), so `week_sold` is too, for every city, as `stock` and `list_mid`
  already are.

