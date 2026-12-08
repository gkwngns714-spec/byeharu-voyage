# Prices: one good across every known city, the pin, the city name's presses (owner row 406, the convenience plan's Leg 3, the client)

2026-12-07. Client only. Stacked on #955 (the server, 0563, dark behind `seen_prices_enabled`) and #960 (Leg 0's shared parts: the one time text). Not merged by the builder.

## What the player gets
- **Prices** on a good (Trade's bill, each good in her hold on Trade and on HQ) opens ONE table, in from the right: every city she knows a price of, with Buy, Sell, the time away (the one time text; "Here" where she lies), the profit on her hold, and the price's age ("live", or "seen 3 h ago"). Sort chips Profit / Near / Price (they wrap). The best row is marked "Best".
- A row pressed only selects. Under the table stands the city pressed (the first row until one is): its whole name, how far, and its presses: **Sell** or **Sail & sell** (Buy / Sail & buy with none aboard), **Sail here** (the route sheet: the trip drawn where it was chosen), **Show on map**.
- **Pin** in the table's head. A pinned good stands first on Trade (marked), and colours the Map: a new "Prices" choice in the Map's filter rings every known city (cheap green, dear amber and doubled, the rest faint; a price only seen, dashed), with a key that names the good and, with several pins, lets her choose which.
- Her hold (Trade's Sell fold, HQ's fleet sheet) is now one row a good: name, units, what she paid, the best city, **Sell** (where she lies) and **Prices**.

## One authority each
- `src/live/prices/` (under `live`, which every screen may import; a screen may not import another screen): `PriceTable.tsx`: the one table. `PricesPanel.tsx`: its panel (`Tray mode="side"`, the existing right-edge slide; mounted by the shell and by HQ). `PricesPress.tsx`: the one "Prices" press. `priceRows.ts`: the order and the Map's thirds (pure). `pricesAsk.ts`: the ask.
- `src/components/place/` (new, the plan's "City name + actions"): `PlaceName` (flag and whole name) and `Place` (name, a note, Sail here / Prices / Show on map). The design system imports nothing above it, so the name, the flag and what each press opens are parameters, filled by ONE hook, `src/live/usePlace.tsx`: a screen writes `<Place {...usePlace(code)} />`. Its first user is the table; later legs replace plain city text with it.
- `src/live/pins.ts`: the one holder of `world.pins()` and the one door to `cmd.pin_good`. `src/live/useGoodPrices.ts`: the one read of `world.good_prices` (asked once for a good and a fleet, again when her hold changes; never on the beat).
- **Deleted:** `src/features/command/buysell/CargoBest.tsx` (the hold's own list of places: a board read a good, its own profit and "avg" words), the unused `worldWatchlist` wrapper with its catalogue entry and types, and the words `desk.avg`, `desk.noPlace`.

## Decided by default (the owner may reverse)
- The hold lists goods and opens the table in the panel; the table is not printed once a good inside the hold (a fog-lit company knows 13 or more cities: several goods would be a page of rows).
- A pin turns the Map's Prices layer on for that good (her press); Off at the Map's filter gives the chart back.
- Cheap and dear are the lowest and highest third of what the known cities PAY for the good.
- Sail here closes the panel and opens the route sheet (the sheet is then the last thing opened; Back closes it).
- The table's profit is the server's listed-price figure (0563: units x (sell - paid)). The hold's old "Here" profit (the sale's own dry run) is no longer printed in the hold; the Sell bill says it.
- The age is the game's one relative time (`formatRelative`): "seen 3 h ago", not "3h".
- While `seen_prices_enabled` is dark: no Prices press, no pin, no Map choice; a good in her hold has its name, units and Sell. **So the switch should be lit before, or with, this client**: dark, the hold no longer lists other cities to sell in.

## Checked
- `tsc`, `eslint`, `vite build`.
- New `tests/ux.prices.spec.ts` at 390x844 and 1440x900 on the lit HQ world with prices and the fog lit: the table, the panel's place (right edge, under the top bar, over no tab bar), the sorts, a row pressed moves no row, the place and Sail here, no text under 13 px, no dash, nothing sideways, the pin on Trade and on the Map, the hold.
- Touched specs adapted to the table through `tests/seenPrices.fixture.ts`: `command.sellCargo`, `sell.profit`, `trade.map`, `trade.flow`, `names.whole`, `ux.leg0.trade`, `wreck.fix`, `rpc.surface`.
