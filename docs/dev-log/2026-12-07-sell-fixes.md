# 2026-12-07: sell fixes (owner rows 399, 400, 401)

The owner, company JOOHOON HA, fleet Gaivota docked at Lisbon:
- 400: "i press sell and it says canceling statement due to statement timeout."
- 399: "black coral, i received them from land, and now when i want to sell, i have a bought price? this is wrong"
- 401: "if it is carried on ship, it shouldn't have ability to sell, since it is outside city. if it is in storage, i should be able to sell this."

## What was read on prod (read only, head 0547)

- **Where the goods were.** 613 Black Coral in Gaivota's hold, docked at Lisbon. It was **bought**: 899 units at Bridgetown on
  2026-11-12 for 1,244,492 (1,384.31 each); 136 and 150 were sold at Diego Garcia on 11-25. The 613 sold at Lisbon on 2026-12-06
  17:30:16 UTC for 622,589 (order `SELL black-coral ALL`, done; a loss of 225,991 against the price paid). What came from the Land is
  **Sea Coal**: 589 in Lisbon's Storage at a cost of 0, and 47 in the hold at a cost of 0 (a TAKE of 625 on 12-04 moved 47: the hold
  was full of coral).
- **The timeout.** No statement of the sale is slow by itself: one sale is one quote; the stable half of it measured 80 ms warm,
  1,319 ms cold (public.player_progress 1,169 ms of that). What was slow is `world.good_board`, which Your cargo (the Sell fold) asks
  for EVERY good in the hold at once and again after every trade: **8,624 ms** for one good of hers on a calm database (beat 156 ms),
  over the 8 s a signed-in player's statement is given (`authenticated`: statement_timeout 8 s). pg_stat_statements since 11-01: 24
  answered calls, mean 4,563 ms, max 7,955 ms; the cut ones are not counted. With two goods aboard that was two of them at once.
- **What it did to the database, 17:27:30 to 17:30:30 UTC (her presses).** The arrivals beat, 115-180 ms mean in the hour around it,
  ran 3.7 s, 4.1 s, 7.7 s, 10.0 s and 19.8 s; 61 of the 180 seconds had no beat; minute 17:30's jobs took 233 s in all against about
  85 s (pirates 28.6 s, drift 24.5 s, battles 22.9 s, price-snapshot 33.7 s). Her Sell, sent in that, ran past 8 s and was cut; the
  press that landed did so at 17:30:16. The cancelled statement itself is not in the database (it left no row): the Postgres log was
  not read.
- By function, one `world.good_board` (calls / total ms / self ms): public.sea_closed 3 / 2,332 (public.sea_judge 260 / 2,187,
  public.sea_refusal 785 / 1,389 / 1,178, public.sea_open_rung 785 / 645); world.board_sell_memo 1 / 2,648; voyage.reach_passage
  1 / 2,059; public.sea_routes 2 / 1,432 (each asks public.sea_closed again); public.port_dues 254 / 1,214; public.wc 13,896 / 709.
  `scripts/ops/harness/sell-fixes/profile-good-board.sql` is the read.

## What changed

1. **The press (400), client.** `world.good_board` is asked one at a time (a line in `src/live/useDesk.ts`; a question a newer one
   replaced while waiting is not asked). Your cargo's Here row is the city's own bid (`world.price_why`) and the sale's dry run: it no
   longer stands behind the board, and a board that does not answer says so instead of an endless skeleton. A press cut at the time
   limit (SQLSTATE 57014: rolled back whole) is sent once more (`issue`, `sellStored`), and a second cut says "Server busy. Try again."
   (`E_TIMEOUT`), never PostgreSQL's words. **Not changed: `world.good_board` itself is still about 8.6 s for her.** Cutting it (the
   seas asked once a read, the dues once a harbour) is its own slice.
2. **No bought price for what was not bought (399), client.** A cost of exactly 0 (a Land haul, spoils) shows "Not bought" beside the
   cargo and no "Bought" / "Paid each" figure on the bill; the profit is the whole sale less tax, as the server already had it (cost 0,
   nothing invented). Decided by default: the mark is the served cost 0, since the server keeps no record of where a good came from; a
   hold that mixes bought and free units of one good shows their average, as before. The black coral keeps its bought price: it was bought.
3. **Where a good is sold (401).** At sea (a fleet in no port) the bill's Sell side has no press: "At sea. Sell in port."; the price and
   the places still show. In port a ship sells as before. **0548** adds `cmd.sell_stored(port, good, units, dry)`: what a company keeps
   in a city's Storage is sold at that city's market, no fleet asked (cmd.do_sell's market half through the same authorities; no
   captain's share, bargain, premium, wages or dock fee). HQ's Production: a stored line's tray has Take on board and Sell; with no
   ship in the city the line was dead ("no ship here") and is now sold.

## Checks

- 0548 on the cached head world: self-assert ok (probe rolled back), 145 ms; again with the city purses lit and Lisbon's purse funded
  (the tax arm: 45 on 302). Proof 252: six markers pass (dry run, sale, cost, the market moving as for a ship, the day's allowance, doors).
- `scripts/ops/harness/sell-fixes/before-0548.sql` on prod: head 0547, hunk 1, nothing of 0548 there, names free, coal at Lisbon,
  Storage 750 tons, purses lit, Lisbon's purse 191,013,016.
- tsc, eslint, build. Served build (port 4213, headless): `tests/sell.rules.spec.ts` (Storage sale; no Sell at sea),
  `tests/rpc.storageSell.spec.ts`, `tests/city.production.spec.ts`, `tests/command.buySell.spec.ts`, `tests/command.sellCargo.spec.ts`,
  `tests/sell.profit.spec.ts`: 16 passed. `tests/rpc.surface.spec.ts`, i18n keys, news lint, budget, verb homes, words: passed.
