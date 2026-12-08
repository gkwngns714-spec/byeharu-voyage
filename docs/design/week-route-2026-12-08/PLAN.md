# My week's route: the card that replaces Best move (PLAN, owner row 411, 2026-12-08)

Owner, 2026-12-08: *"아니 없애야해. 그리고 가격 변동도 1주일마다 진행될거고, 1주일동안 어떤 루트로 너가 짜는지가 중요한걸로 바꾸려고"*
then: *"그 자리에, 너가 순수 눌러보고 어떤 루트를 어떻게 짜는지, 이런게 나와야하는데 가능하겠어? plan 해봐"*
(In Best move's place, the player presses around themselves and plans which route and how. Possible? Plan it.)

**Answer: yes.** Almost every piece exists. This plan composes them; it does not build a second route tool.
Nothing is built. "Decided by default" = mine; the owner may reverse any.

## 1. The rule this card keeps

The game never gives the answer. The card shows **only what the player chose**, judged at **prices the player's
own fleets have seen** (with their age). No suggestion, no ranking, no "best". Finding the good route is the skill.

## 2. The card, in Best move's slot on HQ (label: **My route**)

```
Phone 390                                    States
┌──────────────────────────────────┐         A. No plan    -> "Plan your week" + the week clock
│ My route · Gaivota   Week 3d 4h  │         B. Planning   -> opens IN PLACE (HQ fold law), below
│ ┌────────────── small chart ───┐ │         C. Running    -> the loop on the chart, where she is,
│ │ Lisbon ①──② London──③ Bordx │ │                          next stop, earned so far vs planned
│ │        └──────────────┘      │ │         D. Week ends  -> planned vs earned; "New prices: keep
│ └──────────────────────────────┘ │                          or re-plan"
│ ① Lisbon   buy Wine 120          │
│ ② London   sell Wine · buy Wool  │
│ ③ Bordeaux sell Wool             │
│ Planned +18,400 · 6.2 of 7 days  │
│ Earned so far +7,100             │
│ [ Edit ]          [ Repeat: on ] │
└──────────────────────────────────┘
```

## 3. Planning (state B), step by step

| Step | Press | What shows |
|---|---|---|
| 1 | **Plan your week** | The fold opens under the card: the small chart, her fleet at "Now". |
| 2 | tap a city | It becomes the next stop. The leg is drawn with its days; the server judges it (`world.route_legs`: too far, stores, closed sea, via harbours). |
| 3 | at each stop: **Buy** / **Sell** | The goods there at the price **she saw, and how old** (0563 seen prices). She picks goods and amounts (the basket, 0564). Unknown city = "No price seen". |
| 4 | **Confirm** / **Undo** | Keeps or drops the stop. |
| 5 | running total | Days used of 7, hold used, cost, and planned profit at seen prices. Her plan's figure only, never a comparison with other routes. |
| 6 | **Sail** | Queues the whole trip, all or none (`cmd.issue_lines`, the one Send). With **Repeat** on, the fleet runs the loop again until she changes it. |

Each fleet has its own route. With two fleets the card shows one row per fleet; pressing a row opens its route.

## 4. What exists and is reused (no copy)

- The route builder: tap city, Confirm, Undo, Final; each leg judged by the server (`useRouteBuilder`, `world.route_legs`, docs/ROUTE_BUILDER.md).
- The Route sheet and the small chart (`app/RouteSheet.tsx`, `SmallChart`): one Send (row 406 Leg 4).
- Seen prices with age (0563) and the basket (0564).
- Fleet jobs and standing routes for Repeat (0544, 0550): the confirmed week route becomes her fleet's job. One layer: the old standing-route path is not used for this.
- HQ folds (`DetailFolds`): the plan opens in place, never a new page.

## 5. What is new

1. **Remove Best move**: the HQ card, its fold ("More"), and the server read behind it (`world.best_sales`, one of the slow reads).
2. **Buy/Sell per stop inside the route builder** (today it plans stops; the buys and sales per stop are new).
3. **Weekly prices on the server** (row 411): the price list turns once a week; the week clock on the card. Within the week a city's purse and stock still cap trades (decided by default).
4. **Planned vs earned** for the running route, and the week-end card.

## 6. Slices, each live on its own

| # | Slice | Server? |
|---|---|---|
| 1 | Best move out; the **My route** card shows her fleet's current queued trip (data exists) | client only |
| 2 | Plan in place: stops + Buy/Sell per stop at seen prices + totals + Sail | client (+ maybe one read) |
| 3 | Repeat as the fleet's job; planned vs earned | small |
| 4 | Weekly prices + week clock + week-end card | migration (economy: the owner lights it) |
| 5 | First-week guide on this card (launch plan step 3) | client |

Slices 1-3 and 5 fit the 2-week launch. Slice 4 touches the economy: the riskiest part.

## 7. Questions only the owner can answer

1. **When does the week turn?** (day and hour, KST)
2. **Inside a week, do trades still move a price?** Default: no list change, but a city's purse and stock still run out.
3. **Show planned profit at all?** Default: yes, for her own plan only, at seen prices (it is her plan's arithmetic, not advice).
