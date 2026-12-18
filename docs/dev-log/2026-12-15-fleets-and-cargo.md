# 2026-12-15: Fleets and Cargo (UX plan slice B8)

Plan: `docs/design/ux-review-2026-12-15/PLAN.md` sections 7 (Fleets, Cargo), 9, 11 (B8), 12. Client only: no migration, no production read,
no switch or knob touched.

## What Fleets is now
One row a fleet, Make ready on top, and after the rows the one door to a second fleet.

- `src/components/fleet/FleetRow.tsx` (new, pure props): her picture with her name, where she is, when she arrives, Hold / Hull /
  Supplies, and Send. `features/fleets/FleetCard.tsx` is now only the reader that feeds it (served worker row, `fleetDue`, `openSend`).
  Her state is the served one (`fleetBerth.ts`, `public.fleet_state_of`); nothing derives a second one. HQ adopts the same row in B6 / A2.
- Gone from the card: ship rows (the short head), top cargo, income. Gone from the page: the sort chips, the Room card, the New fleet fold.
- The fleet tray: a press on her picture opens the kit's `Tray` over the page (`FleetTray` in `FleetsScreen.tsx`, `mode="docked"`: a
  bottom sheet on a phone, a side panel on a wide glass), so opening it moves no row. Its title is her name, once (the kit's
  `TrayTitle`, a marked name: `tests/names.whole.spec.ts` reads it). In it (`FleetFold.tsx`): her ships as name, hull and hold, and
  Rename (once; it was also on the whole-fleet page). Back, Escape and its close are one step (`useBackLayer`).
- **New fleet** (`live/StarterFleet.tsx`): "New fleet · Barca · n crew · 25,000 · Buy" (Confirm on the second press). It stands only on
  Fleets, after the rows. It is removed from HQ's desk and from the top of the Yard. It is asked at her HQ city when that city has a build
  yard (the same gate HQ used); the server still decides whether it is sold.
- The quest's last step (`fleet2`) now goes to `/fleets` and rings `starter-fleet-buy`.
- Kept test ids: `fleet-send-open` (on the row), `cargo-line`, `cargo-lie`, `cargo-fleet`.

## Hidden, not deleted (the launch list)
A new name, `fleetPages` (hidden): the whole-fleet page (`FleetMore.tsx`) and a ship's page (`FleetShipPage.tsx`: cargo, supplies, Stats,
Move). With it hidden a ship's row in the tray is not a press and the "Whole fleet" row is not drawn. `room` already hides the Room card
and the New fleet fold (`FleetRoom` now draws nothing, children included). `shipStats` hides class and "Lv N" beside a ship's name.

## Cargo
- Sort chips gone; goods are the dearest first.
- A fleet at sea: her good's tray offers Prices only (`live/goodActions.ts`, one rule read by the tray and the spec). In port, all four.
- The tray's head names the place once (it was the good's name twice); the line under it gives the units and the worth.
- Her home Storage is listed even when empty. The server's `world.cargo` lists a Storage only while it holds goods, so the empty one is
  drawn from the shed's own read (`world.warehouse`, as HQ's Storage bar does) at her home city. Home is ONE authority,
  `useHomeCode()` (`live/useBringHome.ts`): the home the Land's read names (`world.land().home.port`, the server's `home_port_of`),
  the same answer Bring home asks. Where no read names a home (the server's `land_enabled` false), none is guessed and no empty
  Storage is added. "Bring home" still shows only for goods stored away from home.

## Decided by default
- The fleet tray is the kit's `Tray` now (sent back once by the lead: tray, not an in-place fold). Make ready and the pages behind
  `fleetPages` still unfold through `DetailFolds`.
- The starter offer is asked at her HQ city (`world.player().hq.at`) when it has a build yard: that is where the offer is sold, a
  different question from Cargo's home.
- A loading fleet (a worker's job) shows where and when like any other; the job's good and bar went with `jobs`.
- Class text on a ship's row is `shipStats`, so a ship's row is name, hull, hold at launch.

## Specs
Changed: `starter.fleet` (the offer is on Fleets and nowhere else), `fleets.design` (no ship head, income, Room or sort),
`ux.leg2.cargo` (empty Storage listed, no sort chips, Prices only at sea), `cargo.bringHome` (two blocks: home empty, away holding goods),
`ux.leg0.hq`, `ux.leg6.find` (no Fleets or Cargo sort), `pages.standStill` (the starter offer late). Skipped with `fleetPages` (a ship's or the whole-fleet page): `fleets.page`'s
one-ship test, `fleets.move` (lit), `fleet.supplies`, `fleet.supplyRoom`, `layout` (FLEETS), `wide.layout` (FLEETS), `raid.order.lit`,
`lit.screens` (fleet's page places), `fight.log.page` (dark picker). `fleets.room` and the rest of `fleets.page` skip with `room`.

## Finished 2026-12-18 (the PR's last reds, and the hand-off's questions)
- `names.whole` ("Fleets › a fleet": 1 name, 2 wanted): the tray's title was a bare string, so the fleet's name in her tray was not a
  marked name and nothing checked it was whole. It is the kit's `TrayTitle` now.
- `pages.standStill` (Fleets): the test waited for the Room card's New fleet press, which is `room` (hidden; B8 made `FleetRoom` read
  and draw nothing). The one late block on Fleets is now the starter offer, so the test makes `world.starter_fleet` late (switch lit):
  no fleet row moves, the rows' card keeps its corner and width and only grows by the offer's row at its foot.
- Not B8's (the Assign sheet, untouched here; `jobs` is B4's): `ux.leg0.hq:49` "No run on every ask for 8 minutes" and
  `ux.leg5.needs:286` (it presses "Best run", which `answers` hides, on a day the sheet serves no run). The same red stood on B3's
  branch (run 49495884950). Both go with B4, which hides Assign.
- **"Store goods" on production** (read-only, 2026-12-18; definitions and switches, no function called): `land_enabled` is TRUE on
  production (the Land is hidden by the client's launch list only), and `world.land()` (STABLE) names `home` for every company
  (`home_port_of`). So `useHomeCode()` names her home there and her empty home Storage is listed where her home city keeps a
  warehouse. The quest step does not depend on it either way: it rings a good's row on Cargo (`cargo-line`, else `cargo-lie`, else
  `cargo-fleet`), the row opens Move, and Move asks the city's Storage itself (`world.warehouse`, STABLE). The server counts the step
  done on a STORED, TAKEN or CARGO_MOVED event.

## Not covered
- The Prices-only tray for a fleet at sea is proven as the rule (`goodActions`), not by driving a fleet to sea in a browser.
- `world.land()` was not called as a signed-in player on production (it needs her session); the answer above is from its served
  definition and the switch.
