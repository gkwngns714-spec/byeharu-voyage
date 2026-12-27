# The dead ends a newcomer met (play-test of 2026-12-27)

Client only. Branch `no-dead-ends`. The play log: `~/dev/playtest-tools/play.log`.

## Fixed, each reproduced first

1. **No Send after Repeat's five runs.** An ended Repeat is a job stopped on `E_RUNS_DONE` (0596); `world.workers` still serves its
   `action` and `state: stopped`. `canSend` asked for `action === null`. Now Send stands whenever she lies in port and will not act by
   herself (no job, or a stopped one), and her row says "Repeat ended · 5 runs" (the figure read off the served sentence). A job
   that works or waits is as before.
2. **Search did nothing for a good not sold where she lies.** It navigated to Stats, which the launch list hides. Now it opens the
   good's Prices table (`live/prices`, Trade's own): the server's rows, no best.
3. **The arrival card's Trade press opened the fleet in hand.** It now puts the fleet that arrived in hand (by the name her events
   carry; the arrival that sold, where a card holds several).
4. **"Done +16,000".** The starter steps' pay (0476), all five met at once. The top bar now says "Starter reward +16,000" over what
   it was for ("Job delivered · Trade profit · Trading reached · Captain hired · Second ship", the served `just`). NO HISTORY LINE:
   History lists the served events and the payment (ledger kind VOYAGE_REWARD) writes none; that needs a migration.
5. **"Owed 631".** The figure is a press; its tray says to whom (the cities she called at), for what (dock fees and supplies she
   could not pay) and how it is paid (from her next sales, first). Only the sum is served, so no city is named.
7. **"The course touches land near 33.25, -9.00 (segment 1)", Safi to Gibraltar.** Reproduced without a browser. Her course is
   proposed on the grid with the seas shut to her closed, which is sampled four times finer; the finer count was `ceil(nm x 4 / half
   a cell)`, which is no multiple of the server's `ceil(nm / half a cell)`, so the browser and `voyage.path_refusal` read different
   points of the same line. A line the browser passed crossed a corner of land at a point only the server read. With the seas shut
   to a new company, 84 of 2,160 proposed courses between harbours of the open squares were refused (Safi to Gibraltar, Ceuta,
   Tangier, Malaga among them); with the count a whole multiple of the server's, none. It happens on production: the same client,
   the chain's own raster, and `sea_conditions_bite` lit there. No production read was needed. `tests/sea.shutCourse.spec.ts`.

## Found out, not changed

6. **Three map squares are named "Macaronesia and the Canary Current".** N30W030 (open: Angra, Funchal, Ponta Delgada), N15W030 (for
   sale, 3 ports: Tenerife, Las Palmas, Saint-Louis) and N15W015 (for sale, "No ports here"). Read on a local world for a new company:
   N15W015 holds no harbour; the server calls it a `step`. Bought, it changes one thing: the Gulf of Guinea (N00W015: Accra, Cape
   Coast, Elmina) goes from "too far" (`E_SQUARE_FAR`) to "no port she can reach" (`E_SQUARE_NO_PORT`), so it still cannot be bought.
   And it costs the first, cheapest price (50,000): the next square then costs 200,000. To a new player it is worth nothing and
   costs her the cheap slot. RECOMMENDED (a migration, not taken here): a square is a `step` only when the square it leads to could
   then be bought by her; and give the three squares their own names ("Madeira and the Azores", "The Canaries", "The Sahara coast").

## Send for a job loses the bonus (decided, not built)

A stop's default "Sell all" is a queued `SELL`. `cmd.execute_order` runs it through `cmd.do_sell_answering` (0315:424), which for a
company goes straight to `cmd.do_sell` (0315:244: only a merchant's sale answers a request), and a merchant is never offered a hold
job (0466:315). The bonus is paid by `cmd.run_fulfil` alone (0598: it names the bonus for its one sale). So on arrival her cargo is
sold at the city's plain price, no bonus is paid, and the job stays open with its whole budget until its clock runs out. "Pays
27,292" against "Planned +2,841" is exactly that.

The smallest way to make Deliver a choice at a Send stop: let the queued SELL carry one more word (`SELL <good> ALL DELIVER`), and in
`cmd.do_sell_answering` let a company's line with that word take the same road a merchant's takes, for the open hold job of that
good at that harbour (through `cmd.run_fulfil`; what the job does not want is sold or kept as the stop says; no job there any more:
the plain sale, as today). One hunk in `cmd.do_sell_answering`, one in the order parser, and a third choice on the stop's face
beside "Sell all" and "Keep". `world.sale_totals` should then count the bonus in Planned by the same rule.
