import { formatRealShort, voyageDaysToRealMs } from '../../../lib/format'

/** A passage's time as the player waits it ("22m", "59s"): the ONE formatter of the Trade screen, from the served voyage-days. A good's
 *  row, the paper's route list and its Time figure all read the same sale through this, so they print the same word. */
export const passageTime = (days: number) => formatRealShort(voyageDaysToRealMs(days))
