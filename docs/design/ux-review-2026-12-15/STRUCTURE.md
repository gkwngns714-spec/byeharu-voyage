# UX review 2026-12-15: structure and design system

Owner, 2026-12-15: *"do a thorough check on UX. the Design, The UI, and all. remove all unnecessary part, make every step simple."*

This is the code-side half of the review: what each launch screen is built from, what is left over, what is built twice, and how
consistent the parts are. Another reviewer plays the game and takes the pictures (`shots/`).

- **Basis:** origin/main `8c123303`, read only. Nothing was run, no browser, no production read.
- **What this can and cannot say:** every line below is what the client code draws *when the server serves it*. Whether a server
  switch is on in production (sea choices, standing routes, insurance, jobs) was not checked here. Those lines say "if served".
- **The core loop used as the yardstick** (remaster plan §3-4): look at prices, plan the week's route, sail, sell, see the week's result.
- Marks: **CORE** needed for the loop · **HELP** helpful · **CUT** not needed at launch.

---

## A. Ranked findings (by cost to a new player's simplicity)

| # | Finding | Where |
|---|---|---|
| 1 | **Eleven ways to send a fleet, five kinds of "repeat", two automation engines under them.** The week plan (the remaster's one decision) is just one door among eleven. SPAGHETTI. | §3.1 |
| 2 | **HQ, the first tab, is the most crowded screen:** 11 blocks on the page and 12 sheets behind it. Two of its five building doors repeat a tab (Market = Trade, Production = Cargo); Town Hall is outside the loop. | §1.1 |
| 3 | **The "best" answer is still handed out in 8 places** after the Best move card was removed (best sale per good, Profit sort, Sell-where list, Best tag in Prices, Best run job, Runs list, Best-run button, no-gain warning). The plan says nothing tells her the best route. | §2.1 |
| 4 | **Two scores at once.** Income per hour (the old idle-job model) is drawn in 8 places and is HQ's hero figure; the week's Planned / Earned (the remaster's score) is a small pair inside one card. | §3.2 |
| 5 | **The week's result lives only in the browser** (`localStorage`). Planned, Earned and the week-end card do not follow her to another device, and the card cannot be opened again after Close. | §6.7 |
| 6 | **Four guides tell a new player what to do next, at the same time:** Welcome card, Quest bar, First-voyage line, Goal card. Two of them press through to hidden screens. | §2.2, §6.1 |
| 7 | **Trade is 12 blocks plus a "More" fold of 5,** and offers three different ways to buy. Pressing a good opens a bill up to four levels deep (bill → Details → chart → Prices panel). | §1.2 |
| 8 | **Seven verbs for "send a fleet"** (Send, Send fleet, Sail, Plan week, Set route, Assign, Start) **and seven nouns for "what she is doing"** (Route, My route, Run, Job, Trip, Orders, Lap). Hold and Cargo both name the same space. | §5 |
| 9 | **Doors and figures of hidden parts are still drawn:** Recipes column, Attack figure, ship Stats sheet, Reputation in the top bar, Insurance, sea orders, bargaining, a Codex button, titles and Exploration level on Trade. | §2.2 |
| 10 | **Reads still fired for hidden parts** on every visit: fights (polled), nation race (twice), armadas, levels (5 askers), land switch. | §2.3 |
| 11 | **A fleet's state is drawn by 13 different renderers** (two files are both named `fleetLine.ts`; Cargo has its own). The hold is drawn by 5 components in 11 places. A good's row is built 9 ways. SPAGHETTI. | §3.3-3.5 |
| 12 | **Two "homes".** Sign-in, Welcome and unknown links open Trade (`HOME_TAB`); hidden links open HQ (`LAUNCH_HOME`); the tab bar puts HQ first. | §2.4 |
| 13 | **Twelve layers can stand over any tab** (arrival, away, reward, job line, launch offer, welcome, route sheet, prices panel, quest bar, search, new version, rebuild notice). | §1.7 |
| 14 | **Founding asks the country twice** (a map and a picker for one choice) and shows a language switch the owner has parked. | §1.8 |
| 15 | **The design system has the primitives but not the discipline:** 11 box kinds, 6 chip kinds, 52 hand-built buttons outside the kit, 30 gap values, 69 padding values, 38 min-heights, 7 off-scale text sizes, 209 hard-coded colours beside 155 tokens. | §4 |

Also worth the owner's eye (lower rank): Fleets is four levels deep and carries a "buy more room" shop on the main page (§1.4);
the Map carries a pointer-coordinates readout, a minimap and sheets for other people's ships (§1.5); two countdowns to "prices
change" come from two sources (§3.6); the dictionary holds 3,463 English entries of which 795 repeat another entry's words (§5.3).

---

## B. Counts

| | Count |
|---|---|
| Blocks on the page: HQ / Trade / Cargo / Fleets / Map | 11 / 12 (+5 in More) / 5 / 5 / 8 |
| Sheets, trays and pages behind it: HQ / Trade / Cargo / Fleets / Map | 12 / 4 / 1 / 8 / 11 |
| Menu | 2 tiles (History, Account) + 2 presses (Hide quests, Log out) |
| Shell layers over any tab | 12 |
| Ways to send a fleet / kinds of repeat / automation engines | 11 / 5 / 2 (+ the week plan) |
| Places the "best" answer is still shown | 8 |
| Places income per hour is shown | 8 |
| Renderers of a fleet's state / the hold / a good's row / a fleet list | 13 / 11 (5 components) / 9 / 10 |
| Button: tones × sizes in the kit | 5 × 4 (20 possible; 14 seen in use) |
| `<Button>` uses outside the kit / hand-built `<button>` outside the kit | 190 / 52 |
| Chip-like controls | 6 kinds (Chip, Segmented, SortChips, NeedChip, ChoiceRows, FilterBar) |
| Box kinds | 11 (Sheet, SheetSection, Card, StatCard, DeskBlock, Paper, Plate, Tile, ListPanel, Corner, CityPanel) |
| Overlay kinds | DetailPage (page or fold), Tray (5 modes × 3 detents), Popover, 4 toasts/lines |
| Text sizes | 10 tokens + 7 off-scale sizes (9px to 22px) |
| Colours | 155 colour tokens in `index.css`; 209 distinct hard-coded colours in components (mostly the drawn art) |
| Spacing values in use | 30 gap values, 69 padding values, 38 min-height values |
| Radius | 8 tokens, 17 classes in use (incl. `rounded-md`, `rounded-sm`, `rounded-full`, two 3px one-offs) |
| Icons | 175 glyphs, drawn at 8 sizes (12, 13, 14, 16, 18, 20, 22, 24) |
| Dictionary | 3,463 English entries; 390 phrases defined more than once; 795 surplus entries |

Counted by script over `src` minus the hidden screens' folders (`compendium`, `gallery`, `rank`, `stats`, `you`, `land`), `domain` and `lib/rpc`.

---

## 1. What each screen draws

### 1.1 HQ (`/city`, `features/city/CityScreen.tsx:245-315`) — 11 blocks, 12 sheets

HQ stands outside the shared shell and mounts its own copy of the overlays (`CityScreen.tsx:113-121`).

| Block | Draws | Source | Mark |
|---|---|---|---|
| Top bar | city name with a switch-city press, game date · clock, purse, search; Reputation from `sm` up; Owed; gift line | `CityScreen.tsx:263-268`, `app/TopBar.tsx:84-155` | CORE (purse, name); Reputation, Owed, date·clock: CUT |
| Port picture | drawn port by culture and hour | `HqPicture.tsx:141-149` | HELP (the feel of a place) |
| Five door plates | Town Hall (influence points), Market (goods count), Production (free hold), Port (docked / fleets), Inn (crew) | `HqPicture.tsx:46-52,82-88` | Market and Production repeat tabs; Town Hall CUT; Port and Inn HELP (see below) |
| Fleet berths | first 2 fleets (phone) or 4 (wide) as pressable ships | `HqPicture.tsx:43-44,120-134` | CUT (third fleet list on this page) |
| Income hero | big per-hour figure, a causes line, a one-time line; opens the Company page | `board/RateWhy.tsx:64-96` | CUT as hero (wrong score, §3.2) |
| My route | week clock, last-week card, one row per fleet (stops, Planned, Earned, Plan week / Edit, Repeat on), week news | `route/MyRoute.tsx:132-157` | **CORE** — this is the loop |
| Fleet rows ("workers") | per fleet: picture, captain portrait, name, a sentence, progress bar, due time, Assign pill or state, "left", rate, goods rate, XP rate | `corp/WorkerList.tsx:49-76`, `corp/WorkerRow.tsx:49-155` | CUT (second fleet list on this page; opens the job system) |
| Starter fleet | offer row with price and two-press Buy | `live/StarterFleet.tsx:65-105` | HELP (once) |
| Sea choice cards | a storm/pirate decision with 3 options, odds bar, win/lose/expected coin, countdown (if served) | `board/SeaChoiceCard.tsx:86-121`, `corp/HqCompany.tsx:43-45` | CUT at launch (combat-adjacent; not on the launch list) |
| While away | job lines with runs chips, stop reasons, fix buttons, sea outcomes, sale bars, Records, Seen | `board/JobsAway.tsx:46-112` | CUT here (the shell's Away card already says it, §3.7) |
| Storage bar | home storage fill + top goods; a door into Cargo | `corp/WarehouseArea.tsx:49-90` | CUT (Cargo tab owns it) |
| Ledger | up to 4 money bars; opens Report | `corp/LedgerArea.tsx:29-66` | CUT (History owns money) |
| Hidden, not drawn | Rank block, Nation race, Invest door | `HqDesk.tsx:37`, `HqCompany.tsx:65`, `CityScreen.tsx:224,283` | — |

Sheets behind HQ (`app/hqPlace.ts:20-51` names 14; 4 are refused while hidden, `hqPlace.ts:74-78`):

| Sheet | Draws | Source | Mark |
|---|---|---|---|
| Town Hall | relation word, population, city gold + per day, your status points, employees, influence book | `PlaceFace.tsx:73-95`, `CityHallPanel.tsx:89-152` | CUT |
| Market | price chart + stock gauge on the left; Buy / Sell tabs; one card per good with Buy and Sell buttons, sparkline, best-sale block | `PlaceFace.tsx:56-63`, `MarketFace.tsx:102-130`, `live/TradeCard.tsx:93-344` | CUT (a second Trade screen, different card) |
| Production | Storage column, Cargo column with a fleet picker, **Recipes** column | `live/PortProduction.tsx:124-247` | CUT (a second Cargo screen; Recipes is crafting, hidden) |
| Port | Build, Repair rows → pages (Gear hidden, Craft gated) | `CityFace.tsx:98-152` | HELP (second ship is a goal) |
| Inn | Crew, Captains rows → one Inn page (Academy hidden) | `CityFace.tsx:160-218` | HELP (crew is a sail blocker) |
| Company page | per-hour and per-day table (income, costs, one-time, cargo at cost), the fleet rows again, captains, ship list, captain tray | `board/CompanyPage.tsx:27-58` | CUT |
| Report | money report | `HqSheet.tsx:151-155` | CUT (History) |
| Away records | records of the time away | `HqSheet.tsx:157-158` | CUT (History) |
| Week plan | small map, legs, Undo / Add stop, a row per stop with Sell chips and Buy fields, Time / Hold / Cost / Planned, Sail, Repeat | `route/WeekPlan.tsx:250-333` | **CORE** |
| Fleet sheet | Plan week button, standing-route row, cargo rows, orders queue | `HqSheet.tsx:255-299` | folds into Week plan |
| Assign sheet | Action tabs, Work tabs (Near / Trade / Best run / Haul), End tabs (Sell / Home), run list with per hour, Count tabs (Repeat / Once / Count), stepper, job settings, roles, bill, Assign | `corp/AssignSheet.tsx:91-474` (808 lines) | CUT (the old job system; competes with the week plan) |
| Worker sheet | map, action, progress, where, hold bills, captain, per hour, a run, wages, crew, last, round card, roles, Change / Stop / Ship | `corp/AssignSheet.tsx:697-802` | CUT |
| Trade sheet | the Trade bill, opened from HQ | `HqSheet.tsx:304-412` | CUT with the Market door |
| HQ cities | list of HQ cities, next HQ needs (Total level · Reputation · coin), Open HQ here | `HqCities.tsx:54-153` | CUT at launch (one HQ) |

**Reading:** the page a new player lands on most carries three fleet lists (berths, My route rows, worker rows), two money
summaries (hero, ledger) and five doors. One card on it is the game.

### 1.2 Trade (`/command`, `features/command/buysell/Trade.tsx:622-694` phone, `:551-620` wide) — 12 blocks, +5 in More

| Block | Draws | Source | Mark |
|---|---|---|---|
| Top bar place | flag + city, or "At sea → city" | `CommandScreen.tsx:66-86` | CORE |
| Market picture + fleet head | drawn market, fleet name plate (opens the fleet list) | `Trade.tsx:435-466` | HELP |
| Fleet list fold | pick another fleet | `Trade.tsx:456-457` | CORE when she has 2+ |
| At-sea status | where, next stop, arrives, progress bar | `buysell/TradeStatus.tsx:78-125` | HELP |
| City chips | up to 8 nearby cities to read prices at | `buysell/CityChips.tsx:10,35-39` | CORE (looking at prices) |
| Prices clock + Sort chips | countdown to price change; Cheap / Profit / Name | `PricesClock.tsx:31-38`, `Trade.tsx:538-548` | clock HELP; Profit sort CUT (§2.1) |
| Buy / Sell tabs | | `buysell/faceParts.tsx:14-28` | CORE |
| Basket head | Hold after bar, basket paper (tax, cost), Buy N goods | `buysell/BuyBasket.tsx:42-70` | CORE |
| Goods list | headings Pinned / Good buys / Other; per row: crate, name, Buy price, % of usual, aboard, pinned, **best profit · city · time**, Add chip | `Trade.tsx:495-506,732-794` | CORE; best profit column CUT |
| Good's bill (unfolds) | paper with price + day change, city, aboard, no-gain warning, hold bar, figures, Sell-where list with small map, quantity, bargain, act button, Details fold (kind, past-prices chart with span picker, why this price, city trades), Prices button | `buysell/Bill.tsx:285-395`, `Trade.tsx:393-422` | price + quantity + act CORE; rest CUT or one level down |
| Sell face | Hold after, bill (profit, tax, wages, dock fee, You get), Sell all; a ticked line per good with stepper, bargain, best place, Prices | `buysell/SellFace.tsx:57-93,122-218` | CORE; bargain and best place CUT |
| Foot strip | one of: world event / week news / first-voyage line / goal card | `buysell/TradeStrips.tsx:56-77`, `stripOrder.ts:4-12` | week news CORE; goal card and first-voyage CUT (§2.2) |
| More fold | orders queue, standing-route row, insured voyages, ship card (cargo bar, cargo rows, crew, wages, supplies days, provisions tons, captain skills) | `Trade.tsx:520-535,919-936`, `buysell/ShipInfo.tsx:49-104`, `plans/InsuredVoyages.tsx:27-62`, `RouteFold.tsx:111-260` | orders HELP; the rest CUT (Fleets owns the ship; insurance and standing routes are not launch) |

Three ways to buy on this one screen: **Add → basket → Buy** (`BuyBasket.tsx:76-91,53-65`); **press the row → "Buy & sell" trip**
when a best sale pays (`Trade.tsx:215-225`, `Bill.tsx:139,772`); and on wide, the bill pane. A fourth is HQ → Market → card → Buy.

### 1.3 Cargo (`/cargo`, `features/cargo/CargoScreen.tsx:60-119`) — 5 blocks, 1 tray. The cleanest screen.

| Block | Draws | Source | Mark |
|---|---|---|---|
| By place / By good | two-way switch in the header | `CargoScreen.tsx:65-76` | HELP |
| Worth card | Coin, Cargo, Storage, Ships, Worth | `CargoScreen.tsx:123-141` | HELP (the one net-worth figure; coin repeats the purse) |
| Sort chips | Value / Name | `CargoScreen.tsx:91-98` | CUT (lists are short) |
| Fleet blocks | name, where, hold bar, a row per good (count, paid, value) | `CargoScreen.tsx:196-208` | CORE |
| Storage blocks | storage bar, goods, Bring home | `CargoScreen.tsx:210-268` | HELP |
| Good tray | action chips Sell / Move / Prices / Info, bills, stepper | `live/GoodPanel.tsx:96-560` | CORE |

### 1.4 Fleets (`/fleets`, `features/fleets/FleetsScreen.tsx:151-214`) — 5 blocks, 8 sheets, 4 levels deep

| Block | Draws | Source | Mark |
|---|---|---|---|
| Make ready | button → page: crew / supplies / repair lines with a fix each, one total press | `FleetsScreen.tsx:155-158`, `live/MakeReady.tsx:83-105` | CORE (it removes sail blockers) |
| Sort chips | Idle / Name / Place | `FleetsScreen.tsx:46,163-170` | CUT under ~6 fleets |
| Fleet card | picture; first 3 ships each with hull gauge and cargo bar; "N more"; task line + Send; Hold / Hull / Supplies meters; top cargo + **Income per hour** | `FleetCard.tsx:57-93,169-240` | name, where, Send, three meters CORE; ship rows and income CUT from the card |
| Room card | "Fleets n/top" and "Ships n/top" ladders with a two-press Buy each | `FleetRoom.tsx:33-140` | CUT from the main page (a shop for a later week) |
| New fleet | press → page (needs 2 ships; pick lead; name) | `NewFleet.tsx:30-215` | HELP, later |
| Hidden | Armadas | `FleetsScreen.tsx:193-197` | — |

Sheets: fleet page (`FleetFold.tsx:38-64`) → "Whole fleet" page (`FleetMore.tsx:50-90`: passage, totals with **Attack**, crew hint,
battle card, Command, Rename, room tiles) → ship page (`FleetShipPage.tsx:41-85`: gauges, cargo, supplies, **power line**, Stats,
Move) → Stats tray (`live/ShipPanel.tsx`, 588 lines: grade, level, equipment, deck, hands, bonuses). Plus Rename, Move, New fleet,
Make ready pages. Fleets → fleet → ship → stats is four levels for a game whose ship has no fittings at launch (gear hidden).

### 1.5 Map (`/map`, `features/map/MapScreen.tsx:835-1077`) — 8 on-glass blocks, 11 trays and sheets

| Block | Draws | Source | Mark |
|---|---|---|---|
| Chart | sea, coast, open and closed squares, cities, own fleets, reach rings, other ships, events, fog | `MapScreen.tsx:838-861` | CORE |
| Fleets corner | list of her fleets, press to centre | `FleetsCorner.tsx:40-70` | HELP |
| View controls | zoom in, zoom out, find fleets, layer buttons (Seas, Prices; Race hidden), filter | `MapScreen.tsx:897-905`, `chart/ViewControls.tsx:100-194` | zoom + find CORE; Seas layer and filter CUT |
| Prices key | pinned good's cheap/dear key + good chips | `PricesKey.tsx:13-33` | HELP (prices on the map serve the puzzle) |
| Pointer coordinates | lat/lon under the pointer | `PointerCoords.tsx`, `MapScreen.tsx:911` | CUT |
| Minimap | overview with fold, open and resize handles (32 px) | `MapScreen.tsx:913-927`, `chart/Minimap.tsx:101,228` | CUT (the start area is one small region) |
| Panel unfold | brings a folded side panel back | `MapScreen.tsx:934-943` | goes with the trays |
| Route bar | stops count, legs, Undo, Add stop, Sail, Repeat, Cancel | `RouteBar.tsx:78-144` | a second route builder (§3.1) |

Trays and sheets: city tray with Send fleet and HQ here, skyline band, ships in port and incoming (`SendFleet.tsx:59-112`,
`CityHarbour.tsx:78-125`); own-fleet tray with ship list, hull strip, facts, supplies bar, waters ahead, crew bonuses, route laps
(`VoyageTray.tsx:277-386`); ship panel; trade history panel; **four sheets for other people's ships** (cargo, navy, pirate,
merchant: `MapScreen.tsx:968-1002`); sea zone tray with a Codex button (`ZoneTray.tsx:22-36`); fight sheet, join bar, battle
screen (`MapScreen.tsx:1007-1070`); standing-route editor (`MapScreen.tsx:1075-1076`). For the loop the Map needs two: the city
tray and the send sheet.

### 1.6 Menu (`app/NavBar.tsx:190-240`)

A half-height tray: a 3-column grid with 2 tiles (History, Account: `navTabs.ts:171,204`), then "Hide quests" and "Log out"
(two-press) at the right (`NavBar.tsx:233-237`). The tray's floor is sized for rows of three (`NavBar.tsx:73-84`) and holds two.

- **History** (`features/ledger/LedgerScreen.tsx:115-150`): view switch, entries list, Money card (Net, In, Out, Moves, bars),
  By kind, Biggest. HELP. It is ledger-shaped, not week-shaped: no "this week / last week".
- **Account** (`features/profile/ProfileScreen.tsx:33-106`): company line + Rename, Country change, Language, Notifications,
  e-mail + Log out, Change password, Report a problem, Restart company. Log out is here **and** in the Menu. Language: CUT for now.

### 1.7 Shell layers over every tab — 12

`AppShell.tsx:300-315`, `ShellFrame.tsx:412-430`, `App.tsx:103`: Arrival card, Reward strip, Away card, Needs watch (no
picture), Job line, Launch offer, Welcome card, Route sheet, Prices panel, Quest bar, Search, New-version toast, plus the Rebuild
notice in the page. HQ mounts its own subset a second time (`CityScreen.tsx:113-121,163-175`) because it is outside the shell —
the Arrival card, Reward strip and Launch offer are **not** mounted on HQ, so an arrival is announced on four tabs and not on the first one.

### 1.8 Sign-up and founding

- **Sign-up** (`features/auth/AuthPage.tsx:57-125`): title, language switch, picture, one paper with e-mail, password, the main
  button and a "No account? Sign up" switch. Opens on Sign in, so a new player presses the switch first. With e-mail confirmation
  the form says "Account made. Sign in." and she signs in again (`AuthPage.tsx:48-52`).
- **Founding** (`features/found/SignTheBook.tsx:68-133`): picture, "country?" with **a map of capitals and a picker for the same
  choice** (`:83-84`), name field with a rule line, Start; beside it a "1 ship · 40,000 · capital" block and a language block.
- Then the **Welcome card** (`app/WelcomeCard.tsx:89-136`: picture, second-ship goal bar, one line, Start) over Trade.

---

## 2. Leftovers of hidden parts

### 2.1 "Best move" is gone as a card, but its answer is still served in 8 places

Owner row 411: *"Best move is REMOVED ... the game is planning your week's route."* Remaster plan §3: *"Nothing tells you the best one."*

| # | Still drawn | Source |
|---|---|---|
| 1 | Every buyable good's row shows its best profit, the city to sell at and the sailing time | `Trade.tsx:124-128,721-728,780-788` (`world.best_sales`) |
| 2 | "Profit" sort orders goods by that best profit | `Trade.tsx:151-156,544` |
| 3 | The bill's "Sell where" list, the best one pre-picked, with a "Buy & sell" one-press trip | `Bill.tsx:247-262`, `Trade.tsx:215-225,236-245`, `saleChoice.ts` |
| 4 | "No gain" warning on a buy that no city pays for | `Bill.tsx:315-316`, `Trade.tsx:413` |
| 5 | Prices table: a "Best" tag, best buy and best sell in green, a Profit column | `live/prices/PriceTable.tsx:157,181-182,190,193` |
| 6 | Assign sheet: "Best run" mode and a run list sorted by coin per hour | `AssignSheet.tsx:170,192,279,347,399-401` |
| 7 | Send sheet: a "Runs" list with per-hour rates before the city list | `app/SendBody.tsx:119-120,146-166` |
| 8 | Away card: a Best-run button; Launch offer: "its own fleet on her best route" | `app/AwayCard.tsx:358-380`, `app/LaunchOffer.tsx:65-90` |

Reading prices and working out the trade herself is the puzzle; these do the working-out for her. Cheap-versus-usual
(`UsualPct`, "Good buys") is information, not an answer, and can stay.

### 2.2 Doors, figures and words of hidden parts

| Leftover | Hidden part it belongs to | Source |
|---|---|---|
| Goal card on Trade: title ladder, Trading **and Exploration** levels, ship roles, Reputation; its press opens `/you`, which is hidden and lands on HQ | levels, you, rank | `command/GoalCard.tsx:87-97,134,187-224` |
| First-voyage line: steps about captain and hull; one press opens `/you` | you, academy | `live/FirstVoyageLine.tsx:60-91` |
| Sea-zone tray: "All seas" button opens `/compendium`, hidden, lands on HQ | codex | `map/ZoneTray.tsx:33-35` |
| Production fold: Recipes column | crafting | `live/PortProduction.tsx:243-247` |
| Town Hall door and sheet (influence, status points, dues) | not on the launch list at all | `HqPicture.tsx:47,83`, `CityHallPanel.tsx:104-152` |
| Sea choice cards on HQ; sea orders on the bill | combat / expeditions | `HqCompany.tsx:43-45`, `Bill.tsx:806`, `live/SeaOrders.tsx:78-104` |
| Attack figure in fleet totals and the move page; ship power line; ship Stats tray | combat, gear | `FleetTotals.tsx:16-17`, `MoveShip.tsx:73`, `FleetShipPage.tsx:78-81` |
| "Lv N (acts as M)" on ship rows | levels | `FleetShips.tsx:46-51` |
| Insurance: chip on the bill, block in More, row on the send sheet | not on the launch list | `Bill.tsx:799-800`, `plans/InsuredVoyages.tsx:27`, `map/SendInsurance.tsx:23-43` |
| Bargain press on every buy and sell line | not on the launch list | `buysell/BargainPress.tsx:39-58` |
| Reputation in the top bar; "Owed" | rank / bank | `app/TopBar.tsx:102-117` |
| Captain skills tiles in the Trade ship card | academy | `buysell/ShipInfo.tsx:98-102` |
| Standing-route row and editor (Trade More, HQ fleet sheet, Map) | lanes | `Trade.tsx:516-517`, `HqSheet.tsx:259-263`, `MapScreen.tsx:1075-1076` |
| Other ships' sheets, fight sheet, join bar, battle screen on the Map | combat | `MapScreen.tsx:968-1070` |
| HQ cities page: "next HQ" asks Total level and Reputation | levels, rank | `HqCities.tsx:78-80,145-146` |
| History's empty lines use Codex and Stats words | codex, stats | `ledger/LedgerScreen.tsx:127,132,147` |
| Language switch in three places (Korean is parked) | — | `AuthPage.tsx:61`, `SignTheBook.tsx:127-129`, `ProfileScreen.tsx:70-72` |
| Menu tray sized for a 3-wide grid, holds 2 | — | `NavBar.tsx:73-84,210` |

The launch list says one table decides (`launchList.ts:4-9`). In practice about 20 call sites ask `shown(...)` and the list above
shows what nobody asked about: parts that have no name in the table (Town Hall, insurance, bargaining, sea choices, standing
routes, other ships) cannot be hidden by it.

### 2.3 Reads still fired for hidden parts

| Read | Fired from | Why it is a leftover |
|---|---|---|
| `worldFights()` polled (every 60 s dark, faster when lit) | `MapScreen.tsx:496`, `live/useFights.ts:66-82` | combat hidden; the hook is called with no `shown` check |
| `worldNationRace()` | `HqCompany.tsx:32`, `MapScreen.tsx:503` | rank hidden; the check comes after the read (`HqCompany.tsx:65`, `MapScreen.tsx:504`) |
| armadas | `MapScreen.tsx:333`, `SendBody.tsx:312` | armadas hidden |
| `worldLevels()` | `live/levelGate.ts:58` (asked even when all three gated doors are hidden, `:46`), `GoalCard.tsx:87`, `RewardStrip.tsx:85`, `FleetShips.tsx:46` | Levels screen hidden; only leftover displays read it |
| ship roles, second-ship goal | `GoalCard.tsx:93,97`, `WelcomeCard.tsx:81` | feeds the Goal card |
| `worldLand('mining')` on return (if the land switch is on) | `AwayCard.tsx:144-146` | land hidden |
| `land_enabled` watched | `NavBar.tsx:123`, `WorkerList.tsx:32`, `AssignSheet.tsx:75` | land hidden |
| sea choices, re-asked each minute while sailing | `live/useSeaChoices.ts:68-77` | not a launch part |
| insurance | `plans/InsuredVoyages.tsx:22` | not a launch part |
| town hall and market, just to print a number on a door plate | `HqPicture.tsx:71-72` | two reads for two plate figures |

The remaster's own complaint is "slow on phone (several-second reads on HQ, Trade, market)" (plan §2.3). HQ alone asks: company
rate, day report (fallback), away report, nation race, sea choices, town hall, market, workers, levels, storage, starter fleet, week, quests, needs.

### 2.4 Two homes

`HOME_TAB = '/command'` (`navTabs.ts:282`) is where sign-in, the Welcome card, the Arrival card and unknown links go
(`AuthPage.tsx:53`, `WelcomeCard.tsx:116`, `ArrivalCard.tsx:357`, `App.tsx:170-171`). `LAUNCH_HOME = '/city'`
(`launchList.ts:50`) is where hidden links go (`App.tsx:65`). The tab bar lists HQ first (`navTabs.ts:145`). One of these should be home.

---

## 3. Duplication

### 3.1 Sending a fleet: 11 doors, 5 repeats, 2 engines — SPAGHETTI

| # | Door | Button word | Source |
|---|---|---|---|
| 1 | HQ → My route → Week plan | Plan week → Sail | `MyRoute.tsx:96-97`, `WeekPlan.tsx:319-327` |
| 2 | HQ → fleet row → Assign sheet | Assign | `WorkerRow.tsx:108-110`, `AssignSheet.tsx:471-472` |
| 3 | Trade → good row → trip bill | Buy & sell / Sail & sell | `Bill.tsx:772` |
| 4 | Trade → More → standing route | Set up route / Start | `RouteFold.tsx:162-175` |
| 5 | Fleets → card | Send → Sail | `FleetCard.tsx:153-155`, `SendBody.tsx:456-457` |
| 6 | Map → city | Send fleet → Sail | `SendFleet.tsx:86-87`, `SendBody.tsx:456` |
| 7 | Map → own fleet → route bar | Set route → Sail | `VoyageTray.tsx:292-293`, `RouteBar.tsx:122-130` |
| 8 | Prices panel → a city | Sail here | `live/prices/PriceTable.tsx:245-253`, `components/place/Place.tsx:88-93` |
| 9 | Arrival card | Repeat | `live/ArrivalRepeat.tsx:140,179` |
| 10 | Away card | Best run | `AwayCard.tsx:358-380` |
| 11 | Launch offer (a new hull) | own fleet on a route | `LaunchOffer.tsx:141,180` |

Repeat, five ways: Week plan's Repeat (only when the plan is one good bought once and sold later, `WeekPlan.tsx:30,329`) and
its "Repeat on" chip (`MyRoute.tsx:101-102`); Assign sheet's Repeat / Once / Count (`AssignSheet.tsx:363-374`); the send
sheet's Repeat (`SendBody.tsx:560-616`); the Map route bar's Repeat into the standing-route editor (`RouteBar.tsx:132-139`,
`MapScreen.tsx:1075-1076`); the Arrival card's Repeat, which itself forks into "job or route" (`ArrivalRepeat.tsx:95-105`).

Under them two engines: **jobs** (`setFleetJob`, `WeekPlan.tsx:241`) and **standing routes** (`assignRoute`, `RouteFold.tsx:66`,
`live/RouteEditor.tsx`). The 12-07 plan already named this ("two automation systems", "three sends") and left "routes and jobs
folded into one: not now". The week plan was then added beside both. Three route builders now exist: `WeekPlan`, `RouteBar`, `RouteEditor`.

### 3.2 Money: two scores, eight per-hour figures, one silent fallback

Income per hour is drawn at: HQ hero (`RateWhy.tsx:77`), HQ causes line (`:82-86`), Company page table (`CompanyPage.tsx:40`),
each HQ fleet row (`WorkerRow.tsx:139-142`), HQ ledger bars (`corp/money.ts:66-72`), Fleets card foot (`FleetCard.tsx:234-237`),
worker sheet (`AssignSheet.tsx:713`), Assign and Send run lists (`AssignSheet.tsx:347`, `SendBody.tsx:119-120`).

The remaster's score, the week's **Planned / Earned**, is drawn at one card (`MyRoute.tsx:47-48,88-89`) and the plan sheet
(`WeekPlan.tsx:310`). Other "what did I make" figures: While away earned (`JobsAway.tsx:48,70`), Away card, Arrival card,
History Net (`LedgerScreen.tsx:132`), Report, Cargo Worth (`CargoScreen.tsx:127-139`), the purse.

The HQ hero is not one figure: `useMoney` shows the hourly rate when it is served and **today's report total otherwise**
(`corp/money.ts:62-77`), with the unit word switched under it (`RateWhy.tsx:44,47-53`). That is a fallback between two
different measures in the page's biggest type. Plan R5 asks for "one money figure everywhere".

### 3.3 A fleet's state: 13 renderers — SPAGHETTI

`WorkerRow.tsx:80-98` · `TradeStatus.tsx:78-125` · `CommandScreen.tsx:72-83` · `FleetCard.tsx:97-162` · `FleetMore.tsx:55-60` ·
`CargoScreen.tsx:155-165` (its own `useWhere`, own arrow format) · `FleetsCorner.tsx:56-67` · `VoyageTray.tsx:323-346` ·
`CityHarbour.tsx:159-186` · `MyRoute.tsx:79` · `CityScreen.tsx:210` · `SendBody.tsx:473-513` · `Queue.tsx:120-130`. Two helper
files carry the same name: `features/fleets/fleetLine.ts` and `features/map/fleetLine.ts`. The 12-07 plan's "one time-to-arrive
formatter" and "one fleet row" were decided (its table, "Where each new concept lives") and are not finished.

Fleet lists, 10: HQ berths, HQ My-route rows, HQ worker rows, Company page worker rows (the same list again,
`CompanyPage.tsx:47`), Trade fleet list, Fleets cards, Map corner, Send sheet rows, Cargo fleet blocks, the no-city list (`CityScreen.tsx:201-212`).

### 3.4 The hold: 5 components, 11 places

`Bar` in Trade meters (`Trade.tsx:910`), `HoldAfter` (`faceParts.tsx:35-52`), the bill's own hold bar (`Bill.tsx:328-332`),
Fleets card `Meter` (`FleetCard.tsx:177`), `FleetHold` breakdown (`FleetHold.tsx:58-70`), `CargoBar` on ship rows
(`FleetShips.tsx:77`), ship page (`FleetShipPage.tsx:50`) and Trade ship card (`ShipInfo.tsx:52`), Cargo `Room`
(`CargoScreen.tsx:145-151`), the Production door plate (`HqPicture.tsx:85`), Week plan's "Hold" pair (`WeekPlan.tsx:308`).

### 3.5 A good's row: 9 builds

Trade `GoodRow` and `GoodTile` (`Trade.tsx:732,820`, two layouts of one row in one file) · `live/TradeCard.tsx` (HQ Market;
same `trade-good` test id, different component) · `components/goods/GoodRow.tsx` (Cargo; the one the 12-07 plan chose as
the home) · `SellLine` (`SellFace.tsx:110`) · `BasketLine` (`BuyBasket.tsx:98`) · `HoldGoods` (HQ fleet sheet) · `CargoRows` ·
Prices table rows · Week plan stop lines (`WeekPlan.tsx:84-120`).

Quantity: `Stepper` in the sell line, the basket line, the bill and the good tray; a bare number `Field` in the week plan
(`WeekPlan.tsx:110-120`). The plan screen, the core one, is the only place she types a number with no steps, no Max and no cap line.

### 3.6 Clocks

Top bar game date · game clock (`TopBar.tsx:123-131`); Trade "Prices" countdown from the markets' `next_change_at`
(`PricesClock.tsx:22-37`); HQ "N left" from the week read (`MyRoute.tsx:121`); arrival times in three forms (`formatArrival`,
`formatArrivalIn`, `format.arrives`). With weekly prices the Trade countdown and the HQ week clock describe one event from two
sources; whether they agree is for the play-through to confirm. Plan R5 asks for "one clock everywhere".

### 3.7 "While you were away": three presentations

The shell's Away card (`app/AwayCard.tsx`, 407 lines), HQ's While away block (`board/JobsAway.tsx`), and the Away records sheet
(`app/AwayRecords.tsx`), over the same report. History is a fourth view of the same events.

### 3.8 Smaller pairs

- Two ship sheets: `FleetShipPage` and `ShipPanel` (named in the 12-07 plan; both still here).
- Log out in the Menu and in Account (`NavBar.tsx:236`, `ProfileScreen.tsx:83,89`).
- Rename fleet on the fleet page and on the Whole-fleet page (`FleetFold.tsx:47`, `FleetMore.tsx:83`).
- "Buy more room" on the Fleets page, on the Whole-fleet page and on the New-fleet page (`FleetRoom.tsx:107`, `FleetShips.tsx:136`, `NewFleet.tsx:137`).
- Sort chips on Trade, Cargo and Fleets; a different sort control (plain `Chip`s) in Prices (`PriceTable.tsx:125-129`).
- A local `PageBody` wrapper defined twice (`HqSheet.tsx:77`, `CityFace.tsx:70`); `faceWord` defined twice (`HqSheet.tsx:81`, `CityFace.tsx:60`).

---

## 4. Design system consistency

The kit (`src/components/ui`, 80 parts) is real and mostly used. The drift is in how many near-equal parts it offers and how often screens go round it.

| Area | State | Evidence |
|---|---|---|
| Buttons | 5 tones (primary, secondary, tonal, quiet, destructive) × 4 sizes (sm, md, lg, icon). In use: primary 71, secondary 62 + ~30 default, quiet 19, tonal 7. Sizes: default 110, sm 61, lg 12, icon 7. All 44 px or taller. | `ui/Button.tsx:17-35` |
| Buttons, hand-built | 52 raw `<button>` outside the kit, each with its own classes: plain-text presses, pill presses, card presses, bordered "pill that looks like a button" drawn as a `<span>` | `WorkerRow.tsx:104-110`, `CityScreen.tsx:293-304`, `VoyageTray.tsx:182,194-208`, `Queue.tsx:148`, `WorldEventLine.tsx:68` |
| One brass button per view | B-port's rule ("one brass button"). Broken where a view shows several primaries: fleet sheet Plan week + bill act; Fleets page one Send per card; week plan Sail beside default-tone Add stop | `HqSheet.tsx:273`, `FleetCard.tsx:153`, `WeekPlan.tsx:277-331` |
| Chips | six kinds for "pick one of a few": `Chip` 22, `Segmented` 21, `SortChips` 3, `NeedChip` 15 (a badge, not a press, but looks like a chip), `ChoiceRows` 9, `FilterBar` 0 (unused at launch) | `ui/Chip.tsx`, `ui/SortChips.tsx`, `ui/NeedChip.tsx`, `ui/ChoiceRows.tsx`, `ui/FilterBar.tsx` |
| Boxes | 11 kinds. The same "titled group" is `SheetSection` on HQ, `Card` on Cargo, `DeskBlock` on Account and Founding, `Paper` on Trade and My route | `ui/Sheet.tsx:137`, `ui/Card.tsx:130`, `ui/DeskBlock.tsx:12`, `ui/Paper.tsx:20` |
| Overlays | `DetailPage` is a fold on HQ and Fleets and a full page elsewhere; `Tray` has 5 modes and 3 heights; the good's bill is an in-list unfold on phone and a pane on wide. Five behaviours for "more about this" | `ui/Detail.tsx:123`, `ui/Tray.tsx:70`, `Trade.tsx:701-711` |
| Type | 10 size tokens; 96% of uses are caption (459), body (135), label (109). Two tokens are the same size twice (`title` = `heading` = `card` = 1.25rem; `figure` = `page` = 1.625rem). 7 off-scale sizes: 9px, 10px, 11px, 0.6875rem, 1.0625rem, 1.125rem, 1.375rem | `index.css:439-478`, `TopBar.tsx:135-137`, `Button.tsx:33`, `ui/typography.ts:34` |
| Type, readability | caption (13 px) is the most used size by far, and `text-ink-faint` (265) plus `text-ink-muted` (317) outnumber plain ink (248): most of the game's words are small and dim | script count |
| Weights | semibold 124, bold 40, medium 9, normal 9 | script count |
| Spacing | 30 gap values (2, 3, 1, 1.5 lead; 0.5 to 10 in use), 69 padding values (incl. `pt-2.75`, `py-[0.6875rem]`, `px-3.5`), 38 min-heights (12 of them one-off bracket values) | script count |
| Radius | 8 tokens; `rounded-md` 12 and `rounded-sm` 4 bypass them; two 3 px one-offs | `index.css:504-510,571` |
| Colour | 155 colour tokens. In components: 209 distinct hard-coded colours, 382 uses; most are the drawn scenes (`ui/art/portArt.ts`), some are UI (`rgb(203 213 225)`, `#800`, `#198`, `#185`, `#668`) | `index.css`, script count |
| Shadows | 11 tokens, 10 in use, plus stock `shadow-lg` twice | script count |
| Icons | 175 glyphs at 8 sizes; 13 px and 22 px are one-offs | `ui/icons.ts:224`, script count |
| Tap targets | kit controls are 44 px. Below it: minimap handles 32 px (`chart/Minimap.tsx:101,228`); world-event row `py-1` caption (`WorldEventLine.tsx:68`); lap pills `py-0.5` caption (`VoyageTray.tsx:182`); order row as underlined text (`Queue.tsx:148`) | — |
| Layout law | "No scroll box inside the page": the route bar's legs box is a fixed 80 px inner scroller (`RouteBar.tsx:97`); the no-city fleet list is a `ScrollPane` (`CityScreen.tsx:200`) | — |

`min-h-[...]` placeholders (`HELD_LINE`, `HeldRoom`, `quest-bar-room`, `goal-card-hold`) exist to stop the page jumping while
reads land. They are a symptom: each block that waits on its own read needs its own reserved height. Fewer blocks need fewer.

---

## 5. Words

The labels are short; the owner's 1-2 word rule is mostly kept. The fault is that one thing has several names.

### 5.1 Several words for one thing

| Idea | Words on the five screens | Source (dict key) |
|---|---|---|
| Send a fleet | Send · Send fleet · Sail · Plan week · Set route · Assign · Start · Sail here | `fleets.send`, `map.sendFleet`, `map.routeSail`/`week.sail`, `week.plan`, `map.setRoute`, `corp.assign`, `command.start`, `prices.sail` |
| What she is doing | My route · Route · Run · Job · Trip · Orders · Lap · Action · Work | `week.title`, `command.route`, `corp.run`, `corp.job`, `corp.trip`, `desk.orders`, `command.lapN`, `corp.action`, `corp.work` |
| The ship's space | Hold · Cargo (`desk.hold` = "Cargo", `desk.holdRoom` = "Hold") | `desk.ts:78,196`, `fleets.ts:18,116`, `week.ts:24` |
| Goods kept ashore | Storage · Production (the door) · `warehouse` key | `corp.ts:78`, `city.ts:76-77` |
| Food and water | Supplies (label) with keys `stores`, `provisions`, `supplies` | `desk.ts:75,84`, `fleets.ts:108` |
| The city screen | HQ (tab) · City (`city.title`) · Port (door and picture label) · harbour (code) | `shell.ts:6`, `city.ts:7,84` |
| Money made | Profit · Earned · Income · Net · You get · Planned | `desk.profit`, `week.earned`, `hq.income`, `trade.net`, `desk.youGet`, `week.planned` |
| Money spent | Cost · Paid · Bought | `desk.cost`, `ui.boughtAt`, `trade.bought` |
| Stop a thing | Stop · Pause · Cancel · Clear · Clear all · Delete · Drop | `corp.stop`, `command.pause`, `command.cancel`, `command.clear`, `command.clearAll`, `command.delete`, `desk.drop` |
| Change a thing | Edit · Change | `week.edit`, `corp.change`, `map.sendChange` |
| The player | "she / her" in sentences ("She buys and sells the best good...") beside "you / your" in labels ("Your fleets", "You get") | `corp.nearWhat`, `corp.bestWhat`, `map.yourFleets`, `desk.youGet` |

### 5.2 Long, jargon or unclear entries used on the five screens

| Entry | Text | Why |
|---|---|---|
| `corp.nearWhat` | "She buys and sells the best good within {miles} of {city}, run after run, and comes home when nothing pays." | a sentence; and it describes a best-move job |
| `found.skull` | "At war with all: higher tax and dock fees. Pirate ports: free, no yard." | four ideas at sign-up |
| `found.nameRule` | "3–24 letters or digits. No symbols. Not a country, city or trade good." | three rules before she has typed |
| `hq.rateDay` | "24 h, per hour" | unclear |
| `hq.nextHqAsks` | "Total level {level} · {rep} Reputation · {coin}" | three hidden systems in one line |
| `command.lapLine` | "Sold · Bought · Supplies · repairs · Wages · skipped" | six figures in one line |
| `desk.navigatorOnly`, `desk.captainCould` | " · leg max {leg}", "{own} · needs Navigation {n}" | skill jargon |
| `desk.bargainTries` | "{n} / {of} tries · {odds}" | jargon, hidden-part feature |
| `corp.xpHour`, `corp.goodsHour` | "{n} XP / h", "{n} goods / h" | jargon; levels are hidden |
| `week.unknown` | "{n} sales unpriced" | unclear ("no price seen yet" is the plain form used in `prices.none`) |
| `fleets.newNeedDock` | "Needs a docked fleet of 2+ ships, no orders" | three conditions in one label |
| `fleets.armadaApartNote`, `map.atSeaTurns` | "Apart · disband, re-form in one port", "at sea — turns here" | jargon |
| `hq.measuring` | (shown in place of the hero figure) | a status word where a number is expected |
| `quests.*` | 13 step titles, 2-5 words each | fine; "Show me" and "Skip" are clear |

### 5.3 The dictionary itself

48 dictionary files; 3,463 English entries; 390 phrases are defined more than once (795 surplus entries): "Supplies" 17 times,
"Cargo" 16, "Buy" 15, "Sell" 14, "Crew" 13, "Ships" 11, "Cost" 8, "Profit" 8. Each screen keeps its own copy of the common
words, which is how "Hold" and "Cargo" drifted apart. `common.ts` (32 lines) exists and is the natural single home.

English only: the three language switches offer Korean first (`ui/LanguageSwitch.tsx:16-19`) while the new dictionaries
(`week`, `quests`) carry an empty Korean table, so the Korean choice shows a half-translated game.

---

## 6. Steps (traced in code; phone; fewest presses; typing listed apart)

### 6.1 Found a company — 4 to 6 presses, 3 typed fields, 3 screens, then 4 guides

1. Sign-in page opens on **Sign in**: press "No account? Sign up" (1), type e-mail and password, press Create account (2). `AuthPage.tsx:74-90`
2. If e-mail confirmation is on: "Account made. Sign in." and press Sign in again (3). `AuthPage.tsx:48-52`
3. Founding: country is pre-set to Portugal (`SignTheBook.tsx:33`), so 0 presses, or 1 on the map **or** the picker; type the name; press Start (4). `SignTheBook.tsx:77-102`
4. Welcome card over Trade: press Start (5). `WelcomeCard.tsx:107-120`
5. Now on screen together: Quest bar (Quest 1/13 · Show me · Skip), the Trade foot strip with the First-voyage line or the Goal card, and whatever the arrival of the first cargo raises. `QuestBar.tsx:84-114`, `TradeStrips.tsx:56-70`

Simplest form: sign-up opens on Create account for a new visitor; one country control; Start lands on the first quest step with no card in between.

### 6.2 Buy — 3 presses (Trade); 4 from HQ

Trade tab (1) → **Add** on a good (2) → **Buy N goods** (3). `BuyBasket.tsx:76-91,53-65`. The quantity starts at the remembered
amount (`BuyBasket.tsx:105`). Pressing the row instead of Add opens the bill, which on a docked buy has **no buy button**
(`Bill.tsx:137` → `GoodFacts`) unless a best sale pays, in which case it becomes a "Buy & sell" trip that also sails her away
(`Trade.tsx:215-225`). Two presses on one row with very different results. From HQ: HQ → Market door → Buy on a card → Buy (4).

### 6.3 Plan the week's route — about 8 presses and 1 typed number for the smallest plan (2 stops, 1 good)

HQ (1) → **Plan week** on the fleet's row (2) → tap a city on the small map (3) → **Add stop** (4) → tap the next city (5) →
Add stop (6) → at stop 1 type units into the good's field → at stop 2 press the good's **Sell** chip (7) → **Sail** (8).
`MyRoute.tsx:96`, `WeekPlan.tsx:253-331`. Each stop costs two presses (tap + confirm, `WeekPlan.tsx:277-285`). The buy amount is a
bare typed number (`:110-120`). The sheet is reachable only from HQ: not from Trade (where she reads the prices), not from the
Map (where she sees the cities), not from Fleets.

### 6.4 Send (one trip) — 4 presses

Fleets (1) → **Send** on the card (2) → pick a city (3) → **Sail** (4). `FleetCard.tsx:153`, `SendBody.tsx:174-183,456`.
Or Map (1) → tap a city (2) → **Send fleet** (3) → pick the fleet if she has several → Sail (4-5). `SendFleet.tsx:86`.
The send sheet opens on a "Runs" list (best-paying runs) above the city list (`SendBody.tsx:146-174`).

### 6.5 Sell — 3 presses

Trade (1) → **Sell** tab (2) → every good is ticked at its full amount (`useSellSheet.ts:66,129`) → **Sell all** (3).
`SellFace.tsx:55,73-81`. After the last sale the face turns back to Buy by itself (`Trade.tsx:353-357`). This one is already simple.

### 6.6 Repeat a route — 0 extra presses in the plan, but only for one shape of plan

In the week plan, **Repeat** instead of Sail (`WeekPlan.tsx:329-331`), enabled only when the plan is one good bought at one stop
and sold at a later one (`WeekPlan.tsx:30`); any richer plan cannot repeat. Otherwise: Arrival card → Repeat (1), send sheet →
Repeat → Start (2-3), Map → Set route → stops → Repeat → editor → save (6+), Assign sheet (5+). Turning it off is a chip that
reads "Repeat on" (`MyRoute.tsx:101-102`): the label states a state, the press stops it.

### 6.7 See the week's result — 1 press, once, on one device

HQ (1): a "Last week" card (Planned vs Earned per fleet) stands at the top of My route until she presses Close
(`MyRoute.tsx:37-52,133`). After Close it cannot be opened again; History has no week view (`LedgerScreen.tsx:115-150`). The
plans it compares against are stored in the browser (`live/useWeek.ts:84-102`, zustand `persist` on `localStorage`,
written by `WeekPlan.tsx:229-230`), so on a second device or after clearing the browser there is no Planned figure and no
week-end card. The friends' ranking (R4) would need this figure on the server anyway.

---

## 7. What "simple" would be, in structure terms (input to the plan, not the plan)

1. **One send.** The week plan is the one way to give a fleet a route; a single trip is a one-stop plan. One Repeat, inside it. The job system (Assign, worker sheet, Best run, Near, Haul), the standing-route editor and the Map's route bar go behind the launch list. This removes doors 2, 4, 7, 9-11 of §3.1 and the largest single file on the launch surface (`AssignSheet.tsx`, 808 lines).
2. **HQ is the week.** Top to bottom: this week's clock and news, each fleet's route with Planned / Earned and its one button, last week's result (re-openable). Doors that repeat a tab (Market, Production) and the Town Hall go; Port and Inn become one "Make ready" press. Per-hour income, ledger, storage bar, away block and the second and third fleet lists go.
3. **Nothing gives the answer.** Remove the eight best-sale surfaces of §2.1; keep prices, % of usual and the Prices table without the Best tag and Profit column.
4. **One guide.** The Quest bar stays; the Welcome card, First-voyage line and Goal card go.
5. **Name every part in the launch list** so the table can really hide it: town hall, insurance, bargaining, sea choices, standing routes, jobs, other ships, ship stats. Put the `shown` check before the read, not after.
6. **One row each** for a fleet (name, where, arrives) and a good, finishing what the 12-07 plan decided; one hold bar; one word list in `common`.
7. **One home** (HQ), and the week's plan and result kept on the server.
