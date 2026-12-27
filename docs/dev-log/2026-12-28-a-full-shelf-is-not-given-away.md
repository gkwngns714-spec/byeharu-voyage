# 2026-12-28: a full shelf is not given away (migration 0611, proof 305)

**State: built, not deployed, not merged. Nothing moves before the week's turn of Monday 4 January 00:00 Korean time.**

## The finding

A second play-test met harbours a minute apart listing a good at 2 times (quicksilver 894 against 1,790; felt hats 260 against 550) and
20,000 coins grew to 265,000 in 90 minutes. The chain's world with nobody trading does not draw such gaps (225 one-minute pairs:
median 1.09, the widest 1.3 to 1.5 in four of five seeded weeks). Production does (read once by the lead,
`scripts/ops/harness/money-pace/prod-gaps.sql`): of 225 pairs 38 at 1.5 or more, 18 at 2 or more, the widest 6.65 (port wine 10.8 in
Cadiz, 71.7 in Sanlucar).

**Why.** The buy rows of the widest pairs are home shelves holding 8 to 144 times their depth (port wine at Cadiz: depth 1,308, about
142,000 units). Three writers add to a shelf (a sale at the quay, pirates' stowed loot, a round's spoils). The day's restock stops at
the depth. Nothing lowered a shelf that stood over it (`public.depth_stock`, 0263). So what is sold into a home shelf stayed for
ever, and its price fell to the band's floor (0.35 of base) less the glut (up to 0.3): a quarter of base. **Who sells there was not
established** (it needs the houses' planner or a ledger read; not done).

## What 0611 does, at the week's turn only

| Knob (new) | Value | Rule | Back |
|---|---|---|---|
| `week_shelf_over` | 2 | a market shelf over 2 times its depth is emptied to 2 times, in the turn's own write of the row, before its price is listed | `update public.world_config set value = '0'::jsonb where key = 'week_shelf_over';` |
| `week_list_floor` | 0.65 | a row is listed no lower than 0.65 of its own value (base x haul) | `update public.world_config set value = '0'::jsonb where key = 'week_list_floor';` |

- Both are read by `public.week_turn` alone (six hunks; `public.week_shelf`, `public.week_list_mid`, `public.week_list_floor`). No
  reader of a price, no sale and no job reads them, so **the standing week's list, every quote and every sale are the same to the
  coin until the turn**: the file's self-assert holds every listed price and every stock unmoved, and proof 305 `FS_STANDS` asks the
  turn inside the week (it answers nothing; the list, the stocks and a 100-unit quote are as they were).
- `price_band_lo` was not used: it is read live by every reader of the hidden price, and it sits before the glut.
- **0263's reason stands.** 0263 keeps an overfull shelf when a city's DEPTH is re-set by investment: a re-set must not make or
  destroy goods. `public.depth_stock` is not cut. This is a second, stated event: once a week the market's own surplus over twice
  its depth spoils. Coin is not touched. Only `public.port_goods.stock` is written: proof 305 `FS_OWN` holds a company's hold, her
  Storage and every fleet's cargo to the byte across the turn.
- **Both are needed.** A shelf emptied to 2 times its depth with the glut at its most still lists at 0.42 of base (proof 305: port
  wine at Cadiz hidden 18.51, floor 28.60, base 44): against Sanlucar's 71.7 that is 3.9 times. The floor makes it 2.5. The emptying
  alone does not bring the gaps to 2.5; the floor alone would pay sellers for filling a shelf for ever.
- **A seller into a full shelf still earns clearly less**: 10 port wine quote 274 at the floored Cadiz against 374 at Sanlucar.

## Sizing, on production's 25 widest pairs (arithmetic on the lead's read; the sell rows left as they are)

6.65 -> 2.51, 5.87 -> 2.28, 5.61 -> 2.18, 5.29 -> 2.00, 3.20 -> 1.22, 3.12 -> 2.11, 3.10 -> 1.77, 3.09 -> 1.68, 3.05 -> 1.15.
A find of 1.5 to 2.5 times stays in a few places; 3 to 6 times goes. **The after-figure for all 225 pairs was not computed**: the
read holds the 25 widest only, and what the houses do to the sell rows in a week cannot be played here.

## A new player's purse on production-like shelves

`play.mjs --terms=<the lead's prod-gaps.json> --week=N --floor=0|0.65`: the 25 pairs' rows are given production's stock (as a
multiple of depth), glut and drift (held to this world's limits) before the list is taken; every other row's drift is drawn afresh
by the week's seed. 4 weeks x Lisbon, Seville, Amsterdam; one Barca, 40,000, no square bought; guided 12 runs, ordinary 36.

| | | 30 min | 60 min | 90 min | 2 h |
|---|---|---|---|---|---|
| guided, lowest / typical / highest | before | 68,168 / 199,818 / 932,337 | 79,744 / 398,477 / 2,111,737 | 84,429 / 417,661 / 2,428,878 | 114,871 / 603,959 / 3,044,327 |
| | after | 68,518 / 95,092 / 178,725 | 96,097 / 181,142 / 325,938 | 101,506 / 185,204 / 602,315 | 122,342 / 213,457 / 890,779 |
| ordinary, lowest / typical / highest | before | 46,159 / 205,624 / 606,814 | 51,592 / 296,310 / 998,018 | 58,527 / 308,130 / 999,702 | 63,343 / 341,475 / 1,014,781 |
| | after | 46,252 / 67,525 / 102,618 | 51,568 / 85,942 / 142,376 | 58,527 / 98,091 / 187,852 | 74,872 / 119,251 / 227,570 |

- Best single trip: typical 213,092 before, 43,343 after (guided); 206,084 and 22,389 (ordinary). A find is still worth several plain
  trips (a plain trip is 2,000 to 8,000).
- Against the squares: after, the first (50,000) is earned in about 30 minutes by a typical guided player and inside 90 minutes by an ordinary one; the second (200,000) is a second
  session for an ordinary player and about an hour for a guided one. Before, a guided Spanish company passed 2,000,000 in 90 minutes.
- **Spain stays rich**: guided from Seville 537,991 to 602,315 at 90 minutes after (1,773,458 to 2,428,878 before). Cadiz's
  quicksilver shelf is 8,719 deep, so 0596's fall is slow there and a dear good compounds a purse even at a gap of 1.2.
- The first 20 minutes: the lowest purse at 15 minutes is 49,451 after against 51,495 before; the first cargo's lowest gain is the
  same (1,529). The windfalls shrink (first cargo at most 7,261, was 50,651): that is the change.
- No run of any week had nothing worth sailing for (the lowest purse still grew every half hour).

## Four turns

Proof 305 `FS_FOUR`: the shelf filled to 100 times its depth before turns 2, 3 and 4 is emptied to 2 times each time; a fifth turn
with no shelf over the multiple moves no stock. Whether production's houses fill the shelves again within a week cannot be shown
here (no houses trade in the chain's world). `scripts/ops/harness/money-pace/prod-shelves.sql` (read only, one scan of the market
rows, 15 s limit) counts the shelves over 2, 5 and 20 times their depth, the rows under the floor, and the merchants' count and coin:
run it before the turn, after it and a week on.

## Load

No table, no index, no cron job, nothing between turns. The turn's one UPDATE of the list writes one more column of the same rows.
`live-like.mjs 0611`: 301 ms with its self-test.

## Not shown, and risks

- **The houses.** A floored row costs a house more to buy at a home that was full, and a house selling into a full shelf is paid
  0.65 of value where it was paid a quarter: less reason to stop unloading there than before, more than nothing (it still pays a
  quarter less than a city that is not full). The weekly emptying is what keeps the pile from growing. Their trade was not played.
- **Long trips.** The floor lifts only rows under 0.65 of their value; a far city's haul is inside the value, so a long haul's
  premium is not cut. In the chain's tidy world the turn lifted 661 of 159,766 rows. Not played on production-like far rows.
- **Goods destroyed.** About 140,000 units of port wine at Cadiz alone will spoil at the first turn. Nobody owns them.
- The play's weeks differ by drift only; the 25 seeded pairs are the same in each. Wants, a second fleet and Repeat were not played.
- The local tick fails on a row with glut over 0 and a long gap since its last step (a numeric underflow in the chain's own decay);
  the play stamps the seeded rows to avoid it. Not seen on production, not mended here.
