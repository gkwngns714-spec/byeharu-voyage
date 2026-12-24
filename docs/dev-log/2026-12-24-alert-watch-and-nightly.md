# 2026-12-24: the health alert is a watch, and the nightly reds are named

Two CI problems. No migration, no client change, nothing written to production.

## 1. The alert did not run every 15 minutes

### What was true
- `.github/workflows/health-alert.yml` had `cron: '7,22,37,52 * * * *'`. GitHub ran it nine times in two days: 12-21 23:29,
  12-22 04:05, 11:21, 18:01, 22:53, 12-23 03:12, 10:11, 17:22, 22:05 UTC. Gaps of 4 to 7 hours, so a stopped game could go
  unseen for hours.

### What GitHub's documents say (read 2026-12-24)
- **Who is mailed for a failed run.** "If you enable email or web notifications for GitHub Actions, you'll receive a notification
  when any workflow runs that you've triggered have completed." "Notifications for scheduled workflows are sent to the user who
  initially created the workflow. If a different user updates the cron syntax ... subsequent notifications will be sent to that user
  instead." (Actions, "Notifications for workflow runs".) So a run that the watch dispatches with `GITHUB_TOKEN` was triggered by
  `github-actions[bot]`, and **its failure mails nobody**. A chain of dispatched runs that only fail would be silent.
- **A run may dispatch a run.** "Events triggered by the `GITHUB_TOKEN` will not create a new workflow run, with the following
  exceptions: `workflow_dispatch` and `repository_dispatch` events always create workflow runs." (Actions, "GITHUB_TOKEN".)
- **A mention is a notification.** "About notifications" lists "Had your username @mentioned" among the reasons a person is
  subscribed to a conversation, and says "you also automatically watch all repositories that you create and are owned by your
  personal account". The page does not say what a person's mail settings are, and no page says in so many words that a mention
  written by `github-actions[bot]` is mailed. That is what the proof below shows.
- **Cost.** "The use of standard GitHub-hosted runners is free: in public repositories." (Billing, "GitHub Actions".) The
  repository is public and the job runs on `ubuntu-latest`.
- **Limits.** "Each job in a workflow can run for up to 6 hours of execution time." `GITHUB_TOKEN`: 1,000 requests an hour; the
  watch makes about ten in five hours.

### What was built
- **One run watches.** It asks every 15 minutes for 5 hours, then dispatches its successor with its own token and ends. The
  successor first sleeps to the next quarter, so the asking keeps its quarters across a handover.
- **The schedule is the net.** A scheduled run that finds a watch alive goes home in seconds (the `gate` job); one that finds
  none becomes the watch.
- **An alert, at once:** a comment that mentions the owner on the open issue "Game health alert" (the issue is opened when there
  is none), the successor is dispatched, and the run ends failed. The mention is the mail that works for every run; the failed run
  is the red mark, and a second mail when the schedule or a person started the run.
- **Not every 15 minutes.** One kind of trouble (clock, cron, ask, gone, count, notok, mark, crash) alerts at most once in
  60 minutes, whether it lasted or came back. Inside its hour the watch does not fail: it goes on asking. The hours travel to the
  successor in the dispatch input `hand`. A watch the net restarted starts with none, so it alerts a lasting outage once more.
- **A new report: exactly once**, by the kept mark (`health-mark`, unchanged). It is never held back by an hour.
- **Never two watches.** The `watch` job is one concurrency group. The gate is only what keeps the net's runs from queueing.
- **No fast loop.** A successor sleeps before it asks, so the chain is one run in 15 minutes at the fastest. A run that ends
  inside 5 minutes still hands on (a successor GitHub started late, which alerts at once, is such a run and is healthy); the
  count of such runs in a row travels in `hand`, and the third in a row dispatches nothing and mentions that the watch stopped.
- **A run that breaks before it watches** (checkout, the gate, a step that dies): the `rescue` job mentions the owner (once an
  hour) and dispatches a successor, counted as one of those quick runs.
- **The mention and the dispatch are tried five times over 3 minutes 40 seconds** (waits of 10, 30, 60, 120 seconds).
- **If the handover fails** after those tries: a mention says so, and the run fails.
- **If the mention fails** after those tries: the run still fails, but the reports mark is not moved and the hours are not
  started, so the next ask alerts the same report and the same trouble again.
- **A side branch** (a test before a merge): a watch there asks once, mentions nobody, and its successor asks once and hands
  nothing on.
- **force_fail** is now its own job: it asks once, posts the mention and fails, beside the watch. It reads no mark and keeps none.
- Permissions: `contents: read`, `actions: write` (the dispatch), `issues: write` (the mention). No new secret, no outside service.

### Decided by default
- The repeat is 60 minutes for one kind of trouble. A second kind inside that hour alerts at once.
- One issue, one comment an alert. The owner closes it when read; the next alert opens a new one.
- A mark that cannot be read alerts (once an hour) and is read again at every ask; nothing is kept meanwhile, as before.
- A change to the workflow or the script reaches the watch at its next handover (5 hours at most). To have it sooner: cancel the
  running run, then `gh workflow run health-alert.yml`.
- To stop the watch: disable the workflow, then cancel the running run.

### Known limits
- NOT COVERED, by anything a workflow can do: a runner GitHub loses, a run cancelled by hand, and a rescue whose own checkout
  fails. No job of that run runs again, so nobody is told and nothing asks until GitHub next runs the schedule (up to 7 hours).
- The mail depends on the owner's GitHub notification settings (mail for mentions). Only the proof shows it.
- A run GitHub kills in the middle loses nothing that was alerted (an alert ends the run and keeps its mark first).

## 2. The nightly reds

| Red | Cause | How sure |
|---|---|---|
| Migrations, 12-23 (51461127828); chain baseline, 12-20 (50691154435): 0418's self-assert | The scene's second step is ten minutes after "now". Applied at 23:53:00 and 23:52:03 UTC, that step is the next UTC day, whose pirates' room is whole, so `pirate_add` builds the head fleet (`head_built: true`, `built_next: false`) and not the roster's next. Applied at 00:27, 00:29 and 02:51 UTC on other nights, it passed. | Proven: the code, and 2 of 2 failures inside 23:50-23:59 with 3 of 3 passes outside |
| Chain baseline, 12-23 (51467451977): 0486 "left alone, the safe default was not settled" | The probe's second trip did not arrive at its first eta, so `voyage.settle` never reached `sea_choice_settle`. The probe leaves the sea's own dice on (`hazard_p_max`): a storm or a calm on the trip's one voyage-day adds delay hours and moves the eta. The voyage id is random, so it is a few runs in a hundred. Not the clock: it passed at 00:18, 00:30 and 00:33 UTC on other nights. | Likely. Read in the code; not reproduced (the log holds the choice row, not the voyage's events) |
| Chain baseline, every night from 12-13 (8 runs read) | The gate "D-chain = D-base" compared the md5 of `pg_get_constraintdef`. PostgreSQL prints `x between a and b and y` with one more pair of brackets before a dump than after it. Three constraints: `armadas_name_check` (0367), `map_squares_lat_min_check`, `map_squares_lon_min_check` (0570, merged 12-11). The rules are the same. | Proven: the six digests in the logs were reproduced to the character on PGlite |
| Chain baseline 12-09, 12-10, 12-11, 12-12, 12-22; migrations 12-14, 12-19, 12-20: cancelled | The job's limit was 120 minutes and a from-zero apply of 590 migrations now takes 88 to over 120. In the migrations workflow the start step had 220 minutes, but the job ended at 120. | Proven: each ended 120 minutes after it began, inside the apply |
| Migrations, 12-17 (50170599594): proof 206 | `duplicate key ... voyages_one_sailing_per_fleet` after "her voyage ended SAILING": the proof's voyage did not arrive when the proof expected. The same dice as 0486, by its look. | Not investigated further |

Both schedules started 4 to 5 hours late in the last week and 13 to 20 hours late in the week before (cron 18:23 UTC, runs
created 07:37 to 14:08 UTC). So no cron line keeps a run off midnight.

### What changed
- `scripts/ci/clear-of-midnight.sh`: if 00:00 UTC is 240 minutes away or less, wait until 00:05 UTC. For the nightly SCHEDULE
  only: the migrations workflow runs it as the last step of `select`, chain baseline in a job of its own before `baseline`. A
  pull request, a push to main and a run started by hand are never held; a from-zero apply of theirs that meets 0418 between
  23:50 and 00:00 UTC fails there.
- The two crons move to 00:23 and 01:47 UTC, only to spare the wait.
- Limits: chain baseline 120 -> 240 minutes; the migrations `disposable-chain` job 240 for the net (schedule, dispatch, a cold
  push), 120 as before for a pull request.
- `scripts/db/baseline/catalog.sql`: before a CHECK is digested, the one redundant bracket is taken out: "((" (A >= B) AND
  (C <= D) ") AND " becomes "(" (A >= B) AND (C <= D) " AND ". AND is associative, so no rule changes meaning, and nothing else
  is touched: `(a OR b) AND c` and `a OR (b AND c)` still differ. Not covered: a BETWEEN whose sides hold brackets more than one
  deep, and any other printing a dump changes (views, policies, defaults are compared to the character; none differs today).

### Not changed, and why
- **0486** and **proof 206**: the fix for 0486 is a frozen-assert patch in `src/lib/db/frozenAsserts.ts` (the probe sets
  `hazard_p_max` to 0 inside its rolled-back block, as the patch for 0019 does). `src/` was out of this slice's bounds.
- No applied migration was edited.
- Nothing here shows a fault in the live game. 0418 and 0486 fail in their probes' scenes, not in the functions they test.

## Checked
- `tests/health.alert.spec.ts`: 36 of 36. The chain on a stand-in clock: a well game asks 21 times in 5 hours and hands on; a
  clock that stops at 01:40 alerts at 01:45, then once an hour, and every quarter is asked through five failed runs; a report in
  the middle of a watch alerts once; an unreadable mark; a broken successor ends the chain.
- `tsc -b`, `eslint`, `actionlint` on the three workflows: clean.
- The catalog: on PGlite, the chain's printing of the three constraints, digested by the new file, gives to the character the
  three lines CI's D-base recorded in run 50948749745 (12-22); `(a OR b) AND c` and `a OR (b AND c)` give two lines. On that
  run's baseline the new file changes no line at all, and the gates behind the red one (content, cron, D-base = D-pglite) are
  equal.
- `clear-of-midnight.sh` on six instants: starts at 19:59 and 00:00, waits from 20:00 to 23:59:59.
- On the branch, before the merge: force_fail opened issue #1034 with the mention (run 51484021530); a watch handed on to a run
  whose actor is `github-actions[bot]`, which slept to its ask at the named second (runs 51484195365, 51484250863); a third run
  went home at the gate (51484496256); the cancelled successor dispatched nothing.

## To prove after the merge
1. `gh workflow run health-alert.yml -f force_fail=true`. The run fails within a minute. Two mails: GitHub's "run failed", and
   the mention on the issue "Game health alert". The second is the one the watch depends on.
2. Start the watch without waiting for the schedule: `gh workflow run health-alert.yml`. Its log says "a new watch" and then one
   line every 15 minutes.
3. Five hours on: that run ended green, and a run named "Game health watch" by `github-actions[bot]` is running. Its log begins
   "handed on by run N".
4. The next nightly runs of both workflows.
