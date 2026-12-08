# 2026-12-08: a new company sails with her first cargo (0569, dark: `first_cargo_enabled`)

The gameplay plan of 2026-12-07, row "First cargo, not a quest" (`docs/design/gameplay-2026-12-07/systems-audit.md` change 2,
`player-run.md` problem 11). Prod head 0567; 0568 is PR #971 and deploys first. This file leans on nothing of 0568.

## Why

- 4 of 4 real sign-ups left before their first trade (purses still the 40,000 start).
- City requests: 3,124 expired, 1 taken. The first-voyage tutorial delivery pays the worst on screen (+2,000 for 41 minutes).
- The play test's first trade was the best moment of the game: one press, one minute, +3,002. So make it ready for her.

## What a new company gets (lit)

At the sign-up door (`cmd.found_house`), after the founding: one good of her founding city in her first ship's hold, bought there at the
city's price out of her 40,000 (`cmd.do_buy`, the same purchase every Buy press runs: the coin goes into the city's purse, none made or
lost). The good is the one whose best sale from there (`world.best_sales`, the figure Trade prints) pays most for half her purse, on a
trip of at most 3 real minutes. Her Trade then opens, once, on that good's best sale from her hold: the Sell face at the sale's city,
the good's bill, its one press "Sail & sell", its Prices press. One press sends her; she lands and the sale is made.

Measured in the local world (the shipped image with the switch lit; prices move with the clock, so the good varies):

| Run | Good | Units | Paid | Sale | Trip | Purse after the sale |
| --- | --- | --- | --- | --- | --- | --- |
| self-assert | Woollen Cloth | 206 | 15,331 | Setubal | 77 s | (est. +1,684) |
| proof 272 | Woollen Cloth | 206 | 15,331 | Setubal | 77 s | 41,692 |
| harness | Porcelain | 51 | 19,744 | Setubal | 60 s | (est. +1,674) |

## How it is built

| Part | Home |
| --- | --- |
| The switch and two knobs | `first_cargo_enabled` false, `first_cargo_purse_share` 0.5, `first_cargo_max_seconds` 180 |
| The pick | `public.first_cargo_pick(fleet)`: `world.best_sales` cut to paying, bought-here sales within the knob's seconds; most profit for the budget |
| The load | `public.first_cargo_load(player)`: once a company, her one docked fleet, `cmd.do_buy` in a savepoint; records `players.first_cargo` |
| The hook | `cmd.found_house` (one hunk); the local world's boot (`src/lib/db/localDb.ts`) calls the same load after its own founding |
| The read | `world.first_cargo()` (registered; `{on: false}` dark) |
| The client | `src/live/useFirstCargo.ts` (the read once a session; a device remembers it opened on it); Trade.tsx presses the good's `on_board` best sale as a place |

## Decided by default (the owner may reverse)

1. **A best sale, not a city request.** A request is delivered only from the city's Requests face (`cmd.fulfil`), not from Trade's
   Sell, so opening Trade on a request would lose its bonus or add presses. The best sale is the figure Trade already prints, and Sail &
   sell takes it in one press. Requests for the first cargo can be the next slice.
2. **Half her purse, a trip of at most 3 real minutes.** The first profit is quick and she keeps working coin. Both are knobs.
3. **No words** (owner row 311: no guide text yet): the hold, the bill and its figures say it.
4. **Only the sign-up door** (and the local world's boot). A merchant's founding, a restart and every probe that calls
   `public.new_house` directly get nothing, so no other migration's probe changes when the switch is lit.
5. **A refused buy never refuses the sign-up:** the buy runs in a savepoint; a refusal (or no paying sale) leaves her hold empty and her
   purse whole, and the record says why.

## Checks

- Migration self-assert (local, browser variant from the prefix cache): ok in 659 ms.
- Proof 272: six markers pass locally.
- Prod (read-only): gate green (beat 66 ms mean / 279 ms p95, 1,029 MB); `before-0569.sql`: head 0567, both hunk anchors once, the
  purses lit and the economy closed, 19 companies, 0 sign-ups in 7 days.
- tsc, eslint, build; the specs in the PR body.

## After the deploy, and after lighting

`scripts/ops/harness/first-cargo/after-check-0569.sql` at +1 minute after the push and at +1 / +30 minutes after lighting.
Rollback draft: `scripts/ops/harness/first-cargo/rollback-0569.md` (quick: the switch off; a cargo bought stays hers).
