# 2026-12-27: Clear words (client only)

Seven small confusions left by the newcomer's play-test of eleven trips (`~/dev/playtest-tools/play.log`). For each: the cause in the
code, whether it is still true on main, and what was done. Send's files are being rebuilt on another branch (#1055), so a fix that
belongs there is written down here and not made.

## 1. "96%" beside a price

Cause: `UsualPct` (Trade's rows and the good's tray) prints the price as a share of the city's usual price, and says so only in a
hover title, which a phone never shows. Still true on main.

Done: the good's tray, where she looks at one good, prints `96% of the usual price`. A row keeps the bare figure in the same colour
(its room is the price's). `desk.ofUsual` is the one line for the tray, the title and the screen reader.

## 2. "Store goods" with nothing to store

Cause: the server's step is done by a STORED, TAKEN or CARGO_MOVED event (0581), which needs goods aboard a fleet that lies in a
port with a Storage. The line said only "Store goods", and with every hold empty Show me rang a fleet's empty block on Cargo. Still
true on main.

Done: `storeReady` (domain/quests) reads the three facts the good's own Move already reads (where each fleet lies, what she
carries, whether the city keeps a Storage). While false the line reads `Store goods: needs cargo in port`. With no goods on any
fleet Show me goes to Trade's Buy. The server alone still says when the step is done.

## 3. The hold reads "17 / 189" on Fleets and "13 / 185" on Send

Cause: two bases. Fleets, Trade and Cargo print `fleetHoldUsed / fleetHoldTotal`: goods and stores over the whole hold (13 tons of
goods + 4 of water and food = 17, of 189). Send prints the plan's goods over the room goods can have: `figures.tuns` over
`capacity = free_hold + goods aboard` (13 of 185). Both are right sums; the difference on each side is her stores. Still true on
main (`src/app/SendBody.tsx`, the Hold `FigurePair`).

Not done (Send is off limits). The exact fix, in `src/app/SendBody.tsx`: Send joins the other three screens.

```tsx
import { fleetHoldTotal } from '../domain/fleet'
// the tons of the hold her stores take: what the served free hold leaves out
const holdTotal = fleetHoldTotal(fleet)
const stores = Math.max(0, holdTotal - capacity)
<FigurePair label={t('week.hold')} value={formatOfTotal(figures.tuns + stores, holdTotal)} tone={figures.tuns > capacity ? 'danger' : undefined} />
```

`capacity` stays what every room check in the file uses; only the printed pair changes. The specs that read Send's Hold as text
need the new figures (`grep -rn "week.hold\|Hold" tests/send*.spec.ts`).

## 4. Nine minutes away, nothing summed up

Cause: the While-away card is drawn after `AWAY_MS` out of view, and that was ten minutes (from when a trip took an hour). She was
away 9 minutes 3 seconds; her purse had grown by 21,604. Still true on main.

Done: `AWAY_MS` is three minutes, the shortest trip. Anyone gone for a whole trip is told; a glance at another tab is shorter and is
told nothing. The card is still drawn only when the purse moved, a route closed a lap or something needs her. A reload is not
"away": the page writes its mark as it goes.

## 5. A trip planned at 47 minutes took 64

Measured on the local chain (the server's own functions, a new company's Barca):

| What | Adds | How often |
|---|---|---|
| **Her load.** `voyage.ship_speed_of`: speed x (1 - `load_speed_penalty` 0.25 x fill). | Up to a third more time with a full hold (14.91 knots as quoted, 11.25 full: time x 1.326) | Every trip that buys |
| Weather (0602, `hazard_delay_max_share`) | At most a quarter of the trip | About 1 to 3.5 trips in 100 |
| Port time at each stop, and the arrivals beat | About a minute a stop | Every stop |

The quote and a departure at the same load agree to the second (Safi to Hoorn 1,855 s both). The 17 minutes were the load: Send's
Time is `world.route_legs`' days, "at her speed now" (0346), read while her hold was empty, and the plan then bought a full hold
(195 / 195). 47 min x 1.326 = 62, and two stops' port time makes 64.

So the shown time is honest for a plan that only sells, and too short by up to a third for a plan that buys. Not done (the figure is
Send's, and its honest value is the server's). The exact fix:

1. Server, one hunk in `world.route_legs` beside `'days'`: `'days_full', round(v_nm / greatest(voyage.fleet_speed_of(voyage.fleet_speed_parts(p_fleet), 1, null), 0.1) / 24, 2)`
   (her speed with a full hold, by the one speed rule). No knob is served to the client and no rule is copied.
2. Client, `src/app/SendBody.tsx`, the Time `FigurePair`: when the plan buys anything, print the spread, `47m to 1h 2m`
   (`formatRealShort` of the sum of `days` and of `days_full`); a plan that buys nothing keeps the one figure.

## 6. Storm ahead below the fold at 390

Two different lines. The one with a clock, a storm met at sea (`StormAhead`, on her fleet's card), and the one before sailing
(`StormOrder`, in the Send tray). See "Seen" below for the measured boxes.

The Send tray's line is the one out of sight: `SendBody.tsx` draws `StormOrder` as the last row of the scrolling list of stops, and
with the fleet picker (two fleets) and two stops the list's window ends above it. Not done (Send is off limits). The exact fix: move
`{shown('seaOrders') && stormLegs.length > 0 && <StormOrder ... />}` out of the scrolling list into the tray's fixed foot, directly
above `week-figures`, so the choice stands with Time, Hold and Planned whatever the number of stops.

## 7. A 16 minute Repeat leaves nothing to decide

Nothing was built. What exists for her to do meanwhile:

| What | Where | Did the screen she waits on point to it |
|---|---|---|
| A city's jobs (a cargo with a clock) | Trade, Jobs | No |
| Tomorrow's event | HQ's week paper; Trade | HQ shows it; Fleets did not |
| A second fleet | Fleets, the New fleet row (while offered) | Yes, on Fleets |
| Prices of any city | Trade's city chips; a good's Prices | No |
| Her next stop, planned while she sails | Fleets, Next stop on her card | Yes |
| A storm met | Her card at sea | Yes |

Done: one line under the Fleets list while every fleet is at sea or working: `While you wait` and a press, `See jobs`, which opens
Trade on its Jobs face. It stands under everything the list holds, so it moves nothing when it comes.

## Seen

On a served build (port 4467, the local world), at 390 x 844 and 1440 x 900, pictures looked at:

- The good's tray reads `Buy 73.5 92% of the usual price` on one line; the rows keep `92%`.
- With an empty hold the line reads `Quest 7/9 · Store goods: needs cargo in port` (two lines inside the bar's row at 390, whole) and
  Show me lands on Trade's Buy with the first Add ringed. With the first cargo aboard in Lisbon it reads `Store goods` and rings the
  good's row on Cargo.
- A return after two minutes with the purse moved: no card. After four: `While away · 4m`, `Money +500`.
- One fleet at sea: `While you wait [See jobs]` under the New fleet row; the press opens Trade on Jobs.
- **Storm ahead, measured at 390 with two fleets** (every trip made to meet a storm):
  - On Fleets, the fleet with the storm drawn SECOND, under an idle fleet and the Make ready row: the strip lies at 641 to 775 px and
    the tab bar starts at 787. It is whole on the glass, with 12 px to spare. Not below the fold on today's main; no change made.
    A third fleet is under the fold whatever it says (a list).
  - In the Send tray with two stops: the storm line's box is 713 to 822, the fixed figures start at 682 and the tab bar at 787. It
    is out of sight until the list of stops is scrolled. This is the one that is true (fix written in section 6).
- The same plan read `11m` with an empty hold and `14m` with 180 / 180 aboard: Send's Time follows the load she has, not the load
  she plans (section 5).

## Not exact

- `storeReady` does not know a Storage that is full, or two of her fleets in one port with no Storage (goods can be passed between
  them, which also ends the step): the line then says a need that is already met, or not met. The server decides the step.
- The away threshold is this device's clock and this device's mark: a second device has its own.
- Item 5's figures are from a new company's ship on the local chain, not from the play-test's own voyage rows.
- The `While you wait` line stands under the New fleet offer; when that offer's own read lands after it, the line steps down once.

## Undo

Each is one place: `AWAY_MS` back to `10 * 60_000`; `said` off the tray's `UsualPct`; the `cargoFirst` branch out of `QuestBar`;
the `fleets-meanwhile` block out of `FleetsScreen`. Or revert the PR: no migration, no stored state.
