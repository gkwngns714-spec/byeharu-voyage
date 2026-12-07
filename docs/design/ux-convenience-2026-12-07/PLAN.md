# Convenience plan (owner row 406), 2026-12-07

Owner, 2026-12-07: *"the gameplay design as well as graphic design is made ... What i want is the USER experience - convinence ... when i for example play eve online, or uncharted island mobile, there is well organized tabs such as inventory, buy and sell, moving of cargo -> station etc. ... analyze our game, and compare with other similar types of games ... and come up with plans to improve the game."* Then, after seeing the page: *"go, build all of it until everything is live and give me options like before about the decisions i need to make."*

- The page the owner saw: `index.html` in this folder; published at https://claude.ai/artifact/UQeUtDM1W6iXXW16W78LSu (private to him). It holds the mock screens. This file is the build order.
- Basis: origin/main 52a4fef0 played on a LOCAL world (PGlite in the tab, `hqLit` switches + a second fleet), phone 390x844 for all tasks, desktop 1440x900 for part; the client read screen by screen; EVE Online / EVE Echoes and Uncharted Waters Origin researched from their own guides.
- "uncharted island mobile" is read as Uncharted Waters Origin (대항해시대 오리진); not confirmed by the owner yet.

## The finding

Screens are organised by place (HQ, Trade, Fleets, Map). The model games add an organisation by THING: a good, a city, a fleet looks the same and carries the same few actions wherever it appears. We lack that layer:

1. No inventory: no screen lists all goods; `useStorage` takes one port (`src/live/useStorage.ts:22`); HQ's Storage bar is home city, read-only, top 8 (`corp/WarehouseArea.tsx:23,41`); the working interface is behind HQ > Production (`live/PortProduction.tsx:122-129`). No value, no net worth.
2. Trade is one good per confirm (`buysell/Bill.tsx`); no sell-all; the multi-good basket `store/manifest.ts` exists and Trade does not use it. Selling 4 goods = 12 presses.
3. No price comparison before buying: prices elsewhere only for goods aboard (`buysell/CargoBest.tsx`), unsorted; Stats > Markets shows one city at a time.
4. Nothing calls the player: no tab badges (`app/NavBar.tsx:135-139`), no live alert on arrival or a halted job, While away is gone after a reload.
5. One thing built several ways: three sends (Fleets `SendFold`, Map `SendFleet`, HQ `AssignSheet`; only the Map takes a destination), four fleet lists, two ship sheets (`FleetShipPage`, `ShipPanel`), seven quantity controls, three ETA formats (`fleets/fleetLine.ts:17-36`, `map/VoyageTray.tsx:342`, `map/SendFleetRow.tsx:95`), two automation systems (standing routes, standing jobs).

Automation (jobs, Repeat, Best moves, While away) is already ahead of both model games. Keep it.

## Laws every leg keeps

A press only selects, never re-flows; nothing follows the scroll; nothing scrolls sideways (chips wrap); labels 1-2 plain English words through `src/lib/i18n/dict/*`; HQ opens in place as folds; a route is shown where it is chosen; Back closes the last thing opened; nothing covers the tab bar; no scroll box inside the page; one authority per concept (NO SPAGHETTI: a leg that adds a shared part DELETES the copies it replaces in the same PR or the next). Row 401: cargo on a ship at sea has no Sell. Row 334: in Fleets a fleet shows ships, the ship shows cargo.

## Where each new concept lives (decide once)

| Concept | One home | Replaces |
|---|---|---|
| Quantity control | `src/components/ui/Stepper.tsx` (extended: chips Quarter / Half / Max or All, a reason line for the cap, live value to the bill on every keystroke, last mode remembered) | the per-screen variants (Inn +10/+100, storage All, typed fields where a stepper fits) |
| Time-to-arrive text | one formatter in `src/lib/` used by Fleets card, Map tray, send rows, Trade head, HQ row | the three formats |
| Good row + actions (Sell, Move, Prices, Info) | `src/components/goods/` (new) | CargoBest rows, FleetCargo rows, storage rows |
| City name + actions (Sail here, Prices, Show on map) | `src/components/place/` (new) | plain city text in lists |
| Fleet row | one component used by HQ rows, Map corner, Trade fleet list, pickers | the four lists |
| Send sheet | `app/RouteSheet.tsx` grown into the one Send (it already is the Map's route builder over any page) | Fleets SendFold's own form, Map SendFleet's own form |
| "Needs me" | one server read; badges and the While away card both read it | per-screen derivations |

## Legs (each ships live on its own; order is binding)

**Leg 0. Repair the loop.** Client only. Faults seen in the running game (reproduce each first, at 390 and 1440, on a local world):
- Trade: a typed quantity does not reach the bill until Enter (typed 5, bill showed the cost of 40).
- Trade: the goods board stays on another city (Setubal) for a fleet lying in Lisbon after switching fleet; offers Buy & sell there.
- Trade (phone): after a sale the panel is left on "No cargo" with a dead Sell button.
- Trade (phone): pressing "Here" in the hold list lands the view on other rows; the stepper and Buy sit below the screen (y 794 under the bar): the amount and the button go directly under the good's name, the chart and details below.
- Trade: default quantity is Max and returns to Max after every buy; the cap (about half the purse) is not explained; 99999 clamps and 0 becomes 1 with no message.
- HQ: Assign gives no confirmation and lands the view on the Ledger; Change lands mid-sheet on a blank area; the pinned bill covers Repeat / Once / Runs; the open row's Buy/Sell table was empty.
- HQ > Production: the Cargo list still shows a good 3 s after it went to storage; the storage tray and the Inn's Crew fold do not name the fleet.
- Fleets: a fleet row opens its fold about 260 px below the screen.
- Shell: the fleet in hand resets on reload; the head reads "arrives in 0s" for several seconds after reload; History is stamped with the real date while the bar shows the game date; scroll position is lost on leaving a tab.
- Shared parts built here: the quantity control and the one time format.

**Leg 1. Trade in one visit.** Trade has two faces, Buy and Sell. Sell opens on the hold, every good ticked at its full amount, one bill (line gain/loss against paid, tax, total), "Sell all" at the top; a line that cannot sell stays with its reason, the rest go through. Buy is a basket (use `store/manifest.ts`), the hold bar previews the purchase, one Buy. Each good shows price as % of its usual price with colour; cheap goods first under "Good buys". After a sale: stay on Sell if cargo is left, else Buy. Server: one door that takes several lines and answers each line (check first whether the order queue `plans/useTripGo.ts` / `cmd.*` can carry it); a usual-price figure per good and city.

**Leg 2. Cargo.** A Cargo view: Worth (coin + cargo + storage + ships) on top; one block per place (each fleet with where she is and hold bar; each city's storage); By place / By good. Any good opens the four actions. Move lists only where it can go now (storage in this city, another fleet in the same port) with the space bars after the move. Storage in another city: Bring home (the existing haul job), Sell (`cmd.sell_stored`). HQ's Storage bar and Production's Cargo / Storage columns become doors into it. Server: one read of all holds and storages with worth; a fleet-to-fleet door (same port). Row 404 (fleet sheet: cargo, bought, expected sale, where, heading) uses the same good row.

**Leg 3. Prices.** "Prices" on any good: every known city with buy, sell, time away, profit on the hold, age of the price; sort Profit / Near / Price; best marked; each row a city name (Sail here). Pin a good (the unused `worldWatchlist` door, `lib/rpc/index.ts:1212`): pinned first on Trade, colours the Map. CargoBest becomes this table. Server: one read of a good across known cities.

**Leg 4. One Send, Make ready.** One Send sheet from any city name, fleet row and the Map: fleet, city, the route on a small map, time, cost, supplies days against days needed, hold, danger, each shortfall with its one-press fix; Sail / Sail & sell / Repeat. Make ready: crew, supplies, repair for one fleet or all in port, one press, one bill (server: one door over the three existing fixes).

**Leg 5. Needs you.** Badges on tabs: only what can be acted on now, cleared when done, the press lands on the thing. While away shown on return on any tab, kept through a reload until closed, a Go per line. A started / changed / stopped job confirms in one line; a stopped job says why and offers the fix; Assign's bill states the first purchase a job will make on its own. Optional browser notification (off by default).

**Leg 6. Find, sort, remember.** One search (cities, goods, fleets). Sort chips: Trade goods, Fleets, Cargo, Markets. Remembered: fleet in hand, scroll per tab, sorts, quantity mode. Desktop keys: 1-6 tabs, / search, Enter confirms, Escape closes. A moving placeholder for waits, not dashes. One word per thing (Job; Hold; Storage; History).

## Not copied

Drag and drop, floating windows, right-click menus; forced middle steps before selling; red dots that never clear or advertise; conveniences hidden behind an arrow; automation that takes the trading decision away; convenience sold for coin; a confirm box on every press.

## Owner decisions

**DECIDED by the owner, 2026-12-07 (chosen from options):**
1. Cargo lives in its OWN TAB: phone bar HQ, Trade, Cargo, Fleets, Map, Menu; Land moves into Menu, badged when a collect waits.
2. Known prices = SEEN PRICES: live for cities in her fleets' light and round her HQ; elsewhere the last price a fleet of hers saw, with its age.
3. Fleet to fleet cargo: SAME PORT, FREE, at once.
4. The model game is Uncharted Waters Origin.

**Not asked yet; built as the default, as data ("decided by default"):**
5. Routes and jobs folded into one: not now; ask after Leg 4.
6. Browser notifications: built, off until he turns them on.

## Two computers

Owner, 2026-12-07: the HOME PC builds row 406 ("don't start here, i will tell the pc on other side to start"); PC 디폴리스 wrote the plan and built nothing. Rows 402-405 are built there the same day. Both touch Trade (`command/buysell/*`) and HQ: small PRs, rebase on origin/main before every push, the later PR adapts. State of each leg: the row-406 line at the top of `docs/WORK_QUEUE.md`.
