# 2026-12-07: the quiet seas rest, and the test companies are closed (0558, owner row 403)

The owner chose, among the plan's five decisions: **Quiet seas = Rest them** and **Test companies = Retire**. The audit
(`docs/design/gameplay-2026-12-07/systems-audit.md` 2.1 and 3, change 10): 1,447 NPC companies sail 254 harbours for one player who is
held to Europe's 89.

## Production, read only (2026-12-07 00:05 UTC, gate green: beat 161 ms mean / 640 ms p95 over 5 minutes, 1,013 MB, head 0550)

`scripts/ops/harness/quiet-seas/load.sql`, with `seas_open_rung` 1: **165 of 254 harbours are above the boundary.**

| Kind | Fleets | Home above the boundary | of those, at sea now | Home in Europe, at sea now |
|---|---|---|---|---|
| Merchants (869 houses, 474 of them far) | 885 | 481 | 376 | 321 |
| Cargo ships | 100 | 53 | 46 | 37 |
| Pirates | 119 | 116 | 107 | 3 |
| Navy | 84 | 67 | 49 | 12 |
| **All** | **1,188** | **717 (60 %)** | **578** | **373** |

- 578 of the 951 NPC fleets at sea (61 %) belong to a home no company can reach. Each of them is an arrival for the beat to settle,
  a lap to plan and open, a raid to roll.
- 108 merchants are laid up and asked again every few minutes; 56 of them have a far home.
- 130 merchants of a home in Europe call at a far harbour. They keep sailing (below).

`scripts/ops/harness/quiet-seas/cron.sql`, the newest 4,000 job runs (341 minutes), seconds of work a minute:

| Job | s / minute | mean run | note |
|---|---|---|---|
| arrivals, lap-starts, waiting-asks | 58.8, 56.9, 48.2 | 57 s | one warm session a minute each; the wall time is the session, not the work. The beat itself: 161 ms mean |
| cargo-ships | 6.05 | 6.0 s | 53 of 100 ships rest |
| pirates | 5.74 | 5.7 s | 116 of 119 ships rest |
| contract-wind | 4.67 | 4.7 s | not touched |
| navy | 4.10 | 4.1 s | 67 of 84 ships rest |
| drift | 3.59 | 3.6 s | not touched: it is the table that moves a quiet harbour's prices |
| fleet-jobs, compact, battles | 2.94, 2.74, 1.76 | | not touched |
| stats, price-snapshot, reconcile, history, city, the rest | under 1.5 each | | reconcile: 23 s once an hour, about 480 fewer merchants walked |

**Expected, once lit** (to be measured by `after-check.sql`, not promised): about 60 % fewer NPC arrivals, lap starts and raids for the
beat; the pirate, navy and cargo jobs' steps fall with their ships (16 s a minute between them today); the waiting line halves. Nothing is
added a minute but one hashed anti-join in the waiting line and one function call a pirate or navy ship.

## What 0558 does

**The rule, one place** (dark behind `quiet_seas_enabled`, false):
- `public.quiet_ports()`: the harbours whose own sea is above `seas_open_rung` (the reading 0541 judges a company by). No boundary: none.
- `public.fleet_rests(fleet)`: her HOME is a quiet harbour. A merchant's house's home, a cargo ship's home, a pirate's home, a navy
  ship's station. A company's fleet never rests.

**Who rests** (seven hunks, each once and reversing):
- A merchant: `public.npc_tend_route` lays her route up (`laid_up`, the pause every face already reads); at sea she finishes her leg.
  `public.npc_waiting_queue` no longer asks her; `public.tick_reconcile` no longer walks her once she is laid up.
- A cargo ship: no load (`public.cargo_ships_load`), no new home (`public.cargo_ship_step`). Away with funds aboard, she finishes her
  circuit and comes home first.
- A pirate or navy ship in harbour takes no step (`public.tick_pirates`, `public.tick_navy`).

**Waking**: nothing is stored about the rest. When `seas_open_rung` rises, `public.quiet_ports()` stops naming those homes: the merchants
are in the waiting line again, the ships step again.

**Prices**: no new rule. `public.tick_market_drift` already eases a price's drift to 0, regenerates stock to its target and halves a glut
with nobody trading; proof 261 plays it at a quiet harbour.

**Decided by default** (the owner may reverse each):
- A merchant of a home in Europe whose route calls at a far harbour keeps sailing (130 today). Resting them would stop far goods
  reaching Europe, which the player trades.
- A resting merchant is laid up where she next lies, with what is aboard. It is the same stop the "merchants dark" switch makes.
- Resting pirates, navy and cargo ships read "in port", not "laid up": for them `laid_up_at` means retired, and the realm would build
  a replacement.
- The houses' hourly investment and gifts, and the pirates' and navy's pay, go on. Raids fought in one step are a later slice.

## The test companies

`scripts/ops/harness/quiet-seas/companies.sql`: 19 companies are not NPCs. One is the active player (an account, last ledger row
2026-12-06). Four are sign-ups (an account, a sign-in in October). **Fourteen are the chain's own probe houses**: named "Casa ...",
made 2026-08-30 to 2026-10-25, and the account each names does not exist (no `auth.users` row: nobody can sign in as one).

| Company | Made | Coin | Ships |
|---|---|---|---|
| Casa do Cais | 08-30 | 50,855 | 1 |
| Casa Obra | 09-02 | 37,500 | 1 |
| Casa Ferro | 09-02 | 40,000 | 1 |
| Casa Registro | 09-02 | 39,625 | 1 |
| Casa Almacen | 09-02 | 144,775 | 1 |
| Casa Estaleiro | 09-02 | 235,000 | 2 |
| Casa Estalagem | 09-02 | 232,750 | 1 |
| Casa Velame | 09-02 | 40,000 | 1 |
| Casa Canhao | 09-07 | 40,000 | 1 |
| Casa da Conta | 09-09 | 39,985 | 2 |
| Casa do Azeite | 09-09 | 40,000 | 1 |
| Casa dos Livros | 09-09 | 40,255 | 2 |
| Casa do Manifesto | 09-11 | 39,505 | 1 |
| Casa do Segundo 0224 | 10-25 | 44,725 | 1 |
| **14** | | **1,064,975** | **17** |

All 14: one fleet, in port; no escrow, shares, debt or contract; nothing refuses a close; heir Lisbon.

0558 closes them once, by id, through `public.company_retire` (0509, what a Restart does): the purse to Lisbon's purse, fleets and
ships gone, the `players`, ledger, events and `company_retirements` rows kept. Each is checked against the rule again before it is
touched, and the file refuses whole if one fails. Asserted to the coin: what left them is what the cities booked, and the world's total
(`world.stats_now()`) is the same before and after.

The same houses exist in the chain's own worlds under other ids (the proofs use them): there nothing is closed.

## Checked

- 0558 on the cached head world: self-assert ok, about 280 ms. Probe: 165 harbours quiet at the first rung, 455 merchants rest, none
  with no boundary, fewer at the second rung; a probe company closed into her capital, the total unmoved.
- Proof 261, seven markers: a running far merchant is laid up by her own tend and not asked; one of Europe is; she is asked again when
  the boundary rises; cargo, pirate and navy by their home; a quiet harbour's stock regenerates with nobody trading; a company closed
  to the coin.
- The closing step itself, played on a scratch copy naming the local world's 13 probe houses: 13 closed, 16 ships, 1,022,820 coin into
  Lisbon, the total unmoved, every assert held.
- `before.sql` on prod: head 0550, every anchor once, 14 fixtures pass the rule, 14 distinct accounts named and none exists, no refusal.

## Not checked

- The switch lit on production: the fall in the beat and the jobs is expected from the counts above, not measured.
- A resting merchant caught mid-lap with cargo aboard (she keeps it until she wakes), and the wake of some 480 at once when Africa opens
  (the waiting line asks a few a minute, so it takes hours).
- The cargo, pirate and navy hunks through their own jobs: the local world has none of those ships. The rule is proven on their rows;
  the hunks are one predicate each.
- Europe's far traders (130) at quiet harbours where no local house trades any more: their prices there may drift further from
  Europe's than today.
- 0552 to 0557 are other builders' and not on main yet: `before.sql` must be read again after they land.
