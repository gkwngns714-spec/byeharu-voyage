# 2026-12-07: a run refused for her fitness waits (0557, after 0555)

Main went red after 0555 (#942): `tests/refusal.drive.spec.ts` at 390 and 1440, "her job does not wait on the wreck with a repair to
press".

## What was found

Two things, read from the live bodies and played on the head world (0556).

1. **The spec's scene was undone by 0555.** `tests/corpWorld.fixture.ts` `wreck` put her flagship's hull at nought by a trigger as the
   run's first SAIL order was written. Since 0555 the door (`cmd.issue_lines`) takes a run that bought and cannot sail back whole, and a
   wreck made inside that run goes back with it. So in the spec's world there was no wreck: the job stopped on E_FLAGSHIP_DISABLED, she
   was fit, nothing to repair on her row, and the next tick started her. The same holds for proof 242 LD_WHOLE's trigger scene (which is
   why it read "stopped").
2. **The real case was a stop where 0500 means a wait.** Her flagship (or a man) lost between a job's plan and its open: the tick plans
   outside the quay and opens in a second transaction. Before 0555 the run counted as started, its SAIL failed, and the next plan found
   her unfit and wrote the wait (Repair on her row; mended, she goes on). Since 0555 the door refuses the run whole and
   `public.fleet_job_open` wrote that as a stop, as for any refused run.

## What changed

- **0557 (one hunk of `public.fleet_job_open`).** A run the door refuses on the sail's own fitness code (E_FLAGSHIP_DISABLED,
  E_CREW_SHORT), while `public.fleet_unfit` says that code of her now, is written by `public.fleet_job_note` as 0500's plan writes it:
  the job waits with the code and sentence, is asked again 10 minutes on or at the first run after her repair or hire, and is not
  stopped. Short of crew where none can be hired stays a stop (the plan's own rule). Any other code stops the job as before. 0555's
  rule is untouched: nothing is bought.
- **The fixture.** `wreck` now makes her a wreck as her first job is set (the assign's own call, so it stands): the plan finds her
  unfit and the job waits, 0500's common case.
- **The driven spec.** HQ's part is as it was (her row waits on E_FLAGSHIP_DISABLED and wears Repair at the server's price). The Trade
  part changed to the new truth: nothing of hers was refused, so her queue announces nothing; the bill says she cannot sail and carries
  Repair at the same price where the trip's press was; pressed, it is gone and she goes on by herself. The rule "a mended refusal is
  not announced again" stays held by `tests/refusal.stale.spec.ts` in plain Node.
- Decided by default: the wait, not a stop, for a fitness refusal at the open (the coordinator's call, and 0500's rule). With
  `job_keeps_enabled` lit (0550) her next plan mends her by itself where it can.

## Checks

- 0557 on the cached head world (0556 + 0557): self-assert ok, 231 ms: before the hunk stopped (E_FLAGSHIP_DISABLED); after it she
  waits on E_FLAGSHIP_DISABLED ("the flagship is not fit to sail") and on E_CREW_SHORT ("Crew 7 / 8"), nothing bought, no order left,
  mended she is due at once; a man short where no crew can be hired is still a stop.
- Proof 268: 5 markers (the wait; her row in `world.workers`; repaired, she sails with her load; the same for crew; another code still
  stops). Proofs 242 (7/7), 243 (11/11), 255 (3/3) unchanged and passing.
- tsc, build; `tests/refusal.drive.spec.ts` at 390 and 1440 on a served build (port 4224, headless): see the PR.

## Not verified

- The self-assert under prod's switches (it runs at deploy). It sets a fixed job for its probe through `cmd.set_fleet_job`.
- No prod read was made for this file: `scripts/ops/harness/wreck-wait/before-0557.sql` is for the lead to run before the deploy.
