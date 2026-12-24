# 2026-12-24: two rare nightly reds were the sea's dice

No migration, no client change, nothing written to production. Production already has every file named here and is
not touched: the patches act only where the chain is applied from zero.

## The cause, one for all of them

A probe sails a fleet and settles her one second after the eta it read at her departure:

    select v.eta into v_eta from public.voyages v where v.id = v_voy;
    perform voyage.settle(v_fleet, v_eta + interval '1 second');

`voyage.settle` first walks the voyage-days on the way, and `voyage.hazard_roll` may draw something on each
(`hazard_p_max` 0.06 a day; the voyage id is `gen_random_uuid()`, so every apply rolls anew). A STORM or a CALM adds
delay hours, `voyage.recompute_eta` moves the eta, `p_now >= v.eta` is false, and she has not arrived. Whatever the probe
reads at her arrival is not there.

## 1. Migration 0486's self-assert (chain-baseline run 51467451977, 2026-12-24, from zero)

The night's text: `0486 self-assert FAIL: left alone, the safe default was not settled: {... "state": "open" ...}`.

Proven with `scripts/ops/harness/frozen-dice/proof-0486-dice.mjs` (PGlite, the cached world before 0486, the whole file
in a rolled-back transaction, 6 applies a case):

| case | result |
|---|---|
| as written, the world's own dice | 6 of 6 green |
| as written, a calm made on the second trip | 6 of 6 red, the night's text, the choice "open", her voyage SAILING with a CALM day and delay hours |
| as written, a calm made before the file | 6 of 6 red one step earlier: "her pick was not settled at her arrival" |
| patched, a calm made before the file | 6 of 6 green with the receipt; `hazard_p_max` after the file is what it was before |
| patched, the second trip settled one second before her eta (mutant) | 6 of 6 red with the night's text |

The patch (`src/lib/db/frozenAsserts.ts`) is 0019's: one line, `hazard_p_max` 0, inside the probe the file rolls back.

## 2. The same trip in 0478 and 0554

Found on the way: 0478's self-assert failed once on this PC while the world for the proof above was being built
(`0478 self-assert FAIL: dark, an arrival or a sale wrote the logbook or told it, or the read is not {"on": false}`).
`scripts/ops/harness/frozen-dice/calm-before.mjs <number>` makes a calm on every day before the whole file (3 applies):

| file | as written, own dice | as written, calm | patched, calm |
|---|---|---|---|
| 0478 | 3 of 3 green | 0 of 3: the text above | 3 of 3 green |
| 0554 | 3 of 3 green | 0 of 3: "her arrival did not settle the answered event by her order to the ducat" | 3 of 3 green |
| 0526 | 3 of 3 green | 3 of 3 green | needs none (it reads the voyage's status) |

0478 and 0554 carry the same one line. Neither has reddened a night yet.

NOT SWEPT: sixteen older files also sail and settle a probe with no hazard knob (0007, 0018, 0127, 0128, 0154 (patched
for a fair wind at the arrival, another roll of the same dice), 0155, 0158, 0210, 0330, 0334, 0339, 0353, 0501, 0511, 0541, 0563). `calm-before.mjs` answers each
in about a minute; none of them has a recorded red of this kind.

## 3. Proof 206 (run 50170599594, 2026-12-17, "duplicate key voyages_one_sailing_per_fleet")

The log: `PASS: CF_DARK — her voyage ended SAILING`, then the duplicate key at the proof's next `voyage.depart`.
The dice kept the dark trip out; the proof then set her fleet DOCKED by hand, leaving the voyage SAILING, and called
the server-only `voyage.depart` again on the same fleet.

Reproduced on the head world: with a calm made on purpose the proof as it was is red 6 of 6, with that marker line and
that error; with the world's own dice it was green 6 of 6.

Not a player's sequence. At the head the only caller of `voyage.depart` a player reaches is `cmd.do_sail`, and it
departs only `if f.status = 'DOCKED'`; a fleet is DOCKED only after her voyage is ARRIVED. Played through the command
door under the same calm: her SAIL is done, the calm keeps her out past her first eta (voyage SAILING, fleet SAILING),
a second SAIL is kept as a pending order, and there is still one SAILING voyage and no error.

The fix is in the proof's own set-up: `hazard_p_max` 0 inside the transaction `proof.mjs` rolls back, read back; the
header no longer says the proof reads no dice; and CF_DARK now refuses a trip that did not arrive (before, it printed
its PASS over a voyage that never reached the arrival arm it is about).

## Where the patches reach

- PGlite: `src/lib/db/applyChain.ts` and `scripts/db/apply-chain.mjs` apply `sqlToApply(file)`.
- Real PostgreSQL from zero: `scripts/ci/patch-frozen-asserts.mjs` rewrites the runner's working copy in
  `migrations-apply-proof.yml` ("Patch the frozen self-asserts") and in `chain-baseline.yml` (MODE=zero). Run on a copy
  of the chain here: each of the three files gains exactly the one line.
- Production: `supabase db push` reads the files, never the list. Nothing changes there.
