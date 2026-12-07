# 2026-12-07: `ux-cargo-ui`: the Cargo tab and the one good panel (owner row 406, Leg 2, client)

Plan: `docs/design/ux-convenience-2026-12-07/PLAN.md`, Leg 2. Stacked on #956 (`world.cargo`, `cmd.move_cargo`, migration 0562) and #960
(the one quantity control, the one time-to-arrive text). Client only: no migration, no switch.

## What is built
- **The Cargo tab** (`/cargo`, `src/features/cargo/CargoScreen.tsx`). Phone bar: HQ, Trade, Cargo, Fleets, Map, Menu. Worth on top (coin,
  cargo, storage, ships, their sum: `world.cargo`'s five figures). One block a place: each fleet (where she lies, or "At sea · from → to ·
  3m" with the one time text; her room as a bar), each city's Storage. By place / By good. Every figure is the read's.
- **Land is in the Menu on a phone** (the bar's sixth cell is Cargo's); the rail keeps its Land cell. The Menu cell and the Land tile wear
  a dot while a collect waits (`land.party.waiting > 0`).
- **The one good row** (`src/components/goods/`: `GoodRow`, `CargoRows` moved from `components/ui`; pure props) **and the one good panel**
  (`src/live/GoodPanel.tsx`: it reads the world and issues orders, and `tests/sections.spec.ts` lets nothing under `src/components` do
  that) with the four actions Sell, Move, Prices, Info, as the slide-in panel at the window's right edge.
  - Sell: on board in port, the SELL line with its dry run; in a Storage, `cmd.sell_stored` with its dry run; at sea, "At sea: no sale" (row 401).
  - Move: only where it can go now. From a fleet in port: that city's Storage (STORE) and each other fleet of hers in the port
    (`cmd.move_cargo`). From a Storage: each fleet of hers lying there (TAKE). The room after the move is drawn for both sides.
  - Prices: what the line cost, what the city it is valued at bids, and a door to the Markets. Leg 3 fills this body.
  - Info: kind, units, tons, cost, worth, and a door to the Codex.
- **Doors into it**: HQ's Storage bar is a link to the tab; Production's Storage and Cargo columns each carry "See all", and their rows open
  the same good panel.

## Deleted (the copies the shared parts replace)
- `src/live/PortProduction.tsx`: its own `GoodRow`, `MoveTray`, `SellTray`, `Sides` (now `components/goods/GoodRow.tsx` and `live/GoodPanel.tsx`).
- `src/components/ui/CargoRows.tsx` (now `components/goods/CargoRows.tsx`, each line the one good row).

## Decided by default (the owner may reverse each)
1. **Production keeps its two lists.** The plan says the Storage and Cargo columns "become doors". They are doors (a "See all" link each,
   and every row opens the one good panel), but the lists stay, because the recipes beside them are read against what is in store.
2. **"Bring home" is the existing haul job, under its existing name "Haul home".** That job (0481, kind `land`) hauls only from the Land's
   harbour. So the press is offered on a Storage line only where that Storage is in the Land's harbour, no fleet of hers lies there, and
   the Land and the standing jobs are lit. For a Storage in any other city there is no job to give: the panel says "No fleet in <city>",
   and Sell still works. A general bring-home from any Storage needs a server door.
3. **The rail keeps Land as its own cell**; only the phone's bar moves it into the Menu.
4. **The Land dot costs no beat read.** The bar asks `world.land` once when it mounts and when the Menu opens; on the Land tab and HQ it
   rides the read those screens already make.
5. **`world.cargo` is not asked on the beat**: when a face that draws it mounts, after an act of hers in the panel, and when the world's
   fleets read differently (place or load).
6. **A move closes the panel** (as the Production tray did); a sale keeps it open and says what was sold.

## Not done here
- #953 (the fleet sheet's cargo bills, `src/features/city/corp/HoldBills.tsx`) had not merged: its rows should adopt `GoodRow` and open
  `GoodPanel` when it does.
- `CargoBest` (Trade) is Leg 3's table; untouched.
