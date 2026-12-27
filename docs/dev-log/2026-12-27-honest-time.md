# 2026-12-27: Honest time (migration 0606), one hold figure, the storm line in Send's foot

The three fixes written down in `2026-12-27-clear-words.md` (items 3, 5 and 6), made once Send's own slice (#1055) was on main.

## 1. Send's Time is for the load she carries

**The fault.** A trip planned at 47 minutes took 64. Send's Time is `world.route_legs`' `days`: the leg's miles at her speed as she
lies while she plans (0346). Her speed falls with her load (`voyage.ship_speed_of`: speed x (1 - `load_speed_penalty` 0.25 x fill)).
She planned with an empty hold and the plan bought a full one.

**One figure, not a spread.** The client knows her plan (what she carries into each stop); the server alone owns the speed rule. So
each leg is asked with `load`, the tons of goods the plan carries on it, and answers the days it will take. For such a leg the
server walks the trip as it sails it: her hulls stowed with that load (`world.trip_laden`, new), her casks topped up as `cmd.do_sail`
tops her, her speed as she then leaves (`world.trip_leg`, which is what `voyage.depart` freezes), the casks carried on to the next
leg. No rule is written twice and none is in the client. A spread was not needed.

**Also in the figure now:** the call at each harbour between her legs (`stop_s`, `world.trip_stop_seconds`: 60 s on production
while the economy is closed). `world.trip_cost` always counted it; Send did not.

**Outside it, as before:** the weather (0602 holds it to a quarter of a trip, on about 1 to 3.5 trips in 100), and the arrivals
beat (her landing is seen at the next read of the world, a few seconds).

**What leans on the time, and now gets the same one** (all read `route.served[k].days` in `src/app/SendBody.tsx`): the total Time;
each stop's days on its row; when she arrives at each stop, so `world.sale_totals`' `in_s` (the price at arrival, an event's hours,
a ship job's clock and so its bonus); the plan's wages (`legs`, handed to the sale's net); the storm line's "1 trip in N" (its
seconds). Repeat shows no time of its own in Send. Not changed: the Map's old route bar and the passage plans ask with no load and
read the old figure (they plan no buys); Trade's board already walked the cargo (`world.board_legs`, 0459).

**How the client asks.** `useRouteBuilder` keeps the loads the tray says (`setLoads`) and puts them in the one read it already
makes: no second read. An answer for the same stops at another load stands while the new one is on its way (`timed` false): Time
dims and Sail waits, as Planned does; nothing blinks out. The loads are said 300 ms after her plan rests.

### Measured

`scripts/db/proofs/300` on the local chain (a new company's Barca, Lisbon to Malaga, 377 miles, no weather):

| Hold | The old figure | Answered now | `cmd.do_sail` froze |
|---|---|---|---|
| 183 tons (full) | 1.05 days | 1.40 days | 1.40 days |
| empty | 1.05 days | 1.05 days | 1.05 days |
| out full, back empty (two legs) | | 1.39 and 1.04 days | |

On a served build, the local world lit like production, sailed for real (Lisbon to Porto, `tests/send.honestTime.spec.ts`):

| Plan | Shown | Sailed (Sail pressed to the arrival card) | The old figure would have shown |
|---|---|---|---|
| Lisbon to Porto, hold empty | 198 s | 205 s | 198 s |
| Porto to Lisbon, a whole hold bought in the plan, sent 10 s after she landed | 315 s | 324 s | 198 s |

The 7 to 9 s over are her landing being seen (the arrivals beat and the page's next read). The second row's 315 s is 248 s of sailing
laden and what was left of her minute in port.

**Her port time, still running.** The first run of the second row showed 266 s and took 324: she had landed ten seconds before and
could not leave for the rest of her minute (`ready_at`, the "Ready in 57s" on her card). Send now starts the plan's time, and each
stop's arrival, with what is left of it.

## 2. One hold figure

Send printed goods over the room goods can have (13 / 185); Fleets, Trade and Cargo print goods and stores over the whole hold
(17 / 189). Send now prints `formatOfTotal(figures.tuns + stores, fleetHoldTotal(fleet))`, `stores = fleetHoldTotal - capacity`.
`capacity` is still every room check in the file. Where the server gives her stores their own space the two were already one.

## 3. The storm line stands in Send's fixed foot

It was the last row of the scrolling list of stops: at 390 with two fleets and two stops, out of sight. It is in the tray's foot
now, over Time, Hold and Planned: one row with the word, how often and the two chips, and the sentence under it (room for two lines).

- **Nothing moves when it comes or goes.** Once the server has said storms can meet her, the room is held whatever her plan; a plan
  with nothing at risk says `Storm` / `Nothing at risk on this plan` in the same two rows. Measured: the status line and the figures
  stand at the same pixels with the buy undone and made again, at all three sizes.
- **A company storms cannot meet** (her first sales, or the part dark) is given no room.
- **A short glass** (under 800 px tall). Measured at 390 x 667 with both rows in the foot: 19 px left for the stops. So there the
  foot holds the first row alone (the word, how often, the chips) and the sentence stands under the stops, in the list.

| Glass | The stops' window | The storm line | The figures |
|---|---|---|---|
| 390 x 844 | 100 px | 592 to 676 | 682 to 722 |
| 390 x 667 | 59 px | 455 to 499 (the row with the chips) | 505 to 545 |
| 1440 x 900 | 260 px | 704 to 788 | 794 to 834 |

## The migration

`0606`: one function new (`world.trip_laden`, server only), two hunks in `world.route_legs`. No table, knob, job or beat step.
A leg asked with no `load` answers as before, to the digit. Its self-test loads a new company to a full hold, sends her through
`cmd.do_sail`, and holds the days frozen against the days answered. `scripts/ops/harness/live-like.mjs 0606`: 181 ms.

**Merchants' tick is untouched.** `world.route_legs` is a client read (null for a fleet that is not the caller's); the file asserts
that no function body calls it, and that the fingerprint of every other function of the four schemas is as it was.

## Not exact

- The answer is to a hundredth of a day (4.5 s) a leg, as before.
- A leg that begins at sea (she is under way) keeps the old figure, and the legs after it are walked from the casks she has now.
- The gate (`shut`, `via`, the stores a leg asks) still judges her as she lies; `cmd.do_sail`'s own gate is the last net.
- The first time the storm line is drawn in a session, it arrives once (nobody has asked yet whether storms can meet her).
- A plan whose buy the server later cuts (her coin, the day's limit) is timed for what the plan says until the cut is told.
- Not looked at on production: no read was made.

## Undo

Client: revert the PR's client files (the read is then asked with no load and answers the old figure). Server, forward: reverse the
two hunks (the file's own pre-image) and drop `world.trip_laden`. Nothing is stored.
