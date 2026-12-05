# Direction A: The sea is the screen

## The idea

The sea chart is the ground of every main screen, and your fleets are always on it.
The UI is a thin HUD over it: a slim rail, one company bar, and a few sharp glass panels.
HQ, Trade, Fleets and Map are four views of the same world, not four pages of cards.

## Structure

**Desktop (1440 x 731)**
- The chart fills the window, edge to edge.
- Left rail, 72 px: HQ, Trade, Fleets, Map. Below: You, Stats, Menu.
- Top bar, 44 px: rank, date and clock, income per hour, coins. Nothing else.
- Panels float on the chart at fixed places: a list on the left, the chosen thing on the right.
- The screens are sized to fit 731 px without scrolling. If a list grows past that, the whole page scrolls, chart included. No panel scrolls on its own.

**Phone (390 x 844)**
- Top bar, 48 px: coins, income per hour, clock.
- The chart is a picture at the top of the page. It scrolls away with the page. It does not follow.
- Blocks sit under it in one column. The page scrolls normally.
- Bottom nav, 60 px: HQ, Trade, Fleets, Map, Menu.
- Outside Map the chart picture is not pannable. A tap on it goes to Map.

**Always on screen:** the bar (coins, income per hour, clock) and the nav. They never change shape.

**Where things open**
- HQ: a fleet row, a move or a building opens as a fold right under what was pressed.
- Trade on phone: the good's row unfolds in place (amount, where it sells, cost, time, profit, Buy).
- Trade and Map on desktop: a press only selects. The right panel is a fixed slot that shows the selection. Nothing moves.
- Map on phone: a slot of constant height sits right under the chart and shows the chosen harbour.
- The route of a choice is drawn on the chart you are already looking at.

**Going back:** the browser Back closes what is open (fold, selection), then leaves the screen. A selection panel also has an X; a fold closes with a second tap on its row.

## Visual language

**Palette**

| Use | Hex |
|---|---|
| Text | `#f3f5f8` |
| Second text | `#b6c0cc` |
| Faint text | `#8b97a5` |
| Gold: yours, chosen, the one main button | `#e2b45c`, `#f0c877` |
| Green: gain only | `#4fcb8b` |
| Red: risk and loss only | `#f0655a` |
| Cyan: HUD lines, at sea | `#8fd8ff` |
| Blue: sea route fill | `#6aa9f5` |
| Lamp: harbour lights | `#ffe9c2` |
| Sea | `#061223` to `#143258` |
| Land | `#1c3229` to `#2a4739` |
| Coast line | `#a9c4cc` |
| Glass panel | `rgba(6,13,23,.9)` |

One colour, one meaning. Gold is no longer decoration.

**Type:** Inter first, then the system font. Sizes 13 (labels), 15 (rows), 16 to 18 (names), 20 to 28 (the figure that matters). Figures are bold and tabular. Nothing under 13 px.

**Shapes**
- Panel: dark glass, 1 px hairline, four cyan corner ticks. Square corners. Ticks turn gold when chosen.
- Tile: square bevelled cell with one icon, one word, one figure.
- Button: one gold button per screen, with a cut corner. All others are dark line buttons. All at least 44 px.
- Bars: segmented. Gold is work in progress, pale is the hold, blue is a voyage with a ship on it, green is profit.
- Fleet: one number badge (1, 2, 3) is the same on the chart and in every list.

**Map and art**
- The chart uses the real coast, with shoal bands, rhumb lines, a compass rose, rivers, hills and harbour lamps.
- Your fleets are the brightest things on it: gold hull, halo, wake, name tag.
- Other ships are small blue marks. Raiders are a red hatched zone.
- Each harbour has a drawn dawn skyline. Each fleet has a ship picture: sails set at sea, furled in port.

## The seven laws

1. **Press only selects.** Desktop panels have fixed places and sizes. Phone blocks keep their order. The only thing that grows is a fold under the finger. Nothing is sticky; the bar and nav are fixed and never change.
2. **No sideways scroll.** Chips wrap to a new line. The render script fails on any element wider than its frame.
3. **Short words.** Buy, Send, Fleet, Cost, Time, Risk, Profit, Sell at, Buys, Best move. One word per idea: "Fleets" everywhere.
4. **HQ opens in place.** Rows fold under themselves. No page, tab or drawer. The route is drawn on the HQ chart.
5. **Figures, not sentences.** Each block is an icon, a name and figures. No screen in the mock holds a sentence.
6. **No scroll boxes.** No element has its own scroll. Back closes what is open.
7. **Sizes.** Controls at least 44 px, text at least 13 px, palette contrast at least 4.5:1 (lowest measured 5.48). Phone and desktop are two real layouts.

## Deleted from today's UI

- Card stacks of label and figure rows.
- Page titles and per-screen top bars.
- The Trade city-chip grid and the 200 px goods scroll box.
- The docked bottom tray and the sheet that rides along.
- The full-screen harbour panel on phone, and the Investors drawer.
- Sticky side columns and the collapsing HQ header.
- Empty rows such as "Board off" and "Not open yet". If it is not open, it is not drawn.
- Two of the three clocks. One game clock stays.
- Duplicate words for one thing.
- Gold used as decoration.

## Components

**Survive**
- `src/chart/*`: the layers, coast, routes and fleet marks. It becomes the app's ground.
- `icons.ts`, `goodIcons.ts`, `Icon`, `Flag`.
- `Fold`, for HQ and for the phone good row.
- `Stepper`, `Sparkline`, `Clock` (one), `BackLayer` / `useBackLayer` (Back and Escape close the layer opened last; extend it to folds and selections).

**Change**
- `Nav`: a rail on desktop, five items on phone, with a mark on the active item besides colour.
- `Bar`, `CargoBar`, `LoadMeter`, `StockGauge`: merge into one segmented bar.
- `Tile`, `StatCell`, `Figure`: merge into one bevelled tile and one figure cell.
- `Button`: one gold cut-corner button, one line button.
- `ShipTile`: becomes the side-view ship picture, sails set or furled.
- `Skyline`: becomes the harbour band with the dawn picture.
- `FleetsLayer`: own fleets get the hull, halo and numbered tag.
- `SmallChart`: becomes the phone chart picture.
- `Card`, `ListPanel`: become the glass panel.
- `TradeRow`: becomes the good row with the profit bar.

**Go**
- `Tray`, `TradeTray`, `TrayTitle` (docked mode).
- `Sheet` as a pinned drawer, and `Detail` as a full page.
- `ScrollPane`.
- `Row`, `FactsLine`, `PriceRows`, `CargoRows`, `BonusRows`, `PremiumRows` as label and figure rows.
- `GroupHeading`, `Hint`, `Note`, `Empty`.
- `Minimap`: the chart is already there.
