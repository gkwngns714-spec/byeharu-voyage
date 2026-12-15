# Play-through review, 2026-12-15

Owner order: "do a thorough check on UX. the Design, The UI, and all. remove all unnecessary part, make every step simple."
This is the play-through half: one new player, phone 390x844 and desktop 1440x900, main @ 8c123303.
Screenshots: `docs/design/ux-review-2026-12-15/shots/` (165 files, `NN-name-390.png` / `NN-name-1440.png`).

## How it was played (read this first)

- Build: current main, built WITHOUT `.env.local` into a scratch folder, so it is a local PGlite world, not the live game. Headless Chromium, one kept profile.
- **The shipped local world is not production.** 85 on/off switches differ. I read production's switches once (read-only, one statement) and set the local world to the same values, except the NPC-load ones (`npc_traders_enabled`, the three convoy switches, `npc_refits_enabled`, `sea_conditions_bite_npc`) and `economy_closed`. City purses filled, week prices turned twice (the recipe in `tests/hq.weekNews.spec.ts` and `tests/newplayer.daily.spec.ts`). Everything below is from that world. Numeric knobs the owner set by hand on production were not copied.
- **Not played, and why:**
  - Sign-up and founding: a local build skips sign-in and founds the company itself. I looked at `/auth` and at the founding page through `/ui/gates/found` (shots 02-05) but pressed nothing there.
  - The week's end, Repeat the route, the week-end card (quest steps 10-12): the week is seven real days. Not reached.
  - The second fleet: I pressed Buy and stopped at Confirm.
  - Moving goods into Storage: the fleet never lay at Lisbon with cargo. Sell and Move were only pressed at sea.
- What was played: first cargo sold (Lisbon to Setubal), a two-good basket bought, a two-leg week route planned and sailed (Setubal, Lisbon, Porto), every tab, every HQ building and sheet, Menu, History, Account, Search.

## The 15 findings that hurt a new player most

### 1. The first screen gives three different instructions
- Welcome card: "First: your cargo is on board. Press Sail & sell." Quest bar under it: "Quest 4/13 · Buy your first cargo". Show me on that quest rings the Black Pepper row on the SELL face.
- After the whole first trip (sailed, sold, +4,261) the bar still said "Buy your first cargo".
- Later the bar jumped from 5/13 straight to 9/13; steps 6, 7 and 8 were never shown.
- Shots: 07-first-screen-390, 09-trade-top-390, 10-quest4-showme-390, 16-arrival-hq-390, 39-cargo-at-sea-390.
- Files: `src/app/WelcomeCard.tsx`, `src/app/QuestBar.tsx`, `src/domain/quests/index.ts`. The first-cargo start (`first_cargo_enabled`) and the quest chain were built apart and do not know each other.
- Fix: one voice. With first cargo lit the chain starts at "Sell your first cargo"; the welcome card says the same words or goes.

### 2. Four goal systems at once
- Quest bar (13 steps). "Voyage 1/5 · Deliver a ship job +2,000" inside Trade's More. "Next: Master · Reputation 112" goal card. "Second ship · 20,061 / 52,000" on the welcome card and again in More.
- Shots: 07-first-screen-390, 42-trade-more-p5-390.
- Files: `src/app/QuestBar.tsx`, `src/features/command/GoalCard.tsx`, `src/features/command/buysell/TradeStrips.tsx`, `src/app/WelcomeCard.tsx`.
- Fix: keep the quest bar. Remove the other three from the five screens.

### 3. A second fleet has three doors, three prices and two rules
- HQ: "Second fleet · Barca · 8 crew · 25,000 · Buy". Fleets > Room: "Buy Fleets 20,000" under "Trading level 4 / 6". Fleets > New fleet: "A fleet needs 2 ships · you have 1 · Build". Welcome card: "Second ship · 52,000".
- Shots: 30-plan-week-tall-p3-390, 48-fleets-390, 88-new-fleet-390, 89-hq-second-fleet-row-390, 95-desk-fleets-1440.
- Files: `src/features/city/corp/WorkerList.tsx`, `src/features/fleets/FleetRoom.tsx`, `src/features/fleets/NewFleet.tsx`.
- Fix: one press, one price, in one place (Fleets). "Room", "Ships each", "Seamanship or Command level 0 / 1" go.

### 4. The game still hands out the answer
- The remaster plan says: remove Best move, nothing tells you the best route. What is on screen:
  - Trade: every good shows its best sale city, profit and time ("+5,232 · Setubal · 59s"), and the bill lists three sale cities ranked by profit.
  - Fleets > Send: a "Runs" list, best first ("Merino Sheep → Setubal · 11m · +12,461 / h").
  - HQ > Gaivota > Assign: "Trade nearby / Sea trade / Best run / Haul home. She buys and sells the best good within 1,440 miles of Lisbon, run after run."
- So Plan week, the screen that is meant to be the game, is the slowest and least rewarding way to trade.
- Shots: 20-trade-buy-tall-p2-390, 86-fleets-send-390, 73-hq-fleet-assign-390.
- Files: `src/features/command/buysell/Bill.tsx`, `saleChoice.ts`, `src/app/SendBody.tsx`, `src/features/city/corp/AssignSheet.tsx`.
- This is a design decision for the owner, not a bug: either the puzzle is real (hide the profit answers) or it is not.

### 5. Five ways to send a fleet, each drawn differently
1. Trade: Buy & sell / Sail & sell (one press).
2. HQ: Plan week (small map, stop lists, Sail / Repeat).
3. HQ: fleet row > Assign (jobs).
4. Fleets: Send (Runs list, then a city list with a search field).
5. Map: tap city > Send fleet (fleet list, another small map, sea orders, Sail).
- Three different small maps, three ETA styles ("1m", "0.2 days", "132h55m left").
- Shots: 09, 29-plan-week-open-390, 73, 86-fleets-send-390, 44-map-send-fleet-390.
- The 12-07 convenience plan already called this out (finding 5 there). It is still here, plus one more.

### 6. Trade's Buy face has two buying systems stacked on each other
- A basket ("Add" on each row, "Buy 0 goods" on top) and a bill ("Buy & sell" inside the open good). Add a good and it shows two steppers for the same good, one above the other, with different numbers and different reasons: "53 units · Max 100: all your coin buys." over "100 units · Max 100: what fits beside her supplies."
- Two Cost figures, two gold buttons.
- On a phone the first good starts at about y 590 of 844: banner picture, city chips, countdown, sort chips, Buy/Sell, "Hold after", an empty basket box and a dead "Buy 0 goods" button come first.
- Shots: 20-trade-buy-tall-p1-390, 25-basket-tall-p3-390, 24-basket-two-goods-1440.
- Files: `src/features/command/buysell/BuyBasket.tsx`, `Bill.tsx`, `Trade.tsx`, `useBasket.ts`.
- Fix: one path. A good opens one stepper and one button. The basket box shows only when it holds something.

### 7. After the first sale, Trade is a dead end
- Arriving at Setubal, Trade opens on Sell: "No cargo", an empty paper with "Profit / Tax / Wages / Dock fee / You get" and no numbers, and a dead "Sell 0 goods" button. The player must find the Buy switch.
- The 12-07 plan said: after a sale, Buy if no cargo is left. Not so.
- Shot: 18-trade-setubal-arrived-390. Files: `src/features/command/buysell/SellFace.tsx`, `Trade.tsx`.

### 8. On a phone, almost every press on HQ opens its answer below the screen
- Plan week, the per-hour figure, Report, a worker row, a ship row on Fleets: each opens a fold under the fold line. The Close button lands at y 743, under the quest bar. From the player's side nothing happened.
- The per-hour press was checked directly: scroll position unchanged, new content off screen.
- Shots: 28-quest5-showme-390 then 29-plan-week-open-390 (after I scrolled), 68-hq-rate-pressed-390, 52-ship-page-390.
- Files: `src/app/HqSheet.tsx`, `src/features/city/board/RateWhy.tsx`, `src/features/fleets/FleetShips.tsx`.
- Also: the quest bar covers the bottom of the main gold button on first view ("Sail & sell" at y 709-757, bar from 744). Shot 09-trade-top-390.

### 9. Hidden parts of the game are still drawn inside the five screens
The launch list hides Land, combat, captains, crafting, levels. Their doors are still there:
- HQ: "Party · Idle · Assign" opens Land jobs ("Clay · Iberia · 300 XP / h", "Bamboo · Western India"). Shot 71.
- HQ per-hour page: Captains, "Honor badges", "Place 3 · Not open yet", "Gunner · Combat · Close range". Shot 67-hq-rate-tall-p3-390.
- Inn: captains for hire with S/A/B grades, "New faces in 3.3 min". Crew and Captains open the same list. Shots 82, 83.
- Port > Build: Barca, Caravela, Nau "+ More · 154", each with "Labour". Shot 79.
- Production: "Recipes". City hall: Influence, gifts, "Next count 09:47 KST". Shots 77, 76.
- Good details and the Map's Send page: Storm (Shelter / Push on), Wreck (Sail on / Salvage / Dive), Strange sail (Keep away / Hail / Chase), Insure. Shots 22-good-details-p3-390, 44-map-send-fleet-390.
- Ship page: Attack 0, Accuracy 0, Reach 20, Armour 5, Sighting 8, "13.9 knots". Shot 53.
- Trade More: Accounting / Haggling / Wholesale / Negotiation 0 / 5. Basket: "10 / 10 tries · 26% · Bargain". Shots 42-trade-more-p5-390, 25-basket-tall-p3-390.
- History: "Niccolò Tartaglia hired as gunner, +5% bonus", "Exploration level 2".
- Trade: "Famine · Recife · Food ×2 · starts in 1 h" (Recife is in a closed square). Search for "por" lists Port Louis, Port Royal, Portobelo. Shots 12, 59-search-390.
- Files: `src/features/city/CityFace.tsx`, `CityHallPanel.tsx`, `corp/WorkerList.tsx`, `board/CompanyPage.tsx`, `src/live/SeaOrders.tsx`, `src/live/TradeCard.tsx`, `src/features/fleets/FleetShipPage.tsx`, `src/features/command/buysell/ShipInfo.tsx`, `BargainPress.tsx`, `src/live/WorldEventLine.tsx`, `src/app/findModel.ts`.
- Fix: each of these asks `shown(part)` from `src/app/launchList.ts`, as the tabs already do.

### 10. Money figures disagree on one screen
- HQ after the first purchase (unlit world, before the first-cargo start): a red "−827 / hour · Trading −19,847". In the prod-shaped world the same thing shows on My route: "Planned +1,110 · Earned −35,704" right after pressing Sail, then "+3,478", then "+5,545" against a plan of +1,110.
- HQ carries five profit numbers at once: "+218 / hour", "Trading +5,545", Planned, Earned, and History's "Trading +227".
- Tax: "Tax 7.5%" and "Profit tax · own country 3.8% (×0.5)" in the same Details fold.
- Hold: Trade says 143 / 184, Plan week says 139 / 180 for the same ship at the same moment. An empty ship reads "4 of 184 tons" with no word that the 4 is supplies.
- Shots: 38-hq-after-sail-390, 66-hq-rate-page-390, 22-good-details-p3-390, 22-good-details-p4-390, 30-plan-week-tall-p3-390, 18.
- Files: `src/features/city/route/MyRoute.tsx`, `board/RateWhy.tsx`, `corp/LedgerArea.tsx`, `src/live/TradeCard.tsx`.
- PR #993 "one profit figure" is open; it should also cover Earned.

### 11. Plan week is hard to use on a phone
- The map is 330x250, fogged dark. City marks are 17-29 px. Lisbon and Setubal are 6 px apart; Ceuta, Gibraltar, Tangier and the Strait mark sit within 10 px of each other. The "Now" label covers Lisbon's name.
- Each confirmed stop adds that city's whole goods list under the map (Lisbon: 12 rows), so for the next stop the player scrolls back up to the map.
- Buy amounts are bare number boxes showing "0": a fourth kind of quantity control.
- Words: "Sell Slow Match · 686 · Now", "? Setubal → Lisbon · 0.2 days", "Planned", "1 order".
- Two legs with sells took 9 presses plus three scrolls. The same trade through Buy & sell is 1 press.
- Shots: 31-plan-tap-lisbon-390, 33-plan-tap-porto-390, 36-plan-two-legs-1440.
- File: `src/features/city/route/WeekPlan.tsx`.

### 12. Quest help breaks
- A Show me ring lasts 12 seconds (`RING_MS` in `src/live/questRing.ts`). Read the screen longer than that and the press no longer passes a look step. Seen on "Read the prices".
- "Read the prices" rings the whole goods list, a box 1,355 px tall: on a phone its edge is off screen, on desktop the page jumps to the list's foot. Shot (unlit world, not kept).
- "Store and move goods": Show me rings nothing. The table names `cargo-good`; the screen's rows are `cargo-line`. Shot 61-quest9-cargo-390.
- Opening Market on her own does not pass "Look at your port"; only a press after Show me does.
- On a phone the step's words are cut: "Buy your first c…", "Plan this week'…", "Store and move …".
- Files: `src/domain/quests/index.ts`, `src/live/questRing.ts`, `src/app/QuestBar.tsx`.

### 13. The Map is mostly black, and one tap hides it
- With fog and squares lit, a new player's phone map is a small lit patch on a black screen. The closed squares' lock and price (the goal the plan promises) are not visible; the words "Macaronesia and the Canary Current Closed" are in the page twice but not on the glass.
- Tapping a city replaces the whole map with a full-screen sheet holding one line: "Cadiz · Out of sight · Send fleet".
- Send then shows "Time: at sea — turns here" and the eight sea-order chips with "−1,004" beside Storm.
- Shots: 14-map-at-sea-390, 40-map-at-sea-1440, 43-map-city-tray-390, 44-map-send-fleet-390.
- Files: `src/features/map/MapScreen.tsx`, `ZoneTray.tsx`, `src/app/SendBody.tsx`.
- The sea-point send being built now should land in a small tray over the map, not a full page.

### 14. HQ shows things that are not true or not useful
- The picture moors "Gaivota · Idle ×1" at Lisbon's quay while she lies at Setubal, then at Porto. Shots 16-arrival-hq-390, 92-desk-hq-1440.
- The five plates' numbers mean nothing to a new player: "City hall 0 influence", "Production — t free" (it is the ship's free hold), "Port 0 / 1 here", "Inn 0 crew".
- HQ > Market is a second market, drawn differently from Trade (price chart, Buy/Sell cards, "On board 0"). Shot (unlit world, not kept).
- City hall is six read-only figures (Population 150,000, Gold 49,980,856, Status, Employees 8, Relationship Home). Shot 75.
- Port: Build and Repair both answer "No fleet here". Shots 78-80.
- Files: `src/features/city/HqPicture.tsx`, `CityFace.tsx`, `MarketFace.tsx`, `CityHallPanel.tsx`.
- Fix: HQ = the fleet rows, My route, the week's news. The five plates go until a map square brings them back.

### 15. The same thing is said two to four times
- Fleets, card open: the name "Gaivota" four times, the ship row (hull 100%, 52 / 184 tons) twice, the hold three times. Shot 50-fleet-open-390.
- Trade sell row: "Sell 168 · On board 145" on the row and again on the paper under it. Shot 09.
- Cargo sheet: "Cork" as title and again as the row. Shot 62.
- Week countdown: "New prices in 133:01:38" on Trade (hours, counting seconds for five days) and "132h59m left" on HQ.
- Dates: the top bar says "8 Jun 1509"; Report says "Dec 15, 2026 · 11:06 · 4 min ago"; Account says "since Dec 15".
- Price %: the card says "Buy 451 96%", the paper's head says "Buy 451 0.0%".
- Files: `src/features/fleets/FleetCard.tsx`, `FleetShips.tsx`, `src/features/command/buysell/SellFace.tsx`, `src/live/GoodPanel.tsx`, `src/components/ui/SortChips.tsx`, `src/features/city/route/MyRoute.tsx`.

## Smaller findings

16. **Arrival is quiet.** The first sale (+4,261) showed no card while I sat on HQ for two minutes; the purse just changed. A card did show for the Lisbon arrival, minutes later, on the Map: good, but its words are "New: Slow Match · Guns 1 / 15", "Mastery 1", "Trading level 4 · +40 Reputation", "+29 Reputation". Seen once each. Shot 47-map-filter-390. `src/app/ArrivalCard.tsx`.
17. **Trade names the wrong city.** First open: the Setubal chip is selected while she lies in Lisbon; desktop adds "Setubal · Not docked". At sea Trade still offers "Buy & sell" on the city she left. Shots 07-first-screen-1440, 41. `src/features/command/buysell/CityChips.tsx`, `TradeStatus.tsx`.
18. **Stale bill after a buy.** Stepper says 49 under "Max 4"; "Cost 22,171 · Profit +658" beside a row saying +31; "Money 4,105 / 33,173 · No money". During "Sending…" the basket chip flickered ×53 to ×50. Shot 27-after-basket-buy-390 (text in the run log). `Bill.tsx`.
19. **Details is a dump.** Kind / uncommon / superior, Paid each, Sells each, Tax, Wages, "+3%", Supplies, Also load, Insure, three sea orders, Crew needed, Ships, a price chart with five ranges, "Why · base 513", Trades. Shots 22-good-details-p3/p4-390. `src/live/TradeCard.tsx`.
20. **Level-up strip covers the top bar** (place and purse) for a few seconds. Shot 27. `src/app/RewardStrip.tsx`.
21. **Toast covers the date** in the top bar. Shot 12. 
22. **Fleets badge "1"** stays on after arrival with nothing to say what it wants. Shot 17.
23. **History is three screens**: the list, then Money (Net / In / Out / Moves), By kind, Biggest moves. "Gaivota arrived to Lisbon". Shots 56. `src/features/ledger/LedgerScreen.tsx`.
24. **Cargo** does not list Lisbon's Storage as a place when it is empty, so the quest "Store and move goods" has nowhere to point. Sell and Move are offered at sea and answer "At sea: no sale / no move". Shots 39, 63, 64. `src/features/cargo/CargoScreen.tsx`.
25. **Prices sheet**: the Profit column is empty, every row says "· live". Shot 21. `src/live/prices/PriceTable.tsx`.
26. **Founding**: "Sea · North Atlantic Ocean" and "Repair · Yes" help nobody; the map carries zoom, find and layer buttons; a banner picture pushes the form down; "Amsterdam" is unreadable dark text. Shots 04, 05. `src/features/found/SignTheBook.tsx`, `FoundingMap.tsx`.
27. **Every city has Lisbon's picture** on Trade. Shot 18.
28. **Desktop**: two thirds of Fleets and Cargo is empty; Trade's left column is a picture and a "More" button. Shots 94, 95, 19-trade-buy-setubal-1440.
29. **Menu** is a resizable sheet for two tiles; "Hide quests" is loose text. Shot 54.
30. **Map filter** (Off / Regions / Seas) and the coordinates read-out are not needed at launch. Shot 47.

## Press counts (phone)

| Task | Presses | Note |
|---|---|---|
| Sell the first cargo | 2 | Start, Sail & sell. Good. |
| Buy two goods | 3 + scrolls | Buy face, Add, Add, Buy 2 goods = 4 with the face switch |
| Buy one good and sell it elsewhere | 2 | open good, Buy & sell |
| Plan a two-leg week route | 9 + 3 scrolls | Plan week, tap, Confirm, 2 sells, tap, Confirm, sell, Sail |
| Send a fleet from the Map | 4 | city, Send fleet, (fleet), Sail; the map is gone after press 1 |
| See what the ship carries | 1 (Cargo) or 2 (Fleets) | four screens show it |

## Against the best phone trading games

Uncharted Waters Origin, Port Royale mobile, Merchant-style idle traders, in one line each:
- **One primary button per screen.** Here Trade's Buy face shows two gold buttons and a dead third.
- **A good is one row: name, price, arrow.** Here a row carries price, % of usual, best city, profit, time and Add.
- **One number for money, counted up on arrival.** Here five profit figures and no count-up.
- **The map is the home screen and stays visible under a small tray.** Here one tap replaces it.
- **Locked content is shown as locked, with its price.** Here hidden systems leak in as live controls, and the locked squares are black.

## What to cut, in one list

Welcome card (or make it the quest's voice) · "Voyage 1/5" · goal card · Second-ship meter · Room card · New fleet fold · HQ's five plates and their sheets · Party row · the per-hour page's Captains block · Assign jobs · Send's Runs list · sea-order chips · Insure · Bargain · skills bars · ship Power stats · world-event line · Details fold (keep price and tax only) · basket box when empty · History's Money / By kind / Biggest moves · map filter and coordinates · closed-square cities in Search.
