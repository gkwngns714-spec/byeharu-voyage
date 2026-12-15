# 2026-12-15: close the other doors (UX plan slice B4)

Plan: `docs/design/ux-review-2026-12-15/PLAN.md` sections 3, 9 and 11 (B4). Client only: no migration, no switch, no knob.

After B3 the Send tray is the one way to send. B4 makes every other send door either call `openSend` and say "Send", or hide behind the
launch list (`jobs`, `answers`). Nothing is deleted: putting `jobs` back to `true` brings every door below back.

## Each door, and what became of it
| Door | Now |
|---|---|
| Assign on a worker row (HQ list) | hidden: `workerRows.ts` makes no row assignable under `jobs`, so no row wears Assign and her press opens her fleet sheet, whose Send is `openSend` |
| The party's row | no row under `jobs` (its one act is Assign) |
| Assign sheet, worker sheet | `hqPlace.ts` `SHEET_PART`: an ask for `assign` or `worker` opens nothing under `jobs`, whether a press or an address |
| "Assign" pill from a code (`E_LEG_TOO_FAR`) on a row, the queue, the bill, While away | hidden in `live/FixButton.tsx` (one place) and nulled in `workerRows.ts` |
| While away: an idle fleet's Go | says "Send", calls `openSend` (`needGo.ts` `send`, `AwayCard.tsx` `goWord`) |
| While away: a stopped, waiting or stale job's Go and "Change" | land on her tab (`Change` hidden); no sheet opens |
| While away: Best run | already behind `answers` (B1) |
| Standing-route row and editor in a fleet's sheet and in Trade's More fold | hidden (`HqSheet.tsx`, `Trade.tsx`, one line each) |
| Map: fleet tray "Set route" (the route bar) | under `jobs` it is the old "Set route"; hidden, the tray's door is "Send" (`openSend`). The route bar and its repeat page are only reachable from that door, so they stand hidden with it |
| "Sail here" in the Prices table | already called `openSend`; it now says "Send" (`dict/prices.ts`) |
| Arrival card's Repeat | hidden (`ArrivalCard.tsx`) |
| Launch offer's route ("Own fleet" on her best route) | hidden: `routeToRepeat` gives nothing under `jobs`, so the card does not come up |
| Send's Runs list | already gone in B3 (and behind `answers`) |
| `fleets/FleetCard.tsx` | untouched: its one send door already calls `openSend`; B8 rewrites it |

## What a player with a running job sees (checked on production, read-only)
Two counts, each in a read-only transaction-free pure SELECT: `public.fleet_jobs` has **0 rows**, and of the 885 standing routes assigned to a
fleet, **all 885 belong to NPC companies** (`players.is_npc`). So no real player has a running standing job or route today, and nobody
is stranded by hiding Assign.

For the record, what a player WOULD still have, were one set up later by a switch:
- A `fixed` job (the Send tray's own Repeat): HQ's Send row keeps its "Repeat on" chip (`MyRoute.tsx`, `hq-route-repeat`), and a press
  clears it (`cmd.clear_fleet_job`). This is kept.
- A `best` / `land` / `round` job or a standing route: the only stop was the worker sheet and the route fold, both hidden. No stop
  door remains for them. No such job exists, and no door sets one any more (Assign, the arrival Repeat and the launch route are hidden).
  Putting `jobs` back to `true` brings the stop back.

## Quest rings
`hq-route-plan`, `hq-route-row`, `hq-route-last` are in HQ's Send paper (`MyRoute.tsx`), which B4 does not touch: each still rings a
shown button. `week-repeat` no longer exists (B3 removed WeekPlan); the Repeat step rings `hq-route-plan`.

## Tests
- `launch.hidden.spec.ts` gains a `jobs` row (the hidden test ids) and a words check: none of "Assign", "Plan week", "Set route",
  "Send fleet", "Sail here" is on the five screens at 390 and 1440.
- `verbHomes.spec.ts` gains a static check: every send door's file calls `openSend`.
- Skipped with `jobs` (hiddenAtLaunch): `arrival.repeat.spec.ts` (the drive), `hq.fleetSheet.spec.ts`, every Assign test in `hq.join.spec.ts`
  (this includes the flaky one at `:117`), and the specs listed in the PR body.

## Not covered
- A browser drive of an old `best` job being stopped: none exists to drive, and no door shows one.
- `Sail & buy` / `Sail & sell` in the Prices table and the bill sends through Trade's trip; that is B5's ("Buy & sell" trip).
