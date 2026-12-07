# 2026-12-07: the party's jobs on HQ, short (owner row 407)

The owner: "when pressed party in HQ, there comes a list words that are outside boxes and again, a long list that goes too far. i
want you to fix this"

Client only. No migration, no switch.

## What was wrong (reproduced before the fix, headless, a local world)

The world: `corpWorld({ veteran: true })` (tests/corpWorld.fixture.ts): the HQ company's world with every job of the Land at level 1
and Woodcutting lit, so a fresh company is offered what a company of high levels is: **88 jobs**. HQ, the Party row pressed, the
Assign sheet unfolds under it.

| | 390 x 844 | 1440 x 900 |
|---|---|---|
| Jobs drawn in the sheet | 88 tiles, two a line | 88 tiles, ONE a line (the desk's column is 337 px) |
| The sheet's height | 5,816 px (6.9 glasses) | 10,896 px (12.1 glasses) |
| A tile | 161 x 112 to 134 px | 309 x 112 px |

Words out of their boxes:
- **The foot stood over the list.** It is `sticky` at the glass's foot, with the room of five lines for its figures, and it is set
  wider than the sheet's own box (`-mx-gutter`). Every tile that scrolled under it was cut by it: half a name, half a figure
  ("884 XP / h" sliced through at 390; "Gold Dust" with "West Africa" cut in two at 1440).
- **The picked job's line stood in no box**: "Rubies · Eastern India, Ceylon & Burma", "Units 6", "0.5 goods / h · 835 XP / h",
  "Trip 11h50m" on the dark band of the foot, outside the sheet's border.
- **At 1440 the Assign press ran under the glass's foot** (its lower edge is not in the picture).
- **The party row's clock**: a far job's trip is hours ("7:40:22"); its box was 48 px, the clock stood out of it over the bar.
- The long list pushed the fleets' rows, Best move and the rest of HQ off the glass: at 1440 two of three columns stood empty.

Pictures: `2026-12-07-party-list/before-390.png`, `before-1440.png`.

## What changed

- **The sheet lists the best four** by the served XP an hour (`world.actions`' own `xp_per_hour`; nothing is worked out), one row
  each: its mark, its name whole over its land, its XP an hour. A name too long for one line turns at a space; the figure turns
  onto its own line where the name leaves it no room. Nothing is cut with "...".
- **"All jobs · 88"** under them opens the panel at the window's right edge (`Tray` `side`, as Storage's and the Map's): every job,
  the best first. The page under it does not move. A press there picks the job, the panel slides back, and the foot says its terms.
  The short list is not re-ordered by a pick: All jobs wears the ring instead.
- **The foot stands in the sheet** under the list (`Foot short`), never over a row, and inside the sheet's box.
- **The party row's clock** is as wide as its clock (at least the 48 px it was).
- One new word: `corp.allJobs` "All jobs · {n}".

| | 390 x 844 | 1440 x 900 |
|---|---|---|
| Rows in the sheet | 4 + All jobs | 4 + All jobs |
| The list's height | 288 px | 288 px |
| The sheet's height | 552 px | 552 px |
| Words out of a box | none | none |

Pictures: `2026-12-07-party-list/after-390.png`, `after-390-all.png`, `after-390-picked.png`, `after-1440.png`, `after-1440-all.png`,
`after-1440-picked.png`.

## Decided by default (the owner may reverse)

- Four, not three or five: with All jobs it is five rows, under one phone glass with the foot.
- Sorted by XP an hour: it is the one figure the server serves for every job of the Land (no coin moves ashore).
- The party has no "current" job on this sheet: Assign is open only while it is idle.
- A press in the panel picks AND closes it: on a phone the panel covers the sheet, and the terms and the Assign press are the sheet's.
- The fleets' Assign (the runs list, its standing foot) is not touched: the row is about the party.

## Proof

`tests/hq.partyList.spec.ts`, at 390 and 1440, in the veteran world: four rows then All jobs with the served count; best XP an hour
first; the list at most 360 px and the sheet no taller than the glass; no run of text leaves a box it stands in (the sheet, the
panel from head to foot, the party row at work, the party's own sheet); no type under 13 px; no "…", "..." or "—"; nothing scrolls
sideways; picking a row, opening the panel and picking from it move no row of HQ or of the sheet; the panel stands at the window's
right edge, inside the glass, under half the glass on a desk; Assign sends the party on the job picked from the panel.
