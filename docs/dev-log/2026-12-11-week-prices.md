# 2026-12-11 — The price list turns once a week (0572, dark; owner row 411, remaster R2)

Owner 2026-12-08: prices change once a week; the skill is the route you plan for the week. Turn: Monday 00:00 Korean time (row 413
default 4, approved 2026-12-11).

## Measured before (prod, read-only, head 0569; `scripts/ops/harness/week-prices/measure.sql`)

Last 7 days of `price_history_hour`, 1,448 recorded pairs with 120+ hours:

| What | p50 | p90 | p99 |
|---|---|---|---|
| ask move in one hour | 6.8 % | 18 % | 33 % |
| ask move in one day | 21 % | 56 % | 129 % |
| a pair's week high / low − 1 | 229 % | 307 % | 372 % |
| ask move, week start to week end | 24 % | 61 % | 148 % |

Prod knobs at the time: drift slot 300 s, θ 0.993, σ 0.03, clamp 10, game day 300 s; economy closed; world events lit;
first cargo lit; seen prices lit.

## The economy effect (expected, stated before lighting)

- Inside a week a listed price moves 0 % (from a median 6.8 % an hour). A plan made on Monday holds all week.
- At the turn a pair moves by what the hidden market did over the week: by the figures above, a median ~24 %, p90 ~61 %.
- A trade no longer walks the price (each 10-tun shelf used to step it, and the press moved it). What still caps a route inside the
  week: the city's stock (the walk stops at 0; restock as today), its purse (the bid factor, the empty-purse rule), the day's
  allowance, the wants' and the premium's units. No coin is minted: the list only changes which price a trade settles at.
- Risk to watch: with no price impact, the best route of the week is the best for every merchant too; they crowd it until stock and
  purses run out. The after-check reads the drift job and the list; the lead should also read city purses and merchant profit
  (`stats_world`) in the first 24 h lit.

## Built (0572)

`port_goods.list_mid` (null dark), one writer `public.week_turn` (drift job step + the local tab's whole-market tick), `price_weeks`
(a row a week), `world.week_prices()` read, news kind `WEEK_PRICE` (the week's biggest rise and fall among recorded pairs). Readers
read the list first: `world.mid_price`, `world.quote_priced`, `world.good_mids`, `world.cargo`, `public.price_path` (flat),
`public.next_drift_change_at` (the turn), `world.price_why` (no terms while a list stands).

Self-assert probe (local chain): dark, every Lisbon price to the digit; lit, 159,766 rows listed in 1.1 s; a 200-unit lot both ways
at the list; the hidden row moved and the next week listed it; one news line; dark again, the list taken down. Whole file 8.5 s.

## Not verified

The turn's duration on prod (local PGlite: 1.1 s for 159,766 rows). The merchants' behaviour under a flat week (only lighting shows it).
