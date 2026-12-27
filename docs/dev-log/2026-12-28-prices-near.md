# Prices are near (client only)

The play-test of 2026-12-28 (`~/dev/playtest2-shots/steplog.txt`): a newcomer needed 26 minutes to find the Prices table
(Trade, the good's name, Prices: three presses, nothing pointed at it), and finding it was one of the best moments of the
session. Until then Trade's Sell said only "No cargo", a job's sheet did not say where its good is sold, and Send priced
only goods already in the plan (about 25 presses to price 10 goods).

## What is new
| Where | What |
|---|---|
| Trade, Buy and Sell, every good | one Prices press beside the row (`row-prices`), 44 px at the least each way. It opens the good's Prices table |
| Trade, Buy, where she lies | one line under each good: "Tangier pays 97.8 · 6m", or "No buyer you know". The line holds its place from the first frame, so the read that fills it moves no row |
| Trade, Sell, no cargo | "No cargo. See what this city sells." and one press, Buy |
| A job's sheet | "Sold in  Setubal · Buy 480 · 1m" with the Prices press on the line; "No city you know" when none she knows sells it |
| Cargo, By place and By good | the same press on every good; the good panel's own Prices face has a press to the table too |
| Send, a stop's buy lines | the same press; at the city she lies in the same line under the good |
| Quest "Read the prices" | Show me rings the Prices press of Trade's first good |

One component draws the press everywhere (`src/live/prices/PricesCell.tsx`): one word, one size, never disabled, never changed by a read. It stands BESIDE the row's own press and
shares no pixel with it, the tick or Add. The table is a layer (the existing `PricesPanel`): Back closes it and the screen
under it is as it was, a basket and an unfinished Send plan included.

## Which city a row names (`src/domain/market/nearPrice.ts`, pure)
The row's city is a row of the Prices table itself (`world.good_prices`, 0563), so the row and the table cannot disagree.
A city may be named only when:
- she knows its price this week: it is in her light (the listed price now), or a fleet of hers saw it since the week's list turned;
- it lies in an open square of her chart (the served squares);
- the read names a time to it (a stored course reaches it for a fleet of hers that can sail now).
What a city refuses for its culture has no price in the read at all. Of those: where it SELLS is the city that pays most a
unit, never the one she buys at (of two that pay the same, the nearer); where it is SOLD is the nearest seller.

It is a fact, not an answer: the listed price of ONE unit and how far. No profit is worked out, nothing is sorted or marked
by it, and there is no "best run". What a whole hold fetches is still the table's lot column and Send's Planned.

## The server read
None is new and none is changed. A list asks `world.good_prices` once a good, and keeps each answer under the Prices
table's own key, so the table of a good whose row was drawn opens without asking again.

What that costs: the read was estimated near 40 ms (under 90 ms) on production in 0563's dev log. A city sells four to ten
goods, so opening Buy where she lies is four to ten such reads. They are held down like this
(`src/live/prices/useNearPrices.ts`):
- one after another, never side by side (one connection, no burst);
- only on the Buy face of the city she lies in, and on a Send stop at that city; another city's board and a fleet at sea ask nothing;
- never on the world's beat: when the list opens or its goods change, and kept a minute (a visit back inside the minute asks nothing);
- at most 16 goods a list.

NOT MEASURED on production (this slice read nothing there). If the gate shows it, the cure is one read for a whole list:
`world.near_sales(p_fleet uuid, p_port uuid)` returning, for each good the port offers, the one row `nearPrice.ts` would
pick (the body of `world.good_prices` with the good as a join instead of an argument, so `price_light` and `reach_from` run
once, not once a good). That is a migration (0612, proof 306); the client change is `useNearPrices` alone.

## Not exact
- "May sail to now" is: an open square of her chart, and a stored course with a time. A leg the server's judge would still
  refuse (her navigation's reach, a sea shut to her nation, her stores) can be named; the Send tray is the authority.
- How far is the table's own figure: the least real seconds at her speed now, without the stay in port or a resupply call.
- The price is one unit's listed price; a hold moves it.
- A row's city is as fresh as its read: asked when the list opens, not again after a sale of hers until she comes back to it.
- On another city's board, and at a later Send stop, no city is named (how far would be measured from her fleet, not from there).

## Proof
`tests/prices.near.spec.ts`, at 390x844 and 1440x900, on a world lit as production with a job posted for a good a near
city sells: the rule (pure); the press on Sell, Buy, the job's sheet, Cargo (both faces) and Send: its size, that it lies
over no other press, that it is never disabled; that the figure a row names is the table's own figure for that city, that
the city is not where she lies, and that no profit or "best" stands on the board; Back keeps the face, the city, the basket,
the job's sheet and the Send plan with its purchase; the empty Sell line and its press.

## How to undo
Revert the PR: no migration, no switch, no stored state. To take only the named city away and keep the press, stop
calling `useNearPrices` in `Trade.tsx` and `SendFaces.tsx` and pass no `near`: no line is drawn and nothing is asked.
