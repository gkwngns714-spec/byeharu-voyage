# 2026-12-21: a company opens the next map square for coins (migration 0587)

The owner, the day before launch ("do all the recommendations", decision 2): after the second ship there is nothing to buy, and a
closed map square says nothing and takes no press. The fix is the remaster plan's slice R3
(`docs/design/remaster-2026-12-11/PLAN.md` lines 54 and 64): each closed square shows its price, and opening it is a moment.
Trading level is hidden at launch, so a square costs coins only.

## What was true before
- `public.map_squares.open` is the WORLD's: the owner's hand, one answer for every company (`public.square_shut(id)`, 0570).
  Production, read only, 2026-12-21: head 0585, `map_squares_on` true, 288 squares, 15 open.
- The Map drew a closed square dark with a lock and "Closed". A press there only dismissed what was open.

## What was built
- **Opening is per company.** `public.company_squares` (one row a square a company opened, with the price paid). The world's squares
  are not moved; hers are added to them, for her alone.
- **One test for a company:** `public.square_shut_for(player, id)` = shut for the world and not opened by her. A merchant, or nobody,
  holds no row, so they get the world's answer. Every place that judged a company by the world's test now asks this one:
  `public.square_refusal` (the door, a trade, a storage sale, an HQ, a change of country, the route tags), `voyage.reach_passage`,
  `public.leg_squares` (re-made with the company), `public.company_bring_home`, `public.company_unstick`.
- **A square is sold only when it shares a side with one open to her** (`public.square_touches_open`; a corner is not a side).
- **The price is a ladder in one knob:** `world_config.square_prices` = `[50000, 100000, 200000, 400000, 800000]`. The Nth square a
  company opens costs the Nth figure; past the end, the last figure.
- **The door:** `cmd.open_square(square)`. It locks her company row, asks the one judgement (`public.square_open_refusal`), writes one
  event `SQUARE_OPENED`, pays the price to her home city's purse (`public.pay_city`, ledger kind `SQUARE`: coin moved, none made or
  removed), and writes one row. All or nothing.
- **Two reads:** `world.my_squares()` (her chart, in the snapshot's shape, with her next price and the squares for sale) and
  `world.square_offer(square)` (the price, the harbours in it, how many a ship could sail to at once, and the door's own reason when
  she cannot).
- **Client:** her chart is read when the game opens and kept in the world store (`mySquares`); every map reads it through the one
  hook (`src/live/useMapSquares.ts`). A square for sale is drawn lighter with a brass edge and says "Open 50,000". A press on any
  closed square opens its tray (`src/features/map/SquareTray.tsx`): ports, price, Open; Open asks once more (Pay / Cancel). After Pay
  the dark lifts off the square once and the tray says it is open. A square she cannot open says why in plain words and has no Open.
  The words of a closed square now stand in the middle of the part of it that is on the glass (they stood on the glass's edge).

## Decided by default
- **Per company, not for the world.** The plan says the map is the goal, and a goal is a player's own. Opening for the world would let
  one player pay for everybody.
- **The ladder.** A new company has 40,000 and a second fleet costs 25,000. The first square is 50,000: a few days' trading after the
  second fleet. Each later square doubles. This is an estimate from those two figures, not a measurement of what a day earns: the
  new sell-price rule was not live when this was written. The owner changes one knob to move it.
- **The price is by count, not by square.** Every square for sale costs her next figure.
- **The coin goes to her home city's purse**, as an HQ's does. It counts as that city's income.
- **A square with no way in is still sold** (it is a step to the next one). The offer says "No sea route yet" for it.
- **Not changed:** the quiet harbours (0558: merchants whose home is in a square shut to the world still rest; prices there move by
  the drift table), the week's news (told of harbours in the world's open squares only), the snapshot's squares, the founding.

## Measured (local world, 2026-12-21)
- With one square opened, a stored course reaches: N15W030 (Las Palmas, Tenerife, Saint-Louis), N30W045 (Flores), N60E045
  (Pustozersk). No course reaches the Red Sea square (N15E030: Suez, Jeddah, Suakin, Massawa), Basra's (N30E045) or Longyearbyen's
  (N75E015) without more squares: their courses cross 17, 17 and 2 other shut squares. The offer says so before she pays.
- `world.my_squares()`: 88 ms at most over ten companies in the in-browser database. `world.square_offer`: 5 to 320 ms a square.
- The migration's self-assert: 4.2 s. Proof 281: seven markers (after the review).

## Review, 2026-12-21: a square she could not use is not sold
Found on the local world: with the squares lit, `public.sea_gate` goes on to ask the sea's level after the squares, even with
`sea_conditions_bite` false (`public.seas_judged` is true while the squares are lit, and `public.sea_refusal` then compares the title).
A new company (title 1) with the Canaries' square hers is refused at Tenerife: "Macaronesia and the Canary Current closed. Title 1 / 2".
Levels are hidden at launch. As first built, she could pay 50,000 for that square and be refused at each of its three harbours.

For a new company (every founding country starts at Lisbon in the local world), 16 squares touched her map. Five hold harbours and
every harbour of them lies in a sea shut to her: N15W030 (Las Palmas, Saint-Louis, Tenerife), N30W045 (Flores), N15E030 (Jeddah,
Massawa, Suakin, Suez), N30E045 (Basra), N75E015 (Longyearbyen).

The fix, one rule: `public.square_barred(player, square)` is true when a square holds harbours and every one lies in a sea shut to
her. The seas shut to her are `public.company_seas_shut(player)`: a sea shut to every fleet of hers by `public.sea_closed` (0510, the
door's own answer a sea). `public.square_open_refusal` refuses `E_SQUARE_NO_PORT` ("No port in ... is open to your company yet.")
before it reads her purse, `world.my_squares` does not mark such a square for sale, and `public.square_reach` counts only harbours in
a sea open to her. No zone, knob, switch or level rule was changed.

**What is left for a new company, said plainly:** 11 squares are for sale, and ONE of them holds a harbour: N60E045, Barents Sea
(Pustozersk, 2,975 nm from Lisbon by the harbours OPO and TOR). The other ten hold no harbour (steps outward: four of the Arctic, two
named Land, the Western Ocean, Iceland and Greenland waters, the empty square south of Lisbon). The Canaries and the Azores' Flores
open to her at title 2. Whether that is a goal worth 50,000 at launch is the owner's or the lead's to decide (the lever is the
level a sea asks, `sea_zones.title_min`, or the squares the world opens; neither was touched).

Decided by default in the review:
- A square with harbours she cannot enter is REFUSED, not sold with a warning. A square with no harbour is still sold.
- A square with harbours in an open sea but no course yet (another shut square on the way) is still sold; the tray says "No sea
  route yet" before she pays.
- A company closed and founded again starts with no squares and the first price (the new company is a new row; the old rows stay
  with the closed one, nothing is refunded). Checked on the local world.
- The coin counts as her home city's profit (`public.flow_is_profit('SQUARE')` is true, as for fleet room; an HQ's coin does not).
  Left as first built.

Measured on the local world (in-browser database): `voyage.reach_passage` 98 ms a call with the company's test, 104 ms with the
world's put back; `public.sea_routes` to all 254 harbours 255 ms and 256 ms. `world.my_squares` 145 ms, `world.square_offer` 57 ms,
`public.square_open_refusal` 26 ms. Not measured on production.

## Proofs
- The migration's own probe (rolled back): the answers of a company that opened nothing are the same before and after, the squares
  lit (route tags to every harbour, passages, HQ refusal at every harbour, the refusal of every square, the door, the move home, the
  repair); then two companies and a merchant at Lisbon.
- `scripts/db/proofs/281_a_company_opens_the_next_square.sql`: ten companies, seven markers (SQ_PORT_OPEN reads the seas as they stand
  and asks the door itself; SQ_LADDER_PAID also lights the city purses for one opening).
- `tests/map.openSquare.spec.ts`: the running game at 390 and 1440.
- Production, read only: `scripts/ops/harness/open-squares/prod-check-0587.sql` (before and after), `opened.sql` (what was sold).

## Rollback
Quick: `revoke execute on function cmd.open_square(text) from authenticated` (nothing more is sold; what is opened stays). Full: a
forward migration reversing the hunks, re-creating `public.leg_squares(uuid, uuid)` and dropping the eleven functions, the table, the
knob and the word.
