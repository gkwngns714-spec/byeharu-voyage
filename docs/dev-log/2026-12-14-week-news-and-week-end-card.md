# 2026-12-14 - The week's news and the week-end card (0576, owner rows 411 / 413 R2)

The two parts of remaster R2 that were missing (`docs/design/remaster-2026-12-11/PLAN.md`): news lines with each weekly price turn, and the
week-end card. Launch Tue 22 Dec.

## The news (one authority: the turn)
- `public.week_turn` (0572) already posts, at each turn that has a previous list, the recorded pair whose list rose most and the one that
  fell most, as two `WEEK_PRICE` news rows, from the two lists themselves ("This week: Plum +763% · Portsmouth" is prod's first). Their
  ids are in `public.price_weeks.news`. Nothing is invented and nothing is stored a second time.
- **0576** adds the one read: `world.week_news()` (STABLE, authenticated, registered): `{on, week, items}`, the standing list's rows in the
  news shape. No switch, table, job or knob; it rides `week_prices_enabled` (dark, no list or the first list: `items []`).
- Client: `src/live/WeekNewsLine.tsx` words an item as every headline (`newsWords.ts`). HQ: both lines at the foot of My route. Trade: only
  the line at the city in hand, in the foot above the goal card.
- **At most two status lines on Trade (owner 2026-12-14, TradeStrips):** the news is one of the strips `stripOrder` chooses from (the one authority): event, then the week's news at this city, then the first voyage, then the goal; the clock is the other line. Others go behind More.
- **Open squares and a plain cap (coordinator correction):** the writer (`week_turn`) and the reader both ask `public.square_shut(public.harbour_square(port))`; a move must be 10-60% (`week_news_min_pct` / `week_news_cap_pct`, decided by default) else it is left out; kinds WEEK_UP/WEEK_DOWN read "Plum dear in Portsmouth (+40%)".
- **Decided by default:** no cause is guessed ("Plague in Venice" would be invented): the line is the list's own figure. The two lines are
  0572's choice (biggest rise, biggest fall of the recorded pairs). On prod the first week's two are extreme single pairs (+763%, -81%).

## The week-end card
- `src/features/city/route/MyRoute.tsx` `WeekEndCard`: when the week has turned over a plan she made last week, ONE card at the head of My
  route, a row a fleet that had a plan: Planned (her own figure, kept on the device, `useWeekPlans`) against Earned (her ledger by fleet last
  week, `world.week_prices().last`, the same figure the card's Earned has all week). It replaces the per-fleet "Last week" block (not kept
  twice). Close sets `useWeekPlans.seen` to this week: once a week.
- Quest step 12 "Week's end" rings `hq-route-last` (that card) while it stands, else `hq-route`. The server fact (week turned since her first
  route plan) is unchanged.
- Earned is the ledger's coin in less coin out tagged to the fleet (trades, fees, stores), as 0572 serves it: one figure; if the profit
  unification (arrival card vs HQ) changes the source it changes in `world.week_prices` alone.

## Proof
Proof 276 (WN_DARK, WN_TRUE, WN_WEEK) turns the list twice through the real writer and checks each line is the two lists' own figures;
0576's own self-assert (probe rolled back). `tests/hq.weekNews.spec.ts` at 390 x 844 dpr 3 on a local world. Prod checks:
`scripts/ops/harness/week-news/after-check.sql`.
