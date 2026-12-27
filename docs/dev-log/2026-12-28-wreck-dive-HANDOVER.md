# HANDOVER: a wreck is dived (0613, proof 307), 2026-12-28 about 22:05 UTC

Branch `wreck-dive`, PR #1068 (open, a migration PR: never merge by hand). Worktree was `~/dev/wt-wreck-dive` on the old PC.
The full write-up (what she sees, the rule, every knob, the arithmetic, what differs from the brief, risks) is
`docs/dev-log/2026-12-28-wreck-dive.md`. Read it first. This file is only where the work stopped.

## The design as built, in short
- Dark behind `wreck_dive_enabled` (false). Off also while `sea_choices_storm_only` is false (0486's old wreck stays off; not reused).
- `public.wrecks`: one row a sighted wreck (key: its voyage). Kept `wreck_keep_days` 3, deleted at her next departure.
- Hooks: one line in `voyage.depart` (`public.wreck_plan`, after `sea_choice_plan`), one in `voyage.settle` (`public.wreck_settle`,
  after `sea_choice_settle`), three rows in `public.client_rpc_entry_points`. No cron job, no scan.
- Client doors: `world.wrecks()`, `cmd.wreck_dive(wreck, n)`, `cmd.wreck_take(wreck)`. `public.wreck_next` is the one reading of the
  next dive: the read serves it, the door draws by it with `random()` at the press under the row lock. `n` names the dive, so a
  second press or tab draws nothing (`again: true`).
- Knobs: `wreck_chance` 0.25 · `wreck_trip_min_s` 180 · `wreck_appear_at` 0.10 · `wreck_day_max` 8 · `wreck_stake_pct` 0.01 ·
  `wreck_stake_max` 5000 · `wreck_unit_min` 0.5 · `wreck_hull_pct` 0.05 · `wreck_hull_floor` 0.5 · `wreck_keep_days` 3 ·
  `wreck_steps` [0.85/1, 0.75/1, 0.65/1.5, 0.55/2, 0.45/3] (chance / weight). First sales: `public.storm_ready` (6 sales).
- The pile is the good she carries most of, loaded at unit cost 0 (`public.fleet_load`): her cargo's total cost is unmoved.
- A failed dive: pile lost, 5% of the flagship's best hull, wreck over. Refused when that would go under half her best.
- Average pile by stopping point, in units of base: 0.85 / 1.28 / 1.45 / 1.25 / 0.87 (`node scripts/ops/harness/wreck-dive/sim.mjs`).
- Client: `src/live/WreckAhead.tsx` (the strip, four fixed rows), `useWrecks.ts`, `wreckWords.ts`; placed in `FleetCard.tsx` and
  `MyRoute.tsx`; arrival line in `src/app/ArrivalCard.tsx`; History in `features/ledger/headline.ts`; words in `dict/hq.ts`,
  `dict/history.ts`, `docs/WORDS.md`; launch part `wreckDive` (true).

## Done and proven (on the old PC, before the last two edits below)
- `node scripts/ops/harness/live-like.mjs 0613`: applied in 521 ms, self-test passed.
- Proof 307: 9 of 9 markers (dives came up 414 / 387 / 316 / 289 / 217 of 500 against 0.85 / 0.75 / 0.65 / 0.55 / 0.45).
- `tests/wreck.dive.spec.ts`: 5 of 5 green at 390 x 844 and 1440 x 900 (sighted, dived, taken, failed, passed at arrival). Pictures looked at.
- `read-only.mjs` accepts `before-0613.sql` and `after-0613.sql`; `after-0613.sql` ran on the local world.
- tsc, eslint on the touched files, `news.lint`, `db.budget`, `harness.guard`, `rpc.surface` specs green.
- CI on the first commit (f77f405f): `build`, `disposable-chain`, `select`, `pglite-gate (ledger)` passed; the rest was still running.

## NOT verified: two edits made after the last green runs
1. **Words** (in commit f77f405f): `tests/words.spec.ts` was red on "Aboard" (say "on board"); the strip now says `On board: …`,
   `5% damage`, `Too damaged` (docs/WORDS.md bans "hull %"). The browser spec's expectations were edited to match but the spec was
   NOT run again, nor was `words.spec`.
2. **Lock order** (in the WIP commit, the migration file): `cmd.wreck_dive` and `cmd.wreck_take` now lock her fleet's row before
   the wreck's row, as `voyage.settle` does, so a press in the second she lands cannot deadlock with her arrival (the settle's
   handler would have swallowed the deadlock and left the pile behind). NOT run at all: no live-like, no proof, no build since.

## Exact next steps
1. New PC: `git fetch`, `git worktree add ~/dev/wt-wreck-dive wreck-dive`, junction `node_modules` (CLAUDE.md). Check nobody else
   took 0613 or proof 307 on main meanwhile; prod head must be 0612 for this number to stand.
2. With the db lock: `node scripts/ops/harness/live-like.mjs 0613` (want green, well under 1,000 ms) and
   `node scripts/db/proof.mjs 307_` (9 of 9; about a minute).
3. With the heavy lock: `npm run build`, `npx vite preview --port 4474 --strictPort`, then
   `PLAYWRIGHT_BASE_URL=http://localhost:4474/byeharu-voyage/ PW_DIAGNOSTICS=off npx playwright test tests/wreck.dive.spec.ts tests/words.spec.ts tests/launch.hidden.spec.ts`.
   Look at the pictures again (the words changed).
4. Fix what is red, replace the WIP commit's message with a real one (a new commit is fine), push.
5. Read EVERY check of PR #1068, not only the required ones; `src/app/**` changed, so every browser spec runs.
6. Update the PR body: it says the browser spec was green before the word change, and does not mention the lock order.
7. Hand to the lead (do not deploy, do not light): the report asked for in the brief, plus these lines kept OUT of the branch:
   - `docs/WORK_QUEUE.md`: "#1068 wreck-dive (0613, proof 307; dark behind `wreck_dive_enabled`): a wreck a fleet at sea can dive, on her row. PROD CHECKS in the PR. Light is the owner's."
   - `scripts/ops/harness/README.md`: "`wreck-dive/` is 0613: `before-0613.sql` and `after-0613.sql` (read-only on prod; the after-check again after the light, at +30 minutes and the next day), `rollback-0613.md` (quick: the switch off), `sim.mjs` (the knobs' arithmetic, no database)."
   - `docs/OWNER_REQUESTS.md`: no row was touched.

## Known faults and open points
- **A full hold sights nothing** (the brief's own room rule). The play-test pressed Max on most trips. Main thing to watch after the light.
- An empty hold and a cargo under about 50 units' worth sight nothing; a cargo of 50 to 80 units gets a rich wreck (up to 32% of a trip's profit).
- A leg turned back at the quay with a pile found: the pile goes on board only at that fleet's NEXT departure, and only what then fits.
- Not driven: two real tabs in a browser, a fleet of several ships, a fleet held in a fight.
- Nothing was read on production; `before-0613.sql` has not been run.
- The commit trailer says "Claude Opus 5.5" (CLAUDE.md's line); the brief asked for 5.6 and recent commits on main use 5.6. The lead may want it changed.
- The proof run on the old PC pruned two prefix-cache snapshots "not on this chain's path" in the shared `node_modules/.cache`: another builder's chain may rebuild once.

## Scratch worth keeping
`scripts/ops/harness/wreck-dive/sim.mjs` is in the branch. The body dumper and query runner were throwaways (apply the chain with
`applyChainCached` from `scripts/db/apply-chain.mjs`, then `pg_get_functiondef`); nothing else is needed.
