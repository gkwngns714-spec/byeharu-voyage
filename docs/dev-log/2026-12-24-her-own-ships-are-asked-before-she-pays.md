# 2026-12-24: her own ships are asked before she pays (migration 0592)

A gap found in the review of 0591 (a company opens the next map square for coins; live since today).

## The gap, reproduced
A square is sold by the best hull a company **holds or is sold** (`public.company_seas_shut`, 0591). The tier 1 hulls sold at launch
run from wave 6 to 15, and the Canaries' sea asks 10.

Local world at 0591, only the squares lit, a company at Lisbon whose one ship was made a Bergantim (wave 6), 60,000 coins:

1. `world.square_offer('N15W030')`: `reach 3`, `refusal null`. The tray read "Ships can sail there" and showed Open.
2. `cmd.open_square('N15W030')`: ok, 50,000 paid, purse 10,000.
3. `public.sea_gate` Lisbon to Tenerife: `E_SEA_CLOSED`, "Macaronesia and the Canary Current closed. Wave resistance 6 / 10."

A new Portuguese company is not caught (her Barca is wave 12 and the door let her in). It catches a company whose every ship is one
of the ten tier 1 hulls of wave 6 or 8.

## The rule chosen (decided by default)
**The square stays on sale, and the offer says the truth before she pays.** She may buy the square first and the better ship after.
Refusing the sale would take the Canaries' square off the chart, with its price, for every company that has not yet built a bigger
ship; the square is the first goal on the map.

- `world.square_offer` now also answers `hull`: null when a ship she **owns** could use the square, else `{wave, needs_wave}`: the
  best wave resistance one of her fleets has, and the least that would do.
- The tray shows, in place of "Ships can sail there" and above Open and Pay: **"Your ships cannot sail here yet. Wave resistance
  6 / 10"** (the second half is the seas' own words, `seas.wallWaves`).
- A step is told the same when the ports it leads to are ports her ships cannot enter (N15W015 beside the Canaries).
- She is also told while she is still saving up for it (the offer's refusal is the purse alone).
- A company with a good enough ship reads `hull: null` and sees no change.
- What is sold, what is marked for sale, the price and the door are not changed.

## One rule, no second copy
The judgement of a sale is `public.squares_use` (0591). It is not written again: it now takes the wave to ask with.

- `public.squares_use(player, wave)` and `public.company_seas_shut(player, wave)`: 0591's two bodies, moved to these names by five
  hunks (two are the name lines). No wave given: the best she holds or is sold, 0591's answer to the letter. A wave given: that wave alone.
- `public.squares_use(player)` and `public.company_seas_shut(player)` now ask those with no wave. Their callers are not touched.
- `public.company_wave(player)`: the best wave a fleet of hers holds (`public.fleet_wave`).
- `public.square_hull_short(player, square)`: asks the same judgement with her own wave. When that says no, it asks again with each
  sea's own ask above hers, lowest first; the first that says yes is `needs_wave`. The hull's test is still `public.sea_refusal` alone.
- `world.square_offer`: one hunk.

The four new functions are revoked from public, anon, authenticated and service_role. No client door is added.

## Measured (local world, in-browser database, a busy machine)
- Migration 0592 with its self-assert: about 28 s on top of the cached prefix (it reads the offer of the squares beside a new
  company's map twice, and a probe).
- `world.square_offer` for the Canaries' square: 394 ms at 0591; at 0592, 613 ms for a company that is short (wave 6: the judgement
  is asked a few times more, once a sea ask above hers), one more pass of `public.squares_use` for a company that is not. It is one press. Not measured on
  production.
- A company of wave 6 at Lisbon: all four squares for sale to her say her hull is short (N15W030 and its step N15W015 and N30W045
  need 10; N60E045 needs 12). A company with a Barca (12): none.

## Checks
See the pull request body for the results as run.

## Open
- `hull` is judged by her best fleet (`public.fleet_wave` is a fleet's average, so a weak ship in the same fleet pulls it down). A
  company with one strong fleet and one weak one is told nothing, and the weak fleet is still refused at the door, with its own words.
- The tray names the figure, not a ship to buy. Naming one ("build a Barca") would need a second read of the yard.
