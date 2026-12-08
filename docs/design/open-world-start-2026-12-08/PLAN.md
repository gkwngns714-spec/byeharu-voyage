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
| 5 | First-week guide starts from the chosen HQ (with the My route card, row 411) | client | yes |

Checks for each: phone 390 and desktop 1440 at DPR 2, headless; drag to every edge; zoom fully out; a closed-sea city cannot be
reached from search, links or the route builder.

## 6. Questions only the owner can answer

1. **"Fewer ships" means A, B, or both?** Default: both, A switched on by you. If A: how many NPC fleets in the open seas?
2. **Levant & Egypt (Beirut, Alexandria):** open with Turkey, or closed? Default: as they are today (to be checked, §1).
3. **Existing players beyond the lock:** none are (0541 brought every fleet home; one Japanese company at Sakai was left at her capital).
   Default: that company keeps its home seas, as 0541 decided, so for her `open_area` also takes in her home seas and her own fleets
   (the server adds them; otherwise the lock would hide her own ship).
