# The launch world: Europe and the Turkey seas only, the map locked to them, a small start, a country first (PLAN, owner row 412, 2026-12-08)

Owner, 2026-12-08: *"i need a real good plan, i want europe and upper middle east (turkey area) to be opened first, without able to move
map from other places - locked, and also fewer ships to start with, first choosing a country for HQ. plan it"*

Nothing is built. "Decided by default" = mine; the owner may reverse any. Every "exists" below was read in the code on 2026-12-08.

## 0. In five lines

1. **The open seas already match the ask.** The boundary (0541) opens rung 1 only: Mediterranean, Aegean, Black Sea, Adriatic, Ionian, Bay of
   Biscay, Channel, Irish Sea, North Sea, Baltic, NE Atlantic, Norwegian coast. Turkey's seas (Aegean, Marmara, Black Sea) are inside.
2. **What is missing is the map.** Today the chart pans and zooms over the whole world (it is not clamped, `src/chart/ChartCanvas.tsx:80`).
   New: the chart is locked to the open area, and everything outside is drawn as closed.
3. **Country first already exists** (`features/found/SignTheBook.tsx`, `cmd.found_house`, Europe-only by `public.nation_in_europe`, the
   Ottomans included). New: the country is chosen on the map, and its capital is shown as the HQ before signing.
4. **Small start:** a new company already gets ONE ship (a caravel) and 40,000. New: fewer ships around her (§4), and only starter hulls
   in the yard at first.
5. Five slices; 1-3 are client-only and fit the 22 Dec launch. Slice 4 changes the world (NPC count), and the owner switches it on.

## 1. The open area: one rule, read by the map too

- **Exists:** `world_config.seas_open_rung = 1` is THE knob (0541). A sea above it refuses "<Sea> closed for now." Ports and courses
  beyond it cannot be reached. Raising the knob opens the world continent by continent (2 Africa, 3 North America, ...).
- **New (server, one read, no table):** `world.snapshot` serves `open_area`: the bounding box of the harbours of the open seas, plus a
  margin, computed from the same knob. One authority: the map never keeps its own list of places.
- **Upper Middle East:** the Turkey seas are open. **To check before slice 1:** which zone Levant & Egypt harbours (Beirut, Alexandria)
  fall in. If they are in `MED` they are open now. Decided by default: keep them open (they are rung 1 today, and closing them is a new rule).

## 2. The map, locked (client)

| What | Rule |
|---|---|
| Pan | The view's centre cannot leave `open_area`. A drag past the edge stops there (no rubber band, no jump). |
| Zoom out | The widest zoom shows `open_area` whole, no further. No world view. |
| East-west wrap | Off while locked (the open area does not cross the date line). |
| Outside the area | Land and sea are drawn dimmed, with no harbour names, no NPC ships and no routes. One quiet label across each closed sea: "Closed for now". |
| Minimap | Frames `open_area`, not the world. |
| Small charts (HQ, route sheet) | Open on their own frame as today, clamped by the same rule. |
| Locked how long | Until the knob rises. The lock reads the knob, so opening Africa later widens the map at the same moment, with no client release. |

One place in the code: the view clamp in `src/chart/chartView.ts` (where `clampView` lived), fed by `open_area`. Every chart (Map tab,
SmallChart, Minimap) gets it from there. NO second clamp per screen.

## 3. Country first, HQ shown (client, the founding screen)

Today: name, country list, sign. Order of the new founding (one page, no extra steps):

1. **Pick a country on the map.** The locked map, each foundable country's capital marked with its flag. Tap one: its card shows the
   capital (your HQ), its seas, its goods and its sailing bonus (whatever the server already serves; nothing invented).
   The list stays under the map for small screens.
2. **Name the company.**
3. **Sign.** You start in that capital with one ship.

Foundable today (`public.nation_in_europe`): Portugal, Spain, England, the Netherlands, France, the Ottomans (Istanbul), plus any other
country whose capital harbour is in the eight European regions. **Decided by default:** that list, unchanged.

## 4. Fewer ships

A new company ALREADY starts with one ship. "Fewer ships to start with" is read here as two things; the owner picks (question 1):

- **A. Fewer ships in the world at launch.** The open seas carry a large share of the ~760 NPC merchant fleets (NPC_FLEET_SCALE.md),
  plus pirates and navies. Cut them to a set number in the open seas, by the existing per-country weighting. This also lightens the
  database for the 20-player test. It changes prices and traffic, so it is the owner's switch (one knob, rollback = the old number).
- **B. Fewer hulls in the yard at first.** The yard shows only the starter hulls (caravel class and the Barca of the second fleet); the
  rest unlock by level. Client display plus one server rule so a hidden hull cannot be bought by a direct call.

Decided by default: **both**, A off until the owner lights it.

## 5. Slices, each live on its own

| # | Slice | Server? | Launch? |
|---|---|---|---|
| 1 | `open_area` read + the locked chart (pan, zoom, wrap off, closed seas dimmed, minimap) | one read | yes |
| 2 | Founding on the map: country, capital as HQ, then name and sign | client | yes |
| 3 | Yard shows starter hulls only; hidden hulls refused by the server | small | yes |
| 4 | Fewer NPC ships in the open seas (knob, owner lights) | migration + knob | owner |
| 5 | **The guided first week: a quest chain that demos every part of the game (§7)** | one read, no new table | yes |

Checks for each: phone 390 and desktop 1440 at DPR 2, headless; drag to every edge; zoom fully out; a closed-sea city cannot be
reached from search, links or the route builder.

## 7. The guided first week: quests that show everything (owner, 2026-12-08: *"퀘스트 식으로 모든거 demo? 약간 알려주는 느낌으로"*)

Not a wall of help text. One quest at a time: it says what to do in one line, **points at the exact button** (a brass ring that pulses
on it), and ticks itself when the player does it for real. The player always plays the real game; the quest only shows the way.

**How it looks**
- A slim **quest bar** above the tab bar: `Quest 3/12 · Buy your first cargo` and `Show me` / `Skip`.
- **Show me**: goes to the right tab and rings the button to press. Nothing is pressed for her. Nothing covers the button.
- **Done**: a one-line tick ("Bought 120 Wine"), then the next quest. The chain can be hidden in Menu and brought back.
- Locked map (slices 1-2) keeps the first week inside Europe and Turkey, so every quest happens on the same small map.

**The chain (each line = one real action, checked by the server from what she did)**

| # | Quest | Shows | Done when |
|---|---|---|---|
| 1 | Pick your country | the map, flags, capital = HQ | company founded |
| 2 | Look at your port | HQ plates: Market, Port, Inn, Production | opened one plate |
| 3 | Read the prices | Trade: prices with how old they are | opened prices |
| 4 | Buy your first cargo | Buy basket, hold bar | first buy |
| 5 | Plan this week's route | the My route card: tap cities, Buy/Sell per stop | a plan with 2+ stops |
| 6 | Set sail | Sail; Fleets and Map show her at sea | first voyage started |
| 7 | Sell at the next city | Sell all, profit per line | first sale |
| 8 | See what your fleet learned | prices she has now seen in that city | first new city seen |
| 9 | Store and move goods | Cargo tab: storage, Move | first store or move |
| 10 | Level up Trading | the level card and what it opens | Trading level 2 |
| 11 | Repeat the route | Repeat on, planned vs earned | a route repeated once |
| 12 | Week's end | result card: keep or re-plan | first week turned |
| goal | Your second fleet | the Barca goal card | second fleet bought |

**Rewards**: the closed economy makes no money from nothing, so **a quest pays no coin** (decided by default). The reward is the next
thing opened and a little Trading experience. (Owner question 4.)

**Server**: one read, `world.quests`, worked out from what is already written (events, voyages, trades, levels). No new table, no cron,
no writes, except one flag when she hides the chain. One authority: the quest never keeps its own copy of her progress.

**Client**: one quest bar component and one "ring this button" hook, used by every tab through a test id. No tab builds its own guide.

**Lifts row 311** ("no quests yet") for this chain only: the owner decides (question 5).

## 6. Questions only the owner can answer

1. **"Fewer ships" means A, B, or both?** Default: both, A switched on by you. If A: how many NPC fleets in the open seas?
2. **Levant & Egypt (Beirut, Alexandria):** open with Turkey, or closed? Default: as they are today (to be checked, §1).
3. **Existing players beyond the lock:** none are (0541 brought every fleet home; one Japanese company at Sakai was left at her capital).
   Default: that company keeps its home seas, as 0541 decided, so for her `open_area` also takes in her home seas and her own fleets
   (the server adds them; otherwise the lock would hide her own ship).
4. **Quest rewards:** none in coin (closed economy), only XP and the next thing opened? Default: yes.
5. **Row 311 said "no quests yet".** Lift it for this guided chain? Default: yes, the chain only (no quest boards, no daily quests).
