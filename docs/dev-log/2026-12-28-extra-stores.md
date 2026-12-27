# Extra supplies go ashore (migration 0612; 2026-12-28)

**State: built, not deployed.** 0609 stopped Make ready from filling a hold with stores. It could not mend the ships already filled:
nothing in the game took stores off a ship. A live company's two ships hold 161 and 298 days in 79 of 180 and 83 of 186 tons.

## Was there a door already?

No. 0092 (a standing route's keep level), 0225 (supplies are the SAIL's own) and 0516 (a job's settings: crew and days) all BUY
stores up to a level; none lowers them. The only bodies that lower `water_t` are the voyage's own eating (`voyage.settle`) and a
round's (`public.round_stores`). So one door is new: `cmd.land_stores(fleet, dry)`.

## The rule

- **Keep:** `make_ready_days` (7), and never under what her Repeat provisions for its longest leg (`public.fleet_trip_stores`, out and
  back: the figure the job itself buys to). Water and food each come down to those days, hull by hull; neither is ever raised.
- **Shown only when it frees a twentieth of her hold** (5%: 9 tons of 180) and she lies in port. Decided by default: under that the
  press is not worth a line (a week of stores is 2 tons; a ship a SAIL topped up for a long leg holds 3 to 6).
- **No coin is paid.** The line says so before the press: "Nothing is paid for them."
- **Her own press, one fleet at a time.** It is not part of Make ready's one press, no job calls it (asserted: no function calls the
  door), and the door refuses a press with no fleet named.
- **Not offered:** a fleet with an order waiting and no Repeat (her plan's legs are not read here: she presses before she sends, or
  when she lands); a job that is not a Repeat and is not stopped; stores in their own space (they take no cargo room).
  If too much were ever landed, the next SAIL buys its own leg's days at the quay, as always: a few coins, no fleet stranded.
- **One History line,** no money beside it: "Gaivota put 79 tons of supplies ashore, kept 7 days."

## Where it is drawn

On Make ready's bill (Fleets, and Send's when the Sail is refused): "Supplies · 289.3 days take 79 tons of hold · Nothing is paid for
them." with the press "Keep 7 days". After the press the world is read again, so her hold is right on every screen that reads her
fleet (Fleets, Send, Trade, Cargo: they all read the same served hold). **Left out:** a second press on the ship's page and on the
card's Supplies line. One place is enough to find, and the card keeps its fixed shape.

## Proven

- The migration's self-test (rolled back) and `node scripts/ops/harness/live-like.mjs 0612`: **107 ms**.
- Proof 306, 6 of 6: `LS_BILL` (289 days, 81 of 180 tons: 79.04 tons would go ashore), `LS_LANDS` (free hold 99 to 178.04 tons),
  `LS_FREE` (purse and ledger as they were, one event), `LS_REPEAT`, `LS_NOT`, `LS_REFUSED`.
- `tests/extra.stores.spec.ts`: the door against the build's world; the screens at 390 x 844 and 1440 x 900 (the line whole on the
  glass, the hold figure on her card falling from 81 / 180 to 2 / 180, the History line).

## Not exact

- A plain plan's legs are not measured: a fleet with orders waiting is simply not offered the press.
- The mark (5% of her hold) is a judgement, not a measurement.

## Deploy and undo

`scripts/ops/harness/extra-stores/before-0612.sql`, then `~/bin/bv-deploy.sh <pr>`, then `after-0612.sql` at +1 and +30 minutes.
Undo: a new migration reverses the one hunk of `public.client_rpc_entry_points` and drops `cmd.land_stores(uuid, boolean)`; the
client's line is not drawn without the door. Stores put ashore are not given back.
