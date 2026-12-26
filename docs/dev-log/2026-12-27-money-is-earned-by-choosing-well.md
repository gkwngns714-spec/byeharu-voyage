# 2026-12-27: money is earned by choosing well (migration 0596, proof 290)

The owner, 2026-12-27: "keep going without my permissions, add and remove parts of the game for better experience. make it solid and
playable, fun". Measured before this slice, with production's settings in a local world: one good trip paid for the second fleet and
the first map square, all five squares were bought in the first evening, and one press of Repeat traded for hours with nobody there.

**State: built, not deployed. Nothing here read or wrote production.**

## What changes (four settings, one rule on the server, three small things on screen)

| Setting | Old | New | Why | Back, one line |
|---|---|---|---|---|
| `price_fall_half_share` | production 1 (the owner's "gentle prices", 2026-12-22); the chain 0.2 | **0.3** | at 1 a third full hold still paid 95 % of the list: the fall was never met | `update public.world_config set value = '1'::jsonb where key = 'price_fall_half_share';` |
| `price_fall_min_target` | 400 | **2,000** | with a floor of 400 a small market paid half for the END of a first hold; the depth now counts as at least 2,000, so half is at 600 units or more | `update public.world_config set value = '400'::jsonb where key = 'price_fall_min_target';` |
| `square_prices` | 50,000 / 100,000 / 200,000 / 400,000 / 800,000 (1.55M in all) | **50,000 / 200,000 / 600,000 / 1,500,000 / 4,000,000** (6.35M in all) | the first is one evening; each next is 2.5 to 4 times dearer; the last is weeks | `update public.world_config set value = '[50000, 100000, 200000, 400000, 800000]'::jsonb where key = 'square_prices';` |
| `job_runs_max` (new) | no limit | **5** | Repeat is a helper, not an engine | `update public.world_config set value = '0'::jsonb where key = 'job_runs_max';` (0 = no limit) |

The fall's rule (`public.price_fall_at`, 0589), the squares' rule (`public.square_price_for`, 0591) and a job's plan are not rewritten.
To go back to the owner's gentle prices, run the first two lines of the last column.

**0.3, not the 0.2 first built** (the lead, 2026-12-27: a newcomer's first two hours matter most). Measured at 0.2, 0.25 and 0.3 below:
England's guided first two hours on the chain's list fall from +72,481 to +35,321 at 0.2, +40,978 at 0.25 and +50,515 at 0.3.
The third full hold pays 42 %, 53 % and 62 % of the list at the median market. 0.4 would leave it at 74 %.

**Repeat, on the server.** Nothing ended a standing job before. (`fleet_jobs_runs` 12 is not a limit on runs: it is how many of her
best sales a Best job tries for one it can sail. 0492's `times` belongs to bring-home jobs, behind a dark switch.) Now a `best` or
`fixed` job counts its loaded runs since it was set (`public.fleet_jobs.trips`, written by `public.fleet_job_open`, the one writer of
a run). At `job_runs_max` her next plan is a stop: `paused_reason` `E_RUNS_DONE`, sentence "5 runs done". A stopped job is not due,
so she lies where she sold and waits. Setting the job again counts from 0. A job running when this lands has `trips` 0 (the column's
default): it makes 5 more loaded runs and stops the same way; no order is cancelled. Land, round and fetch jobs are not counted.

**On screen.** HQ's row of a stopped fleet says the server's "5 runs done" (code word "Runs done."). After that stop the arrival card
offers Repeat again (it was offered only to a fleet with no job). The card's line after a press reads "{fleet} repeats this trip a
few times, then waits for you." In a good's Prices table the cheapest Buy and the dearest Sell are no longer green unless the game's
answers are shown (owner row 411: the table must not hand over the answer).

## How it was measured

`node scripts/ops/harness/economy-pass/play.mjs` plays three players through the real doors (`cmd.found_house`, `cmd.do_buy`,
`cmd.do_sell`, `public.job_trip`, `public.fleet_run_quote`); only the sailing is not played (the clock is the script's), so a week
takes about a minute a player. One Barca each. `guided` takes the best paying sale within the first cargo's own limit (3 minutes'
sailing); `ordinary` one of the five best paying within 15 minutes, by a seeded dice; `greedy` the best coin an hour one step ahead,
and presses Repeat when she leaves. A week is 2 hours on day 1 and then 1 hour a day (greedy 2). A square is bought when the purse
holds its price and 40,000 more. Lit: seen prices, week prices, price fall, fleet jobs, first cargo, first hour, goods mastery, sea
courses, map squares. The week's list is taken once with a fixed seed.

**Two price lists, because the chain's world is not production's.** In the chain's world no merchant trades, so gaps are thin: the
best 6-minute trip from Lisbon pays about +4,500. On the live game on 2026-12-27 raw silk bought at 347 in Lisbon sold at 714 six
minutes away (about +40,700 a trip). The chain's world cannot reproduce a gap of that size. `--gap=0.5` lists the capital's own
goods at half the chain's list, which gives trips of that size from Lisbon only. Both are shown; production today is nearer the second.

### Portugal, before and after

| List | Player | | Earned in 2 h | 25,000 earned at | First square at | Earned in the week | Squares in the week | Different trades |
|---|---|---|---|---|---|---|---|---|
| capital at half | guided | before | +552,503 | 8 min | 17 min (3 squares in 2 h) | +1,423,256 | 4 (the fourth on day 2) | 58 (quicksilver to Setubal 6 times) |
| | | after | +100,961 | 8 min | 46 min | +705,530 | 2 (200,000 on day 2) | 73 (none more than 3 times) |
| | ordinary (2 dice) | before | +57,789 / +77,051 | 11 min | 78 / 85 min | +360,899 / +429,920 | 3 | 31 to 38 |
| | | after | +58,360 / +122,387 | 11 min | 67 / 100 min | +204,782 / +234,746 | 1 | 33 to 35 |
| | greedy | before | +116,559 | 10 min | 40 min | +1,060,414 | 4 | 68 |
| | | after | +114,567 | 10 min | 39 min | +634,828 | 2 (200,000 on day 3) | 50 |
| the chain's | guided | before | +52,290 | 67 min | 115 min | +319,221 | 2 | 44 |
| | | after | +60,118 | 74 min | 95 min | +230,714 | 1 | 70 |
| | ordinary (2 dice) | before | +36,461 / +39,164 | 85 / 86 min | 140 / 149 min | +156,011 / +224,495 | 2 | 36 to 38 |
| | | after | +34,754 / +32,775 | 84 / 90 min | 155 / 219 min | +163,713 / +198,871 | 1 | 35 to 40 |
| | greedy | before | +97,146 | 38 min | 66 min | +887,268 | 4 | 63 |
| | | after | +75,323 | 34 min | 72 min | +638,109 | 2 | 61 |

Costs (wages, stores, dock fees) were 624 to 2,408 coins a week: still under 1 % of profit. No first cargo lost money. Of the trips
in the 2-hour runs at 0.2, two closed at a loss (of about 500).

Read with care: the guided player on the half-price list is the one who exploits the gap. Before, her purse doubled on each
quicksilver trip and she had three squares in 2 hours. After, the second and third hold of a good pay less, so she made 73 different
trades in the week where she made 58 with one of them 6 times. The "after" rows are at the chosen 0.3; at the 0.2 first built
the same players earned less (guided +89,052 in 2 hours and +443,624 in the week on the half-price list). Buying a square early also takes the coin a dear cargo needs: in one
run at 0.2 with the first square at 100,000 the same player earned +278,060 in 2 hours, with it at 50,000 +89,052. The figures move a lot
with the order of purchases.

### A Barca's first, second, third and fourth hold of one good at one city in one week

`node scripts/ops/harness/economy-pass/holds.mjs`: every good Lisbon offers against every harbour within 15 minutes (180 pairs),
per cent of the city's list, by `public.price_fall_at`.

| Knobs (half share x at least this depth) | Lot | Median market | Shallowest tenth | Deepest tenth |
|---|---|---|---|---|
| 1 x 400 (production today) | full hold | 100 / 98 / 95 / 90 | 99 / 95 / 87 / 77 | 100 / 99 / 98 / 97 |
| 0.2 x 400 (the first candidate) | full hold | 94 / 67 / 42 / 27 | 86 / 44 / 22 / 12 | 98 / 87 / 71 / 55 |
| 0.2 x 2,000 (first built) | full hold | 94 / 67 / 42 / 27 | 88 / 49 / 25 / 14 | 98 / 87 / 71 / 55 |
| 0.25 x 2,000 | full hold | 96 / 76 / 53 / 37 | 91 / 59 / 34 / 21 | 99 / 91 / 79 / 66 |
| **0.3 x 2,000 (chosen)** | full hold | **97 / 82 / 62 / 45** | 94 / 67 / 43 / 27 | 99 / 94 / 84 / 73 |
| | what 40,000 buys | 99 / 94 / 84 / 73 | 96 / 79 / 57 / 40 | 100 / 100 / 100 / 99 |
| 0.4 x 2,000 | full hold | 98 / 89 / 74 / 59 | 96 / 78 / 57 / 40 | 99 / 96 / 91 / 83 |
| 0.2 x 3,000 | full hold | 97 / 79 / 58 / 42 | 92 / 62 / 38 / 24 | 98 / 88 / 72 / 57 |

Proof 290 sells three holds of 180 cardamom at Setubal through `cmd.do_sell`: 174,696 / 149,786 / 115,965 (97 / 83 / 65 % of the
list); at the old knobs 176,415 / 159,576 / 133,604. At the live game's silk (347 in Lisbon, 714 at Sanlucar) a full hold would pay
about 693, then 585, then 443, then 321 a unit at a median market: three holds gain, each less, the fourth does not.

### Other founding countries (the chain's list, first 2 hours; "after" here is at 0.2, except England's second line)

| Country | | Guided | Ordinary (3 dice) | 25,000 earned at (ordinary) |
|---|---|---|---|---|
| Spain | before | +77,673 | +46,338 to +54,201 | 45 to 83 min |
| | after | +51,409 | +27,524 to +37,128 | 82 to 109 min |
| England | before | +72,481 | +28,478 to +50,191 | 72 to 107 min |
| | after | +35,321 | +24,880 to +29,210 | 95 to 129 min, one not in 2 h |
| | after at 0.3 | +50,515 | +17,842 to +20,643 | not in 2 h (three dice) |
| England, capital at half | before | +93,375 | +52,089 to +58,900 | 12 to 14 min |
| | after at 0.3 | +60,778 | +50,021 to +57,861 | 5 to 7 min |
| Netherlands | before | +68,888 | +27,596 to +59,151 | 98 to 133 min |
| | after | +31,775 | +24,997 to +36,376 | 98 to 109 min, one not in 2 h |

A square's price is by count, the same for every country, and each of the four countries played has 4 squares for sale at founding.
What a square costs in hours therefore follows what her capital's trades pay: on the chain's thin list England and the Netherlands
earn about two thirds of what Spain does. France, Venice and the other founding countries were not played.

## The top trades (goal 4): the rule, not a wrong row, as far as the chain's world can show

- The "21 times" was the best trip (+55,013) against the guided cork (+2,572). In the chain's world on a fixed seed the best one-way
  cargo from Lisbon pays 16,383 and the median cargo of a good 1,400 to 7,400: about 5 times, not 21; 669 of 870 cargoes gained (one draw of the list).
- No good's listed price in the 91 open harbours spans more than 3.6 times (pistachios); every other good under 2.8. No row stood
  out by its affinity, demand or haul. No data fault was found, and none was changed.
- The big pay comes from a dear good with a full purse: profit = purse x (ratio - 1). Quicksilver costs about 1,900 a unit, so a
  starter buys 20 units against a depth of 1,020 to 6,700: 2 % of the depth a trip. That is why the fall at 1 never touched it.
- Production's gap (Lisbon at 27 to 64 % of the usual price) cannot be explained from here. `prod-terms.sql` reads the terms of
  Lisbon's goods there and in six nearby cities: stock far over depth means the 870 houses unload there (the rule); one row far
  from its neighbours on affinity, demand or haul means a data fault. **Open, for the lead to read.**

## Merchant houses

- A merchant's sale is still not counted (`price_fall_npc_share` 0), no coin is taken from a house, and no knob of theirs moved.
  A house is paid less only at a market row a company sold into this week, and its planner already reads that price.
- How many rows that is, from the played week: the busiest player (guided, half-price list) sold into 74 market rows; 8 of them
  paid under 90 % at the week's end and none under half (23 at 0.2). Before: 59 rows, 3 under 90 %. The world has 159,766 market rows. With 6
  accounts that is at most about 140 rows a week, back to full at Monday's turn.
- Square prices move more of a company's coin into her home city's purse (kind SQUARE, no coin made or removed). The run limit lowers
  a company's trading, not a house's.
- **Not shown:** the houses' count and cash over simulated weeks. In the chain's world the 845 houses hold 131,345,000 coins and none
  moves (`npc_traders_enabled` is dark there and their weeks cannot be played in a minute). `before-0596.sql` and `after-0596.sql`
  read their count, their coin and how many hold under 1,000 on production: compare them a week apart.

## Load

No table, no index, no cron job. One integer column on `public.fleet_jobs` (one row a fleet with a job). At rest one more integer in
the UPDATE that `public.fleet_job_open` already writes a run, and two cheap reads in a plan. Nothing on the arrivals beat. Fewer
runs a job means fewer rows a day, not more. The file's self-assert took 315 ms in the in-browser database.

## Checks

- Proof 290, five markers (ladder, fall, runs through the tick, no limit at 0, doors). Proofs 184, 200, 212, 248, 254, 284, 286 pass.
- Proof 285 (0589) now sets its own knobs (0.2, 400): its figures were measured at them.
- `tests/map.openSquare.spec.ts` and `tests/quests.bar.spec.ts` set the old ladder in their own worlds (they test the screens).
- tsc, eslint, vite build; `tests/sections.spec.ts`, `tests/duplication.spec.ts`, `tests/db.budget.spec.ts`, `tests/news.lint.spec.ts`,
  `tests/hq.fix.spec.ts`, `tests/arrival.repeat.spec.ts`, `tests/map.openSquare.spec.ts`, `tests/quests.bar.spec.ts`,
  `tests/ux.prices.spec.ts`, `tests/trade.honestPrices.spec.ts`, `tests/send.priceFall.spec.ts`, `tests/harness.guard.spec.ts`
  (headless, a preview on port 4596).
- `tests/send.priceFall.spec.ts` was red on main on some weeks' lists: its one full load could fall by less than the chip's rounding
  (half a coin a unit). Its world now makes every row of Porto 6.25 Barca holds deep with its own knobs, so a full load is paid
  about 15 % under the list whatever the good; its second world sets the knobs its figures were written at (0.2, 400).
- The three prod files open `begin transaction read only;` and end `rollback;`; `scripts/ops/harness/read-only.mjs` accepts each.

## Not done, and risks

- **The first square may be slow for a player who does not read prices.** Ordinary play reached 50,000 at 67 to 100 minutes on the
  half-price list (78 to 85 before), and 155 to 219 on the chain's thin list. The brief asked for 45 to 90. The first figure was
  left at 50,000 for that reason; the lead's own proposal (about 20 times higher) would put it out of the first week for her.
- **On a thin list England's first two hours are still down by about a third at 0.3** (guided +72,481 to +50,515; on the half-price
  list +93,375 to +60,778), and its three ordinary players did not earn the second fleet's 25,000 within 2 hours on the thin list
  (72 to 101 minutes before). On the half-price list it comes in 5 to 11 minutes. If production's gaps close, soften with
  `price_fall_half_share` 0.4 (one line); the third hold then pays 74 %.
- **A second fleet was not played**, nor a bigger ship. Both raise earnings; they also fill a city's count twice as fast.
- **Repeat's 1.68M in 6.4 hours was not reproduced**: in these runs a press made 0 to 5 runs before or after, because the job's own
  price limits stopped it. The limit of 5 is proved on the server by proof 290, not by the play.
- The play's ordinary player is a dice over the five best nearby sales, not a person. The greedy player looks one step ahead and
  is beaten by the guided one where the capital is cheap.
- A bring-home job set with `times` over 5 (dark on production) would also stop at 5.
- A company that bought squares at the old prices keeps them and pays the new figure for her next (a company with one square is
  asked 200,000, where she was asked 100,000).
