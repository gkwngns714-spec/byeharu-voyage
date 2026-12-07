# CI: a shorter run (2026-12-07)

The owner: "make the CI shorter time". No check was dropped or loosened. The same tests run, the
same floors hold, the verdict still sums to `playwright test --list`, and the required checks
(`build`, `disposable-chain`) keep their names.

## What was measured (main, before)

Acceptance, three runs of main (47704656080, 47710447079, 47721513014):

| | minutes |
| --- | --- |
| the run, start to verdict | 68, 63, 79 |
| plain shards, fastest to slowest (job) | 36-66, 41-62, 34-77 |
| setup inside a plain shard (install, browser, build) | about 4 |
| db shard / npc-on-world / npc shards | 4-7 / 5-6 / 7-12 |

"Migrations: apply proof", three runs of main (47721512971, 47725734178, 47710447074): 29, 35 and
47 minutes, all of it `pglite-gate (the rest)`: 225 proofs one after another. The other legs and
`disposable-chain` take 3 to 5.

## Why it was slow

1. **Stale shard weights.** `tests/shard-weights.json` was last measured on 2026-11-13: 223 summed
   test-minutes for the plain pool. The three runs measured 575. The planner believed every shard
   held 40 minutes; they held 59 to 138.
2. **A trace and a video of every test.** Experiment run 47736004565 ran the same plan on eight
   runners with one setting each. Summed test time per shard (planned equal): with both recorded
   86 (2 workers), 102 (3), 195 (4); without 40 (2), 50 and 66 (3), 60 and 76 (4).
3. **Two workers on four cores.** With three, the clock is the summed time over about 2.8 instead
   of 1.9. Four gave nothing over three on the same CPU model (17.6 against 17.5 minutes).
4. **Runner luck, not fixable here.** GitHub hands out four CPU models; the EPYC 7763 is 30-40 %
   slower than the others. Every plan step now prints its runner's model.
5. **One proof leg held 225 proofs** and was the whole proof workflow's clock.

## What changed

- `tests/shard-weights.json` is re-measured, and `scripts/ci/shard-weights.mjs` re-measures it from
  any runs (the median over them). `docs/CI.md` says when.
- The plain pool: 8 shards (was 6), 3 workers (was 2), no trace and no video while the suite runs
  (`PW_DIAGNOSTICS=off`, read by `playwright.config.ts`; a developer's run is unchanged). A red
  shard runs its failed tests again with both, for the uploaded report only; the verdict reads the
  first run.
- The verdict requires eleven shards (db 1, plain 8, npc 2), same sums, same floors.
- `pglite-gate (the rest)` is three jobs (`the rest 1/3` .. `3/3`). `scripts/db/proof.mjs --part=i/N`
  deals the proofs by `scripts/ci/proof-weights.json` and refuses to run unless the parts together
  hold every listed proof exactly once.
- `tests/arrival.card.spec.ts`: the Report was read once, straight after the sale. Without a trace
  slowing each step it was read before the sale was in it (run 47736004565: card -573, Trade
  -4,130). The same equality is now asked until it holds, 30 s at most. Decided by default.

## Measured after

Full suite on the branch, run 47743382388 (dispatch; 8 shards, 3 workers, no trace or video; the
weights still the old-regime ones): green, 1,530 tests, **38 minutes** start to verdict (was 63-79).
Plain shards 17 to 36 minutes. The weights were then re-measured under the new settings; the plan
is 66 summed minutes on every shard, about 24 minutes of suite on an average runner.

Runner-minutes for the plain pool: 213 (was 300 to 330), so pull requests queue less.

The pull request's own run is the proof of the final weights and of the three proof parts; its
numbers are in the PR body.

## Not done

- The four minutes of setup in every shard (install 50 s, browser 20 s, build 40 s to 2 min 15 s).
  Building once and handing the build to the shards would save runner time but not the clock: the
  shards would wait for that job.
- Two shards on a slow CPU still finish last. Only a re-plan by runner speed could even that, and
  the model is not known before the job starts.
