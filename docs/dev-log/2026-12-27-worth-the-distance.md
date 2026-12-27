# 2026-12-27: is sailing far worth it? (measured; no migration, nothing changed)

A newcomer's play-test: a 36-second hop earned about as much as an 8-minute run. The lead asked whether that is the rule, why, and
for the smallest change if it is. **Measured on the chain's world lit like production. Production was not read. Nothing was built:
no price setting that was tried meets the limits asked for (below).**

## How

`node scripts/ops/harness/worth-the-distance/distance.mjs`: 6 weeks' price lists (the market walked on a week and the list turned,
a fixed seed a week) x 5 start harbours (the capitals of Portugal, Spain, England, the Netherlands, France) x two fleets. For each
case the best trade of each sailing time, by the server's own figures: what she can buy (hold, stock, day's limit, purse), the
sale's day limit, `world.quote` both ways (so a big lot's fall is counted), the tax, and `public.job_trip`'s seconds and fees.
Holds 2 and 3 are the same lot sold again in the week. A minute is sailing plus 60 seconds in port. One way, no return cargo.

## Today (median of 30 cases)

| Fleet | Sailing time | Cases with a gain | Best per trip | That trip a minute | Hold 2 | Hold 3 | Gap (sell list / buy list) | Fees |
|---|---|---|---|---|---|---|---|---|
| one Barca, 40,000 | under 1 min | 24 of 30 | 3,580 | 2,573 | 2,790 | 1,264 | 1.22 | 8 |
| | 1 to 3 min | 18 of 30 | 5,065 | 1,461 | 2,719 | 1,206 | 1.24 | 8 |
| | 3 to 8 min | 30 | 7,782 | 1,173 | 5,331 | 3,769 | 1.31 | 8 |
| | 8 to 20 min | 30 | 9,828 | 649 | 8,545 | 6,339 | 1.36 | 24 |
| | over 20 min (about 63) | 30 | 14,740 | 239 | 12,069 | 9,657 | 1.53 | 88 |
| three Barcas, 400,000 | under 1 min | 24 of 30 | 17,745 | 9,679 | -16,377 | -39,120 | 1.18 | 24 |
| | 1 to 3 min | 18 of 30 | 2,872 | 845 | -15,864 | -37,495 | 1.24 | 24 |
| | 3 to 8 min | 30 | 6,581 | 992 | -39,366 | -90,229 | 1.27 | 24 |
| | 8 to 20 min | 30 | 23,977 | 1,815 | -49,658 | -132,687 | 1.34 | 72 |
| | over 20 min | 30 | 44,840 | 845 | -16,647 | -39,128 | 1.52 | 240 |

- **Per trip, the best trade already rises with distance**: for a newcomer 3 to 8 minutes pays 2.2 times a hop, 8 to 20 minutes
  2.7 times, over 20 minutes 4.1 times. The best coin a trip was a trip of over 20 minutes in 28 of 30 cases (29 for the big fleet).
  The play-tester's 8-minute run was not the best one on offer: on that count her case was one week's luck, not the rule.
- **Per minute, the short hop wins, and that is the rule**: the best coin a minute was a trip under 3 minutes in 24 of 30 cases for
  the newcomer and 21 of 30 for the big fleet. A hop pays 2,573 a minute, an 8 to 20 minute trip 649, an hour's trip 239.
- A second and third hop of the same good to the same city pay 2,790 and 1,264 (0596's fall); for three Barcas the second is a loss.
  So an active player cannot repeat one hop; she can take another good or city.

## Why

- A city's price is `world.mid_from_terms`: base x affinity x demand x (depth / stock) ^ 0.5 x (1 + drift) x (1 + season), held in
  a band, then x the haul x (1 - glut). The week's list is that figure at the turn. **Only the haul knows distance**, and it is
  `1 + 0.5 x (3 ^ ((nm / 14,500) ^ 2) - 1)` (0173, 0208, 0212): 1.0026 at 1,000 miles. It was shaped for oceans; inside the open
  map (Europe, trips up to about 4,000 miles) it is nothing.
- So the gap between two harbours comes from drift (held to plus or minus 20 %), stock, affinity and taste. None knows distance. A
  wider choice of harbours gives a longer trip a somewhat better pick (1.22 at a hop, 1.53 at an hour): that is all.
- The spread and the tax are shares of the trade, alike near and far. The fees are 8 to 240 coins a trip: nothing. The one cost that
  falls alike on a short and a long trip is the 60 seconds in port, and it is small beside a 50-second sail.

## What was tried, and why nothing was built

`--set=haul_curve:…` (the one term that knows distance; the hauls refilled from `world.haul_rows`, as 0212 did):

| haul_curve | Hop per trip | 3 to 8 min | 8 to 20 min | Over 20 min | Hop a minute | 8 to 20 a minute | Over 20 a minute |
|---|---|---|---|---|---|---|---|
| 2 (today) | 3,580 | 7,782 | 9,828 | 14,740 | 2,573 | 649 | 239 |
| 0.5 | 4,796 | 10,733 | 15,600 | 30,262 | 3,200 | 848 | 429 |
| 0.35 | 6,749 | 13,654 | 20,283 | 36,496 | 4,252 | 1,100 | 529 |

- A flatter curve does make a long trip win more clearly per trip (over 20 minutes: 4.1 times a hop today, 6.3 at 0.5).
- **It raises every band, the hop too**: best play (hops) earns 24 % more a minute at 0.5 and 65 % more at 0.35; an hour's trip
  doubles. The brief allows "a little". The big fleet's hop goes from 17,745 to 30,199 a trip.
- **It does not bring the minutes together**: a hop still pays 7 to 8 times an hour's trip per minute. No price gap can: a hop's
  whole turn is under 2 minutes, an hour's trip is 64, so equal coin a minute would need the far gap about 30 times the near one.
- It would also lift far prices across the closed world for the 870 houses (at 5,000 miles the haul goes from 1.07 to 1.45).

**What would bring the minutes together is time, not price** (arithmetic on the first table, not played): with 180 seconds in
port (`port_prep_seconds`, today 60) a hop pays about 930 a minute, a 3 to 8 minute trip 880, an 8 to 20 minute trip 540. That
costs every player two more minutes of waiting a call and cuts a hop player's coin an hour by about two thirds. It is the owner's
"less waiting" turned round, so it was not built. A softer form of the same idea: a ready time that grows with what was unloaded.

## Not shown

- Production's lists (its gaps near Lisbon are wider than the chain's). The shape (no term knows distance) is the code's, so it holds
  there; the sizes may differ.
- A round trip with a cargo back, a second fleet, Repeat, news events, ship jobs. Venice takes no new company, so France was played.
- Ordinary play: only the best trade of each band was measured.
