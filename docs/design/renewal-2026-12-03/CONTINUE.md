# UI renewal: how to continue on any computer

Written 2026-12-03 at session close (owner: "wrap it up, and make procedure to continue this on a different computer, then turn the pc off").

## What the owner decided (his words, 2026-12-03)

- "the ui truly is bad. I want a renewal." / "make this game like actual game in design"
- After seeing the three directions: "this looks like a proper game. go, change all. change everything! do all until everything is live!!! ... you may delete, alter, add anything you want that you think it is best for the game, change completely, GO!"
- Chosen direction: **B, the port is a place** (`b-port.md`, `b-port.mock.html` in this folder), plus fleets always the brightest named things on any map (from A) and thick bars / income by fleet (from C).
- Correction: "the picture portraits as ships, but it is fleet - multiple ships." **A fleet is never drawn as one ship.** Flagship in front, her other ships behind (real count, real hull classes), a count mark. On the quay a fleet's ships moor together at one berth. On the map one group mark with the count. One `FleetPicture` component, used everywhere.
- No asking, no checkpoints. Ship slice by slice until the whole game is live in the new language.

## True state at close

- **Nothing of the renewal is live.** The live game is still the old UI (`version.json` id `91a44df`, 2026-12-02).
- Slice 0 (foundation) is on branch `renewal-foundation`, **draft PR #903**. It was made a draft on purpose so it cannot merge unfinished.
  - Commit 1: the foundation as built (tokens, primitives, art kit, one top bar, error boundary, gallery `/ui`).
  - Commit 2: fixes after the adversarial review.
  - Commit 3 (`f796a076`): **WIP, not verified.** The session was stopped in the middle of fixing browser specs. Typecheck passes. The browser specs were not run to the end on this commit. Nobody has looked at the screens of this commit.
- The review of the old UI and its eight breaches of the owner's UI laws: `docs/design/ui-review-2026-12-03.md`. None are fixed yet.
- Main's Acceptance run was already red before this work (#901 and 0541). Tell those reds apart from new ones.
- Other open PRs that touch UI files: #902, #900, #862, #566, #511 (draft), #484. On a conflict the renewal's language wins.

## Procedure on the other computer

1. `git clone https://github.com/gkwngns714-spec/byeharu-voyage.git` (or `git pull` in the clone that is there), `npm ci`.
2. Read, in full: this file, `README.md` and `b-port.md` in this folder, `docs/design/ui-review-2026-12-03.md`, row 394 of `docs/OWNER_REQUESTS.md`, and `CLAUDE.md`.
3. Open `b-port.mock.html` in a browser: that is the target for HQ, Trade, Map and Fleets at 390x844 and 1440x731. The scripts that drew it (with the SVG art) are in `src/renewal-b-port/`.
4. Finish slice 0:
   - `git worktree add ../wt-renewal-foundation renewal-foundation` (junction or install `node_modules`).
   - Build WITHOUT `.env.local` so the build is a private local world, never the live game.
   - Run the browser specs the branch touches, fix what is red, look at `/ui` and the main screens yourself, headless, at 390x844 DPR 3 and 1440x731 DPR 2.
   - Mark #903 ready, wait for all checks, `gh pr merge 903 --squash` (client only, merge publishes), then confirm `https://gkwngns714-spec.github.io/byeharu-voyage/version.json` shows the merge commit.
5. Slice 1, first step (a barrier, before anything else): build `FleetPicture` in the art kit as described above. One authority.
6. Slice 1, then four builders in parallel on disjoint folders, each in its own worktree, each to its B mock: HQ (`src/features/city`, `src/app/Hq*`), Trade (`src/features/command`), Map (`src/features/map`, `src/chart`: paper chart, keep fog, reach rings, HQ mark, day and night as a paper tint), Fleets (`src/features/fleets`). Each: build, look at it headless at both sizes, adversarial review against the mock and the laws, fix, PR, all checks, merge, verify live, clean up. The eight law breaches are fixed in the rebuilt screens.
7. Slice 2: every other screen in the same language (Stats, Rank, History, Codex, You, Levels, Profile, Land, every building fold, welcome, auth, arrival, away and battle cards).
8. Slice 3: delete the old (Office `/office` and `/port`, the forks and dead code listed in the review, gallery routes out of the player bundle, lazy routes), then one whole-game walk.
9. After each slice: one line on top of `docs/WORK_QUEUE.md`, and tell the owner the true deploy state.

## Owner's UI laws (binding on every screen)

1. A press only selects. It never re-flows or restructures the page, and nothing follows the scroll.
2. Nothing scrolls sideways. Chips wrap.
3. Labels are 1 to 2 plain English words, through `src/lib/i18n/dict/*`.
4. HQ opens in place as folds. A route is shown on a small map where it is chosen.
5. Figures, not sentences.
6. No spaghetti: one authority per concept, delete the old, no flags, no fallbacks.

## Rules that do not live in this repo

- Talk to the owner in English, short and plain. Never claim live without checking the published build.
- Production is read-only for this work: no knobs, no economy switch, no migrations.
- Test browsers headless only.
