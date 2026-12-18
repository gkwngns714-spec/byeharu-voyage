# 2026-12-18: the week is kept on the server (migration 0584; UX plan step A1)

Plan: `docs/design/ux-review-2026-12-15/PLAN.md`, section 5 and step A1: "Kept on the server (after launch, before Monday 28 Dec's
turn): the week's plan and result, so 'Last week' opens again on any device and R4's ranking has its figure." "The plan and its result
stored per company and week; History gets This week / Last week. One migration."

## What was wrong
- The plan she sent for a fleet (her stops and the Planned figure) lived in the browser's own store. A second device, or a cleared
  browser, showed "No plan" and no Planned, on HQ and in "Last week".
- Last week's Earned was summed from her ledger on every read. Nothing kept a week once it was over.
- History had no week: it was ledger-shaped.

## What it is now
- **One table**, `public.fleet_weeks`: one row a fleet a week of a company. Her plan (`stops`, `planned`, `planned_at`) and, once the
  week is over, its result (`earned`, `closed_at`). Server only.
- **One profit rule**, `public.week_profit(player, from, to)`: 0583's sum (her sales' `trip_net`, 0474) drawn out of `world.week_prices`
  word for word. The read and the close both ask it; nothing copies it.
- **One door**, `cmd.plan_week(fleet, stops, planned)`: her plan for this fleet this week, written over the one she sent before in the
  same week. The week is `public.week_start(now())`, the one boundary. The Send tray's Sail presses it after she has sailed.
- **One close**, `public.close_week()`: for the week that ended, each fleet's Earned is written for every company of people and the
  week's rows are stamped closed. A week already closed is left alone.
- **One job**, `byeharu-voyage:week-close`: Monday 00:02 Korean time and each hour after it to 08:02 (`2 15-23 * * 0`, GMT), so a deploy
  that holds the clock at the turn does not lose the week. It is not on the beat; the price list's turn (0572) is untouched.
- **The read**, `world.week_prices`, re-cut: `earned` asks the rule; `last` is the kept week once it is closed (`last_kept`), else the
  rule over last week (the same figure from the same rows); new keys `plans` and `last_plans`.
- **The client**: the device store is gone (`useWeekPlans`). HQ's rows, its "Last week" tray and History all print `weekResult` (one
  function, `src/live/useWeek.ts`) through one row (`src/live/WeekRows.tsx`). History has This week / Last week on top of the entries.

## When things are stored
- A plan: at the press of Sail, at once.
- A week's result: at the first run of the job after the turn. The first close is **Mon 21 Dec 2026 00:02 KST** (the week of 14 Dec);
  the launch week (21 Dec) is closed on **Mon 28 Dec 00:02 KST**. Until a week is closed, "Last week" reads the same figure by the rule.
- Plans sent before this went live were on the device only and are not carried over: this week's rows say "No plan" until she sends
  again. Launch is 22 Dec, so no company of the launch has such a plan.

## Measured
- Production, read only, 2026-12-18 (`scripts/ops/harness/week-on-server/prod-check-0584.sql`): 6 companies of people, 92 SELL rows in
  the week ended, 2 fleets that sold. So the close reads about 92 ledger rows and writes about 2 rows today.
- A noisy local world (40 companies of people, 8,000 SELL rows, half dated into last week), production's default grants planted
  (`alter default privileges ... grant execute on functions to service_role` in `public`, `cmd` and `world`): the whole file applied in
  364 ms, its probe's close in 24 ms; the close as the job runs it took 22 ms and kept 40 rows, sum 104,000 (40 x 100 x 26). The same
  run clean: 378 ms. With the close's `revoke ... service_role` line taken out and the grants planted, the file fails ("the close or
  the rule is executable by a client role or service_role"), so the planted run is not vacuous.
- The beat is not touched: no reader or writer was added to any tick.

## Proof
- The migration's probe (rolled back): a plan kept, read back and replaced; bad plans, a stranger and a signed-out caller refused with
  nothing written; a cargo bought moves nothing and two sales read 26 + 5 (0583's figures, now through the rule); a week that is not
  over is not closed; last week's close stamps her planned row; a kept Earned is what `last` tells; her own week closed on a later
  clock keeps 31 beside her plan.
- Proof 278 (the new read on a noisy world): twelve companies each read their own plan and Earned and nobody else's; a closed last week
  is read from the kept row and an open one by the rule; the close keeps every company's Earned as the rule says it; the doors.
- `tests/history.periods.spec.ts` (390 and 1440): This week and Last week on top of History; the kept week (Planned 1,234, Earned 321,
  planted in the world image, nothing on the device) is read back; a press on a period moves nothing; HQ's "Last week" says the same.
- `tests/hq.weekNews.spec.ts`: the "Last week" tray reads the kept week (it planted the device store before).
- `tests/hq.myRoute.spec.ts`: after Sail no key of the device holds her plan, and a reload reads the same stops and Planned.

## What the first local run found
- `hq.myRoute` "Send @390" failed once: she had sailed, and HQ said "No plan". The plan was sent after the tray closed and not waited
  for, and the spec left the page at once (a full load), so the in-page world never wrote it down. The tray now goes when the plan is
  kept (Sail stays busy for that moment), and on the in-page world her week is read back behind it, as every verb's read-back is.
  On the cloud the plan is one more round trip before the tray closes.
- I wrote my History test over the existing `tests/history.periods.spec.ts` (0316's Day / Week / Month spec) before I had looked at
  it. Caught at `git status`, before any commit: the file was restored and the week's tests added as its last block.

- The PR's first run: one red, `sections.spec` "no screen imports another screen": History imported the signed figure from HQ's
  folder. The week's sum is now `WeekSum`, beside `WeekRows` in `src/live/`, and HQ's "Last week" row prints the same one.

## Decided by default
- The Planned figure is still her own arithmetic at the prices she knew. The server keeps it and never judges it (as on the device).
- A stop must be a city's code and a plan holds 1 to 16 stops; anything else is refused (`E_BAD_PLAN`) on the shell's refusal line.
  She has sailed by then: the plan's keeping never holds a ship back.
- Only companies of people are closed (not the merchant houses).
- A fleet with a plan and no sale is closed with no Earned (the client prints 0, as before).
- "A second browser profile sees the same Planned" (the plan's test) is proven in two halves: proof 278 on the server (the read alone
  tells the plan), and the spec's reload with nothing on the device. The specs' world lives in the page, so a second profile there
  would be a second world.
- History keeps its Money, By kind and Biggest cards. The plan says they go, but names no step for it and A1 does not list it.
- No switch: it is a read and a press, and the plan wants it live before 28 Dec.

## Open
- The first real close is Mon 21 Dec 00:02 KST. After it, run `scripts/ops/harness/week-on-server/prod-kept-0584.sql` (read only): the
  job's runs, the rows kept, and the kept Earned beside the ledger's own sum.
- `world.houses_week` (0467, Rank, hidden at launch) has its own week's profit. R4's ranking should read `public.fleet_weeks`.

## Rollback
Forward: unschedule the job; re-create 0583's `world.week_prices`; reverse the registry hunk; drop the door, the close and the rule.
The table may stay. The client back to its device store.
