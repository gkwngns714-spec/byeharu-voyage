# 2026-12-15: Fleets and Cargo (UX plan slice B8)

Plan: `docs/design/ux-review-2026-12-15/PLAN.md` sections 7 (Fleets, Cargo), 9, 11 (B8), 12. Client only: no migration, no production read,
no switch or knob touched.

## What Fleets is now
One row a fleet, Make ready on top, and after the rows the one door to a second fleet.

- `src/components/fleet/FleetRow.tsx` (new, pure props): her picture with her name, where she is, when she arrives, Hold / Hull /
  Supplies, and Send. `features/fleets/FleetCard.tsx` is now only the reader that feeds it (served worker row, `fleetDue`, `openSend`).
  Her state is the served one (`fleetBerth.ts`, `public.fleet_state_of`); nothing derives a second one. HQ adopts the same row in B6 / A2.
- Gone from the card: ship rows (the short head), top cargo, income. Gone from the page: the sort chips, the Room card, the New fleet fold.
- The fleet tray (`FleetFold.tsx`, the page a press on her picture opens in place): her ships as name, hull and hold, and Rename (once; it
  was also on the whole-fleet page).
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
  drawn from the shed's own read (`world.warehouse`, as HQ's Storage bar does) at her HQ city (`world.player().hq.at`, which is the founding
  city, as `home_port_of`). "Bring home" still shows only for goods stored away from home.

## Decided by default
- The fleet tray stays the in-place `DetailPage` the page already mounts; the one-`Tray` kit change is A6.
- A loading fleet (a worker's job) shows where and when like any other; the job's good and bar went with `jobs`.
- Class text on a ship's row is `shipStats`, so a ship's row is name, hull, hold at launch.

## Specs
Changed: `starter.fleet` (the offer is on Fleets and nowhere else), `fleets.design` (no ship head, income, Room or sort),
`ux.leg2.cargo` (empty Storage listed, no sort chips, Prices only at sea), `cargo.bringHome` (two blocks: home empty, away holding goods),
`ux.leg0.hq`, `ux.leg6.find` (no Fleets or Cargo sort). Skipped with `fleetPages` (a ship's or the whole-fleet page): `fleets.page`'s
one-ship test, `fleets.move` (lit), `fleet.supplies`, `fleet.supplyRoom`, `layout` (FLEETS), `wide.layout` (FLEETS), `raid.order.lit`,
`lit.screens` (fleet's page places), `fight.log.page` (dark picker). `fleets.room` and the rest of `fleets.page` skip with `room`.

## Not covered
- The Prices-only tray for a fleet at sea is proven as the rule (`goodActions`), not by driving a fleet to sea in a browser.
- An HQ city that is not the founding city (`hq.at` against `home_port_of`): the plan has no case where they differ at launch.
