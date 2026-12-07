# 2026-12-07: growth is a fast start (0556, owner row 403)

The owner chose "Growth = Fast start": second fleet room 20,000; a starter Barca for coin alone, about 25,000, launched with
crew; room steps 20k -> 150k -> 600k; share dividends halved. The play test behind it: `docs/design/gameplay-2026-12-07/player-run.md`
problem 4 ("The first goal, the second ship, is a trap") and `systems-audit.md` change 4 ("Growth is walled").

## Production, read only (2026-12-07, gate green: beat 243 ms, 1,014 MB, 0 sessions waiting on the disk)

`scripts/ops/harness/growth-fast/before-0556.sql`, head 0550:

| Knob | Value |
| --- | --- |
| `fleet_max` | 2 |
| `fleet_room_levels` | [3, 6] |
| `fleet_room_prices` | [60000, 1000000] |
| `fleet_hard_max` | 6 |
| `works_coupon_day` | 0.018 |
| `yard_order_enabled`, `dividend_hourly_enabled`, `fleet_room_bite`, `economy_closed` | true |

19 companies, **all 19 with one fleet**. Bought room: one company with one FLEET step, one with one SHIP step. One hull on order.

## How the room knobs combine (read in `public.fleet_room_caps`)

A company's fleets = `fleet_max` (2, free) + one for each Trading rung reached (`fleet_room_levels`) + the steps she bought
(`fleet_room_prices`, the next unbought one), never above `fleet_hard_max` (6).

- **The second fleet's room is free today and always was.** The play test read "Buy Fleets 60,000" as the second fleet's price; it
  was the price of the room past the free two and her rungs.
- With the owner's three prices: a new company's 20,000 buys room for a THIRD fleet. Past Trading 6 (two rungs) the steps are her
  fifth and sixth, and two steps reach the top of six, so 600,000 is sold only to a company under Trading 6.
- **Decided by default:** the free two and the rungs are not moved. Charging 20,000 for the second room would take a free room from
  every live company, the opposite of a fast start. It is one knob (`fleet_max`; merchants read it too, so it needs a players-only
  figure) and it is the owner's to ask for.

## Dividends

One knob sets the yield: `works_coupon_day`, the share of what a holder paid that a city owes her a real day
(`public.coupon_day_of`, times `public.influence_coupon_mult`), paid only from the city's own profit and surplus. 0.018 a day is
12.6 % a real week at the most (the owner's row says "about 9 %"; what holders were really paid was not read on production).
Halved: 0.009, 6.3 % a week at the most. It halves every holder's coupon, merchants' too (one rule); the coin stays in the city's purse.

## What 0556 does

At once:

- `fleet_room_prices` -> `[20000, 150000, 600000]`. The company that bought one step keeps it; her next is 150,000 (it was 1,000,000).
- `works_coupon_day` -> `0.009`, from the next day's coupon (00:37 UTC). What is already set aside is paid as it stands.

Dark (`starter_fleet_enabled` false; `starter_fleet_price` 25000; `starter_fleet_class` "barca"):

- `public.starter_fleet_card(player, port)`: the offer's one reading. Sold once a company (`players.starter_fleet_at`), while she
  keeps fewer than two fleets and has room for one more, at a harbour with a build yard.
- `cmd.buy_starter_fleet(port)` -> `public.starter_fleet_for`: 25,000 to that city (`public.pay_city`, kind BUILD: no coin is made);
  a new fleet docked there (`public.form_fleet`); the hull through the one ship insert (`public.commission_ship`, crewed and
  flagship: 8 crew for a Barca, the founding stores, never a Poor roll). The server names fleet and ship. No wait.
- `world.starter_fleet(port)`: the card for the caller.
- One hunk: `public.client_rpc_entry_points` gains the read and the door.

Decided by default: once a company; the price is whole coin to the city and no goods leave its market (as 0465's order); no
Shipbuilding level or Reputation for a hull she did not build.

## Measured locally (PGlite, the chain's world)

- 0556 applies in 138 ms; its probe: the three steps sold at 20,000, 150,000 and 600,000; a day's coupon on 1,000,000 was 18,000 and
  is 9,000; "Andorinha" at Lisbon for 25,000, a Barca with 8 crew, fit to sail; sold once.
- Proof 259: 9 of 9. Proofs 57 and 71 were written for two prices: each now sets the two it was written for, for its own
  transaction. Proofs 29, 110, 134, 159, 168, 171, 175, 198 pass unchanged.
- A founding purse is 40,000: with the switch lit a new company can buy her second fleet in her first minute and keep 15,000.
  0472 put a floor under the second hull's ORDER (52,000) to stop exactly that; the owner's decision of 2026-12-07 reverses it for
  this one fleet. The order and its floor are untouched.

## The client

`src/live/StarterFleet.tsx`: one row, "Second fleet · Barca · 8 crew · 25,000 · Buy", at the top of a city's Yard and on HQ's desk
under her fleets. Every figure and gate is the server's; dark or shut it draws nothing. Two presses buy (Buy, then Confirm), as the
Room card. After the buy: "Andorinha ready" in the same row, and the world is read again (two fleets, purse 15,000).
`tests/starter.fleet.spec.ts` plays it at 390 and 1280.

## Not done

- The goal card and the welcome card still count toward the second SHIP's Order ("Second ship · 40,000 / 52,000"). Once the switch
  is lit they should count toward the second fleet (25,000). A client-only follow-up.
- The 14 fixture companies, the tax, the quiet seas and the trip costs of row 403 are other builders' (0557-0559).
