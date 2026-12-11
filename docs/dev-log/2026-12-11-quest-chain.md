# 2026-12-11 - The first week is guided (0571, owner rows 412 slice 5 and 413 R1b)

Server half of the guided first week (`docs/design/open-world-start-2026-12-08/PLAN.md` §7). The quest bar (client PR) follows the deploy.

## What
- `public.quest_chain()`: the chain as data (ord, id, kind act | look | goal), the one list.
- `world.quests()`: each step's done, read from facts she already wrote. No progress table, no cron, no write.
- `cmd.hide_quests(boolean)` + `players.quests_off_at`: the one flag (hide in Menu, bring back).

| ord | id | done when (the fact) |
|---|---|---|
| 1 | found | her company exists |
| 2 | look_port | look: done when the next act step is (the client also lets her pass it on the screen) |
| 3 | prices | look: as above |
| 4 | buy | a BOUGHT event beyond the first cargo's (0569 buys one good for her at the founding) |
| 6 | sail | a fleet at sea, or an ended voyage |
| 7 | sell | a SOLD event |
| 8 | new_city | a voyage ARRIVED at a harbour other than the one it left |
| 9 | cargo | a STORED, TAKEN or CARGO_MOVED event |
| 10 | trading2 | Trading mark (house_level_marks) 2 or more |
| 99 | fleet2 (goal) | two fleets with a ship each |

## Not in this slice (waits for R2, which builds them)
- 5 "Plan this week's route" (My route), 11 "Repeat the route" (My route's Repeat, planned vs earned), 12 "Week's end".
  R2 adds each as a row in `public.quest_chain()` and its fact in `world.quests()` (hunks), plus the client's step entry.
  Step 11 was held back too: today's Repeat (a fixed job) leaves no lasting fact (the job row is deleted when cleared), so the step
  would untick; R2's My route replaces it.

## Decided by default
- No coin, and no Trading experience either: a read pays nothing, and a pay needs a guard row a step (the progress table the plan
  forbids). The reward is the next quest.
- Step 1 is always done for a company (the founding screen is its own guide).

## Measured
- Proof 274 locally (PGlite, the real doors, first cargo lit): 5/5 in 1.1 s.
- Prod, read only (`scripts/ops/harness/quests/facts.sql`): the read's facts for all 20 human companies in one statement, answered
  within the CLI's own ~5 s round trip (the same as the one-row anchor check). Anchor of the hunk: once.
