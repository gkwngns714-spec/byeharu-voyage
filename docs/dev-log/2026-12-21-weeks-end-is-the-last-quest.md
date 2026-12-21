# Week's end is the last quest, and a countdown (0587)

Owner, 2026-12-21, launch decision 3 ("Quest 8"): move "Week's end" to the end of the quest line and show it as a countdown.
No company's progress goes back; no reward is skipped or paid twice.

## What changed
- **Server, migration 0587:** `public.quest_chain()` re-cut by two hunks. The same nine ids:
  found, sail, prices, buy, plan_route, cargo, repeat_route, **fleet2 (8)**, **week_end (9)**. `world.quests()` is not touched.
- **Client:** the Week's end step prints "Results in 6d 13h" (`quests.resultsIn`, `useWeekLeft` + `formatRealShort`: the top bar's
  own week clock). The line's number is the steps she has done (or passed) and one (`currentQuest`, `src/domain/quests/index.ts`).

## Who stands where
Nothing is stored: the read answers each step from what she did, so nothing was moved. Proven twice on the same facts, old order
and new (the migration's probe; proof 281):

| Company | Was | Is |
|---|---|---|
| before quest 8 | the step, its place | the same |
| on 8, one fleet (7 done) | Week's end, 8/9 | Second fleet, 8/9 |
| on 8, a second fleet already (8 done) | Week's end, 8/9 | Results in ..., 9/9 |
| past 8, one fleet (8 done) | Second fleet, 9/9 | Second fleet, 9/9 |
| past 8, a second fleet (9 done) | over | over |

The quest chain pays nothing (`world.quests` is STABLE and the chain's only reader): no reward hangs on a step.

## Decided by default
- Second fleet keeps kind `goal` and stands 8th; Week's end is 9th (places 1 to 9; fleet2's `ord` was 99).
- The number is "steps done, and one", so a company past 8 with one fleet does not fall from 9/9 to 8/9 (the step's place did).
  For a company that did steps out of order the number is now higher than before, never lower.
- The countdown is the time to the week's turn (Monday 00:00 Korean time): the step is only ever on the line in the week of her
  first route plan. Until the week is served the line says "Week's end". "Show me" is kept (it rings her week on HQ).

## Measured (local, PGlite, 2026-12-21)
- 0587 on the cached chain: applied with its self-assert; chain of 543 files in 8.4 s (1 applied).
- Proof 281: 6 of 6 markers, 0.2 s. Proofs 274 and 275 (their order line updated): green.
- `tests/quests.bar.spec.ts` at 390 and 1440: green; the countdown read "Results in 6d 3h" beside the bar's "6d 3h left".
- Prod checks (`scripts/ops/harness/quest-8/`): both files ran on the local world in under 25 ms.

## Not done
- Production was not read and nothing was deployed.
- The 320 px size of the spec was not run locally. The week's actual turn was not waited for in a browser.
