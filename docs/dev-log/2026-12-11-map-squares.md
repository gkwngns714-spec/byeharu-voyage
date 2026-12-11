# 2026-12-11: the map in squares (0570, dark: `map_squares_on`)

Owner row 413: "make the map into sections by rectangle or square, only open part at start (europe to middle east (UPPER))".
Remaster plan section 5, slice R0 (`docs/design/remaster-2026-12-11/PLAN.md`). Prod head 0569.

## What

- `public.map_squares`: the world in 15 x 15 degree squares, 288 rows. Id = the south-west corner (`N30W015`), name = the zone most of
  its water answers, `open` = the owner's. Open at the start: 30W..45E, 30N..75N (15 squares).
- One test, `public.square_shut(id)` (the switch and the row); one refusal, `public.square_refusal(player, squares)` (E_SEA_CLOSED
  "<name> is closed for now", the sea wall's shape plus `square` and `closed_for_now`).
- Lit, the rung of 0541 is not read (`public.sea_open_rung` answers null): the squares and the rung never judge together.
- Where the squares bite: the door (`public.sea_gate`: course and harbour, before any way home), the passages (`voyage.reach_passage`:
  a harbour in a shut square is never reached), the quiet harbours (`public.quiet_ports`), and the snapshot serves them
  (`world.snapshot().map_squares`, null dark).

## Prod before (read only, head 0569; `scripts/ops/harness/map-squares/`)

- Harbours that change when lit: open Angra, Ponta Delgada (Azores), Reykjavik; closed Pustozersk (52.6E). The levels still ask
  (Azores title 2, Reykjavik title 3), so a level-1 company is refused those by her level.
- Company fleets in or bound for a shut square: one, Gaivota (a company of Japan, docked at her capital Sakai). Not moved.

## Measured locally (PGlite, chain at 0570, proof 273)

- From Lisbon (level 1, prod switches): 88 harbours reached dark, 87 lit (lost Pustozersk, gained none).
- 4,564 stored courses; between two harbours of the open squares, 0 pass through a shut square.
- The door: Tenerife, Pustozersk and a course through 29N refused by their squares; Reykjavik refused by her level only.

## Not done here (stated)

- Route-planner and goods-board sea tags (`public.sea_routes`, `world.route_legs`, `world.good_board`) name zones only: a route through
  a shut square is refused at the door when it sails, not tagged before.
- A trade press at a harbour in a shut square is not refused (only Gaivota at Sakai can be in one).
- The rung (0541) is still in the chain, read only while the squares are dark; a later file drops it once the squares are lit.
