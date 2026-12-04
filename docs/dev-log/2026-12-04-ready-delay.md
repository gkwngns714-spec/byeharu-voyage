# 2026-12-04: `fix-ready-delay`: an assigned fleet starts when she is pressed (0544)

Owner: *"getting ready - loading time when assigned takes too long, why does it need loading time? and report itself comes after a long time too, it should be straight away."* Then: the word is "Loading".

## What he sees
HQ's worker row and berth, and the Fleets card, draw a fleet "Loading" (crate glyph, `ui.stateLoading`) when her row is working and she is in port
(`src/features/city/corp/workerRows.ts` `berth`, `src/features/fleets/fleetBerth.ts`). After Assign she is in that state with no bar, and While away has no row for her.

## Why (measured in the running app, headless, local world, no cron)
`cmd.set_fleet_job` (0481) writes only the job's row. The first run is opened by `public.tick_fleet_jobs`, pg_cron `byeharu-voyage:fleet-jobs`, `*/2 * * * *`
(`public.fleet_job_tick_s()` = 120, 0496): 0 to 120 s, 60 s on average. The report (`world.away_report`) reads the run `fleet_job_open` writes, so it waits for the same sweep.

| from the press on Assign | before (no tick) | after 0544 |
|---|---|---|
| row state | Loading (crate) from +1.5 s, no bar | At sea, bar on, at +2.4 s |
| While away row | none for the whole 10 s watch (prod: until the next 2-minute sweep) | +2.7 s |

Machine busy with another agent's browser suite during the "after" run, so the +2.4 s is an upper figure (the same press with the tick run in the same
transaction, an earlier run, took +0.7 s). Not measured: the cron's real wait on production (no cron locally).

## What is a rule and what was latency
Rules, untouched: the 60 s port time (0237, owner row 215) and each run's own duration. Latency, fixed: the sweep's period before a first run.
The Assign sheet's skeleton (2.8 to 6 s here) is `world.actions` pricing the options (0496, 0504): compute, not changed.

## The fix
Migration 0544: `cmd.start_fleet_job(fleet)` (client door) -> `public.fleet_job_start_now(fleet)`, the tick's own steps for ONE due job through the tick's own
writers (`fleet_jobs_due`, `fleet_job_plan`, `fleet_job_note`, `fleet_job_open`). Client: `setFleetJob` calls it after the set, then the existing refresh.
The tick stays the sweep for a fleet that comes home. Proof 248. NEEDS A `db push` BEFORE MERGE (until then the door is refused and the tick starts her as before).
