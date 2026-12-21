import { patchedWorldImage } from './worldImage.fixture'

// THE SHIPPED WORLD WITH EVERY HULL SOLD (migration 0585). At launch a company of people is sold tier 1 hulls only
// (world_config.player_hull_tier_max = 1; public.hull_shut is the one rule), so the yard lists those and no other. A spec about a
// bigger hull in the yard (a crown's ship, Wave E, a Latin caravel) lifts the owner's knob in ITS OWN copy of the world: the same
// one statement the owner would run. tests/ships.lowestTier.spec.ts proves the rule itself.

/** The owner's knob at 5: every hull is sold. */
export const HULLS_LIFTED = `update public.world_config set value = '5'::jsonb where key = 'player_hull_tier_max'`

/** The shipped image with every hull sold, as the bytes the page downloads (worldImage.fixture's serveWorldImage). */
export function hullsLifted(): Promise<Buffer> {
  return patchedWorldImage('hulls-lifted', async (pg) => {
    await pg.exec(HULLS_LIFTED)
  })
}
