# UX simplification plan, 2026-12-15

Owner, 2026-12-15: *"do a thorough check on UX. the Design, The UI, and all. remove all unnecessary part, make every step simple.
First review thoroughly using the best model possible, then provide me with the best plan."*

Built on two reviews of main @ 8c123303: `PLAYTHROUGH.md` (a new player, phone and desktop, 165 pictures in `shots/`) and
`STRUCTURE.md` (the code). The page with pictures: `page/index.html`. "Decided by default" = my call; the owner may reverse it.
No number of the owner's is changed anywhere in this plan.

## 1. The conclusion

The trading game becomes **one loop on five quiet screens: read the prices, press Send, pick stops on the map, Sail, see what the
week earned.** HQ shows only the week (time left, the news, one row per fleet, last week's result). Trade shows only goods and
prices, one row a good, one Buy. The Map is where every route is made, in one Send tray that never hides the map. Cargo and Fleets
each say one thing (what you own; whether a fleet can sail). There is one guide (the quest line), one score (the week's Earned),
one word per thing, and nothing on screen tells the player the best route. Everything else that is drawn today is hidden through
the launch list, not deleted; what is a second copy of a living screen is deleted.

What that removes, counted from the reviews:

| | Now | After |
|---|---|---|
| Ways to send a fleet | 11 | 1 |
| Kinds of Repeat | 5 | 1 |
| Guides on screen together | 4 | 1 |
| Profit figures on HQ | 5 | 1 |
| Places the best answer is shown | 8 | 0 (one free answer in the first quest) |
| Blocks on HQ / sheets behind it | 11 / 12 | 4 / 0 |
| Blocks on Trade | 12 + 5 in More | 6 |
| Levels deep on Fleets | 4 | 2 |
| Layers that can stand over a tab | 12 | 6 |

## 2. The one loop, in presses (phone)

| Step | Now | After | How |
|---|---|---|---|
| Sell the first cargo | 2 | 3 | Send, tap the city the quest names, Sail. One press more, but it is the press used all game, and the sale happens by itself on arrival. |
| Buy two goods | 4 + scrolls | 3 | Trade opens on Buy when the hold is empty. Add, Add, Buy. The first good is on the first screen. |
| Sell on arrival | 3 | 2 (0 with a route) | Trade opens on Sell with everything ticked: Sell all. A route's stop sells by itself. |
| Plan a two-stop week | 9 + 3 scrolls | 4 | Send, tap, tap, Sail. A tap is a stop (Undo takes it back). Each stop sells all by default. |
| Send from the Map | 4, map gone after 1 | 3, map stays | Tap a city, Send, Sail. Double-tap the sea: Send opens on that point, Sail. |
| See the week's result | 1, once, one device | 1, any time, any device | "Last week" row on HQ, kept on the server. |
| Buy a second fleet | 3 doors, 3 prices | 1 door, 2 presses | Fleets, Buy, Confirm. |

## 3. One Send

**The rule:** a fleet gets a route in exactly one place, the Send tray on the Map. `openSend` (`src/live/openSend.ts`,
`src/app/RouteSheet.tsx`) is already named "the one Send"; it becomes true.

- **Doors that stay (all call `openSend`, all say "Send"):** the fleet's row on HQ, the fleet's row on Fleets, a city tapped on the
  Map, a double-tap on open sea. From HQ and Fleets the press goes to the Map with the tray open.
- **The tray** stands over the real map (bottom on a phone, at the side on a wide screen) and shows: the fleet, the stops in order,
  Time, Hold, Planned, Undo, Repeat, and one brass **Sail**. The map behind it stays live: a tap on a city adds it as a stop; no
  Confirm press.
- **One stop is a trip. Two or more is the week's route.** There is no separate "Plan week".
- **Each stop** sells all cargo by default. Pressing a stop opens its lines in the same tray: Sell chips and Buy rows with the kit's
  `Stepper` (¼ ½ Max), never a bare number box.
- **A sea point is a stop.** The sea-point work shipped today (#1008: double-tap the ocean, or Latitude / Longitude in the Send
  tray, one rule `features/map/seaPoint.ts` `pickSeaPoint`) lives in this tray's "Add stop" line beside "Find city". Not checked
  here: whether the route builder (`world.route_legs`) takes a sea point between two cities. If it does not, a sea point is offered
  only as the last stop, and the tray says so in plain words; nothing falls back silently.
- **One Repeat:** a switch in the tray, labelled "Repeat". It shows only for a route the server can repeat (today: one good bought
  at one stop and sold at a later one, `WeekPlan.tsx:30`). Widening that is server work after launch.
- **What merges:** `features/city/route/WeekPlan.tsx` (stop lines, figures) folds into `RouteSheet`; its arithmetic
  (`domain/route/weekPlan.ts`) and `live/route/useRouteBuilder.ts` stay as the one authority. `app/SendBody.tsx` loses the Runs
  list, the sea-order chips and Insure.
- **What goes behind the launch list** (hidden, engines untouched): Assign and the worker sheet (`corp/AssignSheet.tsx`), the
  standing-route row and editor (`RouteFold.tsx`, `live/RouteEditor.tsx`), the Map's route bar (`map/RouteBar.tsx`), "Sail here" in
  Prices, the Arrival card's Repeat, the Away card's Best run, the Launch offer's route, Trade's "Buy & sell" trip.

Evidence: STRUCTURE §3.1 (11 doors, 5 repeats, 3 route builders); PLAYTHROUGH 5, 11, 13; shots 86, 73, 44, 31, 43.

## 4. One guide: the quest line

- **Stays:** the quest chain, shown as the top bar's second line on every screen (it is already there on wide and short screens,
  #989). It covers no button and its words are never cut. "Show me" stays; "Skip" moves to the Menu's "Hide quests".
- **Goes:** the Welcome card, the First-voyage line, the Goal card, "Voyage 1/5", both Second-ship meters.
- **The chain matches the game** (one small migration; the server owns the order): Found, **Sail your first cargo** (the quest
  names the city; the one free answer in the game), Read the prices, Buy, Plan two stops, Store goods, Repeat, Week's end, Second
  fleet. Steps that pointed at removed things (Look at your port, the Prices press on the bill, the goal card) leave the table.
- **The ring holds:** it stays until the ringed button is pressed or the tab changes (no 12-second timer); it rings one row, never
  a whole list; "Store goods" rings a real row (`cargo-line`).

Evidence: PLAYTHROUGH 1, 2, 12; STRUCTURE §2.2, §6.1; shots 07, 16, 39.

## 5. One score: the week

- **Stays:** per fleet, **Earned** (big) with **Planned** beside it, on HQ. On the Send tray, Planned. On a sale, Profit.
- **Goes from the five screens:** income per hour in all 8 places (HQ hero, causes line, Company page, fleet rows, ledger bars,
  Fleets card, worker sheet, run lists), XP per hour, goods per hour.
- **Earned is profit, not cash:** buying cargo must not show "Earned −35,704" (shot 38). PR #993 "one profit figure" is the
  authority and must cover Earned.
- **One clock:** the top bar shows the purse and the week left ("5d 13h left") from the week read. The game date, Trade's
  "New prices in 133:01:38" and HQ's "132h59m left" go. One time format everywhere: `12m`, `3h 20m`, `2d 4h`.
- **Kept on the server** (after launch, before Monday 28 Dec's turn): the week's plan and result, so "Last week" opens again on any
  device and R4's ranking has its figure.

Evidence: PLAYTHROUGH 10, 15; STRUCTURE §3.2, §3.6, §6.7; shots 38, 16.

## 6. The game stops giving the answer (decided by default — owner may reverse)

The remaster's rule is "nothing tells you the best one". Eight places still do. All eight go behind one launch-list name,
`answers`, so reversing this is one `true`:

best sale city / profit / time on each Trade row · the Profit sort · the bill's "Sell where" list and "Buy & sell" trip · the
"No gain" warning · the Prices table's Best tag and Profit column · Assign's Best run · Send's Runs list · the Away card's Best run.

**What stays is information, not an answer:** each good's price, its % of usual, the city chips (read another city's prices), the
Prices table (one good in every city you have seen). Working out the trade from those is the puzzle.

Evidence: PLAYTHROUGH 4; STRUCTURE §2.1; shots 25, 86, 73.

## 7. Screen by screen

### HQ: the week

| Stays | Goes (hidden unless marked) | Merges |
|---|---|---|
| Port picture, with a ship drawn only when she is really docked here | The five plates and their sheets: City hall, Market, Production, Port, Inn | Port's Repair and Inn's Crew are already Fleets > Make ready |
| "This week" paper: time left, the two news lines | Per-hour hero and the Company page | — |
| One row per fleet: name, where, arrives, stops, Earned / Planned, Send | Worker rows, Party row, Assign, worker sheet | The three fleet lists become this one |
| "Last week" row (opens the result, any time) | Sea choice cards, While away, Storage bar, Ledger, Report, Away records, HQ cities | While away = the shell's Away card; money history = History |
| | "Second fleet" offer | Moves to Fleets |
| | HQ Market, HQ Trade sheet, Production (second copies of Trade and Cargo): **deleted** after launch | Trade, Cargo |

HQ also joins the shared shell (it mounts its own copy of the overlays today, so an arrival is announced on four tabs and not on
HQ), and becomes the one home (`HOME_TAB` and `LAUNCH_HOME` both HQ).
Evidence: PLAYTHROUGH 8, 9, 14; STRUCTURE §1.1, §1.7, §2.4; shots 16, 38, 89, 71, 73.

### Trade: goods and prices

| Stays | Goes | Merges |
|---|---|---|
| Picture band with the fleet's name (short on a phone: decided by default) | Countdown, Sort chips | The clock is the top bar's |
| City chips, the docked city first and chosen | "Not docked" on the wrong city; Buy offered at sea | — |
| Buy / Sell. Opens on Sell with cargo, on Buy with none, after every arrival and sale | Empty Sell paper and dead "Sell 0 goods" | — |
| One bill line of fixed height: Hold after, Cost, **Buy** (or You get, **Sell all**) | The empty basket box; the second gold button | Basket and bill become one path |
| One row a good: crate, name, price, % of usual, Add (then ×n) | Best city, profit, time on the row (`answers`) | Trade's two row layouts become `components/goods/GoodRow` |
| Good tray (over the page): Stepper, Prices | The unfolding bill, Details dump, Bargain, Insure, sea orders, Also load, skills | The four-level bill becomes one tray |
| Week news strip | World-event line (it named a closed square), Goal card, First-voyage line, the whole More fold | The ship's facts are Fleets' |

Evidence: PLAYTHROUGH 6, 7, 17, 18, 19; STRUCTURE §1.2, §6.2; shots 20, 25, 18, 22.

### Cargo: what you own (the cleanest screen; small changes)

Stays: By place / By good, Worth, fleet blocks, storage blocks, the good tray. Goes: Sort chips; Sell and Move at sea (the tray
shows Prices only); the good's name twice in the tray. Added: home Storage is listed even when empty, so the quest has a row to ring.
Evidence: PLAYTHROUGH 24; STRUCTURE §1.3; shot 39.

### Fleets: can she sail

| Stays | Goes | Merges |
|---|---|---|
| Make ready | Sort chips | — |
| One row per fleet: name, where, arrives, Hold / Hull / Supplies, Send | Ship rows, top cargo and income on the card; the name four times | The row is the same `FleetRow` HQ uses |
| Fleet tray: its ships (name, hull, hold), Rename | Whole-fleet page, ship page, Stats tray, Attack / Accuracy / Reach, "Lv N" | Two ship sheets become one list |
| **New fleet · Barca · 8 crew · price · Buy** (the starter offer, the only door) | Room card ("Buy Fleets", "Ships each", level lines), New fleet fold | Three doors become one |

The three prices on screen today (25,000 offer, 20,000 room, 52,000 goal) are three different things on the server. None is
changed; only the offer is shown.
Evidence: PLAYTHROUGH 3, 15; STRUCTURE §1.4; shots 48, 50, 89.

### Map: where routes are made

| Stays | Goes | Merges |
|---|---|---|
| Chart, zoom, find fleet, fleets corner, Prices key | Seas layer, filter, pointer coordinates, minimap | — |
| City tray: a short strip over the map (name, Send) | The full-screen sheet that hides the map | — |
| The Send tray (section 3) | Route bar, standing-route editor, sea orders, Insure | Into Send |
| Closed squares: dark, with a lock and their name on the glass | Other ships' four sheets, fight sheet, join bar, "All seas" Codex button | — |

Decided by default — owner may reverse: inside the open squares the black fog is not drawn at launch. Squares already say what is
open; fog on top of them left a new player a small lit patch on a black phone (shot 14).
Evidence: PLAYTHROUGH 13, 30; STRUCTURE §1.5; shots 14, 43, 44.

### Menu, History, Account, sign-up

- Menu: a short list (History, Account, Hide quests, Log out), not a resizable three-wide grid. Log out only here.
- History: the entries list, with "This week / Last week" on top. Money, By kind and Biggest moves go.
- Account: the Language switch goes (Korean is parked) in all three places.
- Sign-up opens on Create account for a new visitor. Founding: the map is the one country control (the picker goes); "Sea" and
  "Repair" lines, map layer buttons and the language block go.

Evidence: PLAYTHROUGH 23, 26, 29; STRUCTURE §1.6, §1.8.

## 8. One row per fleet, one row per good

| Thing | Renderers now | The one home |
|---|---|---|
| A fleet's state (name, where, arrives) | 13 (two files both named `fleetLine.ts`) | `components/fleet/FleetRow` + one `fleetLine.ts`; a screen adds its own right-hand cell |
| A fleet list | 10 | HQ rows and Fleets rows (same row); Map corner and Send use its compact size |
| A good | 9 | `components/goods/GoodRow` (the 12-07 plan's choice) |
| The hold | 5 components, 11 places | one `HoldBar`; "4 of 184 tons" says "4 supplies" |
| An amount | Stepper ×4 + a bare number field | `Stepper` |
| Time to arrive | 3 formats | one formatter |

This is the no-spaghetti half of the plan: the old renderers are removed in the same slice the one home lands, never wrapped.

## 9. Words: one word per thing

| Thing | The word | Words that go |
|---|---|---|
| Give a fleet a route | **Send** (opens the tray) | Send fleet, Plan week, Set route, Assign, Start, Sail here |
| Commit it | **Sail** | — |
| What a fleet is doing | **Route** | My route, Run, Job, Trip, Orders, Lap, Action, Work |
| A place on a route | **Stop** | leg, order |
| End a route | **Cancel** | Stop, Pause, Clear, Clear all |
| Take out a stop or a line | **Remove** | Delete, Drop |
| Change a thing | **Edit** | Change |
| The ship's space | **Hold** | Cargo (as a space) |
| The goods aboard, and the tab | **Cargo** | — |
| Goods ashore | **Storage** | Production, warehouse |
| Food and water | **Supplies** | stores, provisions |
| The first screen | **HQ** | City, Port |
| Money from one sale | **Profit** | Net, Income |
| Money this week | **Earned**, beside **Planned** | per hour, Trading +n |
| Money to buy | **Cost** | Paid, Bought |
| Time left | **5d 13h left** | 133:01:38, 132h59m, 0.2 days |
| The player | **you** | she, her |
| Not open | **Closed** | Out of sight, Not open yet |

Common words live once, in `src/lib/i18n/dict/common.ts`; the per-screen copies (795 surplus entries) are removed as each screen
is touched. English only; no Korean entry is written.

## 10. Design-system cleanup

| Area | Now | After |
|---|---|---|
| "More about this" | 5 behaviours (fold, page, tray ×5 modes, pane, unfold) | One `Tray` over the page. Folds go: a press acts in place or opens a tray. This is what keeps "pressing never re-flows the page" true (PLAYTHROUGH 8). |
| Boxes | 11 kinds | 3: Paper (the one decision), Tray, a hairline row group |
| Chips | 6 kinds | 2: Segmented (pick a view), Chip (add / toggle). NeedChip is a badge, not a chip |
| Buttons | 5 tones × 4 sizes, 52 hand-built | 3 tones (brass, plain, quiet) + destructive, 2 sizes, none hand-built. One brass button per view |
| Type | 10 tokens (two pairs equal) + 7 off-scale | 6 sizes: 13 · 14 · 16 · 20 · 26 · 34. Names and figures at 16; 13 only for units |
| Ink | faint + muted outnumber plain ink | plain ink for anything read; faint only for units and disabled |
| Spacing | 30 gaps, 69 paddings, 38 min-heights | 4 · 8 · 12 · 16 · 24 · 32, held by a lint spec |
| Radius | 8 tokens, 17 classes | the tokens only |
| Icons | 8 sizes | 16 · 20 · 24 |
| Colour | 209 literals in components | tokens for UI; the drawn art keeps `portArt.ts` |
| Tap targets | four under 44 px | all 44 px |
| Fixed things | top bar, nav, quest bar, toasts over the purse | top bar (with the quest line) and nav; toasts sit under the top bar |

## 11. Slices, in build order

Each ships alone in about a day. Checks per slice are the repo's lean set (`tsc`, `eslint`, `vite build`) plus the specs named.
Two builders can run side by side where a slice does not need the one before it.

### Before launch, Tuesday 22 Dec

**B1. Name every part and hide it.** Add launch-list names for what has none: `jobs`, `answers`, `insurance`, `bargain`,
`seaOrders`, `townHall`, `room`, `shipStats`, `otherShips`, `perHour`, `skills`, `events`, `language`, `fog`; make existing doors
ask `lanes`, `land`, `combat`, `crafting`, `levels`, `codex`. Every door asks `shown()` before its read, so the hidden reads stop
(fights poll, nation race, armadas, levels, land, sea choices, insurance, the two plate reads). Search lists open squares only.
- Files: `src/app/launchList.ts`, `features/city/HqPicture.tsx`, `CityFace.tsx`, `CityHallPanel.tsx`, `corp/WorkerList.tsx`,
  `corp/HqCompany.tsx`, `board/CompanyPage.tsx`, `live/SeaOrders.tsx`, `buysell/BargainPress.tsx`, `buysell/ShipInfo.tsx`,
  `plans/InsuredVoyages.tsx`, `map/SendInsurance.tsx`, `live/WorldEventLine.tsx`, `fleets/FleetRoom.tsx`, `FleetShipPage.tsx`,
  `FleetTotals.tsx`, `map/MapScreen.tsx`, `ZoneTray.tsx`, `chart/ViewControls.tsx`, `live/useFights.ts`, `live/levelGate.ts`,
  `app/TopBar.tsx`, `app/findModel.ts`, `ui/LanguageSwitch.tsx` call sites.
- Tests: `tests/launchList.fixture.ts` grows a row per new name; new `tests/launch.hidden.spec.ts` (390 + 1440: none of the hidden
  doors' test ids on the five screens, and none of the hidden reads in the network log); `review.doors.spec.ts`,
  `ux.leg6.find.spec.ts`.

**B2. One guide.** Section 4, whole: quest line in the top bar on every size, the three other guides removed, ring fixes, the
chain's order (one migration, prod head + 1, by `bv-deploy.sh`). Sign-up opens on Create account; founding has one country control.
- Files: `app/QuestBar.tsx`, `app/TopBar.tsx`, `app/WelcomeCard.tsx` (deleted: its one job is the quest's), `live/FirstVoyageLine.tsx`
  and `command/GoalCard.tsx` (hidden behind `levels`), `buysell/TradeStrips.tsx`, `stripOrder.ts`, `domain/quests/index.ts`,
  `live/questRing.ts`, `i18n/dict/quests.ts`, `features/auth/AuthPage.tsx`, `features/found/SignTheBook.tsx`, one migration.
- Tests: `quests.bar.spec.ts` (bar inside the top bar at 320, 390, 1440; full words; ring still on after 20 s; every step's ring
  finds a shown button), `first.cargo.spec.ts` (first step is the sail step), `welcome.card.spec.ts` and `goal.card.spec.ts`
  retired with their parts, `auth.signUp.spec.ts`, `gates.design.spec.ts`, `trade.strips.spec.ts`.

**B3. One Send, on the Map.** Section 3's tray: `RouteSheet` over the live map, tap adds a stop, stops sell all by default, stop
lines with `Stepper`, figures from `domain/route/weekPlan.ts`, sea point as a stop, one Repeat switch. The Map's city sheet becomes
the short strip.
- Files: `app/RouteSheet.tsx`, `app/SendBody.tsx`, `live/openSend.ts`, `features/map/routeSeed.ts`, `map/SendFleet.tsx`,
  `map/MapScreen.tsx`, `map/seaPoint.ts`, `features/city/route/WeekPlan.tsx` (its stop rows move; the file is deleted),
  `live/route/useRouteBuilder.ts`, `i18n/dict/week.ts`, `map.ts`.
- Tests: `map.sendfleet.spec.ts`, `map.seaPoint.spec.ts`, `ux.leg4.send.spec.ts`, `map.routebuilder.spec.ts`, `hq.myRoute.spec.ts`
  (a two-stop route in 4 presses at 390; the map's canvas is still on screen with the tray open; no page scroll moves on any
  press), `rpc.issueLines.spec.ts`, `rpc.routeLegs.spec.ts`, `map.tray.edge.spec.ts`.

**B4. Close the other doors.** After B3. Every remaining send door either calls `openSend` and says "Send", or is hidden behind
`jobs` / `lanes` / `answers`: Assign, worker sheet, standing-route row and editor, route bar, "Sail here", Arrival Repeat, Away
Best run, Launch offer route, Send's Runs list.
- Files: `corp/WorkerRow.tsx`, `corp/AssignSheet.tsx`, `app/HqSheet.tsx`, `command/RouteFold.tsx`, `live/RouteEditor.tsx`,
  `map/RouteBar.tsx`, `map/VoyageTray.tsx`, `live/prices/PriceTable.tsx`, `live/ArrivalRepeat.tsx`, `app/AwayCard.tsx`,
  `app/LaunchOffer.tsx`, `fleets/FleetCard.tsx`.
- Tests: `verbHomes.spec.ts` (one home for the send verb: every send test id resolves to `openSend`), `duplication.spec.ts`,
  `arrival.repeat.spec.ts` and `hq.fleetSheet.spec.ts` skip with their hidden parts (`launchList.fixture.ts`), `words.spec.ts`
  (no "Assign", "Plan week", "Set route", "Send fleet" on the five screens).

**B5. Trade: one row, one Buy, no answers.** After B3, so the route tool exists before the one-press trip goes. Section 6 and the
Trade table: opens on the right face, the fixed bill line, the good tray, `answers` hides the eight surfaces, More fold gone.
- Files: `buysell/Trade.tsx`, `BuyBasket.tsx`, `Bill.tsx`, `useBasket.ts`, `SellFace.tsx`, `saleChoice.ts`, `CityChips.tsx`,
  `TradeStatus.tsx`, `PricesClock.tsx`, `faceParts.tsx`, `live/prices/PriceTable.tsx`, `components/goods/GoodRow.tsx`.
- Tests: `trade.flow.spec.ts`, `command.buySell.spec.ts`, `command.sellCargo.spec.ts`, `trade.layout.spec.ts` (first good's top
  under 420 px at 390×844; one primary button in view; page height equal before and after every press), `ux.leg1.trade.spec.ts`,
  `ux.prices.spec.ts`, `command.bestSale.spec.ts` and `trade.bargain.spec.ts` skip with their hidden parts, `trade.home.spec.ts`
  (after arrival with no cargo the Buy face is open).

**B6. HQ is the week.** After B4. The HQ table: picture without plates, "This week" paper, fleet rows with Send, "Last week" row;
HQ inside the shared shell; one home.
- Files: `features/city/CityScreen.tsx`, `HqPicture.tsx`, `HqDesk.tsx`, `corp/HqCompany.tsx`, `route/MyRoute.tsx`,
  `board/RateWhy.tsx`, `board/JobsAway.tsx`, `corp/WarehouseArea.tsx`, `corp/LedgerArea.tsx`, `app/hqPlace.ts`, `app/HqSheet.tsx`,
  `app/AppShell.tsx`, `ShellFrame.tsx`, `app/navTabs.ts` (`HOME_TAB`), `App.tsx`.
- Tests: `ux.leg0.hq.spec.ts`, `hq.myRoute.spec.ts`, `hq.weekNews.spec.ts`, `city.phone.spec.ts` (HQ at 390 is at most two
  screens tall with two fleets; no press on HQ opens content below the fold), `arrival.card.spec.ts` (the card shows on HQ),
  `welcome.hq.spec.ts`, `layout.spec.ts`; `hq.rateWhy`, `hq.partyRow`, `hq.platesNarrow`, `hq.books`, `hq.corp` skip with their parts.

**B7. One score, one clock.** With B6. Earned is profit (land #993 first, extended to Earned); per hour hidden (`perHour`); the
top bar shows the week left; one time formatter; toasts and the level strip sit under the top bar.
- Files: `app/TopBar.tsx`, `lib/format` (the one arrival / duration formatter; the other two removed), `route/MyRoute.tsx`,
  `corp/money.ts`, `fleets/FleetCard.tsx`, `corp/WorkerRow.tsx`, `app/RewardStrip.tsx`, PR #993's files.
- Tests: `format.spec.ts`, `sell.profit.spec.ts`, `hq.myRoute.spec.ts` (after buying cargo and sailing, Earned is not negative by
  the cargo's cost), `consistency.spec.ts` (one week clock; the same hold figure on Trade and Send), `shell.polish.spec.ts`.

**B8. Fleets and Cargo.** Side by side with B5 to B7. The Fleets and Cargo sections: `FleetRow`, the fleet tray, the one New fleet
offer (moved from HQ), Cargo's four small changes; the quest's last step rings the offer.
- Files: `fleets/FleetsScreen.tsx`, `FleetCard.tsx`, `FleetFold.tsx`, `FleetMore.tsx`, `FleetShips.tsx`, `NewFleet.tsx`,
  `live/StarterFleet.tsx`, new `components/fleet/FleetRow.tsx`, `cargo/CargoScreen.tsx`, `live/GoodPanel.tsx`.
- Tests: `fleets.design.spec.ts`, `fleets.page.spec.ts`, `starter.fleet.spec.ts` (the offer is on Fleets and nowhere else),
  `second.ship.spec.ts`, `cargo.design.spec.ts`, `ux.leg2.cargo.spec.ts` (empty Storage is listed; no Sell or Move at sea),
  `fleets.room.spec.ts` skips with `room`.

### After launch

**A1. The week on the server** (before Monday 28 Dec 00:00 KST). The plan and its result stored per company and week; "Last week"
opens any time on any device; History gets This week / Last week. One migration.
- Files: one migration, `live/useWeek.ts` (the `localStorage` store removed), `route/MyRoute.tsx`, `ledger/LedgerScreen.tsx`.
- Tests: `hq.myRoute.spec.ts` (a second browser profile sees the same Planned), `history.periods.spec.ts`, a proof for the new read.

**A2. One fleet line.** The 13 state renderers become `FleetRow` + one `fleetLine.ts`; the second `fleetLine.ts` and Cargo's own
`useWhere` are removed. Files: the 13 in STRUCTURE §3.3. Tests: `duplication.spec.ts`, `consistency.spec.ts`, `stats.oneCount.spec.ts`.

**A3. One good row, one hold bar.** The 9 good rows become `GoodRow`, the 5 hold components `HoldBar`. Files: STRUCTURE §3.4-3.5.
Tests: `duplication.spec.ts`, `cargo.design.spec.ts`, `trade.layout.spec.ts`.

**A4. Delete the second copies.** HQ Market (`MarketFace.tsx`, `live/TradeCard.tsx`), HQ Trade sheet, Production
(`live/PortProduction.tsx`), Company page, While away block and Away records, `FleetShipPage` against `ShipPanel`, the doubled
`PageBody` / `faceWord`. These are not hidden parts of the game; they are second builds of living screens. Tests: `tsc`,
`duplication.spec.ts`, the specs of each deleted file removed with it.

**A5. Words.** Section 9 across the dictionary; common words into `common.ts`; "she" to "you". Files: `src/lib/i18n/dict/*`.
Tests: `words.spec.ts`, `i18n.keys.spec.ts`, `planWords.spec.ts`.

**A6. The kit.** Section 10: one Tray, three boxes, two chips, button tones and sizes, six type sizes, the spacing lint, 44 px
targets. One primitive a day, each replacing its old forms in the same PR. Files: `src/components/ui/*`, `src/index.css`.
Tests: `primitives.geometry.spec.ts`, `pages.standStill.spec.ts`, `small.screens.spec.ts`, `nav.geometry.spec.ts`.

**A7. The map shows the goal** (with remaster R3). Closed squares carry lock, name and, once the owner sets them, price on the
glass. Files: `chart/squares.ts`, `map/MapScreen.tsx`. Tests: `map.squares.spec.ts`, `sections.spec.ts`.

**A8. Wide screens.** Fleets and Cargo use the width (rows left, tray right); Trade's left column is the list, not a picture and
a button. Files: the five screens' wide layouts. Tests: `wide.layout.spec.ts`, `desk.layout.spec.ts`.

**A9. Arrival is felt** (remaster R5). One arrival card on every tab including HQ, the coin counted up, plain words only
(no Mastery, Reputation, level lines while those parts are hidden). Files: `app/ArrivalCard.tsx`, `RewardStrip.tsx`.
Tests: `arrival.card.spec.ts`, `countUp.spec.ts`.

## 12. Decided by default — owner may reverse

1. No best city, profit or run is shown anywhere; one launch-list name (`answers`) puts all eight back.
2. The first quest names the city to sail to. It is the only answer the game gives.
3. Every route is made on the Map; Send on HQ and Fleets goes there.
4. A tap is a stop; each stop sells all unless changed.
5. The top bar shows the week left in place of the game date.
6. The only way to a second fleet at launch is the starter offer, on Fleets. Its price is untouched.
7. HQ's five building plates are hidden until a map square brings a building back.
8. The black fog inside open squares is not drawn at launch.
9. Trade keeps its picture, shorter on a phone.
10. "Skip" leaves the quest line; "Hide quests" in the Menu does that job.

## 13. Not checked

- Nothing here was built or run; press counts in the "After" column are the design's, to be held by the specs named.
- Whether the route builder takes a sea point between two cities (section 3).
- Production's switches at the time of building; the play-through used a local world set to production's values on 15 Dec.
- The week's end, Repeat and the week-end card were not reached in the play-through (the week is seven real days).
