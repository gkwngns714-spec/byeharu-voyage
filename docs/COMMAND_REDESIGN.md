# Command redesign: buy and sell from the Plan, a route map, Report

Owner rows 190–194, 202, 203 (docs/OWNER_REQUESTS.md), 2026-10-25:

- 190: *"i can't reach places, i can only plan on buying but not for selling ... redisign properly so that i can buy and sell."*
- 191: *"in command, plan, i want to see a small map showing route concisely."*
- 192: *"the profit tab on command, change it to report, saving all the earnings and losses by sections, points, that is saved."*
- 194: *"this game must be playable, yet it is hard to do so with just whats in the plan page"*. The test: a new player makes a full buy → sail → sell trip from the Plan page alone.
- 202: *"i hate long sentences, words ... strightforward, more simple and easy - all parts of the game"*. Labels are 1–2 words. A hint is one short line.
- 203: *"in fleet tab, what is this 'keep supply at'? this is useless"*. Supplies become automatic.

This file is design only: no code, no migration. Rules marked **default** are mine, and the owner may reverse them (§7).

---

## 1. Diagnosis (read off the chain and a cached local world at 0216, never the live project)

### 1a. "I can't reach places": every rule that shuts or hides a city

| # | Rule | Where | Bites a normal player? |
|---|---|---|---|
| 1 | **Region door.** The destination's region asks an exploration level. `regions.min_exploration_level = 1 + floor(sailed nm from Lisbon / 2,500)`, capped at 5. `public.exploration_reach` = your level, or the highest region you have already docked in. | `0107:73-77` (derivation), `0107:270` (`E_REGION_CLOSED` in `passage_gate`), `0112:58-63` (exploration_reach). `voyage.reach_passage` asks the same door for every harbour (`0188` header §2). Still in force while the sea switch is dark (`0216:13`). | **YES, this is the top cause.** Measured on the cached world: a Lisbon company at exploration 1 reaches **111 of 237 harbours**. The 126 it cannot reach are exactly every harbour in a level 2–5 region (17 + 11 + 49 + 49). None of them is shut by distance. |
| 2 | **Leg reach.** One leg may be at most `nav_leg_nm_base × 2^max(0, Navigation − 1)` = 1,700 nm at Navigation 0–1. | `0188:80` (`passage_reach_at`), knob `0112:37`. `reach_passage` runs Dijkstra over legs ≤ reach. | **Yes, far from home.** The same world has 3 of its 13 human companies at Acapulco (exploration 4). They reach **16 of 237**: the Pacific coast has no chain of legs ≤ 1,700 nm back to anywhere. `0112:79-82` names this ("still needs NAVIGATION to cross back"). |
| 3 | **Supplies.** `sailable` is false when the longest leg × `endurance_margin` (1.15) is more than the days your stores last. | `0188` header §3, knob `endurance_margin`. SAIL refuses `E_ENDURANCE`. | Sometimes. The plan writes `PROVISION FULL` where it is needed (`planLines.ts:84-96`), but a full hold leaves no room for casks. |
| 4 | **Sea conditions (0215) and the sea gate (0216).** Each sea asks a title and a wave resistance. | `0215`, `0216` (1)/(3). | **Not today:** `sea_conditions_bite` is dark. When it is lit, it replaces rule 1. |
| 5 | **The board's shortlist.** Only `good_board_quoted` = 10 sell cities are priced in full. Reachable cities are ranked first, then by price. | `0171:117` (knob), `0171:392` (`rk <= v_quoted`), `0188:372` (reachable first). | Yes, as **hiding**: the Plan's Sell chips are only those 10 (`PlanBuilder.tsx:83`). `route_scan_keep` (3, `0019:94`) is the quay's route scan, not the Plan. |
| 6 | **Buy cities nobody can reach.** The Buy chips list every city that sells the good, sailable or not. | `PlanBuilder.tsx:152`. | **Yes.** In a sample of 6 goods from Lisbon, 3 (martaban-jars, guayaquil-cacao, rice-paper) are sold **only** in shut regions: 0 sailable buy rows and 0 sailable sell rows. The goods list still offers them. |
| 7 | **Docked.** BUY and SELL run only in port (`E_NOT_DOCKED`). At sea the plan sails first (`sailOrigin`). | `planLines.ts:65-70` | No. This is handled. |

**What makes it worse: the reason is shown wrong.** A region-shut city comes back as `stops: null`, the same as a city that is too far. `reachWords` (`planLines.ts:182-188`) then says *"too far to sail in one go ... A captain with Navigation N could take you there"*. Navigation does not open a region. The player studies, and the city stays shut. The server's real reason (`passage_gate`'s `E_REGION_CLOSED`, with the region and the level it asks) never reaches the client.

**Top cause:** the region door, `supabase/migrations/20260818000107_the_ocean_is_earned_at_the_academy.sql:270`, read through `voyage.reach_passage` (0188/0216). It is shown under the wrong words at `src/features/command/plans/planLines.ts:185-188`.

### 1b. "I can only plan buying, not selling"

- **The only door into a plan is a buy.** `GoodTicket.tsx`: the Buy at list has a Plan button on each row (`:355`, `desk-plan`), and so does the best-trade card (`:266`). The **Sell at list has no Plan button at all**: `SellAt` (`:366`) takes no `onPlan`.
- **The Plans page cannot start anything.** With no draft, Plans shows only the route and the queue (`Plans.tsx:48`: `side` is null). Every plan starts on Markets, inside one good's page.
- **"Sell what is in my hold" is hidden.** It exists only as an "On board" chip inside the builder, after you have already picked that good on Markets (`PlanBuilder.tsx:146-150`). Nothing lists the hold and asks "where do I sell this?".
- **What the client asks:** `world.good_board(good, fleet, from, qty)`. One good at a time. Basis: on board, else the amount asked, else what fits (`0171:300-311`). When you hold the good, the board ignores `from`/`qty` and the buy list is empty.
- **What it never asks:** (a) "for each good in my hold, the best sailable place to sell it"; (b) "for a city I pick, what to carry there from here"; (c) the sell side beyond the 10 quoted rows. Reads exist that do part of this: `world.holdings`, `world.watchlist` and `world.route_board` (0106). No Plan path calls them.

---

## 2. The player's loop, on one page

Plans becomes **Trade**: one page, three ways to start, one card, one button.

```
START ─┬─ Hold   (what is on board)    → pick a good → Sell row list
       ├─ Here   (what this port sells)→ pick a good → Sell row list
       └─ Go to  (pick a port)          → goods to carry there        (R5)
                         │
                 THE TRADE CARD  (one good, one buy city or "Hold", one sell city)
                 Buy   Lisbon · 60 · 95 each       [edit]
                 Sail  3 stops · 6.2 days · map
                 Sell  Antwerp · 140 each          [edit]
                 Supplies −120 · Wages −40 · Profit +1,860
                 [ Go ]                       ← the one action
```

Every step has one action:

| Step | Action | What the server does |
|---|---|---|
| Pick | tap a good (Hold or Here) | `world.good_board` for that good (on_board basis for Hold) |
| Sell where | tap a Sell row (every row, closed ones last with a 1–2 word reason) | nothing until Go |
| Go | **Go** | `cmd.issue_lines`: SAIL … / BUY / SAIL … / SELL, all or none (0175) |
| Sail | automatic. Supplies are bought at each SAIL (R1) | `cmd.do_sail` tops up, then departs |
| Sell | automatic on arrival (`SELL … ALL`) | the queue runs |
| See it | Report (R4) | `world.report` |

"Where can I sell X": tap X in Hold or Here. The Sell list **is** the answer. "Sell what is in my hold": Start = Hold.

### Row 210 (2026-10-26): Here is the port's market

The owner: *"the command trade- Here part, i dont get it. its either sell or buy, and yet nothing works. it should show my cargo, sell and buy prices at the center. thats it right? why is there days, supplies?"*

Decided (the owner's word):

1. **Here = the port's market, in the centre pane** (`plans/HereMarket.tsx`). One list: every good this port trades and every good aboard. Each row: the good, Cargo (units aboard), Buy (this port's ask), Sell (its bid; "—" when the port has no row for the good), and the two prices are the presses that trade **right here, at once**. No days, no supplies, no wages, no sell-city list on Here.
2. **One trade path.** A press opens THE trade tray (`markets/DeskTrade.tsx` → `TradeTray` + `useTrade` + `useBuyCapacity`), the same tray Markets and the quay open. Prices are `world.market` (`usePortMarket`); what can be bought is `buyableHere`. On a wide glass the tray stands in the right pane until it closes; on a phone, at the bottom edge.
3. **At sea**, Here shows the next port's prices read-only, with "Not docked" and no presses.
4. **Cargo** stays the trip planner (a good aboard → where to sell → the card with days and supplies → Go). A plan opened from Markets (Plan on a row) lands under Cargo too.
5. **"Nothing works", reproduced** on a canary PGlite world (Lisbon, 8,000 d.): Here listed goods with one price each; pressing one opened a trip card whose only button read `Pick sell` and was disabled (`TradeCard.tsx:200`, `disabled={... || !sellRow}`), Route disabled too (`:209`); the sell list it needed stood under ten goods in the left pane (below the fold at 1440×900, far down on a phone). Nothing on Here could buy or sell. With a sell row picked, Go did queue and run. The cause was the design, not a broken call: Here had no buy or sell at all.


### Row 218 (2026-10-26): Buy and Sell replace Markets and Trade

The owner: *"in command, there is market, and trade. i want to have buy and sell tab instead of those. with charts, map and all. combine the two market and trade tab, separation. in mini map in command, show cities, when pressed upon, show trade goods with prices, and charts."*

Decided (the agreed reading); the Row 210 section above and the Markets face of COMMAND_DESK §3.2–3.3 are history now:

1. **Faces: Buy · Sell · City · Invest · Profit** (`deskView.ts`; KO 구매 · 판매). Both trading faces are one page, `buysell/BuySell.tsx`, with a `side`.
2. **The mini map on top of both** (`plans/TradeMap.tsx`, 2:1, 0 % zoom) draws **every city**, as the Map tab draws them. **A city pressed on it** (`SmallChart`'s new `onPort`, THE map tab's `hitTest`) is the city in hand (`store/deskGood.ts` `focus`; default: where she lies, else her next port). It only selects; nothing is ordered by the tap.
3. **The city's goods** (`buysell/CityGoods.tsx`) under the map: Buy — what the city sells at its ask; Sell — her cargo at the city's bid ("—" where it deals in none). Prices are `world.market` (`usePortMarket`).
4. **A good pressed** opens its page (`buysell/GoodDetail.tsx`) — under the row on a phone, the centre pane on a wide glass: the price, the chart open (`PriceRows` + `usePriceSeries`, 0226), why the price (`WhyThisPrice`, 0185), who bought what (`CityGoodTrades`, 0227).
5. **The act:** docked at the city → **Buy here / Sell here**, THE trade tray (`markets/DeskTrade.tsx`, one authority); anywhere else → **Plan trip**, the trip card (`plans/TradeCard.tsx` + `SellList`, read once by `plans/useTripBoard.ts`), Go queues it — offered always (docked at the city, beside Buy here / Sell here; on Sell where she lies, its sell list says where else).
6. **Row 217 is kept on both faces:** an order pressed draws its route on the map and its estimate under it.
7. **Deleted** (no caller left): the Markets face (watchlist, good chart, ticket, `useGoodDesk`, `citySides`, `marketRows`), Trade's Here and Start (`HereMarket`, `TradeStart`, `Trade`), the watchlist / outlook client reads. The city's wants are not served yet; their mark has a slot in `GoodDetail`'s head.
8. "Open in Command" on the Map's price tray opens Buy on that city with that good pressed.

### Row 229 (2026-10-26): Buy and Sell, one mirrored game screen

The owner: *"buying and selling in command tab is not straight forward. it is somewhat complex, and selling i cannot even see charts. I want to click on cities, see the selling prices when i click on the city, not give a bunch of list since it will be too easy. for buying and selling i want both to be... similar mechanism. similar screen, buttons to press etc. make it like a true game."*

Built (items 3–5 of Row 218 are replaced; the rest stands):

1. **One component, `side` the only difference** (`buysell/BuySell.tsx`). Phone: map, city chips, cards, orders; the panel is a bottom sheet. Wide: orders on the left, the map and the cards in the centre, the panel in the right pane.
2. **The map on top**, unchanged (row 207/217 `TradeMap`). Under it a **chip strip** of the eight harbours nearest her (`buysell/CityBoard.tsx`) — names only, for a thumb that misses on the small map. A city she is not at is named with "Not docked".
3. **The city's board: one card per good** (`CityBoard.tsx`), the same card on both faces: icon, name, the side's price (Buy: ask; Sell: bid), ▲▼ against a day ago (green up, red down), the day's line (`world.price_series` 1-day span, read per card), "Aboard N". On Sell a good the city does not buy is greyed "No buyer" and does not press.
4. **A card pressed opens THE trade panel** (`buysell/TradePanel.tsx`), one layout for four acts: price and ▲▼ · Aboard · the units (`Stepper`, Max) · the chart (span picker + compact `PriceChart`) · the total and ONE big button, pinned. Docked at the city → **Buy / Sell** (`useTrade` → cmd.issue). Anywhere else → **Sail & buy / Sail & sell**: a one-ended trip (`plans/useTripGo.ts`: SAIL … / BUY n, or SAIL … / SELL ALL), with its estimate (days, supplies, wages, dock fee, profit), Insure, and the voyage's reach (`PlanVoyage`). Why the price (0185) and who bought what (0227) stand under it.
5. **No cross-city list on these faces:** the sell list (`SellList`) and the two-ended trade card (`TradeCard`) are deleted, and with them "Make it a route" (its seed could only come from a trip with both ends). The server's boards are read as before; the trip's other end is the city she pressed.
6. **A short toast** after a trade or a trip queued ("Bought 10 Pepper −1,230 🪙", "Sailing to Porto"); no sound.
7. **A trip whose SAIL has already left** (a near city is one leg, and it runs at once in port): a queued BUY / SELL is read at the voyage's city (`domain/order/trip.ts`), and its estimate under the map draws the voyage under way and its time (`TradeMap.tsx`).
8. **Known gap (server, not changed here):** `world.good_board` prices a sale in full only at its `good_board_quoted` (10) dearest cities, so Sail & sell to a city outside them shows its days and supplies but a dash for the total and profit. A per-city quote is a migration for a later slice.
9. Deleted with no caller left: `CityGoods`, `GoodDetail`, `markets/DeskTrade`, `plans/SellList`, `plans/TradeCard`, `planRoute`, the route seed in `planDraft`, and their dictionary keys.


A **press selects** (`docs/dev-log/2026-10-25-plan-tab.md` "A press selects"; COMMAND_DESK §3.5): tapping a good or a row changes the card's figures in place. Nothing above it collapses, re-flows or moves. Every row of the card is always drawn, with a dash while unknown. The map has a fixed 3:2 box.

### Row 231 (2026-10-26): Sell, convenient; a city pressed moves the map

The owner, on the live #345 build: *"the command, sell tab is not good enough, i can't sell because i can't dock. and i can't move to that location. buying and selling when pressed a city, move the map to that location. make the sell tab more convenient. come on!"*

**The cause, from running state.** Prod (read-only, 2026-10-26): Gaivota DOCKED at Banda Aceh (BAN), 120 camphor, purse 0, `on_credit` true. `world.market(city)` lists a good only where `public.quay_shows` holds: the city offers it (`port_offers`: camphor at 3 of 246 harbours) or she lies there with it. So on Sell every other city's camphor card had no market row and `BuySell.tsx` gave it `price: null` → `CityBoard.tsx` drew it "No buyer", `disabled`, and `pickedRow` demanded `r.row !== null`: no panel, no Sail & sell. The server buys there all the same (`world.good_board` serves a sell row at every harbour whose culture takes the good; `world.price_why` serves the bid). Reproduced headless on a local world shaped like hers (BAN, camphor 120, purse 0, purses lit, economy closed): Pattani read "No buyer"; Banten (one of the 3) sailed and queued SELL on credit.

Built (client only, no migration, no knob):

1. **A city she is not at bids for what she carries** (`CityBoard.tsx` GoodCard, `BuySell.tsx`): a carried good its quay does not list is priced by `world.price_why`'s `bid` (the same `world.price` the quay reads) and presses; the panel takes a `PanelGood` (`TradePanel.tsx`) whose price is that bid, and `market` (the quay row) only where she lies (`DockedAct` trades through it).
2. **Sell opens on her cargo** (`buysell/CargoBest.tsx`, under the map; replaced 2026-12-07 by `buysell/HoldGoods.tsx` and the one Prices table, `live/prices/PriceTable.tsx`, owner row 406 Leg 3): each good aboard, "Here" (where she lies, when that city buys it: its bid), and the best 3 cities she can sail to, from the board's own fully priced rows (`price_each`, `sailable`), by served `profit` (after wages, supplies, tax): price · days · profit. One press: that city and that good, the panel ready (Sell, or Sail & sell). The board prices in full only its 10 dearest cities (`good_board_quoted`), so "best" is the best of those.
3. **A city pressed moves the map** (`SmallChart` `goTo`, via `TradeMap`): the map dot, the chip strip or a cargo row, on Buy and on Sell, glides the city to the middle (`surface.glideTo`, the Map tab's go-to loop) at the reader's own zoom; the sheet wraps east-west, so even the whole world turns to it. Only the view moves.
4. **A button that will not press says why** (`useTripGo` `why`, shown under the estimate): "Pattani does not buy X. Press another city.", the board's reach words for too far / shut / past her stores, "No X aboard.", "Need 120, you have 0.".
5. **Docked Sell defaults to all aboard** (as Sail & sell sells ALL): one press sells it all here.

Proof: `tests/rpc.sellAnywhere.spec.ts` (her exact shape on Postgres: the near city's quay lists no camphor, price_why bids, SAIL + SELL ALL queue with purse 0 and she sails), `tests/command.sellCargo.spec.ts` (desktop and phone: cargo list, Here sells all, near cities priced and pressable, the map centring on a press on Buy and Sell).

---

## 3. The mini route map (row 191)

- **Reuse, do not build.** `PlanVoyage.tsx` already draws `SmallChart → ChartCanvas` with `only` (the plan's port codes) and `legs` (`planLines`' `PlanLeg[]`, the course author's own paths). Same projection, same coastline, no merchants. Nothing new is drawn by hand.
- **Concise:** the stops only, numbered 1..n, with the start marked "Now". No other city, no name except the stops. The view fits the legs' bounds and is **static**: no pan, no zoom, no live fleets layer, and it redraws only when the legs change.
- **Under the map, one line per leg:** `1 Lisbon → Cádiz · 1.2 d`, plus the sea's ask from PR #293 as one short tag when there is one: `Title 2`, or `Shut` when it refuses. While the sea switch is dark the tag reads `Later`. The client prints the server's `sea` field and never compares it with your own figures.
- Days per leg: `daysAt(leg.nm, board.fleet.speed_kn)` (`planLines.ts:51`), the one arithmetic the plan already shares.

---

## 4. Report, replacing Profit (row 192)

**One server read:** `world.report(p_span text)`, where `p_span` is `'day' | 'week' | 'all'` (game days via `world.game_day`). It replaces `world.books` (0177). It is derived from the append-only `public.ledger` (0004: `kind, ducats_delta, balance_after, ref_event_id, created_at`) and stores nothing.

**Sections**, from the ledger kinds that exist today (`0177:75-78`, `0213:595`, the `credit`/`pay_city` callers):

| Section (EN / KO) | Ledger kinds |
|---|---|
| Trade / 무역 | `SELL`, `BUY`, `TAX` (profit tax) |
| Crew / 선원 | `WAGES`, `HIRE` |
| Supplies / 보급 | `PROVISION` |
| Repairs / 수리 | `REPAIR` |
| Insurance / 보험 | `INSURANCE` (paid), `INSURANCE_PAID` (received) |
| Invest / 투자 | `SHARE`, `DIVIDEND`, `DONATION` |
| Ships / 선박 | `BUILD` |
| Other / 기타 | `TUITION`, `TOW`, and any kind not listed, under its own name (nothing is dropped) |

`FOUNDING` (the starting money) is capital, so it is left out, as 0177 does. `PROBE_*` kinds exist only in rolled-back self-asserts.

**Points** (where the money moved): by **port**, and by **voyage** (from city → to city, departure day).

**What is missing today, and what R4 adds:**
- The ledger names **no port, no fleet and no voyage**. `ref_event_id` points at an event whose payload usually has only the fleet's *name* (`BOUGHT`, `PROVISIONED`, `REPAIRED`). `INSURED` alone carries `port` and `voyage_id`.
- `treasury_flows` (0122) has a `port_id`, but it is rolled up and **deleted** hourly, and is written only while `city_treasury_enabled`. It is not a record.
- **Port fees** are not a ledger kind. They sit inside the `SELL` proceeds (`BoardSellRow.port_fee`), so Report shows them as a figure inside Trade, never as their own line.
- **R4's migration:** `ledger` gains three nullable columns, `port_id`, `fleet_id` and `voyage_id`. They are filled at insert by **one** BEFORE INSERT trigger: the fleet comes from the ref event's fleet, the port from where that fleet is docked, and the voyage from the fleet's current or just-arrived voyage. Every writer gets it for free, because `public.credit` and `pay_city` are the only writers. Old rows stay as they are (append-only) and read as point "Earlier".

---

## 5. Screens (desktop 1440 and phone 390)

Words follow row 202: 1–2 words a label, Korean just as short.

**Trade (was Plans), desktop:**
```
┌ Command ─ [Markets 시장] [Trade 거래] [City 도시] [Invest 투자] [Report 보고] ──────────────┐
│ START  [Hold 화물] [Here 이곳] [Go to 목적지]   │ CARD                    │ MAP           │
│ ─────────────────────────────── │ Coffee 커피             │  ┌─────────┐  │
│ Coffee   60   ·  Best Antwerp +31 │ Buy 구매   Lisbon 95    │  │ 1 ─ 2   │  │
│ Pepper   12   ·  Best Cádiz  +12 │ Sell 판매  Antwerp 140  │  │    \ 3  │  │
│ Wine     —    ·  Best Bruges  +8 │ Days 일수  6.2          │  └─────────┘  │
│ ── Sell 판매 (Coffee) ─────────── │ Supplies 보급  −120     │ 1 LIS→OPO 1.2d│
│ Antwerp  140  6.2d  +1,860  [●]   │ Wages 급여     −40      │ 2 OPO→ANR 5.0d│
│ Bruges   136  6.4d  +1,610  [ ]   │ Profit 이익   +1,860    │   Title 2     │
│ Hamburg  131  7.0d  +1,200  [ ]   │ Insure 보험 [ ]         │               │
│ ── Shut 닫힘 ──────────────────── │ [ Go 출발 ]             │ ORDERS 명령   │
│ Goa      310  Explore 3 탐험 3    │ [ Route 항로 ]          │ SAIL OPO …    │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Trade, phone (one column, top to bottom; the button is fixed at the bottom):**
```
[Hold 화물][Here 이곳][Go to 목적지]
Coffee 60 · Antwerp +31        ← tap = pick
Pepper 12 · Cádiz +12
── Sell 판매 ──
Antwerp 140 · 6.2d · +1,860 ●
Bruges  136 · 6.4d · +1,610
Goa     Shut · Explore 3
── Card ──
Buy   Lisbon 95 · 60
Sell  Antwerp 140
Days 6.2 · Supplies −120 · Wages −40
Profit +1,860
┌ map 3:2 ┐  1 LIS→OPO 1.2d
└─────────┘  2 OPO→ANR 5.0d
Orders …
[        Go 출발        ]
```

**Closed-row reasons (1–2 words, from the server's refusal code, never worked out in the client):**
`E_REGION_CLOSED` → `Explore N` / `탐험 N`; `E_LEG_TOO_FAR` → `Navigation N` / `항해술 N`; `E_SEA_CLOSED` → `Title N` / `작위 N` (or `Waves N` / `파도 N`); `E_ENDURANCE` → `Hold full` / `화물 가득`; no money → `No money` / `돈 부족`.

**Go disabled:** the button shows the reason in place of its label: `No money`, `Hold full`, `Shut`, `Pick sell` / `판매 선택`.

**Fleets (row 203):** the supplies block is one line, `Supplies 12 days` / `보급 12일`. No keep control.

**Report, desktop:**
```
[Day 오늘] [Week 주간] [All 전체]        Profit 이익 +4,210
┌ By section 항목별 ─────────┐ ┌ By place 장소별 ────────────────┐
│ Trade 무역      +6,900     │ │ Antwerp  +3,100                 │
│ Crew 선원         −820     │ │ Lisbon   −1,250                 │
│ Supplies 보급     −610     │ │ Voyage LIS→ANR d41  +1,860      │
│ Repairs 수리      −300     │ │ Voyage ANR→LIS d47    +940      │
│ Insurance 보험     −90     │ │ Earlier 이전          +210      │
│ Invest 투자       −870     │ └──────────────────────────────────┘
└────────────────────────────┘ [ bars: one per day, the zero line only ]
```
On the phone: span chips, then the total, then sections, then places, one under the other. A tap on a section or a place opens its lines in place, below it, and nothing else moves.

---

## 6. Build slices

Order: **R1 alone makes buy → sail → sell playable from the Plan page.**

**R1 — The trade loop, and automatic supplies. Migration + client, landing together (owner rows 190, 194, 203).**
- *Client:* Plans becomes Trade (§5). Start chips Hold / Here. Hold uses the fleet's cargo (`fleetCargoByCode`). Here uses the docked port's own market rows (what this port sells; at sea, the next port's). The Sell list shows **every** board sell row: quoted rows first, closed rows last with the code's 1–2 words. The one trade card. Go. `GoodTicket`'s Sell at rows gain the same Plan press (they open Trade). The Profit face's label stays until R4.
- *Supplies, the one rule:* `cmd.do_sail` tops the fleet up **before** `voyage.sail_refusal`'s endurance check. It calls `cmd.do_provision` in DAYS mode to `leg_days × endurance_margin`: the same knob the gate uses, so the buy and the refusal can never disagree. It buys nothing when the stores already cover that. It pays through `credit` (`PROVISION`), so it shows on Report. Every verb SAIL (typed, queued, plan, route) runs `do_sail`. On the chain, the other `voyage.depart(` calls are in self-assert probes. Before writing the hunk, the build confirms this on prod with a read-only body scan. If another live caller exists, the top-up goes where that caller and `do_sail` meet, so there is still one path.
- *The old path is removed in the same migration:* the `cmd.run_standing_provision` call is cut out of `voyage.settle`'s arrival arm and out of the standing-route runner (sliced hunks, each occurring once and reversing). `cmd.provision_preset_save / _apply / _delete` (+`_for`) and `world.provision_presets` are revoked from clients and dropped from the entry-point registry. `fleets.provision_preset_id` is nulled, with the old values kept in a backup table for rollback. The table and column are dropped in R6.
- *Client removals:* `FleetStores.tsx`'s keep control, `features/fleets/standingOrder.ts`, the preset reads and verbs in `worldStore`/`catalog`, and the dict keys `fleets.keepAt / keepN / stopKeeping` (en + ko). `planLines` stops writing `PROVISION FULL` (the server buys at SAIL). Its casks arithmetic and `stores` input are deleted, not kept beside the new rule.
- *Supplies on the card:* `world.good_board` rows gain `supplies: {cost, fits}`, from **one new function**, `public.supply_need(fleet, days)`. `do_sail` calls the same function to buy, so the card's `Supplies −120` and what Sail spends have one author. `fits=false` → Go reads `Hold full`. Cost > purse → `No money`.
- *Proof:* migration self-assert on its own probe company, rolled back: (a) a fleet with empty casks SAILs Lisbon → Porto, its stores land at ≥ leg × 1.15, and one `PROVISION` ledger row matches the purse change; (b) a fleet already stocked buys nothing; (c) a full hold → `E_ENDURANCE`, nothing bought; (d) arrival no longer provisions (the settle hunk is gone; positive control: the pre-image did); (e) good_board's `supplies.cost` equals what (a) paid; (f) the board minus `supplies` equals its pre-image, good_board timed 6+ calls in one session (0206 lesson). `scripts/db/proofs/07_standing_provision.sql` is rewritten as **07_supplies_at_sail.sql**. Specs: **new** `tests/trade.loop.spec.ts` (1440×900 and 390×844: a new company at Lisbon, Here → good → Sell row → Go; the queue holds SAIL/BUY/SAIL/SELL; on the served world it arrives and sells; a Report-side check of the purse), **new** `tests/fleet.supplies.spec.ts` (Fleets shows `Supplies N days` and no keep control). Changed: `desk.plan.spec.ts`, `desk.plantab.spec.ts`, `desk.terminal.spec.ts`, `planWords.spec.ts` (no `PROVISION FULL`), and every spec touching `fleet-keep`.

**R2 — The board says why a city is shut. Migration + client. Lands after PR #293.**
- Every `sailable:false` row gains `shut: cmd.refusal | null`: `public.passage_gate`'s own answer for that destination (region door while dark, sea gate when lit, reach), so there is one authority. This extends #293's `sea` field instead of adding a second one.
- `reachWords` prints the code's 1–2 words (§5) and no longer guesses "too far / Navigation".
- *Proof:* a self-assert at title 1 / exploration 1 from Lisbon: a level-3 region row reads `E_REGION_CLOSED` with need 3; a Pacific row from Acapulco reads `E_LEG_TOO_FAR`; sailable rows have `shut` null; the board minus `shut` equals its pre-image; timed 6+ calls. Spec `planWords.spec.ts` (+3 cases), `trade.loop.spec.ts` (a shut row says `Explore N`).

**R3 — The mini route map. Client only.** §3: stops numbered, a static fit, one line per leg with days and #293's sea tag. Spec **new** `tests/trade.map.spec.ts`: every `[data-port-code]` is a stop; the leg count equals the SAIL lines; pressing a second sell row moves neither the map box nor the card.

**R4 — Report. Migration + client, landing together (row 192).**
- *Migration:* the three ledger columns plus the one fill trigger (§4). `world.report(span)` returns `{total, sections:[{id, word, ducats, lines:[{kind, ducats}]}], places:[{kind:'port'|'voyage'|'earlier', …, ducats}], days:[{game_day, net}]}`. `world.books` is dropped from the registry in the same file. Its only caller is `Profit.tsx`, which is replaced.
- *Client:* the face id `profit` → `report`, labels `Report` / `보고`, layout §5.
- *Proof:* own probe company, rolled back. A buy, a sail, a sell, wages and a provision through the real verbs. Every new ledger row has `fleet_id`, and the trade rows also have `port_id`. The section sums equal the purse change. The place sums equal the section sums. `day ⊆ week ⊆ all`. `FOUNDING` is excluded. Old rows read "Earlier". Append-only still bites (positive control). Specs: `rpc.books.spec.ts` → **`rpc.report.spec.ts`**, **new** `tests/desk.report.spec.ts` (span chips change figures in place; sections and places stand at both widths).

**R5 — "Go to": pick a port, see what to carry. Migration + client.**
- `world.carry_to(fleet, port)`: for each good this port sells, the net at that port. The row pricing is **factored out of `world.good_board`** into one function both call, never a second copy of net. Start chip Go to → port picker (sailable first) → goods list → the same card.
- *Proof:* for 3 goods, `carry_to`'s net equals `good_board`'s row for that city to the ducat; timed 6+ calls. Spec **new** `tests/trade.goto.spec.ts`.

**R6 — Clean-up. Migration, one week after R1 is live.** Drop `provision_presets`, `fleets.provision_preset_id`, the backup table and `cmd.run_standing_provision`. Asserted: nothing references them (`pg_depend` plus a body scan).

Each slice: `npx tsc -b`, `npx eslint .`, the pure specs, and `duplication` / `sections`. Migrations follow CLAUDE.md: prod-read-only selections before the PR, renumbered at push, deployed only with `~/bin/bv-deploy.sh`.

---

## 7. Defaults I decided (the owner may reverse any of them)

1. **Plans is renamed Trade** (`거래`). Markets stays for browsing prices.
2. **Supplies margin = the existing `endurance_margin`, +15 %.** I did not add a new +20 % knob: one number means the buy and the Sail check cannot disagree. Raising it is one knob change.
3. **Supplies are bought at each SAIL, never on arrival.** Wages stay a flat 1 ducat per crew-day, unchanged.
4. ~~**Region door unchanged.**~~ **Superseded by owner row 204 (2026-10-25, migration 0218 `there_is_no_region_door`): the region door is deleted, dark, for players and merchants.** A Lisbon starter's reach is no longer cut by regions; the leg limit, supplies, money and the sea conditions (0215/0216, dark) are the rules that remain. R2's `shut` can never read `E_REGION_CLOSED`; the code is gone.
5. **Closed cities are shown, not hidden:** last in the list, with their 1–2 word reason, and not pressable.
6. **Goods sold only in shut regions:** in Here and Hold they stay listed, with `Shut` and no profit figure.
7. **Report spans = Day / Week / All**, in game days. Old ledger rows (before R4) appear as one place, "Earlier".
8. **Port fees are not a section.** They are inside Trade, because the ledger has no fee kind. Splitting them out would need a new kind written by the sell verb, and that is not in this design.
9. **Merchants are not changed** beyond R1's top-up: their planner's own PROVISION lines leave nothing for the top-up to buy.
10. **"Go" is the one button** (`출발`). It queues the whole trip, all or none. "Route" (make it repeat) stays as the second button.
