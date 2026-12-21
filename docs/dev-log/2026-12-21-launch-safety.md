# 2026-12-21: pirates pass a company by, and her coin is hers to read (migration placeholder 0593)

The owner, the day before launch, on the launch review's decisions 6 and 7: "do all the recommendations".

## What was true before (production, read only, 2026-12-21 07:18 UTC, head 0585)
- **Pirates.** `pirates_bite` true, `raids_softened_enabled` true (the owner lit 0565's softening), `raid_company_pass` 0.5. A pirate
  reaches a player's ship by two doors, `voyage.hazard_roll` (a voyage day's PIRATES roll) and `public.raid_target` (a named pirate
  ship's pick). Both already ask one rule, `public.raid_spares` (0565): she is spared when the asker's coin, a figure in [0, 1), is
  under `raid_company_pass`. So half the raids still found her.
- 12 RANSOM rows on companies of people in the last 30 days; the last one 2026-12-07 07:46 UTC.
- **SEA_LOSS is not a pirate's attack.** It has one writer, `public.sea_choice_settle` (0486, choices at sea: a storm, a wreck, a
  strange sail, each with a safe default), behind its own switch `sea_choices_enabled` (true on production).
- **The money feed.** `world.money_feed` (0235) read `public.ledger` with no owner filter: any signed-in caller was served every
  company's name and coin moves.
- **The attack door.** `public.attack_for` answered `E_NOT_FOUND` for an id that is no fleet, `E_HUMAN_TARGET` for a company's fleet
  and `E_NOT_A_TARGET` for a merchant's.

## What was built
- **Decision 6: one knob, no body cut.** `raid_company_pass` 0.5 -> 1. Every coin is under 1, so every PIRATES day and every named
  pirate passes a company of people by. The rule answers false for a merchant, a crown's cargo ship and a navy, so NPC against NPC
  stays. The way back: 0.5 (half) or 0 (none pass).
- **Decision 7a: one hunk in `world.money_feed`.** The ledger half reads the caller's own company only
  (`l.player_id = public.current_player_id()`, on the index `ledger_player_created`). No company: no ledger row.
- **Decision 7b: one hunk in `public.attack_for`.** Three tests become one: an id that is no fleet, a company's fleet and a
  merchant's fleet are all refused `E_NOT_A_TARGET`, "that ship cannot be attacked". The client's word: "Cannot attack that ship."
- **Not touched:** `public.raid_spares`, `public.raid_target`, `voyage.hazard_roll`, `public.battle_open` (its own `E_HUMAN_TARGET`,
  the last wall against a player fighting a player, stands), every other knob, every grant.

- **Decision 6, the third door (added by the review).** The early sighting (0477) opens a real RAID on a young company (Trading 3
  and up, under Master, a near trip with cargo, once in her life) through `public.early_sighting_open`, which does not ask
  `public.raid_spares`, so the knob never reaches it. Its switch `early_sighting_enabled` is lit on production (since 2026-11-23;
  read 2026-12-21: true, `public.early_sightings` empty, no RAID battle on a company of people in 30 days) and a launch day's new
  companies are exactly whom it sights. The migration sets `early_sighting_enabled` to false (0477's own quick rollback) and
  asserts the plan answers false and the step `{}`. Seen by a player: the Buy & sell sheet's "If attacked" line is not drawn while
  it is dark. The way back when fighting returns: the knob and this switch, both.

## Decided by default
- **The knob, not a new rule.** 0565 already made one rule for "this raid passes her by" and both doors ask it. A second rule
  beside it would be a second authority. The figure 1 is inside the knob's own meaning.
- **`raids_softened_enabled` is not touched.** It is the owner's switch and is lit on production. The knob bites only while it is
  lit, so the migration refuses to apply in a world where the pirates are lit and that switch is dark. A world built from the chain
  has both dark (no pirate ship sails there), so no proof or spec that fights a raid in its own lit scene changes.
- **Choices at sea (SEA_LOSS) are left as they are.** They are not attacks, the safe default is always offered, and
  `sea_choices_enabled` is another switch. If the owner wants no coin lost at sea at all at launch, that switch is his.
- **The cities' book is still served by the feed.** A city's row names the city, never a company. Closing it is one more hunk.
- **One code for the door, `E_NOT_A_TARGET`.** `E_HUMAN_TARGET` and `E_NOT_FOUND` named what the id was. The Korean word for the
  code is left as it is (Korean later).
- **Six older proofs say the new code** where they press the attack door at a company's fleet or at no fleet (34, 39, 60, 69 armada,
  69 pirate company, 75). Proof 260 sets the knob to 0.5 for itself: it proves 0565's rule at 0565's figure.
- **A voyage under way** is spared from the moment the file lands: the roll reads the knob when a day is settled.

## Proven locally
- The migration applies on the cached chain (542 files restored, 1 applied); its self-assert and probe pass in 147 ms.
- Proof 280: 4 of 4 (a named pirate beside her chooses nobody, and the merchant beside them; a voyage of 640 days with 17 PIRATES
  days has none for her; each company is served her own rows; four targets, one refusal to the letter).
- `tests/launch.safety.spec.ts`: the same three seams through the client's RPC layer on the built world.
- Production, read only, before (`scripts/ops/harness/launch-safety/prod-check.sql`): each hunk's old text once, pass 0.5, soft true.

## Never run
- The migration on production. The after-check is the same file: `spared` true, `feed_new` 1, `door_new` 1, and no new RANSOM row.
