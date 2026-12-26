# 2026-12-26: an event may have two money lines (migration 0593)

**Seen:** the coins in the top bar never loaded for the owner's company. `world.ledger` answered 500 on every ask.

**Cause:** the read took an event's money with a scalar subquery, so an event with two `ledger` lines failed the whole page. An
arrival's `VOYAGE_REPORT` can carry two (a `PORT_FEE` and a `DIVIDEND`). On production: 26 such events since 2026-12-01; one
company with an account, whose event stood inside its newest 50. The client blanks the purse when that read fails.

**Fix:** `ducats_delta` is the sum of the event's lines, `balance_after` the purse after the last one. One line or none reads as before.
The migration's probe shows the old body failing with 21000 and the new one answering. Proof 287.
