import { worldLevels, type LevelsView } from '../lib/rpc'
import { useServedRead } from './useServedRead'
import { shown } from '../app/launchList'

/** The ONE levels read (`world.levels()`, 0325), cached by name: the You page's levels card and Fleets' ship rows share it (moved to live/ 2026-11-24: two screens read it), as
 *  the Trade tab's goal card and the yard do. */
export function useLevels() {
  // THE LAUNCH LIST FIRST (B1): hidden levels are never read
  return useServedRead<LevelsView>(shown('levels') ? 'levels' : null, () => worldLevels(), { name: 'worldLevels' })
}
