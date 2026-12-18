# 2026-12-18: HQ is the week; one score, one clock (UX plan slices B6 and B7)

Plan: `docs/design/ux-review-2026-12-15/PLAN.md` sections 5, 7 ("HQ: the week") and 11 (B6, B7). Client only in this PR: no
migration, no switch, no knob. One server change belongs to B7 and ships by itself after it (see "Earned is profit" below).

## B6: what HQ is now
One page, four things:

| Thing | What it says | Where |
|---|---|---|
| The picture | the city's quay; a ship only for a fleet that really lies here; no plates | `features/city/HqPicture.tsx` |
| "This week" paper | the time left to the week's turn and the week's two news lines ("No news" until there are some) | `route/MyRoute.tsx` `HqWeek` |
| One row a fleet | her name, where she is and when she arrives, her stops, Earned (big) beside Planned, Send | `route/MyRoute.tsx` `FleetRoute` |
| "Last week" row | last week's Earned; a press opens the result in a tray (each fleet, Earned beside Planned), any time | `route/MyRoute.tsx` `LastWeekTray` |

Hidden through the launch list, nothing deleted (one `true` puts each back):

| Launch name | What it hides |
|---|---|
| `plates` (new) | the Market, Production, Port and Inn plates on the picture, the market read for a plate's figure, and a berth's press |
| `hqBooks` (new) | HQ's old desk and books: the worker rows, the choices at sea, the While away block, Storage, Ledger and Report, the HQ cities switch, the Invest door; with them their reads (`world.company_rate`, today's Report, the nation race, the sea choices) |
| `townHall`, `perHour`, `rank`, `jobs` | as before |

The three fleet lists (berths for every fleet, the worker rows, the My route rows) are one list now: the rows.
The week-end card (shown once, gone when closed) is the "Last week" row.

**HQ stands inside the shared shell.** `/city` is a route of `AppShell` like every tab. `CityScreen` lost its own copy of the frame, the
clock, the world's opening, the beat, the kept scroll, the founding door and the overlays; the shell's are the only ones. So the arrival
card and the reward strip show on HQ too (`tests/arrival.card.spec.ts` now sits on HQ while she sails).

**One home.** `HOME_TAB` is `LAUNCH_HOME` (`/city`): the root, a signed-in visitor and an unknown address open HQ. The arrival card's
press still opens Trade (`TRADE_TAB`), and the old `/routes` link still opens Trade.

A link from another screen to an HQ place or sheet (`/city?place=port`, the Yard from Fleets' New fleet) still opens it under the
picture: only the plates on the picture are hidden, so no press elsewhere went dead.

## B7: one score, one clock
- **One clock.** The top bar prints the week left, "5d 13h left" (`bar-week`), in place of the game's date and hour. HQ's paper prints
  the same words from the same hook (`live/useWeek.ts` `useWeekLeft`, on the shell's one clock). It is shown whether or not the weekly
  prices are lit: the week turns on Monday either way.
- **One time text.** `formatRealShort` is the one duration text: `12s`, `12m`, `3h 20m`, `2d 4h` (a whole hour is `3h`, a whole day
  `2d`). Removed, with every caller moved to it: `formatRealDuration` ("1 h 39 min"), `formatCountdown` ("1:02:07") and
  `formatTimeLeft` ("239 d 20:05:26"). The old compact form "1h02m" is "1h 2m".
- **Per hour.** HQ's money reading (`corp/money.ts`) reads today's Report, never the hourly lines, while `perHour` is hidden. This is
  the "History head says Per hour" defect B4's builder saw; the block itself is hidden with `hqBooks`.
- **Toasts stand under the top bar.** One spelling, `UNDER_BAR_CLASS` (`components/ui/screenLayout.ts`: the bar's whole height, its
  quest line included, plus a gap), for While away, the job line, the trade toast and the new-version toast. They stood at 40 px, over
  the purse and the clock on a phone (the bar is 52 px, 96 with the quest line) and at 12 px on a wide screen. This is the second
  defect B4's builder saw (the folded While-away line over the top bar's date at 390). The reward strip (a level, a mastery, the
  starter coins) is left as it is: it is one line of the top bar by its own design (2026-12-14, `tests/arrival.reward.spec.ts`).
- **Trade's "New prices in ..."** went with B5 (#1014).

## Earned is profit: a server change, by itself
`world.week_prices` serves a fleet's Earned as her ledger's coin in less coin out (0572), so a cargo bought and not yet sold reads as a
loss. The plan makes Earned profit, on #993's authority (`trip_net`). The client prints what is served, so this is one migration that
re-cuts that read (Earned = the sum of her sales' `trip_net` in the week), deployed by `bv-deploy.sh` in its own PR after this one.
Until it lands Earned is still cash.

## Decided by default (the owner may reverse)
1. The week left stands twice on HQ (top bar and the paper): the plan's HQ table names it on the paper and its section 5 names it in
   the bar. Both read one hook.
2. A fleet row always shows Earned (0 before a sale). With no plan it says "No plan" and prints no Planned figure (no dash: the
   consistency law). Planned stands beside Earned once she has a plan.
3. A ship on the quay is a picture, not a press, while the plates are hidden. Send is on her row.
4. The arrival card's press opens Trade, not the new home.
5. "Last week" is always on HQ, from the first week on (it reads 0 before a week has turned).
6. History keeps the game's dates on its day heads; only the top bar's date went.
7. A battle's clock (combat is hidden at launch) uses the one duration text too: seconds under a minute, whole minutes above
   ("In battle 7m", was "7:24").

## Ring targets (quest table, `src/domain/quests/index.ts`)
`hq-route` (the rows), `hq-route-plan` (Send), `hq-route-row`, `hq-route-last` (the Last week row) are all still shown buttons or
rows on HQ; the table is unchanged.

## Tests
- New: `tests/hq.week.spec.ts` (390 and 1440, two fleets): the four things and none of the hidden ones; a row's name, place, Earned,
  Planned, Send; every press 44 px; a ship per docked fleet; at most two screens tall on a phone; Last week opens a tray and the page
  does not move; the week clock on every tab, the same on HQ's paper; one `<main>`; what floats stands under the bar; Send opens the
  one Send.
- Changed: `hq.weekNews` (the paper, the Last week row and its tray), `trade.home` (the root opens HQ), `arrival.card` (the card on
  HQ), `format` (one duration text), `nav.geometry`, `lit.screens`, `ux.leg6.find`, `ux.leg0.hq` (the week clock for the date),
  `chart.ink` (the Sun read from the daylight mask's `data-sun-lon`, not from the bar's hour), `launch.hidden` (rows for `plates` and
  `hqBooks`), `starter.fleet`, `shell.polish`, `names.whole`, `good.class`, `cargo.bringHome`, `drive.nav`, and every regex that
  pinned "1h02m" or a clock face.
- Skipped with their hidden parts (`hiddenAtLaunch('plates')` / `('hqBooks')`): `city.phone`, `city.production`, `drive.market`,
  `hire.offerLeaves`, `hq.away`, `hq.inplace`, `hq.port`, and single tests of `city.audit`, `fold.mark`, `hq.board`, `lit.screens`,
  `market.desk`, `news.dotSize`, `pages.standStill`, `restartCompany`, `review.doors`, `trade.layout`, `ux.leg2.cargo`.
- `city-rail` (HQ's own name for the nav) is gone with HQ's own frame; the specs read `app-nav`, the nav's name on every tab.
