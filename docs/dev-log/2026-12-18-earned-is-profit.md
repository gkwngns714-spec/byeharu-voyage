# 2026-12-18: the week's Earned is profit (migration 0583; UX plan slice B7)

Plan: `docs/design/ux-review-2026-12-15/PLAN.md` section 5: "Earned is profit, not cash: buying cargo must not show 'Earned -35,704'.
PR #993 'one profit figure' is the authority and must cover Earned."

## What was wrong
`world.week_prices` (0572) served a fleet's `earned` as her ledger's coin in less coin out for the week. A fleet that had bought a cargo
and not sold it read the cost of the goods in her hold as a loss, and a fleet that had sold read a figure no other screen tells.

## What it is now
`earned` (this week) and `last` (last week) are, by fleet, the sum of her sales' `trip_net` in that week: the one profit of 0474 (the
sale's profit less its tax, wages and dock fee), which the arrival card, the sale and the Report (0579) already tell. A sale from before
0474 counts its `profit`. The sale is found as 0579's Report finds it: the ledger's SELL row (0284 names its fleet) and the SOLD event it
refers to. So Earned on HQ is the sum of what her arrival cards said this week; a cargo bought moves nothing; a fleet with no sale has no
key and the client prints 0.

One function re-cut (`create or replace`, same signature, same grants). No table, knob, switch, cron job or write. The client is
unchanged: the keys and their shapes are 0572's.

## Proof
- The migration's own probe (rolled back): a new house, a cargo bought for 500 moves Earned by nothing; a sale with a net of 26 and an
  old sale with a profit of 5 read 31; nothing under `last`; no other function moved; the read STABLE, registered, authenticated alone.
- Run locally in Node against the built world image, inside a rolled-back transaction: the probe passes on the new body, and fails on the
  old body with `"earned": {"<fleet>": -500}` (so it is not vacuous).
- `tests/hq.earned.spec.ts`: she buys a cargo and HQ's row reads Earned 0.
- Not probed: a sale dated into last week (the ledger is append-only). `last` is the same sum over the week before.

## Prod check
`scripts/ops/harness/earned-is-profit/prod-check-0583.sql` (read only, one statement, no game function called), before and after the push.

## Decided by default
- Earned counts SALES only (ledger kind SELL). A wreck's sale, a request paid, a contract: not in Earned, as they are not on the arrival
  card's profit either.
- A loss on a sale counts (a negative `trip_net`): Earned can be negative after a bad sale, never after a buy.

## Rollback
A forward migration re-creating 0572's body (the two sums back to `sum(l.ducats_delta)` over every ledger row of the fleet).
