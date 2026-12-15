# 2026-12-15: one Send, on the Map (UX plan slice B3)

Plan: `docs/design/ux-review-2026-12-15/PLAN.md` sections 2, 3 and 11 (B3). Client only, no migration.

## What it is now
A fleet gets her route in one place: the Send tray, over the live Map. HQ's fleet row, a fleet's card, a tapped city and a double tap on
open sea all call `openSend` (`src/live/openSend.ts`) and say "Send". A tap on a city adds a stop. One brass Sail sends the whole route;
the tray goes, the Map stays.

- `src/app/SendBody.tsx`, `SendFaces.tsx`: the stops in order, Time, Hold, Planned, Undo, Repeat, Sail; a stop's Sell and Buy lines (kit
  `Stepper`); Add stop with Find city and Sea point.
- `src/live/route/useRouteBuilder.ts` + `src/domain/route/weekPlan.ts`: the one authority for a route. The Map's route bar reads the same
  builder and is unchanged.
- `src/features/map/useSendRoute.ts`: the Map's side of the tray (which fleet, what a tap means).
- `features/city/route/WeekPlan.tsx`, `features/map/useSendFleet.ts`, `SendInsurance.tsx` are deleted. The tapped city's sheet is a short
  strip: its name and Send.
- Gone from the Send, as the plan says: Runs, the sea-order chips, Insure.

## Settled first, from the live function bodies (catalog reads only)
- **A sea point between two cities: no.** `world.route_legs` refuses a leg whose end is not a harbour (`E_NO_SUCH_PORT`), while
  `cmd.issue_lines` takes `SAIL TO <lat,lon>`. So a sea point is only the last stop, and the tray says "A sea point is the last stop".
- **Sell all by default: yes**, as `SELL <good> ALL` for each good. An order refused at a quay cancels the rest of the queue (0186), so the
  plan leaves out a good already sold at an earlier stop, one the city's people refuse, and one a city in sight has no price for.
- **One Repeat: yes**, as the fleet job `fixed` (`cmd.set_fleet_job`): one good bought at one stop and sold at a later one. The switch
  shows only for that shape.

## Decided by default
- Sail replaces the orders she had waiting, and says so first ("Replaces 2 orders"). A fleet under way turns from where she is.
- A delivery, a first-voyage trip and the yard's materials trip open the tray with "sell nothing", since the cargo is meant for elsewhere.
- A tapped cape or strait is a sea point at its roadstead: the server has no harbour there.

## Presses, measured (tests/hq.myRoute.spec.ts, ux.leg4.send, map.sendfleet, map.seaPoint)
| Job | Before (the plan's count) | Now |
|---|---|---|
| A two-stop route from HQ | 9 and 3 scrolls | 4 (Send, tap, tap, Sail) |
| One city, from the Map | 4, the map gone after 1 | 3 (tap, Send, Sail) |
| A point of open sea | not counted | 2 (double tap, Sail) |

No press moves the page, the tray, Sail or the Map's view (checked after each tap at 390 and 1440).

## Not covered
- `tests/sea.orders.lit.spec.ts` is deleted with the Send chips it drove. `live/SeaOrders.tsx` still stands in Trade's bill, behind the
  launch list's `seaOrders`; it needs its own drive there when it comes back.
- A good whose daily sale limit is spent is not known before she arrives; her `SELL` is refused then.
