# One fleet line (UX plan 2026-12-15, item A2)

Plan: `docs/design/ux-review-2026-12-15/PLAN.md` section 8 and item A2; `STRUCTURE.md` 3.3. Client only: no migration, no server change.

A fleet in one state now reads the same words wherever it is shown. The words come from one file,
`src/domain/fleet/fleetLine.ts`; they are put on the glass by one file, `src/components/fleet/FleetRow.tsx`
(`FleetRow` as a card or a compact row, and `FleetLineText` under a title that already carries the fleet's name).

## The words

| State | The line |
|---|---|
| in port | `Lisbon` (and ` · Ready in 0:42` while port time runs) |
| at anchor | `anchored · 33.0°N 15.0°W` |
| at sea | `to Agadir · 10m` (`· due` once the hour has come; `· In battle 1:20` in a fight) |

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
| `WorkerRow.tsx` (hidden: `hqBooks`, `jobs`) | a job's sentence and the job's bar clock | left: it says what her JOB does, not where she is |
| `CommandScreen.tsx` `TradePlace` (Trade's top bar) | "At sea → X" | left: it names the city whose board is shown (see below) |

Also moved onto the one line, though not in the 13: Find's fleet rows, the Company page's ship list (hidden), an armada's member rows (hidden).

Deleted: `src/features/fleets/fleetLine.ts`, `src/features/map/fleetLine.ts`, Cargo's `useWhere`,
the words `cargo.atSea`, `command.sailingTo`, `desk.nextStop`. Added: `fleets.from` ("from {city}"), `desk.thenTo` ("then {city}").

## Decided by default (the owner may reverse)

1. **At sea the line is `to Agadir · 10m`.** HQ, the Map and its tray already said it; Fleets and Cargo change to it.
2. **The city a fleet left is not in the line.** Only two reads serve it (the workers read on Fleets, the cargo read on Cargo), so a
   line that named it would differ between screens. It is kept, on those two screens, as its own cell beside the line: `from Lisbon`.
3. **Battle, port time and peace countdowns** stood on Fleets only; they are part of the one line now, so every screen prints them.
4. **Fleets, at sea:** the progress bar stands under the line (it stood between the two city names).
5. **Map tray:** the flag of the city the line names stands before the line, in place of the flags in the removed facts.
6. **Trade:** "In port" before the city's name is gone (the line is the city's name). On a trip with a stop on the way the line names the
   stop and its clock, as every other screen does, and Trade adds "then <last city>".
7. **HQ rows stay text rows** (the compact `FleetRow`), not the Fleets picture card the plan's table suggests: B6 set HQ's height.

## Left

- `TradePlace` ("At sea → X" in Trade's top bar): it names the city whose board is shown, with specs on its words
  (`trade.flow`, `trade.friendly`, review 2026-12-06).
- `WorkerRow` and `HoldBills.tsx` `FleetWhere` ("At sea  Lisbon → X  arrives in 4m"): both hidden (`jobs`, `hqBooks`), both pinned by
  specs that skip with their part (`hq.fleetSheet.spec.ts`). `FleetWhere` is a 14th renderer with its own arrow; it should go with A4.
- `FleetsCorner`, `CityHarbour` and `VoyageTray` read the served fleet from the world store by id (the chart's mark is made from it).
  `MapScreen.tsx` still passes them what it did; it was not touched.

## Checks

See the PR body for the run results.
