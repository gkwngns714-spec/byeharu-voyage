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

## Measured (local chain world, proof 280, through `cmd.do_sell`)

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

No new table, no cron job, no index. Lit: no new row and no new statement a sale (two more columns in the UPDATE of the row the sale
already writes; neither is indexed, so the update stays HOT); one read of five knobs and one primary-key read of the seller a sale. A
listed price reads the knobs only on a row something was sold to this week. The week's turn writes nothing for it. The Send tray asks
`world.sale_totals` once when the plan's sales change (one `world.quote` a planned sale), never on a timer.

## Not done, and risks

- Nothing was read on production. The audit's row may be deeper or shallower there than 760; `before-0590.sql` reads it.
- With the floor at 10 % a hop whose sale is over ten times its cost still pays at the floor.
- A city out of her light is planned from the price her fleet saw, walked from nothing sold: an estimate.
- Trade's listed sell price is now the next unit's; the sale's own estimate (the server's dry run) is the lot's.
