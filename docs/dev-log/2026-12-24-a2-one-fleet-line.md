# One fleet line (UX plan 2026-12-15, item A2)

Plan: `docs/design/ux-review-2026-12-15/PLAN.md` section 8 and item A2; `STRUCTURE.md` 3.3. Client only: no migration, no server change.

A fleet in one state now reads the same words wherever it is shown. The words come from one file,
`src/domain/fleet/fleetLine.ts`; they are put on the glass by one file, `src/components/fleet/FleetRow.tsx`
(`FleetRow` as a card or a compact row, and `FleetLineText` under a title that already carries the fleet's name).

## The words

| State | The line |
|---|---|
| in port | `Lisbon` |
| at anchor | `anchored · 33.0°N 15.0°W` |
| at sea | `to Agadir · 10m` (`· due` once the hour has come) |
| no place | `adrift`, `cannot sail` (the served status in plain words, never the code) |

Beside the line, each in a cell of its own, its **notes** (what else is counting, each named): `Ready in 42s`, `Repairing 12m`,
`Busy 12m`, `In battle 12m`, `Navy arrives 11m`, `Peace 5m`. A note never takes the arrival's place. See the third pass.

Seen on the old code (same fleet, same moment, a throwaway spec with the old test ids, red):
HQ `to Agadir · 10m`, Map corner `to Agadir · 10m`, Fleets `Lisbon Agadir 10m`, Cargo `At sea · Lisbon → Agadir · 10m`.
On this branch all five places and Trade print `to Agadir · 10m` (`tests/fleet.oneLine.spec.ts`, 390 and 1440).

## The 13 renderers of STRUCTURE 3.3, before and after

| Renderer | Before this slice | Now |
|---|---|---|
| `FleetCard.tsx` (Fleets) | `FleetRow` (B8) with its own from / bar / to / due cells and `features/fleets/fleetLine.ts` | `FleetRow size="card"`, the one line |
| `MyRoute.tsx` (HQ) | `whereLine` in its own markup | `FleetRow size="compact" lead`, Send as its right-hand cell |
| `CargoScreen.tsx` | its own `useWhere` and arrow | `FleetLineText`; `useWhere` deleted |
| `FleetsCorner.tsx` (Map) | `features/map/fleetLine.ts` | `FleetRow size="compact"` |
| `CityHarbour.tsx` (Map, a city's own ships) | `features/map/fleetLine.ts`, bound ships only | `FleetRow size="compact"`, every own ship |
| `VoyageTray.tsx` (Map, a fleet's tray) | title line plus In port / Anchored / Bound for / Arrives facts | `FleetLineText` in the title; the four facts that repeated it are gone, Sailed and At sea stay |
| `CityScreen.tsx` (HQ with no city) | `whereLine` in a `Row` | `FleetRow size="compact"` |
| `SendBody.tsx` (Send, "Now" row) | `whereParts`, no clock | `FleetLineText` |
| `Queue.tsx` (orders, the passage row) | "Sailing to X" and "in 4m" | `FleetLineText`; the miles line stays |
| `TradeStatus.tsx` (Trade) | "In port Lisbon"; "to X, arrives in 4m"; "to X, next stop Y in 4m" | `FleetLineText`; Trade's own cell "then X" when the trip ends past the stop |
| `FleetMore.tsx` (hidden: `fleetPages`) | `whereLine` + `fleetDue` | `FleetLineText` |
| `WorkerRow.tsx` (hidden: `hqBooks`, `jobs`) | a job's sentence and the job's bar clock | a fleet that only sails (action `sail`) prints the one line; every other action is her job's sentence and stays (below) |
| `CommandScreen.tsx` `TradePlace` (Trade's top bar) | "At sea → X" | the line's words without its clock (`fleetPlace`): "to X", and "then Y" when the board's city is past the stop |
| `HoldBills.tsx` `FleetWhere` (hidden: `jobs`; a 14th, not in the list) | "At sea  Lisbon → X  arrives in 4m" | `FleetLineText`, "from Lisbon" beside it |

Also moved onto the one line, though not in the 13: Find's fleet rows, the Company page's ship list (hidden), an armada's member rows (hidden).

Deleted: `src/features/fleets/fleetLine.ts`, `src/features/map/fleetLine.ts`, Cargo's `useWhere`,
the words `cargo.atSea`, `command.sailingTo`, `desk.nextStop`. Added: `fleets.from` ("from {city}"), `desk.thenTo` ("then {city}").

## Decided by default (the owner may reverse)

1. **At sea the line is `to Agadir · 10m`.** HQ, the Map and its tray already said it; Fleets and Cargo change to it.
2. **The city a fleet left is not in the line.** Only two reads serve it (the workers read on Fleets, the cargo read on Cargo), so a
   line that named it would differ between screens. It is kept, on those two screens, as its own cell beside the line: `from Lisbon`.
3. **Battle, port time and peace countdowns** stood on Fleets only; they are the line's notes now, and every screen prints them.
4. **Fleets, at sea:** the progress bar stands under the line (it stood between the two city names).
5. **Map tray:** the flag of the city the line names stands before the line, in place of the flags in the removed facts.
6. **Trade:** "In port" before the city's name is gone (the line is the city's name). On a trip with a stop on the way the line names the
   stop and its clock, as every other screen does, and Trade adds "then <last city>".
7. **HQ rows stay text rows** (the compact `FleetRow`), not the Fleets picture card the plan's table suggests: B6 set HQ's height.

## Second pass (owner: "fix what is left")

- **Trade's top bar** says where she is in the line's words: `Lisbon` in port, `to Malaga` under way. It carries no countdown: the
  shell has one clock (the week's; `nav.geometry.spec.ts` forbids a second). The board under it shows the city her trip ends at; when
  that is past the stop she is sailing to, the bar says `to <stop>  then <last city>`, as Trade's line does. `desk.atSeaTo` is gone.
- **`FleetWhere`** (the Assign sheet and a worker's sheet) is the one line with `from Lisbon` beside it. Its clock is the voyage's
  arrival, as everywhere, no longer the worker bar's. `corp.at`, `corp.atSea`, `corp.arrivesIn` are gone.
- **`WorkerRow`**: its line is `note ?? row.stopSaid ?? wait.sentence ?? actionWord(row.action)` (`WorkerRow.tsx`), and `actionWord`
  (`workerRows.ts`) is the job: `best` "Best run", `near` "Trade near Lisbon", `fixed` "Pepper · Lisbon → Setubal · Sell", `round`,
  `haul`, `fetch`, `land`, `none` "Idle". One case said the fleet's state: `sail` ("Sailing · Porto"). That case prints the one line
  now, and the bar's clock beside it is dropped there so the time is said once. The bar and its clock in every other case are the
  job's trip (`row.bar`, world.workers' stamps; the land party has one too), and the glyph at the right is the served state.

## Third pass (the review of #1035 at 5c2419df)

Each finding was checked against the code; all seven were right.

1. **HQ's row was 158 px, 146 before (the CI red, `hq.weekNews.spec.ts`).** The lead row was drawn on the list `Row`, which has a
   52-px floor and 8 px above and below. It is drawn with its old markup again (name, line under it, Send at the right).
   Measured: 146 as served. The spec is untouched and passes.
2. **In a battle at sea the battle's clock replaced the arrival's.** The line is always where and when (`to X · 3m`); the battle, the
   navy, peace, port time and a repair are notes beside it (`fleetLine(...).notes`), on every screen.
3. **The Fleets card's task box was 44 to 80 px.** It is 68 px in every state: three rows of their own (the line; its notes; the
   city she left and the bar), each holding its longest real case on one line at 390.
4. **Specs.** `trade.flow`: the stop's clock and "then <city>" are read as one sentence and pinned together. `fleet.oneLine`: a
   screen is read only once its own address is on the glass and inside its own block for the fleet; Trade and both `from` cells
   must be there.
5. **A repair read "Lisbon · 12m", then "Lisbon · due".** It reads `Repairing 12m`, then `Repairing` (any other hold: `Busy 12m`).
   A fleet with no place read `unable_to_sail`; it reads `cannot sail` (`adrift` for ADRIFT).
6. **Trade's 40-px strip held 54 to 72 px.** On a phone the top bar says where (`to X`, `then Y`) and the strip beside her name
   says when: the line's clock and its notes, two lines at most. No place is said twice on that face. On a wide glass the pane
   still prints the whole line.
7. **`Armadas.tsx` `useWhere`** (hidden) prints her lead's line.

**Where the notes stand, and the room each place keeps** (`tests/fleet.lineHeight.spec.ts`, 390 px, the two longest city names in
`data/ports.json` and every countdown form, measured):

| Place | Shape | Height in every case |
|---|---|---|
| HQ | the line under her name; the notes at the right of her Earned / Planned figures | row 146, heading 48 |
| Fleets | three rows: line, notes, `from` + bar | card 261, task box 68 |
| Cargo | the line, notes and `from` as whole cells that wrap, in a box of two lines | block 249, box 40 |
| Map tray | the same, two lines | head 40 |
| Trade (phone) | clock and notes, two lines | strip 40 |

Lists that are not fixed shapes (the Map's corner, a city's own ships, HQ with no city, her orders, Find) print the notes after the
line and may take a second line while a note stands.

**Decided by default:** past its instant a note keeps its word and drops its clock (`Repairing`), rather than "due". On a phone
Trade has no strip in port (as before), so a note in port is not on that face; it is on HQ, Fleets, Cargo and the Map.

## Left

- `MapScreen.tsx` was not touched: `FleetsCorner`, `CityHarbour` and `VoyageTray` read the served fleet from the world store by id.
- `actionWord`'s `sail` words ("Sailing · Porto") still stand on a worker's sheet title line (`corp-sheet-action`, hidden).
- HQ: a fleet whose job repeats a route (the Repeat chip, hidden with `jobs`) and that is in a battle with the navy on her way may have
  her notes pushed to a second line at 390 (reasoned from the widths, not measured).

## Checks

At d9fae5cc: CI `build` and `acceptance` green (all eight shards, db, npc). Locally, one group at a time under the PC's shared lock,
2 workers, on a served build: 176 passed, 0 failed, 31 skipped; every skip is the launch list's (`hiddenAtLaunch`).

The specs this slice edited that the launch list skips were run once on a throwaway build with their parts shown (nothing of it is
committed): `trade.friendly` (390, 1280), `trade.flow`'s far trip (390, 1280), `desk.plan` and `hq.fleetSheet` (390, 1280) pass.
`trade.map` fails there at its line 54 (`good-detail` is not on the glass after `sailFromHold`), in `Bill.tsx`, which this branch
does not change; it was not run on main with its part shown, so whether it is older is not known.

Not exercised by any run: `trade.flow`'s pin on a trip with a stop on the way (the far trip the world gives is one leg, so the
`orders > 1` branch did not run).
