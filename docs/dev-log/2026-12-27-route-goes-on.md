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
   refusal's code and sentence: on the fleet's row and under Needs you. Never beside "Repeat ended" (#1054): it is said only of a
   fleet with no job. Any new order clears it.
5. **Send's ceilings are the server's.** `world.plan_buys` walks her plan's buys in order with her purse as the plan
   leaves it. Each stepper's Max is its answer, with the reason under it. The reason is served with every Max (`bound`),
   not only when a wish is cut. A plan that asks for more than fits says so
   on the tray's status line before Sail, and Sail is not refused.
6. **Planned counts what will happen.** The lot's own price (the quote of that count), the units that fit, and the
   units of a sale the day limit takes.
7. **HQ's Planned is the week's.** `fleet_weeks` gains `planned_week` (the sum of the week's plans) and `plans`. The
   last plan stays in `planned`, `stops`, `planned_at`. No kept plan is lost; a row kept before 0603 reads as its one plan.
   **A plan cut short counts for what it earned.** When she sends a new plan and a line of the one before was cancelled or
   refused, that plan's Planned in the sum becomes what the fleet earned from the press that sent it to the press that
   replaced it (`public.week_profit`): nothing, if it had sold nothing. Its cargo is aboard, and the new plan counts the
   sale of it. A plan that ran whole keeps its Planned, so a plan that fell short still shows. Proof 297 RG_REPLACED:
   400 replaced before a sale by 300, that one replaced after earning 120 by 50, run whole, then 70: 300, 170, 240.
8. **Repeat.** A job that names 18 units and can take 13 writes `BUY <good> UPTO 18`: it buys 13 and its event says why.
   The guard on a run's purse (`public.run_need`, 0502) read the third word of that line as a number and would have
   failed on `UPTO`, stopping the job; it now reads it (RG_GUARD).
9. **The queue's row** says "Buy Wine · Up to 140 units" for a planned buy.

## Measured

- **The merchants pay nothing** (`scripts/ops/harness/route-goes-on/merchants.mjs`, a local world, 120 merchants, five
  arrivals ticks, three runs each side, the same world each time). Calls of `fleet_buy_capacity` and `buy_fit` by the
  merchants: 0 before, 0 after (their buys name a count). Quotes: 73,515 to 73,646 before, 73,689 to 73,795 after, for
  2,975 to 3,081 orders before and 3,131 to 3,166 after: 23.2 to 24.7 an order before, 23.3 to 23.5 after. Time: 79 to 83 s
  before, 77 to 84 s after. No order failed, none carried a plan, none of the new events.
- **One Max, a player's** (the 10 goods at Lisbon, body before and after, the same company): purse 1,000: 30 quotes and 62
  units, then 32 and 75; 5,000: 32 and 374, then 36 and 394; 30,486: 24 and 1,305, then 30 and 1,333; 1,000,000: 10 and
  2,700 both. No good answers fewer than before.
- **Her last coin** (RG_LAST_COIN; the economy closed, the cities with purses): 13 units took her last coin with no stores
  aboard. She sailed, the stores owed (0241); with purse and casks emptied again at the next city she sailed home owing.
  So nothing is held back from a buy.

## Not exact

- A later stop's stock is known only in her light; its day limit is today's, not the day she arrives.
- Her purse at a later stop is the plan's own sum. The stores a SAIL buys on the way are not in it, so a Max by coin at
  a later stop can come up a few units short at the quay. The arrival card then says so.
- A harbour out of her light is priced flat at the price her fleets last saw.
- The part of a sale the day limit leaves aboard is not counted again if she sells it at a later stop.
- HQ's Planned is the sum of the week's plans, a trip under way included; Earned has only what was sold. A Repeat's plan
  is counted once, its runs are earned many times.
- A plan she cuts short and does not replace keeps its Planned in the week until she sends the next one.
- A Repeat whose units the purse guard cuts (to leave the fees and stores) writes a plain `BUY <good> <n>`: its event does
  not say "of 18".
- An UPTO buy of a good the city does not trade is still refused and stops the route, which is named.
- The basket on Trade still asks each good's Max against her whole purse (cause 2 of E). Not changed here.

## Undo

Forward only, no data lost. Quick: the tray writes `BUY <good> <n>` again (`src/domain/route/weekPlan.ts`
`stopLines`): the exact buy and the old stop are back. Full: reverse each hunk (the migration checks each reverses to
its pre-image), re-make `public.fleet_buy_capacity` from 0543's body, drop `world.plan_buys` and `public.buy_fit`. The
two columns may stay.
