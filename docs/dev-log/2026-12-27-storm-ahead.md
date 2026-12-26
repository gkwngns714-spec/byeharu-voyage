# 2026-12-27: Storm ahead (migration 0597; "Worthy" slice 1)

Design: `docs/design/worthy-2026-12-27.md` slice 1. Owner, 2026-12-27: "add and remove parts of the game for better experience ...
make this game worthy." The design was written without running a world, so its claims were read in the live bodies first.

## What she gets

- **On Send**, under her stops: `Storm · 1 trip in 7`, then `Shelter −2,000 · Push on 75%: 0 · 25%: −8,000` for THIS cargo and the
  waters of the harbour she picked, and two chips, her last answer lit. No answer is marked as the better one.
- **At sea**, when a storm is met, her fleet's row on Fleets and on HQ carries an amber strip: `Storm ahead · Push on · change until
  4:10`, the same figures, the same two chips. A press changes her answer until she lands.
- **On arrival** the card says `Storm · Pushed on · held`, or `Storm · Pushed on −8,000`, or `Storm · Sheltered −2,000`.
- Her answer on Send is kept for the fleet. It answers every later storm of that fleet unless she presses at sea, so a player who
  is away, a fleet on Repeat and a fleet on a job are all answered by something she chose (Shelter until she chooses).
- A company meets no storm before her sixth sale.

## What the design had wrong (read in the bodies, then measured)

1. **The odds shown were not the odds settled.** `world.sea_orders` took the danger from the client and held it to 1..5; the client
   sent none, so the sheet printed Push on 82%. The departure read `voyage.leg_danger`, which is the sea's piracy figure: 0.12 in the
   North Atlantic, 0.20 in most European seas, 0.45 in the Mediterranean (read from `public.seas` on the local world). So Push on was
   settled at 89%, 88% or 86%.
2. **One answer was always better.** At those odds Push on lost 0.09 to 0.11 of the stake on average and Shelter a sure 0.25.
3. **The design's knobs would have taken a fifth of her profit.** It proposed a stake of 30% of the cargo and a storm on 1 trip in 5,
   on the guess that risk was "under 1% of profit". A trip of the starting Barca leaves 8.7% of what its cargo cost (below), so a
   sheltered storm at those knobs costs most of a trip's profit: 9 to 10% of the week's profit, measured.
4. **The loss was in no trip figure.** `SEA_LOSS` is its own ledger row. The sale's `trip_net`, the week's Earned and the week's race
   (`public.week_profit`, #1043) are sums of `trip_net`, so a storm took coin and moved none of them.
5. **Two things were called Storm.** The hazard day (0035, 0511) already tells itself "Gale: hull −n" in the voyage report; only the
   client's label for that kind said Storm. It says Gale now. On trips this short it is rare: 1 gale in the 489 sea-days of 122
   simulated trips (a sea-day is 450 real seconds, the day's chance of any hazard 0.8 to 1.8%).

## What was decided

- **One kind.** An event at sea is a storm or nothing (`sea_choices_storm_only`). Wreck and strange sail stay in the table, not met.
- **The storm's danger is the chart's own level** (`public.storm_level`): the higher authored level (1 to 5) of the sea she leaves and
  the sea she makes. It is static, so the sheet and the departure cannot disagree, and the client sends only the harbour's code.
- **Both answers are right somewhere.** Shelter is a sure 0.20 of the stake. Push on holds at 82, 75, 68, 61, 54% by level, else 0.80
  of the stake. On average Push on loses less in home waters (level 1: the Channel, the Narrow Seas, the Baltic, the Adriatic),
  the two are level at 2 (the North Atlantic coast, Biscay, the Aegean: a sure 1 against 1 chance in 4 of losing 4), and Shelter
  loses less from 3 (the Mediterranean and beyond). Of 254 harbours 33 lie at level 1, 70 at level 2, 91 at level 3, 60 above.
- **The loss is in her trip's profit.** The coin a storm took is kept on her fleet (`fleets.call_sea`, as the dock fee of the call is)
  and her next sale takes it: `trip_net = profit − tax − wages − dock fee − sea`. The arrival card's Profit, the week's Earned and
  her place in the week's race then tell the storm with no change to any of them. The card prints the storm's own line as well, so
  the two figures on the card are "what the storm took" and "what the trip left after it", not two amounts to add.
- **First quests.** Quest progress is stored nowhere (0571 reads it from what she did) and the route-plan step can be put off for
  ever, so the test is her sales: none before the sixth (`sea_choices_after_sales`).
- **Where the coin goes.** To the purse of the harbour she made (`public.pay_city`, `SEA_LOSS`, 0486's path): nothing is minted or
  burnt. Proof 291 reads her ledger row and the city's row for the same figure.
- **She can always trade again.** The loss is taken from her purse at arrival, never from her hold, and never more than the purse
  holds. Proof 291 plays one ship with a purse of 0 and Push on lost: nothing is taken, her cargo is whole, she sells it.

## The simulation

`world.best_sales` for the counts she can load, every harbour 3 to 14 minutes away quoted for the lot, the best coin a second; bought,
sailed (`voyage.depart`, `voyage.settle`) and sold (`cmd.do_sell`) through the game's own doors, on the local world with production's
switches lit, one company with one Barca and 41,600 coins, from Lisbon, Amsterdam and Marseille. Storms were laid over the recorded
trips afterwards (expected value, and 4,000 random weeks for the spread), with the loss cut to her purse as the settle cuts it.
The local world has no other trader moving prices and no price recovery, so a run ends when its corner is sold out (26, 29 and 67
trips). 122 trips in all, 67 of them 3 to 14 minutes long.

A trip: cargo at cost 48,400 on average; profit 8.7% of the cargo's cost (quartiles 2.7 / 7.1 / 10.4%). Levels sailed: 23 / 62 / 37.

Loss as a share of trading profit (all 122 trips; the 67 short trips alone are within 0.4 of each figure):

| chance / stake | storms in 122 trips | always Shelter | always Push on | lower average loss | 10th..90th week | worst single loss |
|---|---|---|---|---|---|---|
| before (0.35 x 0.40 storms, 10%, trips over 10 min) | 9.0 | 1.6% | 1.6% | 1.6% | 0.7..2.4% | 16,000 |
| the design (0.20, 30%) | 20.8 | 10.4% | 8.5% | 9.5% | 6.1..13.2% | 37,400 |
| 0.15, 30% | 17.0 | 8.4% | 6.7% | 7.6% | 4.6..11.0% | 37,400 |
| 0.10, 30% | 11.3 | 5.6% | 4.5% | 5.0% | 2.5..7.8% | 37,400 |
| **0.15, 20% (chosen)** | 17.0 | 5.8% | 4.9% | 5.3% | 3.2..7.8% | 25,000 |
| 0.12, 20% | 13.6 | 4.6% | 3.9% | 4.3% | 2.3..6.5% | 25,000 |
| 0.10, 20% | 11.3 | 3.9% | 3.2% | 3.6% | 1.9..5.6% | 25,000 |

Chosen: a storm on 1 trip in 7, played for a fifth of the cargo. Shelter costs 4% of the cargo (about half a trip's profit); Push on
risks 16% (about two trips' profit). A week costs 5 to 6% of profit whichever way she answers.

"Always Push on" comes out a little under "the lower average loss" because the loss is cut to her purse: 35 of the 122 trips sailed
with less coin than a lost Push on would take. A company that spends every coin on cargo is not charged what she does not have.
That is the rule that keeps the poorest company trading; it also means a full hold bought with the last coin is safe from a storm.
Not changed here; see Risks.

## Knobs (old to new)

| knob | old | new |
|---|---|---|
| `sea_choices_trip_min_s` | 600 | 120 |
| `sea_choices_appear_at` | 0.25 | 0 |
| `sea_choices_chance` | 0.35 | 0.15 |
| `sea_choices_stake_pct` | 0.10 | 0.20 |
| `sea_choices_stake_max` | 20,000 | 100,000 |
| `sea_choices_stake_min` | 200 | 200 (a cargo under it now meets no storm; it used to be played for 200) |
| `sea_choices_storm_only` | new | true |
| `sea_choices_after_sales` | new | 6 |
| the table: Shelter | −0.25 of the stake | −0.20 |
| the table: Push on holds at | 0.90 − 0.08 x piracy figure | 0.89 − 0.07 x level |

## Fleets on Repeat, and fleet jobs

`cmd.sea_order` prices nothing: it keeps the fleet's answer, and the answer takes hold at her next departure. Every departure of a
company goes through `voyage.depart` and it alone plans an event (proof 291 reads the catalog for any other door: none). So a fleet
on Repeat or on a job meets the same storm, played for the cargo aboard as she leaves, answered by her standing answer; nobody is
shown a sheet for it, and the row at sea is where she sees it. `public.run_need` (0502, a job's purse test) already reserves the
storm's sure coin from the same table, so that reserve follows the new figures (4% of the run's cargo, was 2.5%) where
`run_guard_enabled` is lit.

## Proofs and checks

- The migration's own probe (rolled back): no storm before her sales; the sheet's storm options are the event's to the byte; the
  event takes her standing answer, is served open, a press at sea changes it; her arrival settles it; the coin is on her fleet and
  in her next sale's trip figure; an empty hold meets nothing.
- Proof 291 (seven markers): shown is settled at 14 harbours of three water levels and three cargoes; Push on held 0.824 / 0.756 /
  0.687 / 0.611 / 0.546 of 2,000 voyages against 0.82 / 0.75 / 0.68 / 0.61 / 0.54 shown; the default; the first sales; the poorest
  company; the trip figure and the week's profit; one kind.
- Proofs 258 and 189 state 0554's and 0486's laws under the new rules (258: an answered event is served open; the read's new argument).
- `tests/storm.ahead.spec.ts` at 390 and 1280: the Send line, a press that moves nothing, the row at sea on Fleets and HQ with the
  sheet's own figures, a press at sea, the arrival card, and Earned equal to the card's Profit.

## Prod

Before: `scripts/ops/harness/storm-ahead/before-0597.sql`. After (at +1 and +30 minutes, and the next day):
`after-check-0597.sql`. Rollback: `rollback-0597.md` (quick: `sea_choices_enabled` false).
Both switches are lit on production, so a storm is live for every company past her sixth sale from the push. The client should be
merged right after it: until then a storm is answered by Shelter and told only on the arrival card.

## Risks

- **A full hold bought with the last coin is safe from a storm** (the purse cut, above). Closing it means owing the loss to the next
  sale; that is a change to the sale's money path and wants its own slice.
- **The sheet shows the full coin**, not the coin cut to her purse. The arrival card shows what was taken.
- **The Send line shows her next trip.** A route of several stops meets a storm a leg at most; each later leg's storm is shown on
  her row at sea with its own figures.
- **One open storm a company** (0486's rule, kept): with two fleets at sea the second meets none while the first's is open.
- **The margin was measured on one Barca in a world with no other trader.** Read `sea_money` in the after-check against the week's
  Earned after two days; `sea_choices_chance` is the knob to move first.
