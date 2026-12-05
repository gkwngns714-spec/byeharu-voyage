# Direction C: the company board

## The idea

The game is a company you run, so its home is a board of tiles you can read in one glance: income per hour as the hero figure, every fleet a worker tile with a drawn ship and a thick bar that fills, goods as an inventory grid of drawn item tiles. A press opens what it touched in place, and on a desktop every screen is three or four fixed zones that fill 1440 x 731 with no page scroll. The sea chart is a strong picture exactly where a route is chosen (Map, a move, an order, a fleet's leg) and nowhere else.

## Structure

**Navigation**
- Phone: a bottom bar of five cells (HQ, Trade, Fleets, Map, Menu). The lit cell has a brass bar on top as well as colour. Fleets carries a brass count of idle fleets.
- Desktop: a left rail, 84 px, with the same cells plus You and Stats, and Menu at the foot.

**Always on screen**
- One top strip, the same on every tab: flag and city, date, income per hour, purse. It never changes shape. The KST clock and the prices countdown are gone from it.
- The nav. Nothing else is fixed.

**Where things open**
- HQ: a press on a fleet tile, a move or a building opens a fold under that row of tiles, in the same column, with a notch pointing at the tile pressed. No page, no tab, no drawer.
- Trade, phone: a press on a good unfolds that row of the grid (the one exception the owner allows). The fold holds where it sells, the route on a small chart, the amount, four figures and one button.
- Trade, desktop: the right zone is the order. It is always there at one size; a press on a good only changes what it shows.
- Map, phone: the chart is a picture at the top of the page (374 px) and the send board is ordinary page under it. Nothing covers the chart. Desktop: the send board is the fixed right zone.
- Fleets: each fleet is one tile holding everything about her; a press unfolds her ships under her.

**Going back**
- Every fold and every choice (a good, a harbour, a fleet) is one history entry. Browser Back and Escape close it and return focus to the tile that opened it. The close button on a harbour does the same.

**Desktop zones (1440 x 731)**
- HQ: income and rank / fleets and best moves / the city.
- Trade: the trading fleet and markets / the goods grid, hold and storage / the order.
- Map: the chart / the send board.
- Fleets: one tall tile per fleet / room and new fleet.
- With more content than the glass holds, the whole page scrolls. No zone scrolls by itself.

## Visual language

**Palette**
| use | hex |
|---|---|
| ground (deep sea, top to bottom) | `#14304d` to `#0a1522` to `#060c14` |
| strip and rail | `#0b1623` |
| tile (raised), top to bottom | `#1b2a3e` to `#142031`, edge `#2a3a52`, lip `#04080e` |
| well (sunk: bar tracks, slots, figure cells) | `#09111b`, edge `#22324a` |
| ink / muted / faint | `#f2f5f9` / `#b4bfcd` / `#93a0b0` |
| brass, the one accent (yours, chosen, the one action) | `#e9b949`, light `#f6cf6b`, lip `#8c6212` |
| sailing | `#55a8ff` |
| gain (money coming in, cheap) | `#49cc8a` |
| risk (raiders, damage, dear) | `#f0655a` |
| condition bars | `#9fb2c6` |
| chart: sea / land / coast / harbour lamp | `#0c2140` / `#3a5740` / `#b3c5d3` / `#ffd98a` |
| item wells by class | spice `#7d3a26`, raw `#5c6230`, metal `#3f5670`, luxury `#236a72`, textile `#5f3d7c` |

**Type.** Inter, then the system face. Five sizes only: 13 (labels), 15 (names, body), 18 (figures), 22 (titles, big figures), 40 phone / 54 desktop (the income hero). Weight 700 for names and figures, tabular digits. No capitals-only labels.

**Shapes**
- Tile: radius 14, a light top edge and a hard 3 px dark lip under it, so it reads as a slab you can press. Chosen: brass edge, brass lip, a soft brass halo.
- Well: radius 10, inner shadow. Anything that holds a value sits in a well.
- Button: one brass slab per screen, 46 to 52 px, 4 px lip. Second-rank actions are a dark slab with a brass edge. Square 46 px buttons for plus, minus, close.
- Bar: 14 px, 18 px for progress, 22 px on the desktop fleet tile. Sunk track, glossy fill, moving stripes and a white leading edge while it is live. A dashed brass fill is a preview (the hold after this buy).
- Ring: rank and each level, with its glyph inside, its number on a brass badge and its name under it.
- Pips: counted room (fleets 3 / 4, risk 3 of 3).

**Art**
- Ships: three hulls drawn from the side (Chalupa, Hoy, Crayer), sails set and a wake when sailing, furled at a lamp-lit quay when idle, crates on the quay when selling. The picture is the state.
- Goods: one drawn mark per good on a well tinted by its class.
- Buildings: one drawn mark each (market stall, works, crane, inn, hall, ledger).
- City: a dusk skyline per city with its own landmarks (Lisbon: Belem tower, the cathedral, the castle; Seville: the Giralda, the Torre del Oro).
- Chart: the night chart kept and pushed: portolan lines from a compass rose, shallows glowing along the coast, harbours as lamps with flags. Your fleets are the largest marks on it: a brass hull in a brass ring with a name plate and her time. The course being chosen is brass and dashed; a course under way is blue. Raiders' water is a red hatched patch on the route itself.

## The seven laws

1. **A press only selects.** Tiles keep one size in every state: an idle fleet's Send button takes the room its bar and time take. On desktop the open thing lives in a zone that is always there. Nothing is sticky, nothing docks, the top strip and nav never change. A fold opens under the row, so the tile under the finger does not move.
2. **Nothing scrolls sideways.** Every row is a grid of a fixed count (3 goods on a phone, 5 on desktop) or it wraps (city chips, slots, the income legend). The render script fails on any element wider than its frame.
3. **1-2 plain words.** Income, Fleets, Best move, Send, Buy, Sell, Sell at, Cost, Sells, Profit, Time, Miles, Risk, If raided, Fight, Flee, Pay, Hold, Storage, Room, Market, Works, Port, Inn, Hall. One word per idea: "Fleets" everywhere (never "Workers"), "Report" (never "Ledger").
4. **HQ opens in place.** Folds only. The best move carries its small chart with the route on it; on desktop a press on another move redraws that chart in the same box.
5. **Figures, not sentences.** There is no prose on any board. Reasons for income are bars. Risk is three pips. A fleet's condition is three small bars with one figure each.
6. **No scroll box in the page.** The goods grid is ordinary page. The trade fold is as tall as its content. Back closes whatever is open.
7. **Sizes.** Every press target is at least 44 px, all text at least 13 px, contrast at least 4.5:1; the render script asserts the first two on every artboard and the third on HTML text. Both 390 x 844 and 1440 x 731 are drawn, and the desktop is zones, not a stretched phone.

## Deleted from today's UI

- The navy card with label-and-figure rows, as a pattern.
- The docked bottom sheet and the side tray (trade tray, harbour tray, Assign sheet, Investors drawer).
- Detail pages that drop the top bar (Your cargo, Route, a fleet's page, a ship's page): they become folds.
- The sticky side column, the header that shrinks on scroll, the 200 px goods box.
- "Board off", "Route · Not open yet", the dashed empty boxes, "Workers", the second Ledger card, the KST clock, the prices countdown, "On board 0" on every good, a Sell button on every good card.
- The page titles (Trade, Fleets): the nav already says where you are.
- The old /office and /port screens.
- The percent, zoom figure and coordinates on the chart.

## Existing components

**Survive**
- `icons.ts` glyphs (used for the nav and the small meters), `Flag`, `Ring`, the chart engine in `src/chart/` (projection, coast, layers, hit test, ship motion), the tokens' shape in `index.css` (one accent, three inks), `usePress`, the back layer (`useBackLayer`).

**Change**
- `Tile` becomes the one surface (raised slab, chosen state); `Card` folds into it.
- `Bar` gets the thick, live, preview and stacked forms; `CargoBar`, `LoadMeter`, `StackedBar`, `RankBars` become that one bar.
- `Button`: one brass primary, one outline, one quiet; the "tonal" wash goes.
- `ShipTile` becomes the worker tile, with a side-view ship picture in place of the top-view hull.
- `goodIcons.ts`: each line glyph is redrawn as a filled mark on a class well.
- `Skyline`: from six regional silhouettes toward a landmark skyline per major city, regional as the fallback.
- `Fold` stays as the one way to open, loses its scroll-into-view.
- `Segmented`, `Chip`, `Stepper`, `StatCell` (the figure cell) restyled as wells.
- Chart layers: your fleets drawn larger with name plates (`FleetsLayer`), harbours as lamps (`PortsLayer`), the planned course in brass (`ShipPathLayer`), portolan lines added to `SeaLayer`.

**Go**
- `Tray`, `TrayTitle`, `trayDetents`, `Detail` pages, `Sheet`'s pinned title, `ScrollPane`, `ListPanel`, `Row` / `MarkRow` / `TradeRow` as the default way to show a thing, `FactsLine`, `PageSplit`'s sticky side, the second trade surface (`TradePanel` or `TradeTray`: one remains, as the fold).
