# 2026-12-27: Planned is what Earned will be (migration 0600)

The lead, from the storm slice's measure: "Planned never agrees with Earned, because Planned leaves out the sale's tax, wages and dock
fee. Every trip therefore reads as having fallen short of its plan. Make Planned the figure Earned will be, when nothing unforeseen
happens."

## Every figure that promises a profit before it is made

| Where | It means | Whose figure | Changed |
|---|---|---|---|
| Send: **Planned** (and the plan kept for HQ's rows and "Last week": `cmd.plan_week` keeps what the tray hands it) | this trip | was the client's: each sale's total (server) less the lot's cost | **yes**: the server's net of each sale |
| Send: the status line "Cost 20,218" | what she pays for the load | client, at listed prices | no (it is a cost, not a profit) |
| Send: Repeat | the same plan run again; it has no figure of its own | | no |
| Trade bill: Profit, and its "sells at" rows | this trip | server (`world.board_sell`: after tax, wages, dock fee) | no, already the trip's |
| Trade, Sell face: Profit | this sale where she lies, as it will be told | server (`cmd.preview`: the sale's own `trip_net`) | no |
| Prices: the lot column; Sell at another city | what the sale pays in (coin in, not profit) | server (`world.sale_totals` total) | no |
| A ship job: Pays | what the city pays for the lot (coin in) | server (`world.contracts`) | no |
| A ship job where she lies: You get | this delivery, as her purse will move | server (the delivery's dry run; `tests/trade.jobs.spec.ts` holds it to her purse) | no, already the trip's |
| Best sale | hidden (`answers`) | | no |

So one figure was wrong: Send's Planned, and the copies of it HQ shows.

## What changed

- `public.trip_net_of(profit, tax, wages, dock, sea, bonus)`: the one definition of what a trip left. `cmd.do_sell` wrote it out
  twice (0597's line, and 0598's "+ bonus"); both lines call it now.
- `public.plan_nets`: what each planned sale will leave, walked in the plan's order as the sales will run. The tax is
  `public.profit_tax`; the dock fee `public.port_fee` on the cargo she brings (taken by her first sale of the call; where she lies,
  the fee already charged); the wages what her crew will be owed by then, paid by `public.wages_from_profit` on `public.wages_due`'s
  own line; the net `public.trip_net_of`.
- `world.sale_totals` (the read the tray already asks when her plan changes) answers `net` beside `total` for a sale asked with what
  only the plan knows: the lot's cost, the stop, her cargo at cost as she arrives, and the sea-days of the legs sailed to it.
- The tray adds up the nets. No rule of the tax, the wage or the fee is in the client. No new word, no breakdown, no new read, no timer.

Not in Planned, on purpose: a storm (its own line on the card), coin a storm took that a sale has yet to tell, and a job's bonus
(a job is delivered by its own press).

## Wages: how close

A sea-day is owed whole (`voyage.settle` owes the day's wage for every sea-day, and a leg is at least one). The plan counts
`greatest(1, ceil(days))` for each leg, from the days the server quoted for it. That is exact unless the sea adds a day (a calm, a
gale: unforeseen). The wage itself is 8 coins a day for the starting Barca, so even a day's error is small beside a trip's profit.

## Measured on a served build

`tests/planned.earned.spec.ts`, at 390, with the purses, the profit tax and the dock fee lit, no hazard and no storm. Planned is read
off the Send tray before Sail; Earned is the change of her week's Earned on HQ after the sale.

| Trip | Route | Planned (Send) | Earned (HQ) |
|---|---|---|---|
| One stop: her first cargo | Lisbon to Setubal | +2,507 | +2,507 |
| Several stops: a quarter load bought at each of two stops | Setubal, Lisbon, Porto | +789 | +789 |
| A losing one: a quarter load of cork | Porto to Lisbon | −201 | −201 |
| A load that lay in Storage (bought, put ashore, taken aboard again) | Lisbon to Setubal | +212 | +212 |
| A Repeat, its first run (after 0601) | Setubal to Lisbon | +350 | +349 |
| A ship job where she lies | Lisbon | "You get" on the row | her purse moves by that figure (`tests/trade.jobs.spec.ts`) |

Before 0601 the Repeat read +416 planned against +1,126 earned: the tray planned the quarter load she stepped and the job loaded
all her hold and purse took. See "Repeat repeats her plan" below.
A ship job has no Planned: its row says what her purse will get, which is coin in and not profit.

Two earlier runs of the same script: several stops +682 planned and +681 earned, +691 and +691; a losing one −184 and −185. The
single coin is the load bought on the trip (listed price a unit against the lot's own price).

Before 0600 Planned stood above Earned on every row by the sale's tax, its wages and its dock fee (on the storm slice's world, with
no tax or fee lit, +1,613 planned against +1,605: the 8 coins of wages).

Honest reasons Planned and Earned can still differ, all kept: a price that moved between the plan and the sale (another seller, the
week's fall, an event that ended); a sale at a city she only has a seen price for (an estimate); a storm; a sale that could not be
made whole; a calm that added a sea-day; and a load BOUGHT on the trip, which is planned at the listed price a unit and paid for as
a lot (a coin or two).

## Repeat repeats her plan (migration 0601, the review of 2026-12-27)

Played on a served build: 10 raw silk planned at Lisbon ("Costs 4,357", Planned +695), Repeat on. The job's first run bought 90 for
39,205 and left her 795 of 40,000, while the tray and HQ kept showing the small plan. The tray's Repeat sets the standing job
`fixed` (0481), whose first line was always `BUY <good> ALL`: it never knew her quantity.

- The tray sends her quantity (`units`) with the job; `public.fleet_job_set_for` keeps it; `public.fleet_job_buy_line` writes
  `BUY <good> <units>` at every run.
- **"All" stays all.** When she planned all the hold takes at that stop (the stepper's Max) the tray sends no units: the job stays
  `BUY ALL`, so a bigger ship later still fills.
- **Under her plan.** When she can take fewer than she planned (her hold, her purse, the quay's stock, the day's allowance) the line
  stays ALL: it buys what it can, which is fewer. Never more. No line names a count the door would refuse whole.
- The guard on her purse (0502) and the wait for a paying run (0498) are as they were.
- **A run is judged on her units** (`public.fleet_run_quote` reads her job's units as the most it buys). It was judged on all her hold
  takes: 1 raw silk planned was started because 90 would have paid +6,676, and left −52; a paying 10 waited because 90 would lose.
- **The arrival card's Repeat** sends the units that trip bought (its BOUGHT event), by the same rule of "all" as the tray
  (`fillsHold` in `src/domain/route`): a load that filled all her hold takes names none. Three doors set a `fixed` job: the tray, the
  arrival card, and HQ's Assign (hidden at launch; it offers a route, not a quantity, and stays "all").
- **What a job buys is said where the job is shown**: HQ's chip reads `Repeat · 10 Raw Silk` or `Repeat · Full hold` (it read
  "Repeat on"); the arrival card's line reads `10 Raw Silk · Lisbon → Setubal` or `Full hold, Raw Silk · …`. No new row.
- **Why a run waits, truly** (`public.fleet_job_wait_word`): "none for sale" for a quay with none of the good and "too few for sale"
  for one with fewer than she planned. Both said "prices low".

Proof 295, the same case through `cmd.set_fleet_job` and `cmd.start_fleet_job`, 40,000 of coin, raw silk at Lisbon for Plymouth:

| | the run's line | she holds | her purse after |
|---|---|---|---|
| the job as it was (no units) | `BUY silk-raw ALL` | 80 | 4,021 |
| 10 planned | `BUY silk-raw 10` | 10 | 35,514 (the 10 cost 4,486) |
| the next run, back at Lisbon | `BUY silk-raw 10` | | |
| 580 planned where she can take 80 | `BUY silk-raw ALL` | | |
| 10 planned, coin for about 4 (2,618) | | 4 | 822 |
| 10 planned, 4 on the quay | the run waits: "too few for sale" | 0 | |
| 10 planned, none on the quay | the run waits: "none for sale" | 0 | |
| 1 planned; a full hold of 80 judged +168 | judged −45: the run waits | 0 | |
| 10 planned, judged +1,437; a full hold of 80 judged −525 | `BUY silk-raw 10`, started | 10 | |
| the arrival card's job: 12 units, buy under and sell over 516.29 | `BUY silk-raw 12` | 12 | |
| 79 planned with 35,514 | `BUY silk-raw ALL`, cut by the purse's guard | 70 | 4,021 |

**The shapes a plan can have.** Repeat sets one kind of job, `fixed`: one good bought at one stop and sold at a later one, with stops
between. Every other shape (several goods, a load that comes from Storage alone, a part sale, a plan that buys nothing, a good sold
where it was bought) is not a job the server can run again: the tray says so ("Repeat: buy one good, sell it at a later stop") and
Sail waits, as before. Five kinds of job exist (best, fixed, land, round, fetch); only `fixed` reads units.

**Jobs standing at the deploy** name no units and run as they were set (`live-like.mjs`: a job set before the files still plans
`BUY ALL` after them).

## Wages above the cap (0600, the review)

`public.plan_nets` kept wages she owed above the cap when she sailed; the arrival forgives them (`public.owe_wages`: least(owed + the
day's, cap)). The plan now does the same. Proof 294 `PN_CAP`: she owed 2,400 (ten times the cap of 240), the sale paid 240 in wages,
and the plan said the sale's net.

## 0600's self-test on a live world (the review)

It sold 100 units at a fixed cost at whatever the row had been sold that week, under whatever the day allowed. Inside the probe now:
the day's allowance lifted, the row's week of sales cleared, the lot's cost taken from the quote (40 % of it), a good the harbour's
culture takes, the squares, the storms, the pirates, the events and the cities' wants dark. Each probe fills only the purses its
scene uses (0600: Lisbon's, which pays her founding, and the sale's harbour's; 0601: Lisbon's): they filled all 254 and held those
rows to the commit. `scripts/ops/harness/planned-net/live-like.mjs` runs 0599, 0600 and
0601 in order over an untidy world (every list thrown off, three weeks' depth of sales on every row, the day's allowance a
twentieth, purses of 300, the production switches lit, events named): all three pass, in 188, 118 and 68 ms (production ran
0599's about 20 times slower than this world).

## Proofs and checks

- The migration's own probe: one sale planned, sailed and sold, with a tax, a wage and a dock fee all above nought: to the coin.
- Proof 294 (five markers): two goods sold in one call, two stops, a losing sale, a sale where she lies, and the tray's own read
  with the plan's figures and without them.
- Proofs 291, 292, 293, 285 (they sell through `cmd.do_sell` or ask `world.sale_totals`): green.

## Load

None at rest, nothing on the beat, no timer. A plan asked with its figures makes, per sale, one tax-rate read and, per stop, one
fee-terms read (the reads the Buy & sell sheet already makes), plus one fleet row and one wages row a call.

## Rollback

A forward migration reversing the three hunks and dropping the two functions; or the client alone (Planned then adds the sale less
its cost, as before). Nothing stores a figure of theirs except the plan kept for HQ, which is whatever the tray handed in.
