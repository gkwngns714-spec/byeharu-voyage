# 2026-12-11: the squares are the one rule (0573, dark: `map_squares_on`)

Owner row 413, remaster plan section 5 (R0b). 0570 made the squares and asked them at the door, the passages and the quiet harbours, and named
what it did not ask (`docs/dev-log/2026-12-11-map-squares.md`, "Not done here"). This slice asks them everywhere else the rung was asked.
Prod head 0572.

## What

- One comparison point: `public.square_shut` (0570). Asked through `public.square_refusal` (0570, the one refusal) and three new readers:
  `public.harbour_square(port)`, `public.port_square_refusal(player, port)`, `public.leg_squares(from, to)`.
- Lit, a harbour in a closed square:
  - can't be sailed to, and a course can't cross a closed square (0570's door, unchanged);
  - can't be traded at: `cmd.do_buy`, `cmd.do_sell`, `public.storage_sale_for` (Storage sale) refuse E_SEA_CLOSED;
  - can't hold a new HQ: `public.hq_open_refusal`;
  - can't be planned to or through: `public.sea_routes` (the goods board's and Best sales' sea tags) tags a route by the first closed square
    its legs touch (`public.leg_squares`: the harbour left, the stored course, the harbour made for); `world.route_legs` already asked the door.
  - `public.company_bring_home` treats a capital in a closed square as outside.
- The rung retired as a judge: lit, `public.sea_open_rung` answers null (0570), so every reader of `seas_open_rung` compares nothing; dark it
  judges as today. The rollback is the switch. Dropping the knob and its readers waits until the owner lights the squares.
- Client: `SmallPaperChart` (the Bill's small chart) gets `squares` from its caller, is moved inside the open squares' box (`src/chart/paperSheet.ts`;
  never shrunk, so no harbour is cut off), and paints closed squares dark with their lock (`SquaresLayer`).

## Prod before (read only, head 0572; `scripts/ops/harness/map-squares/closed-squares.sql`)

One company in a closed square: "123123", a company of Japan. Its fleet Gaivota is docked at Sakai (N30E135, "Japan, Pacific side"), and its
capital and HQ 1 are at Sakai too. No company fleet is sailing to or from a closed square. Not moved (the owner: a fresh world on launch day).

## Measured locally (PGlite, chain at 0573, proof 275)

- Self-assert: seven hunks, each found once and reversible; the dark answers did not change; 0.7 s.
- Sea tags for a route from Lisbon to every harbour (about 250 routes): 54 ms dark, 197 ms lit (163 refused by a square). Each leg's course is
  walked only when both its harbours are in open squares.
- One goods board: 437 ms dark, 490 ms lit.
- Proofs 273, 97, 257, 247, 262 and 232 still pass with 0573 applied.

## Not done here (stated)

- `world.sea_conditions` (the Codex sea list) still lists zones; lit, the rung marks no zone "closed for now", and the squares are shown on
  the chart instead (`world.snapshot().map_squares`).
- A route save or planned leg sent with no course is checked against its destination square only. A SAIL always carries a course, so the
  door checks every square it passes through.
- Other harbour actions (haggling, the shipyard, hiring) are not refused in a closed square. Only Gaivota can be in one.
