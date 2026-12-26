# The price she sees is the price she gets (client only)

Owner 2026-12-27: "make this game a game". The playtest and the economy measurement agree that choosing cargo is the real
decision, and that the screen misled it: Trade printed the price of ONE unit while a whole hold moves it (blades listed
Buy 138 / Sell 153 were bought at 151 on average and sold at 141).

## What production already showed
- Trade's rows and the good's tray: the price of one unit, each side.
- The good's Prices table (`world.good_prices`, seen prices lit): Buy and Sell of one unit at every city she knows a price of.
- Where she lies, the Sell bill and the basket's Cost are the dry run's own totals (always right), but no figure a unit.
- The Send tray's Planned already used `world.sale_totals` (0589) for the sales of a plan.

## What is new (facts only: nothing is sorted, marked or recommended; owner row 411)
| Where | What |
|---|---|
| Buy, the good's tray (and HQ's basket sheet) | beside the line's cost, "151 each": the dry run's cost over its count |
| Buy, the good's row | the same figure, only where it is another figure than the listed price of one |
| Prices table | a column "Sell ×N": what each unit of a lot of N sells for at every city with a sell price; the city pressed says the lot in all and each |
| Trade, Sell, a city she does not lie in | each good of her hold: the lot in all and each, on its row and in its tray ("Sell ×60") |

N is what she carries of the good; else the count in her basket; else a whole hold of it (her holds less her stores, over the
good's tons a unit).

## The server read
None is new. `world.sale_totals(fleet, sales)` (0589, STABLE) answers a sale of any good, held or not, for a fleet of hers:
in her light `world.quote`'s total (the figure the sale pays now), for a city her fleets saw that seen price walked down the
week's fall, and nothing for a city she has not seen. So the "seen prices" rule is the server's. Dark (`price_fall_enabled`
false) it answers `{on: false}` and none of the lot figures is drawn; production has it lit.

Load: asked on demand only (`useLotSales`, src/live/useWeek.ts): when the Prices table opens, or her hold is read at another
city; once the asked sales have stood still (200 ms), again only when her fleet's version moves, never on the world's beat.
24 sales a call (the server's limit), so a table of 60 cities is 3 calls. Measured in 0589: a sale quote 0.39 ms lit.

## Worked (the local world with production's switches: seen prices, the week's list, the fall at half share 1)
- 160 woollen cloth at Lisbon: listed Buy 73.5, the tray says 73.5 each, cost 11,760; her purse moves by 11,760.
- The same 160 in the Prices table before buying: Wellington lists Sell 233 and says 223 each for the lot; Lisbon 10,853 in
  all, 67.8 each.
- 60 cardamom aboard: Lisbon lists 1,311, the table says 1,310 each (78,629), and the Sell bill's line is 78,629.
  Setubal lists 1,114; Trade's Sell there says 66,705, 1,112 each.

## Proof
`tests/trade.honestPrices.spec.ts` (390 and 1280): the table's lot where she lies is the Sell bill's line to the coin; a
lot's figure a unit is never over the price of one; the rows keep their order and nothing is marked best; the basket's
"each" times the count is the cost, and the purse moves by it.
