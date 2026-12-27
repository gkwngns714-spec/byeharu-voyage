# A planned route goes on (0603, proof 297)

2026-12-27. Branch `route-goes-on`. Migration `20260818000603_a_route_goes_on.sql`, proof `297_a_route_goes_on.sql`,
spec `tests/route.goesOn.spec.ts`.

## What the play-test found, and why

A newcomer played 11 trips (step log `~/dev/playtest-tools/play.log`).

| Finding | Why |
| --- | --- |
| A. A Send plan with a buy that could not be filled whole stopped at that stop. No screen said so. | `cmd.do_buy` refuses a count that does not fit whole (hold, day limit, stock, coin). `cmd.release_failed` (0186) then cancels the rest of the plan. Nothing told the player. |
| B. Planned left out the day limit on sales and priced a buy at the listed price. HQ printed the week's Earned beside the last plan's Planned. | `world.sale_totals` priced all the units asked. The tray multiplied units by the listed price. `public.fleet_weeks.planned` holds one plan, replaced by the next. |
| C. Repeat with 18 units planned (cost 12,228, purse 12,513) bought 10. | See E: the server said she could take 10, and 0601 writes `BUY ALL` when she can take fewer than she planned. |
| E. "Max 10: all your coin buys" with 30,486 coin at 1,820 a unit, where 16 fit. "Max 40" with 140 blades already in the basket. | Two causes. (1) `public.fleet_buy_capacity` walked the purse in whole steps of 10 from the hold's limit down, and a unit at a time only below one step: 40, 30, 20 too dear, so 10. No door asks for whole steps. (2) The basket asks the ceiling of each good against her whole purse; the other lines of the basket are not taken off. |

## What changed

1. **The most she can buy is counted to the unit.** `public.buy_fit` is the one measure: hold, stock, day limit, then the
   largest count her purse pays for at the quote a buy really walks, found by halving. `public.fleet_buy_capacity` is
   that measure. Trade's Max, Repeat and Send all read it.
2. **A planned buy means "up to N".** The Send tray writes `BUY <good> UPTO <n>`. She buys what fits and sails on; when
   nothing fits the order is done with nothing bought. `BUY <good> <n>` (Trade's press, orders already queued) is exact,
   as before.
3. **What was planned, what was done, and why.** The order's result and the `BOUGHT` event carry `planned` and `why`
   (hold, stock, daily cap, purse). `NOT_BOUGHT`, `NOT_SOLD` and `PLAN_STOPPED` are new events. The arrival card says
   each in one line; History lists them.
4. **A stopped route is named.** A plan's refused sale no longer cancels the rest (she sails on with her cargo). A refusal
   that does stop the route (she cannot sail; an exact buy refused) is named by `world.needs_me` as `route`, with the
   refusal's code and sentence: on the fleet's row and under Needs you. Any new order clears it.
5. **Send's ceilings are the server's.** `world.plan_buys` walks her plan's buys in order with her purse as the plan
   leaves it. Each stepper's Max is its answer, with the reason under it. A plan that asks for more than fits says so
   on the tray's status line before Sail, and Sail is not refused.
6. **Planned counts what will happen.** The lot's own price (the quote of that count), the units that fit, and the
   units of a sale the day limit takes.
7. **HQ's Planned is the week's.** `fleet_weeks` gains `planned_week` (the sum of the week's plans) and `plans`. The
   last plan stays in `planned`, `stops`, `planned_at`. No kept plan is lost; a row kept before 0603 reads as its one plan.
8. **Repeat.** A job that names 18 units and can take 13 writes `BUY <good> UPTO 18`: it buys 13 and its event says why.

## Measured

MEASURED_HERE

## Not exact

- A later stop's stock is known only in her light; its day limit is today's, not the day she arrives.
- Her purse at a later stop is the plan's own sum. The stores a SAIL buys on the way are not in it, so a Max by coin at
  a later stop can come up a few units short at the quay. The arrival card then says so.
- A harbour out of her light is priced flat at the price her fleets last saw.
- The part of a sale the day limit leaves aboard is not counted again if she sells it at a later stop.
- HQ's Planned is the sum of the week's plans, a trip under way included; Earned has only what was sold. A Repeat's plan
  is counted once, its runs are earned many times.
- The basket on Trade still asks each good's Max against her whole purse (cause 2 of E). Not changed here.

## Undo

Forward only, no data lost. Quick: the tray writes `BUY <good> <n>` again (`src/domain/route/weekPlan.ts`
`stopLines`): the exact buy and the old stop are back. Full: reverse each hunk (the migration checks each reverses to
its pre-image), re-make `public.fleet_buy_capacity` from 0543's body, drop `world.plan_buys` and `public.buy_fit`. The
two columns may stay.
