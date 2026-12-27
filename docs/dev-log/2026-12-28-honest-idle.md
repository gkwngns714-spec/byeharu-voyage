# An honest idle (migration 0609; 2026-12-28)

**State: built, not deployed.** A play-tester started from zero and played two hours (her step log: `playtest2-shots/steplog.txt`).
Six of her faults are mended here. Each was read in the live bodies before it was touched; all six are real, none came from her
local setup (her setup notes, "1 trip in 1" storms and a world that stands still while the tab is shut, are not among them).

## What she found, what it was, what it is now

| # | she saw | the cause, read in the code | now |
|---|---|---|---|
| 1 | One press of Make ready (796 coin) left both ships at 81 / 180 and 88 / 196 with about 300 days of stores; the next cargo was 119 units, not 150. | `cmd.make_ready` (0566) asked `cmd.do_provision` for FULL: `store_ratio` 0.45 of her hold. Production keeps stores IN the hold (`ship_stores_separate` false, 0508). | The supplies fix asks DAYS `make_ready_days` (a new knob, 7). Due only while her casks are under those days; never sells or throws away stores. No supplies line for a fleet whose job is working (the job buys its own way's stores first). The line says the days she will hold and the tons they take of her hold, before the press. |
| 2 | A fleet idle for five minutes under "Repeat", no Send, no reason (2 of 2). | (a) `cmd.replace_lines` (her Send) cleared her orders and left her standing job. (b) A Repeat that cannot start (prices low, nothing to buy, the purse) waits 10 minutes (`public.job_wait_s`); the reason was served (`world.workers.wait`) and drawn nowhere; `canSend` hid Send while a job waited. | (a) A route sent in place of what she was doing ends her standing job too; a refused route leaves it. (b) Her row says it, on Fleets and on HQ: "Repeat waits · nothing to buy now · asks again in 8m", "Repeat stopped · …", "Repeat · next run soon", with Send beside it. The 10-minute wait itself stays (it is the database's budget). |
| 3 | Store goods did nothing on a Repeat fleet: the tray closed, storage stayed 0 / 750, no message (2 of 2). | The Cargo tab stored through `cmd.issue`. With her job's orders waiting (her minute in port), the STORE was queued BEHIND them and answered ok. Proof 303 `HI_STORE_NOW` shows the old door doing exactly that. | `cmd.move_stored`: STORE or TAKE run at once by the verbs' own bodies, whatever waits in her queue. |
| 4 | While away: "Money +10,896" was the last 10 minutes; "Done: 3 runs +35,184" was since the first absence. | Money is the device's mark; Done was `world.away_report`, whose window is "since she last pressed OK on HQ". | `world.away_done(since, until)`: Done is asked for the card's own window, and the records its History press opens are of that window too (entries, bars, the figure at the head). #1059 is untouched: the card opens for news, for something new that needs her, or after an hour. |
| 5 | After the week turned, fleets in mid-trip read "No plan · Earned 0" (2 of 2). Under a Repeat, Planned +49,773 stood beside Earned +88,368. | HQ's row printed only the plan of THIS week (`fleet_weeks`). Planned is one run of a Repeat; Earned is every run. | Her row says where she goes: this week's plan, else the stops still ahead by her own orders (the leg she sails and every SAIL queued), else her Repeat's two ends. "No plan" is a fleet with none of them. Earned 0 for a new week stays. Under a Repeat the figure is her last plan's alone, labelled "Planned, one run". |
| 6 | History did not add up to the purse: the starter rewards (+11,000, +5,000) had no line; 475 coin of costs were missing after two trips; Net +44,989 stood beside Earned +375,442. | History lists EVENTS, each with the ledger rows that name it. Rows that named no event: the starter chain's `VOYAGE_REWARD`, and every sale's `TAX` and `WAGES` (her 475). The Money card's Net is the coin in and out of the entries LISTED (cargo bought and not sold, the 200,000 square), not the week; Earned is the profit on goods sold. Both were right; nothing said which was which. | A paid starter step writes one event, `STARTER_REWARD`, that its row names: "Starter reward: Second ship." (from now on; the rewards already paid stay without a line). A sale's tax and wages name its SOLD event: the sale's line moves what the purse moved. The Money card says "Coin in and out, the N entries listed. Earned is profit on goods sold." |

## Decided by default (the owner may reverse each)

- **A week of stores.** `make_ready_days` 7: about 2 tons on a starting ship (1% of her hold), a few coins. It covers a leg of five
  sailing days. A longer leg is topped up by its own SAIL, as always (`cmd.do_sail`, `public.supply_need`), so no fleet is left
  unable to finish a plan: the plan's stores were never Make ready's to buy. 0 turns the supplies line off.
- **Send needs no line.** The brief offered her plan's days through a prop. The SAIL already buys its own leg's days at the quay, and
  Send's Make ready is drawn only when the Sail is refused; a second figure for the same stores would be a second authority. So the
  door takes no days and `SendBody.tsx` is not touched.
- **Any standing job ends on a Send**, not only a Repeat (`fixed`): a route sent "in place of what she was doing" is in place of that.
- **A waiting Repeat shows Send.** Before, only a stopped one did. For a minute between two runs the card also reads "Repeat · next
  run soon" with Send: she is free then, and it says so.
- **Done counts sales landed.** `runs` in the card's window is the distinct instants of her SELL rows, not the job's counter of
  starts (which also counts the sail back). Every fleet with coin moved in the window has a line, a plain plan's too.

## The other callers of FULL (read, and left)

- `PROVISION <fleet> FULL` typed, or pressed in the Inn's Supplies fold: her own order, with its dry run beside it. Left.
- `cmd.do_sail` and a standing job ask DAYS for their own leg. `public.npc_provision_for`, the crown's and the cargo ships ask DAYS.
  None has the fault.

## What is proven, and how

- **The migration's self-test** (rolled back): 16 hunks in 6 bodies once and reversing; no other function, grant or knob moved; the
  two doors authenticated alone and among the client's entry points; a probe company through every part.
  `node scripts/ops/harness/live-like.mjs 0609`: **231 to 280 ms** over the untidy world, the voyage under way as it was.
  Its note there: "casks at 1 day, hold 215 tons: Make ready billed 7 days, 1.680 tons of hold, 6 coin; a starter step paid 1,000
  with its History line; a sale of 54 (tax 8, wages 0) is one History line of its net; a route to SET ended her job".
- **Proof 303** (10 markers, 0.4 s): `HI_READY_DAYS` (7 days, 1.68 tons where FULL would have filled 81.9), `HI_READY_KEEPS`,
  `HI_READY_CARGO`, `HI_STORE_NOW` (the old door queues the STORE behind a waiting SAIL; the new one stores at once),
  `HI_STORE_REFUSED`, `HI_WINDOW`, `HI_REWARD`, `HI_SALE_ROWS` (a sale of 196, tax 29, wages 20: one line of 147; no row of hers
  without an event), `HI_STORED_SALE`, `HI_SEND_ENDS`.
- **`tests/honest.idle.spec.ts`**: the rules with no page (the Repeat's sentences, where she goes, the reward's line, the window's
  link); the doors against the build's own world; and the screens at 390 x 844 and 1440 x 900 (a waiting Repeat on Fleets and HQ
  with Send, Make ready's bill, the away card and its records in one window, the Money card's caption).

## Not exact

- **Planned under a Repeat is labelled, not made comparable.** The server keeps one Planned figure a plan; a Repeat's later runs add
  nothing to it. Once the Repeat has ended, the week's Planned still counts it once. Making the pair one sum needs the job to
  carry its planned figure and add it at each run (a change under the quay's lock): left out, said here.
- **Rewards and sales before the deploy keep their old rows.** History adds up from now on, not backwards.
- **Other rows still name no event**: a captain's slot (`SLOT`), a debt collected later (`port_fee_collect`, `sea_dues_collect`), a
  pirate's pay. Rare; not in her log. Left.
- **The window's clock is the device's.** `since` and `until` are the device's instants; the server reads its own ledger between
  them. A device clock off by seconds moves the window's edges by as much.
- **"Top up" is refused by nothing new**: a hold with no room beside her cargo is billed nothing (no line), not told why.

## Deploy

1. `scripts/ops/harness/honest-idle/before-0609.sql` (read only): head `…0608`, every anchor 1, `stores_in_hold` true.
   The hunks were written against the bodies at 0607. If 0608 moved a line one names, that anchor is 0, and 0609 refuses itself with
   nothing changed: say which, and the hunk is rewritten.
2. `~/bin/bv-deploy.sh <pr>` (the migration first: the client calls the two new doors).
3. `after-0609.sql` at +1 and +30 minutes. It changes live play (Make ready, Send over a job): the 30-minute after-check applies.

## Undo

`scripts/ops/harness/honest-idle/rollback-0609.md`. Quick for Make ready alone: `make_ready_days` to 0 (owner).
