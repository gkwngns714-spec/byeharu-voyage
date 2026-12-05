# B. The port is a place

## The idea

Every screen is a place drawn as a picture, and the things in the picture are the controls: the doors of Lisbon's quay are the buildings, the ships at the jetty are the fleets, the crates are the goods, the chart is a navigator's chart.
A brass plate on each thing carries its one live figure, and the one sheet of paper on a screen is the thing you are deciding right now.
Navy cards of label-and-figure rows are gone: there is a picture, plates on it, one paper, one brass button.

## Structure

**Navigation**
- Phone: a tab bar at the bottom with the same five cells as today (HQ, Trade, Fleets, Map, Menu), 78 x 64 each. The lit cell has a brass bar as well as a brass colour.
- Desktop: the same five as a 76 px rail on the left, Menu at the foot.

**Always on screen**
- A top bar that never changes size or content: where you are (Lisbon, or the tab's name), the game date, the purse. One clock only.
- The tab bar or rail.
- Nothing else is fixed. The picture scrolls away with the page.

**The three layers of every screen**
1. The picture (top): the place, with its plates.
2. The desk (dark, under or beside the picture): figures with no boxes around them, split by brass hairlines.
3. One paper: the deal on HQ, the bill on Trade. On the Map the chart itself is the paper.

**Where things open**
- HQ: a door or a berth opens a fold directly under the picture, in the page. The best move's route is on a small chart inside its paper.
- Trade, phone: a good's row unfolds in place into its bill (the one allowed unfold). Goods are plain rows in the page.
- Trade, desktop: three columns. The bill column is always there and always full (the best good is chosen on arrival), so pressing a crate only changes what it names.
- Map: the order (harbour, fleet, distance, time, risk, cost, Send) is a fixed-height strip under the chart on a phone and a column beside it on desktop. It is part of the page, not a sheet. Pressing a harbour only changes what it names.
- Fleets: Send on an idle ship opens a fold under that ship.

**Going back**
- Every fold and unfold puts one entry in the browser history. Back closes the last thing opened, then leaves the tab.
- Pressing the open thing again closes it. There is no X button to hunt for, and nothing ever covers the tab bar.

## Visual language

**Palette**
| Use | Hex |
|---|---|
| Night (page) | `#0a1220`, deep `#060b14` |
| Desk | `#101b2b`, raised `#17263a` |
| Text on dark | `#f4efe4`, muted `#c6beac`, faint `#9c9482` |
| Brass (act, yours) | `#e2b45c`, light `#f6d990`, dark `#a87a2c` |
| Paper | `#eddfc0`; ink `#2b2015`, muted ink `#5c4b35` |
| Gain / loss on dark | `#5fd39a` / `#f0655a` |
| Gain / loss on paper | `#1c6a3f` / `#a3271c` |
| At sea | `#8cc0f7` |
| Lamp light | `#ffd58a` |
| Walls / roofs / wood | `#42567c` / `#b06b4f` / `#7a5133` |
| Chart: sea, land, coast ink, route | `#f6ecd2`, `#d8bb7e`, `#3b2a1c`, `#a3271c` |

Green and red mean money only. A fleet's state is a glyph and a word (anchor Idle in brass, crate Loading in white, sail At sea in blue).

**Type**
- Inter (system stack) for everything you read and every figure, with tabular digits.
- A serif (Iowan / Palatino / Georgia) only for names: the city, a ship, a good on its paper, chart names.
- Sizes: 13 caption, 14 label, 16 body, 20 name, 26-34 figure, 44 the one hero figure. Nothing under 13.

**Shapes**
- Plate: dark, 1 px brass edge, radius 5, a word over a figure. It sits on the thing it describes.
- Paper: cream, radius 3, a fine ink rule inside the edge, a soft shadow. One per screen.
- Tile: a wooden crate with the good's glyph, or a hull drawing. Chosen = 2 px brass edge and a brass halo.
- Button: one brass button per screen, 48 px, with a hard lower edge so it reads as a thing you press. Second choices are a brass outline.
- Bar: 10-14 px thick, sunk into the desk, notched in tenths, with a lit top edge. Brass for load, green for condition, blue for a voyage.
- Chip: a 44 px pill; rows of chips wrap.

**The art**
- All of it is drawn in code (seeded houses, a few landmark shapes per city, three hull types with furled and set sails), so a new harbour costs a list of landmarks, not a painting.
- The sky is drawn for the hour: the mock shows dawn.
- The map is one ink chart: vellum sea, ochre land with a blue wash along the coast, rhumb lines, a compass rose, a ticked border, brass dividers on the desktop sheet. Harbours are small ink dots with serif names. Your own fleets are the only dark, brass-edged marks on it, drawn as ships with name tags, so they are the subject.

## The seven laws

1. **A press only selects.** Desktop Trade and both Maps have a permanent bill or order area of fixed size. Folds open below the pressed block and never move it. The top bar and tab bar never change. No sheet docks or rides the scroll.
2. **Nothing scrolls sideways.** Chips wrap (see the six harbour chips on desktop Trade). The render script found no element outside its frame.
3. **Short labels.** HQ, Trade, Fleets, Map, Menu, Market, Port, Inn, City hall, Production, Buy, Sell, Buy & sell, Send, Max, Cost, Sells, Profit, Time, Distance, Risk, Hold, Cargo, Hull, Supplies, Crew, Idle, Loading, At sea, Best move, More, New fleet, Room. One word per idea: "Fleets" everywhere (no "Workers"), "Hold" for the ship's space.
4. **HQ opens in place.** Doors and berths fold open under the picture. The route of the best move is on a small chart in its paper. No drawer, no new page.
5. **Figures, not sentences.** No sentence appears on any artboard. The top bar lost the second clock and the prices countdown (the countdown lives on Trade, once).
6. **No scroll box in the page.** Goods are rows of the page itself. The script found no element with its own scroll. Back closes the last fold.
7. **Sizes.** Checked by the script on all eight artboards: every button at least 44 px tall, every text at least 13 px, exact 390 x 844 and 1440 x 731 frames. Text colours were chosen for 4.5:1 on their surface (worked out from the palette, not measured on the pictures). Desktop is three or four columns built for a 731 px height, not a stretched phone.

## Deleted from today's UI

- Navy cards holding label-and-figure rows, and boxes inside boxes.
- The Workers list and the Best moves grid with its dashed empty slots: the ships at the jetty are the list, the paper is the move.
- "Board off", "Route · Not open yet", "No ships here or coming", and every other sentence.
- The 200 px goods box on the phone, the fixed city strip, and the Buy and Sell pair on every card (ten gold buttons).
- The bottom sheet for a good and for a harbour, and the full-screen harbour panel that hid the map.
- The Investors drawer; the side column that follows the scroll; the title that pins and shrinks.
- The slider next to the stepper.
- The bright blue and olive day map and the green hull for "docked".
- The KST clock and the prices countdown in the top bar.
- The /office screen.

## Components

**Survive**
- `icons.ts`, `goodIcons.ts` (the glyph now sits on a crate), `Flag`, `Portrait`, `Stepper`, `Chip`, `Fold`, `Button` (two looks only: brass and outline).
- The chart engine in `src/chart/` (coast, harbours, ship motion): new ink style, same data.

**Change**
- `Bar`: thicker, notched, three colours with fixed meanings.
- `Skyline.tsx` becomes the Scene: the same per-city landmarks, drawn as a waterfront with a quay and water, and able to hold doors, berths and plates.
- `ShipTile` and the top-down hull glyphs become side-view hulls (three types, two sail states) used on HQ, Fleets, the fleet picker and the chart.
- `Tile` becomes the crate tile and the hull tile.
- `TradeTray` and `TradePanel` become one Bill (paper): sell-at list, small chart, amount, four figures.
- `Row` stays for lists in Menu screens only.

**Go**
- `Tray` as the default overlay (Trade and Map no longer open one), `Sheet`'s pinned title, `PageSplit`'s sticky side, `Card` as the page's building block, `PlateDisc`, `Ring`, `HqBoard`'s slot grid, the chart's day palette.
